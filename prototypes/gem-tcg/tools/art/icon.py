# PROTOTYPE - NOT FOR PRODUCTION
# 카드 아이콘을 벡터 그대로 여러 겹으로 나눠 실제 조명으로 찍는다. python icon.py 폭 샘플 출력폴더 id...
import bpy, sys, json, math, os, time
import skia, numpy as np
HERE=os.path.dirname(os.path.abspath(__file__)); IC=json.load(open(HERE+'/icons.json')); DF=json.load(open(HERE+'/defs.json'))
W,SPP,OUT=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]; ids=sys.argv[4:]
def hexc(h,a=1): 
    v=[int(h[i:i+2],16)/255 for i in (1,3,5)]; return [((x+.055)/1.055)**2.4 if x>.04045 else x/12.92 for x in v]+[a]
PAL=dict(k=('#0f1319','#232b36','#3a4656','#e6d9bd','#c39a58'),c=('#17372f','#2f6a55','#6fa487','#efe6cf','#d99a4e'),a=('#4a1613','#a33a26','#d9744a','#f6e7cb','#e8a43c'),b=('#141f3f','#2d4b86','#6f93c4','#eef0ea','#d8b06a'),f=('#4b1d38','#a8476f','#e08ba4','#fbeee6','#e9b25c'),u=('#1b2534','#425a78','#8fa3b5','#f0ead9','#b5483a'),p=('#0c353b','#1f7a7d','#58b3a8','#f7ecd2','#e2973b'))
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=SPP; c.use_adaptive_sampling=True; c.adaptive_threshold=.07; c.use_denoising=True; c.max_bounces=3; c.caustics_reflective=c.caustics_refractive=False
    s.render.resolution_x=W; s.render.resolution_y=round(W*1.4); s.view_settings.view_transform='Standard'; s.render.image_settings.file_format='PNG'; return s
def mat(col,rough=.86,grain=.05,name='m'):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; b=n.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=.25
    tc=n.nodes.new('ShaderNodeTexCoord'); ns=n.nodes.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=.55; ns.inputs['Detail'].default_value=9; ns.inputs['Roughness'].default_value=.72
    mx=n.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; c=np.array(col[:3]); mx.inputs[6].default_value=(*(c*(1-grain*3)),1); mx.inputs[7].default_value=(*np.clip(c*(1+grain*3),0,1),1)
    bp=n.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.16; bp.inputs['Distance'].default_value=.12; f=n.nodes.new('ShaderNodeTexNoise'); f.inputs['Scale'].default_value=3.2; f.inputs['Detail'].default_value=4
    L=n.links.new; L(tc.outputs['Object'],ns.inputs['Vector']); L(tc.outputs['Object'],f.inputs['Vector']); L(ns.outputs[0],mx.inputs[0]); L(mx.outputs[2],b.inputs['Base Color']); L(f.outputs[0],bp.inputs['Height']); L(bp.outputs[0],b.inputs['Normal']); return m
def curve(path,z,t,bev,m,off=False):
    """skia 길 → 두께와 둥근 모서리가 있는 판. 위에서 본 카드 좌표(0..100, 0..140, 아래로 +)"""
    cu=bpy.data.curves.new('c','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=max(.01,t/2-bev); cu.bevel_depth=bev; cu.bevel_resolution=3; cu.resolution_u=10; cu.offset=-bev if off else 0
    segs=[];cur=None
    for verb,pts in path:
        if verb==skia.Path.kMove_Verb: cur=[('M',pts[0])]; segs.append(cur)
        elif verb==skia.Path.kLine_Verb: cur.append(('C',pts[0]+(pts[1]-pts[0])*(1/3),pts[0]+(pts[1]-pts[0])*(2/3),pts[1]))
        elif verb==skia.Path.kQuad_Verb: cur.append(('C',pts[0]+(pts[1]-pts[0])*(2/3),pts[2]+(pts[1]-pts[2])*(2/3),pts[2]))
        elif verb==skia.Path.kConic_Verb: cur.append(('C',pts[0]+(pts[1]-pts[0])*.5523,pts[2]+(pts[1]-pts[2])*.5523,pts[2]))
        elif verb==skia.Path.kCubic_Verb: cur.append(('C',pts[1],pts[2],pts[3]))
    P=lambda p:(p.x()-50,70-p.y(),0)
    for s in segs:
        c0=[s[0]]; last=s[0][1]
        for q in s[1:]:
            if (q[3]-last).length()<.04: continue
            c0.append(q); last=q[3]
        s=c0
        if len(s)<3: continue
        bx=[q[3].x() for q in s[1:]]; by=[q[3].y() for q in s[1:]]
        if len(s)<9 and min(max(bx)-min(bx),max(by)-min(by))<.12: continue
        k=[s[0][1]]+[q[3] for q in s[1:]]; H=[(q[1],q[2]) for q in s[1:]]; close=(k[0]-k[-1]).length()<.02
        if not close: H.append((k[-1]+(k[0]-k[-1])*(1/3),k[-1]+(k[0]-k[-1])*(2/3))); k.append(k[0])
        n=len(k)-1; sp=cu.splines.new("BEZIER"); sp.resolution_u=int(min(40,max(8,1.3*max((b-a).length() for a,b in zip(k[:-1],k[1:]))))); sp.bezier_points.add(n-1); sp.use_cyclic_u=True
        for i in range(n): b=sp.bezier_points[i]; b.handle_left_type=b.handle_right_type='FREE'; b.co=P(k[i]); b.handle_right=P(H[i][0]); b.handle_left=P(H[i-1][1])
    o=bpy.data.objects.new('c',cu); o.location.z=z+t/2; cu.materials.append(m); bpy.context.collection.objects.link(o); return o
def close(p,a,r=.7):
    for e in(r,.55,.8,.4,.95):
        try: return inset(grow(p,a+e),e)
        except RuntimeError: pass
    return grow(p,a)
def outline(path,z,t,bev,m):
    """판을 만들고, 그래도 모서리가 튀면 점 간격을 바꿔 다시 만든다"""
    b=path.computeTightBounds(); S=6; sf=skia.Surface(140*S,180*S); c=sf.getCanvas(); c.clear(skia.ColorBLACK); c.scale(S,S); c.translate(20,20); c.drawPath(path,skia.Paint(Color=skia.ColorWHITE)); D=nd.distance_transform_edt(sf.toarray()[:,:,0]==0)/S
    for step in(.42,.5,.36,.6,.3,.72,.8):
        o=plate(path,z,t,bev,m,step); me=o.to_mesh(); v=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',v); v=v.reshape(-1,3); o.to_mesh_clear()
        x=np.clip(((v[:,0]+70)*S).astype(int),0,140*S-1); y=np.clip(((90-v[:,1])*S).astype(int),0,180*S-1)
        if len(v) and D[y,x].max()<bev+.45: return o
        bpy.data.objects.remove(o)
    print('튐',path.countPoints()); return plate(path,z,t,.02,m,.42)
def plate(path,z,t,bev,m,step):
    """도안을 받치는 판. 윤곽을 같은 간격의 점으로 다시 찍어, 겹치다시피 한 점에서 모서리가 바늘처럼 튀는 것을 막는다."""
    cu=bpy.data.curves.new('c','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=max(.01,t/2-bev); cu.bevel_depth=bev; cu.bevel_resolution=3; pm=skia.PathMeasure(path,True,16)
    while True:
        L=pm.getLength()
        if L>1.5:
            n=max(10,round(L/step)); q=[pm.getPosTan(L*i/n)[0] for i in range(n)]; sp=cu.splines.new('POLY'); sp.points.add(n-1); sp.use_cyclic_u=True
            for i,a in enumerate(q): sp.points[i].co=(a.x()-50,70-a.y(),0,1)
        if not pm.nextContour(): break
    o=bpy.data.objects.new('c',cu); o.location.z=z+t/2; cu.materials.append(m); bpy.context.collection.objects.link(o); return o
def inset(p,d):
    pa=skia.Paint(Style=skia.Paint.kStroke_Style,StrokeWidth=2*d,StrokeJoin=skia.Paint.kRound_Join); st=skia.Path(); r=pa.getFillPath(p,st); st=r if isinstance(r,skia.Path) else st; return skia.Op(p,st,skia.PathOp.kDifference_PathOp)
def grow(p,d):
    pa=skia.Paint(Style=skia.Paint.kStroke_Style,StrokeWidth=2*d,StrokeJoin=skia.Paint.kRound_Join); st=skia.Path(); r=pa.getFillPath(p,st); st=r if isinstance(r,skia.Path) else st; return skia.Op(p,st,skia.PathOp.kUnion_PathOp)
def svg(d):
    from fontTools.svgLib.path.parser import parse_path
    from fontTools.pens.basePen import BasePen
    p=skia.Path()
    class Pen(BasePen):
        def _moveTo(self,a): p.moveTo(*a)
        def _lineTo(self,a): p.lineTo(*a)
        def _curveToOne(self,a,b,c): p.cubicTo(*a,*b,*c)
        def _closePath(self): p.close()
    parse_path(d,Pen(None)); return p
def icon(id,cx,cy,size):
    p=svg(IC[id]); p=skia.Simplify(p); b=p.computeTightBounds(); s=size/max(b.width(),b.height()*.92); m=skia.Matrix(); m.setScale(s,s); m.postTranslate(cx-s*b.centerX(),cy-s*b.centerY()); q=skia.Path(); p.transform(m,q); return q
def poly(pts):
    p=skia.Path(); p.addPoly([skia.Point(*a) for a in pts],True); return p
def light(s,loc,size,e,col,to=(0,0,0)):
    l=bpy.data.lights.new('l','AREA'); l.size=size; l.energy=e; l.color=hexc(col)[:3]; o=bpy.data.objects.new('l',l); o.location=loc; s.collection.objects.link(o); import mathutils; o.rotation_euler=(mathutils.Vector(to)-o.location).to_track_quat('-Z','Y').to_euler()
def stage(s,P,key=1):
    c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=140; o=bpy.data.objects.new('c',c); o.location=(0,0,200); s.collection.objects.link(o); s.camera=o
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.75,.85,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.42
    light(s,(-95,120,120),34,170000*key,'#fff0d8'); light(s,(110,-60,90),90,26000,'#9fb8ff')

import random
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
mix=lambda a,b,t:[x+(y-x)*t for x,y in zip(a,b)]
def circ(x,y,r): p=skia.Path(); p.addCircle(x,y,r); return p
def rect(x,y,w,h): p=skia.Path(); p.addRect(skia.Rect.MakeXYWH(x,y,w,h)); return p
def U(*ps):
    r=skia.Path()
    for p in ps: r=skia.Op(r,p,skia.PathOp.kUnion_PathOp)
    return r
def sub(a,b): return skia.Op(a,b,skia.PathOp.kDifference_PathOp)
def ridge(f,x0=-8,x1=108,st=1.5):
    n=int((x1-x0)/st); return poly([(x0,165)]+[(x0+i*st,f(x0+i*st)) for i in range(n+1)]+[(x1,165)])
def smooth(f):
    """부드러운 곡선 능선"""
    p=skia.Path(); xs=np.arange(-12,113,4.); p.moveTo(-12,165); p.lineTo(-12,f(-12)); 
    for a,b in zip(xs[:-1],xs[1:]): e=1e-2; da=(f(a+e)-f(a))/e; db=(f(b)-f(b-e))/e; h=(b-a)/3; p.cubicTo(a+h,f(a)+da*h,b-h,f(b)-db*h,b,f(b))
    p.lineTo(xs[-1],165); p.close(); return p
def tower(x,y,w,h,roof=1.5):
    """성탑: 몸통, 흉벽, 뾰족지붕"""
    b=rect(x-w/2,y-h,w,h+90); c=rect(x-w*.66,y-h-w*.14,w*1.32,w*.3); return U(b,c,poly([(x-w*.6,y-h-w*.1),(x,y-h-w*roof),(x+w*.6,y-h-w*.1)]))
def wall(y,m=5.2):
    p=rect(-10,y,120,90)
    for x in np.arange(-8,110,m): p=U(p,rect(float(x),y-m*.55,m*.52,m))
    return p
def dome(x,y,w,h):
    """양파 지붕과 가는 첨탑"""
    p=skia.Path(); r=w*.56; p.moveTo(x-w*.4,y); p.cubicTo(x-r*1.3,y-h*.35,x-r*.55,y-h*.62,x,y-h); p.cubicTo(x+r*.55,y-h*.62,x+r*1.3,y-h*.35,x+w*.4,y); p.close(); return U(p,rect(x-w*.42,y-.2,w*.84,100),rect(x-.35,y-h-w*.22,.7,w*.3),circ(x,y-h-w*.2,w*.05))
def cloud(x,y,k):
    p=skia.Path(); p.addRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x-13*k,y-2.6*k,30*k,5.2*k),2.6*k,2.6*k)); p=U(p,circ(x-3*k,y-3*k,4.6*k),circ(x+4.5*k,y-4.6*k,6*k),circ(x+10*k,y-1.8*k,3.4*k)); return p
def pine(x,y,h):
    ps=[rect(x-h*.025,y-h*.2,h*.05,h*.3)]
    for i in range(4): t=i/4; w=h*(.27-t*.16); yy=y-h*(.1+t*.62); ps.append(poly([(x-w,yy),(x-w*.2,yy-h*.24),(x,yy-h*.36),(x+w*.2,yy-h*.24),(x+w,yy)]))
    return U(*ps)
def gear(x,y,r,n):
    pts=[]
    for i in range(n):
        for a,q in ((-.3,.86),(-.19,1),(.19,1),(.3,.86)): t=(i+a)/n*2*math.pi; pts.append((x+math.cos(t)*r*q,y+math.sin(t)*r*q))
    p=poly(pts); h=circ(x,y,r*.64); p=sub(p,h); p=U(p,circ(x,y,r*.24))
    for i in range(5): t=i/5*2*math.pi+.3; c,s=math.cos(t),math.sin(t); w=r*.055; p=U(p,poly([(x-s*w,y+c*w),(x+c*r*.7-s*w,y+s*r*.7+c*w),(x+c*r*.7+s*w,y+s*r*.7-c*w),(x+s*w,y-c*w)]))
    return sub(p,circ(x,y,r*.1))
def scene(id):
    d=DF[id]; n=d['nat']
    if n=='k': return 'gear'
    if n in 'fh': return 'bloom'
    if n in 'cab': return dict(c='pine',a='peak',b='cloud')[n]
    if n=='p': return 'desert'
    if d['type']=='hero': return dict(navigator='sea',gunner='sea',lionking='castle',orator='castle',smith='gear',inventor='gear')[id]
    if id=='prod': return 'gear'
    k=int(id[1:]); return 'sea' if k<20 else 'castle' if k<37 else 'gear'
def land(id,P):
    d=DF[id]; r=random.Random(id+'k'); D,M,L,I,A=map(hexc,P); ty=d['type']; sc=scene(id); T=lambda i:mat(mix(mix(M,L,.34),D,.12+i*.25)); base=mix(M,L,.5)
    curve(rect(-10,-10,120,170),-1,1,.05,mat(base)); a,b,c=(r.random()*6.28 for _ in range(3)); Z=lambda i:1.4+i*2.3
    if ty=='spell': # 주문: 색종이를 동심원으로 겹겹이 파낸 깊은 구멍
        for i in range(4):
            k=[44,38,32,26][i]; w=skia.Path(); m=9 if n9(sc) else 12; pts=[]
            for j in range(120): t=j/120*2*math.pi; q=k+(1.1+i*.25)*math.sin(t*m+i*.9+a)+1.6*math.sin(t*3+b+i*.7); pts.append((50+math.cos(t)*q,51+math.sin(t)*q))
            w.moveTo(*pts[0]); [w.lineTo(*p) for p in pts[1:]]; w.close(); curve(sub(rect(-10,-10,120,170),w),7-i*2.1,1.9,.3,mat(mix(mix(M,D,.62-i*.2),L,.03+i*.1)))
        return 9
    cx,cy,R=50+(0 if ty=='hero' else r.uniform(-7,7)),49+(0 if ty=='hero' else r.uniform(-4,3)),38 if ty=='hero' else r.uniform(30,35)
    if ty=='hero':
        g=mat(mix(A,I,.25),.5,.03); g.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=.55; curve(sub(circ(cx,cy,R+1.6),circ(cx,cy,R+.5)),.6,1.2,.25,g); curve(sub(circ(cx,cy,R+4),circ(cx,cy,R+3.5)),.4,.8,.15,g)
        for i in range(36): t=i/36*2*math.pi; curve(circ(cx+math.cos(t)*(R+6.4),cy+math.sin(t)*(R+6.4),.62 if i%3 else 1.05),.3,.8,.2,g)
    curve(circ(cx,cy,R),0,1.3,.3,mat(mix(mix(M,L,.95),I,.16 if ty=='hero' else .05)))
    if sc in('pine','peak','bloom'):
        for i in range(4):
            y=80+i*13.5; h=[17,13,9,6][i]
            if sc=='bloom': p=smooth(lambda x:y-h*.45*math.sin(x*.05+a+i*1.7)-h*.2*math.sin(x*.11+b+i))
            else: p=ridge(lambda x:y-h*(abs(math.sin(x*.041+a+i*1.3))**1.25)-h*.38*abs(math.sin(x*.12+b+i))-h*.12*abs(math.sin(x*.33+c+i*2)))
            if sc=='pine' and i in(2,3):
                for j in range(7+i): x=-4+j*(108/(6+i))+r.uniform(-3,3); p=U(p,pine(x,y+2,r.uniform(8,15)+i*2))
            if sc=='peak' and i==1: p=U(p,cloud(18+r.random()*10,86,1.05),cloud(84-r.random()*8,91,.9))
            curve(p,Z(i),2,.05 if sc=='pine' else .28,T(i))
        if sc=='bloom':
            for j in range(9):
                x,y,k,t=r.uniform(4,96),r.uniform(6,92),r.uniform(1.5,2.6),r.random()*6; q=skia.Path(); [q.addPath(circ(x+math.cos(t+m*1.2566)*k,y+math.sin(t+m*1.2566)*k,k*.82)) for m in range(5)]; curve(sub(skia.Simplify(q),circ(x,y,k*.36)),1.75+j*.03,.8,.2,mat(mix(L,I,.35)))
    elif sc=='cloud':
        for i in range(4):
            y=82+i*13; p=rect(-10,y+3,120,90)
            for j in range(4): p=U(p,cloud(j*31+r.uniform(-8,8)+i*9-8,y+r.uniform(0,3),r.uniform(1,1.35)))
            curve(p,Z(i),2,.3,T(i))
        for j in range(16): x,y=r.uniform(3,97),r.uniform(3,70); k=r.uniform(.5,1.5); curve(poly([(x,y-k*1.6),(x+k*.38,y-k*.38),(x+k*1.6,y),(x+k*.38,y+k*.38),(x,y+k*1.6),(x-k*.38,y+k*.38),(x-k*1.6,y),(x-k*.38,y-k*.38)]),.6,.6,.1,mat(mix(L,I,.55)))
    elif sc=='sea':
        for i in range(4):
            y=78+i*13.5; w=[9,12,15,19][i]; h=w*.42; o=r.random()*w; p=skia.Path(); x=-20-o; p.moveTo(x,165); p.lineTo(x,y)
            while x<112: p.cubicTo(x+w*.4,y,x+w*.62,y-h*.4,x+w*.72,y-h); p.cubicTo(x+w*.86,y-h*.75,x+w*.84,y-h*.1,x+w,y); x+=w
            p.lineTo(x,165); p.close(); curve(p,Z(i),2,.28,T(i))
        for j in range(2): curve(cloud(16+j*62+r.uniform(-6,6),15+r.uniform(-4,10),.8),.8,1.2,.3,mat(mix(L,I,.3)))
    elif sc=='castle':
        t=[(12,88,9,26),(27,92,7,14),(88,88,10,30),(73,92,7,12)]; k=r.choice([-1,1]); p=wall(92,4.4)
        for x,y,w,h in t: p=U(p,tower(x if k>0 else 100-x,y,w,h*r.uniform(.85,1.15)))
        curve(p,Z(0),2,.22,T(0)); p=wall(104,5.4)
        for x in (r.uniform(0,10),r.uniform(90,100)): p=U(p,tower(x,102,11,10,1.2))
        curve(p,Z(1),2,.24,T(1))
        for i in(2,3): curve(smooth(lambda x:86+i*13.5-3*math.sin(x*.05+a+i*2)),Z(i),2,.3,T(i))
    elif sc=='gear':
        G=[(r.uniform(4,14),20,17,14),(r.uniform(88,98),62,20,16),(8,92,22,18),(84,104,27,22),(42,122,25,20)]
        for i,(x,y,R,k) in enumerate(G): curve(gear(x,y,R,k),1.5+i*2.05,1.8,.26,T(min(i,3)))
    else:
        p=rect(-10,98,120,80); k=r.choice([0,1]); 
        for x,w,h in ([(14,17,17),(33,9,9),(80,20,20),(63,8,8)] if k else [(20,20,20),(40,8,8),(86,16,16),(68,9,9)]): p=U(p,dome(x,94+r.uniform(-3,2),w,h))
        for x in (3,52,97): p=U(p,rect(x-1.1,74,2.2,60),dome(x,75,4.6,5.5))
        curve(p,Z(0),2,.22,T(0))
        for i in(1,2,3): curve(smooth(lambda x:86+i*13-4.5*math.sin(x*.045+a+i*1.9)-2*math.sin(x*.09+b)),Z(i),2,.3,T(i))
    return 12.5
def area_of(p):
    sf=skia.Surface(100,110); c=sf.getCanvas(); c.clear(skia.ColorBLACK); c.drawPath(p,skia.Paint(AntiAlias=True,Color=skia.ColorWHITE)); return float((np.array(sf.toarray()[:,:,0])/255.).sum())
n9=lambda sc:sc in('gear','sea')
TINT={}
for c,l in {'#f4a24a':'a6 a9 b9 p01 p04 p07 p14 p15 p29 p32 p35 c08 magus sunking p19 p20 h2','#f3d778':'b6 b10 c13 c11 p17 p16 b5 u50 taoist','#a9d9e2':'b8 h6 h8 p03 p10 p36 p38 p47 p48 p42 windlady u10 u01','#f6b8c8':'h1 h3 h4 h5 f1 f2 f3 f4 hana haru','#bcd58c':'c05 h7 f5 f6 p22 p39 c07 c09','#e6c06a':'u12 u36 scholar p30 p34 p11 genielord prod u44 p44 p18 p50 lionking smith inventor','#d3b8e6':'c06 p12 p40 c10 p31 p02'}.items():
    for k in l.split(): TINT[k]=c
EX={}
def relief(id,P):
    """부푼 부조: 도안마다 두께가 완만하게 부풀고, 가장자리를 따라 가는 선을 새긴다. 조각마다 물감이 다르다."""
    D,M,L,I,A=map(hexc,P); ty=DF[id]['type']; z=land(id,P); cy=50 if ty!='spell' else 51; p=icon(id,50,cy,64 if ty=='spell' else 68); bb=p.computeTightBounds(); fill=area_of(p)/4600; k=min(1.13,max(1,1.28-fill*.9)); k=min(k,80/bb.width(),78/bb.height()); p=grow(p,.45*max(0,1-fill/.42)) if fill<.42 else p
    corner=rect(-20,-20,45.5,45.5) if ty!='hero' else rect(-20,-20,1,1)
    for step in range(14):
        mm=skia.Matrix(); mm.setScale(k,k,50,cy); mm.postTranslate(min(step,5)*.7,min(step,5)*.7); q0=skia.Path(); p.transform(mm,q0)
        if skia.Op(q0,corner,skia.PathOp.kIntersect_PathOp).isEmpty(): break
        k*=.965
    mm=skia.Matrix(); mm.setScale(k,k,50,cy); mm.postTranslate(min(step,5)*.7,min(step,5)*.7); q0=skia.Path(); p.transform(mm,q0); p=q0; G=12; w,h=100*G,110*G
    sf=skia.Surface(w,h); c=sf.getCanvas(); c.clear(skia.ColorBLACK); c.scale(G,G); c.drawPath(p,skia.Paint(AntiAlias=True,Color=skia.ColorWHITE)); a=np.array(sf.toarray()[:,:,0]/255.); a=np.maximum(a,nd.grey_closing(a,footprint=np.hypot(*np.mgrid[-2:3,-2:3])<2.3)); q=4 # 도안 조각 사이의 머리카락 같은 틈을 메운다
    m=a[::q,::q]>.5; H,W2=m.shape; k=-np.ones(m.shape,int); y,x=np.nonzero(m); k[y,x]=range(len(y)); N=len(y); R,C,V=[np.arange(N)],[np.arange(N)],[np.full(N,4.)]
    for dy,dx in((0,1),(0,-1),(1,0),(-1,0)):
        j=k[np.clip(y+dy,0,H-1),np.clip(x+dx,0,W2-1)]; o=j>=0; R.append(np.arange(N)[o]); C.append(j[o]); V.append(np.full(o.sum(),-1.))
    u=np.zeros(m.shape); u[y,x]=spsolve(coo_matrix((np.concatenate(V),(np.concatenate(R),np.concatenate(C))),shape=(N,N)).tocsc(),np.full(N,(q/G)**2)); u=np.sqrt(np.maximum(u,0)); u=nd.zoom(u,(h/H,w/W2),order=1)[:h,:w]; u=nd.gaussian_filter(u,q)
    d=nd.distance_transform_edt(a>.5)/G; e=np.clip(d/1.1,0,1); wide=nd.gaussian_filter(nd.maximum_filter(d,int(5*G)),G*1.5); rd=nd.gaussian_filter(d,G*.10); dome=np.sqrt(1-(1-np.clip(d/.85,0,1))**2)*.95+2.7*(1-np.exp(-rd/3.0))+.7*np.tanh(u*.3)
    inl=np.exp(-((d-2.1)/.17)**2)*np.clip((wide-3.4)/1.2,0,1);  dome=nd.gaussian_filter(dome,G*.07); gv=np.exp(-((d-1.75)/.15)**2)*np.clip((wide-3.0)/1.0,0,1); dome=dome-.42*gv
    ink=np.zeros((h,w)); 
    for pts,wd in EX.get(id,[]):
        sf2=skia.Surface(w,h); c2=sf2.getCanvas(); c2.clear(skia.ColorBLACK); c2.scale(G,G); pp=skia.Path(); pp.moveTo(*pts[0])
        if len(pts)==3: pp.quadTo(*pts[1],*pts[2])
        else: [pp.lineTo(*a_) for a_ in pts[1:]]
        c2.drawPath(pp,skia.Paint(AntiAlias=True,Color=skia.ColorWHITE,Style=skia.Paint.kStroke_Style,StrokeWidth=wd,StrokeCap=skia.Paint.kRound_Cap)); ink=np.maximum(ink,np.array(sf2.toarray()[:,:,0])/255.)
    ink=nd.gaussian_filter(ink,G*.05)*np.clip((d-.9)/.5,0,1); dome=dome-.6*ink; gv=np.maximum(gv*.55,ink)
    lab,cn=nd.label(a>.4); area=nd.sum(a>.4,lab,range(1,cn+1)); big=area.max(); order={i+1:s for i,s in enumerate(area)}; tint=np.zeros((cn+1,3)); tint[0]=I[:3]; r=random.Random(id); hues=[mix(I,[1,1,1],.2) if id in TINT else mix(A,I,.12),mix(L,I,.38),mix(A,I,.5)]; r.shuffle(hues); t=0
    for i,s in sorted(order.items(),key=lambda kv:-kv[1]):
        if s>.42*big: tint[i]=(mix(I,hexc(TINT[id]),.72) if id in TINT else mix(I,[1,.98,.94],.2))[:3]
        else: tint[i]=hues[t%3][:3]; t+=1
    if cn>1: near=nd.distance_transform_edt(lab==0,return_distances=False,return_indices=True); lab=lab[near[0],near[1]]
    col=tint[lab]; g=np.clip(d/4,0,1)[...,None]; edge=np.array(mix(hexc('#c39a58'),M,.3)[:3]); col=col*(.62+.38*g)+edge*(.24*(1-g)); yy=np.linspace(0,1,h)[:,None,None]; col=col*(1.06-.22*yy); col=col*(1-gv[...,None]*.42)+np.array(D[:3])*gv[...,None]*.42; col=col*1+np.array(D[:3])*0
    n=a>.02; ys,xs=np.nonzero(n); idx=-np.ones((h,w),int); idx[ys,xs]=range(len(ys)); Vv=np.c_[(xs+.5)/G-50,70-(ys+.5)/G,dome[ys,xs]+z+2.4].astype('f4'); qd=n[:-1,:-1]&n[1:,:-1]&n[:-1,1:]&n[1:,1:]; y,x=np.nonzero(qd); F=np.c_[idx[y,x],idx[y+1,x],idx[y+1,x+1],idx[y,x+1]].astype('i4')
    me=bpy.data.meshes.new('r'); me.vertices.add(len(Vv)); me.vertices.foreach_set('co',Vv.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,F.size,4,dtype='i4')); me.update(); me.shade_smooth()
    at=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); at.data.foreach_set('color',np.c_[col[ys,xs],np.ones(len(ys))].astype('f4').ravel())
    mt=mat(I,.78,.035); nt=mt.node_tree; ca=nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name='Col'; mu=nt.nodes.new('ShaderNodeMix'); mu.data_type='RGBA'; mu.blend_type='MULTIPLY'; mu.inputs[0].default_value=1; b=nt.nodes['Principled BSDF']; src=[l for l in nt.links if l.to_socket==b.inputs['Base Color']][0].from_node; src.inputs[6].default_value=(.9,.9,.9,1); src.inputs[7].default_value=(1.03,1.03,1.03,1); nt.links.new(src.outputs[2],mu.inputs[6]); nt.links.new(ca.outputs[0],mu.inputs[7]); nt.links.new(mu.outputs[2],b.inputs['Base Color'])
    me.materials.append(mt); o=bpy.data.objects.new('r',me); bpy.context.collection.objects.link(o)
    g=mat(hexc('#c39a58'),.5,.02); g.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=.6; outline(close(p,.62),z+.6,2.2,.32,g); outline(close(p,1.5),z-1.6,2.2,.35,mat(mix(D,M,.12)))
def back(P):
    """카드 뒷면: 체력 보석, 턴 장치와 같은 육각 보석. 거꾸로 들어도 같은 모양이라 상대 손패에서도 바르게 보인다"""
    D,I,B=hexc('#14202e'),hexc('#f5ebd6'),hexc('#bd995c'); g=mat(mix(B,I,.12),.48,.03); g.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=.55; cx,cy=50,70
    curve(rect(-10,-10,120,170),-1,1,.05,mat(mix(D,[0,0,0],.12)))
    hx=lambda r,k=1.13,a=0:[(cx+r*math.sin(i/6*2*math.pi+a),cy-r*k*math.cos(i/6*2*math.pi+a)) for i in range(6)]
    F=rect(7.5,7.5,85,125); curve(sub(F,rect(8.4,8.4,83.2,123.2)),0,.9,.16,g)
    for i,r in enumerate((47,40.5,34)): curve(sub(rect(9.6,9.6,80.8,120.8),poly(hx(r))),5.4-i*2.1,1.8,.3,mat(mix(D,hexc('#33506e'),.62-i*.2)))
    for x,y in((15.5,15.5),(84.5,15.5),(15.5,124.5),(84.5,124.5)): curve(poly([(x,y-4.2),(x+3.1,y),(x,y+4.2),(x-3.1,y)]),7.2,1.1,.3,g)
    curve(sub(poly(hx(29)),poly(hx(26.4))),1,4.6,.5,g); curve(poly(hx(26.6)),.6,2,.2,mat(mix(D,[0,0,0],.4)))
    out,tab=hx(25.4),hx(14.2,1.13); ps=lambda p,z:(p[0]-50,70-p[1],z); L=np.array([-.55,.62,.56]); base,pale,dark=[np.array(hexc(h)[:3]) for h in('#2f86dc','#d5ecff','#0f3a70')]
    def tri(v,c,n):
        me=bpy.data.meshes.new('f'); me.from_pydata(v,[],[tuple(range(len(v)))]); m=mat(list(c)+[1],.3,.015); m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=.55; me.materials.append(m); o=bpy.data.objects.new('f',me); bpy.context.collection.objects.link(o)
    for i in range(6):
        j=(i+1)%6; mid=((out[i][0]+out[j][0])/2,(out[i][1]+out[j][1])/2); a,b,c,d,e=ps(out[i],3),ps(out[j],3),ps(tab[i],9),ps(tab[j],9),ps(mid,3)
        for q,k in(((a,e,c),.10),((e,d,c),0),((e,b,d),-.08)):
            v=[np.array(x) for x in q]; n=np.cross(v[1]-v[0],v[2]-v[0]); n/=np.linalg.norm(n); n=n if n[2]>0 else -n; l=float(n@L)-.35+k; col=base+(pale-base)*max(0,l)*1.05 if l>0 else base+(dark-base)*min(1,-l*1.5); tri([tuple(x) for x in v],np.clip(col,0,1),n)
        # 윗면: 안쪽에서 되비친 빛이 부채꼴로 갈라져 보인다
        cc=(50,70); t1=((tab[i][0]*.5+25),(tab[i][1]*.5+35)); t2=((tab[j][0]*.5+25),(tab[j][1]*.5+35)); w=[.34,.12,-.12,-.34,-.1,.16][i]; f=lambda w:np.clip(base+(pale-base)*max(0,w)+(dark-base)*max(0,-w),0,1)
        tri([ps(tab[i],9),ps(tab[j],9),ps(t2,9),ps(t1,9)],f(w),0); tri([ps(t1,9),ps(t2,9),ps(cc,9)],f(-w*.8+.05),0)
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True)
    for id in ids:
        if os.path.exists(f'{OUT}/{id}.png') and '-f' not in os.environ.get('F',''): continue
        t=time.time(); s=reset(); n=DF[id]['nat']; P=PAL['f' if n=='h' else n]; stage(s,P); back(P) if id=='back' else relief(id,P); s.render.filepath=f'{OUT}/{id}.png'; bpy.ops.render.render(write_still=True); print('OK',id,round(time.time()-t,1),flush=True)
