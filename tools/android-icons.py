"""Android launcher icons and splash from the PWA icons in assets/app (run after `npm run icons`).

Writes android/app/src/main/res/mipmap-*/ic_launcher*.png (nearest-neighbour, pixel art stays
sharp) and the dark launcher background colour. Usage: python3 tools/android-icons.py
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / 'android/app/src/main/res'
ICON = Image.open(ROOT / 'assets/app/icon-512.png').convert('RGBA')
MASK = Image.open(ROOT / 'assets/app/icon-maskable-512.png').convert('RGBA')
# launcher icon px and adaptive foreground px per density
SIZES = {'mdpi': (48, 108), 'hdpi': (72, 162), 'xhdpi': (96, 216), 'xxhdpi': (144, 324), 'xxxhdpi': (192, 432)}

for dens, (icon, fg) in SIZES.items():
    d = RES / f'mipmap-{dens}'
    d.mkdir(parents=True, exist_ok=True)
    ICON.resize((icon, icon), Image.NEAREST).save(d / 'ic_launcher.png')
    ICON.resize((icon, icon), Image.NEAREST).save(d / 'ic_launcher_round.png')
    # adaptive foreground: the maskable art fills the 108dp canvas; its safe zone holds the emblem
    MASK.resize((fg, fg), Image.NEAREST).save(d / 'ic_launcher_foreground.png')

(RES / 'values/ic_launcher_background.xml').write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#050507</color>\n</resources>\n')
print('android icons written')
