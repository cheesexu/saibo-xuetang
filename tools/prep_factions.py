# -*- coding: utf-8 -*-
"""派系标志切片 → 统一画布 → assets/mech/。

源图 m1_1849ed0e.jpg（1080×601，"《变形金刚7》官方标志"汇总）切出 9 块，
其中 4 块顶部粘着黄色中文标题，需要先按固定高度裁掉。

每种标志的「标签高度」是目测索引图定下来的（tags 字典），比自动识别可靠。

用法：
  python prep_factions.py <切片目录>
"""
import os, sys
import numpy as np
from scipy import ndimage
from PIL import Image

CANVAS = 512
FILL = 0.90
DST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "mech")

# 切片编号 -> (输出文件名, 顶部要裁掉的像素高度, 是否黑底)
# 裁切高度是按目检残留逐张定的：标签（含黑描边）高约 25–40px，
# 裁到刚好露出标志本体为止，宁可多留也不切标志的尖端。
MAP = {
    "p01": ("faction-union.png", 0, True),      # 《变形金刚7》联合标志（黑底）
    "p02": ("faction-wrecker-new.png", 40, False),  # 雷霆拯救队 新版（红白）
    "p03": ("faction-decepticon.png", 42, False),   # 霸天虎（紫）
    "p04": ("faction-maximal-old.png", 40, False),  # 巨无霸 旧版（绿）
    "p05": ("faction-autobot.png", 0, False),    # 汽车人（红）
    "p06": ("faction-wrecker-old.png", 34, False),  # 雷霆拯救队 旧版（蓝）
    "p07": ("faction-maximal-new.png", 38, False),  # 巨无霸 新版（红）
    "p08": ("faction-mercenary.png", 0, False),  # 雇佣兵（黑）
}


def black_bg_to_alpha(im):
    """联合标志原本压在纯黑方块上：黑即背景，整块黑转透明（标志本身纯橙无黑描边）。"""
    rgb = im.convert("RGB")
    a = np.asarray(rgb).astype(np.int16)
    dark = a.max(axis=2) < 45
    out = np.asarray(rgb.convert("RGBA")).copy()
    out[:, :, 3] = np.where(dark, 0, 255)
    return Image.fromarray(out, "RGBA")


def norm(im, name, is_dark):
    if is_dark:
        im = black_bg_to_alpha(im)
    im = im.convert("RGBA")
    bb = im.split()[3].getbbox()
    if bb:
        im = im.crop(bb)
    w, h = im.size
    s = (CANVAS * FILL) / float(max(w, h))
    im = im.resize((max(1, round(w * s)), max(1, round(h * s))), Image.LANCZOS)
    cv = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    cv.paste(im, ((CANVAS - im.width) // 2, (CANVAS - im.height) // 2), im)
    cv.save(os.path.normpath(os.path.join(DST, name)), optimize=True)
    print("  %-26s 内容 %dx%d" % (name, im.width, im.height))


if __name__ == "__main__":
    src = sys.argv[1]
    os.makedirs(DST, exist_ok=True)
    for key, (name, cut, dark) in MAP.items():
        fp = os.path.join(src, key + ".png")
        if not os.path.exists(fp):
            print("  缺 %s" % key)
            continue
        im = Image.open(fp)
        if cut:
            im = im.crop((0, cut, im.width, im.height))
        norm(im, name, dark)
