#!/usr/bin/env python3
"""从原图裁出角色头像，生成头像版牌面。

用法（在 dawanji/ 下）：
  uv run --no-project --with 'rembg[cpu]' --with pillow --with scipy --with 'numpy<2.3' \
      python -I tools/heads.py originals heads

原图需命名为 01.png ~ 22.png，与下面的下巴线一一对应。
"""
import pathlib
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from cutout import SIZE, cut_character, new_session  # noqa: E402

BORDER = 5  # 白边宽度（像素，按成品尺寸）

# 每张图的下巴线，从左到右，线以上的部分保留。
# 坐标系：把角色外接框缩放到长边 800 像素。首尾的 x 同时限定左右范围。
CHINS = {
    1: "0,380 40,420 100,440 150,452 220,458 300,455 350,440 390,410 430,370",
    2: "0,370 90,375 130,420 190,470 250,490 310,478 360,455 400,425 430,412 490,390 570,340",
    3: "0,440 120,440 170,465 200,440 260,448 320,452 390,448 430,432 480,440 550,478 670,480",
    4: "0,350 50,395 100,435 140,440 200,440 260,450 330,455 390,440 440,405 480,370",
    5: "0,330 40,385 100,410 165,420 180,450 230,470 290,465 330,450 380,430 420,390 480,350",
    6: "0,420 60,420 90,400 130,440 180,465 240,468 300,455 360,430 420,400 480,350",
    7: "100,300 120,370 170,420 215,440 260,465 300,485 350,510 400,522 450,515 490,490 540,430 610,330",
    8: "0,350 40,400 90,435 160,447 230,450 300,445 360,430 400,400 450,370",
    9: "0,340 50,380 90,410 150,425 250,430 320,427 380,410 430,370 470,330",
    10: "0,320 50,350 90,385 150,402 250,405 330,402 380,390 430,360 480,320",
    11: "0,350 40,380 100,405 160,418 250,428 330,428 380,415 420,390 480,350",
    12: "0,360 40,400 90,450 150,470 230,488 300,490 370,475 420,440 460,390",
    13: "0,380 40,415 90,440 170,452 260,450 330,438 390,420 440,380",
    14: "0,330 30,350 60,390 90,420 150,438 250,442 330,438 390,420 420,390 490,390",
    15: "0,380 50,420 90,450 150,465 260,468 340,458 400,440 450,410 500,330 540,300",
    16: "0,300 50,330 90,400 140,445 190,462 260,445 330,420 400,400 450,385 500,330",
    17: "0,350 30,380 80,420 140,435 220,465 310,473 370,455 420,420 470,350",
    18: "0,390 40,445 90,490 130,500 180,492 230,468 300,450 370,440 420,420 470,370",
    19: "0,340 40,390 100,420 180,424 280,422 340,412 390,385 450,330",
    20: "0,350 40,430 90,460 140,470 200,450 280,435 350,420 400,395 460,350",
    21: "0,290 60,350 100,385 140,390 200,420 260,450 320,467 370,462 410,430 450,380 490,300",
    22: "0,330 30,370 70,400 120,418 200,428 280,425 340,405 380,370 420,300",
}


def head_tile(cut, chin):
    alpha = np.array(cut.getchannel("A"))
    box = Image.fromarray((alpha > 32).astype(np.uint8) * 255).getbbox()
    scale = max(box[2] - box[0], box[3] - box[1]) / 800
    points = [tuple(map(int, p.split(","))) for p in chin.split()]
    points = [(box[0] + x * scale, box[1] + y * scale) for x, y in points]
    above = Image.new("L", cut.size)
    ImageDraw.Draw(above).polygon(points + [(points[-1][0], 0), (points[0][0], 0)], fill=255)

    # 二值化去掉半透明的残影，只留最大的一块；缩小时边缘会自然变平滑。
    solid = (alpha > 90) & (np.array(above) > 0)
    labels, count = ndimage.label(solid)
    sizes = ndimage.sum_labels(solid, labels, range(1, count + 1))
    solid = ndimage.binary_fill_holes(labels == int(np.argmax(sizes)) + 1)
    # 原贴纸的白边带灰色描边，向内收掉；顺带把锯齿磨平。之后统一套新白边。
    inset = 9 * scale
    solid = ndimage.distance_transform_edt(solid) > inset
    solid = ndimage.gaussian_filter(solid.astype(np.float32), 2 * scale) > 0.5
    head = cut.copy()
    head.putalpha(Image.fromarray(solid.astype(np.uint8) * 255))
    head = head.crop(head.getchannel("A").getbbox())

    inner = SIZE - 2 * BORDER - 4
    k = inner / max(head.size)
    head = head.resize((round(head.width * k), round(head.height * k)), Image.LANCZOS)
    tile = Image.new("RGBA", (SIZE, SIZE))
    tile.paste(head, ((SIZE - head.width) // 2, (SIZE - head.height) // 2))

    y, x = np.ogrid[-BORDER : BORDER + 1, -BORDER : BORDER + 1]
    ring = ndimage.binary_dilation(np.array(tile.getchannel("A")) > 128, x * x + y * y <= BORDER**2)
    backing = Image.new("RGBA", (SIZE, SIZE), "white")
    backing.putalpha(Image.fromarray(ring.astype(np.uint8) * 255))
    return Image.alpha_composite(backing, tile)


def main():
    src, dst = map(pathlib.Path, sys.argv[1:3])
    session = new_session("isnet-general-use")
    for n, chin in CHINS.items():
        cut = cut_character(src / f"{n:02d}.png", session)
        head_tile(cut, chin).save(dst / f"{n:02d}.webp", quality=88, method=6)
        print(n, end=" ", flush=True)


if __name__ == "__main__":
    main()
