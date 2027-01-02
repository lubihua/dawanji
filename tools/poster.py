"""生成带二维码的宣传海报。用法（在 dawanji/ 下）：
uv run -q --no-project --with pillow --with segno python -I tools/poster.py 网址 输出.jpg 中文字体文件
"""
import sys
from pathlib import Path

import segno
from PIL import Image, ImageDraw, ImageFont

url, out, font_file = sys.argv[1:4]
root = Path(__file__).resolve().parent.parent
W, H = 1080, 1640


def font(size, weight=b"Black"):
    f = ImageFont.truetype(font_file, size)
    try:
        f.set_variation_by_name(weight)
    except (OSError, ValueError):
        pass  # 不是可变字体
    return f


bg = Image.open(root / "art/ny-night.webp").convert("RGB")
k = max(W / bg.width, H / bg.height)
bg = bg.resize((round(bg.width * k), round(bg.height * k)), Image.LANCZOS)
left = (bg.width - W) // 2
img = bg.crop((left, 0, left + W, H)).convert("RGBA")
img.alpha_composite(Image.new("RGBA", (W, H), (20, 8, 40, 70)))
draw = ImageDraw.Draw(img)

banner = Image.open(root / "art/banner.webp").convert("RGBA")
banner = banner.resize((1000, round(1000 * banner.height / banner.width)), Image.LANCZOS)
mask = Image.new("L", banner.size, 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, *banner.size), 40, fill=255)
img.paste(banner, (40, 44), mask)


def line(text, y, size, fill="#fff3d6", stroke="#5a1030"):
    draw.text((W / 2, y), text, font=font(size), fill=fill, anchor="mm", stroke_width=max(3, size // 14), stroke_fill=stroke)


top = 44 + banner.height
line("13 款大湾鸡小游戏", top + 78, 76, "#ffd84d")
line("打开就能玩，不用下载", top + 166, 46)

# 二维码：纠错开到最高，中间盖一只大湾鸡也照样扫得出
qr = segno.make(url, error="h", micro=False)
cells = qr.symbol_size(border=0)[0]
unit = 520 // cells
side = unit * cells
code = Image.new("RGB", (side, side), "#ffffff")
cd = ImageDraw.Draw(code)
for r, row in enumerate(qr.matrix):
    for c, on in enumerate(row):
        if on:
            cd.rectangle((c * unit, r * unit, (c + 1) * unit - 1, (r + 1) * unit - 1), fill="#2a1030")
head = Image.open(root / "heads/01.webp").convert("RGBA")
head.thumbnail((side // 5, side // 5), Image.LANCZOS)
pad = side // 4
a = (side - pad) // 2
cd.rounded_rectangle((a, a, a + pad, a + pad), 24, fill="#ffffff")
code.paste(head, ((side - head.width) // 2, (side - head.height) // 2), head)

card = side + 4 * unit * 2
cx, cy = (W - card) // 2, top + 226
draw.rounded_rectangle((cx, cy, cx + card, cy + card), 44, fill="#ffffff", outline="#ffc83a", width=10)
img.paste(code, (cx + 4 * unit, cy + 4 * unit))

line("扫一扫 · 长按识别", cy + card + 72, 56)
draw.text((W / 2, cy + card + 142), url.removeprefix("https://"), font=font(34, b"Bold"), fill="#ffe9f2", anchor="mm", stroke_width=3, stroke_fill="#3a0a28")
img.crop((0, 0, W, min(H, cy + card + 200))).convert("RGB").save(out, quality=88, optimize=True, progressive=True)
