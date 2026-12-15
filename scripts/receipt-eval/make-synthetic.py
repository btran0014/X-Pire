"""Draws the synthetic seed receipts for the receipt eval (scripts/receipt-eval/images).

They're clean and flat, so they only catch big regressions. Add real phone photos of
receipts (with a matching file in cases/) for an eval that reflects real use.
Run: python3 scripts/receipt-eval/make-synthetic.py   (needs Pillow and DejaVu Sans Mono)
"""
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = Path(__file__).parent / "images"
FONT = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", 22)

RECEIPTS = {
    "grocery-basic": [
        "CORNER GROCER", "STORE 12  TORONTO ON", "12/10/26  18:42", "",
        "2% MLK GAL          4.28", "BNLS SKNLS CHKN BRST 11.97", "BANANAS 2.1 LB        1.21",
        "LG WHT EGGS 12CT     3.42", "BAG SPINACH 5OZ      2.98", "PAPER TOWELS 6RL     8.97", "",
        "SUBTOTAL            32.83", "HST 13%              1.17", "TOTAL               34.00",
    ],
    "frozen-and-pantry": [
        "NORTHSIDE FOODS #4", "2026-12-12 10:05", "",
        "FRZN PEAS 750G       2.49", "ICE CREAM VAN 1.5L   5.99", "PASTA PENNE 900G     1.79",
        "CND TOMATOES 796ML   1.49", "CHEDDAR OLD 400G     6.99", "GROUND BEEF LEAN     8.42", "",
        "TOTAL               27.17", "VISA ****1111",
    ],
    "no-food": [
        "MAPLE PHARMACY", "2026-12-13 14:20", "",
        "TOOTHPASTE 100ML     3.99", "SHAMPOO 400ML        7.49", "BATTERIES AA 8PK    11.99", "",
        "TOTAL               23.47",
    ],
}


def draw_receipt(name: str, lines: list[str]) -> None:
    random.seed(name)
    width, line_h = 460, 32
    img = Image.new("RGB", (width, 60 + line_h * len(lines)), (250, 248, 240))
    d = ImageDraw.Draw(img)
    for i, text in enumerate(lines):
        d.text((24, 30 + i * line_h), text, fill=(30, 30, 30), font=FONT)
    # A slight tilt and blur, like a phone photo.
    img = img.rotate(random.uniform(-2, 2), expand=True, fillcolor=(90, 90, 90)).filter(ImageFilter.GaussianBlur(0.6))
    img.save(OUT / f"{name}.jpg", quality=85)


def draw_not_a_receipt() -> None:
    img = Image.new("RGB", (640, 480), (120, 170, 210))
    d = ImageDraw.Draw(img)
    d.ellipse((380, 60, 500, 180), fill=(250, 220, 90))
    d.polygon([(0, 480), (220, 220), (420, 480)], fill=(70, 110, 70))
    d.polygon([(260, 480), (470, 260), (640, 480)], fill=(50, 90, 60))
    img.save(OUT / "landscape.jpg", quality=85)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for name, lines in RECEIPTS.items():
        draw_receipt(name, lines)
    draw_not_a_receipt()
    print("wrote", sorted(p.name for p in OUT.iterdir()))
