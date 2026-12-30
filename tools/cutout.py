#!/usr/bin/env python3
"""把贴纸原图抠成透明背景的方形牌面。

用法（在 dawanji/ 下）：
  uv run --no-project --with 'rembg[cpu]' --with pillow --with scipy --with 'numpy<2.3' python -I tools/cutout.py <原图目录> assets

原图按文件名排序，输出为 01.webp、02.webp ……
"""
import pathlib
import sys

import numpy as np
from PIL import Image
from rembg import new_session, remove
from scipy import ndimage

SIZE = 256

def cut_character(path, session):
    """返回原图尺寸的 RGBA：只保留角色本身。"""
    image = Image.open(path).convert("RGB")
    # 右下角是“豆包 AI 生成”水印，不参与抠图；页面底部另行注明图片来源。
    w, h = image.size
    image.paste((244, 244, 244), (int(w * 0.72), int(h * 0.93), w, h))
    cut = remove(image, session=session)

    # 只保留最大的连通区域，去掉零星噪点和地面阴影碎片。
    alpha = np.array(cut.getchannel("A"))
    labels, count = ndimage.label(alpha > 128)
    sizes = ndimage.sum_labels(np.ones_like(alpha), labels, range(1, count + 1))
    keep = ndimage.binary_dilation(labels == int(np.argmax(sizes)) + 1, iterations=3)
    alpha[~keep] = 0
    cut.putalpha(Image.fromarray(alpha))
    return cut


def save_tile(cut, target):
    """裁掉四周空白，缩放后居中放进方形牌面。"""
    solid = cut.getchannel("A").point(lambda a: 255 if a > 32 else 0)
    cut = cut.crop(solid.getbbox())
    cut.thumbnail((SIZE, SIZE), Image.LANCZOS)
    tile = Image.new("RGBA", (SIZE, SIZE))
    tile.paste(cut, ((SIZE - cut.width) // 2, (SIZE - cut.height) // 2))
    tile.save(target, quality=88, method=6)


def main():
    src, dst = map(pathlib.Path, sys.argv[1:3])
    session = new_session("isnet-general-use")
    for n, path in enumerate(sorted(src.glob("*.png")), 1):
        save_tile(cut_character(path, session), dst / f"{n:02d}.webp")
        print(f"{n:02d} <- {path.name}")


if __name__ == "__main__":
    main()
