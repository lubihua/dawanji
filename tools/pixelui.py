#!/usr/bin/env python3
"""生成像素版界面要用的东西：像素字体（只留用到的字）、主题样式、场景和道具的像素图。

用法（在仓库根目录；改过页面文字后要重新跑，不然新字会退回系统字体）：
  uv run --no-project --with pillow --with numpy --with fonttools --with brotli python -I dawanji/tools/pixelui.py .
"""
import pathlib
import shutil
import sys

import numpy as np
from fontTools import subset
from PIL import Image

PROJECTS = ["dawanji", "dawanji-run", "dawanji-snake", "dawanji-chase", "dawanji-parkour", "dawanji-dance", "dawanji-ludo", "dawanji-food", "dawanji-td", "dawanji-kart", "dawanji-whack", "dawanji-sling"]
# 图集和背景按 4×4 合成一格；道具图标缩到 32 格
BLOCK = 4
ICONS = {"burger", "fries", "cola", "potato", "snail"}

HOME = """
/* 主页：分段的粉色天空 */
body.pixel {
  background:
    linear-gradient(#ffc4d2 0 16%, #ffcfd9 16% 32%, #ffdbe0 32% 48%, #ffe7e5 48% 64%, #fff2e8 64% 80%, #fff8ea 80%);
}
:root[data-theme="dark"] body.pixel { background: linear-gradient(#1c1520 0 25%, #171119 25% 50%, #120e14 50% 75%, #0b0a0e 75%); }
body.pixel h1 img { border-radius: 0; box-shadow: 0 -5px 0 #1a1622, 0 5px 0 #1a1622, -5px 0 0 #1a1622, 5px 0 0 #1a1622; border: 0; }
"""
TREES = """
body.pixel #title, body.pixel #result { background: url(img/bg_color_trees.png) repeat-x left bottom / 256px 256px, #c3e3ff; }
"""


def blocky(image, factor):
    """缩小再原样放大，边缘不留半透明。尺寸不变，图集坐标照用。"""
    image = image.convert("RGBA")
    small = image.convert("RGBa").resize((image.width // factor, image.height // factor), Image.BOX).convert("RGBA")
    pixels = np.array(small)
    pixels[..., 3] = np.where(pixels[..., 3] > 110, 255, 0)
    return Image.fromarray(pixels).resize(image.size, Image.NEAREST)


def characters(root):
    """页面里出现过的所有字。"""
    text = set(map(chr, range(32, 127))) | set("，。！？：；、“”‘’（）《》·…—×‹›▲▼◀▶★☆⏱✹↔↕←→")
    for project in PROJECTS:
        for path in (root / project).glob("*"):
            if path.suffix in {".html", ".js", ".css"}:
                text |= set(path.read_text(encoding="utf-8"))
    return "".join(sorted(c for c in text if c.isprintable()))


def main():
    root = pathlib.Path(sys.argv[1])
    tools = root / "dawanji" / "tools"
    text = characters(root)
    options = subset.Options()
    options.flavor = "woff2"
    font = subset.load_font(tools / "font" / "pixel-full.woff2", options)
    cutter = subset.Subsetter(options)
    cutter.populate(text=text)
    cutter.subset(font)
    theme = (tools / "pixel-theme.css").read_text(encoding="utf-8")
    for project in PROJECTS:
        out = root / project / "pixel"
        out.mkdir(exist_ok=True)
        subset.save_font(font, out / "font.woff2", options)
        shutil.copy(tools / "font" / "OFL.txt", out / "font-OFL.txt")
        extra = HOME if project == "dawanji" else TREES if project not in ("dawanji-run", "dawanji-food", "dawanji-td", "dawanji-kart", "dawanji-whack", "dawanji-sling") else ""
        (out / "theme.css").write_text(theme + extra, encoding="utf-8")
        source = root / project / "img"
        if not source.is_dir():
            continue
        (out / "img").mkdir(exist_ok=True)
        for path in sorted(source.glob("*.png")):
            image = Image.open(path)
            factor = max(1, image.width // 32) if path.stem in ICONS else BLOCK
            blocky(image, factor).save(out / "img" / path.name, optimize=True)
    print(f"{len(text)} 个字符")


if __name__ == "__main__":
    main()
