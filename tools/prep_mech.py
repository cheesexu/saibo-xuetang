# -*- coding: utf-8 -*-
"""
角色图预处理：裁剪透明边 → 高度归一 → 适度压缩，输出到 assets/mech/。
用法: python prep_mech.py <源图> <输出名> [目标高度]
"""
import os, sys
from PIL import Image

OUT_DIR = r"D:\workbuddy工作区\雷雷糖糖教育\assets\mech"
TARGET_H = 700


def trim(im):
    """按 alpha 裁掉四边空白"""
    if im.mode != "RGBA":
        im = im.convert("RGBA")
    bbox = im.split()[3].getbbox()
    if bbox:
        im = im.crop(bbox)
    # 四周留 2% 呼吸空间，避免贴边
    pad = max(2, int(min(im.size) * 0.02))
    canvas = Image.new("RGBA", (im.width + pad * 2, im.height + pad * 2), (0, 0, 0, 0))
    canvas.paste(im, (pad, pad), im)
    return canvas


def main(src, name, target_h=TARGET_H):
    im = Image.open(src)
    if im.mode != "RGBA":
        im = im.convert("RGBA")
    # 如果原图没有真正透明（alpha 全 255），说明是白底，做一次边缘白底抠除
    a = im.split()[3]
    if a.getextrema() == (255, 255):
        print("  ! 无透明通道，尝试白底抠除")
        im = flood_clear_white(im)
    im = trim(im)
    scale = target_h / im.height
    if scale < 1:
        im = im.resize((max(1, int(im.width * scale)), target_h), Image.LANCZOS)
    dst = os.path.join(OUT_DIR, name + ".png")
    im.save(dst, optimize=True)
    kb = os.path.getsize(dst) / 1024
    print("  -> %-14s %4dx%-4d  %5.1f KB" % (name + ".png", im.width, im.height, kb))


def flood_clear_white(im, tol=18):
    """从四边向内洪水填充近白色，保留内部高光"""
    from collections import deque
    w, h = im.size
    px = im.load()
    seen = bytearray(w * h)
    q = deque()
    for x in range(w):
        q.append((x, 0)); q.append((x, h - 1))
    for y in range(h):
        q.append((0, y)); q.append((w - 1, y))

    def near_white(p):
        return p[0] > 255 - tol * 4 and p[1] > 255 - tol * 4 and p[2] > 255 - tol * 4

    while q:
        x, y = q.popleft()
        if x < 0 or y < 0 or x >= w or y >= h:
            continue
        i = y * w + x
        if seen[i]:
            continue
        p = px[x, y]
        if not near_white(p):
            continue
        seen[i] = 1
        px[x, y] = (p[0], p[1], p[2], 0)
        q.extend (((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    return im


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(1)
    src, name = sys.argv[1], sys.argv[2]
    th = int(sys.argv[3]) if len(sys.argv) > 3 else TARGET_H
    main(src, name, th)
