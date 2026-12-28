# PROTOTYPE - NOT FOR PRODUCTION
"""고치기 전과 고친 뒤 화면을 위아래로 붙인다. python3 tools/qa/compare.py 전폴더 뒤폴더 출력.webp 1920x1080 960 장면 장면 …"""
import os, sys
from PIL import Image, ImageDraw
a, b, out, size, w, *names = sys.argv[1:]; w = int(w); W, H = map(int, size.split('x')); h = round(w * H / W); G = 12
im = Image.new('RGB', ((w + G) * len(names) - G, h * 2 + G), '#f5ebd6')
for i, n in enumerate(names):
    for j, d in enumerate((a, b)):
        f = f'{d}/{n}_{size}.png'
        if not os.path.exists(f): sys.exit(f'없음 {f}')
        im.paste(Image.open(f).convert('RGB').resize((w, h), Image.LANCZOS), (i * (w + G), j * (h + G)))
im.save(out, quality=90, method=6); print(out, im.size, os.path.getsize(out) // 1024, 'KB')
