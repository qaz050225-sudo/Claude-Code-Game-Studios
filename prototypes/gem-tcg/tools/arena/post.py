# PROTOTYPE - NOT FOR PRODUCTION
# python3 post.py <이름> [출력 png] : 빛 번짐, 톤, 붓 느낌, 색 보정
import sys, json, numpy as np
from PIL import Image
from grade import G
n = sys.argv[1]; m = json.load(open(f'out/{n}.json')); w, h = m['w'], m['h']; k = w / 2560
a = np.fromfile(f'out/{n}.f32', np.float32).reshape(h, w, 4); dep = a[..., 3].copy(); a = a[..., :3]; g = {**G['_'], **G.get(n.split('_')[0], {}), **G.get(n, {})}
def box(x, r):
    r = max(1, int(round(r)))
    for ax in (0, 1):
        p = np.pad(x, [(r + 1, r) if i == ax else (0, 0) for i in range(x.ndim)], mode='edge').astype(np.float64).cumsum(ax); s = x.shape[ax]
        x = (np.take(p, np.arange(2 * r + 1, 2 * r + 1 + s), ax) - np.take(p, np.arange(0, s), ax)) / (2 * r + 1)
    return x.astype(np.float32)
gau = lambda x, r: box(box(box(x, r * .6), r * .6), r * .6)
a = np.nan_to_num(a)
# 하늘: 풍경 그림의 빈 자리에 해·구름·먼 산을 그린다
cam = m.get('cam')
if cam and 'sky' in g:
    K = g['sky']; P0 = np.array(cam['pos'], float); f = np.array(cam['at'], float) - P0; f /= np.linalg.norm(f); rt = np.cross(f, [0, 1, 0]); rt /= np.linalg.norm(rt); up = np.cross(rt, f); th = np.tan(np.radians(cam['fov'] / 2)); xs = (np.arange(w) + .5) / w * 2 - 1; ys = 1 - (np.arange(h) + .5) / h * 2
    d = f[None, None] + rt[None, None] * (xs[None, :, None] * th * w / h) + up[None, None] * (ys[:, None, None] * th); d /= np.linalg.norm(d, axis=-1, keepdims=True); d = d.astype(np.float32)
    R = np.random.default_rng(K.get('seed', 3)); N = 1024
    def fbm(fr, oc=7, amp=.52):
        o = np.zeros((N, N), np.float32); s = 1.
        for i in range(oc):
            q = fr * 2 ** i
            if q > 512: break
            b = R.random((q, q)).astype(np.float32); b = np.pad(b, 3, mode='wrap'); z = np.asarray(Image.fromarray(b).resize((N * (q + 6) // q,) * 2, Image.BICUBIC)); o0 = 3 * N // q; o += np.roll(z[o0:o0 + N, o0:o0 + N], tuple(R.integers(0, N, 2)), (0, 1)) * s; s *= amp
        o -= o.min(); return o / o.max()
    F1, F2 = fbm(4), fbm(5)
    def smp(F, U, W_):
        U = (U % 1) * N; W_ = (W_ % 1) * N; i = np.minimum(U.astype(int), N - 1); j = np.minimum(W_.astype(int), N - 1); fu = U - i; fv = W_ - j; i1 = (i + 1) % N; j1 = (j + 1) % N; return F[j, i] * (1 - fu) * (1 - fv) + F[j, i1] * fu * (1 - fv) + F[j1, i] * (1 - fu) * fv + F[j1, i1] * fu * fv
    y = np.clip(d[..., 1], .0, 1); az = np.arctan2(d[..., 0], -d[..., 2]); t = np.clip(y / K['span'], 0, 1)[..., None]; C = [np.array(c, np.float32) for c in (K['hor'], K['mid'], K['zen'])]; sky = np.where(t < .35, C[0] + (C[1] - C[0]) * (t / .35) ** .8, C[1] + (C[2] - C[1]) * ((t - .35) / .65) ** .9)
    s = np.array(K['sun'], np.float32); s /= np.linalg.norm(s); cs = np.clip((d * s).sum(-1), 0, 1)[..., None]; sc = np.array(K['sunc'], np.float32); sky = sky + sc * (cs ** 12 * .22 + cs ** 90 * .45 + (cs ** 2600) * K.get('disc', 0))
    if K.get('stars'):
        S = np.zeros((h, w), np.float32); n_ = int(K['stars'] * w * h / 1e6); yy_ = R.integers(0, h, n_); xx_ = R.integers(0, w, n_); S[yy_, xx_] = R.random(n_) ** 5 * 5 + .12; S = S + gau(S, 1.4 * k) * 3; band = np.exp(-((az * .8 + y * 1.3 - .75) / .2) ** 2) * (smp(F1, az * .5, y * .9) ** 1.4) * .55; sky = sky + (S * np.clip(y * 6, 0, 1))[..., None] * np.array([.85, .92, 1.1]) + band[..., None] * np.array([.42, .46, .75])
    # 뭉게구름: 두 켤레의 결을 겹쳐 밝은 쪽과 그늘을 나눈다
    for (sc_, th_, sf, op, yy0, yy1, st) in K['clouds']:
        U = az * sc_ + 3.1 * st; W_ = np.power(y + .015, .62) * sc_ * 2.1; W1 = (smp(F2, U * 1.7, W_ * 1.7) - .5) * .09; dn = smp(F1, U + W1, W_ + W1) * .72 + smp(F2, U * 3.1, W_ * 3.1) * .28; dl = smp(F1, U + W1 + s[0] * .035, W_ + W1 + .04) * .72 + smp(F2, U * 3.1 + s[0] * .05, W_ * 3.1 + .05) * .28
        al = np.clip((dn - th_) / sf, 0, 1); al = al * al * (3 - 2 * al) * op * np.clip((y - yy0) / .03, 0, 1) * np.clip((yy1 - y) / .16, 0, 1); lit = np.clip(.52 + (dn - dl) * 5.5, 0, 1)[..., None]; cc = np.array(K['cs'], np.float32) * (1 - lit) + np.array(K['cl'], np.float32) * lit; cc = cc * (.86 + .3 * cs ** 3); sky = sky * (1 - al[..., None]) + cc * al[..., None]
    # 겹겹의 먼 산
    for i, (hh, rough_, col_, sd_) in enumerate(K.get('hills', [])):
        rr_ = np.random.default_rng(sd_); pr = np.zeros(w); q = az[h // 2]
        for o_ in range(9): pr += np.sin(q * (1.7 * 2 ** (o_ * .92)) + rr_.random() * 7) * .5 ** (o_ * rough_)
        pr = np.abs(pr) if K.get('sharp') else pr; ridge = hh * (.62 + .3 * pr); aa = np.clip((ridge[None] - d[..., 1]) / (.0016 / k), 0, 1); fog = np.clip(1 - d[..., 1] / np.maximum(ridge[None], .01), 0, 1)[..., None]; tx_ = 1 + (smp(F2, az * 6, y * 22) - .5)[..., None] * .22; cc = np.array(col_, np.float32) * tx_ * (1 - fog * .75) + np.array(K['mist'], np.float32) * fog * .75; sky = sky * (1 - aa[..., None]) + cc * aa[..., None]
    emp = (dep > 900) | (dep > g.get('cut', 1e9)); cov = np.clip(gau(emp.astype(np.float32)[..., None], .55 * k), 0, 1); e_ = emp[..., None]; a = np.where(e_, sky / g['exp'], a)
a = a * g['exp']
b = np.clip(a - g['bt'], 0, 6); a = a + (gau(b, 10 * k) * .5 + gau(b, 34 * k) * .5) * g['bloom']
yy, xx = np.mgrid[0:h, 0:w]; u = (xx / w - .5) * 2; v = (yy / h - .5) * 2
if g['haze']:
    hz = np.clip((dep - g['hz0']) / (g['hz1'] - g['hz0']), 0, 1); hz = 1 - np.exp(-hz * g['haze'] * 3); hz[dep > 900] = 0; hz[dep > g.get('cut', 1e9)] = 0; top = np.clip(.5 - v * .5, 0, 1)[..., None]; hc = np.array(g['hc'], np.float32) * (1 - top) + np.array(g.get('hc2', g['hc']), np.float32) * top; a = a * (1 - hz[..., None]) + hc * hz[..., None]
# 부드러운 필름 톤
x = np.maximum(a, 0); A, B, C, D, E_ = 2.51, .03, 2.43, .59, .14; lum = (x * [.2126, .7152, .0722]).sum(-1, keepdims=True); f = lambda q: np.clip(q * (A * q + B) / (q * (C * q + D) + E_), 0, 1)
t = f(x * .62) * .55 + np.clip(x * (f(lum * .62) / np.maximum(lum, 1e-5)), 0, 1) * .45
s = np.where(t <= .0031308, t * 12.92, 1.055 * np.power(np.maximum(t, 1e-6), 1 / 2.4) - .055).astype(np.float32)
# 붓질: 가장 고른 쪽 이웃의 평균을 고른다
def kuwa(c, r):
    y = (c * [.3, .59, .11]).sum(-1).astype(np.float32); M = box(c, r / 2); Y = box(y, r / 2); S = box(y * y, r / 2) - Y * Y; q = max(1, int(round(r / 2))); best = None
    ws = 0; o = 0
    for dy in (-q, q):
        for dx in (-q, q):
            mm = np.roll(M, (dy, dx), (0, 1)); ss = np.roll(S, (dy, dx), (0, 1)); wt = 1 / (1e-5 + np.maximum(ss, 0) * 1.0) ** 2.2; ws = ws + wt; o = o + mm * wt[..., None]
    return (o / ws[..., None]).astype(np.float32)
if g['paint'] and k > .5: p = kuwa(s, g['paint'] * 5 * k); s = s * (1 - g['pmix']) + p * g['pmix']; s = s + (s - gau(s, 1.6 * k)) * g['sharp']
y = (s * [.3, .59, .11]).sum(-1, keepdims=True); s = y + (s - y) * g['sat']; s = (s - .5) * g['con'] + .5 + g['lift']
sh = np.clip(1 - y * 2, 0, 1); hi = np.clip(y * 2 - 1, 0, 1); s = s + sh * np.array(g['shad']) + hi * np.array(g['high'])
vg = np.clip(np.maximum(np.abs(u) ** 5, np.abs(v) ** 5), 0, 1)[..., None] * g['vig']; s = s * (1 - vg)
r = np.random.default_rng(1).normal(0, .006, (h, w, 1)); im = Image.fromarray((np.clip(s + r, 0, 1) * 255).astype(np.uint8)); im.save(sys.argv[2] if len(sys.argv) > 2 else f'out/{n}.png'); print(n, im.size, 'mean', np.round(s.mean((0, 1)), 3))
