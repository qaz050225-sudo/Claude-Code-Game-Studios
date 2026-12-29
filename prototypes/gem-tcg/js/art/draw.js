// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명을 키워 보석을 깨는 카드 대전이 재미있는가?
// Date: 2026-12-28
// 카드 그림 붓. 그림 하나는 ART.id = k => { ... } 이고 k의 붓으로 색면을 쌓는다. 좌표계는 카드 전체를 덮는 0 0 1000 1400, 보이는 창은 x 60~940, y 40~938.
// 색은 물건 본디 색 하나와 카드마다 정한 빛(key), 그늘(amb), 먼 공기(fog)에서 나온다. 무작위는 없다. 면은 모두 불투명한 단색이다.
//   점      "x,y x,y (x,y x,y"   여는 괄호가 붙은 점은 굽은 자리의 당김점이고, 각진 세 마디로 꺾인다
//   k.pal({ key, amb, fog, L:[x,y,z], 재질이름:'#색' 또는 '#색*대비' })
//   k.p(재질, 단계, 점)          색면 하나. 단계는 0 강조광 ~ 2.5 본디 색 ~ 8 가장 깊은 그늘. "가로,세로"로 적으면 그쪽을 바라보는 면으로 보고 빛에서 단계를 정한다
//   k.f(재질, 단계, 윤곽, 면들)   윤곽 하나와 그 안을 나누는 면들. 면은 줄마다  [재질:]단계 점 / ~폭[:단계] 점 (천의 접힌 등성이) / |폭:단계 점 (금)
//   k.limb(재질, 'x,y,폭 ...', 볕, 그늘)  볕과 그늘 두 면으로 나눈 길쭉한 것
//   k.arm k.leg k.neck k.fist k.cup k.palm k.face   팔, 다리와 발, 목, 쥔 손, 받친 손, 편 손, 맨얼굴. 규칙은 art-style.md
//   k.at(자리, 돌림, 크기, fn)  k.clip(윤곽, fn)  k.dim(단계, fn)  k.far(0~1, fn)
//   k.back(fn) k.front(fn)       배경 겹, 맨 앞 겹
{
const ART = globalThis.ART ??= {}, D = globalThis.Draw = {};
const num = s => s.split(',').map(Number), sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), len = v => Math.hypot(...v), unit = v => { const l = len(v) || 1; return v.map(x => x / l); }, perp = v => [-v[1], v[0]], dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
/* ---------- 색 ---------- */
const lab = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
const hex = ([L, a, b]) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return '#' + [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(c => { c = Math.max(0, Math.min(1, c)); return Math.round(255 * (c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055)).toString(16).padStart(2, '0'); }).join(''); };
D.MAT = { skin: '#d79a72', tan: '#b5764e', dark: '#7d4c38', steel: '#8fa2c2*1.4', iron: '#565f78*1.35', gold: '#e0a03a*1.35', brass: '#b98440*1.3', bronze: '#96683f*1.3', wood: '#94603c', bark: '#6a4836', linen: '#e6d5b4', wool: '#cbb596', leather: '#7a4a34', red: '#c23c34', blue: '#3a66ae', green: '#5c8a4c', black: '#34304a', white: '#eee9e0', stone: '#9a8f92', sand: '#d8a868', bone: '#ead9ba', hair: '#3a2a34', leaf: '#6f9c4a', fire: '#ff8a2a', water: '#3f86b8', ice: '#a6dbea', paper: '#efe0bd', ink: '#1d1a30' };
/** 따뜻한 빛깔은 그늘도 붉은 자주로 */
D.WARM = { gold: '#4a1030', rim: '#4a1030', red: '#32082e', core: '#4a0f30', fire: '#4a0f30', mane: '#32082e', wood: '#2c1030' };
/** 물건 색 하나를 빛과 그늘 사이 어디에 둘지 */
const shade = (b, t, key, amb, k) => { t = Math.max(0, Math.min(8, 2.7 + (t - 2.7) * k * 1.08)); if (t < 2.3) { const f = ((2.3 - t) / 2.3) ** .85, L = b[0] + (1 - b[0]) * (.42 + .56 * b[0]); return mix(b, [L, b[1] * .5 + key[1] * .8, b[2] * .5 + key[2] * .8], f); } const f = (t - 2.3) / 5.7, g = f ** .62, c = 1 + 1.1 * f * (1 - f), l = Math.min(.2, amb[0] * .62) + b[0] * .06; return [b[0] + (l - b[0]) * f ** .88, (b[1] + (amb[1] * .8 + b[1] * .22 - b[1]) * g) * c, (b[2] + (amb[2] * .8 + b[2] * .12 - b[2]) * g) * c]; };
/** 전장도 카드와 같은 물감으로 칠한다. 본디 색을 t단계로 옮기고, 멀리 있으면 g만큼 공기 색에 잠긴다 */
D.tone = (base, t, key, amb, fog, g = 0) => { const c = shade(lab(base), t, lab(key), lab(amb), 1); return hex(g ? mix(c, lab(fog), g) : c); };
/* ---------- 점과 윤곽 ---------- */
const P = D.pts = s => { if (typeof s !== 'string') return s; const o = []; let q = null; for (const t of s.trim().split(/\s+/)) { if (t[0] === '(') { q = num(t.slice(1)); continue; } const v = num(t); if (q) { const a = o[o.length - 1]; for (const f of [.3, .68]) o.push(mix(mix(a, q, f), mix(q, v, f), f)); q = null; } o.push(v); } return o; };
const area = p => p.reduce((a, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * y; }, 0);
const JIT = [.0, .16, -.13, .08, -.18, .12, -.05];
/** 마디마다 법선을 두고 양쪽 폭을 벌린다 */
const spine = q => { const n = q.length, d = q.slice(1).map((v, i) => unit(sub(v, q[i]))); return q.map((v, i) => { const a = d[i - 1] || d[0], b = d[i] || d[n - 2], e = unit([a[0] + b[0], a[1] + b[1]]), k = 1 / Math.max(.72, dot(e, a)); return { p: [v[0], v[1]], d: e, n: perp(e), l: (v[2] / 2) * k, r: ((v[3] ?? v[2]) / 2) * k }; }); };
D.build = id => {
  const out = [[], [], []]; let o = out[1], mx = [1, 0, 0, 1, 0, 0], rot = 0, fl = 1, clips = null, dim = 0, fog = 0, C = { key: '#ffe6bd', amb: '#2b1c40', fog: '#8a7a9a', L: [-.56, -.6, .57] };
  const k = {}, tx = ([x, y]) => [mx[0] * x + mx[2] * y + mx[4], mx[1] * x + mx[3] * y + mx[5]], S = () => Math.sqrt(Math.abs(mx[0] * mx[3] - mx[1] * mx[2]));
  const nv = ([x, y]) => { const u = [mx[0] * x + mx[2] * y, mx[1] * x + mx[3] * y], s = S() || 1; return [u[0] / s, u[1] / s]; };
  /** 면이 바라보는 쪽에서 밝기 단계 */
  const lit = (x, y) => { [x, y] = nv([x, y]); const l = Math.hypot(x, y), m = Math.min(1, l) / (l || 1); x *= m; y *= m; const d = dot(unit([x, y, Math.sqrt(Math.max(.02, 1 - x * x - y * y))]), C.L); return d > 0 ? 5.9 - 5.7 * d : 5.9 - 2.4 * d; };
  k.lit = lit;
  const tn = t => typeof t === 'number' ? t : t.includes(',') ? lit(...num(t)) : +t;
  const put = (m, t, p) => { if (p.length < 3) return; const e = { m, t: t + dim, p, c: clips, g: fog }; o.push(e); rec?.push(e); return e; }; let rec = null;
  k.pal = v => { Object.assign(C, v); if (v.L || !C.on) C.L = unit([C.L[0], C.L[1], C.L[2] * .72]); C.on = 1; return k; };
  k.p = (m, t, p) => { p = P(p).map(tx); put(m, tn(t), p); return { sil: p, ops: o.slice(-1) }; };
  const inside = (sil, fn) => { const c = clips; clips = [...(c || []), sil]; fn(); clips = c; };
  const strip = (m, q, w, t, both) => { const s = spine(q.map((v, i) => [v[0], v[1], w * (both ? Math.sin((i + .35) / (q.length - .3) * Math.PI) ** .7 : 1)])); return s; };
  /** 윤곽 안을 나누는 면들. at은 점을 옮기는 함수(몸통에 두를 때 쓴다) */
  const planes = (m, L, at) => { for (let s of (typeof L === 'string' ? L.split('\n') : L)) { s = s.trim(); if (!s) continue; const i = s.indexOf(' '); let h = s.slice(0, i), q = P(s.slice(i + 1)), mm = m; const c = h.match(/^([a-z#]\w*):(.+)$/i); if (c) { mm = c[1]; h = c[2]; } if (at) q = q.map(at);
    if (h[0] === '~') { const [w, a = 0] = h.slice(1).split(':').map(Number), z = strip(mm, q, w, 0, 1); for (const e of [-1, 1]) for (let j = 0; j < z.length - 1; j++) { const A = z[j], B = z[j + 1], N = [A.n[0] * e * .62, A.n[1] * e * .62], wd = v => (e < 0 ? v.l : v.r); put(mm, lit(...N) + a, [A.p, B.p, add(B.p, B.n, e * wd(B)), add(A.p, A.n, e * wd(A))].map(tx)); } }
    else if (h[0] === '|') { const [w, a = 6] = h.slice(1).split(':').map(Number), z = spine(q.map(v => [v[0], v[1], w])); for (let j = 0; j < z.length - 1; j++) { const A = z[j], B = z[j + 1], f = j === 0 ? .3 : 1, g = j === z.length - 2 ? .3 : 1; put(mm, a, [add(A.p, A.n, -A.l * f), add(B.p, B.n, -B.l * g), add(B.p, B.n, B.r * g), add(A.p, A.n, A.r * f)].map(tx)); } }
    else put(mm, tn(h), q.map(tx)); } };
  k.f = (m, t, sil, L = '', at) => { let s = P(sil); if (at) s = s.map(at); s = s.map(tx); const r = rec, mine = rec = []; put(m, tn(t), s).b = L.length ? 1 : 0; inside(s, () => planes(m, L, at)); rec = r; r?.push(...mine); return { sil: s, ops: mine }; };
  k.in = (f, m, L, at) => { inside(f.sil, () => planes(m, L, at)); return f; };
  k.at = ([x, y], r = 0, s = 1, fn) => { const z = mx, [a, b = a] = [].concat(s), q = r * Math.PI / 180, c = Math.cos(q), n = Math.sin(q), v = [c * a, n * a, -n * b, c * b, x, y]; mx = [z[0] * v[0] + z[2] * v[1], z[1] * v[0] + z[3] * v[1], z[0] * v[2] + z[2] * v[3], z[1] * v[2] + z[3] * v[3], z[0] * v[4] + z[2] * v[5] + z[4], z[1] * v[4] + z[3] * v[5] + z[5]]; const R = fn(); mx = z; return R; };
  k.mir = fn => { fn(1); k.at([1000, 0], 0, [-1, 1], () => fn(-1)); };
  k.clip = (sil, fn) => inside((sil.sil || P(sil).map(tx)), fn);
  k.dim = (a, fn) => { const z = dim; dim += a; const r = fn(); dim = z; return r; };
  k.far = (a, fn) => { const z = fog; fog = 1 - (1 - fog) * (1 - a); const r = fn(); fog = z; return r; };
  k.back = fn => { const z = o; o = out[0]; fn(); o = z; }; k.front = fn => { const z = o; o = out[2]; fn(); o = z; };
  /* ---------- 사람 ---------- */
  const V2 = v => typeof v === 'string' ? num(v) : v;
  /** 팔. 어깨, 팔꿈치, 손목을 한 줄로 잇고 어깨에서 손목으로 가늘어진다. w 어깨 폭, u.a 볕 u.b 그늘 단계, u.end 손목 폭의 비율, u.m2 아래팔 재질, u.under 아래팔을 뒤로, u.cuff 소매 끝단 재질.
      u.hand [살 재질, 손 자리]를 주면 소매 속에서 나온 손목이 손까지 이어진다. 손은 쥔 물건을 그린 뒤 그 자리에 놓는다 */
  k.arm = (m, a, b, c, w, u = {}) => { [a, b, c] = [a, b, c].map(V2); const X = unit(sub(b, a)), Y = unit(sub(c, b)), E = u.end ?? .62, la = u.a ?? 1.4, lb = u.b ?? 4.8, at = u.at ?? .56, tone = d => { const n = nv(perp(d)), h = Math.abs(n[0] * -.62 + n[1] * -.78); return [la + (1 - h) * 1.1, lb - (1 - h) * .4]; }, seg = (M, q, d) => k.limb(M, q, ...tone(d), at);
    if (u.hand) { const [M, h] = u.hand, H = V2(h), D = unit(sub(H, c)); k.limb(M, [[...add(c, D, -w * .3), w * E * .74], [...add(c, D, w * .1), w * E * .72], [...H, w * E * .8]], la + .5, lb - .3); }
    const up = () => seg(m, [[...add(a, X, -w * .34), w * .6], [...add(a, X, -w * .02), w * 1.04], [...mix(a, b, .5), w * .96], [...add(b, X, w * .1), w * .84]], X), lo = () => seg(u.m2 || m, [[...add(b, Y, -w * .26), w * .56], [...add(b, Y, w * .04), w * .88], [...mix(b, c, .5), w * (E + .88) / 2], [...c, w * E]], Y);
    if (u.under) { lo(); up(); } else { up(); lo(); } if (u.cuff) { const e = perp(Y), q = (t, v) => add(add(c, Y, t * w), e, v * w); k.p(u.cuff, 1.2, [q(-.3, -E * .56), q(.04, -E * .6), q(.04, E * .6), q(-.3, E * .56)]); k.p(u.cuff, 4, Y[0] > 0 ? [q(-.3, 0), q(.04, 0), q(.04, E * .6), q(-.3, E * .56)] : [q(-.3, -E * .56), q(.04, -E * .6), q(.04, 0), q(-.3, 0)]); } return { end: c }; };
  /** 다리. k.arm과 같고 발이 붙는다. u.boot 신 재질, u.toe 발끝이 향하는 쪽(도, 0이 오른쪽), u.bs 발 크기 */
  k.leg = (m, a, b, c, w, u = {}) => { c = V2(c); const f = u.f ?? 1; const g = () => k.at(c, u.toe || 0, [(u.bs || w / 90) * f, u.bs || w / 90], () => { k.p(u.boot, 4, '-34,-46 30,-50 40,-6 92,22 112,46 -36,46'); k.p(u.boot, 1.6, '-34,-46 4,-48 18,-2 92,22 60,30 -36,26'); }); k.arm(m, a, b, c, w, { end: .5, ...u }); g(); };
  /** 목. 귀밑 a에서 어깨 가운데 b까지 넓어진다 */
  k.neck = (m, a, b, w, x = 2.6, y = 4.6) => { [a, b] = [a, b].map(V2); const e = perp(unit(sub(b, a))), q = (p, v) => add(p, e, v * w); k.p(m, y, [q(a, .5), q(mix(a, b, .6), .52), q(b, 1), q(b, -1), q(mix(a, b, .6), -.52), q(a, -.5)]); k.p(m, x, [q(a, .5), q(mix(a, b, .6), .52), q(b, 1), q(b, .1), q(mix(a, b, .4), .06)]); };
  /** 자루를 쥔 손. 자루가 세로(y축)로 0,0을 지나고 손목은 오른쪽(+x)에서 들어온다. 자루를 먼저 그리고 그 위에 놓는다. 네 손가락이 자루를 감고 엄지가 그 위를 누른다. r 돌림, s 크기(1이면 높이 110), f -1이면 손목이 왼쪽 */
  k.fist = (m, at, r = 0, s = 1, f = 1, t = 0) => k.at(V2(at), r, [s * f, s], () => { k.p(m, 4.4 + t, '74,-26 40,-50 -4,-56 -10,54 28,52 74,28'); k.p(m, 2.4 + t, '74,-26 40,-50 -4,-56 4,-8 44,2 74,4'); [[-54, -30, -34, 1.2], [-30, -4, -44, 2.2], [-4, 24, -42, 1.7], [24, 50, -32, 3]].forEach(([y0, y1, x, q]) => { k.p(m, 4.8 + t, `14,${y0} ${x + 6},${y0} ${x - 4},${y0 + 7} ${x - 2},${y1 - 2} ${x + 8},${y1 + 3} 12,${y1 + 2}`); k.p(m, q + t, `12,${y0} ${x + 6},${y0} ${x - 4},${y0 + 7} ${x - 2},${y1 - 7} 10,${y1 - 5}`); }); k.p(m, .8 + t, '60,-34 34,-58 2,-66 -26,-58 -30,-44 -6,-42 22,-26 44,-8'); });
  /** 물건을 밑에서 받친 손. 손목은 오른쪽(+x)에서 들어오고 손가락은 물건 밑으로, 엄지는 물건 앞면 위로 간다. 물건의 밑면이 y=0 */
  k.cup = (m, at, r = 0, s = 1, f = 1, t = 0) => k.at(V2(at), r, [s * f, s], () => { k.p(m, 4.6 + t, '80,-8 60,50 10,62 -60,46 -96,22 -92,2 10,0'); k.p(m, 2.2 + t, '80,-8 74,18 10,34 -60,26 -96,22 -92,2 10,0'); k.p(m, 5.2 + t, '-40,30 -34,31 -14,58 -22,56'); k.p(m, .9 + t, '80,-8 52,-20 10,-30 -30,-34 -40,-20 -10,-10 30,8 60,20'); });
  /** 편 손. 손목이 0,0, 손끝이 위(0,-130). 손가락 둘씩 묶어 두 덩어리와 엄지. f -1이면 엄지가 왼쪽 */
  k.palm = (m, at, r = 0, s = 1, f = 1, t = 0) => k.at(V2(at), r, [s * f, s], () => { k.p(m, 4.4 + t, '-26,20 -40,-50 -46,-104 -30,-124 -2,-130 24,-126 36,-60 26,20'); k.p(m, 2.6 + t, '-34,-56 -46,-104 -30,-124 -14,-116 -8,-60'); k.p(m, 1.2 + t, '-4,-60 -8,-126 14,-134 26,-122 32,-56'); k.p(m, 2 + t, '-26,20 -40,-50 -34,-62 36,-62 20,-20 0,20'); k.p(m, .9 + t, '30,-52 62,-84 74,-70 56,-28 24,6 10,-16'); });
  /** 맨얼굴. 가운데가 0,0, 정수리 -100, 턱 95. three 비스듬히, side 옆, front 앞. 눈코입 없이 이마, 눈두덩 그늘, 광대, 턱의 면만. f -1이면 왼쪽을 본다. t는 [볕, 그늘] 단계 */
  const FACE = {
    three: ['-52,-60 -20,-98 36,-98 60,-66 62,-30 74,6 60,16 58,44 42,82 10,96 -28,64 -50,22', ['a -14,-98 36,-98 60,-66 62,-30 74,6 60,16 58,44 42,82 10,96 -10,44 0,-20', 'm 0,-36 62,-38 66,-14 40,-4 -2,-12', 'h -2,-12 40,-4 30,26 -10,40', 'h 10,-98 36,-98 60,-66 30,-60', 'b -10,44 26,50 57,44 42,82 10,96']],
    side: ['-62,-44 -40,-90 10,-100 50,-82 58,-44 82,0 62,12 64,38 50,76 16,86 -8,58 -46,44', ['a -8,-100 10,-100 50,-82 58,-44 82,0 62,12 64,38 50,76 16,86 4,30 10,-26', 'm 10,-44 58,-48 68,-20 44,-6 8,-14', 'h 8,-14 44,-6 36,26 4,32', 'h 14,-99 50,-82 57,-50 34,-62', 'b 4,32 34,48 63,40 50,76 16,86']],
    front: ['-50,-60 -24,-98 24,-98 50,-60 52,2 38,58 14,92 -14,92 -38,58 -52,2', ['a -50,-60 -24,-98 6,-98 0,-20 8,30 0,92 -14,92 -38,58 -52,2', 'm -50,-36 50,-36 50,-12 12,0 0,-16 -12,0 -50,-12', 'h -46,-10 -12,0 -14,36 -40,30', 'b -34,60 0,44 34,60 14,92 -14,92']],
  };
  k.face = (m, view, at, s = 100, f = 1, r = 0, t = [1.6, 3.9]) => k.at(V2(at), r, [s / 100 * f, s / 100], () => { const [o, L] = FACE[view]; k.p(m, t[1], o); for (const l of L) k.p(m, { a: t[0], h: t[0] - .8, m: (t[0] + t[1]) / 2 + .6, b: t[1] - .5 }[l[0]], l.slice(2)); });
  /* ---------- 흔한 덩어리 ---------- */
  /** 비스듬히 쪼개진 벽, 구름, 바위 결. 줄마다 하나 */
  k.shards = L => { for (const s of L.trim().split('\n')) { const [, m, t, q] = s.trim().match(/^(\S+?)(?::([\d.]+))? (.*)$/); k.p(m, t ? +t : 2.3, q); } };
  /** 좌우가 같은 물건. t(밝은 왼쪽 단계, 어두운 오른쪽 단계) */
  k.sym = fn => k.mir(e => fn((a, b) => e > 0 ? a : b, e));
  /** 빛을 받는 쪽과 그늘진 쪽, 두 면으로만 나눈 길쭉한 것. 점은 x,y,폭. 팔다리, 막대, 목, 덩굴에 두루 쓴다. at은 밝은 면이 차지하는 몫 */
  k.limb = (m, q, a = 1.6, b = 5, at = .5) => { const s = spine(P(q)), c = s.reduce((v, e) => add(v, e.n), [0, 0]), n = nv(c), F = n[0] * -.62 + n[1] * -.78 >= 0 ? 1 : -1, e = v => add(v.p, v.n, F * v.l), g = v => add(v.p, v.n, -F * v.l), h = v => add(v.p, v.n, F * v.l * (1 - at * 2)); k.p(m, b, [...s.map(e), ...s.map(g).reverse()]); k.p(m, a, [...s.map(e), ...s.map(h).reverse()]); };
  /** 두 면으로 나눈 각진 원판. at 자리, r 반지름(가로,세로), n 각 수, rot 돌림, cut 그늘이 시작되는 쪽(도) */
  k.disc = (m, at, r, u = {}) => { const [x, y] = num(at), [rx, ry = rx] = [].concat(r), n = u.n || 8, a0 = (u.rot || 0) * Math.PI / 180, q = [...Array(n)].map((_, i) => { const w = a0 + i / n * 2 * Math.PI; return [x + Math.cos(w) * rx, y + Math.sin(w) * ry]; }), j = Math.round(((u.cut ?? -45) * Math.PI / 180 - a0) / (2 * Math.PI) * n), z = [...Array((n >> 1) + 1)].map((_, i) => q[((j + i) % n + n) % n]); k.p(m, u.a ?? 1.6, q); k.p(m, u.b ?? 4.8, z); };
  /** 두 면으로 접힌 납작한 날. 뿌리, 끝, 폭, 밝은 쪽 단계, 어두운 쪽 단계, 휨 */
  k.spike = (m, a, b, w, x = 1.4, y = 5, bend = 0) => { [a, b] = [a, b].map(v => typeof v === 'string' ? num(v) : v); const d = unit(sub(b, a)), n = perp(d), c = add(mix(a, b, .42), n, bend), L = add(c, n, -w / 2), R = add(c, n, w / 2), l = add(a, n, -w * .3), r = add(a, n, w * .3); k.p(m, x, [a, l, L, b, c]); k.p(m, y, [a, c, b, R, r]); };
  ART[id](k);
  const memo = {}, kl = lab(C.key), al = lab(C.amb), fo = lab(C.fog), mat = {};
  const color = e => { const q = e.m + '|' + (Math.round(e.t * 10) / 10) + '|' + e.g; return memo[q] ??= (() => { const [z, c = 1] = (mat[e.m] ??= C[e.m] || D.MAT[e.m] || e.m).split('*'), [h, dk = D.WARM[e.m]] = z.split('>'); if (h[0] !== '#') throw Error('모르는 재질 ' + e.m); const v = shade(lab(h), Math.round(e.t * 10) / 10, kl, dk ? lab(dk) : al, +c); return hex(e.g ? mix(v, fo, e.g) : v); })(); };
  return out.map(L => L.map(e => [color(e), e.p, e.c, e.b]));
};
}
