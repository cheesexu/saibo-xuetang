# -*- coding: utf-8 -*-
"""抹掉设定图上的中文黄色标题，再交给 slice_sheet 切。

派系标志图上的标签统一是"黄字 + 黑描边"，而标志本体（红/紫/黑/绿/蓝）不含黄色，
所以按颜色识别黄色像素、膨胀几圈后涂白即可，不会伤到标志。

用法：
  python strip_titles.py <源图> <输出图>
"""
import sys
import numpy as np
from scipy import ndimage
from PIL import Image


def main():
    src, dst = sys.argv[1], sys.argv[2]
    im = Image.open(src).convert("RGB")
    a = np.asarray(im).astype(np.int16)
    r, g, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    # 黄字：亮黄，蓝很低，且 G 与 R 接近（绿色标志的 G 远大于 R，必须排除）
    yellow = (r > 150) & (g > 120) & (b < 110) & ((r - b) > 60) & ((g - r) < 45)
    # 标签是横条，取每块 bbox 外扩后整条涂白，连黑描边一起去掉
    lbl, n = ndimage.label(ndimage.binary_dilation(yellow, np.ones((5, 5), bool)))
    a2 = a.copy()
    for i, sl in enumerate(ndimage.find_objects(lbl)):
        if sl is None:
            continue
        y0, y1 = sl[0].start, sl[0].stop
        x0, x1 = sl[1].start, sl[1].stop
        # 标签特征：横条，高 12–52px、宽 > 70px。标志本体和碎片都不符合
        if not (12 <= (y1 - y0) <= 52 and (x1 - x0) > 70):
            continue
        a2[max(0, y0 - 8):y1 + 8, max(0, x0 - 8):x1 + 8] = 255
    Image.fromarray(a2.astype(np.uint8)).save(dst)
    print("抹掉标题块 %d 个 -> %s" % (n, dst))


if __name__ == "__main__":
    main()
