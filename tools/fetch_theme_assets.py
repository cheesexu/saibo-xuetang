# -*- coding: utf-8 -*-
"""抓主题素材（武器/道具等）。

原站多数被墙，走 cn.bing.com 的两条可用通道：
  1) /images/search  —— 拿结果 JSON（murl 原图 / turl 带 OIP id）
  2) /th?id=OIP.xxx&w=1200&h=1200&rs=1&qlt=100&pid=1.7 —— 必应自己的图片代理，能拿 1200px

用法：
  python fetch_theme_assets.py <tag> "<英文关键词>" [数量]
  python fetch_theme_assets.py axe "optimus prime energon axe png"
下载结果落在 Temp/cand/<tag>_*.jpg，配合 contact_sheet.py 目检。
"""
import io, os, re, sys, json, html, ssl, hashlib, urllib.request, urllib.parse

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
OUT = os.path.join(os.environ.get("TEMP", r"C:\Users\32964\AppData\Local\Temp"), "cand")
os.makedirs(OUT, exist_ok=True)

CTX = ssl.create_default_context()
CTX.check_hostname = False
CTX.verify_mode = ssl.CERT_NONE


def get(url, timeout=25, referer="https://cn.bing.com/images/"):
    hdr = {"User-Agent": UA, "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
           "Accept": "image/avif,image/webp,image/png,image/*,*/*;q=0.8"}
    if referer:
        hdr["Referer"] = referer
    req = urllib.request.Request(url, headers=hdr)
    return urllib.request.urlopen(req, timeout=timeout, context=CTX).read()


def search(query, count=35):
    """返回 [{murl, turl, title}]，优先取透明底图。"""
    q = urllib.parse.quote(query)
    urls = [
        "https://cn.bing.com/images/search?q=%s&first=1&count=%d" % (q, count),
        "https://cn.bing.com/images/search?q=%s&first=1&count=%d&qft=+filterui:photo-transparent" % (q, count),
    ]
    seen, rows = set(), []
    for u in urls:
        try:
            s = get(u, referer=None).decode("utf-8", "ignore")
        except Exception as e:
            print("  search fail %s %s" % (type(e).__name__, e))
            continue
        for blk in re.findall(r'm="(\{[^"]*?\})"', s):
            try:
                d = json.loads(html.unescape(blk))
            except Exception:
                continue
            murl, turl = d.get("murl"), d.get("turl")
            if not murl or not turl or murl in seen:
                continue
            mid = re.search(r"id=([A-Za-z0-9_.\-]+)", turl)
            if not mid:
                continue
            seen.add(murl)
            rows.append({"murl": murl, "oid": mid.group(1), "title": d.get("t", "")})
        if len(rows) >= count:
            break
    return rows


def grab(row, tag, size=1200):
    """先试原图，失败退必应代理；返回本地文件路径。"""
    cands = [row["murl"],
             "https://cn.bing.com/th?id=%s&w=%d&h=%d&rs=1&qlt=100&pid=1.7" % (row["oid"], size, size)]
    for i, u in enumerate(cands):
        try:
            data = get(u)
        except Exception:
            continue
        if len(data) < 8000:
            continue
        if data[:8].startswith(b"\x89PNG"):
            ext = ".png"
        elif data[:2] == b"\xff\xd8":
            ext = ".jpg"
        else:
            continue
        h = hashlib.md5(data).hexdigest()[:8]
        fp = os.path.join(OUT, "%s_%s%s" % (tag, h, ext))
        with open(fp, "wb") as f:
            f.write(data)
        return fp, ("原图" if i == 0 else "代理")
    return None, None


if __name__ == "__main__":
    from concurrent.futures import ThreadPoolExecutor
    tag = sys.argv[1]
    query = sys.argv[2]
    limit = int(sys.argv[3]) if len(sys.argv) > 3 else 20

    rows = search(query, limit)
    print("[%s] %s -> 结果 %d 条" % (tag, query, len(rows)))
    with ThreadPoolExecutor(max_workers=6) as ex:
        got = list(ex.map(lambda r: grab(r, tag), rows))
    ok = [(fp, how) for fp, how in got if fp]
    print("  下载成功 %d / %d（原图 %d）" % (
        len(ok), len(rows), sum(1 for _, h in ok if h == "原图")))
    for fp, how in ok:
        print("   ", how, os.path.basename(fp))
