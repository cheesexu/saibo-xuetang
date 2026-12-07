# -*- coding: utf-8 -*-
"""从 Bing 图片搜索结果的 HTML 里提取直链，批量下载并体检（透明通道/尺寸/白底）。"""
import io, os, re, sys, json, hashlib, ssl, urllib.request, urllib.parse

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"

# 本机代理的证书链不被 Windows schannel 信任，这里放开校验（仅抓公开素材图）
SSL_CTX = ssl.create_default_context()
SSL_CTX.check_hostname = False
SSL_CTX.verify_mode = ssl.CERT_NONE
BLOCK_HOST = ("pngwing.com", "pngegg.com", "pngset.com", "freepik.com")

OUT = r"C:\Users\32964\AppData\Local\Temp\cand"
os.makedirs(OUT, exist_ok=True)


def extract(html_path):
    s = io.open(html_path, encoding="utf-8", errors="ignore").read()
    urls = re.findall(r'murl&quot;:&quot;(https?://[^&]+?)&quot;', s)
    # 也可能出现未转义形式
    urls += re.findall(r'"murl":"(https?://[^"]+?)"', s)
    clean = []
    for u in urls:
        u = u.replace("\\/", "/").replace("\\u0026", "&")
        if not re.search(r"\.(png|webp|jpg|jpeg)$", urllib.parse.urlparse(u).path, re.I):
            u = u.split("?")[0]
        if any(h in u for h in BLOCK_HOST):
            continue
        clean.append(u)
    seen, out = set(), []
    for u in clean:
        if u not in seen:
            seen.add(u)
            out.append(u)
    return out


def fetch(url, tag):
    req = urllib.request.Request(url, headers={
        "User-Agent": UA,
        "Accept": "image/avif,image/webp,image/png,image/*,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Referer": "https://" + urllib.parse.urlparse(url).netloc + "/",
    })
    try:
        with urllib.request.urlopen(req, timeout=25, context=SSL_CTX) as r:
            data = r.read()
    except Exception as e:
        return None, "ERR %s" % type(e).__name__
    if len(data) < 3000:
        return None, "too small %d" % len(data)
    h = hashlib.md5(data).hexdigest()[:8]
    ext = os.path.splitext(urllib.parse.urlparse(url).path)[1].lower() or ".png"
    fp = os.path.join(OUT, "%s_%s%s" % (tag, h, ext))
    with open(fp, "wb") as f:
        f.write(data)
    return fp, "ok"


def inspect(fp):
    try:
        from PIL import Image
    except ImportError:
        return {}
    try:
        im = Image.open(fp)
        info = {"size": im.size, "mode": im.mode, "format": im.format}
        if im.mode == "RGBA":
            a = im.split()[3]
            info["alpha"] = a.getextrema()
        return info
    except Exception as e:
        return {"error": type(e).__name__}


def one(u, tag):
    fp, st = fetch(u, tag)
    if not fp:
        return {"url": u, "skip": st}
    info = inspect(fp)
    alpha = info.get("alpha")
    return {
        "file": fp, "url": u, "size": info.get("size"),
        "mode": info.get("mode"), "error": info.get("error"),
        "transparent": bool(alpha) and alpha[0] == 0,
    }


if __name__ == "__main__":
    from concurrent.futures import ThreadPoolExecutor
    tag = sys.argv[1]
    html = sys.argv[2]
    limit = int(sys.argv[3]) if len(sys.argv) > 3 else 16
    urls = extract(html)[:limit]
    print("[%s] 候选 %d 条，并发下载" % (tag, len(urls)))
    with ThreadPoolExecutor(max_workers=8) as ex:
        rows = list(ex.map(lambda u: one(u, tag), urls))
    good = []
    for r in rows:
        if r.get("skip"):
            print("  skip %-18s %s" % (r["skip"], r["url"][:70]))
            continue
        w, hgt = r.get("size") or (0, 0)
        flag = "T" if r["transparent"] else "-"
        print("  ok  %s %4dx%-4d %-5s %s  %s" % (flag, w, hgt, r.get("mode"), os.path.basename(r["file"]), r["url"][:66]))
        if w >= 300 and hgt >= 300:
            good.append(r)
    good.sort(key=lambda r: (not r["transparent"], -(r["size"][0] * r["size"][1])))
    with open(os.path.join(OUT, "_%s.json" % tag), "w", encoding="utf-8") as f:
        json.dump(good, f, ensure_ascii=False, indent=1)
    print("  -> 合格 %d 张（已按 透明优先+面积降序）" % len(good))
