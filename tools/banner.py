#!/usr/bin/env python3
"""从嘉年华横幅原图裁出首页标题图（避开两个角上的水印）。

用法（在 dawanji/ 下）：
  uv run --no-project --with pillow python -I tools/banner.py originals/banner.png art/banner.webp
"""
import sys

from PIL import Image, ImageDraw

image = Image.open(sys.argv[1]).convert("RGB")
# 左下角水印紧挨着文字底边，用旁边的底色盖掉；右下角的水印直接裁掉。
ImageDraw.Draw(image).rectangle((30, 1395, 230, 1440), fill=image.getpixel((260, 1390)))
image = image.crop((90, 180, 2600, 1425))
image.thumbnail((1200, 1200), Image.LANCZOS)
image.save(sys.argv[2], quality=86, method=6)
