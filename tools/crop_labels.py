# -*- coding: utf-8 -*-
"""裁掉切片顶部粘连的标题文字。

设定图上的中文标签常常紧贴标志上方，8 连通会把它们并进同一个 bbox。
这里用 alpha 行投影找"第一段空白带"，从空白带之后开始裁，只留标志本体。

用法：
  python crop_labels.py <目录>   # 就地处理目录下 p*.png
"""
import os, sys, glob
import numpy as np
from PIL import Image

GAP = 2      # 连续空白行数达到此值才算分隔
ALPHA = 40


def trim(im):
    a = np.asarray(im.split()[3])
    rows = (a > ALPHA).sum(axis=1)
    blank = rows == 0
    n = len(blank)
    i = 0
    while i < n and not blank[i]:
        i += 1
    # 跳过第一段空白
    j = i
    while j < n and blank[j]:
        j += 1
    if i == n or (j - i) < GAP or j >= n:
        return im, False
    # 还要确认裁掉的部分确实很短（是标题带，而不是把主体切了）
    if i > len(rows) * 0.45:
        return im, False
    return im.crop((0, j, im.width, im.height)), True


if __name__ == "__main__":
    d = sys.argv[1]
    for fp in sorted(glob.glob(os.path.join(d, "p*.png"))):
        im = Image.open(fp).convert("RGBA")
        out, cut = trim(im)
        out.save(fp)
        print("  %-10s %s  %dx%d -> %dx%d" % (
            os.path.basename(fp), "裁标签" if cut else "保持",
            im.width, im.height, out.width, out.height))
