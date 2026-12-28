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

def stroke(p,w,cap=True):
    pa=skia.Paint(Style=skia.Paint.kStroke_Style,StrokeWidth=w,StrokeJoin=skia.Paint.kRound_Join,StrokeCap=skia.Paint.kRound_Cap if cap else skia.Paint.kButt_Cap); st=skia.Path(); r=pa.getFillPath(p,st); return skia.Simplify(r if isinstance(r,skia.Path) else st)
def bez(*q):
    p=skia.Path(); p.moveTo(*q[0]); [p.cubicTo(*a) for a in q[1:]]; return p
def ell(x,y,a,b): p=skia.Path(); p.addOval(skia.Rect.MakeXYWH(x-a,y-b,2*a,2*b)); return p
def rr(x,y,w,h,r): p=skia.Path(); p.addRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x,y,w,h),r,r)); return p
def arch(x,y,w,h):
    """끝이 뾰족한 아치 구멍. x 가운데, y 바닥"""
    p=skia.Path(); a=w/2; p.moveTo(x-a,y); p.lineTo(x-a,y-h*.55); p.cubicTo(x-a,y-h*.8,x-a*.45,y-h*.9,x,y-h); p.cubicTo(x+a*.45,y-h*.9,x+a,y-h*.8,x+a,y-h*.55); p.lineTo(x+a,y); p.close(); return p
def fog(x,y,w,k,r):
    """길게 누운 안개: 끝이 둥근 띠를 엇갈려 쌓는다"""
    p=rr(x-w/2,y-1.1*k,w,2.2*k,1.1*k)
    for i in range(5): q=w*r.uniform(.16,.34); a=x+r.uniform(-.42,.3)*w; p=U(p,rr(a,y-r.uniform(1.6,3.2)*k,q,2.6*k,1.3*k))
    return p
def pinetree(x,y,h,r,lean=1):
    """휘어 자란 소나무: 굽은 줄기와 층층이 누운 잎 뭉치. (줄기, 잎)"""
    L=lean*h*.16; tr=stroke(bez((x,y+h*.2),(x-L*.6,y-h*.2,x+L*1.5,y-h*.4,x+L*.6,y-h*.82)),h*.05); lf=skia.Path()
    for t,s,w in((.40,-1,.24),(.55,1,.27),(.70,-1,.23),(.84,.6,.24),(.97,.1,.19)):
        w*=r.uniform(.9,1.12); cx=x+L*(.75 if t>.4 else .3)+s*h*w*.62*lean; cy=y-h*t; tr=U(tr,stroke(bez((x+L*.75,cy+h*.09),(x+L*.75+s*h*.05*lean,cy+h*.05,cx,cy+h*.05,cx,cy+h*.01)),h*.026)); a=h*w
        q=rr(cx-a,cy-a*.06,2*a,a*.3,a*.15)
        for i in range(5): u=-.72+i*.36+r.uniform(-.05,.05); q=U(q,circ(cx+u*a,cy-a*.05,a*(.31-.13*abs(u))*r.uniform(.9,1.12)))
        lf=U(lf,q)
    return tr,lf
class Hall:
    """기와지붕 한 채. 겹마다 따로 잘라 얹는다"""
    def __init__(s,z,C): s.z=z; s.C=C; s.M={k:mat(v,.86 if k!='gold' else .5,.04) for k,v in C.items()}
    def put(s,p,dz,t,k,b=.08): curve(p,s.z+dz,t,b,s.M[k])
    def roof(s,cx,y,w,h,lift,rw=.62,dz=0,n=0,gable=True):
        a,b=w/2,w*rw/2; f=lambda t:(cx-a+2*a*t); eave=lambda t:y-lift*abs(2*t-1)**2.6; top=lambda t:y-h-h*.13*abs(2*t-1)**2
        N=40; e=[(f(i/N),eave(i/N)) for i in range(N+1)]; rx=lambda t:cx-b+2*b*t
        side=lambda sg:[(cx+sg*(b+(a-b)*u**1.75),(y-h-h*.13)+(h+h*.13-lift)*u**.72) for u in [k/12 for k in range(13)]]
        body=poly(e+side(1)[::-1][1:]+[(rx(1-i/16),top(1-i/16)) for i in range(1,17)]+side(-1)[1:-1]); s.put(body,dz,1.7,'tile',.16)
        n=n or int(w/1.25); T=skia.Path()
        for i in range(1,n):
            t=i/n; x0,y0=rx(t),top(t)+.4; x1,y1=f(t),eave(t)-.15; T.addPath(stroke(bez((x0,y0),(x0+(x1-x0)*.25,y0+(y1-y0)*.45,x0+(x1-x0)*.6,y0+(y1-y0)*.8,x1,y1)),.30))
        s.put(skia.Op(skia.Simplify(T),body,skia.PathOp.kIntersect_PathOp),dz+1.7,.34,'tile2',.05)
        ed=poly(e+[(x,yy+.62) for x,yy in e[::-1]]); s.put(ed,dz-.3,1.5,'eave',.05)
        rd=poly([(rx(i/16),top(i/16)-.5) for i in range(17)]+[(rx(1-i/16),top(1-i/16)+.45) for i in range(17)]); s.put(U(rd,rect(rx(0)-.35,top(0)-1.5,1.0,2.2),rect(rx(1)-.65,top(1)-1.5,1.0,2.2)),dz+1.9,.8,'trim',.08)
        for sg in(-1,1): q=side(sg); s.put(stroke(poly_open(q),.62),dz+1.95,.6,'trim',.08)
    def wall(s,cx,y,w,h,n,dz=0,lit=True):
        s.put(rect(cx-w/2,y-h,w,h),dz-1.2,1.0,'wall',.04); k=w/n
        for i in range(n):
            x=cx-w/2+i*k+k*.17; 
            if lit: s.put(rect(x,y-h*.80,k*.66,h*.66),dz-.35,.3,'lamp',.03); L=skia.Path(); [L.addPath(rect(x+k*.66*j/4-.07,y-h*.80,.14,h*.66)) for j in range(1,4)]; [L.addPath(rect(x,y-h*.80+h*.66*j/4-.07,k*.66,.14)) for j in range(1,4)]; s.put(skia.Simplify(L),dz-.05,.2,'wood',.02)
        P=skia.Path(); [P.addPath(rect(cx-w/2+i*k-.42,y-h,.84,h)) for i in range(n+1)]; P.addPath(rect(cx-w/2-.4,y-h,w+.8,.85)); s.put(skia.Simplify(P),dz-.1,.9,'wood',.1)
def poly_open(q): p=skia.Path(); p.moveTo(*q[0]); [p.lineTo(*a) for a in q[1:]]; return p
def ship(x,y,k,z,C,flip=1):
    """가로돛 범선. x 가운데, y 물에 닿는 자리"""
    M={a:mat(v,.86,.04) for a,v in C.items()}; X=lambda u:x+flip*u*k; pt=lambda *q:poly([(X(a),y-b*k) for a,b in q]); B=lambda *q:bez((X(q[0][0]),y-q[0][1]*k),*[tuple(v for i in range(0,6,2) for v in(X(c[i]),y-c[i+1]*k)) for c in q[1:]])
    h=B((-15,6.4),(-14.4,1.4,-12.5,-2.6,-10,-3),(0,-3.4,8,-3.2,10.5,-2.6),(13,-.4,14.6,3,16.5,5.2),(9,3.0,-4,2.7,-8,3.4),(-9,5,-11,6.0,-15,6.4)); h.close(); curve(h,z,1.5,.22,M['hull'])
    b=B((-14.4,4.6),(-8,2.0,6,1.6,14.8,3.4)); curve(stroke(b,.75*k),z+1.5,.35,.06,M['band']); b=B((-13.8,2.9),(-8,.6,6,.2,13.2,1.6)); curve(stroke(b,.34*k),z+1.5,.3,.05,M['band'])
    G=skia.Path(); [G.addPath(circ(X(-11+i*2.7),y-(1.0+.05*(i-4)**2)*k,.42*k)) for i in range(9)]; curve(skia.Simplify(G),z+1.5,.25,.04,M['dark'])
    ms=((-8.4,20,3.9),(0,25,5.0),(7.8,21,4.2)); S=skia.Path(); [S.addPath(stroke(poly_open([(X(a),y-2*k),(X(a),y-t*k)]),.42*k)) for a,t,_ in ms]; S.addPath(stroke(poly_open([(X(13),y-4*k),(X(22),y-9*k)]),.38*k)); curve(skia.Simplify(S),z-.9,.7,.1,M['mast'])
    R=skia.Path(); [R.addPath(stroke(poly_open(q),.11*k)) for a,t,_ in ms for q in([(X(a),y-t*.96*k),(X(a-6),y-4*k)],[(X(a),y-t*.96*k),(X(a+6),y-3.4*k)],[(X(a),y-t*.7*k),(X(a+4),y-3.4*k)])]; R.addPath(stroke(poly_open([(X(7.8),y-20*k),(X(22),y-9*k)]),.11*k)); curve(skia.Simplify(R),z-1.4,.2,.03,M['mast'])
    z0=z
    for a,t,w in ms:
        z=z0+abs(a)*.02+(.09 if a>1 else 0); lv=[(.30,1.0,5.4),(.54,.86,4.6),(.755,.66,3.4)]
        for f,wk,hh in lv:
            w1=w*wk; w0=w1*.84; yb=t*f; s=B((a-w0,yb+hh),(a-w0*.4,yb+hh+.25,a+w0*.4,yb+hh+.25,a+w0,yb+hh),(a+w0+1.0,yb+hh*.6,a+w1+.8,yb+hh*.3,a+w1+.2,yb),(a+w1*.4,yb+1.0,a-w1*.4,yb+1.0,a-w1,yb),(a-w1+.7,yb+hh*.35,a-w0+.6,yb+hh*.65,a-w0,yb+hh)); s.close(); curve(s,z+.2,.9,.24,M['sail'])
            curve(stroke(poly_open([(X(a-w0-.5),y-(yb+hh+.1)*k),(X(a+w0+.5),y-(yb+hh+.1)*k)]),.34*k),z+.9,.4,.06,M['mast'])
            c=skia.Path(); [c.addPath(stroke(B((a+u*w0,yb+hh),(a+u*w0+.5,yb+hh*.6,a+u*w1+.3,yb+hh*.3,a+u*w1,yb+.8)),.08*k)) for u in(-.4,.1,.6)]; curve(skia.Simplify(c),z+1.1,.12,.02,M['seam'])
    z=z0
    for i,q in enumerate(([(12,6.5),(21,9.6),(9.2,17)],[(9.4,8),(16.4,7.4),(8.8,14)])): p=pt(*q); curve(p,z-.3-i*.62,.5,.1,M['sail'])
    for a,t,_ in ms: p=B((a,t+2.4),(a-1.6,t+3.0,a-2.6,t+1.5,a-4.4,t+2.0),(a-3.2,t+1.4,a-3.2,t+1.0,a-4.2,t+.6),(a-2.6,t+.4,a-1.6,t+1.6,a,t+.9)); p.close(); curve(p,z,.4,.06,M['flag'])
def palm(x,y,h,r):
    tr=stroke(bez((x,y+2),(x+h*.06,y-h*.35,x-h*.02,y-h*.7,x+h*.1,y-h)),h*.055); lf=skia.Path(); X,Y=x+h*.1,y-h
    for i in range(9): a=-math.pi*(.02+.96*i/8); q=h*(.5+.05*r.random()); ex,ey=X+math.cos(a)*q,Y+math.sin(a)*q*.55+q*.32; mx,my=X+math.cos(a)*q*.55,Y+math.sin(a)*q*.62-q*.1; p=bez((X,Y),(mx,my,(mx+ex)/2,(my+ey)/2,ex,ey),(mx+(ex-mx)*.3,my+h*.09,mx,my+h*.08,X,Y+h*.03)); p.close(); lf=U(lf,p)
    return tr,lf
def paint(kind):
    r=random.Random(kind+'7'); s=math.sin; H=hexc
    if kind=='ink':
        c=[H(h) for h in('#2a3a4a','#25333f','#212d3a','#1d2835','#192430','#15202b')]; curve(R0(),-1,1,.05,mat(H('#2f4152'))); g=mat(H('#a98a55'),.5,.02)
        for i in range(6):
            q=[74,66,58,50,42,34][i]; w=skia.Path(); pts=[]
            for j in range(240): t=j/240*2*math.pi; k=q+1.5*s(t*11+i*.9)+3.4*s(t*3+i*.7)+2.2*s(t*5+i*1.9); pts.append((50+math.cos(t)*k*1.42,70+s(t)*k*.86))
            w.moveTo(*pts[0]); [w.lineTo(*p) for p in pts[1:]]; w.close(); curve(sub(R0(),w),15-i*2.4,2.,.3,mat(c[i]))
            if i in(1,3): curve(stroke(w,.22),15-i*2.4+2.,.16,.03,g)
        return
    P=lambda col,q=.05:mat(col,.86,q); gold=mat(H('#c39a58'),.5,.02); Z=lambda i:1.6+i*2.35
    def disc(x,y,q,c):
        curve(circ(x,y,q),0,1.3,.3,P(H(c),.03)); curve(sub(circ(x,y,q+3.2),circ(x,y,q+2.75)),.2,.8,.15,gold); curve(sub(circ(x,y,q+4.6),circ(x,y,q+4.42)),.2,.6,.06,gold)
    if kind in('east','eastsun'):
        N=kind=='east'; sky=H('#46707f' if N else '#d9c7a2'); curve(R0(),-1,1,.05,P(sky)); disc(46,45,24,'#f7ebcb' if N else '#e9773f')
        if N: [curve(circ(r.uniform(X0,X1),r.uniform(18,48),r.choice((.16,.22,.34))),.1,.3,.05,P(H('#f4e6c2'),.01)) for _ in range(46)]
        T=[H(h) for h in(('#5f8a94','#4d7783','#3d6472','#2f5361','#234452','#1b3745','#152c39') if N else ('#bdb48f','#a3a581','#86956f','#5f7d5f','#3e6552','#2a5044','#1c3b36'))]; F=mix(sky,[1,1,1],.42 if N else .6)
        def mt(i,y,h,a,b=.028):
            curve(rg(lambda x:y-h*(abs(s(x*b+a))**1.5)-h*.36*abs(s(x*b*2.7+a*2))-h*.10*abs(s(x*b*8.3+i*2)),.8),Z(i),1.9,.2,P(T[i]))
        mt(0,72,22,.5,.024); curve(fog(-14,60,46,1.0,r),Z(0)+2.1,1.1,.3,P(F)); mt(1,76,20,2.3,.03); curve(fog(26,68,52,1.1,r),Z(1)+2.1,1.1,.3,P(F)); curve(fog(116,66,50,1.2,r),Z(1)+2.1,1.1,.3,P(F))
        for x,y,k in((-20,34,46),(31,29,30),(121,34,52)): curve(fog(x,y,k,1.15,r),2.2,1.2,.35,P(mix(sky,[1,1,1],.36 if N else .55)))
        C=dict(tile=H('#24333f'),tile2=H('#3a4c5a'),trim=H('#e9dcc0'),eave=H('#3f7f74'),wall=H('#7a3b2c'),wood=H('#a4472f'),lamp=H('#ffd48a'),stone=H('#b9b6a4'))
        if not N: C.update(tile=H('#3b4448'),tile2=H('#555f60'))
        A=Hall(Z(2)+1.2,C); cx=8; y=82
        for sg in(-1,1): A.wall(cx+sg*25.5,y,17,4.6,5,-1.4); A.roof(cx+sg*25.5,y-4.4,21,4.6,1.2,.8,-1.2)
        A.wall(cx,y-1,33,7.4,7,.4); A.roof(cx,y-8.0,45,7.0,3.0,.66,1.4); A.wall(cx,y-14.6,23,4.4,5,-.2); A.roof(cx,y-18.6,35,8.2,3.0,.56,1.0)
        for i,(w,h) in enumerate(((40,1.6),(44,1.6),(48,2.4))): A.put(rect(cx-w/2,y-1+i*1.5,w,h),.6+i*.9,1.6,'stone',.12)
        st=rect(cx-3.4,y-1,6.8,6); A.put(st,3.6,.5,'stone',.06); [A.put(rect(cx-3.4,y-.6+i*.95,6.8,.22),4.1,.16,'trim',.03) for i in range(5)]
        curve(fog(-22,85,44,1.2,r),Z(4)-.4,1.2,.35,P(F)); curve(fog(35,86,40,1.2,r),Z(4)-.4,1.2,.35,P(F))
        def hill(i,y,a,h): curve(ws(lambda x:y-h*s(x*.036+a)-h*.45*s(x*.083+a*2)),Z(i),2.05,.3,P(T[i]))
        def trees(i,y,a,h,L):
            f=lambda x:y-h*s(x*.036+a)-h*.45*s(x*.083+a*2)
            for j,(x,q,l) in enumerate(L):
                e=j*.09; t,lf=pinetree(x,f(x)+.6,q,r,l); curve(t,Z(i)+.5+e,1.2,.12,P(mix(T[i],H('#5a3b2c'),.45))); curve(lf,Z(i)+1.5+e,1.3,.32,P(mix(T[i],H('#4f8a78') if N else H('#6d8a55'),.30)))
        trees(4,90,1.0,2.6,((-24,15,1),(-17,10,-1),(31,13,-1),(37,17,1),(118,14,1),(127,11,-1),(90,10,1))); hill(4,90,1.0,2.6)
        trees(5,99,3.1,2.8,((-33,21,1),(34,16,-1),(133,24,-1),(104,15,1))); hill(5,99,3.1,2.8); hill(6,108,.2,3.0)
        def bz(q,n=24): a,b,c,d=q; return [tuple((1-u)**3*a[i]+3*(1-u)**2*u*b[i]+3*(1-u)*u*u*c[i]+u**3*d[i] for i in(0,1)) for u in [k/n for k in range(n+1)]]
        for q,w,dz in((((142,15),(131,27),(122,23),(104,35)),1.25,0),(((126,25),(121,31),(122,35),(117,41)),.75,.1),(((115,28.5),(111,26),(109,25),(105,25.5)),.55,.1),(((133,22.5),(131,28),(133,33),(130,37)),.6,.1),(((122,31),(119,31.5),(116,33),(113.5,37)),.45,.15)): curve(stroke(poly_open(bz(q)),w),17+dz,1.1,.12,P(H('#1b2830')))
        for j,(x,y,k) in enumerate(((104.5,35,2.0),(109,31.6,1.6),(117,40.6,2.1),(119,33.6,1.5),(105.4,25.6,1.7),(121.5,26.4,2.2),(130,36.8,1.9),(132.4,29,1.4),(128,25,1.8),(136,20.6,2.4),(113.8,36.6,1.2))): curve(flower(x,y,k*.72,r.random()*6),19+j*.07,.9,.2,P(mix(H('#e79db2'),[1,.96,.94],r.random()*.55))); curve(circ(x,y,k*.2),20.0+j*.07,.4,.08,gold)
        for x,y in((112,30.4),(107,33.6),(111,25.9),(124.6,29),(131.4,33),(115.6,34.2)): curve(ell(x,y,.42,.55),18.4,.6,.15,P(H('#d9809b')))
    elif kind=='west':
        sky=H('#8fa9bd'); curve(R0(),-1,1,.05,P(sky)); disc(46,54,24,'#f6e9c9'); T=[H(h) for h in('#7b97ad','#6a88a1','#587791','#47667f','#38556f','#2b455f','#20364d','#182a3d')]; F=mix(sky,[1,1,1],.5)
        for x,y,k in((-20,41,48),(30,36,34),(120,41,54)): curve(fog(x,y,k,1.25,r),2.2,1.2,.35,P(F))
        # 먼 도시: 성과 굴뚝, 톱니
        p=rect(X0-4,80,X1-X0+8,90)
        for x,w,h,ro in((-34,7,24,1.6),(-25,5,16,1.8),(104,6,22,1.8),(113,10,34,1.4),(123,6,22,1.8),(134,8,28,1.6),(38,5,14,1.6)): p=U(p,tower(x,82,w,h,ro))
        for x in np.arange(X0,X1,4.2): p=U(p,rect(float(x),77.7,2.2,4.2))
        curve(p,Z(0),1.9,.16,P(T[0]))
        for x,h in((-14,30),(-8,24),(30,20)):
            q=U(poly([(x-1.9,86),(x-1.3,86-h),(x+1.3,86-h),(x+1.9,86)]),rect(x-1.8,86-h-1.2,3.6,1.6),rect(x-1.6,86-h*.72,3.2,.8)); curve(q,Z(0)+2.0,1.0,.14,P(T[1])); curve(fog(x+6,86-h-5,15,.8,r),Z(0)+1.0,.8,.25,P(mix(F,[1,1,1],.3)))
        curve(gear(29,75,7.5,16),Z(0)+2.2,1.0,.16,P(mix(T[1],H('#c39a58'),.35)))
        # 항구 거리: 뾰족지붕 집
        hs=skia.Path(); wn=skia.Path(); rf=skia.Path(); x=X0
        while x<X1:
            w=r.uniform(5,7.6); h=r.uniform(8,14); hs=U(hs,rect(x,92-h,w-.3,h+20)); rf.addPath(poly([(x-.4,92-h+.2),(x+w*.5-.15,92-h-r.uniform(4,6.4)),(x+w+.1,92-h+.2)])); 
            for a in range(2):
                for b_ in range(int(h/3.6)): wn.addPath(rect(x+w*(.2+a*.38),92-h+1.6+b_*3.4,w*.17,1.7))
            x+=w
        curve(hs,Z(1)+1.4,1.5,.12,P(mix(T[2],H('#c8b48f'),.32))); curve(skia.Simplify(rf),Z(1)+2.6,.8,.12,P(mix(T[4],H('#8d4a3c'),.42))); curve(skia.Simplify(wn),Z(1)+2.9,.2,.03,P(H('#ffdf9e'),.01))
        lh=poly([(-29.6,94),(-28.2,62),(-23.8,62),(-22.4,94)]); curve(lh,Z(2)+1,1.6,.2,P(H('#efe6d2'))); curve(U(rect(-29.2,79,6.4,4),rect(-28.7,69,5.4,3.6)),Z(2)+2.6,.3,.05,P(H('#a5483a'))); curve(U(rect(-29,61,6,1.4),rect(-27.6,56.6,3.2,4.6)),Z(2)+1.6,1.4,.12,P(H('#2b455f'))); curve(rect(-27.0,57.4,2.0,3.2),Z(2)+3.0,.3,.05,P(H('#ffd98a'),.01)); curve(poly([(-28.4,56.8),(-26,52.6),(-23.6,56.8)]),Z(2)+1.6,1.4,.12,P(H('#a5483a')))
        for i in range(2,8):
            curve(waves(82+i*4.9,[0,0,8,10.5,13,16,19,22][i],r.random()*9),Z(i),2.05,.24,P(T[i])); 
            if i in(3,5): curve(stroke(waves(82+i*4.9,[0,0,8,10.5,13,16,19,22][i],3),.22),Z(i)+2.05,.14,.02,P(mix(T[i],[1,1,1],.35)))
            if i==3: ship(9,95.5,1.36,Z(3)+2.6,dict(hull=H('#5a3a2b'),band=H('#c39a58'),dark=H('#251a17'),mast=H('#3c2a22'),sail=H('#f3e9d4'),seam=H('#cdbf9f'),flag=H('#2f6aa6')))
    else:
        sky=H('#79bdb0'); curve(R0(),-1,1,.05,P(sky)); disc(46,53,24,'#f6bd68'); T=[H(h) for h in('#62a89c','#4f9890','#d9b377','#c4935a','#a87447','#7d5439','#4e3a33','#2c3336')]; F=mix(sky,[1,1,1],.5)
        for x,y,k in((-18,39,44),(30,34,32),(122,39,50)): curve(fog(x,y,k,1.1,r),2.2,1.2,.35,P(F))
        for i,L in enumerate((((-32,12,13),(26,16,18),(106,12,13),(126,24,26),(-14,8,8)),((-39,14,14),(34,10,10),(98,9,9),(113,14,14),(140,16,16)))):
            y=80+i*5; p=rect(X0-4,y,X1-X0+8,90)
            for x,w,h in L: p=U(p,dome(x,y-6,w,h))
            for x in((-24,38,113,137),(-31,28,92,122))[i]: p=U(p,rect(x-1.0,y-28,2.0,60),dome(x,y-27,4.2,5.2))
            curve(p,Z(i),1.9,.18,P(T[i]))
        # 초점: 푸른 돔의 큰 문
        z=Z(2)+.4; cx=7; y=88; W=P(H('#ecdab4')); W2=P(H('#d8bd8c')); Q=P(H('#1f8088')); Q2=P(H('#43b0a8')); Dk=P(H('#1c4a55')); Lm=P(H('#ffcf7e'),.01)
        for x in(-20,34): curve(U(rect(x-1.5,y-36,3,40),rect(x-2.2,y-28,4.4,1.3),rect(x-2.2,y-36.6,4.4,1.4)),z,1.5,.16,W); curve(dome(x,y-37.4,4.6,6.4) if 0 else skia.Op(dome(x,y-37.4,4.6,6.4),rect(x-8,y-60,16,22.8),skia.PathOp.kIntersect_PathOp),z+.2,1.6,.3,Q); curve(U(rect(x-1.5,y-22,3,1),rect(x-1.5,y-15,3,1),rect(x-1.5,y-33,3,2)),z+1.5,.3,.05,Q2)
        dm=lambda x,yy,w,h:skia.Op(dome(x,yy,w,h),rect(x-w,yy-h*2,2*w,h*2+.6),skia.PathOp.kIntersect_PathOp)
        curve(rect(cx-6,y-29,12,6),z,1.3,.12,W2); curve(dm(cx,y-28,20,19),z+.4,1.9,.5,Q); curve(rect(cx-7.6,y-28.4,15.2,1.5),z+2.2,.5,.08,gold); g=skia.Path(); [g.addPath(stroke(bez((cx+u*7.6,y-28),(cx+u*13,y-36,cx+u*6,y-41,cx,y-46.6)),.22)) for u in(-.8,-.45,0,.45,.8)]; curve(skia.Op(skia.Simplify(g),dm(cx,y-28,20,19),skia.PathOp.kIntersect_PathOp),z+2.3,.25,.04,Q2)
        for sg in(-1,1):
            x=cx+sg*17; b=rect(x-8.5,y-14,17,18); o=skia.Path(); 
            for j in(-1,0,1): o=U(o,arch(x+j*5.2,y-1.4,3.7,9.4))
            curve(sub(b,o),z+.2,1.6,.14,W); curve(o,z-.4,.5,.03,Dk); [curve(arch(x+j*5.2,y-1.4,1.9,6.6),z+.1,.25,.03,Lm) for j in(-1,0,1)]; curve(rect(x-8.5,y-15.2,17,1.5),z+.4,1.7,.12,Q); curve(dm(x,y-15,8.4,7.6),z+.2,1.5,.36,Q2)
        o=arch(cx,y,9.4,17); curve(sub(rect(cx-8.6,y-24,17.2,28),o),z+1.4,1.9,.16,W); curve(o,z-.2,.7,.03,Dk); curve(sub(grow(o,1.5),U(o,rect(cx-20,y-.2,40,20))),z+3.3,.4,.08,Q); curve(arch(cx,y,4.8,10.6),z+.5,.3,.03,Lm); fr=sub(rect(cx-7.7,y-23.1,15.4,30),rect(cx-6.9,y-22.3,13.8,40)); curve(fr,z+3.3,.3,.06,Q2); curve(rect(cx-9.1,y-25,18.2,1.5),z+1.6,2.2,.14,gold)
        d=skia.Path(); [d.addPath(poly([(cx-5.6+i*1.4,y-20.4-.6),(cx-5.6+i*1.4+.5,y-20.4),(cx-5.6+i*1.4,y-20.4+.6),(cx-5.6+i*1.4-.5,y-20.4)])) for i in range(9)]; curve(d,z+3.3,.25,.04,Q)
        def dune(i,y,a,h): 
            f=lambda x:y-h*s(x*.030+a)-h*.38*s(x*.075+a*2); curve(ws(f),Z(i),2.05,.34,P(T[i])); return f
        f=dune(3,92,2.0,2.2)
        for j,(x,q) in enumerate(((-27,15),(-21,11),(39,13),(103,12),(131,16))): t,lf=palm(x,f(x)+1.5,q,r); curve(t,Z(3)+1.2+j*.09,1.0,.12,P(H('#6b4a35'))); curve(lf,Z(3)+2.3+j*.09,1.0,.22,P(H('#2f7b63')))
        dune(4,98.5,3.6,2.6); dune(5,105,.6,3.0); f=dune(6,113.5,4.2,2.6)
        for x,k in((45,8.8),(55,8.2),(64.5,8.8)): c=icon('p39',x,f(x)-k*.36,k); curve(grow(c,.12),Z(6)+2.2,.8,.14,P(H('#c79a63')))

if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True)
    for k in ids:
        s=reset(); s.render.resolution_x=W; s.render.resolution_y=round(W*9/16); stage(s,None,1.18); s.camera.data.ortho_scale=177; s.camera.location.y=-dict(west=8,sand=7).get(k,0); paint(k); s.render.filepath=f'{OUT}/{k}.png'; bpy.ops.render.render(write_still=True); print('OK',k,flush=True)
