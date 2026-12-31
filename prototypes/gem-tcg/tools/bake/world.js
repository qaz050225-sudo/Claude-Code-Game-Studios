// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-29
// 전장. 사진이나 구운 그림 없이, 카드 그림과 같은 물감(Draw.tone)으로 칠한 평평한 색면만으로 판과 둘레 풍경을 짓는다.
// 좌표는 판 위 월드 좌표 그대로다(x 오른쪽, y 위, z 보는 사람 쪽). 카드 자리(View.R)와 같은 자를 쓰므로 자리를 옮기면 여기도 함께 고친다.
// 면마다 색은 하나. 바라보는 쪽과 해의 방향에서 단계를 정한다. 그림자도 딱 떨어지는 면이다.
//   판의 구조(어디서나 같다): 돌단 > 테두리 > 안마당(내 쪽, 상대 쪽) > 가운데 싸움 길 > 영웅 받침, 유닛 자리, 보석 자리, 덱 자리, 단추 자리
{
const G = globalThis.Board = {};
/* ---------- 셈 ---------- */
const sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
/** 해: 왼쪽 위 뒤편. 카드 틀의 볕 드는 쪽(왼쪽 위)과 같다. 그림자는 오른쪽 앞으로 진다 */
G.SUN = unit([-.55, .72, -.42]);
const lin = h => [1, 3, 5].map(i => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
const area2 = p => p.reduce((s, [x, z], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * z; }, 0);
/** 평면도(볼록한 [x, z] 목록)를 안으로 d만큼 줄인다. 음수면 넓힌다 */
const inset = G.inset = (P, d) => { const s = Math.sign(area2(P)), n = P.length, E = P.map(([x, z], i) => { const [u, v] = P[(i + 1) % n], l = Math.hypot(u - x, v - z) || 1, nx = -(v - z) / l * s, nz = (u - x) / l * s; return [x + nx * d, z + nz * d, u - x, v - z]; }); return E.map((b, i) => { const a = E[(i + n - 1) % n], k = a[2] * b[3] - a[3] * b[2]; if (Math.abs(k) < 1e-9) return [b[0], b[1]]; const t = ((b[0] - a[0]) * b[3] - (b[1] - a[1]) * b[2]) / k; return [a[0] + a[2] * t, a[1] + a[3] * t]; }); };
/** 귀퉁이를 깎은 네모. c는 하나 또는 [왼뒤, 오른뒤, 오른앞, 왼앞] */
const oct = G.oct = (x0, z0, x1, z1, c = .3) => { const [a, b, d, e] = Array.isArray(c) ? c : [c, c, c, c]; return [[x0 + a, z0], [x1 - b, z0], [x1, z0 + b], [x1, z1 - d], [x1 - d, z1], [x0 + e, z1], [x0, z1 - e], [x0, z0 + a]]; };
const box4 = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const ngon = (n, x, z, r, o = 0, kz = 1) => [...Array(n)].map((_, i) => { const a = (i + o) / n * Math.PI * 2; return [x + Math.sin(a) * r, z - Math.cos(a) * r * kz]; });
const hull = P => { P = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const h = Q => { const o = []; for (const p of Q) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (p[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (p[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(p); } o.pop(); return o; }; return [...h(P), ...h(P.reverse())]; };

/* ---------- 짓는 손 ---------- */
/** 색면을 쌓는 붓. mat은 pal의 이름. 색은 재질색, 단계(볕 0 ~ 그늘 8), 공기(fog)에서 나온다 */
const maker = C => {
  const pos = [], col = [], memo = new Map(), w = { pos, col, C }; let mx = [1, 0, 0, 1, 0, 0, 0, 1], far = 0, dark = 0; // [a, b, c, d, x, z, y, 크기]
  const T = ([x, y, z]) => [mx[0] * x + mx[2] * z + mx[4], y * mx[7] + mx[6], mx[1] * x + mx[3] * z + mx[5]];
  const paint = (m, t) => { const k = `${m}|${t.toFixed(2)}|${far.toFixed(2)}`; let c = memo.get(k); if (!c) memo.set(k, c = lin(Draw.tone(C.pal[m] || m, t, C.key, C.amb, C.fog, far))); return c; };
  /** 볕을 받는 정도에서 단계를 정한다. 윗면은 본디 색에 가깝고 앞면과 오른면은 그늘이다 */
  const lit = n => 2.45 + (G.SUN[1] - dot(n, G.SUN)) * (C.hard ?? 2.4);
  /** 면 하나(볼록). a는 단계를 더 밀어 주는 값 */
  w.face = (m, P, a = 0) => { P = P.map(T); if (w.raw) { w.raw.push([m, a, far, P.map(p => p.map(v => +v.toFixed(4)))]); return; } const n = unit(cross(sub(P[1], P[0]), sub(P[2], P[0]))), c = paint(m, lit(n) + a + dark); for (let i = 1; i < P.length - 1; i++) for (const p of [P[0], P[i], P[i + 1]]) { pos.push(...p); col.push(...c); } };
  const up = P => area2(P) > 0 ? [...P].reverse() : P; // 위에서 볼 때 바깥 면이 위를 보도록
  /** 바닥에 붙는 색면 */
  w.flat = (m, P, y, a = 0) => w.face(m, up(P).map(([x, z]) => [x, y, z]), a);
  /** 옆벽. dir 1 바깥을 보는 벽, -1 안을 보는 벽 */
  w.wall = (m, P, y0, y1, dir = 1, a = 0, Q = P) => { P = up(P); Q = Q === P ? P : up(Q); P.forEach(([x, z], i) => { const j = (i + 1) % P.length, [u, v] = P[j], [s, t] = Q[j], [q, r] = Q[i]; const f = [[x, y0, z], [u, y0, v], [s, y1, t], [q, y1, r]]; w.face(m, dir > 0 ? f : f.reverse(), a); }); };
  /** 덩이: 평면도를 y0에서 y1까지 세운다. top을 주면 위로 갈수록 그 평면도로 좁아진다 */
  w.solid = (m, P, y0, y1, o = {}) => { const Q = o.top || P; w.wall(m, P, y0, y1, 1, o.side || 0, Q); if (o.cap !== false) w.flat(o.cap || m, Q, y1, o.lift || 0); };
  /** 우묵한 자리: 안벽과 바닥 */
  w.pit = (m, P, y1, y0, floor = m, a = 0) => { w.wall(m, P, y0, y1, -1); if (floor) w.flat(floor, P, y0, a); };
  /** 바닥에 파인 자리를 색면으로 그린다. 해를 등진 안벽(뒤와 왼쪽)은 그늘지고 맞은편 턱은 볕을 받는다 */
  w.sink = (m, P, d, y, floor, a = 0) => { if (w.raw) { w.pit(m, P, y, y - d * .5, floor, a); return; } P = up(P); const Q = inset(P, d), s = Math.hypot(G.SUN[0], G.SUN[2]); w.flat(floor, P, y, a); P.forEach((p, i) => { const j = (i + 1) % P.length, ex = P[j][0] - p[0], ez = P[j][1] - p[1], l = Math.hypot(ex, ez) || 1, f = (-ez / l * G.SUN[0] + ex / l * G.SUN[2]) / s; w.face(m, [[p[0], y + .001, p[1]], [P[j][0], y + .001, P[j][1]], [Q[j][0], y + .001, Q[j][1]], [Q[i][0], y + .001, Q[i][1]]], f > 0 ? 1 + f * 1.5 : .1 + f * .55); }); };
  /** 두 평면도 사이의 띠(꼭짓점 수가 같아야 한다) */
  w.band = (m, A, B, y0, y1 = y0, a = 0) => { A = up(A); B = up(B); A.forEach((p, i) => { const j = (i + 1) % A.length; w.face(m, [[p[0], y0, p[1]], [A[j][0], y0, A[j][1]], [B[j][0], y1, B[j][1]], [B[i][0], y1, B[i][1]]], a); }); };
  w.line = (m, P, d, y, a = 0) => w.band(m, P, inset(P, d), y, y, a);
  w.at = (x, y, z, rot, s, fn) => { const o = mx, q = rot * Math.PI / 180, c = Math.cos(q) * s, n = Math.sin(q) * s; mx = [o[0] * c + o[2] * -n, o[1] * c + o[3] * -n, o[0] * n + o[2] * c, o[1] * n + o[3] * c, o[0] * x + o[2] * z + o[4], o[1] * x + o[3] * z + o[5], o[6] + y * o[7], o[7] * s]; fn(); mx = o; };
  w.far = (g, fn) => { const o = far; far = 1 - (1 - far) * (1 - g); fn(); far = o; }; w.dim = (a, fn) => { const o = dark; dark += a; fn(); dark = o; };
  /** 높이 h인 물건이 바닥 m에 드리우는 그늘 */
  w.cast = (m, P, h, y, a = 1.5) => { if (w.raw) return; const k = 1 / G.SUN[1], d = [-G.SUN[0] * k * h, -G.SUN[2] * k * h]; w.flat(m, hull([...P, ...P.map(([x, z]) => [x + d[0], z + d[1]])]), y, a); };
  /* 자주 쓰는 물건 */
  w.box = (m, x, y, z, W, H, D, o) => w.solid(m, box4(x - W / 2, z - D / 2, x + W / 2, z + D / 2), y, y + H, o);
  w.post = (m, x, y, z, r, h, r1 = r, n = 6, o = {}) => w.solid(m, ngon(n, x, z, r, .5), y, y + h, { ...o, top: ngon(n, x, z, r1, .5) });
  /** 맞배지붕. 처마로 갈수록 눕는 두 단. W는 용마루 방향 */
  w.gable = (m, x, y, z, W, D, h, o = {}) => { const a = W / 2, d = D / 2, k = o.k ?? .5, e = o.e ?? .34, my = y + h * e, L = (x0, x1, s, t) => { const f = [[x0, y, z + d * s], [x1, y, z + d * s], [x1, my, z + d * k * s], [x0, my, z + d * k * s]], g = [[x0, my, z + d * k * s], [x1, my, z + d * k * s], [x1, y + h, z], [x0, y + h, z]]; for (const q of [f, g]) w.face(m, s > 0 ? q : [...q].reverse(), t); }; const N = o.n || 1;
    for (let i = 0; i < N; i++) for (const s of [-1, 1]) L(x - a + W * i / N, x - a + W * (i + 1) / N, s, i % 2 ? .34 : 0);
    for (const s of [-1, 1]) { const X = x + a * s, q = [[X, y, z + d], [X, my, z + d * k], [X, y + h, z], [X, my, z - d * k], [X, y, z - d]]; w.face(o.end || m, s > 0 ? [q[0], q[4], q[2]] : [q[4], q[0], q[2]], .5); for (const [i, j, l] of [[0, 2, 1], [2, 4, 3]]) w.face(o.end || m, s > 0 ? [q[i], q[j], q[l]] : [q[j], q[i], q[l]], .5); }
    if (o.ridge) w.box(o.ridge, x, y + h - .03, z, W + .1, .14, .2); if (o.eave) for (const s of [-1, 1]) w.box(o.eave, x, y - .1, z + (d - .05) * s, W, .1, .1); };
  /** 네모뿔대 지붕 */
  w.hip = (m, x, y, z, W, D, h, k = .3) => w.solid(m, box4(x - W / 2, z - D / 2, x + W / 2, z + D / 2), y, y + h, { top: box4(x - W / 2 + D * k, z - D / 2 + D * k, x + W / 2 - D * k, z + D / 2 - D * k) });
  /** 각진 나뭇잎 덩이. 여덟 면 고리를 세 층으로 쌓는다 */
  w.crown = (m, x, y, z, r, h, o = 0) => { const n = 7, q = (k, t) => ngon(n, x + Math.sin(o * 7 + k * 5) * r * .1, z + Math.cos(o * 5 + k * 3) * r * .1, r * k, t), A = q(.62, o), B = q(1, o + .4), C2 = q(.86, o + .15), D = q(.36, o + .5); w.wall(m, A, y, y + h * .26, 1, 0, B); w.wall(m, B, y + h * .26, y + h * .62, 1, 0, C2); w.wall(m, C2, y + h * .62, y + h, 1, 0, D); w.flat(m, D, y + h); };
  w.tree = (x, y, z, s, m, o = 0) => { w.post('bark', x, y, z, .13 * s, 1.1 * s, .08 * s, 5); w.crown(m, x, y + .85 * s, z, .95 * s, 1.35 * s, o); if (s > .7) w.crown(m, x + .62 * s, y + .75 * s, z + .3 * s, .55 * s, .85 * s, o + 1.3); };
  return w;
};

/* ---------- 판: 어느 전장이나 구조와 자리는 같고 재질과 무늬만 다르다 ---------- */
const DEEP = G.DEEP = { rim: .1, yard: -.04, base: -1.2 };
const YARD = oct(-7.26, -4.5, 7.26, 5.6, .7), RIM = inset(YARD, -.46), SKIRT = inset(YARD, -.6), LANE = oct(-7.26, -.72, 5.62, .38, .34);
/** 네모 자리(카드 한 장). 놓을 자리임을 알리는 귀퉁이 네 조각 */
const corners = (w, m, x, z, W, D, y, s = .26, t = .055) => { for (const a of [-1, 1]) for (const b of [-1, 1]) { const X = x + a * W / 2, Z = z + b * D / 2; w.flat(m, [[X, Z], [X - a * s, Z], [X - a * (s - t * .6), Z - b * t], [X, Z - b * t]], y); w.flat(m, [[X, Z - b * t], [X - a * t, Z - b * t], [X - a * t, Z - b * (s - t * .6)], [X, Z - b * s]], y); } };
const stage = (w, A) => {
  const R = globalThis.View?.R || G.R, D = DEEP, CW = R.size[0], CD = R.size[0] * 1.4 / Math.sin(50 * Math.PI / 180);
  // 돌단과 테두리
  w.solid('base', SKIRT, D.base, -.5, { cap: false }); w.band('base', SKIRT, inset(SKIRT, .06), -.5, -.42, -.5); w.wall('rim', inset(SKIRT, .06), -.42, D.rim - .05); w.band('rim', inset(SKIRT, .06), inset(RIM, .06), D.rim - .05, D.rim, -.35); w.band('rim', inset(RIM, .06), inset(YARD, -.12), D.rim); w.band('trim', inset(YARD, -.12), inset(YARD, -.05), D.rim, D.rim, .1); w.band('rim', inset(YARD, -.05), YARD, D.rim, D.yard, .3);
  A.rim?.(w, D.rim);
  // 안마당. 두 편의 땅을 큼직한 색면으로 나누고, 가운데 길 쪽 가장자리에 편의 색을 한 줄 두른다
  const [zb, zf] = [LANE[0][1], LANE[4][1]], half = p => p ? box4(-7.26, -4.5, 7.26, zb) : box4(-7.26, zf, 7.26, 5.6);
  w.flat('floor', YARD, D.yard - .004, .2);
  A.floor(w, D.yard, zb, zf);
  // 싸움 길
  w.sink('floor', LANE, .08, D.yard + .008, 'lane', .25); A.lane?.(w, D.yard + .008, inset(LANE, .08));
  for (const [z, m, a] of [[zf + .02, 'mine', 1], [zb - .09, 'foe', -1]]) { w.flat(m, [[-6.6, z], [5.3, z], [5.3 - .07, z + .07], [-6.6 + .07, z + .07]], D.yard + .006); }
  // 유닛 자리: 다섯 칸이 한 판에 놓이고 칸 사이에 얇은 턱이 있다
  for (const p of [0, 1]) {
    const cx = (p ? -1 : 1) * R.x, z = R.z[p], X = R.gap * R.slots / 2 + .03, H = CD / 2 + .09, T = oct(cx - X, z - H, cx + X, z + H, .2);
    w.sink('floor', T, .06, D.yard + .008, 'cell', .5);
    for (let i = 0; i < R.slots; i++) { const x = cx + (i - (R.slots - 1) / 2) * R.gap; w.flat('cell', oct(x - CW / 2 + .02, z - CD / 2 + .02, x + CW / 2 - .02, z + CD / 2 - .02, .12), D.yard + .011, -.12 + (i % 2 ? .16 : 0)); corners(w, 'mark', x, z, CW - .16, CD - .18, D.yard + .014); }
    // 영웅 받침: 한 단 높고, 금속 테를 두르고, 귀퉁이를 크게 깎았다
    const hx = (p ? -1 : 1) * (R.heroX[0] + R.heroX[1]) / 2, hw = Math.abs(R.heroX[0] - R.heroX[1]) / 2 + CW / 2 + .15, B = oct(hx - hw, z - H - .1, hx + hw, z + H + .1, .42);
    w.cast('floor', B, .1, D.yard + .012, 1.6); w.solid('plinth', B, D.yard - .02, -.012, { top: inset(B, .03) }); w.line('trim', inset(B, .07), .06, -.009); w.flat('plinth', inset(B, .17), -.008, .5);
    for (const i of [0, 1]) { const x = (p ? -1 : 1) * R.heroX[i]; w.flat('plinth', oct(x - CW / 2 + .06, z - CD / 2 + .04, x + CW / 2 - .06, z + CD / 2 - .04, .2), -.004, 1.2); }
    // 보석 자리: 영웅 받침과 같은 모양의 작은 받침. 안쪽 띠가 주인의 색이다
    const [gx, gz] = R.gemAt[p], g = p ? .92 : .9, K = oct(gx - .72, gz - g, gx + .84, gz + g, .34); w.cast('floor', K, .1, D.yard + .012, 1.6); w.solid('plinth', K, D.yard - .02, -.012, { top: inset(K, .03) }); w.line(p ? 'foe' : 'mine', inset(K, .07), .07, -.009); w.flat('plinth', inset(K, .18), -.008, .7);
    // 덱 자리
    const [dx, dz] = R.deckAt[p], s = R.deck, Q = oct(dx - s / 2 - .16, dz - s * .7 * 1.305 - .15, dx + s / 2 + .16, dz + s * .7 * 1.305 + .15, .16); w.sink('floor', Q, .06, D.yard + .008, 'cell', .4);
  }
  // 단추 자리
  const S = oct(5.88, -2.75, 7.2, 2.42, .3); w.sink('floor', S, .06, D.yard + .008, 'cell', .3);
};

/* ---------- 바닥을 큰 색면으로 나누는 법 ---------- */
/** 가로 [x0, x1], 세로 [z0, z1]을 비스듬한 금으로 나눈다. cuts: [위 x, 아래 x, 단계] 왼쪽부터 */
const slant = (w, m, x0, x1, z0, z1, y, cuts, k = m === 'floor' ? 1.7 : 1) => { let a = [x0, x0]; for (const [u, v, t, mm] of [...cuts]) { w.flat(mm || m, [[a[0], z0], [u, z0], [v, z1], [a[1], z1]], y, t * k); a = [u, v]; } };
const HALVES = (zb, zf) => [[-4.5, zb], [zf, 5.6]];

/* ---------- 여섯 곳 ---------- */
const water = (w, P, y, L, m = 'water') => { w.flat(m, P, y); for (const [x, z, a, b, t] of L) w.flat(m, [[x, z], [x + a, z - b * .2], [x + a * .86, z + b * .4], [x + a * .2, z + b * .6]], y + .003, t); };
const LIST = G.LIST = {
  /* 기와집이 둘러선 돌마당 */
  hanok: {
    key: '#ffe9c8', amb: '#2a2742', fog: '#9aa3b2', sky: ['#8fa2b8', '#a9b2bd', '#c6bfb6'],
    pal: { base: '#565a64', rim: '#6b6761', trim: '#93805a', floor: '#4e545d', cell: '#434952', mark: '#6f7783', lane: '#4a423e', plinth: '#5b5450', mine: '#3d74a8', foe: '#a2503f', earth: '#7f776c', roof: '#465066', wall: '#a59a8b', wood: '#5f463b', bark: '#54423a', leaf: '#a86f42', leaf2: '#8d7a4b', stone: '#6d6f74' },
    floor(w, y, zb, zf) { for (const [a, b] of HALVES(zb, zf)) slant(w, 'floor', -7.26, 7.26, a, b, y, a < 0 ? [[-4.9, -5.7, .3], [-1.2, -.4, 0], [2.4, 1.5, .24], [5.3, 6.1, -.08], [7.26, 7.26, .3]] : [[-5.4, -6.2, .1], [-2.7, -1.6, .34], [1.9, 3, .02], [5.2, 4.3, .26], [7.26, 7.26, 0]]); },
    lane(w, y) { slant(w, 'lane', -6.8, 5.2, -.63, .29, y + .002, [[-3.9, -4.3, .1], [-.6, -.2, -.14], [2.6, 2.2, .1], [5.2, 5.2, -.06]]); },
    around(w) {
      const y = DEEP.base; w.flat('earth', box4(-60, -60, 60, 20), y - .01, .3); slant(w, 'earth', -14, 14, -9, 6, y, [[-10.4, -9.2, .1], [-8, -7, .5], [8, 7.4, .2], [10, 9.4, .5], [14, 14, .1]]);
      const house = (x, z, rot, W = 5, s = 1) => w.at(x, y, z, rot, s, () => { w.solid('stone', box4(-W / 2 - .3, -1.5, W / 2 + .3, 1.5), 0, .32); w.box('wall', 0, .32, 0, W, 1.25, 2.3); for (let i = 0; i <= 4; i++) w.box('wood', -W / 2 + W * i / 4, .32, 1.17, .16, 1.25, .1); w.box('wood', 0, 1.42, 1.17, W, .16, .12); for (let i = 0; i < 4; i += 2) w.box('wood', -W / 2 + W * (i + .5) / 4, .5, 1.16, W / 4 - .5, .8, .04, { cap: false }); w.gable('roof', 0, 1.55, 0, W + 1.3, 3.9, 1.35, { n: 7, ridge: 'stone', eave: 'wood', end: 'wall' }); });
      const fence = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), r = -Math.atan2(z1 - z0, x1 - x0) * 180 / Math.PI; w.at((x0 + x1) / 2, y, (z0 + z1) / 2, r, 1, () => { w.box('stone', 0, 0, 0, L, .75, .34); w.gable('roof', 0, .72, 0, L + .1, .8, .3, { n: Math.round(L / .8), ridge: 'stone', k: .5, e: .5 }); }); };
      w.cast('earth', box4(-13, -5.5, -9.9, 3), 1.6, y + .004, 1.1); house(-11.3, -4.1, 90, 5.2); house(-10.6, 2.2, 90, 4.6); w.cast('earth', box4(9.7, -4.6, 12, 4), .8, y + .004, 1.1); house(11.7, -3.4, 90, 5.4); house(11.2, 2.8, 90, 4.6);
      fence(-8.8, -6.9, 8.8, -6.9); w.tree(-8.95, y, -5.6, 1.15, 'leaf', .3); w.tree(9, y, .2, .95, 'leaf2', 1.1); w.post('stone', 8.7, y, -5.5, .3, .5, .24); w.post('stone', -8.5, y, .4, .28, .42, .22); w.post('stone', -8.5, y, 1.2, .22, .3, .18);
      w.far(.14, () => { house(-6.4, -11, 0, 6.4, 1.2); house(5.8, -11.4, 0, 6.8, 1.2); w.tree(-.6, y, -10.2, 1.7, 'leaf', .8); }); w.far(.32, () => { house(-15, -14, 20, 7, 1.3); house(-1, -17, 0, 8, 1.5); house(15, -15, -18, 7, 1.4); w.tree(9.5, y, -16.5, 2, 'leaf2', 2); }); w.far(.62, () => { for (const [x, h, W] of [[-24, 9, 16], [-9, 12, 18], [8, 8, 17], [23, 13, 20]]) w.solid('roof', box4(x - W, -34, x + W, -30), y, y + h, { top: box4(x - 1.4, -32.4, x + .8, -31.8) }); });
    },
  },
  /* 벚나무가 늘어선 물길 */
  sakura: {
    key: '#ffe2e6', amb: '#2c2250', fog: '#a59dbd', sky: ['#8c8bb4', '#aaa0c0', '#cdb4c4'],
    pal: { base: '#544f62', rim: '#6a6074', trim: '#8f7f88', floor: '#504c60', cell: '#454155', mark: '#767089', lane: '#3e5870', water: '#46647f', plinth: '#574d60', mine: '#3d74a8', foe: '#a2503f', earth: '#6c6576', roof: '#453f58', wall: '#9d93a0', wood: '#5b4450', bark: '#4c3a48', leaf: '#c48aa0', leaf2: '#d6a5b2', stone: '#7a7284' },
    floor(w, y, zb, zf) { for (const [a, b] of HALVES(zb, zf)) slant(w, 'floor', -7.26, 7.26, a, b, y, a < 0 ? [[-5.8, -4.6, .06], [-2.6, -3.6, .3], [.8, 1.8, .02], [4.4, 3.4, .28], [7.26, 7.26, .08]] : [[-4.4, -3.4, .24], [-.6, -1.8, 0], [3.2, 4.4, .3], [7.26, 7.26, .06]]); for (const [x, z, s, r] of [[-6.7, -3, .16, 20], [5.9, -3.9, .13, 70], [-2.35, 3.9, .15, 40], [5.2, 4.1, .12, 10], [-6.9, .75, .12, 55], [2, -4.05, .11, 30]]) w.at(x, 0, z, r, s, () => w.flat('leaf2', [[-1, 0], [-.2, -.62], [.9, -.3], [.7, .2], [1, .5], [-.1, .6]], (y + .004) / s, .9)); },
    lane(w, y, P) { water(w, P, y + .002, [[-6.3, -.4, 2.4, .3, .7], [-2.6, .02, 3, .26, -.5], [.6, -.42, 2.6, .3, .6], [3, -.02, 2, .28, -.4], [-4.8, .08, 1.4, .2, .6]]); },
    around(w) {
      const y = DEEP.base; w.flat('earth', box4(-60, -60, 60, 20), y - .4, 1); w.flat('earth', box4(-8.9, -7, 8.9, 8), y, .2); water(w, box4(-60, -60, 60, 20), y - .36, [[-11.4, -5, 1.6, .6, -.6], [-10.6, -1.6, 1, .5, .7], [-11.2, 1.2, 1.4, .5, -.5], [9.6, -4, 1.5, .6, -.6], [10, -.6, 1.2, .5, .7], [9.4, 2.4, 1.2, .5, -.6], [-6, -8.4, 4, .8, -.5], [2, -9, 5, .8, .6]]);
      w.wall('stone', box4(-8.9, -7, 8.9, 8), y - .4, y); w.line('stone', box4(-8.9, -7, 8.9, 8), .3, y + .003, -.2);
      const lantern = (x, z) => { w.box('stone', x, y, z, .34, .2, .34); w.post('stone', x, y + .2, z, .1, .5, .1, 4); w.box('leaf2', x, y + .7, z, .3, .3, .3); w.hip('stone', x, y + 1, z, .62, .62, .22, .36); };
      w.tree(-8.5, y, -4.6, 1.3, 'leaf', .2); w.tree(-8.35, y, 1.1, .92, 'leaf2', 1.4); w.tree(8.6, y, -5.4, 1.3, 'leaf2', .9); w.tree(8.35, y, -.9, 1.02, 'leaf', 2.2); lantern(-8.3, -1.6); lantern(8.35, 2); lantern(-5.6, -5.9); lantern(5.6, -5.9);
      const row = (x, z, rot, W, s = 1) => w.at(x, y - .1, z, rot, s, () => { w.solid('stone', box4(-W / 2 - .2, -1.3, W / 2 + .2, 1.5), -.4, .2); w.box('wall', 0, .2, 0, W, 1.5, 2.2); for (let i = 0; i < 6; i++) w.box('wood', -W / 2 + W * (i + .5) / 6, .3, 1.12, W / 6 - .26, 1, .06, { cap: false }); w.gable('roof', 0, 1.6, 0, W + .7, 3.3, 1.05, { n: 5, k: .5, e: .44, ridge: 'stone', end: 'wall' }); });
      row(-13.6, -3, 90, 7.4); row(-13.2, 4, 90, 5); row(13.7, -2.4, 90, 7.4); row(13.2, 4.4, 90, 5);
      const bridge = (x, z, L) => { for (let i = 0; i < 5; i++) { const a = -L / 2 + L * i / 5, h = [.12, .34, .44, .34, .12][i]; w.box('wood', x + a + L / 10, y - .1, z, L / 5, h, 1.5); for (const s of [-1, 1]) w.box('foe', x + a + L / 10, y - .1 + h, z + s * .7, L / 5, .34, .08); } }; bridge(-10.5, -7.4, 3.4); bridge(10.5, -7.4, 3.4);
      w.far(.14, () => { row(-6, -12.4, 0, 8, 1.2); row(6.4, -12.6, 0, 8, 1.2); w.tree(0, y, -11, 1.9, 'leaf', .5); w.tree(-11.6, y, -11, 1.7, 'leaf2', 1.8); w.tree(12.4, y, -11.4, 1.7, 'leaf', 3); }); w.far(.36, () => { row(-14, -18, 12, 9, 1.4); row(1, -19, 0, 10, 1.5); row(16, -18, -12, 9, 1.4); w.tree(-6.6, y, -17, 2.4, 'leaf', 2); w.tree(8, y, -17, 2.4, 'leaf2', 4); }); w.far(.64, () => { for (const [x, h, W] of [[-20, 10, 20], [2, 14, 17], [22, 9, 19]]) w.solid('roof', box4(x - W, -36, x + W, -31), y, y + h, { top: box4(x - 1.8, -34, x + 1, -33) }); });
    },
  },
  /* 석조 건물이 마주 선 큰길 */
  paris: {
    key: '#ffeccc', amb: '#262a48', fog: '#a3a7b4', sky: ['#8fa0ba', '#adb3be', '#cfc3b2'],
    pal: { base: '#5a5a62', rim: '#78716a', trim: '#93866a', floor: '#54565c', cell: '#484a51', mark: '#767982', lane: '#3f434c', plinth: '#615c5a', mine: '#3d74a8', foe: '#a2503f', earth: '#75737a', roof: '#4c5870', wall: '#aba08f', wood: '#55606a', bark: '#51463f', leaf: '#76804f', leaf2: '#93824c', stone: '#908779' },
    floor(w, y, zb, zf) { for (const [a, b] of HALVES(zb, zf)) { const m = (a + b) / 2, s = a < 0 ? 1 : -1; for (let i = 0; i < 6; i++) { const x0 = -7.26 + i * 2.42, x1 = x0 + 2.42; w.flat('floor', [[x0, a], [x1, a], [(x0 + x1) / 2, m]], y, .1); w.flat('floor', [[x1, a], [x1, b], [(x0 + x1) / 2, m]], y, .5); w.flat('floor', [[x1, b], [x0, b], [(x0 + x1) / 2, m]], y, .3); w.flat('floor', [[x0, b], [x0, a], [(x0 + x1) / 2, m]], y, -.1); } } },
    lane(w, y) { slant(w, 'lane', -6.8, 5.2, -.63, .29, y + .002, [[-4.6, -4.6, .1], [-1.3, -1.3, -.1], [2, 2, .1], [5.2, 5.2, -.1]]); },
    around(w) {
      const y = DEEP.base; w.flat('earth', box4(-60, -60, 60, 20), y - .01, .5); for (const s of [-1, 1]) { w.solid('stone', box4(s * 9.1 + (s < 0 ? -9 : 0), -30, s * 9.1 + (s < 0 ? 0 : 9), 12), y, y + .12); }
      const block = (x, z, rot, W, H, s = 1) => w.at(x, y + .1, z, rot, s, () => { const D = 3.2; w.box('stone', 0, 0, 0, W + .16, .5, D + .16); w.box('wall', 0, .5, 0, W, H, D, { cap: false }); const n = Math.round(W / 1.1); for (let r = 0; r < Math.floor(H / 1.15); r++) for (let i = 0; i < n; i++) w.box('wood', -W / 2 + W * (i + .5) / n, .78 + r * 1.15, D / 2 + .01, .46, .72, .05, { cap: false }); for (let r = 1; r * 1.15 < H; r++) w.box('stone', 0, .46 + r * 1.15, D / 2 + .05, W, .1, .14); w.box('stone', 0, .5 + H, 0, W + .3, .18, D + .3); w.hip('roof', 0, .68 + H, 0, W, D, 1.05, .2); for (let i = 0; i < n; i += 2) { const X = -W / 2 + W * (i + .5) / n; w.box('wall', X, .72 + H, D / 2 - .28, .46, .62, .5); } for (const X of [-W / 2 + .4, W / 2 - .4]) w.box('stone', X, .7 + H, -.3, .5, 1.6, .8); });
      block(-12.3, -4.4, 90, 7, 2.6); block(-11.9, 3.4, 90, 6.6, 2.3); block(12.3, -4.4, -90, 7, 2.6); block(11.9, 3.4, -90, 6.6, 2.3);
      const lamp = (x, z) => { w.post('wood', x, y + .1, z, .12, .22, .07, 6); w.post('wood', x, y + .3, z, .045, 1.2, .04, 5); w.post('trim', x, y + 1.5, z, .1, .24, .16, 4); w.hip('wood', x, y + 1.74, z, .3, .3, .12, .4); }; for (const s of [-1, 1]) { w.tree(s * 9.4, y + .1, -3.2, .8, s < 0 ? 'leaf' : 'leaf2', s + 2); w.tree(s * 9, y + .1, 1.3, .62, s < 0 ? 'leaf2' : 'leaf', s + 3.4); w.tree(s * 9.6, y + .1, -7.4, .9, 'leaf', s + 5); lamp(s * 9.3, -1); lamp(s * 9.6, -5.4); }
      const arch = (x, z, s) => w.at(x, y, z, 0, s, () => { for (const q of [-1, 1]) { w.box('stone', q * 1.9, 0, 0, 1.7, .4, 1.8); w.box('wall', q * 1.9, .4, 0, 1.5, 3, 1.6); w.box('stone', q * 1.9, 1.3, .82, .9, 1.2, .06); w.face('stone', q < 0 ? [[-1.15, 1.9, .8], [-.35, 3, .8], [-1.15, 3, .8]] : [[1.15, 1.9, .8], [1.15, 3, .8], [.35, 3, .8]]); } w.box('wall', 0, 3, 0, 5.3, .9, 1.6); w.box('stone', 0, 3.9, 0, 5.7, .22, 2); w.box('wall', 0, 4.12, 0, 5, .75, 1.4); w.box('stone', 0, 4.87, 0, 5.2, .16, 1.6); });
      w.far(.12, () => { arch(0, -13, 1.5); for (const s of [-1, 1]) { block(s * 12.6, -12.6, s * -90, 7.6, 3.4); w.tree(s * 7.4, y, -12, 1.2, 'leaf2', s + 1); } }); w.far(.34, () => { for (const s of [-1, 1]) { block(s * 13, -21.6, s * -90, 8, 3.7); block(s * 6.6, -24, 0, 7, 3.6); } }); w.far(.62, () => { for (const [x, h, W] of [[-22, 7, 7], [-11, 9, 5], [10, 8, 6], [21, 10, 7]]) { w.box('roof', x, y, -36, W * 2, h, 4); w.hip('roof', x, y + h, -36, W * 1.4, 4, 2.4, .3); } });
    },
  },
  /* 배들이 정박한 부두 */
  fleet: {
    key: '#fff0d6', amb: '#1c2a4a', fog: '#9db2be', sky: ['#7f9db6', '#a2b7c2', '#cbcbbf'],
    pal: { base: '#51483f', rim: '#6a5a4a', trim: '#8f8060', floor: '#4b565c', cell: '#404b52', mark: '#6d7c85', lane: '#33495a', water: '#3f6072', plinth: '#59524a', mine: '#3d74a8', foe: '#a2503f', earth: '#3f6072', roof: '#5a4334', wall: '#c9c0ac', wood: '#6e5340', bark: '#5a4436', leaf: '#6b7a52', leaf2: '#7c7a50', stone: '#77736c' },
    floor(w, y, zb, zf) { for (const [a, b] of HALVES(zb, zf)) slant(w, 'floor', -7.26, 7.26, a, b, y, a < 0 ? [[-5.2, -5.2, .2], [-2.7, -2.7, 0], [.4, .4, .26], [2.95, 2.95, .05], [5.8, 5.8, .24], [7.26, 7.26, .02]] : [[-5.9, -5.9, .04], [-2.6, -2.6, .24], [0, 0, .02], [3, 3, .28], [5.4, 5.4, .06], [7.26, 7.26, .22]]); },
    rim(w, y) { for (const s of [-1, 1]) for (const z of [-3.4, .2, 3.4]) { w.post('base', s * 7.48, y, z, .16, .2, .13, 8); w.post('base', s * 7.48, y + .2, z, .2, .08, .2, 8); } },
    lane(w, y, P) { water(w, P, y + .002, [[-6, -.42, 2.6, .28, .6], [-2.8, 0, 2.6, .26, -.5], [1, -.4, 2.4, .3, .5], [2.8, .04, 2.2, .24, -.5]]); },
    around(w) {
      const y = DEEP.base - .2; w.flat('water', box4(-60, -60, 60, 20), y); let r = 7; const R = () => (r = r * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 40; i++) { const x = (R() < .5 ? -1 : 1) * (8.3 + R() * 9), z = -14 + R() * 19, a = 1 + R() * 1.6, b = .35 + R() * .4; w.flat('water', [[x, z], [x + a * .6, z - b * .3], [x + a, z + b * .1], [x + a * .4, z + b * .5]], y + .003 + i * .0004, R() < .5 ? -.55 : .7); }
      const ship = (x, z, rot, s) => w.at(x, y, z, rot, s, () => { const q = (k, l) => [[-2.6 * l, 0], [-1.7 * l, -.85 * k], [1.7 * l, -.85 * k], [2.3 * l, -.5 * k], [2.3 * l, .5 * k], [1.7 * l, .85 * k], [-1.7 * l, .85 * k]]; w.flat('water', inset(q(1, 1), -.28), .004 / s, 1); w.wall('roof', q(.72, .86), 0, .9, 1, 0, q(1, 1)); w.wall('trim', q(1, 1), .9, 1.02, 1); w.band('wood', q(1, 1), inset(q(1, 1), .12), 1.02, 1.02, -.3); w.pit('wood', inset(q(1, 1), .12), 1.02, .72, 'wood'); w.box('roof', 1.6, .72, 0, 1, .8, 1.3); w.box('wood', 1.6, 1.52, 0, 1.12, .1, 1.42);
        for (const [mx, h, W] of [[-.9, 3.6, 1.9], [.65, 3.1, 1.6]]) { w.post('wood', mx, .7, 0, .08, h, .05, 5); for (const [b, hh, k] of [[.5, 1.35, 1], [1.95, .95, .74]]) { const Y = .9 + b; w.box('wood', mx - .06, Y + hh, 0, .08, .07, W * k * 1.1); w.face('wall', [[mx - .08, Y + hh, -W * k * .5], [mx - .34, Y + hh * .4, -W * k * .52], [mx - .34, Y + hh * .4, W * k * .52], [mx - .08, Y + hh, W * k * .5]], .3); w.face('wall', [[mx - .34, Y + hh * .4, -W * k * .52], [mx - .12, Y, -W * k * .56], [mx - .12, Y, W * k * .56], [mx - .34, Y + hh * .4, W * k * .52]], 1); const f = [[mx - .08, Y + hh, W * k * .5], [mx - .34, Y + hh * .4, W * k * .52], [mx - .12, Y, W * k * .56]]; w.face('wall', [[mx - .07, Y + hh, W * k * .5], [mx - .33, Y + hh * .4, W * k * .52], [mx - .33, Y + hh * .4, -W * k * .52], [mx - .07, Y + hh, -W * k * .5]], .6); w.face('wall', [[mx - .33, Y + hh * .4, W * k * .52], [mx - .11, Y, W * k * .56], [mx - .11, Y, -W * k * .56], [mx - .33, Y + hh * .4, -W * k * .52]], .9); } } });
      const pier = (x0, x1, z) => { w.box('wood', (x0 + x1) / 2, y + .75, z, x1 - x0, .16, 1.1); w.box('roof', (x0 + x1) / 2, y + .92, z - .5, x1 - x0, .05, .1); for (let x = x0 + .3; x < x1; x += 1.2) for (const s of [-1, 1]) w.post('bark', x, y, z + s * .46, .1, 1, .1, 5); }; pier(-13, -7.8, -2); pier(7.8, 13, -2.6); w.cast('water', box4(-13, -2.6, -7.8, -1.4), .7, y + .02, 1.2); w.cast('water', box4(7.8, -3.2, 13, -2), .7, y + .02, 1.2);
      ship(-10.3, .9, 84, 1.05); ship(10.4, .7, 96, 1.05); ship(-11.4, -5.6, 100, 1.2); ship(11.5, -6.3, 78, 1.2);
      const crate = (x, z, s, a) => w.at(x, y + .91, z, a, s, () => { w.box('wood', 0, 0, 0, .7, .56, .7); w.box('bark', 0, .56, 0, .74, .05, .16); }); crate(-8.5, -2.1, 1, 12); crate(8.6, -2.7, 1, -14); w.post('bark', 9.4, y + .91, -2.7, .22, .5, .22, 8);
      w.far(.16, () => { ship(-5, -11, 8, 1.6); ship(6, -12.4, 172, 1.7); }); w.far(.36, () => { ship(-14, -18, 20, 1.9); ship(1, -20, 0, 1.9); ship(15, -19, 160, 1.9); }); w.far(.6, () => { w.solid('stone', box4(-34, -37, -8, -32), y, y + 6, { top: box4(-26, -36, -15, -34) }); w.solid('stone', box4(10, -39, 36, -34), y, y + 8, { top: box4(18, -38, 26, -36) }); w.post('wall', -20, y + 6, -34.6, 1.1, 5, .8, 8); w.post('foe', -20, y + 11, -34.6, 1, 1, .7, 8); });
    },
  },
  /* 푸른 타일을 두른 안뜰 */
  azure: {
    key: '#fff0cf', amb: '#26305a', fog: '#a9b4b8', sky: ['#7f9fbc', '#a8b8be', '#d6c8ae'],
    pal: { base: '#6d5f50', rim: '#837361', trim: '#a08a5c', floor: '#44595f', cell: '#394d54', mark: '#6b848a', lane: '#3b6470', water: '#477a86', plinth: '#5e574f', mine: '#3d74a8', foe: '#a2503f', earth: '#8b7a63', roof: '#3c7f90', wall: '#ab9779', wood: '#4a5f74', bark: '#5d4a3a', leaf: '#5f7a52', leaf2: '#70824f', stone: '#8f7f69' },
    floor(w, y, zb, zf) { for (const [a, b] of HALVES(zb, zf)) { w.flat('floor', box4(-7.26, a, 7.26, b), y, .3); const m = (a + b) / 2, H = (b - a) / 2; for (let i = 0; i < 5; i++) { const x = -5.8 + i * 2.9; w.flat('floor', [[x, m - H], [x + 1.45, m], [x, m + H], [x - 1.45, m]], y + .002, 0); w.flat('floor', [[x, m - H * .52], [x + .75, m], [x, m + H * .52], [x - .75, m]], y + .004, .2); } } },
    lane(w, y, P) { w.flat('rim', P, y + .001, .9); water(w, inset(P, .13), y + .003, [[-5.8, -.38, 2.4, .26, .6], [-2.4, .02, 2.6, .24, -.5], [1.4, -.36, 2.4, .26, .5], [3, .04, 1.8, .2, -.5]]); },
    around(w) {
      const y = DEEP.base; w.flat('earth', box4(-60, -60, 60, 20), y - .01, .2); slant(w, 'earth', -15, 15, -9, 7, y, [[-9.6, -8.6, .3], [0, 0, 0], [9, 8.6, .22], [15, 15, .4]]);
      const pool = P => { w.solid('stone', inset(P, -.24), y, y + .16, { cap: false }); w.band('stone', inset(P, -.24), P, y + .16); w.pit('roof', P, y + .16, y + .02, 'water'); }; for (const s of [-1, 1]) { pool(box4(s < 0 ? -10 : 8.8, -5.4, s < 0 ? -8.8 : 10, 3.6)); }
      const cyp = (x, z, h) => { w.cast('earth', ngon(6, x, z, .3), h * .7, y + .004, 1); w.post('bark', x, y, z, .08, .3, .07, 5); w.solid('leaf', ngon(6, x, z, .22, .3), y + .28, y + h * .4, { top: ngon(6, x, z, .42, .3), cap: false }); w.solid('leaf', ngon(6, x, z, .42, .3), y + h * .4, y + h, { top: ngon(6, x, z, .04, .3) }); }; for (const [x, z, h] of [[-10.8, -3.6, 2.1], [-10.7, -.4, 1.9], [-10.4, 2.6, 1.7], [10.8, -3.8, 2.1], [10.6, -.6, 1.9], [10.4, 2.4, 1.7]]) cyp(x, z, h);
      const arcade = (x, z, rot, n, H, s = 1) => w.at(x, y, z, rot, s, () => { const W = n * 1.5; w.box('stone', 0, 0, 0, W + .2, .25, 2.2); w.box('wall', 0, .25, -.3, W, H, 1.4, { cap: 'wall' }); for (let i = 0; i < n; i++) { const X = -W / 2 + 1.5 * (i + .5), z1 = .42; w.face('wood', [[X - .48, .3, z1], [X + .48, .3, z1], [X + .48, H * .55, z1], [X, H * .82, z1], [X - .48, H * .55, z1]]); w.face('roof', [[X - .6, H * .55, z1 + .01], [X - .48, H * .55, z1 + .01], [X, H * .82, z1 + .01], [X, H * .94, z1 + .01]], -1); w.face('roof', [[X, H * .94, z1 + .01], [X, H * .82, z1 + .01], [X + .48, H * .55, z1 + .01], [X + .6, H * .55, z1 + .01]], -.4); } w.box('roof', 0, .25 + H, -.3, W + .1, .24, 1.5); w.box('stone', 0, .49 + H, -.3, W + .2, .1, 1.6); });
      const dome = (x, z, r, h0) => { w.post('wall', x, y, z, r * 1.05, h0, r * 1.05, 8); w.post('stone', x, y + h0, z, r * 1.14, .14, r * 1.14, 8); let Y = y + h0 + .14; for (const [a, b, h] of [[.86, 1, .34], [1, .92, .42], [.92, .62, .5], [.62, .2, .4], [.2, .02, .36]]) { w.solid('roof', ngon(8, x, z, r * a, .5), Y, Y + r * h, { top: ngon(8, x, z, r * b, .5), cap: false }); Y += r * h; } };
      arcade(-13, -2, 90, 7, 2.4); arcade(13, -2, -90, 7, 2.4); dome(-12.4, -8.4, 1.5, 2.6); dome(12.4, -8.4, 1.5, 2.6);
      w.far(.12, () => { arcade(-6.2, -11, 0, 5, 2.8, 1.2); arcade(6.2, -11, 0, 5, 2.8, 1.2); w.box('wall', 0, y, -11.6, 4.6, 6, 2.4); w.face('wood', [[-1.5, y + .1, -10.38], [1.5, y + .1, -10.38], [1.5, y + 3, -10.38], [0, y + 4.6, -10.38], [-1.5, y + 3, -10.38]]); w.line('roof', box4(-2.3, -12.8, 2.3, -10.4), .3, y + 6.01); w.box('roof', 0, y + 5.3, -10.38, 4.6, .4, .06, { cap: false }); }); w.far(.32, () => { dome(0, -19, 4.2, 6); dome(-10, -20, 2.2, 5); dome(10, -20, 2.2, 5); for (const x of [-5.6, 5.6]) { w.post('wall', x, y, -17.6, .55, 9, .45, 8); w.post('roof', x, y + 9, -17.6, .62, .5, .62, 8); w.post('roof', x, y + 9.5, -17.6, .5, 1, .04, 8); } }); w.far(.62, () => { for (const [x, h, W] of [[-24, 7, 18], [-4, 5, 20], [20, 9, 20]]) w.solid('stone', box4(x - W, -38, x + W, -33), y, y + h, { top: box4(x - 3, -36, x + 2, -35) }); });
    },
  },
  /* 밤의 기둥 대전 */
  apadana: {
    key: '#e6e2ff', amb: '#1a1838', fog: '#55557e', sky: ['#2c2e54', '#3c3d68', '#5a5380'], hard: 2.1,
    pal: { base: '#4b4660', rim: '#5d566e', trim: '#8a7458', floor: '#444259', cell: '#3a384e', mark: '#66637f', lane: '#383549', plinth: '#524a5d', mine: '#3d74a8', foe: '#a2503f', earth: '#48455e', roof: '#3b3a58', wall: '#6f677f', wood: '#5a4650', bark: '#4a3c4a', leaf: '#4b5a58', leaf2: '#4b5a58', stone: '#625b74', fire: '#e08a3c', ember: '#b8502f', glow: '#5f4a5c', glow2: '#80584f' },
    floor(w, y, zb, zf) { for (const [a, b] of HALVES(zb, zf)) slant(w, 'floor', -7.26, 7.26, a, b, y, a < 0 ? [[-6.2, -5, .24], [-3.4, -4.4, .02], [.2, 1, .28], [3.6, 2.6, .04], [5.6, 6.4, .26], [7.26, 7.26, .08]] : [[-6, -6.8, .06], [-2.4, -3.2, .28], [.6, 1.6, 0], [4.8, 3.8, .26], [7.26, 7.26, .02]]); },
    lane(w, y) { for (let i = 0; i < 10; i++) { const x = -6.8 + i * 1.2; w.flat('lane', [[x, -.63], [x + 1.16, -.63], [x + 1.16, .29], [x, .29]], y + .002, i % 2 ? .3 : 0); } },
    around(w) {
      const y = DEEP.base; w.flat('earth', box4(-60, -60, 60, 20), y - .01, .5); for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) w.flat('earth', box4(-15.4 + i * 4.4, -13 + j * 3.4, -11 + i * 4.4, -9.6 + j * 3.4), y, 0);
      const col = (x, z, h = 7, s = 1) => w.at(x, y, z, 0, s, () => { w.box('stone', 0, 0, 0, 1.3, .22, 1.3); w.post('stone', 0, .22, 0, .56, .34, .42, 8); w.post('wall', 0, .56, 0, .38, h - 1.4, .33, 8); w.post('stone', 0, h - .84, 0, .34, .4, .56, 8); w.box('wall', 0, h - .44, 0, 1.7, .5, .6); for (const q of [-1, 1]) w.box('stone', q * .72, h + .06, 0, .4, .34, .5); }), bowl = (x, z, s = 1) => w.at(x, y, z, 0, s, () => { w.post('stone', 0, 0, 0, .26, .7, .14, 6); w.post('trim', 0, .7, 0, .16, .26, .44, 8); w.post('ember', 0, .96, 0, .36, .02, .36, 8); w.solid('ember', ngon(5, 0, 0, .3, .2), .98, 1.3, { top: ngon(5, .04, 0, .2, .2), cap: false }); w.solid('fire', ngon(5, .04, 0, .2, .2), 1.3, 1.78, { top: ngon(5, -.05, 0, .02, .2) }); });
      const pool = (x, z) => { w.flat('glow', ngon(7, x, z, 1.6, .2, .8), y + .004, .5); w.flat('glow2', ngon(7, x, z, 1, .5, .8), y + .006, .4); };
      for (const s of [-1, 1]) { for (const [x, z, h] of [[9.6, -4.9, 6.2], [9.4, .6, 5.6], [12.6, -2.2, 6.4], [12.4, 3.4, 6]]) { w.cast('earth', ngon(6, s * x, z, .4), 3, y + .003, 1); col(s * x, z, h); } pool(s * 8.75, -2.4); bowl(s * 8.75, -2.4); w.solid('stone', box4(s < 0 ? -14 : 8.2, -7.4, s < 0 ? -8.2 : 14, -6.6), y, y + .3); }
      bowl(-3.4, -5.9, .9); bowl(3.4, -5.9, .9); w.solid('stone', box4(-8, -8.2, 8, -6.6), y, y + .3); w.solid('stone', box4(-7.2, -9.4, 7.2, -7.2), y + .3, y + .6);
      w.far(.14, () => { for (const x of [-10.5, -6.2, -2.1, 2.1, 6.2, 10.5]) col(x, -11.4, 7.4, 1.15); bowl(-4.2, -10, 1.4); bowl(4.2, -10, 1.4); }); w.far(.34, () => { for (const x of [-14.4, -9.4, -4.7, 0, 4.7, 9.4, 14.4]) col(x, -17, 7.8, 1.3); w.box('stone', 0, y + 10, -17, 36, .8, 2); }); w.far(.6, () => { w.box('wall', 0, y, -25, 50, 8, 2); for (let i = -6; i <= 6; i++) w.box('roof', i * 3.6, y, -23.9, 1.5, 5.6, .2, { cap: false }); });
    },
  },
};
/** 전장 하나를 짓는다. 삼각형 꼭짓점과 색(선형)을 돌려준다. n은 판을 이루는 꼭짓점 수, 그 뒤는 둘레 풍경 */
/** 앞에 보이는 면부터 그리게 줄을 세운다. 가려진 바닥은 깊이 검사에서 바로 걸러져 같은 점을 여러 번 칠하지 않는다. 판은 나중에 얹은 면이 위에 있으니 거꾸로, 풍경은 가까운 것부터 */
const front = (w, n) => { const T = [], P = w.pos, near = i => { let d = 0; for (let k = 0; k < 3; k++) d += Math.hypot(P[i + k * 3], P[i + 1 + k * 3] - 9.6, P[i + 2 + k * 3] - 8); return d; }; for (let i = 0; i < P.length; i += 9) T.push([i, i < n * 3 ? -1e6 - i : near(i)]); T.sort((a, b) => a[1] - b[1]); for (const k of ['pos', 'col']) { const S = w[k], o = []; for (const [i] of T) for (let j = 0; j < 9; j++) o.push(S[i + j]); w[k] = o; } };
/** 둘레 풍경의 면만 [재질, 단계, 거리, 꼭짓점들]로 돌려준다 */
G.raw = id => { const A = LIST[id], w = maker(A); w.raw = []; A.around(w); return { pal: A.pal, key: A.key, amb: A.amb, fog: A.fog, sky: A.sky, faces: w.raw }; };
G.build = id => { const A = LIST[id], w = maker(A); stage(w, A); const n = w.pos.length / 3; A.around(w); front(w, n); const s = A.sky, H = [[-60, 90, 0], [9, 90, 0], [3.4, 9, 1], [-9, 3.4, 2]]; H.slice(1).forEach(([a, b, i]) => { const c = lin(s[i]), q = [[-110, a, -58], [110, a, -58], [110, b, -58], [-110, b, -58]]; for (const k of [0, 1, 2, 0, 2, 3]) { w.pos.push(...q[k]); w.col.push(...c); } }); return { pos: new Float32Array(w.pos), col: new Float32Array(w.col), n }; };
}
