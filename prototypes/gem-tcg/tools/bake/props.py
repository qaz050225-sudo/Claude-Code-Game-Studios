# PROTOTYPE - NOT FOR PRODUCTION
# 게임 테이블 둘레의 볼거리. 전장마다 다르다. 모두 각진 면으로 짓고 외부 모델은 쓰지 않는다.
# 좌표는 게임과 같다: x 오른쪽, y 위, z 보는 사람 쪽. 판은 x -7.2~7.2, z -4.5~5.1을 차지하고 땅은 y = G.
import bpy, bmesh, math, random
from mathutils import Vector, Matrix
G = -1.3

class Kit:
    def __init__(s, w): s.w = w; s.r = random.Random(3)
    def _bm(s, bm, m, tone=0): s.w._put(bm, 'x_' + m, tone)
    def cone(s, m, x, y, z, r0, r1, h, n=8, rot=0, tone=0, bevel=.0):
        """아래 반지름 r0, 위 반지름 r1인 기둥"""
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r0, radius2=r1, depth=h, matrix=Matrix.Translation((x, -z, y + h / 2)) @ Matrix.Rotation(rot + math.pi / n, 4, 'Z'))
        if bevel: bmesh.ops.bevel(bm, geom=[e for e in bm.edges], offset=bevel, segments=1, affect='EDGES', clamp_overlap=True)
        s._bm(bm, m, tone)
    def ball(s, m, x, y, z, r, k=(1, 1, 1), sub=2, jit=0, tone=0):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r, matrix=Matrix.Translation((x, -z, y)) @ Matrix.Diagonal((k[0], k[2], k[1], 1)))
        for v in bm.verts: v.co += Vector([s.r.uniform(-jit, jit) * r for _ in range(3)])
        s._bm(bm, m, tone)
    def box(s, m, x, y, z, w, h, d, rot=0, bevel=.02, tone=0):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((x, -z, y + h / 2)) @ Matrix.Rotation(rot, 4, 'Z') @ Matrix.Diagonal((w, d, h, 1)))
        if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES', clamp_overlap=True)
        s._bm(bm, m, tone)
    def lathe(s, m, x, y, z, prof, n=10, tone=0, k=1, rot=0):
        """[(반지름, 높이)...]를 돌린 그릇"""
        bm = bmesh.new(); R = [[bm.verts.new((x + math.cos(rot + i / n * 2 * math.pi) * r * k, -z + math.sin(rot + i / n * 2 * math.pi) * r * k, y + h * k)) for i in range(n)] for r, h in prof]
        for a, b in zip(R, R[1:]):
            for i in range(n): j = (i + 1) % n; bm.faces.new((a[i], a[j], b[j], b[i]))
        if prof[-1][0] > .001: bm.faces.new(R[-1])
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4); s._bm(bm, m, tone)
    def rod(s, m, a, b, r=.04, n=6, r2=None, tone=0):
        a, b = Vector((a[0], -a[2], a[1])), Vector((b[0], -b[2], b[1])); d = b - a; bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=d.length, matrix=Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()); s._bm(bm, m, tone)
    def loop(s, m, x, y, z, R, r, n=14, flat=True, tone=0):
        P = [(x + math.cos(i / n * 2 * math.pi) * R, y if flat else y + math.sin(i / n * 2 * math.pi) * R, z + math.sin(i / n * 2 * math.pi) * R if flat else z) for i in range(n)]
        for i in range(n): s.rod(m, P[i], P[(i + 1) % n], r, 5, tone=tone)
    def quad(s, m, P, tone=0): s.w.poly('x_' + m, P, tone); s.w.poly('x_' + m, P[::-1], tone + .5)
    def sheet(s, m, a, b, h, wave=.06, n=8, tone=0, m2=None):
        """두 점 사이에 걸린 천. 접힌 결이 보이게 물결친다"""
        P = []
        for i in range(n + 1): t = i / n; o = wave * math.sin(t * math.pi * 4); P.append(((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + o), (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - h, a[2] + (b[2] - a[2]) * t + o * 1.8)))
        for i in range(n): s.quad(m2 if m2 and i % 2 else m, [P[i][0], P[i + 1][0], P[i + 1][1], P[i][1]], tone)
    # ---- 여러 전장에서 쓰는 것 ----
    def tree(s, x, z, r=1, leaf='leafA', leaf2='leafB', h=1.2, y=G):
        s.rod('bark', (x, y, z), (x + .1 * r, y + h * r, z), .12 * r, 6, .08 * r)
        for i in range(6): a = i / 5 * 6.28; q = 0 if i == 5 else .5 * r; s.ball(leaf if i % 2 else leaf2, x + .1 * r + math.cos(a) * q, y + (h + (.75 if i == 5 else .3 + .12 * (i % 3))) * r, z + math.sin(a) * q, .52 * r, (1, .85, 1), 1, .12, s.r.uniform(-.6, .8))
    def bush(s, x, z, r=.4, m='leafA', y=G, fl=None):
        for i in range(4): a = i * 1.7; s.ball(m, x + math.cos(a) * r * .5, y + r * .45, z + math.sin(a) * r * .5, r * .62, (1, .9, 1), 1, .12, s.r.uniform(-.5, .9))
        if fl:
            for i in range(9): a = s.r.uniform(0, 6.28); q = s.r.uniform(.1, .95) * r; s.ball(fl if isinstance(fl, str) else fl[i % len(fl)], x + math.cos(a) * q, y + r * (1.12 - .5 * (q / r) ** 2), z + math.sin(a) * q, r * .15, (1, .8, 1), 1)
    def crate(s, x, y, z, a=.6, rot=0):
        s.box('wood', x, y, z, a, a * .86, a, rot, .01, .6); c, d = math.cos(rot), math.sin(rot); T = a * .5
        for q in (-1, 1):
            for u, v, w, l in ((0, q * T, a * 1.06, a * .16), (q * T, 0, a * .16, a * 1.06)): s.box('wood', x + u * c + v * d, y + a * .8, z - u * d + v * c, w, a * .12, l, rot, .012, -.6); s.box('wood', x + u * c + v * d, y - .005, z - u * d + v * c, w * 1.01, a * .12, l * 1.01, rot, .012, -.4)
    def barrel(s, x, z, r=.34, h=.85, y=G, lid='wood'):
        s.lathe('wood', x, y, z, [(r * .82, 0), (r, h * .3), (r, h * .7), (r * .82, h), (r * .74, h), (r * .74, h * .93), (0, h * .93)], 12)
        for t, k in ((.14, .92), (.36, 1.02), (.64, 1.02), (.86, .92)): s.cone('iron', x, y + h * (t - .035), z, r * k * 1.015, r * k * 1.015, h * .07, 12)
    def rock(s, x, z, r=.4, m='rock', y=G): s.ball(m, x, y + r * .3, z, r, (1, .7, .9), 1, .2, s.r.uniform(-.4, .8))
    def lampglow(s, x, y, z, e=30, col='#ffb46a'): LAMPS.append((x, y, z, col, e))
    def slabs(s, x0, z0, x1, z1, a, m='pave', y=G, gap=.05):
        x = x0
        while x < x1 - .01:
            z = z0
            while z < z1 - .01: s.box(m, x + a / 2, y - .1, z + a / 2, a - gap, .13 + s.r.uniform(-.01, .02), a - gap, 0, .02, s.r.uniform(-.5, 1.2)); z += a
            x += a
LAMPS = []

# ---------- 기와 마을: 장독 마당, 석등, 걸린 등불, 큰 북 ----------
def jar(k, x, z, r, lid=True, m='jar'):
    k.lathe(m, x, G, z, [(.55, 0), (.86, .35), (1, .85), (.92, 1.3), (.62, 1.55), (.7, 1.66), (.6, 1.66)], 12, k.r.uniform(-.8, .8), r)
    if lid: k.lathe(m, x, G + 1.62 * r, z, [(.8, 0), (.82, .08), (.42, .24), (.2, .26), (.2, .38), (0, .4)], 12, -.6, r)
def stonelamp(k, x, z, s=1, e=26):
    k.box('rock', x, G, z, .74 * s, .16 * s, .74 * s, 0, .03); k.cone('rock', x, G + .16 * s, z, .2 * s, .16 * s, .62 * s, 6); k.cone('rock', x, G + .78 * s, z, .24 * s, .4 * s, .16 * s, 6); k.cone('lamp', x, G + .94 * s, z, .22 * s, .22 * s, .36 * s, 6)
    for i in range(6): a = (i + .5) / 6 * 6.283; k.rod('rock', (x + math.cos(a) * .27 * s, G + .92 * s, z + math.sin(a) * .27 * s), (x + math.cos(a) * .27 * s, G + 1.32 * s, z + math.sin(a) * .27 * s), .045 * s, 4)
    k.cone('rock', x, G + 1.3 * s, z, .58 * s, .16 * s, .28 * s, 6, 0, -.6); k.ball('rock', x, G + 1.66 * s, z, .12 * s, sub=1); k.lampglow(x, G + 1.1 * s, z + .45 * s, e * s)
def paperlamp(k, x, y, z, r=.2, m='lamp', e=14):
    k.lathe(m, x, y - r * 1.2, z, [(.5, 0), (.95, .45), (1, 1.2), (.95, 1.95), (.5, 2.4)], 10, 0, r); k.cone('trimx', x, y - r * 1.32, z, r * .52, r * .52, r * .14, 10); k.cone('trimx', x, y + r * 1.18, z, r * .52, r * .52, r * .14, 10); k.rod('red', (x, y - r * 1.3, z), (x, y - r * 2.4, z), .02, 4, .035); k.lampglow(x, y - r * .4, z + r * 1.7, e)
def p_hanok(k):
    # 왼쪽: 돌단 위의 장독대와 단풍나무
    k.box('rock', -8.75, G, -1.75, 2.1, .2, 3.1, 0, .04, .4)
    for x, z, r in ((-8.15, -3.0, .34), (-8.95, -2.95, .42), (-9.55, -2.4, .36), (-8.2, -2.1, .42), (-9.05, -1.95, .34), (-8.1, -1.15, .32), (-8.85, -1.05, .4), (-9.5, -1.4, .3), (-8.2, -.5, .25)): jar(k, x, z, r)
    k.tree(-9.7, -4.7, 1.25); k.tree(-8.3, 3.6, .8, 'leafB', 'leafA'); stonelamp(k, -8.0, .75, .95); stonelamp(k, -7.9, -4.75, .9)
    for i in range(9): k.rod('wood', (-9.5 + (i % 5) * .21 + (i > 4) * .1, G + .12 + (i > 4) * .18, 1.5), (-9.5 + (i % 5) * .21 + (i > 4) * .1, G + .12 + (i > 4) * .18, 2.5), .1, 7, tone=k.r.uniform(-.6, .8))
    # 오른쪽: 큰 북과 등불 줄, 평상
    for q in (-.5, .5): k.box('wood', 8.55, G, -2.35 + q, 1.0, .12, .12); k.rod('wood', (8.2, G + .1, -2.35 + q), (8.62, G + .75, -2.35 + q), .06); k.rod('wood', (8.95, G + .1, -2.35 + q), (8.5, G + .75, -2.35 + q), .06)
    k.cone('red', 8.55, G + .62, -2.35, .72, .8, .3, 14); k.cone('red', 8.55, G + .92, -2.35, .8, .72, .3, 14); k.cone('paper', 8.55, G + 1.21, -2.35, .68, .68, .05, 14); k.loop('trimx', 8.55, G + 1.22, -2.35, .7, .04, 14); k.cone('red', 8.55, G + 1.25, -2.35, .2, .2, .02, 12); k.rod('wood', (8.2, G + 1.32, -2.6), (8.95, G + 1.38, -2.1), .035); k.ball('red', 8.95, G + 1.38, -2.1, .08, sub=1)
    for z in (-4.6, 1.9): k.rod('wood', (7.95, G, z), (7.95, G + 2.5, z), .07); k.box('wood', 7.95, G + 2.42, z, .4, .1, .16)
    for i, z in enumerate((-3.7, -2.75, -1.8, -.85, .1, 1.05)): t = (z + 4.6) / 6.5; y = G + 2.36 - math.sin(t * math.pi) * .45; paperlamp(k, 7.95, y - .22, z, .2, 'lamp' if i % 2 else 'lampR', 9)
    for i in range(10): t0, t1 = i / 10, (i + 1) / 10; f = lambda t: (7.95, G + 2.4 - math.sin(t * math.pi) * .45, -4.6 + 6.5 * t); k.rod('rope', f(t0), f(t1), .018, 4)
    k.box('wood', 9.3, G + .3, .5, 1.5, .1, 1.9, 0, .02); [k.box('wood', 9.3 + a, G, .5 + b, .14, .3, .14) for a in (-.62, .62) for b in (-.8, .8)]; k.box('red', 9.1, G + .4, .15, .55, .1, .55, .2, .03); k.lathe('jade', 9.45, G + .4, .8, [(.3, 0), (.6, .3), (.7, .7), (.35, 1.1), (.4, 1.2), (0, 1.3)], 10, 0, .24); k.cone('jade', 9.0, G + .4, .95, .07, .1, .1, 8)
    k.tree(9.5, -4.9, 1.2, 'leafB', 'leafA'); jar(k, 8.0, 3.2, .4); jar(k, 8.75, 3.6, .34); jar(k, 8.6, 2.75, .28); k.rock(-7.7, 2.1, .3); k.bush(9.4, 2.3, .45)
    for i in range(26): k.box('leafA' if i % 3 else 'leafB', k.r.choice((-1, 1)) * k.r.uniform(7.5, 10.4), G + .005, k.r.uniform(-5, 4.5), .11, .012, .08, k.r.uniform(0, 3), 0)
def t_hanok(k, x, y, z):  # 찻상
    k.lathe('trimx', x, y, z, [(.5, 0), (.52, .05), (.46, .06), (0, .06)], 12); k.lathe('jade', x - .08, y + .06, z - .1, [(.55, 0), (.95, .3), (1, .7), (.6, 1.1), (.3, 1.14), (.3, 1.24), (.12, 1.3), (.12, 1.42), (0, 1.45)], 10, 0, .24); k.rod('jade', (x + .1, y + .2, z - .1), (x + .28, y + .34, z - .08), .045, 6, .025)
    for a, b in ((.2, .24), (-.2, .28), (.02, .32)): k.lathe('jade', x + a, y + .06, z + b, [(.5, 0), (.9, .6), (.78, .6), (.6, .3), (0, .3)], 9, .3, .1)

# ---------- 벚꽃 수로: 무지개 다리, 뜬 등, 나룻배, 돌등 ----------
def p_sakura(k):
    # 뜬 등과 꽃잎
    for x, z in ((-9.6, .2), (-10.2, 1.5), (-9.4, 2.6), (9.7, -.4), (10.3, 1.0), (9.5, 2.3), (-10.3, -.9), (10.2, 3.1)):
        k.cone('wood', x, -1.68, z, .26, .26, .06, 8); k.lathe('lamp', x, -1.62, z, [(.8, 0), (1, .5), (.8, 1.2)], 8, 0, .2); k.lampglow(x, -1.1, z, 10)
    for i in range(60): s = k.r.choice((-1, 1)); k.box('petal', s * k.r.uniform(7.5, 11), (-1.66 if k.r.random() < .5 else G + .02), k.r.uniform(-5, 4.6), .09, .012, .07, k.r.uniform(0, 3), 0, k.r.uniform(-.6, .6))
    # 왼쪽 다리
    for s, z0 in ((-1, -2.6), (1, -3.0)):
        n = 9; f = lambda t: (s * (8.5 + 2.6 * t), G + .1 + math.sin(t * math.pi) * .75, z0)
        for i in range(n): a, b = f(i / n), f((i + 1) / n); [k.quad('red', [(a[0], a[1], z0 - .5), (b[0], b[1], z0 - .5), (b[0], b[1], z0 + .5), (a[0], a[1], z0 + .5)], .4 if i % 2 else -.2)]
        for q in (-.52, .52):
            for i in range(n): a, b = f(i / n), f((i + 1) / n); k.rod('red', (a[0], a[1] + .42, z0 + q), (b[0], b[1] + .42, z0 + q), .045); k.rod('red', (a[0], a[1] + .02, z0 + q), (b[0], b[1] + .02, z0 + q), .07, tone=.6)
            for i in range(0, n + 1, 3): a = f(i / n); k.rod('red', (a[0], a[1] - .1, z0 + q), (a[0], a[1] + .56, z0 + q), .055); k.ball('trimx', a[0], a[1] + .6, z0 + q, .08, sub=1)
    stonelamp(k, -7.95, -1.35, .85, 22); stonelamp(k, 8.0, -1.65, .85, 22); stonelamp(k, -7.95, 3.4, .85, 22); stonelamp(k, 8.0, 3.7, .85, 22)
    for x, z, r in ((-8.2, -4.7, 1.25), (8.3, -4.9, 1.3), (-8.25, 1.35, .95), (8.3, .9, 1.0)): k.tree(x, z, r, 'petal', 'petal2')
    # 나룻배
    for x, z, rot in ((10.1, -1.55, .1),):
        for i in range(7): a = (i - 3) / 3; w = .38 * (1 - .75 * abs(a) ** 2.2); k.box('wood', x + a * .1, -1.7 + .16 * abs(a) ** 2, z + a * .95, w * 2, .22, .34, 0, .02, .3 * (i % 2)); 
        k.box('wood', x, -1.42, z, .7, .05, .16); paperlamp(k, x + .1, -.7, z + 1.0, .15, 'lamp', 8); k.rod('wood', (x + .1, -1.5, z + 1.05), (x + .1, -.45, z + 1.0), .03)
    for x, z, r in ((-7.75, .2, .26), (-8.6, .1, .34), (7.8, 2.5, .3), (8.55, 2.75, .24), (-8.5, 2.55, .3)): k.rock(x, z, r)
    for x, z in ((-8.4, .55), (8.45, 2.2), (-8.6, -3.4)): k.bush(x, z, .3, 'leafA', fl='petal2')
def t_sakura(k, x, y, z):  # 분재
    k.box('trimx', x, y, z + .05, .86, .05, .62, 0, .02); k.box('jade', x, y + .05, z + .05, .7, .16, .46, 0, .04); k.box('moss', x, y + .19, z + .05, .6, .04, .36, 0, .02); P = [(x - .12, y + .2, z + .05), (x - .02, y + .42, z), (x + .16, y + .56, z + .02), (x + .1, y + .74, z)]; [k.rod('bark', a, b, .05 - i * .01, 6) for i, (a, b) in enumerate(zip(P, P[1:]))]
    for a, b, c, r in ((.1, .82, 0, .2), (.32, .62, .04, .17), (-.1, .56, -.02, .16), (.02, .7, .14, .14)): k.ball('petal', x + a, y + b, z + c, r, (1.15, .7, 1), 1, .1)

# ---------- 개선 대로: 가로등, 찻집 양산, 꽃수레, 분수 ----------
def streetlamp(k, x, z, s=1):
    k.cone('iron', x, G, z, .24 * s, .12 * s, .3 * s, 8); k.rod('iron', (x, G + .3 * s, z), (x, G + 2.1 * s, z), .055 * s, 8); k.box('iron', x, G + 1.78 * s, z, .7 * s, .05 * s, .05 * s)
    for d in (-.35, 0, .35): y = G + (1.86 if d else 2.12) * s; k.cone('lamp', x + d * s, y, z, .09 * s, .14 * s, .26 * s, 6); k.cone('iron', x + d * s, y + .26 * s, z, .17 * s, .03 * s, .13 * s, 6); k.lampglow(x + d * s, y + .1, z + .3, 8)
def parasol(k, x, z, r=1.0, a='red', b='paper', h=1.75):
    k.rod('wood', (x, G, z), (x, G + h, z), .045); n = 8
    for i in range(n): t0, t1 = [(i + j) / n * 2 * math.pi for j in (0, 1)]; p, q = [(x + math.cos(t) * r, G + h - .42, z + math.sin(t) * r) for t in (t0, t1)]; m = a if i % 2 else b; k.quad(m, [(x, G + h, z), q, p]); k.quad(m, [p, q, (q[0], q[1] - .14, q[2]), (p[0], p[1] - .14, p[2])], .8)
    k.ball('trimx', x, G + h + .04, z, .07, sub=1)
def cafe(k, x, z):
    k.cone('iron', x, G, z, .22, .06, .06, 10); k.cone('marblex', x, G + .72, z, .42, .42, .05, 14); 
    for a in (.4, 2.5, 4.5): cx, cz = x + math.cos(a) * .72, z + math.sin(a) * .72; k.cone('wood', cx, G + .42, cz, .21, .21, .05, 10); [k.rod('iron', (cx + dx, G, cz + dz), (cx + dx * .8, G + .42, cz + dz * .8), .02, 4) for dx in (-.15, .15) for dz in (-.15, .15)]; bx, bz = cx + math.cos(a) * .18, cz + math.sin(a) * .18; k.box('wood', bx, G + .62, bz, .06, .3, .36, -a, .02); 
    k.cone('paper', x + .1, G + .77, z + .08, .05, .08, .08, 8); k.cone('paper', x - .15, G + .77, z - .1, .05, .08, .08, 8)
def planter(k, x, z, w=1.0, d=.42, fl=('red', 'gold')): k.box('marblex', x, G, z, w, .36, d, 0, .04); k.box('trimx', x, G + .3, z, w + .06, .05, d + .06, 0, .01); [k.bush(x + (i - (n - 1) / 2) * d * .85, z, d * .52, 'leafA', G + .3, fl) for n in (max(1, round(w / d * 1.05)),) for i in range(n)]
def pot(k, x, z, r=.3, fl=('red', 'gold')): k.lathe('marblex', x, G, z, [(.6, 0), (.7, .1), (.5, .3), (1, 1.1), (1.1, 1.2), (.9, 1.2), (0, 1.1)], 10, 0, r); k.bush(x, z, r * 1.25, 'leafA', G + r * 1.0, fl)
def p_paris(k):
    k.slabs(-9.0, -5.6, -7.35, 4.6, .55, 'pave'); k.slabs(7.4, -5.6, 9.05, 4.6, .55, 'pave')
    for x, z in ((-7.85, -4.6), (-7.85, .1), (7.85, -4.7), (7.85, .7)): streetlamp(k, x, z)
    parasol(k, -8.75, -2.35, 1.0); cafe(k, -8.75, -2.35); parasol(k, 8.7, 2.6, 1.0, 'blue'); cafe(k, 8.7, 2.6)
    # 오른쪽 분수
    x, z = 8.85, -2.3; k.cone('marblex', x, G, z, 1.06, 1.0, .36, 12, bevel=.03); k.cone('water', x, G + .3, z, .88, .88, .08, 12); k.lathe('marblex', x, G + .3, z, [(.2, 0), (.14, .3), (.12, .5), (.55, .72), (.6, .8), (.5, .8), (0, .74)], 12); k.cone('water', x, G + 1.05, z, .5, .5, .03, 12); k.lathe('trimx', x, G + 1.05, z, [(.12, 0), (.06, .2), (.12, .36), (0, .5)], 8)
    for i in range(8): a = i / 8 * 6.283; k.rod('water', (x + math.cos(a) * .5, G + 1.08, z + math.sin(a) * .5), (x + math.cos(a) * .74, G + .38, z + math.sin(a) * .74), .03, 5)
    # 왼쪽 꽃수레
    x, z = -8.7, 1.75; k.box('green', x, G + .42, z, 1.15, .3, .8, 0, .03); [k.loop('wood', x + .2 * q * 0 + q * .62, G + .36, z + .1, .34, .035, 12, True) for q in ()]
    for q in (-.44, .44):
        for i in range(12): a0, a1 = i / 12 * 6.283, (i + 1) / 12 * 6.283; f = lambda a: (x + math.cos(a) * .36, G + .37 + math.sin(a) * .36, z + q); k.rod('trimx', f(a0), f(a1), .035, 5); (i % 2 == 0) and k.rod('wood', (x, G + .37, z + q), f(a0), .018, 4)
    k.bush(x - .35, z - .15, .34, 'leafA', G + .62, ('red', 'pink')); k.bush(x + .05, z + .12, .34, 'leafB', G + .62, ('gold', 'paper')); k.bush(x + .38, z - .1, .32, 'leafA', G + .62, ('pink', 'gold')); k.rod('wood', (x + .5, G + .55, z - .3), (x + 1.05, G + .75, z - .3), .035); k.rod('wood', (x + .5, G + .55, z + .3), (x + 1.05, G + .75, z + .3), .035)
    planter(k, -7.8, -3.2, .42, .42); planter(k, 7.8, -.6, .42, .42, ('pink', 'paper')); planter(k, -8.6, 3.4, 1.3); pot(k, 7.75, -3.6); pot(k, -7.75, -1.1); pot(k, 7.8, 1.55, .26, ('pink', 'gold')); k.tree(-9.7, -4.8, 1.15); k.tree(9.9, -4.9, 1.15, 'leafB', 'leafA'); k.tree(9.9, .3, .95); k.tree(-9.9, .1, .95, 'leafB', 'leafA')
def t_paris(k, x, y, z):  # 책과 찻잔
    k.box('blue', x - .1, y, z + .04, .7, .11, .52, .18, .015); k.box('paper', x - .09, y + .015, z + .05, .68, .08, .5, .18, 0); k.box('red', x - .06, y + .11, z + .02, .62, .1, .46, -.12, .015); k.cone('paper', x - .06, y + .21, z, .2, .22, .02, 12); k.lathe('paper', x - .06, y + .23, z, [(.4, 0), (.9, .5), (1, 1), (.88, 1), (.6, .4), (0, .4)], 10, 0, .14); k.cone('bark', x - .06, y + .33, z, .115, .115, .01, 10); k.lathe('trimx', x + .36, y, z + .2, [(.9, 0), (.4, .2), (.25, .8), (.55, 1.1), (.55, 1.3), (0, 1.3)], 8, 0, .14); k.cone('paper', x + .36, y + .18, z + .2, .055, .05, .24, 8); k.cone('fire', x + .36, y + .43, z + .2, .035, 0, .12, 6); k.lampglow(x + .36, y + .55, z + .3, 6)

# ---------- 함대 정박지: 나무 부두, 상자와 통, 닻, 밧줄, 등대등 ----------
def p_fleet(k):
    for s in (-1, 1):
        z = -5.4; i = 0
        while z < 4.7: k.box('wood', s * 8.55, G - .02, z, 2.35 + .12 * math.sin(i * 2.3), .1, .4, 0, .015, k.r.uniform(-.6, 1.1)); z += .44; i += 1
        for z in (-5.0, -2.6, -.2, 2.2, 4.4): k.rod('wood', (s * 9.62, -2.2, z), (s * 9.62, G + .75, z), .13, 8, tone=.7); k.cone('iron', s * 9.62, G + .62, z, .15, .15, .1, 8)
        for a, b in ((-5.0, -2.6), (-2.6, -.2), (-.2, 2.2), (2.2, 4.4)):
            for i in range(6): f = lambda t: (s * 9.62, G + .55 - math.sin(t * math.pi) * .35, a + (b - a) * t); k.rod('rope', f(i / 6), f((i + 1) / 6), .035, 5)
    k.crate(-8.3, G + .08, -4.3, .8, .1); k.crate(-9.05, G + .08, -3.7, .62, -.2); k.crate(-8.35, G + .77, -4.3, .55, .5); k.barrel(-8.05, -3.2, .34, .85, G + .08); k.barrel(-8.75, -2.75, .34, .85, G + .08); k.barrel(-8.1, -2.4, .3, .75, G + .08)
    # 닻
    ax, az = -8.5, -.6; y = G + .2; k.rod('iron', (ax, y, az - .85), (ax, y, az + .75), .075, 8); k.loop('iron', ax, y, az - 1.02, .17, .045, 10); k.rod('wood', (ax - .5, y + .05, az - .62), (ax + .5, y + .05, az - .62), .06)
    P = [(ax + math.sin(t) * .78, y, az + .05 + math.cos(t) * .72) for t in [i / 8 * 2.6 - 1.3 for i in range(9)]]; [k.rod('iron', a, b, .08, 6) for a, b in zip(P, P[1:])]; [k.cone('iron', p[0], y - .1, p[2], .2, .02, .26, 4, .4) for p in (P[0], P[-1])]
    for i, r in enumerate((.42, .34, .26, .36, .28)): k.loop('rope', -8.35, G + .13 + (.09 if i > 2 else 0), 1.6, r, .05, 14)
    k.crate(-8.8, G + .08, 3.1, .75, .25); k.barrel(-7.95, 2.75, .32, .8, G + .08); k.barrel(-8.1, 3.75, .32, .8, G + .08)
    # 오른쪽: 배의 키, 신호등, 생선 광주리, 돛천
    k.rod('wood', (8.35, G, -4.5), (8.35, G + 2.0, -4.5), .08); k.box('iron', 8.35, G + 1.98, -4.5, .4, .06, .4); k.cone('lamp', 8.35, G + 2.04, -4.5, .14, .14, .3, 6); k.cone('red', 8.35, G + 2.34, -4.5, .26, .04, .2, 6); k.lampglow(8.35, G + 2.2, -4.1, 24)
    wx, wz = 8.5, -2.7; y = G + .3; k.loop('wood', wx, y, wz, .72, .075, 16); k.loop('trimx', wx, y + .04, wz, .6, .025, 16); k.cone('trimx', wx, y - .1, wz, .2, .16, .22, 10); [k.rod('wood', (wx, y, wz), (wx + math.cos(a) * 1.0, y, wz + math.sin(a) * 1.0), .045, 6, .035) for a in [i / 8 * 6.283 for i in range(8)]]; k.crate(wx, G - .3, wz, .5)
    k.crate(8.15, G + .08, -.9, .7, -.15); k.crate(9.0, G + .08, -.75, .6, .3); k.lathe('rope', 8.15, G + .68, -.9, [(.8, 0), (1, .5), (1.05, .8), (.9, .8), (0, .6)], 10, 0, .3); [k.ball('fish', 8.15 + math.cos(a) * .14, G + .9, -.9 + math.sin(a) * .14, .13, (1.5, .5, .6), 1) for a in (0, 1.6, 3.1, 4.6)]
    k.barrel(8.0, .55, .34, .85, G + .08); k.barrel(8.75, .75, .34, .85, G + .08); k.barrel(8.35, 1.25, .3, .75, G + .08)
    for i in range(4): k.rod('sail', (7.75 + i * .02, G + .22 + (i % 2) * .16, 2.2 + i * .2), (9.3, G + .22 + (i % 2) * .16, 2.3 + i * .2), .16, 8, tone=.3 * i)
    for x in (8.1, 8.95): k.loop('rope', x, G + .28, 2.5, .3, .025, 10)
    k.lathe('trimx', 8.4, G + .08, 3.8, [(.9, 0), (1, .1), (.7, .5), (.3, .7), (.3, .9), (0, 1)], 12, 0, .4); k.crate(9.1, G + .08, 3.75, .55, .1)
    for x, z in ((-10.4, .6), (10.5, -1.6), (-10.5, -3.6), (10.4, 3)): k.cone('red', x, -1.75, z, .3, .22, .4, 10); k.cone('paper', x, -1.35, z, .22, .16, .16, 10); k.cone('red', x, -1.19, z, .16, .03, .3, 10)
def t_fleet(k, x, y, z):  # 나침반과 망원경
    k.lathe('trimx', x - .12, y, z, [(.95, 0), (1, .25), (.86, .28), (.84, .2), (0, .2)], 16, 0, .34); k.cone('paper', x - .12, y + .06, z, .28, .28, .015, 16); k.quad('red', [(x - .12, y + .09, z - .24), (x - .06, y + .09, z), (x - .18, y + .09, z)]); k.quad('blue', [(x - .12, y + .09, z + .24), (x - .18, y + .09, z), (x - .06, y + .09, z)]); k.ball('trimx', x - .12, y + .1, z, .03, sub=1); a, b = Vector((x + .02, y + .09, z + .5)), Vector((x + .5, y + .09, z - .3))
    for t0, t1, r, m in ((0, .42, .06, 'trimx'), (.4, .72, .075, 'bark'), (.7, 1, .09, 'trimx')): p, q = a.lerp(b, t0), a.lerp(b, t1); k.rod(m, p, q, r, 10)

# ---------- 푸른 타일 궁전: 수반, 양탄자와 방석, 화병, 천구의, 야자 ----------
def palm(k, x, z, s=1):
    k.lathe('tilex', x, G, z, [(.7, 0), (1, .5), (.9, 1), (1.05, 1.1), (.85, 1.1), (0, 1)], 8, 0, .42 * s); P = [(x + .05 * i * i * .3, G + .4 * s + i * .33 * s, z) for i in range(5)]; [k.rod('bark', a, b, (.1 - .008 * i) * s, 7, tone=.5 * (i % 2)) for i, (a, b) in enumerate(zip(P, P[1:]))]; t = P[-1]
    for i in range(9):
        a = i / 9 * 6.283; c, d = math.cos(a), math.sin(a); L = [(0, 0), (.4, .16), (.8, .05), (1.1, -.28)]; w = [.05, .15, .12, 0]
        for j in range(3): (r0, h0), (r1, h1) = L[j], L[j + 1]; k.quad('leafA' if i % 2 else 'leafB', [(t[0] + c * r0 * s - d * w[j] * s, t[1] + h0 * s, t[2] + d * r0 * s + c * w[j] * s), (t[0] + c * r1 * s - d * w[j + 1] * s, t[1] + h1 * s, t[2] + d * r1 * s + c * w[j + 1] * s), (t[0] + c * r1 * s + d * w[j + 1] * s, t[1] + h1 * s, t[2] + d * r1 * s - c * w[j + 1] * s), (t[0] + c * r0 * s + d * w[j] * s, t[1] + h0 * s, t[2] + d * r0 * s - c * w[j] * s)][: 4 if j < 2 else 4], .3 * j)
def vase(k, x, z, r=.4, m='tilex', y=G): k.lathe(m, x, y, z, [(.5, 0), (.6, .1), (1, .8), (.9, 1.3), (.4, 1.7), (.38, 2.0), (.6, 2.2), (.45, 2.2), (.3, 2)], 12, 0, r); k.cone('trimx', x, y + .95 * r, z, r * 1.01, r * 1.0, r * .1, 12)
def rug(k, x, z, w, d, a='red', b='trimx', c='blue'):
    for t, m, y in ((1, a, .03), (.86, b, .036), (.8, c, .042), (.62, b, .048), (.57, a, .054)): k.box(m, x, G, z, w * t, y, d * (1 - (1 - t) * w / d), 0, 0)
    k.cone(b, x, G, z, .3, .3, .06, 4, 0); k.cone(c, x, G, z, .22, .22, .066, 4, 0)
    for i in range(12): [k.box('paper', x - w / 2 + (i + .5) * w / 12, G, z + q * (d / 2 + .06), .03, .02, .12, 0, 0) for q in (-1, 1)]
def p_azure(k):
    for s in (-1, 1): k.slabs(min(s * 7.4, s * 10.7), -5.6, max(s * 7.4, s * 10.7), 4.6, .66, 'pave')
    # 왼쪽: 여덟모 수반
    x, z = -8.8, -2.5; k.cone('marblex', x, G, z, 1.22, 1.16, .34, 8, bevel=.03); k.cone('tilex', x, G + .28, z, 1.04, 1.04, .08, 8); k.cone('water', x, G + .3, z, .96, .96, .08, 8); k.lathe('marblex', x, G + .3, z, [(.16, 0), (.12, .35), (.42, .5), (.46, .58), (.36, .58), (0, .5)], 8); k.cone('water', x, G + .85, z, .34, .34, .03, 8); [k.rod('water', (x, G + 1.2, z), (x + math.cos(a) * .34, G + .88, z + math.sin(a) * .34), .025, 5) for a in [i / 6 * 6.283 for i in range(6)]]
    for a in (.5, 1.9, 3.6, 5.0): px, pz = x + math.cos(a) * .7, z + math.sin(a) * .7; k.cone('leafA', px, G + .385, pz, .16, .16, .015, 9); k.ball('pink', px, G + .44, pz, .07, (1, .8, 1), 1)
    palm(k, -9.8, -4.8, 1.25); palm(k, -8.1, .1, .95); vase(k, -7.85, -4.5, .38); vase(k, -8.5, -4.7, .3, 'jade'); vase(k, -8.9, .55, .34, 'red'); rug(k, -8.75, 2.7, 1.9, 2.6); k.box('blue', -9.1, G + .05, 2.0, .62, .2, .62, .2, .08); k.box('gold', -8.25, G + .05, 2.3, .55, .18, .55, -.3, .08); k.cone('trimx', -8.65, G + .06, 3.0, .42, .42, .05, 14); k.lathe('trimx', -8.65, G + .1, 3.0, [(.4, 0), (1, .5), (1.05, .7), (.9, .7), (0, .5)], 12, 0, .24); [k.ball(('red', 'gold', 'leafB')[i % 3], -8.65 + math.cos(i * 1.3) * .12, G + .3, 3.0 + math.sin(i * 1.3) * .12, .09, sub=1) for i in range(5)]
    # 오른쪽: 천구의, 등, 양탄자 더미
    x, z = 8.75, -2.6; k.cone('marblex', x, G, z, .72, .6, .3, 8, bevel=.03); k.lathe('trimx', x, G + .3, z, [(.4, 0), (.16, .16), (.12, .5), (.2, .6), (0, .6)], 10); c = (x, G + 1.52, z); n = 20
    for tilt, yaw, r in ((0, 0, .66), (1.57, .4, .66), (1.57, 1.97, .62), (.45, .9, .6)):
        M = Matrix.Rotation(yaw, 3, 'Y') @ Matrix.Rotation(tilt, 3, 'X'); f = lambda a: tuple(Vector(c) + M @ Vector((math.cos(a) * r, 0, math.sin(a) * r))); [k.rod('trimx', f(i / n * 6.283), f((i + 1) / n * 6.283), .035, 5) for i in range(n)]
    k.ball('blue', *c, .22); 
    for z in (-4.5, .2, 3.9): k.rod('trimx', (7.9, G, z), (7.9, G + 1.7, z), .045); k.lathe('trimx', 7.9, G, z, [(1, 0), (.9, .15), (.2, .4)], 10, 0, .26); k.lathe('lamp', 7.9, G + 1.7, z, [(.3, 0), (.9, .5), (.9, 1), (.3, 1.5)], 8, 0, .18); k.lathe('trimx', 7.9, G + 1.95, z, [(.8, 0), (.5, .4), (.1, .8), (0, 1.1)], 8, 0, .18); k.lampglow(7.9, G + 1.85, z + .4, 14)
    for i, m in enumerate(('red', 'blue', 'gold', 'jade')): k.rod(m, (8.35 + (i % 2) * .1, G + .18 + (i // 3) * .3, .95 + (i % 3) * .34), (9.75, G + .18 + (i // 3) * .3, .95 + (i % 3) * .34), .17, 10); [k.rod('trimx', (8.45 + q, G + .18 + (i // 3) * .3, .95 + (i % 3) * .34), (8.52 + q, G + .18 + (i // 3) * .3, .95 + (i % 3) * .34), .176, 10) for q in (.05, 1.05)]
    palm(k, 9.9, -4.9, 1.25); palm(k, 9.6, -.5, .95); vase(k, 8.6, -.75, .36, 'tilex'); vase(k, 8.6, 3.0, .42, 'jade'); vase(k, 9.25, 3.5, .32, 'red')
def t_azure(k, x, y, z):  # 기름 등잔
    k.box('red', x, y, z + .05, .92, .1, .66, .1, .05); k.lathe('trimx', x - .04, y + .1, z + .04, [(.7, 0), (.35, .15), (1, .5), (1.05, .8), (.6, 1.05), (.25, 1.15), (.12, 1.4), (0, 1.5)], 12, 0, .23); k.rod('trimx', (x + .12, y + .25, z + .04), (x + .44, y + .36, z + .04), .08, 8, .03); P = [(x - .24 - math.sin(a) * .16, y + .27 + math.cos(a) * .1, z + .04) for a in [i / 6 * 3.14 for i in range(7)]]; [k.rod('trimx', a, b, .022, 5) for a, b in zip(P, P[1:])]; k.cone('fire', x + .45, y + .37, z + .04, .035, 0, .13, 6); k.lampglow(x + .45, y + .5, z + .15, 6)

# ---------- 만 기둥 대전: 화로, 황금 그릇과 보물함, 깃발, 무너진 기둥 ----------
def brazier(k, x, z, s=1, e=70):
    k.cone('rock', x, G, z, .5 * s, .4 * s, .18 * s, 8, bevel=.02); [k.rod('trimx', (x + math.cos(a) * .38 * s, G + .15 * s, z + math.sin(a) * .38 * s), (x + math.cos(a) * .3 * s, G + .85 * s, z + math.sin(a) * .3 * s), .04 * s, 5) for a in (.5, 2.6, 4.7)]; k.lathe('trimx', x, G + .72 * s, z, [(.3, 0), (.95, .35), (1.15, .75), (1, .75), (.6, .5), (0, .45)], 12, 0, .48 * s); k.cone('ember', x, G + .95 * s, z, .44 * s, .36 * s, .09 * s, 9)
    for i in range(7): a = i / 6 * 6.283; q = 0 if i == 6 else .2 * s; h = (.75 if i == 6 else .42 + .14 * (i % 3)) * s; k.lathe('fire', x + math.cos(a) * q, G + 1.0 * s, z + math.sin(a) * q, [(.5, 0), (1, .22 * h / .13 / s * .13), (.55, .6 * h / .13 / s * .13 * 1.6), (0, h / .13 / s * .13 * 2.2)], 6, 0, .15 * s, a)
    k.lampglow(x, G + 1.75 * s, z + .1, e * s, '#ff8f3e')
def chest(k, x, z, rot=0):
    c, d = math.cos(rot), math.sin(rot); f = lambda u, v: (x + u * c + v * d, z - u * d + v * c); k.box('wood', x, G, z, .95, .46, .6, rot, .02); [k.box('trimx', *(lambda p: (p[0], G, p[1]))(f(u, 0)), .1, .48, .63, rot, .01) for u in (-.4, 0, .4)]; p = f(0, -.42); k.box('wood', p[0], G + .42, p[1], .95, .6, .14, rot, .03, .4); [k.box('trimx', *(lambda q: (q[0], G + .42, q[1]))(f(u, -.4)), .1, .62, .14, rot, .01) for u in (-.4, 0, .4)]
    for i in range(34): u, v = k.r.uniform(-.4, .4), k.r.uniform(-.22, .24); p = f(u, v); k.cone('gold', p[0], G + .44 + .14 * (1 - (u / .5) ** 2) + k.r.uniform(-.02, .03), p[1], .07, .07, .022, 8)
    [k.ball(m, *(lambda q: (q[0], G + .62, q[1]))(f(u, v)), .075, sub=1) for m, u, v in (('red', -.2, 0), ('blue', .15, .1), ('jade', .02, -.12))]
def p_apadana(k):
    for x, z in ((-8.1, -3.9), (8.1, -3.9), (-8.15, .55), (8.15, .85)): brazier(k, x, z, 1.0)
    chest(k, -8.4, -1.75, .5); vase(k, -9.2, -2.4, .4, 'gold'); vase(k, -8.0, -2.55, .26, 'red'); [k.cone('gold', -8.4 + k.r.uniform(-.6, .7), G + .01, -1.15 + k.r.uniform(-.1, .5), .07, .07, .02, 8) for _ in range(16)]
    # 쓰러진 기둥 토막
    for i, (x, z) in enumerate(((8.7, -2.2), (8.55, -1.35))): k.cone('rock', x, G, z, .52, .5, .5, 12, bevel=.03, tone=.4 * i); k.cone('rock', x, G + .5, z, .4, .4, .06, 12)
    k.rod('rock', (7.95, G + .42, 2.6), (9.4, G + .42, 3.4), .42, 12); k.rod('rock', (9.45, G + .42, 3.43), (9.75, G + .42, 3.6), .5, 12)
    # 깃대와 천
    for s, z in ((-1, -5.0), (1, -5.0), (-1, 2.6)): x = s * 9.1; k.rod('trimx', (x, G, z), (x, G + 2.7, z), .06); k.rod('trimx', (x - .5, G + 2.55, z), (x + .5, G + 2.55, z), .04); k.sheet('red' if s < 0 else 'blue', (x - .45, G + 2.55, z + .03), (x + .45, G + 2.55, z + .03), 1.7, .05, 8, 0, 'gold' if z < 0 else None); k.ball('trimx', x, G + 2.78, z, .1, sub=1)
    k.lathe('trimx', -8.3, G, 2.9, [(.5, 0), (.25, .2), (.25, .5), (1, 1), (1.1, 1.3), (.95, 1.3), (0, .95)], 12, 0, .42); [k.ball(('red', 'jade', 'gold')[i % 3], -8.3 + math.cos(i * 1.1) * .2, G + .52, 2.9 + math.sin(i * 1.1) * .2, .12, sub=1) for i in range(6)]; vase(k, -7.9, 3.9, .32, 'blue'); vase(k, -8.7, 3.9, .38, 'gold'); vase(k, 7.95, -.4, .34, 'blue'); vase(k, 8.9, -.35, .4, 'red'); [k.rock(x, z, r) for x, z, r in ((8.0, 4.1, .24), (9.6, 1.9, .3), (-9.6, 1.2, .32), (9.7, -3.2, .3))]
def t_apadana(k, x, y, z):  # 황금 잔과 보석
    k.lathe('trimx', x - .08, y, z, [(.8, 0), (.6, .1), (.2, .25), (.2, .8), (.85, 1.2), (1.05, 2), (.92, 2), (.7, 1.35), (0, 1.3)], 12, 0, .24); k.cone('red', x - .08, y + .43, z, .2, .2, .01, 12)
    for i in range(12): k.cone('gold', x + k.r.uniform(-.4, .42), y, z + k.r.uniform(.12, .42), .075, .075, .025 + .03 * (i % 3), 8)
    k.ball('blue', x + .3, y + .08, z + .05, .1, sub=1); k.ball('jade', x - .36, y + .07, z + .28, .08, sub=1)

E = dict  # 짧게 쓰려고
GOLD = E(c='#e2b04c', k='metal', r=.24)
PAL = {
  'hanok': E(rock='#8b8378', jar=E(c='#5a3423', k='glaze', r=.2), wood=E(c='#7a4e33', k='wood'), bark=E(c='#4b362b', k='wood'), leafA=E(c='#d2682c', k='leaf'), leafB=E(c='#e0a03a', k='leaf'), lamp=E(c='#ffb04e', k='glow', e=1.5), lampR=E(c='#ff7a4a', k='glow', e=1.2), red=E(c='#a92f26', k='lacquer'), paper=E(c='#eadfc6', k='cloth'), trimx=GOLD, rope=E(c='#8d7350', k='cloth'), jade=E(c='#6fa58d', k='glaze')),
  'sakura': E(rock='#8d859a', wood=E(c='#6e4a52', k='wood'), bark=E(c='#4c3440', k='wood'), petal=E(c='#f2a4bd', k='leaf'), petal2=E(c='#f8c7d4', k='leaf'), leafA=E(c='#6f8f6a', k='leaf'), leafB=E(c='#86a072', k='leaf'), moss=E(c='#5f7d4c', k='leaf'), lamp=E(c='#ffb060', k='glow', e=1.8), red=E(c='#c0392f', k='lacquer'), paper=E(c='#f0e6dc', k='cloth'), trimx=GOLD, jade=E(c='#5f7fa8', k='glaze')),
  'paris': E(pave=E(c='#a3967f', k='slab'), marblex=E(c='#d3c8b2', k='marble'), iron=E(c='#2c3440', k='metal', r=.4), wood=E(c='#80573a', k='wood'), bark=E(c='#4d3a2c', k='wood'), leafA=E(c='#6d8c46', k='leaf'), leafB=E(c='#c79a3c', k='leaf'), lamp=E(c='#ffc26a', k='glow', e=1.5), fire=E(c='#ffb04a', k='glow', e=3.6), red=E(c='#c23b34', k='cloth'), blue=E(c='#2f5fa6', k='cloth'), green=E(c='#2f6e5a', k='lacquer'), pink=E(c='#e88aa2', k='leaf'), gold=E(c='#f0bd45', k='leaf'), paper=E(c='#f1e8d6', k='cloth'), trimx=GOLD, water=E(c='#5fb2d0', k='water')),
  'fleet': E(rock='#7c7a72', wood=E(c='#93673f', k='wood'), bark=E(c='#5a3a28', k='wood'), iron=E(c='#39434c', k='metal', r=.42), rope=E(c='#cfae7a', k='cloth'), lamp=E(c='#ffbf5c', k='glow', e=2.1), red=E(c='#c8402f', k='lacquer'), blue=E(c='#2c62a0', k='lacquer'), paper=E(c='#f0e9da', k='cloth'), sail=E(c='#e3d8bf', k='cloth'), fish=E(c='#a8c3cf', k='metal', r=.3), trimx=GOLD),
  'azure': E(pave=E(c='#cdb78f', k='slab'), marblex=E(c='#e2d6bd', k='marble'), tilex=E(c='#1f8198', k='glaze'), water=E(c='#3fb4c8', k='water'), bark=E(c='#7a5a3c', k='wood'), leafA=E(c='#4f8a4c', k='leaf'), leafB=E(c='#7aa650', k='leaf'), lamp=E(c='#ffb95a', k='glow', e=1.5), fire=E(c='#ffb04a', k='glow', e=3.6), red=E(c='#b23a32', k='cloth'), blue=E(c='#24508f', k='cloth'), gold=E(c='#dca43a', k='cloth'), jade=E(c='#5aa89a', k='glaze'), pink=E(c='#f0a0b4', k='leaf'), paper=E(c='#f0e6cf', k='cloth'), trimx=GOLD),
  'apadana': E(rock='#7a7090', wood=E(c='#6a4636', k='wood'), bark=E(c='#4a3630', k='wood'), ember=E(c='#ff5a1e', k='glow', e=2.4), fire=E(c='#ff8a24', k='glow', e=4.8), red=E(c='#a8342f', k='cloth'), blue=E(c='#2d4f9a', k='glaze'), gold=GOLD, jade=E(c='#4fa58c', k='glaze'), paper=E(c='#e6dcc8', k='cloth'), trimx=E(c='#dca24a', k='metal', r=.26)),
}
def dress(w, id):
    """전장 id의 소품을 놓고, 소품에 달린 등불 목록을 돌려준다. 왼쪽 날개 아래에는 테이블 위의 작은 물건이 하나씩 놓인다"""
    LAMPS.clear(); k = Kit(w); globals()['p_' + id](k); globals()['t_' + id](k, -5.72, -.03, 3.45); return LAMPS[:]
