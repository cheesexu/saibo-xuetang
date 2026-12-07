# -*- coding: utf-8 -*-
"""把一张"设定图汇总页"自动切片：白底转透明，按连通域裁出每件单独元素。

用法：
  python slice_sheet.py <源图> <输出目录>
产出：
  <输出目录>/p01.png ...     单件素材（透明底，按面积降序编号）
  <输出目录>/_index.jpg      编号索引图，便于对照挑选
"""
import os, sys
import numpy as np
from scipy import ndimage
from PIL import Image, ImageFilter, ImageDraw, ImageFont

BG = 246          # 高于此亮度视为背景白
MIN_AREA = 6000   # 小于此面积视为噪点/文字
PAD = 8


def load_font(sz=20):
    for p in [r"C:\Windows\Fonts\msyh.ttc", r"C:\Windows\Fonts\arialbd.ttf"]:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, sz)
            except Exception:
                pass
    return ImageFont.load_default()


def cutout(rgb, mask):
    """白底转透明：mask 外的像素透明，边缘做 1px 羽化并去白边。"""
    rgba = rgb.convert("RGBA")
    alpha = Image.fromarray((mask * 255).astype(np.uint8), "L")
    alpha = alpha.filter(ImageFilter.GaussianBlur(0.9))
    arr = np.asarray(rgba).astype(np.float32)
    al = np.asarray(alpha).astype(np.float32) / 255.0
    # 反预乘去白边：把半透明边缘像素的颜色拉回主体色
    edge = (al > 0.12) & (al < 0.97)
    if edge.any():
        a3 = al[edge][:, None]
        arr[edge, :3] = np.clip((arr[edge, :3] - 255.0 * (1 - a3)) / np.maximum(a3, 0.12), 0, 255)
    rgba = Image.fromarray(arr.astype(np.uint8), "RGBA")
    rgba.putalpha(alpha)
    return rgba


def main():
    src, outdir = sys.argv[1], sys.argv[2]
    os.makedirs(outdir, exist_ok=True)
    for f in os.listdir(outdir):
        if f.startswith("p") and f.endswith(".png"):
            os.remove(os.path.join(outdir, f))

    im = Image.open(src).convert("RGB")
    arr = np.asarray(im)
    mask = arr.min(axis=2) < BG
    lbl, n = ndimage.label(mask, structure=np.ones((3, 3), int))
    boxes = []
    for i, sl in enumerate(ndimage.find_objects(lbl)):
        if sl is None:
            continue
        area = int((lbl[sl] == i + 1).sum())
        if area < MIN_AREA:
            continue
        y0, y1 = sl[0].start, sl[0].stop
        x0, x1 = sl[1].start, sl[1].stop
        boxes.append((area, x0, y0, x1, y1))
    boxes.sort(key=lambda b: -b[0])

    print("%s: %dx%d，切出 %d 件" % (os.path.basename(src), im.size[0], im.size[1], len(boxes)))
    W, H = im.size
    saved = []
    for idx, (area, x0, y0, x1, y1) in enumerate(boxes, 1):
        x0, y0 = max(0, x0 - PAD), max(0, y0 - PAD)
        x1, y1 = min(W, x1 + PAD), min(H, y1 + PAD)
        sub_mask = mask[y0:y1, x0:x1]
        piece = cutout(im.crop((x0, y0, x1, y1)), sub_mask)
        fp = os.path.join(outdir, "p%02d.png" % idx)
        piece.save(fp)
        saved.append((idx, fp, piece.size, area, (x0, y0, x1, y1)))
        print("  p%02d  %4dx%-4d  面积 %7d  bbox %s" % (idx, piece.size[0], piece.size[1], area, (x0, y0, x1, y1)))

    # 索引图
    cell, pad = 260, 12
    cols = 5
    rows = (len(saved) + cols - 1) // cols
    canvas = Image.new("RGB", (cols * (cell + pad) + pad, rows * (cell + 34 + pad) + pad), (30, 38, 52))
    d = ImageDraw.Draw(canvas)
    f = load_font(18)
    for i, (idx, fp, size, area, bb) in enumerate(saved):
        r, c = divmod(i, cols)
        x = pad + c * (cell + pad)
        y = pad + r * (cell + 34 + pad)
        im2 = Image.open(fp)
        im2.thumbnail((cell, cell), Image.LANCZOS)
        canvas.paste(im2, (x + (cell - im2.width) // 2, y + (cell - im2.height) // 2), im2)
        d.rectangle([x, y, x + cell, y + cell], outline=(90, 110, 140))
        d.text((x + 4, y + cell + 6), "p%02d  %dx%d" % (idx, size[0], size[1]), font=f, fill=(230, 236, 245))
    out = os.path.join(outdir, "_index.jpg")
    canvas.save(out, quality=90)
    print("索引图 ->", out)


if __name__ == "__main__":
    main()
