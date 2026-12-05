// PROTOTYPE - NOT FOR PRODUCTION
// Question: 휴대폰 화면에서 촘촘한 세계지도와 프로빈스 운영, 전선 전쟁을 끊김 없이 실시간으로 즐길 수 있을까?
// Date: 2026-12-05
// 지도 데이터 생성기 (게임은 결과물 data/map.js만 읽는다). 개발용, 한 번 돌린다:
//   NODE_PATH=<world-atlas, topojson-client가 있는 node_modules> node tools/build-map.cjs
// Natural Earth(퍼블릭 도메인) 국경을 등장방형 래스터로 칠하고, 1800년 소유권 구역 안에서
// 씨앗점을 키워 프로빈스를 만든다.
'use strict';
const fs = require('fs');
const path = require('path');
const topo = require('topojson-client');
const atlas = require('world-atlas/countries-50m.json');
const { RULES, popDensity, provDensity, cities } = require('./geo.cjs');
const NATIONS = require('../data/nations.js').list;

const K = 9, LON0 = -180, LAT0 = 83, LATMIN = -56;
const W = 360 * K, H = Math.round((LAT0 - LATMIN) * K);
const toX = lon => (lon - LON0) * K, toY = lat => (LAT0 - lat) * K;
const lonOf = x => (x + 0.5) / K + LON0, latOf = y => LAT0 - (y + 0.5) / K;
let seed = 1800;
function rng() { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), seed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const NAT = Object.fromEntries(NATIONS.map((n, i) => [n.id, i]));

// ---- 1. 나라별 래스터 ----
const feats = topo.feature(atlas, atlas.objects.countries).features.filter(f => f.properties.name !== 'Antarctica');
const ctry = new Uint8Array(W * H).fill(255);
function fillPolygon(rings, idx) {
  const edges = [];
  for (const ring of rings) for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i], b = ring[i + 1];
    if (Math.abs(a[0] - b[0]) > 180) continue;
    edges.push([toX(a[0]), toY(a[1]), toX(b[0]), toY(b[1])]);
  }
  let y0 = H, y1 = 0;
  for (const e of edges) { y0 = Math.min(y0, e[1], e[3]); y1 = Math.max(y1, e[1], e[3]); }
  y0 = Math.max(0, Math.floor(y0)); y1 = Math.min(H - 1, Math.ceil(y1));
  const xs = [];
  for (let y = y0; y <= y1; y++) {
    const cy = y + 0.5; xs.length = 0;
    for (const e of edges) {
      if ((e[1] <= cy && e[3] > cy) || (e[3] <= cy && e[1] > cy)) xs.push(e[0] + (cy - e[1]) / (e[3] - e[1]) * (e[2] - e[0]));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const a = Math.max(0, Math.round(xs[i])), b = Math.min(W - 1, Math.round(xs[i + 1]) - 1);
      for (let x = a; x <= b; x++) ctry[y * W + x] = idx;
    }
  }
}
feats.forEach((f, i) => {
  const g = f.geometry; if (!g) return;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  for (const p of polys) fillPolygon(p, i);
});
console.log('raster', W, H);

// ---- 2. 1800년 소유권 (픽셀마다) ----
const UNOWNED = 0xFFFF;
const owner = new Uint16Array(W * H).fill(UNOWNED);
const missing = new Set();
feats.forEach((f, i) => { if (!(f.properties.name in RULES)) missing.add(f.properties.name); });
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, c = ctry[i]; if (c === 255) continue;
  const rule = RULES[feats[c].properties.name];
  if (rule === undefined || rule === null) continue;
  if (typeof rule === 'string') { owner[i] = NAT[rule]; continue; }
  const lon = lonOf(x), lat = latOf(y), cl = Math.cos(lat * Math.PI / 180);
  let best = null, bd = 1e9;
  for (const a of rule.a) { const dx = (a[1] - lon) * cl, dy = a[2] - lat, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = a; } }
  let nat = best[0];
  if (best[3] !== undefined && Math.sqrt(bd) > best[3]) nat = rule.f;
  if (nat) owner[i] = NAT[nat];
}
console.log('unruled countries (unowned):', [...missing].join(', '));
const zone = i => owner[i] !== UNOWNED ? owner[i] : 1000 + ctry[i];

// ---- 3. 씨앗점 ----
const seeds = []; // [x, y]
const GRID = 8, gw = Math.ceil(W / GRID), gh = Math.ceil(H / GRID), grid = Array.from({ length: gw * gh }, () => []);
const R0 = +(process.env.R0 || 30);
function radiusAt(x, y) { return R0 / Math.sqrt(provDensity(lonOf(x), latOf(y))); }
function canPlace(x, y, r) {
  const gx = Math.floor(x / GRID), gy = Math.floor(y / GRID), s = Math.ceil(r / GRID) + 1;
  for (let j = gy - s; j <= gy + s; j++) for (let i = gx - s; i <= gx + s; i++) {
    if (j < 0 || j >= gh) continue; const ii = (i + gw) % gw;
    for (const k of grid[j * gw + ii]) {
      let dx = Math.abs(seeds[k][0] - x); dx = Math.min(dx, W - dx); const dy = seeds[k][1] - y;
      const rr = Math.min(r, radiusAt(seeds[k][0], seeds[k][1]));
      if (dx * dx + dy * dy < rr * rr) return false;
    }
  }
  return true;
}
function place(x, y) { seeds.push([x, y]); grid[Math.floor(y / GRID) * gw + Math.floor(x / GRID)].push(seeds.length - 1); }
// 수도는 반드시 씨앗 (작은 나라도 프로빈스를 갖게)
for (const n of NATIONS) {
  if (n.dormant) continue;
  let x = Math.round(toX(n.cap[0])), y = Math.round(toY(n.cap[1]));
  // 수도 픽셀이 바다면 가장 가까운 자기 땅
  let found = null;
  for (let r = 0; r < 25 && !found; r++) for (let dy = -r; dy <= r && !found; dy++) for (let dx = -r; dx <= r; dx++) {
    const xx = (x + dx + W) % W, yy = y + dy; if (yy < 0 || yy >= H) continue;
    if (owner[yy * W + xx] === NAT[n.id]) { found = [xx, yy]; break; }
  }
  if (found) place(found[0], found[1]); else console.log('no land for capital', n.id);
}
// 땅 위에 흩뿌린 후보를 순서대로 받아들인다
const cand = [];
for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x += 3) { const xx = x + Math.floor(rng() * 3), yy = Math.min(H - 1, y + Math.floor(rng() * 3)); if (ctry[yy * W + xx] !== 255) cand.push([xx, yy, rng()]); }
cand.sort((a, b) => a[2] - b[2]);
for (const c of cand) if (canPlace(c[0], c[1], radiusAt(c[0], c[1]))) place(c[0], c[1]);
console.log('seeds', seeds.length);

// ---- 4. 구역 안에서 씨앗을 키운다 (울퉁불퉁한 경계: 잡음 비용) ----
const pid = new Int32Array(W * H).fill(-1);
function vnoise(x, y, s) { // 값 잡음
  const h = (i, j) => { let n = (i * 374761393 + j * 668265263) ^ 1800; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const fx = x / s, fy = y / s, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
// 정수 비용 버킷 큐
function grow(seedList) {
  const dist = new Int32Array(W * H).fill(0x7fffffff);
  const buckets = new Map(); let cur = 0, count = 0;
  const push = (i, d) => { let b = buckets.get(d); if (!b) { b = []; buckets.set(d, b); } b.push(i); count++; };
  for (const [s, idx] of seedList) { if (pid[s] !== -1 && pid[s] !== idx) continue; dist[s] = 0; pid[s] = idx; push(s, 0); }
  const N8 = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];
  while (count > 0) {
    const b = buckets.get(cur); if (!b || b.length === 0) { buckets.delete(cur); cur++; continue; }
    const i = b.pop(); count--; if (dist[i] < cur) continue;
    const x = i % W, y = (i / W) | 0, z = zone(i);
    for (const [dx, dy, c] of N8) {
      const yy = y + dy; if (yy < 0 || yy >= H) continue; const xx = (x + dx + W) % W, j = yy * W + xx;
      if (ctry[j] === 255 || zone(j) !== z) continue;
      if (pid[j] !== -1 && dist[j] === 0x7fffffff) continue; // 이미 다른 성장에서 확정
      const nd = cur + c + Math.floor(vnoise(xx, yy, 14) * 22);
      if (nd < dist[j]) { dist[j] = nd; pid[j] = pid[i]; push(j, nd); }
    }
  }
}
grow(seeds.map((s, k) => [s[1] * W + s[0], k]));
// 씨앗 없는 구역 덩어리: 크면 새 프로빈스, 작으면 이웃에 흡수
const MINAREA = 18;
{
  const seen = new Uint8Array(W * H); const extra = [];
  for (let i = 0; i < W * H; i++) {
    if (ctry[i] === 255 || pid[i] !== -1 || seen[i]) continue;
    const comp = [i]; seen[i] = 1; const z = zone(i);
    for (let k = 0; k < comp.length; k++) {
      const p = comp[k], x = p % W, y = (p / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const yy = y + dy; if (yy < 0 || yy >= H) continue; const j = yy * W + (x + dx + W) % W;
        if (!seen[j] && ctry[j] !== 255 && pid[j] === -1 && zone(j) === z) { seen[j] = 1; comp.push(j); }
      }
    }
    if (comp.length >= MINAREA) {
      // 큰 덩어리는 크기에 맞게 여러 씨앗
      const want = Math.max(1, Math.round(comp.length / 900));
      for (let s = 0; s < want; s++) { const p = comp[Math.floor(rng() * comp.length)]; seeds.push([p % W, (p / W) | 0]); extra.push([p, seeds.length - 1]); }
    }
  }
  grow(extra);
  // 남은 조각: 맞닿은 프로빈스에 흡수 (반복 팽창), 그래도 고립된 섬 조각은 바다로
  for (let pass = 0; pass < 40; pass++) {
    let changed = 0;
    for (let i = 0; i < W * H; i++) {
      if (ctry[i] === 255 || pid[i] !== -1) continue;
      const x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const yy = y + dy; if (yy < 0 || yy >= H) continue; const j = yy * W + (x + dx + W) % W;
        if (pid[j] >= 0) { pid[i] = pid[j]; changed++; break; }
      }
    }
    if (!changed) break;
  }
  for (let i = 0; i < W * H; i++) if (ctry[i] !== 255 && pid[i] === -1) ctry[i] = 255;
}

// ---- 5. 프로빈스 정리: 너무 작은 것은 같은 주인 이웃에 합친다 ----
function stats() {
  const n = seeds.length, area = new Int32Array(n);
  for (let i = 0; i < W * H; i++) if (pid[i] >= 0) area[pid[i]]++;
  return area;
}
{
  const area = stats();
  const remap = new Int32Array(seeds.length).map((_, i) => i);
  for (let p = 0; p < seeds.length; p++) {
    if (area[p] === 0 || area[p] >= MINAREA) continue;
    // 가장 많이 맞닿은 같은 구역 이웃 → 없으면 아무 이웃
    const border = new Map();
    for (let i = 0; i < W * H; i++) {
      if (pid[i] !== p) continue; const x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const yy = y + dy; if (yy < 0 || yy >= H) continue; const j = yy * W + (x + dx + W) % W;
        const q = pid[j]; if (q >= 0 && q !== p) border.set(q, (border.get(q) || 0) + (zone(j) === zone(i) ? 100 : 1));
      }
    }
    let best = -1, bv = 0; for (const [q, v] of border) if (v > bv) { bv = v; best = q; }
    if (best >= 0 && bv >= 100) { remap[p] = best; for (let i = 0; i < W * H; i++) if (pid[i] === p) pid[i] = best; area[best] += area[p]; area[p] = 0; }
  }
}
// 번호를 빈틈없이 다시 매긴다
const area0 = stats();
const newId = new Int32Array(seeds.length).fill(-1); let NP = 0;
for (let p = 0; p < seeds.length; p++) if (area0[p] > 0) newId[p] = NP++;
for (let i = 0; i < W * H; i++) if (pid[i] >= 0) pid[i] = newId[pid[i]];
console.log('provinces', NP);

// ---- 6. 프로빈스 정보 ----
const P = Array.from({ length: NP }, () => ({ area: 0, sx: 0, sy: 0, pop: 0, owner: UNOWNED, coastal: 0, nb: new Set(), sea: new Set(), x0: W, y0: H, x1: 0, y1: 0, refx: -1 }));
const ownCount = Array.from({ length: NP }, () => new Map());
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, p = pid[i]; if (p < 0) continue; const o = P[p];
  if (o.refx < 0) o.refx = x;
  let dx = x - o.refx; if (dx > W / 2) dx -= W; if (dx < -W / 2) dx += W; // 날짜변경선을 걸친 프로빈스
  o.area++; o.sx += o.refx + dx; o.sy += y;
  const lat = latOf(y), km2 = (111.32 / K) * (111.32 / K) * Math.cos(lat * Math.PI / 180);
  o.pop += popDensity(lonOf(x), lat) * km2;
  ownCount[p].set(owner[i], (ownCount[p].get(owner[i]) || 0) + 1);
  o.x0 = Math.min(o.x0, x); o.y0 = Math.min(o.y0, y); o.x1 = Math.max(o.x1, x); o.y1 = Math.max(o.y1, y);
  for (const [ddx, ddy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const yy = y + ddy; if (yy < 0 || yy >= H) continue; const j = yy * W + (x + ddx + W) % W;
    const q = pid[j]; if (q < 0) o.coastal = 1; else if (q !== p) o.nb.add(q);
  }
}
P.forEach((o, p) => { let b = UNOWNED, bv = -1; for (const [k, v] of ownCount[p]) if (v > bv) { bv = v; b = k; } o.owner = b; });
// 해협: 해안 픽셀에서 반경 안의 다른 프로빈스
const SR = 11;
for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
  const i = y * W + x, p = pid[i]; if (p < 0 || !P[p].coastal) continue;
  let coast = false;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const yy = y + dy; if (yy >= 0 && yy < H && pid[yy * W + (x + dx + W) % W] < 0) coast = true; }
  if (!coast) continue;
  for (let dy = -SR; dy <= SR; dy += 2) for (let dx = -SR; dx <= SR; dx += 2) {
    if (dx * dx + dy * dy > SR * SR) continue; const yy = y + dy; if (yy < 0 || yy >= H) continue;
    const q = pid[yy * W + (x + dx + W) % W];
    if (q >= 0 && q !== p && !P[p].nb.has(q)) { P[p].sea.add(q); P[q].sea.add(p); }
  }
}

// ---- 7. 이름 ----
const C = cities();
const used = new Map();
const DIRS = ['북부', '북동부', '동부', '남동부', '남부', '남서부', '서부', '북서부'];
const lab = P.map((o, p) => {
  // 무게중심에 가장 가까운, 그 프로빈스 안의 픽셀
  let cx = o.sx / o.area, cy = o.sy / o.area; cx = ((cx % W) + W) % W;
  let best = -1, bd = 1e18;
  for (let y = o.y0; y <= o.y1; y++) for (let x = o.x0; x <= o.x1; x++) {
    if (pid[y * W + x] !== p) continue; let dx = Math.abs(x - cx); dx = Math.min(dx, W - dx); const d = dx * dx + (y - cy) * (y - cy);
    if (d < bd) { bd = d; best = y * W + x; }
  }
  if (o.x1 - o.x0 > W / 2) { // 날짜변경선 프로빈스: 아무 픽셀이나
    for (let i = 0; i < W * H && best < 0; i++) if (pid[i] === p) best = i;
  }
  return [best % W, (best / W) | 0];
});
const names = P.map((o, p) => {
  let inside = null;
  for (const c of C) { const x = Math.floor(toX(c.lon)), y = Math.floor(toY(c.lat)); if (y >= 0 && y < H && pid[y * W + x] === p && !used.has(c.name)) { inside = c.name; break; } }
  if (inside) { used.set(inside, 1); return inside; }
  return null;
});
P.forEach((o, p) => {
  if (names[p]) return;
  const [lx, ly] = lab[p], lon = lonOf(lx), lat = latOf(ly), cl = Math.cos(lat * Math.PI / 180);
  let best = null, bd = 1e9;
  for (const c of C) { let dl = Math.abs(c.lon - lon); dl = Math.min(dl, 360 - dl); const d = (dl * cl) ** 2 + (c.lat - lat) ** 2; if (d < bd) { bd = d; best = c; } }
  let dlon = lon - best.lon; if (dlon > 180) dlon -= 360; if (dlon < -180) dlon += 360;
  const ang = Math.atan2(lat - best.lat, dlon * cl); // 0 = 동
  const dir = DIRS[((Math.round((Math.PI / 2 - ang) / (Math.PI / 4)) % 8) + 8) % 8];
  let nm = `${best.name} ${dir}`;
  if (used.has(nm)) { const k = used.get(nm) + 1; used.set(nm, k); nm = `${nm} ${k}`; } else used.set(nm, 1);
  names[p] = nm;
});

// ---- 8. 내보내기 ----
// 래스터: 행마다 (값, 길이) 쌍, 값은 pid+1 (0 = 바다)
const runs = [];
for (let y = 0; y < H; y++) {
  let x = 0;
  while (x < W) { const v = pid[y * W + x] + 1; let n = 1; while (x + n < W && pid[y * W + x + n] + 1 === v && n < 65535) n++; runs.push(v, n); x += n; }
}
const buf = Buffer.from(new Uint16Array(runs).buffer);
const prov = P.map((o, p) => {
  const dens = o.pop / Math.max(1, o.area * 152 * Math.cos(latOf((o.y0 + o.y1) / 2) * Math.PI / 180));
  const dev = Math.max(1, Math.min(8, Math.round(1 + 1.6 * Math.log10(1 + dens))));
  return [lab[p][0], lab[p][1], o.area, Math.round(o.pop / 1000), dev, o.owner === UNOWNED ? -1 : o.owner, o.coastal, names[p], [...o.nb], [...o.sea], o.x0, o.y0, o.x1, o.y1];
});
const out = `// PROTOTYPE - NOT FOR PRODUCTION
// Question: 휴대폰 화면에서 촘촘한 세계지도와 프로빈스 운영, 전선 전쟁을 끊김 없이 실시간으로 즐길 수 있을까?
// Date: 2026-12-05
// 생성 파일: tools/build-map.cjs 가 Natural Earth(퍼블릭 도메인) 국경에서 만든다. 손으로 고치지 말 것.
// prov: [라벨x, 라벨y, 면적px, 인구(천 명), 개발도, 주인(NATIONS 순번, -1 무주지), 해안, 이름, 이웃, 해협이웃, x0, y0, x1, y1]
window.MAPDATA = ${JSON.stringify({ W, H, K, LON0, LAT0, runs: buf.toString('base64'), prov })};
`;
fs.writeFileSync(path.join(__dirname, '../data/map.js'), out);
const pops = {}; prov.forEach(p => { const k = p[5] < 0 ? '무주지' : NATIONS[p[5]].id; pops[k] = (pops[k] || [0, 0]); pops[k][0] += p[3]; pops[k][1]++; });
console.log('bytes', out.length, 'world pop (M)', Math.round(prov.reduce((a, p) => a + p[3], 0) / 1000));
console.log(Object.entries(pops).map(([k, v]) => `${k}:${(v[0] / 1000).toFixed(1)}M/${v[1]}`).join(' '));
