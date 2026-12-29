# PROTOTYPE - NOT FOR PRODUCTION
# 구운 PNG를 webp로 줄여 assets/arena/<이름>.js에 담는다. 파일에서 바로 연 게임(file://)은 그림 파일을 WebGL에 올리지 못해서 스크립트에 넣는다.
#   python pack.py <구운 폴더> <게임 폴더>
import sys, glob, os, io, base64
from PIL import Image, ImageEnhance, ImageFilter, ImageChops
TOE = [round(v + k * max(0, 1 - v / 56) ** 2) for k in (7, 9, 14) for v in range(256)]  # 틈새 그늘이 새까맣게 묻히지 않게 어두운 끝만 남색 쪽으로 든다
src, root = sys.argv[1:3]; out = f'{root}/assets/arena'; os.makedirs(out, exist_ok=True)
for f in sorted(glob.glob(f'{src}/*_board.png') + glob.glob(f'{src}/*_vista.png')):
    n = os.path.basename(f)[:-4]; b = io.BytesIO(); im = Image.open(f).convert('RGB'); im = ImageEnhance.Contrast(ImageEnhance.Color(im).enhance(1.16)).enhance(1.05).filter(ImageFilter.UnsharpMask(1.2, 45, 2)).point(TOE); im.save(b, 'WEBP', quality=86, method=6); d = b.getvalue()
    open(f'{out}/{n}.js', 'w').write(f"Arena.pic['{n}'] = 'data:image/webp;base64,{base64.b64encode(d).decode()}';\n"); print(n, len(d) // 1024, 'KB')
    if n.endswith('_board'):  # 움직일 곳. 불빛은 둘레로 번지게 넓힌다
        r, g, bl = Image.open(f.replace('_board', '_mask')).convert('RGB').split(); g = ImageChops.lighter(g, g.filter(ImageFilter.GaussianBlur(16)).point(lambda v: min(255, v * 3))); b = io.BytesIO(); Image.merge('RGB', (r.filter(ImageFilter.GaussianBlur(1)), g, bl.filter(ImageFilter.GaussianBlur(2)))).save(b, 'WEBP', quality=70, method=6)
        open(f'{out}/{n}.js', 'a').write(f"Arena.pic['{n[:-6]}_mask'] = 'data:image/webp;base64,{base64.b64encode(b.getvalue()).decode()}';\n")
