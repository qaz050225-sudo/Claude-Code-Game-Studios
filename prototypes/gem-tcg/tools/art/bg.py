# PROTOTYPE - NOT FOR PRODUCTION
# 메뉴 배경: 카드와 같은 겹종이 풍경. python bg.py 폭 샘플 출력폴더 east west sand ink
from icon import *
X0,X1=-46,146
def ws(f,step=4.):
    p=skia.Path(); xs=np.arange(X0,X1+step,step); p.moveTo(X0,185); p.lineTo(X0,f(X0))
    for a,b in zip(xs[:-1],xs[1:]): e=1e-2; da=(f(a+e)-f(a))/e; db=(f(b)-f(b-e))/e; h=(b-a)/3; p.cubicTo(a+h,f(a)+da*h,b-h,f(b)-db*h,b,f(b))
    p.lineTo(xs[-1],185); p.close(); return p
def rg(f,st=1.4):
    n=int((X1-X0)/st); return poly([(X0,185)]+[(X0+i*st,f(X0+i*st)) for i in range(n+1)]+[(X1,185)])
R0=lambda:rect(X0-6,-10,X1-X0+12,200)
def waves(y,w,o):
    h=w*.42; p=skia.Path(); x=X0-w-o; p.moveTo(x,185); p.lineTo(x,y)
    while x<X1+w: p.cubicTo(x+w*.4,y,x+w*.62,y-h*.4,x+w*.72,y-h); p.cubicTo(x+w*.86,y-h*.75,x+w*.84,y-h*.1,x+w,y); x+=w
    p.lineTo(x,185); p.close(); return p
def flower(x,y,k,t):
    q=skia.Path(); [q.addPath(circ(x+math.cos(t+m*1.2566)*k,y+math.sin(t+m*1.2566)*k,k*.82)) for m in range(5)]; return sub(skia.Simplify(q),circ(x,y,k*.36))
def paint(kind):
    r=random.Random(kind+'7'); s=math.sin
    if kind=='ink':
        c=[hexc(h) for h in('#1c222b','#1a2028','#171d25','#141920','#11161c','#0f1318')]
        curve(R0(),-1,1,.05,mat(hexc('#20272f')))
        for i in range(6):
            q=[74,66,58,50,42,34][i]; w=skia.Path(); pts=[]
            for j in range(240): t=j/240*2*math.pi; k=q+1.5*s(t*11+i*.9)+3.4*s(t*3+i*.7)+2.2*s(t*5+i*1.9); pts.append((50+math.cos(t)*k*1.42,70+s(t)*k*.86))
            w.moveTo(*pts[0]); [w.lineTo(*p) for p in pts[1:]]; w.close(); curve(sub(R0(),w),15-i*2.4,2.,.3,mat(c[i]))
        return
    D,M,L,I,A=map(hexc,PAL[dict(east='c',west='u',sand='p')[kind]]); sky={'east':'#d9c7a2','west':'#9fb3c4','sand':'#7cc0b2'}[kind]; S=hexc(sky); n=8; T=lambda i:mat(mix(mix(S,M,min(1,.22+i*.17)),D,max(0,(i-3)/(n-2.4))*1.05)); Z=lambda i:1.6+i*2.35
    curve(R0(),-1,1,.05,mat(S)); sun={'east':'#e9773f','west':'#f0e2c0','sand':'#f2b45a'}[kind]; sx,sy,sr=(78,60,27) if kind!='sand' else (76,62,29)
    curve(circ(sx,sy,sr),0,1.3,.3,mat(hexc(sun))); g=mat(hexc('#c39a58'),.5,.02); curve(sub(circ(sx,sy,sr+3.2),circ(sx,sy,sr+2.7)),.2,.8,.15,g)
    P=lambda col:mat(col)
    if kind=='east':
        for i in range(n):
            y=70+i*6.6; h=[22,20,16,13,10,8,6,5][i]; a=i*1.7+.6
            p=rg(lambda x:y-h*(abs(s(x*.030+a))**1.3)-h*.4*abs(s(x*.083+a*2))-h*.13*abs(s(x*.24+i*2))) if i<5 else ws(lambda x:y-h*.5*s(x*.04+a)-h*.3*s(x*.09+i))
            if i in(4,5,6):
                for j in range(17): x=X0+4+j*11.4+r.uniform(-4,4); q=r.uniform(8,13)+(i-4)*4; p=U(p,pine(x,y+1.5,q)) if not(20<x<30) else p
            if i==2: p=U(p,cloud(-22,72,1.5),cloud(28,77,1.2),cloud(122,71,1.6))
            curve(p,Z(i),2.05,.26 if i<4 else .06,T(i))
        for x,y,k in((-18,42,1.15),(34,34,.8),(120,46,1.0)): curve(cloud(x,y,k),2.2,1.3,.3,P(mix(S,[1,1,1],.55)))
        for j in range(13): x=108+r.uniform(0,30); y=24+r.uniform(0,16)+abs(x-124)*.2; curve(flower(x,y,r.uniform(1.6,3),r.random()*6),19+j*.07,1.,.25,P(mix(hexc('#e58aa4'),[1,.95,.94],r.random()*.6)))
        b=skia.Path(); b.moveTo(141,18); b.cubicTo(132,26,124,25,112,34); b.lineTo(111.4,33.2); b.cubicTo(122,24,131,24,139,15); b.close(); b=U(b,poly([(126,25.4),(120,41),(119.2,40.7),(124.4,25.8)])); curve(b,17,1.6,.3,P(D))
    elif kind=='west':
        for x,y,k in((-20,40,1.3),(30,33,.9),(122,42,1.2),(112,62,.8)): curve(cloud(x,y,k),2.2,1.3,.3,P(mix(S,[1,1,1],.5)))
        def cas(y,ts,m):
            p=rect(X0-4,y,X1-X0+8,90)
            for x in np.arange(X0,X1,m): p=U(p,rect(float(x),y-m*.55,m*.52,m))
            for x,w,h,ro in ts: p=U(p,tower(x,y+2,w,h,ro))
            return p
        curve(cas(82,[(-34,7,20,1.6),(-24,10,33,1.5),(-13,6,24,1.8),(2,7,16,1.5),(108,8,28,1.6),(119,12,40,1.4),(131,7,26,1.8)],4.2),Z(0),2,.18,T(1)); curve(cas(89,[(-38,12,20,1.2),(-4,9,13,1.3),(100,8,13,1.4),(138,12,24,1.2)],5),Z(1),2,.2,T(2))
        for i in range(2,n): 
            curve(waves(84+i*5.6-(0 if i>2 else 1),9+i*2.4,r.random()*9),Z(i),2.05,.26,T(i))
            if i in(2,4):
                sh=icon('u11' if i==2 else 'u05',14 if i==2 else -14,81 if i==2 else 85,19 if i==2 else 33); curve(grow(sh,.35),Z(i)+2.15,.9,.18,P(mix(I,L,.1) if i==4 else mix(I,L,.45)))
    else:
        for i in range(n):
            if i<3:
                y=80+i*6; p=rect(X0-4,y,X1-X0+8,90)
                for x,w,h in ([(-32,12,13),(-14,20,22),(3,10,11),(106,12,13),(124,24,26)],[(-40,14,14),(-24,9,9),(12,14,14),(26,8,8),(98,9,9),(112,14,14),(140,16,16)],[(-6,12,12),(-34,20,19),(132,18,18),(104,7,7)])[i]: p=U(p,dome(x,y-6+r.uniform(-2,1),w,h))
                for x in ([-4.5,-25,112,136],[4,34,92,122],[-19,8,120,144])[i]: p=U(p,rect(x-1.1,y-28,2.2,60),dome(x,y-27,4.6,5.6))
                curve(p,Z(i),2.05,.18,T(i+.6))
            else:
                y=76+i*6.5; curve(ws(lambda x:y-5.2*s(x*.034+i*1.9)-2*s(x*.08+i)),Z(i),2.05,.3,T(i))
        cm=icon('p39',2,92,17); curve(grow(cm,.3),Z(3)+2.2,.9,.18,P(mix(D,M,.35))); cm=icon('p39',-14,94.5,15); curve(grow(cm,.3),Z(3)+2.2,.9,.18,P(mix(D,M,.35)))
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True)
    for k in ids:
        s=reset(); s.render.resolution_x=W; s.render.resolution_y=round(W*9/16); stage(s,None); s.camera.data.ortho_scale=177; paint(k); s.render.filepath=f'{OUT}/{k}.png'; bpy.ops.render.render(write_still=True); print('OK',k,flush=True)
