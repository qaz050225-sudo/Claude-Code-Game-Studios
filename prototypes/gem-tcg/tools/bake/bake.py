# PROTOTYPE - NOT FOR PRODUCTION
# 전장 여섯 곳의 판과 풍경을 Cycles 광선 추적으로 굽는다. 모양은 카드 그림과 같은 각진 색면이고, 여기서 얹는 것은 빛과 재질뿐이다.
#   python bake.py <geo 폴더> <출력 폴더> <전장,전장|all> <board|vista|both> [표본 수] [크기 배율]
# 좌표: 게임 (x 오른쪽, y 위, z 보는 사람 쪽) -> Blender (x, -z, y). 판의 자리 숫자는 js/view.js의 View.R과 같아야 한다.
import bpy, bmesh, json, math, sys, os, random
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import props
GEO, OUT, WHICH, WHAT = sys.argv[1:5]; SPP = int(sys.argv[5]) if len(sys.argv) > 5 else 96; K = float(sys.argv[6]) if len(sys.argv) > 6 else 1
S50 = math.sin(math.radians(50)); C50 = math.cos(math.radians(50)); LEN = 1 / S50
R = dict(size=1.34, ratio=.96, gap=1.74, unit=1.08, hero=2.88, heroX=1.74, gem=(-5.72, (2.0, -.98)), deck=1.34, deckAt=((5.7, 3.46), (-5.7, -3.0)))
CW = R['size']; CD = CW * R['ratio'] * LEN
SUN = Vector((-.55, .42, .72)).normalized()

def lin(h, k=1):
    f = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return tuple(min(1, f(int(h[i:i + 2], 16) / 255) * k) for i in (1, 3, 5)) + (1,)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

FOG = None; SKYK = 2.0
TOP = {'hanok': '#5f8fc4', 'sakura': '#7f7fd0', 'paris': '#6d9cd2', 'fleet': '#4f9fd6', 'azure': '#4fa6d4', 'apadana': '#23226a'}  # 풍경 하늘의 위쪽 빛
# ---------- 재질 ----------
class Mats:
    def __init__(s, pal): s.pal = pal; s.m = {}
    def get(s, name):
        if name in s.m: return s.m[name]
        spec = s.pal[name]; spec = spec if isinstance(spec, dict) else dict(c=spec); kind = spec.get('k', 'stone')
        m = bpy.data.materials.new(name); m['kind'] = kind; m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links; b = N['Principled BSDF']; c = lin(spec['c'])
        P = dict(stone=(.62, 0, .035, 2.2), slab=(.42, 0, .02, 3), marble=(.22, 0, .006, 2), metal=(.27, 1, .012, 9), wood=(.42, 0, .03, 3), lacquer=(.2, 0, .008, 3), glaze=(.13, 0, .012, 2.5), roof=(.5, 0, .03, 4), leaf=(.75, 0, .02, 3), earth=(.85, 0, .05, 1.3), cloth=(.9, 0, .02, 14), water=(.05, 0, .12, 1.6), glow=(.5, 0, 0, 1), enamel=(.2, 0, .004, 4), wall=(.8, 0, .02, 2))[kind]
        b.inputs['Roughness'].default_value = spec.get('r', P[0]); b.inputs['Metallic'].default_value = P[1]
        # 면마다 다른 단계(a)를 꼭짓점 색으로 받는다
        at = N.new('ShaderNodeAttribute'); at.attribute_name = 'tone'; mul = N.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1; mul.inputs[6].default_value = c; L.new(at.outputs['Color'], mul.inputs[7]); col = mul.outputs[2]
        co = N.new('ShaderNodeTexCoord').outputs['Object']
        if kind == 'wood': mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.35, 5, 5) if spec.get('dir', 'x') == 'x' else (5, .35, 5); L.new(co, mp.inputs[0]); co = mp.outputs[0]
        no = N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = P[3] * spec.get('s', 1); no.inputs['Detail'].default_value = 6; no.inputs['Roughness'].default_value = .62; L.new(co, no.inputs['Vector'])
        if kind != 'glow':
            rmp = N.new('ShaderNodeMapRange'); rmp.inputs[1].default_value = .25; rmp.inputs[2].default_value = .75; v = spec.get('v', .24 if kind in ('stone', 'wood', 'earth', 'slab') else .1); rmp.inputs[3].default_value = 1 - v; rmp.inputs[4].default_value = 1 + v; L.new(no.outputs[0], rmp.inputs[0])
            m2 = N.new('ShaderNodeMix'); m2.data_type = 'RGBA'; m2.blend_type = 'MULTIPLY'; m2.inputs[0].default_value = 1; L.new(col, m2.inputs[6]); L.new(rmp.outputs[0], m2.inputs[7]); col = m2.outputs[2]
            if kind in ('metal', 'marble', 'glaze', 'lacquer', 'slab', 'enamel'):
                rr = N.new('ShaderNodeMapRange'); rr.inputs[1].default_value = .3; rr.inputs[2].default_value = .7; r0 = b.inputs['Roughness'].default_value; rr.inputs[3].default_value = r0 * .75; rr.inputs[4].default_value = r0 * 1.4; L.new(no.outputs[0], rr.inputs[0]); L.new(rr.outputs[0], b.inputs['Roughness'])
        bv = N.new('ShaderNodeBevel'); bv.samples = 4; bv.inputs[0].default_value = spec.get('b', .02)
        if P[2] > 0:
            bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = spec.get('bump', .5 if kind != 'water' else .55); bp.inputs['Distance'].default_value = P[2]; L.new(no.outputs[0], bp.inputs['Height']); L.new(bv.outputs[0], bp.inputs['Normal']); L.new(bp.outputs[0], b.inputs['Normal'])
        else: L.new(bv.outputs[0], b.inputs['Normal'])
        L.new(col, b.inputs['Base Color'])
        if FOG and name.startswith('s_'):
            cd = N.new('ShaderNodeCameraData'); mr = N.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'; mr.inputs[1].default_value = FOG[1]; mr.inputs[2].default_value = FOG[2]; mr.inputs[4].default_value = FOG[3]; L.new(cd.outputs['View Distance'], mr.inputs[0]); em = N.new('ShaderNodeEmission'); em.inputs[0].default_value = lin(FOG[0]); em.inputs[1].default_value = FOG[4]; mx = N.new('ShaderNodeMixShader'); L.new(mr.outputs[0], mx.inputs[0]); L.new(b.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N['Material Output'].inputs[0])
        if kind in ('lacquer', 'enamel', 'glaze'): b.inputs['Coat Weight'].default_value = .6; b.inputs['Coat Roughness'].default_value = .08
        if kind == 'leaf': b.inputs['Subsurface Weight'].default_value = .15; b.inputs['Subsurface Radius'].default_value = (.3, .2, .1)
        if kind == 'glow': [L.remove(l) for l in list(b.inputs['Base Color'].links)]; b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Specular IOR Level'].default_value = 0; b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = spec.get('e', 6)
        s.m[name] = m; return m

# ---------- 짓기 ----------
G2B = lambda p: (p[0], -p[2], p[1])
class World:
    def __init__(s, mats): s.mats = mats; s.buf = {}
    def poly(s, mat, pts, a=0): s.buf.setdefault(mat, []).append(([G2B(p) for p in pts], a))
    def flush(s, name='set'):
        """재질마다 물체 하나로 모은다"""
        for mat, F in s.buf.items():
            V, I, T = [], [], []
            for pts, a in F: I.append(list(range(len(V), len(V) + len(pts)))); V += pts; T.append(a)
            me = bpy.data.meshes.new(name + mat); me.from_pydata(V, [], I); at = me.attributes.new('tone', 'FLOAT_COLOR', 'CORNER'); k = 0
            for pts, a in F:
                t = max(.35, 1 - .16 * a)
                for _ in pts: at.data[k].color = (t, t, t, 1); k += 1
            o = bpy.data.objects.new(name + mat, me); o.data.materials.append(s.mats.get(mat)); bpy.context.scene.collection.objects.link(o)
        s.buf = {}
    def prism(s, mat, P, y0, y1, bevel=.018, tone=0, seg=2):
        """평면도 P([x, z])를 y0에서 y1까지 세우고 모서리를 진짜로 깎는다"""
        area = sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in range(len(P))); P = P if area < 0 else P[::-1]
        bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, -z, y0)) for x, z in P]); r = bmesh.ops.extrude_face_region(bm, geom=[f]); up = [v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]; bmesh.ops.translate(bm, verts=up, vec=(0, 0, y1 - y0)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if bevel: E = [e for e in bm.edges if all(v.co.z > y1 - 1e-5 for v in e.verts)] + [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 1e-4]; bmesh.ops.bevel(bm, geom=E, offset=bevel, segments=seg, profile=.6, affect='EDGES', clamp_overlap=True)
        s._put(bm, mat, tone)
    def ring(s, mat, A, B, y0, y1, bevel=.012, tone=0):
        """바깥 A, 안 B(꼭짓점 수가 같다) 사이의 테"""
        bm = bmesh.new(); n = len(A); mk = lambda P, y: [bm.verts.new((x, -z, y)) for x, z in P]; a0, a1, b0, b1 = mk(A, y0), mk(A, y1), mk(B, y0), mk(B, y1)
        for i in range(n): j = (i + 1) % n; bm.faces.new((a1[i], a1[j], b1[j], b1[i])); bm.faces.new((a0[i], a0[j], a1[j], a1[i])); bm.faces.new((b1[i], b1[j], b0[j], b0[i]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        for f in bm.faces:
            if abs(f.normal.z) > .9 and f.normal.z < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]); break
        if bevel: E = [e for e in bm.edges if all(v.co.z > y1 - 1e-5 for v in e.verts) and any(abs(f.normal.z) < .5 for f in e.link_faces)]; bmesh.ops.bevel(bm, geom=E, offset=bevel, segments=2, profile=.6, affect='EDGES', clamp_overlap=True)
        s._put(bm, mat, tone)
    def _put(s, bm, mat, tone):
        me = bpy.data.meshes.new(mat); bm.to_mesh(me); bm.free(); t = max(.35, 1 - .16 * tone); at = me.attributes.new('tone', 'FLOAT_COLOR', 'CORNER'); at.data.foreach_set('color', [t, t, t, 1] * len(me.loops)); o = bpy.data.objects.new(mat, me); o.data.materials.append(s.mats.get(mat)); bpy.context.scene.collection.objects.link(o); return o
def oct8(x0, z0, x1, z1, c): return [[x0 + c, z0], [x1 - c, z0], [x1, z0 + c], [x1, z1 - c], [x1 - c, z1], [x0 + c, z1], [x0, z1 - c], [x0, z0 + c]]
def ngon(n, x, z, r, o=0, kz=1): return [[x + math.sin((i + o) / n * 2 * math.pi) * r, z - math.cos((i + o) / n * 2 * math.pi) * r * kz] for i in range(n)]
def rect(cx, cz, w, d, c): return oct8(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, c)
def clipbox(P, x0, z0, x1, z1):
    """볼록 다각형을 네모로 자른다"""
    for ax, lim, sg in ((0, x0, 1), (0, x1, -1), (1, z0, 1), (1, z1, -1)):
        o = []; n = len(P)
        for i in range(n):
            a, b = P[i], P[(i + 1) % n]; da, db = (a[ax] - lim) * sg, (b[ax] - lim) * sg
            if da >= 0: o.append(a)
            if da * db < 0: t = da / (da - db); o.append([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
        P = o
        if len(P) < 3: return []
    return P
def shrink(P, g):
    cx = sum(p[0] for p in P) / len(P); cz = sum(p[1] for p in P) / len(P); r = min(math.hypot(p[0] - cx, p[1] - cz) for p in P); k = max(.05, 1 - g / max(r, .01)); return [[cx + (x - cx) * k, cz + (z - cz) * k] for x, z in P]

# ---------- 바닥을 까는 법 ----------
F = (-4.6, -4.0, 4.6, 4.3)  # 가운데 마당
def tiles(w, polys, y, g=.02, box=F):
    for P, tone, *m in polys:
        P = clipbox(P, *box)
        if P and abs(sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in range(len(P)))) > .01: w.prism(m[0] if m else 'floor', shrink(P, g), y - .2, y + (m[1] if len(m) > 1 else 0), .012, tone)
def slabs(sx, sz, rnd, brick=True):
    o = []; j = 0; z = F[1]
    while z < F[3]:
        x = F[0] - (sx / 2 if brick and j % 2 else 0)
        while x < F[2]: o.append(([[x, z], [x + sx, z], [x + sx, z + sz], [x, z + sz]], rnd.uniform(-.4, 1.1))); x += sx
        z += sz; j += 1
    return o
def diamonds(s, rnd):
    o = []
    for i in range(-14, 15):
        for j in range(-16, 17):
            if (i + j) % 2 == 0: x, z = i * s, j * s; o.append(([[x, z - s], [x + s, z], [x, z + s], [x - s, z]], (.1 if (i // 1) % 2 else 1.5) + rnd.uniform(-.25, .25)))
    return o
def girih(s, rnd):
    """여덟모 별과 그 사이의 십자"""
    o = []; a = s * .5
    for i in range(-6, 7):
        for j in range(-7, 8):
            x, z = i * s, j * s; st = []
            for k in range(16): r = a * (1 if k % 2 == 0 else .765); t = k / 16 * 2 * math.pi; st.append((x + math.sin(t) * r, z - math.cos(t) * r))
            o.append((ngon(8, x, z, a * .74, .5), .1 + rnd.uniform(-.2, .2), 'tileA')); o.append((ngon(4, x + s / 2, z + s / 2, s * .3, 0), .2 + rnd.uniform(-.2, .3), 'tileB'))
            for k in range(8): t0, t1, t2 = [(k + d) / 8 * 2 * math.pi for d in (0, .5, -.5)]; o.append(([[x + math.sin(t0) * a, z - math.cos(t0) * a], [x + math.sin(t1) * a * .74, z - math.cos(t1) * a * .74], [x + math.sin(t2) * a * .74, z - math.cos(t2) * a * .74]], .5 + rnd.uniform(-.3, .3), 'floor'))
    return o
def planks(rnd, d=.52):
    o = []; z = F[1]; j = 0
    while z < F[3]:
        x = F[0] - rnd.uniform(.2, 2.4)
        while x < F[2]: L = rnd.uniform(2.6, 4.4); o.append(([[x, z], [x + L, z], [x + L, z + d], [x, z + d]], rnd.uniform(-.5, 1.3))); x += L
        z += d; j += 1
    return o

# ---------- 판 ----------
def board(w, st):
    rnd = random.Random(5); u, h = R['unit'], R['hero']; Y = -.05
    out = oct8(-7.05, -4.42, 7.05, 4.95, .62); inn = oct8(-6.71, -4.1, 6.71, 4.62, .5)
    big = oct8(-7.21, -4.58, 7.21, 5.12, .68); w.prism('base', big, -1.4, -.12, .05)
    w.ring('rim', out, inn, -.2, .1, .035)
    A = oct8(-6.92, -4.3, 6.92, 4.82, .575); B = oct8(-6.85, -4.23, 6.85, 4.75, .55); w.ring('trim', A, B, .06, .112, .008)
    w.prism('bed', inn, -.4, -.14, 0)
    for sx in (-1, 1):
        for sz in (-1, 1):
            zz = 4.95 if sz > 0 else -4.42; e = lambda dx, dz: [sx * (7.09 - dx), zz + sz * .04 - sz * dz]; P = [e(.66, 0), e(0, .66), e(0, 1.35), e(.3, 1.2), e(.3, .78), e(.78, .3), e(1.2, .3), e(1.35, 0)]
            w.prism('trim', P, -.24, .135, .03); q = [e(.72, .1), e(.1, .72), e(.1, 1.1), e(.2, 1.05), e(.2, .74), e(.74, .2), e(1.05, .2), e(1.1, .1)]; w.prism('rim', q, .1, .15, .008, .6); cx, cz = e(.48, .48); w.prism('mine' if sz > 0 else 'foe', ngon(4, cx, cz, .1, 0), .1, .19, .02)
        P = [[sx * 7.1, -.62], [sx * 7.1, .62], [sx * 6.78, .4], [sx * 6.78, -.4]]; w.prism('trim', P, -.24, .13, .025); w.prism('rim', [[sx * 7.03, -.44], [sx * 7.03, .44], [sx * 6.84, .3], [sx * 6.84, -.3]], .1, .145, .008, .6)
    for sz, zz in ((1, 4.95), (-1, -4.42)):
        P = [[-.9, zz + sz * .04], [.9, zz + sz * .04], [.62, zz - sz * .26], [-.62, zz - sz * .26]]; w.prism('trim', P, -.24, .13, .025); w.prism('mine' if sz > 0 else 'foe', [[-.5, zz - sz * .04], [.5, zz - sz * .04], [.4, zz - sz * .17], [-.4, zz - sz * .17]], .1, .15, .012)
    # 양옆 날개: 왼쪽 보석, 오른쪽 단추와 덱
    for sx in (-1, 1):
        x0, x1 = sorted((sx * 4.72, sx * 6.64)); P = oct8(x0, -4.02, x1, 4.54, .3); w.prism('wing', P, -.3, Y, .02); q = oct8(x0 + .1, -3.92, x1 - .1, 4.44, .26); q2 = oct8(x0 + .13, -3.89, x1 - .13, 4.41, .25); w.ring('trim', q, q2, Y - .02, Y + .008, .004)
    # 가운데 마당
    tiles(w, st['floor'](rnd), Y)
    f0, f1 = oct8(F[0] - .02, F[1] - .02, F[2] + .02, F[3] + .02, .02), oct8(F[0] + .05, F[1] + .05, F[2] - .05, F[3] - .05, .02); w.ring('rim', f0, f1, Y - .1, Y + .035, .012, -.6)
    # 가운데 길: 두 편의 유닛이 마주 보는 금. 내 쪽은 푸른 띠, 상대 쪽은 붉은 띠
    L = CD / 2; g0 = h - L; W = 4.52
    w.prism('lane', [[-W, -.1], [W, -.1], [W, .1], [-W, .1]], -.2, Y + .02, .01); w.prism('trim', [[-W, -.018], [W, -.018], [W, .018], [-W, .018]], -.1, Y + .032, .006)
    for sg, m in ((1, 'mine'), (-1, 'foe')): z0, z1 = sorted((sg * .055, sg * .085)); w.prism(m, [[-W, z0], [W, z0], [W, z1], [-W, z1]], -.1, Y + .03, .005)
    w.prism('trim', ngon(4, 0, 0, .2, 0, 1.25), -.1, Y + .06, .015); w.prism('cell', ngon(4, 0, 0, .13, 0, 1.25), -.1, Y + .07, .01)
    # 유닛 다섯 칸
    for sg in (1, -1):
        z = sg * u; X = R['gap'] * 2 + CW / 2 + .13; T = rect(0, z, X * 2, CD + .13, .16); w.prism('tray', T, -.2, Y + .012, .01); w.ring('slot', T, rect(0, z, X * 2 - .05, CD + .08, .145), Y, Y + .05, .008)
        for i in range(5):
            x = (i - 2) * R['gap']; a = rect(x, z, CW + .06, CD + .05, .14); b = rect(x, z, CW - .02, CD - .03, .12); w.ring('slot', a, b, Y, Y + .056, .008); w.prism('cell', b, -.2, Y + .018, 0)
            c = rect(x, z, CW - .24, CD - .25, .1); c2 = rect(x, z, CW - .27, CD - .28, .09); w.ring('mark', c, c2, Y, Y + .026, .003); w.prism('mark', ngon(4, x, z, .1, 0, 1.3), Y, Y + .027, .004)
        # 영웅 받침 둘: 한 단 높고 금속 테를 두른다
        z = sg * h
        for q in (-1, 1):
            x = q * R['heroX']; P = rect(x, z, CW + .24, CD + .1, .27); w.prism('plinth', P, -.2, Y + .06, .02); a = rect(x, z, CW + .17, CD + .05, .24); b = rect(x, z, CW + .05, CD - .04, .19); w.ring('trim', a, b, Y, Y + .078, .01); w.prism('heroM' if sg > 0 else 'heroF', b, -.2, Y + .062, 0)
            c = rect(x, z, CW - .2, CD - .24, .16); c2 = rect(x, z, CW - .24, CD - .28, .145); w.ring('trim', c, c2, Y, Y + .068, .003); w.prism('trim', ngon(6, x, z, .17, 0, 1.3), Y, Y + .069, .006); w.prism('heroM' if sg > 0 else 'heroF', ngon(6, x, z, .11, 0, 1.3), Y, Y + .074, .006)
        # 영웅 줄의 빈칸 셋: 재질만 다른 낮은 새김
        for x in (-3.48, 0, 3.48):
            wd = 1.3; P = rect(x, z, wd, CD - .1, .2); w.prism('panel', P, -.2, Y + .022, .014); a = rect(x, z, wd - .14, CD - .28, .15); b = rect(x, z, wd - .18, CD - .33, .135); w.ring('slot', a, b, Y, Y + .034, .005)
            st['mark'](w, x, z, Y + .02)
        # 보석 자리: 여섯모 받침
        gx, gz = R['gem'][0], R['gem'][1][0 if sg > 0 else 1]
        for r0, r1, m, y in ((.98, .80, 'plinth', .07), (.80, .74, 'trim', .085), (.74, .66, 'mine' if sg > 0 else 'foe', .06)): w.ring(m, ngon(6, gx, gz, r0 * .86, 0, LEN * .97), ngon(6, gx, gz, r1 * .86, 0, LEN * .97), Y - .05, Y + y, .01)
        w.prism('cell', ngon(6, gx, gz, .66 * .86, 0, LEN * .97), Y - .1, Y - .02, 0)
        # 덱 자리
        dx, dz = R['deckAt'][0 if sg > 0 else 1]; d = R['deck']; e = d * R['ratio'] * LEN; a = rect(dx, dz, d + .2, e + .18, .17); b = rect(dx, dz, d + .08, e + .06, .13); w.ring('slot', a, b, Y - .05, Y + .045, .012); w.prism('cell', b, -.2, Y + .004, 0)
    st.get('extra', lambda w: None)(w)

def m_diamond(w, x, z, y): w.prism('trim', ngon(4, x, z, .22, 0, 1.35), y - .05, y + .008, .005); w.prism('panel', ngon(4, x, z, .175, 0, 1.35), y - .05, y + .012, .004); w.prism('trim', ngon(4, x, z, .075, 0, 1.35), y - .05, y + .016, .005)
def m_lattice(w, x, z, y):
    for i in (-1, 0, 1): w.prism('slot', rect(x + i * .2, z, .035, CD - .44, .001), y - .03, y + .006, .004)
    for j in (-1, 0, 1): w.prism('slot', rect(x, z + j * .3, .72, .04, .001), y - .03, y + .0065, .004)
    m_diamond(w, x, z, y + .002)
def m_star(w, x, z, y):
    for o in (0, .5): w.prism('trim', ngon(4, x, z, .27, o, 1.3), y - .05, y + .007 + o * .001, .004)
    w.prism('tileA', ngon(8, x, z, .19, .5, 1.3), y - .05, y + .013, .004)
def m_square(w, x, z, y):
    for r, m in ((.4, 'slot'), (.33, 'panel'), (.2, 'trim'), (.15, 'panel')): w.prism(m, rect(x, z, r * 1.5, r * 1.95, .02), y - .05, y + .004 + (.4 - r) * .03, .004)

MINE, FOE = dict(c='#3f8fd6', k='enamel'), dict(c='#d2553a', k='enamel')
def pal(**k): return {**dict(mine=MINE, foe=FOE, heroM=dict(c='#1d3f66', k='enamel'), heroF=dict(c='#6a2a22', k='enamel')), **k}
BRASS = lambda c='#d3a451', r=.28: dict(c=c, k='metal', r=r)
STYLE = {
  'hanok': dict(floor=lambda r: slabs(1.31, .83, r), mark=m_lattice, pal=pal(base=dict(c='#4a4038', k='stone'), rim=dict(c='#5a3527', k='lacquer', r=.32), trim=BRASS(), bed='#2b2622', wing=dict(c='#3f2a22', k='wood'), floor=dict(c='#6d675f', k='slab', r=.55), lane=dict(c='#2c1d19', k='lacquer'), tray=dict(c='#4b2f25', k='lacquer', r=.34), slot=dict(c='#7a5236', k='lacquer', r=.38), cell=dict(c='#251d1c', k='cloth'), mark=BRASS('#9a7a48', .42), plinth=dict(c='#57483e', k='slab'), panel=dict(c='#3a2822', k='lacquer', r=.36))),
  'sakura': dict(floor=lambda r: slabs(.98, .98, r, False), mark=m_diamond, pal=pal(base=dict(c='#4a4459', k='stone'), rim=dict(c='#57496b', k='slab', r=.4), trim=BRASS('#d9b3a0'), bed='#28233a', wing=dict(c='#3b3350', k='slab'), floor=dict(c='#756c88', k='slab', r=.5), lane=dict(c='#2d5a78', k='water'), tray=dict(c='#443a5c', k='slab', r=.36), slot=dict(c='#76668f', k='slab', r=.4), cell=dict(c='#221d33', k='cloth'), mark=BRASS('#a08794', .42), plinth=dict(c='#6a5c80', k='slab'), panel=dict(c='#4d426a', k='slab', r=.35))),
  'paris': dict(floor=lambda r: diamonds(.71, r), mark=m_diamond, pal=pal(base=dict(c='#6a6258', k='stone'), rim=dict(c='#8d8272', k='marble', r=.34), trim=BRASS(), bed='#34302c', wing=dict(c='#3c4250', k='marble', r=.3), floor=dict(c='#8f8778', k='marble', r=.3), lane=dict(c='#252b38', k='marble'), tray=dict(c='#343c4c', k='marble', r=.28), slot=dict(c='#8a8070', k='marble', r=.36), cell=dict(c='#1d222d', k='cloth'), mark=BRASS('#9c8152', .4), plinth=dict(c='#a59a86', k='marble', r=.36), panel=dict(c='#3f4a60', k='marble', r=.28))),
  'fleet': dict(floor=lambda r: planks(r), mark=m_diamond, pal=pal(base=dict(c='#3a2c24', k='wood'), rim=dict(c='#6b4329', k='wood', r=.36), trim=BRASS('#d8ac5a'), bed='#1f1a18', wing=dict(c='#2a3f4e', k='lacquer', r=.4), floor=dict(c='#98714a', k='wood', r=.5), lane=dict(c='#1c3d52', k='water'), tray=dict(c='#22394a', k='lacquer', r=.36), slot=dict(c='#7c5535', k='wood', r=.4), cell=dict(c='#14212c', k='cloth'), mark=BRASS('#8f7f58', .42), plinth=dict(c='#5c3a26', k='wood', r=.34), panel=dict(c='#294558', k='lacquer', r=.34))),
  'azure': dict(floor=lambda r: girih(.98, r), mark=m_star, pal=pal(base=dict(c='#8a7354', k='stone'), rim=dict(c='#a98f6a', k='slab', r=.45), trim=BRASS('#dcb05a'), bed='#2c3a3c', wing=dict(c='#1f5563', k='glaze'), floor=dict(c='#c7b48e', k='slab', r=.4), tileA=dict(c='#1e7386', k='glaze'), tileB=dict(c='#2b4f86', k='glaze'), lane=dict(c='#1f7a90', k='water'), tray=dict(c='#1b4752', k='glaze', r=.2), slot=dict(c='#b89d72', k='slab', r=.45), cell=dict(c='#132a31', k='cloth'), mark=BRASS('#9c8a56', .4), plinth=dict(c='#b39a70', k='slab'), panel=dict(c='#1d5566', k='glaze', r=.18))),
  'apadana': dict(floor=lambda r: slabs(1.31, 1.31, r, False), mark=m_square, pal=pal(base=dict(c='#3c364c', k='stone'), rim=dict(c='#4e4560', k='slab', r=.4), trim=BRASS('#cc9148'), bed='#1c1a2a', wing=dict(c='#2b2840', k='slab', r=.34), floor=dict(c='#585170', k='slab', r=.36), lane=dict(c='#1d1a2c', k='marble'), tray=dict(c='#302c47', k='slab', r=.3), slot=dict(c='#695e7e', k='slab', r=.4), cell=dict(c='#171526', k='cloth'), mark=BRASS('#957248', .4), plinth=dict(c='#5f5572', k='slab'), panel=dict(c='#37325260'[:7], k='slab', r=.3))),
}
# 둘레 풍경의 재질. 색은 world.js의 pal을 그대로 쓰되 조금 더 맑게 올린다
KIND = dict(roof='roof', wall='wall', wood='wood', bark='wood', leaf='leaf', leaf2='leaf', stone='stone', earth='earth', water='water', trim='metal', fire='glow', ember='glow', glow='earth', glow2='earth', foe='lacquer', mine='lacquer', base='stone', rim='stone')
LIGHT = {  # sun 빛깔과 세기, sky 하늘빛과 세기, exp 노출
  'hanok': dict(sun=('#ffd6a0', 6.4), sky=('#8fb0d8', .6), exp=1.0), 'sakura': dict(sun=('#ffc4b8', 4.6), sky=('#9d93e0', .7), exp=1.0), 'paris': dict(sun=('#ffdba6', 6.2), sky=('#9db6dc', .62), exp=.78),
  'fleet': dict(sun=('#fff0d2', 6.0), sky=('#8cbfe4', .7), exp=.82), 'azure': dict(sun=('#ffe6b8', 6.2), sky=('#8cc4e6', .66), exp=.66), 'apadana': dict(sun=('#a9b6ff', 2.4), sky=('#5a5cae', .5), exp=1.45) }
SATU = {}
def scenery(w, geo, k=1, dy=0, dz=0, out=0):
    """둘레 풍경. 옆에 선 것은 out만큼 바깥으로 물려 소품 자리를 낸다"""
    for i, (m, a, far, P) in enumerate(geo['faces']):
        u, v = Vector(P[1]) - Vector(P[0]), Vector(P[2]) - Vector(P[0]); n = u.cross(v); n = n.normalized() * (.001 + .02 * (i * .618 % 1)) if n.length > 1e-9 else n; P = [tuple(Vector(p) + n) for p in P]  # 두 건물의 벽이 한 면에 겹치면 검게 구워진다. 면마다 아주 조금 띄운다
        go = lambda p: math.copysign(out * min(1, max(0, (abs(p[0]) - 5) / 2)) * min(1, max(0, (p[2] + 12) / 4)), p[0])  # 꼭짓점마다 부드럽게 물려 건물이 찢어지지 않는다
        w.poly('s_' + m, [(p[0] * k + go(p), p[1] * k + dy, p[2] * k + dz) for p in P], a)
def mask(path):
    """게임에서 살짝 움직일 곳. 빨강 물, 초록 불빛, 파랑 잎과 천"""
    sc = bpy.context.scene; sc.world = None; col = dict(water=(1, 0, 0), glow=(0, 1, 0), leaf=(0, 0, 1))
    for o in [o for o in sc.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        k = m.get('kind'); nt = m.node_tree; e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*col.get(k, (0, 0, 0)), 1); nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs[0])
    sc.view_settings.view_transform = 'Raw'; sc.view_settings.look = 'None'; sc.view_settings.exposure = 0; sc.cycles.samples = 4; sc.cycles.use_denoising = False; sc.render.resolution_x = 624; sc.render.resolution_y = 320; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
def lights(id, soft=.045):
    L = LIGHT[id]; sc = bpy.context.scene; d = bpy.data.lights.new('sun', 'SUN'); d.energy = L['sun'][1]; d.color = lin(L['sun'][0])[:3]; d.angle = soft; o = bpy.data.objects.new('sun', d); o.rotation_euler = SUN.to_track_quat('Z', 'Y').to_euler(); sc.collection.objects.link(o)
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; nt = wd.node_tree; bg = nt.nodes['Background']; bg.inputs[1].default_value = L['sky'][1]
    tc = nt.nodes.new('ShaderNodeTexCoord'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); cr = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sx.inputs[0]); nt.links.new(sx.outputs[2], cr.inputs[0]); nt.links.new(cr.outputs[0], bg.inputs[0]); c = lin(L['sky'][0]); s = lin(L['sun'][0])
    lp = nt.nodes.new('ShaderNodeLightPath'); mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs[3].default_value = L['sky'][1]; mr.inputs[4].default_value = L['sky'][1] * SKYK; nt.links.new(lp.outputs['Is Camera Ray'], mr.inputs[0]); nt.links.new(mr.outputs[0], bg.inputs[1])
    e = cr.color_ramp.elements; e[0].position = 0; e[0].color = tuple(.62 * s[i] + .38 * c[i] for i in range(3)) + (1,); e[1].position = .5; e[1].color = c
    if FOG: e[0].color = tuple(1.1 * v for v in lin(FOG[0])[:3]) + (1,); e[1].position = .22; e[1].color = lin(TOP[id])
def lampat(x, y, z, col, e, r=.12): d = bpy.data.lights.new('p', 'POINT'); d.energy = e; d.color = lin(col)[:3]; d.shadow_soft_size = r; o = bpy.data.objects.new('p', d); o.location = G2B((x, y, z)); bpy.context.scene.collection.objects.link(o)
def camera(loc, rot, w, h, l, r, b, t, focus=None, fst=None):
    """보는 창을 접선 값(l, r, b, t)으로 정한다"""
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); o.location = loc; o.rotation_euler = rot; sc = bpy.context.scene; sc.collection.objects.link(o); sc.camera = o; c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36; c.lens = 36 / (r - l); c.shift_x = (l + r) / 2 / (r - l); c.shift_y = (b + t) / 2 / (r - l); c.clip_end = 300; sc.render.resolution_x = int(w * K); sc.render.resolution_y = int(h * K)
    if focus: c.dof.use_dof = True; c.dof.focus_distance = focus; c.dof.aperture_fstop = fst
def render(path, id):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.samples = SPP; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .02; cy.use_denoising = True; cy.max_bounces = 6; cy.diffuse_bounces = 3; cy.glossy_bounces = 3; cy.sample_clamp_indirect = 4; cy.caustics_reflective = cy.caustics_refractive = False
    vs = sc.view_settings; vs.view_transform = 'AgX'; vs.look = 'AgX - Punchy'; vs.exposure = LIGHT[id]['exp'] + (.1 if 'vista' in path else 0); sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = path; bpy.ops.render.render(write_still=True)

AIR = {'hanok': ('#f0b27c', 28, 110, .62, 1.0), 'sakura': ('#e6a9c4', 26, 100, .62, .9), 'paris': ('#f2c48c', 28, 110, .62, 1.0), 'fleet': ('#c4e2ee', 28, 110, .62, 1.0), 'azure': ('#f0d6a4', 28, 110, .6, 1.0), 'apadana': ('#4b409a', 24, 90, .7, .6)}
def make(id, what):
    global FOG
    FOG = AIR[id] if what == 'vista' else None
    reset(); geo = json.load(open(f'{GEO}/{id}.json')); st = STYLE[id]; P = dict(st['pal'])
    for m, c in geo['pal'].items(): k = KIND.get(m, 'stone'); P['s_' + m] = dict(c=c, k=k, **(dict(e=2.4 if m == 'fire' else 1.4) if k == 'glow' else {}))
    for m, c in props.PAL[id].items(): P['x_' + m] = c
    w = World(Mats(P))
    if what == 'board':
        board(w, st); scenery(w, geo, 1, -.1, 0, 1.3); L = props.dress(w, id); w.flush(); lights(id); SCENE.get(id, lambda w: None)(w); [lampat(x, y, z, c, e) for x, y, z, c, e in L]
        camera((0, -17 * C50, 17 * S50), (math.radians(40), 0, 0), 2496, 1280, -.6, .6, -.365, .25); render(f'{OUT}/{id}_board.png', id); mask(f'{OUT}/{id}_mask.png')
    else:
        board(w, st); scenery(w, geo, 1, -.1, 0, 1.3); L = props.dress(w, id); w.flush(); lights(id); SCENE.get(id, lambda w: None)(w); [lampat(x, y, z, c, e) for x, y, z, c, e in L]
        e = Vector(G2B((-2.2, 5.0, 17.5))); d = (Vector(G2B((0, 1.6, -9))) - e).normalized(); t = math.tan(math.radians(15)); camera(e, d.to_track_quat('-Z', 'Y').to_euler(), 1920, 864, -t * 20 / 9, t * 20 / 9, -t, t); render(f'{OUT}/{id}_vista.png', id)
SCENE = {}
SCENE['apadana'] = lambda w: [lampat(s * 7, .55, -1.92, '#ff9a48', 140, .2) for s in (-1, 1)]
ids = list(STYLE) if WHICH == 'all' else WHICH.split(',')
for id in ids:
    for what in (('board', 'vista') if WHAT == 'both' else (WHAT,)): make(id, what)
