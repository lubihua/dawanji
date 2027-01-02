#!/usr/bin/env python3
"""把各游戏的角色图做成像素版，放到各自的 pixel/ 目录下（文件名不变）。

用法（在仓库根目录）：
  uv run --no-project --with pillow --with numpy python -I dawanji/tools/pixel.py .
换过角色图之后要重新跑一次。
"""
import pathlib
import sys

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

INK = (22, 18, 26, 255)  # 黑色描边
SCALE = 4  # 一个像素格放大成几个真实像素
# 输出目录: (原图目录, 像素格边长, 张数)。原图都用不带贴纸白边的版本，免得黑边里再套一圈白
SOURCES = {
    "dawanji/pixel/heads": ("dawanji-snake/heads", 80, 22),
    "dawanji/pixel/assets": ("dawanji-run/chars", 128, 20),
    "dawanji-run/pixel/chars": ("dawanji-run/chars", 112, 22),
    "dawanji-snake/pixel/heads": ("dawanji-snake/heads", 72, 22),
    "dawanji-chase/pixel/heads": ("dawanji-chase/heads", 72, 22),
    "dawanji-parkour/pixel/chars": ("dawanji-run/chars", 112, 22),
    "dawanji-dance/pixel/chars": ("dawanji-run/chars", 112, 22),
    "dawanji-ludo/pixel/heads": ("dawanji-snake/heads", 72, 22),
    "dawanji-food/pixel/chars": ("dawanji-run/chars", 112, 22),
    "dawanji-td/pixel/chars": ("dawanji-run/chars", 112, 22),
    "dawanji-kart/pixel/chars": ("dawanji-run/chars", 112, 22),
    "dawanji-whack/pixel/heads": ("dawanji-snake/heads", 72, 22),
    "dawanji-sling/pixel/heads": ("dawanji-snake/heads", 72, 22),
}


def paint(rgb, colors):
    """提亮一点颜色，再压成有限的几种，才像像素画。"""
    rgb = ImageEnhance.Color(rgb).enhance(1.25)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.08)
    rgb = rgb.filter(ImageFilter.UnsharpMask(radius=1, percent=90))
    return rgb.quantize(colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")


def pixelate(image, grid, ink=INK):
    image = image.convert("RGBA")
    line = max(2, round(grid / 40))  # 描边粗几格
    k = (grid - 2 * line) / max(image.size)
    size = (max(1, round(image.width * k)), max(1, round(image.height * k)))
    small = image.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA")
    solid = np.array(small.getchannel("A")) > 110
    out = paint(small.convert("RGB"), 64).convert("RGBA")
    out.putalpha(Image.fromarray((solid * 255).astype(np.uint8)))
    tile = Image.new("RGBA", (size[0] + 2 * line, size[1] + 2 * line))
    tile.paste(out, (line, line))
    pixels = np.array(tile)
    body = pixels[..., 3] > 0
    grown = body.copy()
    for _ in range(line):
        near = grown.copy()
        near[1:] |= grown[:-1]
        near[:-1] |= grown[1:]
        near[:, 1:] |= grown[:, :-1]
        near[:, :-1] |= grown[:, 1:]
        grown = near
    pixels[grown & ~body] = ink
    pixels[pixels[..., 3] == 0] = 0
    tile = Image.fromarray(pixels)
    # 保持原图的宽高比，页面布局不用改
    frame = (round(image.width * k) + 2 * line, round(image.height * k) + 2 * line)
    return tile.resize((frame[0] * SCALE, frame[1] * SCALE), Image.NEAREST)


def main():
    root = pathlib.Path(sys.argv[1])
    for folder, (source, grid, count) in SOURCES.items():
        target = root / folder
        target.mkdir(parents=True, exist_ok=True)
        for path in sorted((root / source).glob("*.webp"))[:count]:
            pixelate(Image.open(path), grid).save(target / path.name, lossless=True, method=6)
        print(f"{folder} <- {source}: {count}")
    # 美食街和大冒险的场景是渲染图：按 4×4 合成一格
    for project in ("dawanji-food", "dawanji-run", "dawanji-td", "dawanji-whack", "dawanji-sling"):
        scenes = root / project / "pixel/art"
        scenes.mkdir(parents=True, exist_ok=True)
        for path in sorted((root / project / "art").glob("*.webp")):
            if path.name.startswith("thumb-"):
                continue  # 缩略图由 dawanji-td/tools/thumbs.py 从两套大图各自缩出来
            image = Image.open(path).convert("RGBA")
            small = image.convert("RGBa").resize((image.width // 4, image.height // 4), Image.BOX).convert("RGBA")
            pixels = np.array(small)
            pixels[..., 3] = np.where(pixels[..., 3] > 110, 255, 0)
            Image.fromarray(pixels).resize(image.size, Image.NEAREST).save(scenes / path.name, lossless=True, method=6)
    banner = Image.open(root / "dawanji/art/banner.webp").convert("RGB")
    small = banner.resize((480, round(banner.height * 480 / banner.width)), Image.LANCZOS)
    big = paint(small, 96).resize((small.width * 3, small.height * 3), Image.NEAREST)
    (root / "dawanji/pixel/art").mkdir(parents=True, exist_ok=True)
    big.save(root / "dawanji/pixel/art/banner.webp", lossless=True, method=6)
    print("banner")


if __name__ == "__main__":
    main()
