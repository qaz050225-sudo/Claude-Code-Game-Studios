#!/usr/bin/env python3
"""Draws the app icons (assets/app/): a pixel sword standing over the round table at dusk.

32×32 grid, nearest-neighbour scaled. Regular icons keep a margin; the maskable icon keeps
the art inside the central safe zone (80%) so a phone's round mask never cuts the sword.
Usage: python3 tools/app-icons.py
"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / 'assets/app'
BG, RING, RING2, BLADE, EDGE, GUARD, GRIP, GLOW = '#050507', '#5a3a24', '#8a5a34', '#e8e0d0', '#a8a094', '#e8b46a', '#6a4224', '#ffd894'


def art():
    im = Image.new('RGBA', (32, 32), BG)
    d = ImageDraw.Draw(im)
    d.ellipse([3, 15, 28, 27], outline=RING2, width=2)   # the round table, seen low
    d.ellipse([6, 18, 25, 24], fill=RING)
    d.rectangle([15, 3, 16, 20], fill=BLADE)              # blade
    d.point([(16, y) for y in range(4, 20)], fill=EDGE)
    d.point([(15, 2), (16, 2)], fill=GLOW)
    d.rectangle([11, 21, 20, 22], fill=GUARD)            # crossguard
    d.rectangle([15, 23, 16, 27], fill=GRIP)             # grip
    d.rectangle([14, 28, 17, 29], fill=GUARD)            # pommel
    return im


def save(size, name, safe=1.0):
    base = art()
    inner = int(size * safe) // 32 * 32 or 32
    icon = Image.new('RGBA', (size, size), BG)
    a = base.resize((inner, inner), Image.NEAREST)
    icon.paste(a, ((size - inner) // 2, (size - inner) // 2))
    icon.save(OUT / name)


OUT.mkdir(parents=True, exist_ok=True)
save(192, 'icon-192.png')
save(512, 'icon-512.png')
save(512, 'icon-maskable-512.png', safe=0.75)
save(180, 'apple-touch-icon.png')
print('icons ->', OUT)
