// PROTOTYPE - NOT FOR PRODUCTION
// Question: 휴대폰 화면에서 촘촘한 세계지도와 프로빈스 운영, 전선 전쟁을 끊김 없이 실시간으로 즐길 수 있을까?
// Date: 2026-12-05
// 지도: 래스터 복원, 양피지·수채화 칠, 카메라, 국가 이름, 군대 말, 터치 판정.
'use strict';

let PID = null;          // Int16Array: 픽셀 → 프로빈스 (-1 바다)
let PSTART = null, PPIX = null; // 프로빈스별 픽셀 목록
let MAPC = null, MAPX = null, IMG = null; // 지도 캔버스, 그 컨텍스트, 픽셀 버퍼
let GRAIN = null, WASH = null, CDIST = null;
const DIRTY = new Set(); let DIRTY_ALL = false; let LABELS_DIRTY = true;
let LABELS = [];
const cam = { x: 1650, y: 330, z: 1, tx: null, ty: null, tz: null };
let HITS = [];           // 마지막 그림의 군대 판정 상자

function hexRgb(h) { const v = parseInt(h.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; }
function vnoise2(x, y, s, seedv) {
  const h = (i, j) => { let n = (i * 374761393 + j * 668265263) ^ seedv; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const fx = x / s, fy = y / s, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function initMap() {
  const W = MD.W, H = MD.H;
  // 1. 런 길이 복원
  const bin = atob(MD.runs); const u16 = new Uint16Array(bin.length / 2);
  for (let k = 0; k < u16.length; k++) u16[k] = bin.charCodeAt(2 * k) | (bin.charCodeAt(2 * k + 1) << 8);
  PID = new Int16Array(W * H); let o = 0;
  for (let k = 0; k < u16.length; k += 2) { const v = u16[k] - 1, n = u16[k + 1]; PID.fill(v, o, o + n); o += n; }
  // 2. 프로빈스별 픽셀 목록 (계수 정렬)
  const cnt = new Int32Array(NP + 1);
  for (let i = 0; i < W * H; i++) if (PID[i] >= 0) cnt[PID[i] + 1]++;
  for (let p = 0; p < NP; p++) cnt[p + 1] += cnt[p];
  PSTART = cnt.slice(); PPIX = new Int32Array(cnt[NP]); const fill = cnt.slice();
  for (let i = 0; i < W * H; i++) { const p = PID[i]; if (p >= 0) PPIX[fill[p]++] = i; }
  // 3. 종이 결, 물감 얼룩, 해안 거리
  GRAIN = new Uint8Array(W * H); WASH = new Uint8Array(W * H); CDIST = new Uint8Array(W * H);
  const q = new Int32Array(W * H); let qh = 0, qt = 0;
  for (let i = 0; i < W * H; i++) { if (PID[i] >= 0) { CDIST[i] = 0; q[qt++] = i; } else CDIST[i] = 255; }
  while (qh < qt) {
    const i = q[qh++], d = CDIST[i]; if (d >= 24) continue; const x = i % W, y = (i / W) | 0;
    const nb = [x > 0 ? i - 1 : i + W - 1, x < W - 1 ? i + 1 : i - W + 1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1];
    for (const j of nb) if (j >= 0 && CDIST[j] > d + 1) { CDIST[j] = d + 1; q[qt++] = j; }
  }
  let s = 12345;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const fine = (s >> 16) & 15;
    const g = vnoise2(x, y, 9, 77) * 0.6 + vnoise2(x, y, 3, 99) * 0.4;
    GRAIN[i] = Math.max(0, Math.min(255, 200 + g * 40 + fine));
    WASH[i] = Math.round((vnoise2(x, y, 34, 5) * 0.7 + vnoise2(x, y, 11, 6) * 0.3) * 255);
  }
  MAPC = document.createElement('canvas'); MAPC.width = W; MAPC.height = H;
  MAPX = MAPC.getContext('2d'); IMG = MAPX.createImageData(W, H);
  // 4. 바다 (한 번만)
  const d = IMG.data;
  for (let i = 0; i < W * H; i++) {
    if (PID[i] >= 0) continue;
    const x = i % W, y = (i / W) | 0, g = GRAIN[i] / 230, cd = CDIST[i];
    let r = 184, gg = 199, b = 199;
    if (cd <= 2) { r = 198; gg = 211; b = 208; }
    if (cd === 3 || cd === 9) { r -= 18; gg -= 16; b -= 12; } // 판화 같은 해안 등고선
    if (cd > 14 && ((y + Math.sin(x / 7) * 1.6) % 16) < 0.8) { r -= 10; gg -= 9; b -= 6; } // 먼 바다 물결
    d[4 * i] = r * g; d[4 * i + 1] = gg * g; d[4 * i + 2] = b * g; d[4 * i + 3] = 255;
  }
  DIRTY_ALL = true;
}
function dirtyProv(p, labels) { DIRTY.add(p); for (const q of MD.nb[p]) DIRTY.add(q); if (labels) LABELS_DIRTY = true; }
function dirtyAll() { DIRTY_ALL = true; LABELS_DIRTY = true; }

function ownerColor(o) {
  if (o < 0) return null;
  const n = G.nations[o]; if (!n._rgb || n._hex !== n.color) { n._rgb = hexRgb(n.color); n._hex = n.color; }
  return n._rgb;
}
function paintProvince(p) {
  const W = MD.W, H = MD.H, d = IMG.data;
  const own = G.prov.owner[p], ctl = G.prov.ctrl[p];
  const base = ownerColor(own) || [226, 214, 186];
  const occ = ctl !== own && ctl >= 0 ? ownerColor(ctl) : null;
  const sel = UI_STATE.prov === p, mine = own === G.player;
  const R = 4;
  const ownAt = i => { const q = PID[i]; return q < 0 ? -2 : G.prov.owner[q]; };
  for (let k = PSTART[p]; k < PSTART[p + 1]; k++) {
    const i = PPIX[k], x = i % W, y = (i / W) | 0;
    // 다른 주인(또는 바다)까지의 거리
    let dist = R, coast = false, inkB = false;
    for (let t = 1; t < R && dist === R; t++) {
      const l = x - t >= 0 ? i - t : i - t + W, r = x + t < W ? i + t : i + t - W;
      const u = y - t >= 0 ? i - t * W : -1, dn = y + t < H ? i + t * W : -1;
      for (const j of [l, r, u, dn]) {
        if (j < 0) continue; const oj = ownAt(j);
        if (oj !== own) { dist = t; if (oj === -2) coast = true; else inkB = true; break; }
      }
    }
    let c = base;
    if (occ && ((x + y) & 7) < 3) c = occ;
    const wash = WASH[i] / 255, g = GRAIN[i] / 222;
    const edge = (R - dist) / R; // 경계에 가까울수록 물감이 고인다
    const a = own < 0 ? 0.0 : 0.5 + edge * 0.32 + (wash - 0.5) * 0.22;
    let r = 236 + (c[0] - 236) * a, gg = 226 + (c[1] - 226) * a, b = 204 + (c[2] - 204) * a;
    if (own >= 0) { const dk = 1 - edge * 0.16; r *= dk; gg *= dk; b *= dk; }
    else if (((x - y) % 7 + 7) % 7 === 0) { r -= 14; gg -= 14; b -= 14; } // 무주지 빗금
    // 같은 나라 안 프로빈스 경계: 연필선
    const rp = x + 1 < W ? PID[i + 1] : PID[i + 1 - W], bp = y + 1 < H ? PID[i + W] : -1;
    if ((rp >= 0 && rp !== p && G.prov.owner[rp] === own) || (bp >= 0 && bp !== p && G.prov.owner[bp] === own)) { r *= 0.86; gg *= 0.86; b *= 0.86; }
    if (dist === 1) {
      if (inkB) { r = r * 0.25 + 58 * 0.75; gg = gg * 0.25 + 48 * 0.75; b = b * 0.25 + 44 * 0.75; }
      else if (coast) { r = r * 0.45 + 92 * 0.55; gg = gg * 0.45 + 92 * 0.55; b = b * 0.45 + 96 * 0.55; }
    } else if (dist === 2 && inkB) { r *= 0.9; gg *= 0.9; b *= 0.9; }
    if (sel) { r = r * 0.7 + 255 * 0.3; gg = gg * 0.7 + 250 * 0.3; b = b * 0.7 + 225 * 0.3; if (dist <= 1) { r = 255; gg = 248; b = 210; } }
    else if (mine && dist === 1 && inkB) { r = 120; gg = 30; b = 30; }
    d[4 * i] = r * g; d[4 * i + 1] = gg * g; d[4 * i + 2] = b * g; d[4 * i + 3] = 255;
  }
}
function flushMap() {
  if (DIRTY_ALL) { for (let p = 0; p < NP; p++) paintProvince(p); MAPX.putImageData(IMG, 0, 0); DIRTY_ALL = false; DIRTY.clear(); return; }
  if (!DIRTY.size) return;
  let x0 = MD.W, y0 = MD.H, x1 = 0, y1 = 0;
  for (const p of DIRTY) { paintProvince(p); const b = MD.bbox[p]; x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); }
  DIRTY.clear();
  if (x1 - x0 > MD.W / 2) MAPX.putImageData(IMG, 0, 0); else MAPX.putImageData(IMG, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
}

// ---------------------------------------------------------------- 국가 이름
function computeLabels() {
  LABELS = [];
  const seen = new Uint8Array(NP);
  for (const n of G.nations) {
    if (!n.alive) continue;
    // 가장 큰 연결 덩어리
    let bestComp = null, bestArea = 0;
    for (let p = 0; p < NP; p++) {
      if (seen[p] || G.prov.owner[p] !== n.i) continue;
      const comp = [p]; seen[p] = 1; let area = 0;
      for (let k = 0; k < comp.length; k++) { const u = comp[k]; area += MD.area[u]; for (const v of MD.nb[u]) if (!seen[v] && G.prov.owner[v] === n.i) { seen[v] = 1; comp.push(v); } }
      if (area > bestArea) { bestArea = area; bestComp = comp; }
    }
    if (!bestComp) continue;
    // 가중 중심과 주축
    let sx = 0, sy = 0, sw = 0; const ref = MD.px[bestComp[0]];
    const X = p => { let dx = MD.px[p] - ref; if (dx > MD.W / 2) dx -= MD.W; if (dx < -MD.W / 2) dx += MD.W; return ref + dx; };
    for (const p of bestComp) { const w = MD.area[p]; sx += X(p) * w; sy += MD.py[p] * w; sw += w; }
    const cx = sx / sw, cy = sy / sw;
    let cxx = 0, cyy = 0, cxy = 0;
    for (const p of bestComp) { const w = MD.area[p], dx = X(p) - cx, dy = MD.py[p] - cy; cxx += w * dx * dx; cyy += w * dy * dy; cxy += w * dx * dy; }
    let ang = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
    if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
    ang = Math.max(-0.6, Math.min(0.6, ang));
    const spread = Math.sqrt((cxx + cyy) / sw);
    const len = Math.max(Math.sqrt(bestArea) * 0.9, spread * 2.2);
    const size = Math.max(4, Math.min(len / (n.name.length + 1.2), Math.sqrt(bestArea) * 0.42, 70));
    // 무게중심이 남의 땅이면 가장 가까운 자기 프로빈스로
    let lx = (cx % MD.W + MD.W) % MD.W, ly = cy;
    const pidAt = PID[Math.round(ly) * MD.W + Math.round(lx)];
    if (pidAt < 0 || G.prov.owner[pidAt] !== n.i) { let b = bestComp[0], bd = 1e9; for (const p of bestComp) { const dd = (X(p) - cx) ** 2 + (MD.py[p] - cy) ** 2; if (dd < bd) { bd = dd; b = p; } } lx = MD.px[b]; ly = MD.py[b]; }
    LABELS.push({ n: n.i, x: lx, y: ly, ang, size, len: Math.min(len, size * (n.name.length + 1.5) * 1.3), area: bestArea });
  }
  LABELS_DIRTY = false;
}

// ---------------------------------------------------------------- 카메라
function clampCam() {
  const minZ = Math.max(VIEW.H / MD.H, 0.25);
  cam.z = Math.max(minZ, Math.min(9, cam.z));
  const half = VIEW.H / 2 / cam.z;
  cam.y = Math.max(half, Math.min(MD.H - half, cam.y));
  cam.x = ((cam.x % MD.W) + MD.W) % MD.W;
}
function toScreen(mx, my) {
  let dx = mx - cam.x; if (dx > MD.W / 2) dx -= MD.W; if (dx < -MD.W / 2) dx += MD.W;
  return [VIEW.W / 2 + dx * cam.z, VIEW.H / 2 + (my - cam.y) * cam.z];
}
function toMap(sx, sy) { return [((cam.x + (sx - VIEW.W / 2) / cam.z) % MD.W + MD.W) % MD.W, cam.y + (sy - VIEW.H / 2) / cam.z]; }
function provAtScreen(sx, sy) {
  const [mx, my] = toMap(sx, sy); const x = Math.floor(mx), y = Math.floor(my);
  if (y < 0 || y >= MD.H) return -1; return PID[y * MD.W + x];
}
function focusProv(p, z) { cam.tx = MD.px[p]; cam.ty = MD.py[p]; cam.tz = z || Math.max(cam.z, 3); }
function camUpdate(dt) {
  if (cam.tx === null) return;
  const k = Math.min(1, dt * 6);
  let dx = cam.tx - cam.x; if (dx > MD.W / 2) dx -= MD.W; if (dx < -MD.W / 2) dx += MD.W;
  cam.x += dx * k; cam.y += (cam.ty - cam.y) * k; cam.z += (cam.tz - cam.z) * k;
  if (Math.abs(dx) < 0.5 && Math.abs(cam.ty - cam.y) < 0.5 && Math.abs(cam.tz - cam.z) < 0.01) cam.tx = null;
  clampCam();
}

// ---------------------------------------------------------------- 그리기
function drawMap(c) {
  flushMap();
  if (LABELS_DIRTY) computeLabels();
  c.save();
  c.fillStyle = '#b8c6c6'; c.fillRect(0, 0, VIEW.W, VIEW.H);
  c.imageSmoothingEnabled = true; // 확대해도 계단 대신 번진 수채화처럼
  const ox = VIEW.W / 2 - cam.x * cam.z, oy = VIEW.H / 2 - cam.y * cam.z, w = MD.W * cam.z;
  for (const k of [-1, 0, 1]) {
    const x = ox + k * w; if (x > VIEW.W || x + w < 0) continue;
    c.drawImage(MAPC, x, oy, w, MD.H * cam.z);
  }
  c.imageSmoothingEnabled = true;
  drawProvinceNames(c);
  drawNationLabels(c);
  drawCapitals(c);
  drawMarkers(c);
  drawPathPreview(c);
  drawArmies(c);
  // 종이 비네팅
  const gr = c.createRadialGradient(VIEW.W / 2, VIEW.H / 2, VIEW.H * 0.35, VIEW.W / 2, VIEW.H / 2, VIEW.W * 0.75);
  gr.addColorStop(0, 'rgba(90,70,40,0)'); gr.addColorStop(1, 'rgba(90,64,30,0.32)');
  c.fillStyle = gr; c.fillRect(0, 0, VIEW.W, VIEW.H);
  c.restore();
}
const SERIF = "'Noto Serif KR','Noto Serif CJK KR','Nanum Myeongjo','AppleMyungjo','Batang','Times New Roman',serif";
function drawNationLabels(c) {
  for (const L of LABELS) {
    const fs = L.size * cam.z; if (fs < 7 || fs > 120) continue;
    const n = G.nations[L.n]; const [sx, sy] = toScreen(L.x, L.y);
    if (sx < -400 || sx > VIEW.W + 400 || sy < -200 || sy > VIEW.H + 200) continue;
    const chars = [...n.name], span = Math.min(L.len * cam.z, fs * chars.length * 1.6);
    c.save(); c.translate(sx, sy); c.rotate(L.ang);
    c.font = `600 ${fs}px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = L.n === G.player ? 'rgba(70,24,20,0.78)' : 'rgba(38,44,62,0.62)';
    const step = chars.length > 1 ? span / (chars.length - 1) : 0, start = -span / 2;
    chars.forEach((ch, k) => c.fillText(ch, chars.length > 1 ? start + k * step : 0, 0));
    c.restore();
  }
}
function drawProvinceNames(c) {
  if (cam.z < 3) return;
  c.font = `${Math.min(13, 6 + cam.z)}px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = 'rgba(50,40,30,0.72)';
  for (let p = 0; p < NP; p++) {
    if (MD.area[p] * cam.z * cam.z < 2600) continue;
    const [sx, sy] = toScreen(MD.px[p], MD.py[p]);
    if (sx < -40 || sx > VIEW.W + 40 || sy < -10 || sy > VIEW.H + 10) continue;
    c.fillText(MD.name[p], sx, sy + 13);
  }
}
function drawCapitals(c) {
  for (const n of G.nations) {
    if (!n.alive || n.capital < 0) continue;
    if (n.i !== G.player && cam.z < 1.4) continue;
    const [sx, sy] = toScreen(MD.px[n.capital], MD.py[n.capital]);
    if (sx < -20 || sx > VIEW.W + 20 || sy < -20 || sy > VIEW.H + 20) continue;
    if (n.i === G.player && G.day < 120) { // 첫 몇 달: 내 수도가 반짝인다
      const t = (performance.now() / 900) % 1; c.save(); c.strokeStyle = `rgba(255,236,160,${1 - t})`; c.lineWidth = 2.5;
      c.beginPath(); c.arc(sx, sy - 2, 10 + t * 22, 0, Math.PI * 2); c.stroke(); c.restore();
    }
    drawFort(c, sx, sy - 2, n.i === G.player ? 8 : 6, n.i === G.player);
  }
}
function drawMarkers(c) {
  const t = performance.now() / 1000;
  for (const k in G.battles) {
    const p = +k; const [sx, sy] = toScreen(MD.px[p], MD.py[p]);
    if (sx < -30 || sx > VIEW.W + 30 || sy < -30 || sy > VIEW.H + 30) continue;
    drawBattle(c, sx, sy - 26, 11 + Math.sin(t * 6) * 1.5);
  }
  for (let p = 0; p < NP; p++) {
    const by = G.prov.siegeBy[p]; if (by < 0 || G.prov.siege[p] <= 0) continue;
    if (by !== G.player && cam.z < 1.5 && G.prov.owner[p] !== G.player) continue;
    const [sx, sy] = toScreen(MD.px[p], MD.py[p]);
    if (sx < -30 || sx > VIEW.W + 30 || sy < -30 || sy > VIEW.H + 30) continue;
    const col = G.prov.owner[p] < 0;
    const need = col ? tune.colonize_days + G.prov.dev[p] * 5 : tune.siege_days + G.prov.dev[p] * tune.siege_days_dev + (G.nations.some(m => m.capital === p && m.i === G.prov.owner[p]) ? tune.capital_siege_days : 0);
    drawSiege(c, sx + 16, sy - 20, Math.min(1, G.prov.siege[p] / need), G.nations[by].color, col);
  }
}
function drawPathPreview(c) {
  const a = G.armies.find(x => x.id === UI_STATE.army); if (!a || !a.path.length) return;
  c.save(); c.strokeStyle = 'rgba(120,30,25,0.85)'; c.lineWidth = 2; c.setLineDash([5, 4]);
  c.beginPath(); let [x0, y0] = armyPos(a); c.moveTo(x0, y0);
  for (const p of a.path) { const [x, y] = toScreen(MD.px[p], MD.py[p]); c.lineTo(x, y); }
  c.stroke(); c.setLineDash([]);
  const last = a.path[a.path.length - 1]; const [lx, ly] = toScreen(MD.px[last], MD.py[last]);
  c.fillStyle = 'rgba(120,30,25,0.9)'; c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx - 6, ly - 12); c.lineTo(lx + 6, ly - 12); c.closePath(); c.fill();
  c.restore();
}
function armyPos(a) {
  let x = MD.px[a.prov], y = MD.py[a.prov];
  if (a.path.length && a.cost > 0) {
    const b = a.path[0], f = Math.min(1, a.prog / a.cost);
    let dx = MD.px[b] - x; if (dx > MD.W / 2) dx -= MD.W; if (dx < -MD.W / 2) dx += MD.W;
    x += dx * f; y += (MD.py[b] - y) * f;
  }
  return toScreen(x, y);
}
function fmtMen(v) { if (v >= 10000) return (v / 10000).toFixed(v >= 100000 ? 0 : 1) + '만'; return (Math.round(v / 100) / 10).toFixed(1) + '천'; }
function drawArmies(c) {
  HITS = [];
  const pl = G.player, P = G.nations[pl];
  const stack = new Map();
  const list = G.armies.slice().sort((a, b) => (a.nat === pl) - (b.nat === pl));
  for (const a of list) {
    const mine = a.nat === pl, hostile = atWar(pl, a.nat);
    if (!mine && !hostile && cam.z < 1.6) continue;
    if (!mine && cam.z < 0.7) continue;
    let [sx, sy] = armyPos(a);
    if (sx < -30 || sx > VIEW.W + 30 || sy < -40 || sy > VIEW.H + 30) continue;
    const key = a.path.length ? 'm' + a.id : a.prov; const k = stack.get(key) || 0; stack.set(key, k + 1);
    sx += k * 15 - (k ? 0 : 0); sy -= k * 3;
    const n = G.nations[a.nat], s = mine ? 1 : 0.85;
    const sel = UI_STATE.army === a.id;
    if (sel) { c.save(); c.strokeStyle = '#fff4c8'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(sx, sy + 1, 14, 5, 0, 0, Math.PI * 2); c.stroke(); c.restore(); }
    drawSoldier(c, sx, sy, s, n, a.retreat > 0 ? 'retreat' : (a.path.length ? 'march' : 'stand'));
    // 병력 패
    const label = fmtMen(a.soldiers);
    c.font = `bold 10px ${SERIF}`; const tw = c.measureText(label).width + 8;
    c.fillStyle = mine ? 'rgba(52,34,22,0.9)' : hostile ? 'rgba(120,24,20,0.9)' : 'rgba(60,60,60,0.8)';
    c.fillRect(sx - tw / 2, sy + 4, tw, 13);
    c.strokeStyle = '#c9a65a'; c.lineWidth = 1; c.strokeRect(sx - tw / 2 + 0.5, sy + 4.5, tw - 1, 12);
    c.fillStyle = '#f4e8c8'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, sx, sy + 10.5);
    // 사기 막대
    const cap = moraleCap(n), mf = Math.max(0, Math.min(1, a.morale / Math.max(0.01, cap)));
    c.fillStyle = 'rgba(30,20,10,0.6)'; c.fillRect(sx - tw / 2, sy + 17, tw, 2.5);
    c.fillStyle = mf > 0.5 ? '#7fb35a' : mf > 0.25 ? '#d9b04a' : '#c8503c'; c.fillRect(sx - tw / 2, sy + 17, tw * mf, 2.5);
    if (a.mode === 'auto' && mine) { c.fillStyle = '#f4e8c8'; c.font = `bold 8px ${SERIF}`; c.fillText('자동', sx, sy - 30); }
    HITS.push({ id: a.id, x: sx, y: sy - 8, r: 18, mine });
  }
}

// ---------------------------------------------------------------- 그림: 병정, 요새, 전투, 포위, 깃발
// 시대마다 실루엣이 다르다: 0 이각모 전열 보병, 1 케피 강선총병, 2 철모 근대 보병
function drawSoldier(c, x, y, s, n, pose, eraOverride) {
  const e = eraOverride !== undefined ? eraOverride : era(n);
  const col = n.color, dark = shade(col, 0.55), mid = shade(col, 0.8);
  c.save(); c.translate(x, y); c.scale(s, s);
  if (pose === 'retreat') c.rotate(-0.18);
  // 받침
  c.fillStyle = '#4a3a28'; c.beginPath(); c.ellipse(0, 1, 9, 3.2, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#6b5638'; c.beginPath(); c.ellipse(0, 0, 9, 3, 0, 0, Math.PI * 2); c.fill();
  // 깃대와 깃발 (뒤)
  c.strokeStyle = '#3b2a1a'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(5, 0); c.lineTo(5, -30); c.stroke();
  drawFlag(c, 5.5, -30, 13, 8.5, n.flag, pose === 'march' ? Math.sin(performance.now() / 160) : 0, pose === 'retreat');
  // 다리
  c.fillStyle = e === 2 ? '#5d5a44' : e === 1 ? '#3a3f5c' : '#f0ead8';
  if (pose === 'march') { c.fillRect(-3.5, -9, 2.6, 9); c.save(); c.translate(1.5, -9); c.rotate(0.3); c.fillRect(-1.3, 0, 2.6, 9); c.restore(); }
  else { c.fillRect(-3.5, -9, 2.6, 9); c.fillRect(0.6, -9, 2.6, 9); }
  c.fillStyle = '#1e1a16'; c.fillRect(-4, -1.6, 3.4, 1.8); c.fillRect(0.4, -1.6, 3.4, 1.8);
  // 몸통 (시대별 외투)
  c.fillStyle = e === 2 ? '#7a7350' : col;
  c.beginPath(); c.moveTo(-4.5, -9); c.lineTo(-4, -19); c.lineTo(4, -19); c.lineTo(4.5, -9); c.closePath(); c.fill();
  c.strokeStyle = dark; c.lineWidth = 0.8; c.stroke();
  if (e === 0) { c.strokeStyle = '#f4efe2'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-4, -19); c.lineTo(4, -10); c.moveTo(4, -19); c.lineTo(-4, -10); c.stroke(); }
  if (e === 1) { c.fillStyle = mid; c.fillRect(-4.2, -12, 8.4, 1.6); }
  if (e === 2) { c.fillStyle = col; c.fillRect(-4.2, -16, 8.4, 1.4); c.fillStyle = '#4b4632'; c.fillRect(-4.4, -12.5, 8.8, 1.8); }
  // 팔과 총
  c.fillStyle = e === 2 ? '#6c6646' : mid; c.fillRect(-6, -18.5, 2, 7);
  c.strokeStyle = '#3b2a1a'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-5.2, -10); c.lineTo(-5.2, -29); c.stroke();
  c.strokeStyle = '#c8c8c8'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-5.2, -29); c.lineTo(-5.2, -34); c.stroke();
  // 머리
  c.fillStyle = '#e9c9a0'; c.beginPath(); c.arc(0, -21.5, 2.6, 0, Math.PI * 2); c.fill();
  // 모자
  c.fillStyle = '#1c1a18';
  if (e === 0) { c.beginPath(); c.moveTo(-6, -23); c.quadraticCurveTo(0, -29.5, 6, -23); c.quadraticCurveTo(0, -24.5, -6, -23); c.fill(); c.fillStyle = '#c23a33'; c.beginPath(); c.arc(2.5, -25.4, 0.9, 0, Math.PI * 2); c.fill(); }
  else if (e === 1) { c.fillStyle = shade(col, 0.5); c.fillRect(-2.6, -27.5, 5.2, 4.2); c.fillStyle = '#1c1a18'; c.fillRect(-3.4, -23.6, 6.4, 1.1); }
  else { c.fillStyle = '#55513a'; c.beginPath(); c.ellipse(0, -23.6, 5.2, 1.4, 0, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(0, -24, 3.1, Math.PI, 0); c.fill(); }
  if (pose === 'retreat') { c.strokeStyle = '#f2efe6'; c.lineWidth = 1; c.beginPath(); c.moveTo(-8, -14); c.lineTo(-11, -20); c.stroke(); }
  c.restore();
}
function shade(hex, k) { const [r, g, b] = hexRgb(hex); return `rgb(${r * k | 0},${g * k | 0},${b * k | 0})`; }
function drawFlag(c, x, y, w, h, f, wave, white) {
  c.save(); c.translate(x, y);
  const pathFlag = () => { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(w * 0.5, -1.5 * wave, w, 0); c.lineTo(w, h); c.quadraticCurveTo(w * 0.5, h - 1.5 * wave, 0, h); c.closePath(); };
  pathFlag(); c.save(); c.clip();
  if (white) { c.fillStyle = '#f2efe6'; c.fillRect(0, -3, w, h + 6); }
  else if (!f) { c.fillStyle = '#ccc'; c.fillRect(0, -3, w, h + 6); }
  else if (f.t === 'v3') { f.c.forEach((cl, k) => { c.fillStyle = cl; c.fillRect(k * w / 3, -3, w / 3 + 0.5, h + 6); }); }
  else if (f.t === 'h3') { f.c.forEach((cl, k) => { c.fillStyle = cl; c.fillRect(0, k * h / 3 - (k === 0 ? 3 : 0), w, h / 3 + (k === 0 ? 3 : 0.5) + (k === 2 ? 3 : 0)); }); }
  else if (f.t === 'h2') { c.fillStyle = f.c[0]; c.fillRect(0, -3, w, h / 2 + 3); c.fillStyle = f.c[1]; c.fillRect(0, h / 2, w, h / 2 + 3); }
  else if (f.t === 'cross') { c.fillStyle = f.c[0]; c.fillRect(0, -3, w, h + 6); c.fillStyle = f.c[2]; c.fillRect(w * 0.3 - 1.2, -3, 3.4, h + 6); c.fillRect(0, h / 2 - 1.7, w, 3.4); c.fillStyle = f.c[1]; c.fillRect(w * 0.3 - 0.4, -3, 1.8, h + 6); c.fillRect(0, h / 2 - 0.9, w, 1.8); }
  else { c.fillStyle = f.c[0]; c.fillRect(0, -3, w, h + 6); c.fillStyle = f.c[1]; c.beginPath(); c.arc(w * 0.45, h / 2, h * 0.26, 0, Math.PI * 2); c.fill(); }
  c.restore(); pathFlag(); c.strokeStyle = 'rgba(30,20,10,0.6)'; c.lineWidth = 0.6; c.stroke();
  c.restore();
}
function drawFort(c, x, y, r, player) { // 별 모양 요새
  c.save(); c.translate(x, y);
  c.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.55 : r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.75); }
  c.closePath(); c.fillStyle = player ? '#f3e2a6' : '#efe6cf'; c.fill(); c.strokeStyle = player ? '#7a1e18' : '#4a3a28'; c.lineWidth = 1.3; c.stroke();
  c.fillStyle = player ? '#7a1e18' : '#4a3a28'; c.fillRect(-r * 0.22, -r * 0.3, r * 0.44, r * 0.5);
  c.restore();
}
function drawBattle(c, x, y, r) { // 엇갈린 군도
  c.save(); c.translate(x, y);
  c.fillStyle = 'rgba(140,30,24,0.85)'; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#f0e2b8'; c.lineWidth = 1; c.stroke();
  for (const s of [1, -1]) {
    c.save(); c.rotate(s * 0.75);
    c.strokeStyle = '#f4efe2'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(0, r * 0.75); c.quadraticCurveTo(s * 2, 0, 0, -r * 0.8); c.stroke();
    c.strokeStyle = '#d9b04a'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-3, r * 0.45); c.lineTo(3, r * 0.45); c.stroke();
    c.restore();
  }
  c.restore();
}
function drawSiege(c, x, y, f, color, colonize) { // 진행 고리와 작은 깃발
  c.save(); c.translate(x, y);
  c.fillStyle = 'rgba(40,30,20,0.55)'; c.beginPath(); c.arc(0, 0, 8, 0, Math.PI * 2); c.fill();
  c.strokeStyle = color; c.lineWidth = 2.6; c.beginPath(); c.arc(0, 0, 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); c.stroke();
  c.strokeStyle = '#2a1e12'; c.lineWidth = 1; c.beginPath(); c.moveTo(-1.5, 4); c.lineTo(-1.5, -5); c.stroke();
  if (colonize) { c.fillStyle = '#f2efe6'; c.beginPath(); c.moveTo(-1.5, -5); c.lineTo(4.5, -3); c.lineTo(-1.5, -1); c.fill(); c.strokeStyle = '#2a1e12'; c.beginPath(); c.moveTo(-4, 4); c.lineTo(2, 4); c.stroke(); }
  else { c.fillStyle = color; c.fillRect(-1.5, -5, 6, 4); }
  c.restore();
}
