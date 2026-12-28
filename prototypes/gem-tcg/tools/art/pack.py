# PROTOTYPE - NOT FOR PRODUCTION
# 구운 png를 게임이 읽는 스크립트로 묶는다.
#   python3 pack.py cards 폴더            카드: 작은 그림은 세력별 묶음 m_*.js, 큰 그림은 카드마다 한 파일
#   python3 pack.py bg 폴더 east west ... 메뉴 배경: 3840폭은 m_이름_l.js, 1920폭은 m_이름.js
import json, base64, io, os, glob, sys
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); G = H + '/../../assets/'; kind, src, *names = sys.argv[1:]
HD = "// PROTOTYPE - NOT FOR PRODUCTION / Question: 영웅 2명을 키워 보석을 깨는 카드 대전이 재미있는가? / Date: 2026-12-28\n"
def b64(im, q): b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); return base64.b64encode(b.getvalue()).decode()
if kind == 'cards':
    D = json.load(open(H + '/defs.json')); grp = {}; tot = 0; files = sorted(glob.glob(src + '/*.png')); miss = set(D) - {os.path.basename(f)[:-4] for f in files}
    if miss: sys.exit('빠진 카드: ' + ' '.join(sorted(miss)))
    for f in files:
        id = os.path.basename(f)[:-4]; im = Image.open(f).convert('RGB'); g = 'back' if id == 'back' else {'h': 'f'}.get(D[id]['nat'], D[id]['nat'])
        grp.setdefault(g, {})[id] = b64(im.resize((512, 717), Image.LANCZOS), 90)
        if id != 'back': s = b64(im, 93); tot += len(s); open(G + f'cards/{id}.js', 'w').write(HD + f"CARD_ART['{id}_l'] = '{s}';\n")
    for g, L in grp.items(): open(G + f'cards/m_{g}.js', 'w').write(HD + 'Object.assign(CARD_ART, ' + json.dumps(L) + ');\n'); print(g, len(L), sum(map(len, L.values())) // 1024, 'KB')
    print(len(files), '장, 큰 그림', tot // 1024, 'KB')
else:
    for k in names:
        im = Image.open(f'{src}/{k}.png').convert('RGB')
        for n, a in [('_l', im), ('', im.resize((1920, 1080), Image.LANCZOS))]: s = b64(a, 90); open(G + f'arena/m_{k}{n}.js', 'w').write(HD + f"(globalThis.ARENA_DATA ??= {{}}).m_{k}{n} = '{s}';\n"); print(k + n, a.size, len(s) // 1024, 'KB')
