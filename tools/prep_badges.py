# -*- coding: utf-8 -*-
"""单件徽章抠图：白底泛洪转透明（保留内部高光/白区），再归一画布。

与 slice_sheet 的区别：切片用"全图白→透明"，会把徽章内部的反光高光也打穿；
这里只把**与四边连通**的白背景变透明，金属反光得以保留。

用法：
  python prep_badges.py <源图> <目标文件名> [画布比例]
例：
  python prep_badges.py badge_src.jpg badge.png
"""
import os, sys
import numpy as np
from scipy import ndimage
from PIL import Image, ImageFilter

CANVAS = 512
FILL = 0.94
DST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "mech")


def cutout_white_bg(im, thr=243):
    arr = np.asarray(im.convert("RGB")).astype(np.int16)
    near_white = arr.min(axis=2) >= thr
    h, w = near_white.shape
    seed = np.zeros_like(near_white)
    seed[0, :] = near_white[0, :]
    seed[-1, :] = near_white[-1, :]
    seed[:, 0] = near_white[:, 0]
    seed[:, -1] = near_white[:, -1]
    bg = ndimage.binary_propagation(seed, mask=near_white)
    bg = ndimage.binary_dilation(bg, np.ones((3, 3), bool))  # 吃掉 1px 白边
    alpha = Image.fromarray(np.where(bg, 0, 255).astype(np.uint8), "L")
    alpha = alpha.filter(ImageFilter.GaussianBlur(0.8))
    out = im.convert("RGBA")
    # 反预乘去白边
    a = np.asarray(alpha).astype(np.float32) / 255.0
    px = np.asarray(out).astype(np.float32)
    edge = (a > 0.12) & (a < 0.96)
    if edge.any():
        a3 = a[edge][:, None]
        px[edge, :3] = np.clip((px[edge, :3] - 255.0 * (1 - a3)) / np.maximum(a3, 0.12), 0, 255)
    out = Image.fromarray(px.astype(np.uint8), "RGBA")
    out.putalpha(alpha)
    return out


def main():
    src, name = sys.argv[1], sys.argv[2]
    im = Image.open(src)
    piece = cutout_white_bg(im)
    bb = piece.split()[3].getbbox()
    if bb:
        piece = piece.crop(bb)
    w, h = piece.size
    scale = (CANVAS * FILL) / float(max(w, h))
    piece = piece.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS)
    canvas = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    canvas.paste(piece, ((CANVAS - piece.width) // 2, (CANVAS - piece.height) // 2), piece)
    out = os.path.normpath(os.path.join(DST, name))
    canvas.save(out, optimize=True)
    print("  %-18s %dx%d -> 内容 %dx%d" % (name, CANVAS, CANVAS, piece.width, piece.height))


if __name__ == "__main__":
    os.makedirs(DST, exist_ok=True)
    main()
