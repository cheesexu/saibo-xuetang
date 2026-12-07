# -*- coding: utf-8 -*-
"""走 360 图片（image.so.com）抓素材原图。

360 的 CDN（*.qhimgs1.com）国内直连可达，原图地址可由缩略图还原：
  https://p0.ssl.qhimgs1.com/sdr/_240_/t01abc.jpg  ->  https://p0.ssl.qhimgs1.com/t01abc.jpg

用法：
  python fetch_360.py <tag> "<关键词>" [页数]
输出：Temp/cand/<tag>_<md5>.png|jpg
"""
import os, re, sys, json, ssl, hashlib, urllib.request, urllib.parse

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
OUT = os.path.join(os.environ.get("TEMP", r"C:\Users\32964\AppData\Local\Temp"), "cand")
os.makedirs(OUT, exist_ok=True)

CTX = ssl.create_default_context()
CTX.check_hostname = False
CTX.verify_mode = ssl.CERT_NONE


def get(url, timeout=25, referer="https://image.so.com/"):
    hdr = {"User-Agent": UA, "Accept-Language": "zh-CN,zh;q=0.9"}
    if referer:
        hdr["Referer"] = referer
    req = urllib.request.Request(url, headers=hdr)
    return urllib.request.urlopen(req, timeout=timeout, context=CTX).read()


def origin(row):
    th = row.get("_thumb") or ""
    m = re.match(r"https?://([^/]+)/sdr/_\d+_/(.+)$", th)
    if not m:
        return None
    return "https://%s/%s" % (m.group(1), m.group(2))


def search(query, pages=1):
    rows = []
    for p in range(pages):
        u = "https://image.so.com/j?q=%s&src=srp&sn=%d&pn=30" % (urllib.parse.quote(query), p * 30)
        try:
            d = json.loads(get(u).decode("utf-8", "ignore"))
        except Exception as e:
            print("  search fail", type(e).__name__, e)
            break
        batch = d.get("list") or []
        if not batch:
            break
        rows.extend(batch)
    return rows


def grab(row, tag, min_side=320):
    try:
        w = int(row.get("width") or 0)
        h = int(row.get("height") or 0)
    except Exception:
        w = h = 0
    if w and h and (w < min_side or h < min_side):
        return None
    url = origin(row)
    if not url:
        return None
    try:
        data = get(url)
    except Exception:
        return None
    if len(data) < 6000:
        return None
    if data[:8].startswith(b"\x89PNG"):
        ext = ".png"
    elif data[:2] == b"\xff\xd8":
        ext = ".jpg"
    else:
        return None
    fp = os.path.join(OUT, "%s_%s%s" % (tag, hashlib.md5(data).hexdigest()[:8], ext))
    if os.path.exists(fp):
        return fp
    with open(fp, "wb") as f:
        f.write(data)
    return fp


if __name__ == "__main__":
    from concurrent.futures import ThreadPoolExecutor
    tag = sys.argv[1]
    query = sys.argv[2]
    pages = int(sys.argv[3]) if len(sys.argv) > 3 else 1

    rows = search(query, pages)
    print("[%s] %s -> 结果 %d 条" % (tag, query, len(rows)))
    with ThreadPoolExecutor(max_workers=6) as ex:
        got = [fp for fp in ex.map(lambda r: grab(r, tag), rows) if fp]
    print("  下载 %d 张" % len(got))
