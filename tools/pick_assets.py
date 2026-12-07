# -*- coding: utf-8 -*-
"""候选素材体检与分组：透明底 / 纯白底 / 杂乱背景，按可用性排序后拼对比表。

用法：
  python pick_assets.py <tag> [每组张数]
输出：
  Temp/cand/_<tag>_ok.json   合格清单（含分类与分数）
  Temp/cand/sheet_<tag>_T.jpg 透明底组
  Temp/cand/sheet_<tag>_W.jpg 白底组（可抠图）
"""
import os, sys, glob, json
from PIL import Image

OUT = os.path.join(os.environ.get("TEMP", r"C:\Users\32964\AppData\Local\Temp"), "cand")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from contact_sheet import tile  # noqa: E402


def probe(fp):
    try:
        im = Image.open(fp)
    except Exception:
        return None
    im = im.convert("RGBA")
    w, h = im.size
    if w < 320 or h < 320:
        return None
    px = im.load()
    pts = [(1, 1), (w - 2, 1), (1, h - 2), (w - 2, h - 2),
           (w // 2, 2), (2, h // 2), (w - 3, h // 2), (w // 2, h - 3)]
    corners = [px[p] for p in pts]
    alpha0 = sum(1 for c in corners if c[3] < 30)
    white = sum(1 for c in corners if c[3] > 200 and min(c[:3]) > 235)
    if alpha0 >= 5:
        kind = "T"
    elif white >= 6:
        kind = "W"
    else:
        kind = "X"
    # 主体占比：非背景像素比例（背景=透明或近白）
    small = im.copy()
    small.thumbnail((120, 120))
    sp = small.load()
    sw, sh = small.size
    fg = 0
    for y in range(sh):
        for x in range(sw):
            r, g, b, a = sp[x, y]
            if a > 40 and not (r > 238 and g > 238 and b > 238):
                fg += 1
    fill = fg / float(sw * sh)
    ratio = max(w, h) / float(min(w, h))
    score = round(min(w, h) / 1000.0, 2) - abs(ratio - 1.0) + fill
    return {"file": fp, "size": (w, h), "kind": kind, "fill": round(fill, 3),
            "ratio": round(ratio, 2), "score": round(score, 3)}


def main():
    tag = sys.argv[1]
    cap = int(sys.argv[2]) if len(sys.argv) > 2 else 16
    files = sorted(glob.glob(os.path.join(OUT, tag + "_*")))
    rows = [r for r in (probe(f) for f in files) if r]
    for k in ("T", "W", "X"):
        sub = [r for r in rows if r["kind"] == k]
        sub.sort(key=lambda r: -r["score"])
        print("  %s: %d 张（前 %d 张拼表）" % (k, len(sub), min(cap, len(sub))))
        if sub and k != "X":
            tile([r["file"] for r in sub[:cap]], os.path.join(OUT, "sheet_%s_%s.jpg" % (tag, k)))
    with open(os.path.join(OUT, "_%s_ok.json" % tag), "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, indent=1)
    print("  -> %d 张入档" % len(rows))


if __name__ == "__main__":
    main()
