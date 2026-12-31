// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-28
// 카드 틀. 깎은 쇠와 돌을 끼워 맞춘 하나의 물건으로 그린다. 그림(js/art)도 틀도 SVG 좌표계 0 0 1000 1400의 다각형이다.
// 종류마다 뼈대가 다르다. 영웅은 이마 장식이 달린 금빛 틀, 유닛은 비용 받침이 왼쪽 위를 받치는 쇠틀, 주문은 위가 크게 깎인 패.
{
const P = globalThis.Plate = {}, R = Relief, T = R.tool;
/* ---------- 색. 여섯 단계: 0 반사광, 1 볕 드는 면, 2 앞면, 3 옆면, 4 그늘, 5 깊은 틈 ---------- */
const GOLD = ['#fff3c4', '#f3cc6b', '#cb953f', '#93602c', '#5d3826', '#2e1c26'], GLOW = ['#fffbe6', '#ffe48d', '#f5b63d', '#c97a22', '#81461f', '#3a1f24'];
const IRON = { a: ['#ffe2cc', '#d3a08a', '#94625a', '#653f45', '#412a35', '#211722'], b: ['#e6efff', '#a9bcdc', '#6c80a6', '#475779', '#2c3853', '#161d30'], c: ['#eef6da', '#adc4a0', '#6f8d74', '#486553', '#2c443b', '#152522'], h: ['#ffe6ec', '#dba9b7', '#a06b80', '#6f465c', '#472d40', '#241724'], u: ['#fbf1d8', '#c9bfa8', '#8a8a8c', '#5a6170', '#39404f', '#1b202c'], p: ['#fff0cf', '#d9bd86', '#94885c', '#5b6656', '#33484a', '#142528'] }; IRON.f = IRON.h;
const IVORY = ['#ffffff', '#fdf4df', '#efe1c4', '#cdb898', '#927c68', '#4d3f42'], RUBY = ['#ffb59c', '#e0604a', '#b8352f', '#8f2430', '#64182b', '#3a0f20'], SAPH = ['#bfe0ff', '#5f9be0', '#2f63ad', '#22488a', '#182f61', '#0e1a3a'];
const LIT = [-.55, -.835];
/* ---------- 다각형 ---------- */
const memo = new Map(), path = pts => { const k = typeof pts === 'string' ? pts : pts.join(); let p = memo.get(k); if (!p) { p = new Path2D(); (typeof pts === 'string' ? pts.split(' ').map(q => q.split(',').map(Number)) : pts).forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); if (memo.size > 3000) memo.clear(); memo.set(k, p); } return p; };
/** 가공 지도를 뜨는 중인지. 같은 그리기 순서를 두 번 더 돌려 색 대신 1 재질(빨강 배경 그림, 초록 금속, 파랑 보석)과 2 면이 바라보는 쪽을 적는다 */
let map = 0; const METAL = new Set([GOLD, GLOW, ...Object.values(IRON)].flatMap(M => M.slice(0, 5)));
const fill = (g, c, pts) => { if (map) { if (typeof c === 'string' && c.startsWith('rgba')) return; c = map === 2 ? 'rgb(128,128,128)' : typeof c !== 'string' || METAL.has(c) ? '#0f0' : '#000'; } g.fillStyle = c; g.fill(path(pts)); };
const mir = pts => pts.map(([x, y]) => [1000 - x, y]).reverse();
/** 왼쪽 반의 좌표(위에서 아래로)를 맞은편까지 이어 닫는다 */
const both = L => [...L, ...L.filter(([x]) => x !== 500).map(([x, y]) => [1000 - x, y]).reverse()];
const at = (pts, cx, cy, s) => pts.map(([x, y]) => [cx + x * s, cy + y * s]);
const area = p => p.reduce((a, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * y; }, 0);
const inset = Kit.inset;
/** 깎은 면 한 바퀴: 변이 바라보는 쪽에 따라 여섯 단계 가운데 하나로 칠한다. sink이면 안으로 파인 면 */
const cut = (g, A, d, M, sink) => { const B = inset(A, d), s = Math.sign(area(A)) || 1; A.forEach(([x, y], i) => { const j = (i + 1) % A.length, [u, v] = A[j], l = Math.hypot(u - x, v - y) || 1, f = ((v - y) / l * s * LIT[0] - (u - x) / l * s * LIT[1]) * (sink ? -1 : 1), c = map === 2 ? `rgb(${Math.round(128 + (v - y) / l * s * (sink ? -92 : 92))},${Math.round(128 + (u - x) / l * s * (sink ? -92 : 92))},128)` : map ? (METAL.has(M[2]) ? '#0f0' : '#00f') : M[f > .8 ? 0 : f > .35 ? 1 : f > -.1 ? 2 : f > -.6 ? 3 : 4]; g.fillStyle = g.strokeStyle = c; const q = path([[x, y], [u, v], B[j], B[i]]); g.lineWidth = .8; g.fill(q); g.stroke(q); }); return B; };
/* ---------- 그림 ---------- */
let clips = 0; const kept = {}, flip = s => s.replace(/([\d.]+),/g, (m, x) => 1000 - x + ',');
/** 색면 목록을 [색, 경로]로 풀어 둔다. 배경, 대상, 앞을 가리는 것의 세 겹이다 */
P.scene = id => kept[id] ??= (() => { const A = ART[id]; if (typeof A === 'function') { const seen = new Map(), line = p => { let q = seen.get(p); if (!q) { q = new Path2D(); p.forEach(([x, y], i) => i ? q.lineTo(x, y) : q.moveTo(x, y)); q.closePath(); seen.set(p, q); } return q; }; return Draw.build(id).map(L => L.map(([c, p, cl, base]) => [c, line(p), cl && cl.map(line), base])); } if (typeof A === 'string') return Kit.build(A, DEFS[id].nat).map(L => L.map(([c, p]) => { const q = new Path2D(); p.forEach(([x, y], i) => i ? q.lineTo(x, y) : q.moveTo(x, y)); q.closePath(); return [c, q]; })); return [['back'], ['shape', 'planes', 'detail', 'light'], ['front']].map(L => L.flatMap(k => A[k] || []).flatMap(s => { const i = s.indexOf(' '), [l, r] = s.slice(0, i).split('/'), q = s.slice(i + 1); return [[A.pal[l], path(q)], ...(r ? [[A.pal[r], path(flip(q))]] : [])]; })); })();
/** 이웃한 면 사이로 배경이 비치지 않게 같은 색 실선을 두른다 */
const paint = (g, id, s = 1, dy = 0) => { g.lineWidth = 1.4; g.lineJoin = 'round'; if (map) { g.fillStyle = map === 1 ? '#f00' : 'rgb(128,128,128)'; g.fillRect(0, 0, 1000, 1400); if (map === 2) return; } P.scene(id).forEach((L, i) => { if (map && !i) return; const k = i === 1 ? s : Math.max(s, .87); g.save(); g.translate(500, dy); g.scale(k, k); g.translate(-500, 0); let on = '', open = false; for (const [c, p, cl, base] of L) { const now = cl ? cl.map(q => q.n ??= ++clips).join() : ''; if (now !== on) { if (open) g.restore(); open = !!cl; on = now; if (cl) { g.save(); for (const q of cl) g.clip(q); } } g.fillStyle = g.strokeStyle = map ? '#4d0000' : c; g.fill(p); if (!base) g.stroke(p); } if (open) g.restore(); g.restore(); }); };
/* ---------- 부품 ---------- */
const OCT = [[-.42, -1], [.42, -1], [1, -.42], [1, .42], [.42, 1], [-.42, 1], [-1, .42], [-1, -.42]], HEX = [[0, -1.12], [1, -.56], [1, .56], [0, 1.12], [-1, .56], [-1, -.56]], TIP = [[-.92, -.84], [0, -1.04], [.92, -.84], [.92, .16], [.56, .78], [0, 1.24], [-.56, .78], [-.92, .16]];
/** 능력치 받침: 틀과 같은 쇠테, 그 안의 깎은 보석, 숫자가 앉는 평평한 면 */
const medal = (g, S, x, y, r, M, J, face) => { const o = at(S, x, y, r * 1.3); fill(g, 'rgba(10,6,14,.42)', at(S, x + r * .06, y + r * .12, r * 1.34)); fill(g, M[5], o); const a = cut(g, inset(o, r * .03), r * .1, M); fill(g, M[2], a); const b = cut(g, a, r * .07, M, true); fill(g, M[5], b); const c = inset(b, r * .035); fill(g, J[2], c); const d = cut(g, c, r * .16, J); fill(g, face, d); return d; };
const stud = (g, x, y, r, M) => { fill(g, M[5], at(HEX, x + 1, y + 2, r * 1.25)); const o = at(HEX, x, y, r); fill(g, M[1], o); cut(g, o, r * .5, M); };
/* ---------- 틀 ---------- */
/** 화면마다 다른 자리: py 명판 가운데, ph 명판 높이, sy 능력치 가운데, r 능력치 크기 */
P.spot = (type, o) => { const s = type === 'spell'; return o.field ? { sy: 1000, r: 146 } : o.full ? { py: o.small ? 806 : 884, ph: o.small ? 146 : 142, sy: 1262, r: 84 } : o.hand ? { py: s ? 1000 : 930, ph: 164, sy: 1144, r: 102 } : { py: s ? 1160 : 1016, ph: 164, sy: 1226, r: 104 }; };
/** 바깥 윤곽(왼쪽 반). field: 판에 놓인 카드. 위아래를 잘라 그림을 크게 보이는 거의 네모난 패다(세로 220~1180) */
const PAWN = { hero: [[500, 220], [446, 238], [132, 238], [24, 346], [24, 1072], [116, 1164], [500, 1164]], unit: [[500, 232], [112, 232], [26, 318], [26, 1078], [112, 1164], [500, 1164]] };
P.rim = (type, field) => both(field ? PAWN[type] || PAWN.unit :type === 'hero' ? [[500, 2], [446, 30], [134, 30], [26, 138], [26, 1290], [104, 1374], [420, 1374], [500, 1398]] : type === 'spell' ? [[500, 24], [304, 24], [26, 236], [26, 1286], [118, 1378], [500, 1378]] : [[500, 28], [112, 28], [26, 114], [26, 1296], [102, 1376], [416, 1376], [446, 1392], [500, 1392]]);
/** 판에 놓인 카드: 가는 테 안에 그림을 가득 담고 아래 두 귀에 능력치만 얹는다 */
const pawn = (g, id, o) => {
  const d = DEFS[id], hero = d.type === 'hero', m = R.MAT[d.nat], M = o.evolved ? GLOW : hero ? GOLD : IRON[d.nat], { sy, r } = P.spot(d.type, o), A = P.rim(d.type, true), t = hero ? 34 : 24;
  fill(g, M[5], A); const B = cut(g, inset(A, 4), 13, M); fill(g, M[3], B); const C = inset(B, t - 14); g.save(); g.clip(path(B)); fill(g, M[2], [[0, 0], [1000, 0], [620, 700], [0, 1400]]); g.restore(); fill(g, M[5], inset(C, -5)); const W = cut(g, C, 9, M, true);
  g.save(); g.clip(path(W)); paint(g, id, 1.02, 146); fill(g, 'rgba(14,8,22,.5)', [[0, 985], [330, 1035], [670, 1035], [1000, 985], [1000, 1300], [0, 1300]]); fill(g, 'rgba(14,8,22,.42)', [[0, 1086], [1000, 1086], [1000, 1300], [0, 1300]]); g.strokeStyle = 'rgba(14,6,18,.42)'; g.lineWidth = 20; g.lineJoin = 'miter'; g.stroke(path(W)); g.restore();
  if (hero) { for (const f of [p => p, mir]) { const l = f !== mir, q = f([[24, 346], [132, 238], [286, 238], [250, 286], [158, 286], [72, 372], [72, 494], [24, 544]]); fill(g, M[5], inset(q, -5)); fill(g, M[l ? 1 : 2], q); cut(g, q, 9, M); }
    const K = [[500, 196], [580, 246], [556, 304], [500, 338], [444, 304], [420, 246]]; fill(g, 'rgba(10,6,14,.45)', K.map(([x, y]) => [x + 3, y + 12])); fill(g, M[5], inset(K, -4)); const q = cut(g, K, 14, M); fill(g, M[3], q); const j = inset(q, 5); fill(g, m.fx[2], j); cut(g, j, 14, [m.fx[1], m.fx[0], m.fx[2], m.enamel, m.deep, m.deep]);
    if (o.evolved) for (const f of [p => p, mir]) { const l = f !== mir; for (const [A, a] of [[[[412, 222], [240, 222], [186, 278], [322, 296], [404, 282]], 1], [[[412, 284], [322, 298], [262, 354], [378, 352], [434, 314]], 2]]) { const q = f(A); fill(g, M[5], inset(q, -7)); fill(g, M[l ? a : a + 1], q); cut(g, q, 8, M); } } }
  const q = r * 1.3 + 4, V = [[380, 1142], [430, 1120], [570, 1120], [620, 1142], [560, 1170], [500, hero ? 1186 : 1178], [440, 1170]]; fill(g, M[5], inset(V, -4)); fill(g, hero ? m.enamel : M[2], V); cut(g, V, 9, M);
  medal(g, TIP, q, sy, r, M, IVORY, '#f3e7cf'); medal(g, HEX, 1000 - q, sy, r, M, RUBY, '#a32a2e');
};
const draw = (g, id, o) => {
  if (o.field) return pawn(g, id, o);
  const d = DEFS[id], type = d.type, hero = type === 'hero', spell = type === 'spell', m = R.MAT[d.nat], M = o.evolved ? GLOW : hero ? GOLD : IRON[d.nat], { py, ph, sy, r } = P.spot(type, o), low = o.field ? 1330 : py;
  const A = P.rim(type), side = hero ? 80 : spell ? 84 : 70;
  // 1 몸체와 바깥 깎은 면
  fill(g, M[5], A); const B = cut(g, inset(A, 3), 11, M), sh = g.createLinearGradient(0, 0, 420, 1400); sh.addColorStop(0, M[2]); sh.addColorStop(.55, M[3]); sh.addColorStop(1, M[4]); fill(g, sh, B);
  // 2 귀퉁이와 옆 기둥의 꺾인 면
  if (hero) { for (const [a, b, pts] of [[1, 3, [[446, 44], [140, 44], [40, 144], [40, 330], [80, 300], [80, 186], [186, 80], [404, 80]]], [2, 4, [[40, 330], [80, 300], [80, 560], [56, 600], [40, 560]]], [3, 4, [[40, 560], [56, 600], [80, 560], [80, low], [40, low]]]]) { fill(g, M[a], pts); fill(g, M[b], mir(pts)); } fill(g, M[0], [[140, 44], [40, 144], [40, 156], [146, 52], [430, 52], [446, 44]]); fill(g, M[2], mir([[140, 44], [40, 144], [40, 150], [143, 50], [430, 50], [446, 44]])); }
  else if (spell) { for (const [a, b, pts] of [[1, 4, [[309, 38], [40, 243], [84, 268], [330, 80]]], [2, 3, [[40, 243], [40, 420], [84, 380], [84, 268]]], [3, 4, [[40, 420], [84, 380], [84, low], [40, low]]]]) { fill(g, M[a], pts); fill(g, M[b], mir(pts)); } fill(g, M[2], [[309, 38], [691, 38], [670, 80], [330, 80]]); fill(g, M[1], [[309, 38], [560, 38], [520, 80], [330, 80]]); }
  else { for (const [a, b, pts] of [[1, 4, [[118, 42], [40, 120], [70, 150], [148, 70]]], [2, 3, [[40, 120], [40, 300], [70, 270], [70, 150]]], [2, 4, [[40, 300], [70, 270], [70, 640], [40, 690]]], [3, 4, [[40, 690], [70, 640], [70, low], [40, low]]]]) { fill(g, M[a], pts); fill(g, M[b], mir(pts)); } fill(g, M[2], [[118, 42], [882, 42], [852, 70], [148, 70]]); fill(g, M[1], [[118, 42], [610, 42], [580, 70], [148, 70]]); }
  // 3 그림 창
  const W = both(hero ? [[500, 124], [446, 104], [404, 80], [196, 80], [80, 196], [80, low]] : spell ? [[500, 80], [332, 80], [84, 270], [84, low]] : [[500, 70], [158, 70], [70, 158], [70, low]]);
  fill(g, M[5], inset(W, -7)); g.save(); g.clip(path(W)); paint(g, id, ...(o.field ? [1.14, -10] : o.full ? (o.small ? [.765, 44] : [.86, 42]) : o.hand ? [.94, 30] : [1, 40])); g.restore();
  const w = cut(g, W, 8, M, true); g.save(); g.clip(path(w)); g.strokeStyle = 'rgba(18,8,20,.34)'; g.lineWidth = 26; g.lineJoin = 'miter'; g.stroke(path(w)); g.restore();
  // 4 설명을 받치는 판과 명판
  if (!o.field) {
    const y = py, h = ph / 2, X = side - 14, base = [[X, y], [1000 - X, y], [1000 - X, 1268], [1000 - X - 74, 1342], [X + 74, 1342], [X, 1268]]; fill(g, M[5], inset(base, -5)); const c = cut(g, base, 9, M, true); fill(g, m.deep, c); g.save(); g.clip(path(c));
    fill(g, 'rgba(8,5,14,.38)', [[0, y], [1000, y], [1000, 1400], [0, 1400]]); fill(g, 'rgba(255,236,214,.045)', [[0, y], [620, y], [330, 1400], [0, 1400]]); fill(g, 'rgba(8,5,14,.22)', [[1000, 1000], [1000, 1400], [560, 1400]]); g.restore();
    if (!o.full && !o.hand && !spell && !hero && !d.kw.some(x => ICONS[x])) { const e = [[-50, 0], [0, -24], [50, 0], [0, 24]] /* 키워드가 없는 유닛의 빈자리. 영웅은 이 자리에 앞/뒤 표식이 온다 */, z = e.map(([a, b]) => [500 + a, sy - 6 + b]); fill(g, M[5], inset(z, -5)); fill(g, M[3], z); cut(g, z, 7, M); }
    const N = [[24, y], [64, y - h], [936, y - h], [976, y], [936, y + h], [64, y + h]], n1 = inset(N, 3); fill(g, 'rgba(10,6,14,.45)', N.map(([a, b]) => [a, b + 13])); fill(g, M[5], N); const n2 = cut(g, n1, 8, M); fill(g, M[3], n2); const n3 = cut(g, inset(n2, 3), 5, M, true); fill(g, m.deep, n3); g.save(); g.clip(path(n3)); fill(g, m.enamel, [[0, y - h], [1000, y - h], [1000, y], [0, y]]); fill(g, 'rgba(12,8,18,.34)', [[0, y - h], [1000, y - h], [1000, y + h], [0, y + h]]); fill(g, 'rgba(255,240,220,.07)', [[0, y - h], [700, y - h], [640, y], [0, y]]); g.restore();
    // 명판을 기둥에 무는 걸쇠
    for (const f of [p => p, mir]) { const L = f([[6, y - 34], [44, y - h - 26], [92, y - h - 8], [70, y], [92, y + h + 8], [44, y + h + 26], [6, y + 34]]); fill(g, M[5], inset(L, -3)); const q = cut(g, L, 10, M); fill(g, f === mir ? M[3] : M[2], q); } stud(g, 42, y, 17, hero ? RUBY : M); stud(g, 958, y, 17, hero ? RUBY : M);
  }
  // 5 이마 장식과 아래 쐐기
  if (hero) { const K = [[500, 2], [574, 58], [548, 116], [500, 148], [452, 116], [426, 58]]; fill(g, 'rgba(10,6,14,.4)', K.map(([x, y]) => [x + 3, y + 12])); fill(g, M[5], inset(K, -3)); const q = cut(g, K, 13, M); fill(g, M[3], q); const j = inset(q, 5); fill(g, m.fx[2], j); cut(g, j, 13, [m.fx[1], m.fx[0], m.fx[2], m.enamel, m.deep, m.deep]);
    if (o.evolved) for (const f of [p => p, mir]) { /* 진화한 영웅의 표식: 이마 보석 양옆으로 펼친 깃 두 장씩. 빛나지 않고 판에 내려놓아도 남는다 */ const l = f !== mir; for (const [A, a, b] of [[[[418, 40], [250, 40], [196, 96], [330, 112], [410, 98]], 1, 3], [[[418, 98], [330, 112], [270, 168], [384, 166], [440, 128]], 2, 4]]) { const q = f(A); fill(g, M[5], inset(q, -7)); fill(g, M[l ? a : a + 1], q); fill(g, M[l ? a + 1 : b], f([A[0], A[2], A[3], A[4]].slice(1).concat([[(A[0][0] + A[4][0]) / 2, (A[0][1] + A[4][1]) / 2]]))); } } }
  if (!spell) { const y = 1374, L = o.field ? 300 : 360, V = [[L, y - 8], [L + 60, y - 40], [1000 - L - 60, y - 40], [1000 - L, y - 8], [560, y + 4], [500, y + (hero ? 23 : 17)], [440, y + 4]]; fill(g, M[5], inset(V, -3)); const q = cut(g, V, 9, M); fill(g, M[3], q); }
  else stud(g, 500, 1352, 20, M);
  // 6 비용 받침
  if (!hero && !o.field) { const c = o.full ? 104 : 118; medal(g, OCT, c * 1.32, c * 1.32, c, M, SAPH, '#152a57'); }
  // 7 능력치 받침
  if (!spell) { const q = r * 1.3 + 4, hx = o.hx ?? 1000 - q; if (o.hx === undefined) for (const f of [p => p, mir]) { const L = f([[q, sy + r * .1], [q + r * 1.5, sy + r * .62], [q + r * 1.9, Math.min(1368, sy + r * 1.22)], [q, Math.min(1376, sy + r * 1.3)]]); fill(g, M[5], inset(L, -3)); const k = cut(g, L, 9, M); fill(g, f === mir ? M[4] : M[3], k); } medal(g, TIP, q, sy, r, M, IVORY, '#f3e7cf'); medal(g, HEX, hx, sy, r, M, RUBY, '#a32a2e'); }
};
/* ---------- 바탕(그림과 틀)은 같은 크기끼리 나눠 쓴다 ---------- */
const bases = new Map();
const base = (id, o, w) => { const k = [id, w, o.field ? 'f' : o.full ? 'u' : o.hand ? 'h' : 'c', o.small && o.full ? 1 : 0, o.evolved ? 1 : 0, o.hx ?? ''].join(); let c = bases.get(k); if (c) { bases.delete(k); bases.set(k, c); return c; } c = R.canvas(w, Math.round(w * 1.4)); const g = c.getContext('2d'); g.setTransform(w / 1000, 0, 0, w / 1000, 0, 0); draw(g, id, o); bases.set(k, c); let px = 0; for (const v of bases.values()) px += v.width * v.height; for (const [q, v] of bases) { if (px < 9e6 || bases.size < 3) break; px -= v.width * v.height; v.width = 0; bases.delete(q); } return c; };
/** 가공 지도. 왼쪽 반은 재질, 오른쪽 반은 면의 방향. 그림과 같은 자리에 겹친다 */
P.map = (id, o, w) => { const c = R.canvas(w * 2, Math.round(w * 1.4)), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, c.height); g.fillStyle = 'rgb(128,128,128)'; g.fillRect(w, 0, w, c.height); try { for (map = 1; map < 3; map++) { g.save(); g.beginPath(); g.rect((map - 1) * w, 0, w, c.height); g.clip(); g.translate((map - 1) * w, 0); g.scale(w / 1000, w / 1000); draw(g, id, o); g.restore(); } } finally { map = 0; } return c; };
/** 뒷면. 모든 세력이 같이 쓰므로 특정 색을 내세우지 않는다: 남빛 색면 위의 황동 테와 상아빛 육각 보석 */
/** 카드 뒷면. field는 판 위에 놓인 카드와 같은 모양(덱 더미) */
P.back = (c, field) => {
  const g = c.getContext('2d'), M = ['#d5e2ee', '#91a7bd', '#566c84', '#3c5067', '#293a4d', '#141d28']; g.setTransform(c.width / 1000, 0, 0, c.width / 1000, 0, 0); g.lineJoin = 'round';
  const face = (col, pts) => { g.fillStyle = g.strokeStyle = col; g.lineWidth = 1.2; const q = path(pts); g.fill(q); g.stroke(q); }, A = P.rim('unit', field), sq = p => field ? p.map(([x, y]) => [x, 700 + (y - 700) * .72]) : p; fill(g, M[5], A); const B = cut(g, inset(A, 3), 13, M); fill(g, M[3], B); const G = inset(B, 30); fill(g, M[5], inset(G, -5)); const F = cut(g, G, 9, GOLD); fill(g, '#16263a', F);
  g.save(); g.clip(path(F)); const o = [500, 700], N = [500, 60], S = [500, 1350], W = [150, 700], E = [850, 700]; // 네 귀 색면과 가운데 큰 마름모
  for (const [col, p] of [['#27405d', [[0, 0], N, W, [0, 700]]], ['#1f3550', [[1000, 0], N, E, [1000, 700]]], ['#192c43', [[0, 1400], S, W, [0, 700]]], ['#122133', [[1000, 1400], S, E, [1000, 700]]], ['#416487', [N, W, o]], ['#325070', [N, E, o]], ['#2a4562', [S, W, o]], ['#1e344d', [S, E, o]], ['#5a80a4', [N, [320, 380], [500, 700]]], ['#16283c', [S, [690, 1010], [500, 700]]]]) face(col, sq(p));
  g.restore(); const H = at(HEX, 500, 700, field ? 250 : 236); fill(g, M[5], inset(H, -7)); const K = cut(g, H, 26, GOLD), J = inset(K, 4), I = at(HEX, 500, 700, field ? 168 : 96); fill(g, GOLD[5], K); J.forEach((p, i) => { const j = (i + 1) % 6; face(['#cbb696', '#9a8169', '#7d6757', '#a58c70', '#dccbab', '#f4e8cc'][i], [p, J[j], I[j], I[i]]); }); face('#e6d6b6', I); face('#f8efd8', [I[5], I[0], I[1], [500, 700]]); face('#cfbd9d', [I[3], I[2], [500, 700]]);
  for (const y of field ? [312, 1088] : [176, 1236]) { const d = [[500, y - 34], [522, y], [500, y + 34], [478, y]]; fill(g, GOLD[5], inset(d, -4)); face(GOLD[1], [d[0], d[3], d[2]]); face(GOLD[3], [d[0], d[1], d[2]]); }
};
/** 카드 한 장: 바탕 위에 이름, 효과, 숫자를 얹는다. o: {atk, hp, max, cost, kw, n, field, full, hand, small, evolved, mark}. full이면 효과 글까지, small은 화면에서 작게 보이는 카드, hand는 손에 든 카드가 옆 카드에 가려지지 않고 보이는 폭(0~1) */
/** 영웅의 능력이 켜지는 자리를 적는 표식. 막대 둘은 위가 유닛 줄, 아래가 영웅 자리이고, 찬 쪽이 켜지는 자리다. off면 지금은 꺼져 있다는 뜻으로 속을 비우고 사선을 긋는다 */
const seatMark = (g, x, y, s, back, ink, off, word = back ? '뒤' : '앞') => {
  const w = s * .92, h = s * .3, gp = s * .16, W = s * .92 + s * .34 + s * .92, x0 = x - W / 2; g.lineWidth = s * .1; g.strokeStyle = g.fillStyle = ink;
  [0, 1].forEach(i => { const r = [x0, y - gp / 2 - h + i * (h + gp), w, h]; if ((i === 1) === back && !off) g.fillRect(...r); else g.strokeRect(r[0] + g.lineWidth / 2, r[1] + g.lineWidth / 2, r[2] - g.lineWidth, r[3] - g.lineWidth); });
  if (off) { g.lineWidth = s * .13; g.beginPath(); g.moveTo(x0 - s * .06, y + h + gp); g.lineTo(x0 + w + s * .06, y - h - gp); g.stroke(); }
  T.font(g, 'name', s); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const M = g.measureText(word); g.fillText(word, x0 + w + s * .34, y + (M.actualBoundingBoxAscent - M.actualBoundingBoxDescent) / 2);
};
/** 카드의 갈래(함선)를 적는 표찰의 바탕. 카드 위 한가운데에 놓인다 */
const TAG = '#1f4a7a', plaque = (g, x, y, w, h, M) => { const p = [[x - w - 2, y], [x - w + 1, y - h], [x + w - 1, y - h], [x + w + 2, y], [x + w - 1, y + h], [x - w + 1, y + h]]; fill(g, '#120e1b', inset(p, -.8)); fill(g, M[1], p); fill(g, TAG, inset(p, .9)); };
const tagWord = (g, word, x, y, z, ink = '#fff4de') => { T.font(g, 'name', z); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = ink; const m = g.measureText(word); g.fillText(word, x, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); };
/** 상태 판: [그림표, 글, 글색, 바탕] */
const MARKS = { go1: ['u-swords', '공격 1 남음', '#2a1508', '#f0b45c'], go2: ['u-swords', '공격 2 남음', '#2a1508', '#f0b45c'], done: ['u-hour', '행동 끝', '#d9cfba', '#3a4150'], down: [null, '쓰러짐', '#ffd9cf', '#6b2a24'], swap: [null, '교체', '#fff1e6', '#9e3a2a'] };
P.label = (c, id, o = {}) => {
  const d = DEFS[id], g = c.getContext('2d'), spell = d.type === 'spell', hero = d.type === 'hero', see = !o.field && !o.full && o.hand ? o.hand : 1, { py, ph, sy, r } = P.spot(d.type, o), q = r * 1.3 + 4, hx = !spell && see < .96 ? see * 1000 - q + 6 : undefined;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.drawImage(base(id, { ...o, hx }, c.width), 0, 0); const k = c.width / 100; g.setTransform(k, 0, 0, k, 0, 0); g.textBaseline = 'alphabetic'; g.letterSpacing = '0px';
  if (!o.field) {
    const left = see < .96, [z, L] = T.title(g, d.name, ph * .1 * (o.full ? .65 : .68), left ? see * 100 - 13 : 81, false); T.font(g, 'name', z); g.textAlign = left ? 'left' : 'center'; g.fillStyle = '#fff4de'; const M = g.measureText(L[0]); g.fillText(L[0], left ? 10 : 50, py / 10 + (M.actualBoundingBoxAscent - M.actualBoundingBoxDescent) / 2 - z * .05);
    const text = o.full ? Status.text(id, o.evolved) : '', top = (py + ph / 2) / 10 + 2.6; if (hero && see >= .96) { /* 어디에 서야 켜지는지. 큰 카드와 작은 카드 모두 두 숫자 사이 같은 자리 */ seatMark(g, 50, sy / 10 + (o.full ? .5 : -1), o.full ? 8.6 : 14, d.side === 'back', '#ffdf9e'); }
    if (text) T.effect(g, text, 50, top, spell ? 130 : sy / 10 - r * .115, 79, o.small ? 8 : 6.7);
    if (!hero) { const n = o.cost ?? d.cost, a = (o.full ? 104 : 118) * .132; T.numeral(g, n, a, a, (o.full ? 104 : 118) * .142, n < d.cost ? '#b4f0a8' : n > d.cost ? '#ffb3a3' : '#fff8e8'); }
    if (o.n && o.cap) { /* 더 넣을 수 없는 카드. 흐리게 하지 않고 글로 적는다 */ const p = [[47, 7.4], [49.5, 4.4], [94, 4.4], [96.4, 7.4], [96.4, 18.6], [94, 21.6], [49.5, 21.6], [47, 18.6]]; fill(g, '#f3cc6b', p); fill(g, '#241a2a', inset(p, 1.3)); T.numeral(g, '×' + o.n, 57.5, 13, 12.5, '#ffdf9e'); T.font(g, 'name', 11.5); g.textAlign = 'left'; g.fillStyle = '#ffdf9e'; g.fillText('최대', 67.5, 17.1); }
    else if (o.n) { fill(g, '#241a2a', [[71, 7], [73.5, 4.4], [94, 4.4], [96.4, 7], [96.4, 18.6], [94, 21], [73.5, 21], [71, 18.6]]); fill(g, R.PAPER, [[72.4, 7.4], [74.2, 5.8], [93.4, 5.8], [95, 7.4], [95, 18], [93.4, 19.6], [74.2, 19.6], [72.4, 18]]); T.numeral(g, '×' + o.n, 83.7, 12.8, 13, R.INK); }
  }
  if (!spell) { const a = o.atk ?? d.atk, h = o.hp ?? d.hp, x = o.max ?? d.hp, z = r * (o.field ? .186 : .154); T.numeral(g, a, q / 10, sy / 10 + r * .003, z, a > d.atk ? '#2c6f39' : a < d.atk ? '#a3301f' : '#241a2a'); T.numeral(g, h, (hx ?? 1000 - q) / 10, sy / 10, z, h < x ? R.HURT : x > d.hp ? '#c9efb9' : '#fff6e6'); }
  if (o.mark) { // 카드의 지금 상태. 아래 두 능력치 사이(손패 고르기는 그림 한가운데)에 그림표와 글로 적는다
    const [ic, word, ink, bg] = MARKS[o.mark], big = o.mark === 'swap', down = o.mark === 'down', s = 13.5, y = big ? 44 : down ? 66 : sy / 10 - r * .19, two = o.mark === 'go2', w = big ? 28 : down ? 41 : two ? 17 : 13, h = big ? 11.5 : down ? 15.5 : 8.8, p = [[50 - w, y], [50 - w + 4.5, y - h], [50 + w - 4.5, y - h], [50 + w, y], [50 + w - 4.5, y + h], [50 - w + 4.5, y + h]]; fill(g, '#120e1b', p); fill(g, bg, inset(p, 1));
    g.fillStyle = ink; if (big || !ic) { T.font(g, 'name', big ? 13.5 : 22); g.textAlign = 'center'; const M = g.measureText(word); g.fillText(word, 50, y + (M.actualBoundingBoxAscent - M.actualBoundingBoxDescent) / 2); } else for (const i of two ? [-7.2, 7.2] : [0]) R.drawIcon(g, ic, 50 + i, y, two ? 12.5 : s);
  }
  const kw = o.dead ? [] : (o.kw || d.kw).filter(x => ICONS[x]); if (hero && o.field && !o.dead) { /* 판 위의 영웅: 능력이 켜지는 자리. 켜졌으면 상아색으로 찬 판, 꺼졌으면 어두운 판에 사선 */ const on = o.lit !== false, word = d.side === 'back' ? '뒤' : '앞', s = 19, lw = s + 7, rw = o.grow ? (T.font(g, 'name', s), g.measureText(o.grow).width + 9) : 0, w = o.grow ? (lw + rw) / 2 : 25, h = 12, y = 34, p = [[50 - w - 3, y], [50 - w + 1, y - h], [50 + w - 1, y - h], [50 + w + 3, y], [50 + w - 1, y + h], [50 - w + 1, y + h]]; fill(g, '#120e1b', inset(p, -1)); fill(g, on ? GOLD[1] : '#4a4350', p); fill(g, on ? '#fff1d2' : '#1c1524', inset(p, 1)); if (o.grow) { /* 왼쪽 칸은 자리, 오른쪽 칸은 진화까지 온 만큼 */ const m = 50 - w + lw; fill(g, on ? '#e3b45c' : '#3d3450', [[m, y - h + 1], [50 + w - 1.6, y - h + 1], [50 + w + 1.8, y], [50 + w - 1.6, y + h - 1], [m, y + h - 1]]); if (!on) fill(g, '#8e3f45', [[50 - w + 1, y + h - 2.6], [50 - w + 3, y + h - 1], [m, y - h + 2.6], [m, y - h + 1], [m - 2, y - h + 1]]); tagWord(g, word, 50 - w + lw / 2, y, s, on ? '#2a1c12' : '#efe4d0'); tagWord(g, o.grow, m + rw / 2 - 1, y, s, on ? '#2a1c12' : '#efe4d0'); } else seatMark(g, 50, y, 16.5, d.side === 'back', on ? '#2a1c12' : '#a79db0', !on); }
  if (d.tag && !o.dead) { /* 함선. 판에서는 키워드와 한 줄에 놓아 그림을 덜 가린다 */ const M = IRON[d.nat]; if (o.field) { const s = 15, gp = s * 1.16, z = 15.5; T.font(g, 'name', z); const tw = g.measureText(d.tag).width, w = tw + (kw.length ? kw.length * gp + 3 : 0), y = 32; plaque(g, 50, y, w / 2 + 4, s * .72, M); tagWord(g, d.tag, 50 - w / 2 + tw / 2, y, z); g.fillStyle = '#fff4de'; kw.forEach((x, i) => R.drawIcon(g, x, 50 - w / 2 + tw + 3 + gp * (i + .5), y, s)); return; } const z = o.full ? 8.6 : 11.5; T.font(g, 'name', z); const w = g.measureText(d.tag).width / 2 + z * .42, x = see < .96 ? Math.min(50, Math.max(33 + w, see * 100 - w - 4)) : 50, y = o.n && o.cap ? 31 : o.full ? 8 : 9.5; plaque(g, x, y, w, z * .74, M); tagWord(g, d.tag, x, y, z); }
  if (kw.length && !(hero && !o.field) && !(o.full && (spell || hero)) && see >= .96) { const s = o.field ? 15 : o.full ? 8.4 : 11, gp = s * 1.16, w = kw.length * gp + s * .5, y = o.field ? (hero ? 54 : 32) : sy / 10 + (o.field ? 0 : o.full ? 0 : -1); if (o.field) { const h = s * .72, p = [[50 - w / 2 - 2, y], [50 - w / 2 + 1, y - h], [50 + w / 2 - 1, y - h], [50 + w / 2 + 2, y], [50 + w / 2 - 1, y + h], [50 - w / 2 + 1, y + h]]; fill(g, (hero ? GOLD : IRON[d.nat])[1], p); fill(g, '#1c1524', inset(p, .8)); } kw.forEach((x, i) => { g.fillStyle = o.field ? '#fff4de' : R.DIM; R.drawIcon(g, x, 50 + (i - (kw.length - 1) / 2) * gp, y, s); }); }
};
}
