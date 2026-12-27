# PROTOTYPE - NOT FOR PRODUCTION
# 구운 png를 게임이 읽는 스크립트로 묶는다. python pack.py
import json,base64,io,os,glob
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__)); G=H+'/../../assets/'; D=json.load(open(H+'/defs.json')); os.makedirs(G+'cards',exist_ok=True)
HD="// PROTOTYPE - NOT FOR PRODUCTION / Question: 영웅 2명을 키워 보석을 깨는 카드 대전이 재미있는가? / Date: 2026-12-27\n"
b64=lambda im,q:(lambda b:(im.save(b,'WEBP',quality=q,method=6),base64.b64encode(b.getvalue()).decode())[1])(io.BytesIO())
grp={};n=0;tot=0
for f in sorted(glob.glob(H+'/full/*.png')):
    id=os.path.basename(f)[:-4]; src=Image.open(f).convert('RGB'); g='back' if id=='back' else {'h':'f'}.get(D[id]['nat'],D[id]['nat']); o=G+f'cards/{id}.js'
    grp.setdefault(g,{})[id]=b64(src.resize((512,717),Image.LANCZOS),90)
    if id!='back' and (not os.path.exists(o) or os.path.getmtime(o)<os.path.getmtime(f)): open(o,'w').write(HD+f"CARD_ART['{id}_l'] = '{b64(src,93)}';\n")
    n+=1; tot+=os.path.getsize(o) if id!='back' else 0
for g,L in grp.items(): open(G+f'cards/m_{g}.js','w').write(HD+'Object.assign(CARD_ART, '+json.dumps(L)+');\n'); print(g,len(L),os.path.getsize(G+f'cards/m_{g}.js')//1024,'KB')
print(n,'장, 큰 그림',tot//1024,'KB')
for k in('east','west','sand','ink'):
    f=next((p for p in(H+f'/bg/{k}.png',H+f'/bg0/{k}.png') if os.path.exists(p)),None); s=b64(Image.open(f).convert('RGB'),88); open(G+f'arena/m_{k}.js','w').write(HD+f"(globalThis.ARENA_DATA ??= {{}}).m_{k} = '{s}';\n"); print(k,f[-14:],len(s)//1024,'KB')
