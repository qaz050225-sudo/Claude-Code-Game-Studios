"""Slices the visual-novel expression sheets into one WebP per expression.

Each sheet is a grid of busts on a transparent background (row-major order). Every
expression of one character is cut with the same box (the union of all cells), so
swapping expressions in game never moves the bust. Busts are scaled to one height.

Usage: python3 tools/portraits.py <folder with the sheets> [id ...]  (ids: only those sheets)
Writes assets/portraits/<id>/<expression>.webp and prints the frame sizes.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

TARGET_H = 480   # bust height in pixels after scaling
QUALITY = 88

# id: (sheet file, columns, rows, expression names in row-major order)
SHEETS = {
    'merlin': ('0aba7213-image.png', 3, 1, ['smile', 'neutral', 'cold']),
    'galahad': ('513ed4b8-image.png', 3, 2, ['neutral', 'gaze', 'smile', 'weary', 'worried', 'resolute']),
    'protagonist': ('7fd2c2f2-image.png', 3, 2, ['neutral', 'nervous', 'serious', 'surprised', 'sad', 'angry']),
    'namo': ('79366fcd-image.png', 3, 2, ['smile', 'awkward', 'serious', 'laugh', 'surprised', 'troubled']),
    'najo': ('0b1eeacf-image.png', 3, 2, ['grin', 'smirk', 'annoyed', 'laugh', 'glare', 'worried']),
    'lancelot': ('82787264-image.png', 3, 2, ['neutral', 'stern', 'unimpressed', 'frown', 'angry', 'smile']),
    'gawain': ('8f33d53a-image.png', 3, 2, ['smile', 'laugh', 'serious', 'prayer', 'troubled', 'confident']),
    'gareth': ('c347ea01-image.png', 3, 2, ['grin', 'excited', 'surprised', 'laugh', 'chatter', 'pout']),
    'mordred': ('c6917274-image.png', 3, 2, ['neutral', 'sidelong', 'surprised', 'flustered', 'gloomy', 'smile']),
    'urban': ('578f427e-image.png', 3, 1, ['frown', 'neutral', 'weary']),
}


def main(src: Path, out: Path, only=None) -> None:
    for cid, (fname, cols, rows, names) in SHEETS.items():
        if only and cid not in only:
            continue
        sheet = Image.open(src / fname).convert('RGBA')
        w, h = sheet.size
        cw, ch = w // cols, h // rows
        cells = [sheet.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch)) for r in range(rows) for c in range(cols)]
        # union bounding box of solid pixels across all cells (cell-relative)
        boxes = []
        for cell in cells:
            a = np.array(cell)[:, :, 3]
            ys, xs = np.where(a > 24)
            boxes.append((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
        box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
        scale = TARGET_H / (box[3] - box[1])
        size = (round((box[2] - box[0]) * scale), TARGET_H)
        (out / cid).mkdir(parents=True, exist_ok=True)
        for name, cell in zip(names, cells):
            img = cell.crop(box).resize(size, Image.LANCZOS)
            img.save(out / cid / f'{name}.webp', 'WEBP', quality=QUALITY, method=6)
        print(cid, size)


if __name__ == '__main__':
    main(Path(sys.argv[1]), Path('assets/portraits'), set(sys.argv[2:]))
