# PROTOTYPE - NOT FOR PRODUCTION
# out/의 png를 게임이 읽는 스크립트로 묶는다. 전장은 큰 것(_l, 3840폭)과 보통 것(2048폭), 풍경(_pano)은 2560폭 하나. python3 pack.py [이름...]
import base64, io, os, sys
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); G = H + '/../../assets/arena/'
HD = "// PROTOTYPE - NOT FOR PRODUCTION / Question: 영웅 2명을 키워 보석을 깨는 카드 대전이 재미있는가? / Date: 2026-12-28\n"
def put(k, im, q):
    b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=5); s = base64.b64encode(b.getvalue()).decode()
    open(G + k + '.js', 'w').write(HD + f"(globalThis.ARENA_DATA ??= {{}})['{k}'] = '{s}';\n"); print(k, im.size, len(s) // 1024, 'KB')
for n in sys.argv[1:] or ['hanok', 'sakura', 'paris', 'fleet', 'azure', 'apadana']:
    a = Image.open(f'{H}/out/{n}.png').convert('RGB'); put(n + '_l', a, 88); put(n, a.resize((2048, 1384), Image.LANCZOS), 88)
    if os.path.exists(p := f'{H}/out/{n}_pano.png'): put(n + '_pano', Image.open(p).convert('RGB'), 86)  # 판만 고쳤으면 풍경은 다시 굽지 않아도 된다
