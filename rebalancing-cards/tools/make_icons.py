"""Draws the home-screen icons into app/icons/. Needs Pillow (pip install pillow).
Usage: python tools/make_icons.py"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "app" / "icons"
INK, PAPER, RED, LINE = "#1c1a17", "#fffdf8", "#b4432c", "#cfc7b6"

def draw(size):
    s = size / 512
    im = Image.new("RGB", (size, size), INK)
    d = ImageDraw.Draw(im)
    # three stacked cards, kept inside the central safe zone for round/squircle masks
    for i, (dx, dy, fill) in enumerate([(-34, 44, "#8d877b"), (-17, 22, "#c9c2b3"), (0, 0, PAPER)]):
        x0, y0, x1, y1 = 156 + dx, 120 + dy, 372 + dx, 384 + dy
        d.rounded_rectangle([x0 * s, y0 * s, x1 * s, y1 * s], radius=26 * s, fill=fill)
    d.rounded_rectangle([156 * s, 120 * s, 372 * s, 160 * s], radius=26 * s, fill=RED)
    d.rectangle([156 * s, 142 * s, 372 * s, 160 * s], fill=RED)
    for y, w in [(200, 170), (236, 170), (272, 120)]:
        d.rounded_rectangle([180 * s, y * s, (180 + w) * s, (y + 14) * s], radius=7 * s, fill=LINE)
    d.rounded_rectangle([180 * s, 322 * s, 262 * s, 352 * s], radius=10 * s, fill=RED)
    return im

big = draw(1024)
for name, size in [("icon-512.png", 512), ("icon-192.png", 192), ("apple-touch-icon.png", 180), ("favicon-32.png", 32)]:
    big.resize((size, size), Image.LANCZOS).save(OUT / name)
    print(name)
