# -*- coding: utf-8 -*-
"""把候选图拼成一张带标签的对比表，便于一次目检。"""
import os, sys, json
from PIL import Image, ImageDraw, ImageFont

CELL = 300
PAD = 10
LABEL = 22


def load_font(sz=15):
    for p in [r"C:\Windows\Fonts\msyh.ttc", r"C:\Windows\Fonts\simhei.ttf", r"C:\Windows\Fonts\arial.ttf"]:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, sz)
            except Exception:
                pass
    return ImageFont.load_default()


def tile(files, out, cols=4):
    rows = (len(files) + cols - 1) // cols
    W = cols * (CELL + PAD) + PAD
    H = rows * (CELL + LABEL + PAD) + PAD
    canvas = Image.new("RGB", (W, H), (238, 241, 245))
    d = ImageDraw.Draw(canvas)
    f = load_font(14)
    for i, fp in enumerate(files):
        r, c = divmod(i, cols)
        x = PAD + c * (CELL + PAD)
        y = PAD + r * (CELL + LABEL + PAD)
        # 棋盘格底，便于判断透明
        for yy in range(0, CELL, 20):
            for xx in range(0, CELL, 20):
                if (xx // 20 + yy // 20) % 2:
                    d.rectangle([x + xx, y + yy, x + xx + 19, y + yy + 19], fill=(226, 231, 238))
        try:
            im = Image.open(fp).convert("RGBA")
            im.thumbnail((CELL, CELL), Image.LANCZOS)
            canvas.paste(im, (x + (CELL - im.width) // 2, y + (CELL - im.height) // 2), im)
        except Exception as e:
            d.text((x + 8, y + 8), "ERR " + os.path.basename(fp)[:12], font=f, fill=(180, 30, 30))
        d.rectangle([x, y, x + CELL, y + CELL], outline=(150, 162, 178), width=1)
        d.text((x + 2, y + CELL + 3), os.path.basename(fp)[:34], font=f, fill=(40, 52, 70))
    canvas.save(out, quality=88)
    print("saved", out, canvas.size)


if __name__ == "__main__":
    out = sys.argv[1]
    files = sys.argv[2:]
    tile(files, out)
