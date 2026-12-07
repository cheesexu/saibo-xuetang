# -*- coding: utf-8 -*-
"""把切片出的武器图规范成统一画布，输出到 assets/mech/。

规则：512×512 透明画布，内容等比缩放至最长边占 86%，居中。
这样 CSS 里直接 object-fit:contain 就能保证三件视觉大小一致。

用法：
  python prep_weapons.py <axe源> <cannon源> <blade源>
"""
import os, sys
from PIL import Image

CANVAS = 512
FILL = 0.97
DST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "mech")


def norm(src, dst_name):
    im = Image.open(src).convert("RGBA")
    bb = im.split()[3].getbbox()
    if bb:
        im = im.crop(bb)
    w, h = im.size
    scale = (CANVAS * FILL) / float(max(w, h))
    im = im.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS)
    canvas = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    canvas.paste(im, ((CANVAS - im.width) // 2, (CANVAS - im.height) // 2), im)
    out = os.path.normpath(os.path.join(DST, dst_name))
    canvas.save(out, optimize=True)
    print("  %-14s %s -> %dx%d  (内容 %dx%d)" % (dst_name, os.path.basename(src), CANVAS, CANVAS, im.width, im.height))


if __name__ == "__main__":
    os.makedirs(DST, exist_ok=True)
    pairs = [("axe.png", sys.argv[1]), ("cannon.png", sys.argv[2]), ("blade.png", sys.argv[3])]
    for name, src in pairs:
        norm(src, name)
