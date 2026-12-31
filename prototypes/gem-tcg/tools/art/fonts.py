# PROTOTYPE - NOT FOR PRODUCTION
# 게임에 나오는 글자만 남긴 글꼴 만들기. python fonts.py 글꼴폴더 spectral폴더
import subprocess,base64,glob
import sys,os;G=os.path.dirname(os.path.abspath(__file__))+'/../../';F,S=sys.argv[1]+'/',sys.argv[2]+'/'
t=''.join(open(f).read() for f in glob.glob(G+'js/*.js')+[G+'config.js',G+'index.html',G+'style.css'])
t=''.join(sorted(set(c for c in t if ord(c)>31)))+''.join(map(chr,range(32,127)))+'×−…'+''.join(bytes([a,b]).decode('euc-kr') for a in range(0xb0,0xc9) for b in range(0xa1,0xff))
open(F+'t.txt','w').write(''.join(sorted(set(t)))); open(F+'n.txt','w').write('0123456789+-−×/:.,()~%')
css='/* PROTOTYPE - NOT FOR PRODUCTION / Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가? / Date: 2026-12-27\n   Hahmlet, Spectral, IBM Plex Sans KR: SIL Open Font License 1.1, 쓰는 글자만 남김 */\n'
for f,n,w,c in ((F+'hah.ttf','Hahmlet','500 800','t'),(S+'spectral-latin-800-normal.woff2','Spectral','800','n'),(F+'plex-Regular.ttf','IBM Plex Sans KR','400','t'),(F+'plex-SemiBold.ttf','IBM Plex Sans KR','600','t')):
    subprocess.run(['pyftsubset',f,'--text-file='+F+c+'.txt','--flavor=woff2','--output-file='+F+'o.woff2','--layout-features=*'],check=True)
    b=open(F+'o.woff2','rb').read();print(n,w,len(b)//1024,'KB');css+=f"@font-face{{font-family:'{n}';font-weight:{w};font-display:block;src:url(data:font/woff2;base64,{base64.b64encode(b).decode()}) format('woff2')}}\n"
open(G+'assets/fonts.css','w').write(css)
