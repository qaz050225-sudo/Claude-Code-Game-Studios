// PROTOTYPE - NOT FOR PRODUCTION
// The rail network: stations, tracks (profile, collision, cost), lines (routing, running times).
'use strict';

const Net = {};

Net.CLS = { GRADE: 0, VIADUCT: 1, TUNNEL: 2 };
Net.MODES = { ground: '지상', elevated: '고가', tunnel: '지하' };
Net.STEP = 0.02;         // sample spacing along a track, km
Net.PLATFORM = 0.22;     // platform length, km
Net.CLEAR = 0.0035;      // clearance between a deck and a roof, km

/** Rolling stock; cost in M per car, cap is seats plus standing per car. */
Net.TRAINS = {
  emu: { name: '통근형 전동차', short: '전동차', speed: 110, cap: 150, cost: 0.9, elec: true, acc: 0.9, min: 2, max: 10, maint: 1, energy: 1, def: 6 },
  exp: { name: '간선 급행 전동차', short: '급행', speed: 160, cap: 85, cost: 1.35, elec: true, acc: 0.6, min: 4, max: 12, maint: 1.35, energy: 1.3, def: 8 },
  hsr: { name: '고속열차', short: '고속', speed: 300, cap: 62, cost: 2.9, elec: true, acc: 0.45, min: 6, max: 16, maint: 2.4, energy: 2.1, def: 10, hs: true },
  dmu: { name: '디젤 동차', short: '디젤', speed: 120, cap: 95, cost: 0.72, elec: false, acc: 0.6, min: 1, max: 6, maint: 1.15, energy: 0, def: 3 },
  lrt: { name: '경전철', short: '경전철', speed: 80, cap: 110, cost: 0.55, elec: true, acc: 1.1, min: 2, max: 4, maint: 0.7, energy: 0.75, def: 2 },
};

// ---- Stations ----

/** Where a station's rails sit, given its level and height parameter (m). */
Net.stationY = function (w, x, z, level, hm) {
  const t = w.heightAt(x, z);
  if (level === 'elevated') return t + hm / 1000;
  if (level === 'tunnel') return t - hm / 1000;
  return Math.max(t, 0.001) + 0.0015;
};

/** Checks a station placement. Returns {ok, reason, cost, y}. */
Net.checkStation = function (G, x, z, rot, level, hm, owner) {
  const w = G.world;
  const res = { ok: true, reason: '', cost: 0, y: Net.stationY(w, x, z, level, hm) };
  const fail = m => { res.ok = false; res.reason = m; return res; };
  if (w.landAt(x, z) !== 1) return fail(w.landAt(x, z) === 2 ? '국경 밖에는 지을 수 없습니다' : '바다 위에는 역을 지을 수 없습니다');
  for (const s of G.stations) if (U.dist(s.x, s.z, x, z) < 0.3) return fail('다른 역과 너무 가깝습니다');
  const c = Math.cos(rot), sn = Math.sin(rot);
  const L = Net.PLATFORM / 2 + 0.01, Wd = 0.026;
  let hmin = Infinity, hmax = -Infinity, water = false;
  for (let a = -L; a <= L; a += 0.02) for (let b = -Wd; b <= Wd; b += 0.013) {
    const px = x + a * c - b * sn, pz = z + a * sn + b * c;
    const t = w.heightAt(px, pz); hmin = Math.min(hmin, t); hmax = Math.max(hmax, t);
    if (w.isWater(px, pz)) water = true;
    if (level === 'ground') {
      if (w.buildingAt(px, pz, 0.002) >= 0) return fail('건물과 겹칩니다. 고가역이나 지하역으로 바꾸십시오');
    } else if (level === 'elevated') {
      const bi = w.buildingAt(px, pz, 0.002);
      if (bi >= 0 && w.bld.top[bi] > res.y - Net.CLEAR) return fail('승강장이 건물보다 낮습니다. 높이를 올리십시오');
    }
  }
  if (level === 'ground') {
    if (water) return fail('물 위입니다. 고가역으로 지으십시오');
    if (hmax - hmin > 0.012) return fail('땅이 너무 기울어 있습니다');
  }
  if (level === 'elevated') {
    for (let a = -L; a <= L; a += 0.05) {
      const px = x + a * c, pz = z + a * sn;
      if (w.buildingAt(px, pz, 0.001) >= 0) return fail('교각 자리에 건물이 있습니다');
    }
  }
  if (level === 'tunnel' && res.y > hmin - 0.008) return fail('너무 얕습니다. 깊이를 늘리십시오');
  // other companies' tracks at the same level through the footprint
  for (const t of G.tracks) {
    if (!Net.bboxNear(t, x, z, 0.2)) continue;
    const S = t.s;
    for (let i = 0; i < S.n; i += 2) {
      const dx = S.x[i] - x, dz = S.z[i] - z;
      const la = dx * c + dz * sn, lb = -dx * sn + dz * c;
      if (Math.abs(la) < L && Math.abs(lb) < Wd + 0.006 && Math.abs(S.y[i] - res.y) < 0.007) return fail('다른 선로와 겹칩니다');
    }
  }
  const k = level === 'elevated' ? tune.costStationElevated : level === 'tunnel' ? tune.costStationUnder : tune.costStationGround;
  const urban = Net.urbanAt(w, x, z);
  res.cost = k * (1 + (hm > 15 ? (hm - 15) * 0.012 : 0)) * (urban ? 1.15 : 1) * (water ? tune.waterFactor * 0.7 : 1);
  return res;
};

Net.urbanAt = function (w, x, z) {
  const k = U.clamp(Math.floor(z), 0, w.dem.h - 1) * w.dem.w + U.clamp(Math.floor(x), 0, w.dem.w - 1);
  return w.dem.city[k] >= 0 && w.dem.res[k] + w.dem.jobs[k] > 2000;
};

/** Gives a station a name from the nearest settlement. */
Net.nameStation = function (G, x, z) {
  const w = G.world;
  let best = null, bd = Infinity;
  for (const c of w.cities) { const d = U.dist(c.x, c.z, x, z) / Math.max(0.6, c.R); if (d < bd) { bd = d; best = c; } }
  const taken = new Set(G.stations.map(s => s.name));
  const base = best.name;
  const dx = x - best.x, dz = z - best.z, dd = Math.hypot(dx, dz);
  const cands = [];
  if (dd < best.R * 0.3) cands.push(base, base + '중앙', base + '시청');
  const dir = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? '동' : '서') : (dz > 0 ? '남' : '북');
  if (bd > 1.6) cands.push(base + dir + '부', base + '외곽');
  cands.push(base, base + dir, base + dir + '부', base + '신', base + dir + '문');
  for (const n of cands) if (!taken.has(n)) return n;
  for (let i = 2; i < 99; i++) if (!taken.has(base + dir + i)) return base + dir + i;
  return base + G.stations.length;
};

// ---- Tracks ----

Net.bboxNear = function (t, x, z, m) {
  return x > t.bb[0] - m && x < t.bb[2] + m && z > t.bb[1] - m && z < t.bb[3] + m;
};

/**
 * Builds the sampled path and height profile of a planned track.
 * plan: {a: station, b: station|null, ctrl: [[x,z]...] (after a, before b), legs: [{mode,h}] per leg, hs, elec}
 * The first and last legs run straight through each station's platform.
 */
Net.sampleTrack = function (G, plan) {
  const w = G.world;
  const A = plan.a;
  const pts = [], legOf = [];
  const ends = [];
  const platformPoint = (st, toward) => {
    const c = Math.cos(st.rot), s = Math.sin(st.rot);
    const sign = ((toward[0] - st.x) * c + (toward[1] - st.z) * s) >= 0 ? 1 : -1;
    return [st.x + c * Net.PLATFORM / 2 * sign, st.z + s * Net.PLATFORM / 2 * sign];
  };
  const mids = plan.ctrl.slice();
  const lastTarget = plan.b ? [plan.b.x, plan.b.z] : (mids.length ? mids[mids.length - 1] : null);
  if (!lastTarget) return null;
  const firstToward = mids.length ? mids[0] : lastTarget;
  const pA = platformPoint(A, firstToward);
  // control polyline: station centre, platform end, waypoints, platform end, station centre
  const ctrl = [[A.x, A.z], pA];
  const legSeq = [{ mode: 'station', st: A }];
  mids.forEach((p, i) => { ctrl.push(p); legSeq.push(plan.legs[i] || plan.legs[plan.legs.length - 1]); });
  if (plan.b) {
    const prev = ctrl[ctrl.length - 1];
    const pB = platformPoint(plan.b, prev);
    ctrl.push(pB); legSeq.push(plan.legs[mids.length] || plan.legs[plan.legs.length - 1]);
    ctrl.push([plan.b.x, plan.b.z]); legSeq.push({ mode: 'station', st: plan.b });
  }
  // Hermite spline through the control points; platform legs stay straight and curves leave along them
  const P = ctrl;
  const unit = (dx, dz) => { const l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
  const tan = (k, segLen) => {
    if (k >= 1 && legSeq[k - 1] && legSeq[k - 1].mode === 'station') { const d = unit(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); return [d[0] * segLen, d[1] * segLen]; }
    if (legSeq[k] && legSeq[k].mode === 'station' && k + 1 < P.length) { const d = unit(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]); return [d[0] * segLen, d[1] * segLen]; }
    if (k >= 1 && legSeq[k - 1] && legSeq[k - 1].straight) { const d = unit(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); return [d[0] * segLen, d[1] * segLen]; }
    if (legSeq[k] && legSeq[k].straight && k + 1 < P.length) { const d = unit(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]); return [d[0] * segLen, d[1] * segLen]; }
    const a = P[k - 1] || P[k], b = P[k + 1] || P[k];
    return [(b[0] - a[0]) / 2, (b[1] - a[1]) / 2];
  };
  for (let i = 0; i < P.length - 1; i++) {
    const p1 = P[i], p2 = P[i + 1];
    const L = U.dist(p1[0], p1[1], p2[0], p2[1]);
    const straight = legSeq[i].mode === 'station' || !!legSeq[i].straight;
    const n = Math.max(1, Math.ceil(L / Net.STEP));
    const m1 = tan(i, L), m2 = tan(i + 1, L);
    for (let k = 0; k < n; k++) {
      const t = k / n;
      let x, z;
      if (straight) { x = U.lerp(p1[0], p2[0], t); z = U.lerp(p1[1], p2[1], t); }
      else {
        const t2 = t * t, t3 = t2 * t;
        const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
        x = h00 * p1[0] + h10 * m1[0] + h01 * p2[0] + h11 * m2[0];
        z = h00 * p1[1] + h10 * m1[1] + h01 * p2[1] + h11 * m2[1];
      }
      pts.push(x, z); legOf.push(i);
    }
  }
  const lastP = P[P.length - 1];
  pts.push(lastP[0], lastP[1]); legOf.push(P.length - 2);
  const n = pts.length / 2;
  const S = { n, x: new Float32Array(n), z: new Float32Array(n), y: new Float32Array(n), t: new Float32Array(n), cls: new Uint8Array(n), s: new Float32Array(n), leg: new Uint16Array(legOf) };
  let acc = 0;
  for (let i = 0; i < n; i++) {
    S.x[i] = pts[i * 2]; S.z[i] = pts[i * 2 + 1];
    if (i) acc += U.dist(S.x[i], S.z[i], S.x[i - 1], S.z[i - 1]);
    S.s[i] = acc;
    S.t[i] = w.heightAt(S.x[i], S.z[i]);
  }
  // target heights per leg
  const target = new Float32Array(n), fixed = new Uint8Array(n);
  const legMode = i => legSeq[S.leg[i]];
  // smoothed terrain for decks
  const smoothT = new Float32Array(n);
  const win = Math.round(0.35 / Net.STEP);
  const pre = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + Math.max(S.t[i], 0);
  for (let i = 0; i < n; i++) {
    const k0 = Math.max(0, i - win), k1 = Math.min(n - 1, i + win);
    smoothT[i] = (pre[k1 + 1] - pre[k0]) / (k1 - k0 + 1);
  }
  for (let i = 0; i < n; i++) {
    const L = legMode(i);
    if (L.mode === 'station') { target[i] = L.st.y; fixed[i] = 1; continue; }
    const t = Math.max(S.t[i], 0);
    if (L.mode === 'ground') target[i] = t + 0.0015;
    else if (L.mode === 'elevated') target[i] = Math.max(smoothT[i] + L.h / 1000, t + tune.minElevatedM / 1000);
    else target[i] = Math.min(smoothT[i], t) - L.h / 1000;
  }
  // tunnels bore straight between their leg ends where the ground rises above
  for (let leg = 0; leg < legSeq.length; leg++) {
    if (legSeq[leg].mode !== 'tunnel') continue;
    let i0 = -1, i1 = -1;
    for (let i = 0; i < n; i++) if (S.leg[i] === leg) { if (i0 < 0) i0 = i; i1 = i; }
    if (i0 < 0) continue;
    for (let i = i0; i <= i1; i++) {
      const lin = U.lerp(target[i0], target[i1], (S.s[i] - S.s[i0]) / Math.max(1e-6, S.s[i1] - S.s[i0]));
      target[i] = Math.min(target[i], Math.max(lin, -0.25));
    }
  }
  // grade limits: envelopes from the fixed (station) points, then two passes
  const g = tune.maxGrade * (plan.hs ? 0.8 : 1);
  const y = S.y;
  for (let i = 0; i < n; i++) {
    let lo = -Infinity, hi = Infinity;
    for (const j of [0, n - 1]) {
      if (!fixed[j]) continue;
      const d = Math.abs(S.s[i] - S.s[j]) * g;
      lo = Math.max(lo, target[j] - d); hi = Math.min(hi, target[j] + d);
    }
    y[i] = fixed[i] ? target[i] : U.clamp(target[i], lo, hi);
  }
  for (let i = 1; i < n; i++) { const d = (S.s[i] - S.s[i - 1]) * g; if (!fixed[i]) y[i] = U.clamp(y[i], y[i - 1] - d, y[i - 1] + d); }
  for (let i = n - 2; i >= 0; i--) { const d = (S.s[i + 1] - S.s[i]) * g; if (!fixed[i]) y[i] = U.clamp(y[i], y[i + 1] - d, y[i + 1] + d); }
  // classify
  for (let i = 0; i < n; i++) {
    const t = S.t[i], d = y[i] - Math.max(t, 0);
    const L = legMode(i);
    const water = w.isWater(S.x[i], S.z[i]);
    // a ground leg takes cuttings and embankments up to the earthwork limit, then bridges or tunnels
    const ew = L.mode === 'ground' ? tune.maxEarthworkM / 1000 : 0;
    if (d < -Math.max(0.007, ew)) S.cls[i] = Net.CLS.TUNNEL;
    else if (d > Math.max(0.0055, ew) || (water && d > -0.002)) S.cls[i] = Net.CLS.VIADUCT;
    else S.cls[i] = Net.CLS.GRADE;
    if (L.mode === 'station' && L.st.level === 'elevated') S.cls[i] = Net.CLS.VIADUCT;
    if (L.mode === 'station' && L.st.level === 'tunnel') S.cls[i] = Net.CLS.TUNNEL;
  }
  let bx0 = Infinity, bz0 = Infinity, bx1 = -Infinity, bz1 = -Infinity;
  for (let i = 0; i < n; i++) { bx0 = Math.min(bx0, S.x[i]); bz0 = Math.min(bz0, S.z[i]); bx1 = Math.max(bx1, S.x[i]); bz1 = Math.max(bz1, S.z[i]); }
  return { s: S, len: acc, legSeq, bb: [bx0, bz0, bx1, bz1], hs: !!plan.hs, elec: !!plan.elec };
};

/**
 * Checks a sampled track against the land, buildings and other tracks, and prices it.
 * Returns {ok, reason, at:[x,z] (first problem), bad: Uint8Array per sample, cost, days, parts:{...}}
 */
Net.checkTrack = function (G, tr, owner, ignore) {
  const w = G.world, S = tr.s, n = S.n;
  const bad = new Uint8Array(n);
  let reason = '', at = null;
  const flag = (i, m) => { bad[i] = 1; if (!reason) { reason = m; at = [S.x[i], S.z[i]]; } };
  const endsA = tr.legSeq[0].st, endsB = tr.legSeq[tr.legSeq.length - 1].st;
  let cost = 0, days = 0, kmG = 0, kmV = 0, kmT = 0, rivers = 0, earth = 0, inRiver = false;
  for (let i = 0; i < n; i++) {
    const x = S.x[i], z = S.z[i], y = S.y[i], t = Math.max(S.t[i], 0);
    const ds = i ? S.s[i] - S.s[i - 1] : 0;
    const L = tr.legSeq[S.leg[i]];
    const atStation = L.mode === 'station';
    const lnd = w.landAt(x, z);
    if (lnd === 2 && S.cls[i] !== Net.CLS.TUNNEL) flag(i, '국경 밖으로 나갑니다');
    if (lnd === 2 && S.cls[i] === Net.CLS.TUNNEL) flag(i, '국경 밖으로 나갑니다');
    const sea = lnd === 0, river = w.isRiver(x, z);
    if (S.cls[i] === Net.CLS.GRADE) {
      if (sea) flag(i, '바다를 지상으로 건널 수 없습니다. 고가(교량)나 지하로 바꾸십시오');
      if (!atStation && w.buildingAt(x, z, 0.004) >= 0) flag(i, '건물과 부딪힙니다. 경로를 돌리거나 고가·지하로 바꾸십시오');
      const ew = Math.abs(y - t) * 1000;
      const urban = Net.urbanAt(w, x, z);
      cost += ds * (tune.costGroundKm * (urban ? tune.urbanLandFactor : 1) + ew * tune.costEarthworkPerM);
      kmG += ds; earth += ew * ds;
      days += ds * tune.buildDaysGroundKm;
    } else if (S.cls[i] === Net.CLS.VIADUCT) {
      const hm = (y - t) * 1000;
      if (!atStation && i % 2 === 0 && !sea && !river && w.buildingAt(x, z, 0.0015) >= 0) flag(i, '교각 자리에 건물이 있습니다');
      const bi = w.buildingAt(x, z, 0.003);
      if (!atStation && bi >= 0 && w.bld.top[bi] > y - Net.CLEAR) flag(i, '고가가 건물보다 낮습니다. 높이를 올리십시오');
      if (hm > 140 && !sea) flag(i, '교량이 너무 높습니다. 경로를 바꾸거나 터널로 가십시오');
      cost += ds * (tune.costElevatedKm + Math.max(0, hm - 10) * tune.costElevatedPerM) * (sea ? tune.waterFactor : 1);
      kmV += ds; days += ds * tune.buildDaysElevatedKm;
    } else {
      const dm = (t - y) * 1000;
      cost += ds * (tune.costTunnelKm + Math.max(0, dm - 15) * tune.costTunnelPerM) * (sea ? tune.waterFactor : 1);
      kmT += ds; days += ds * tune.buildDaysTunnelKm;
    }
    if (river && !inRiver && S.cls[i] !== Net.CLS.TUNNEL) { rivers++; cost += tune.riverBridgeM; }
    inRiver = river;
  }
  // other stations in the way
  for (const st of G.stations) {
    if (st === endsA || st === endsB) continue;
    if (!Net.bboxNear(tr, st.x, st.z, 0.15)) continue;
    const c = Math.cos(st.rot), sn = Math.sin(st.rot);
    for (let i = 0; i < n; i += 2) {
      const dx = S.x[i] - st.x, dz = S.z[i] - st.z;
      if (Math.abs(dx * c + dz * sn) < Net.PLATFORM / 2 && Math.abs(-dx * sn + dz * c) < 0.03 && Math.abs(S.y[i] - st.y) < 0.008) { flag(i, '다른 역을 관통합니다'); break; }
    }
  }
  // other tracks crossing at the same height
  for (const o of G.tracks) {
    if (o === ignore) continue;
    if (o.bb[0] > tr.bb[2] + 0.05 || o.bb[2] < tr.bb[0] - 0.05 || o.bb[1] > tr.bb[3] + 0.05 || o.bb[3] < tr.bb[1] - 0.05) continue;
    const T = o.s, k1 = 3, k2 = 3;
    for (let i = 0; i + k1 < n; i += k1) {
      for (let j = 0; j + k2 < T.n; j += k2) {
        const t = U.segHit(S.x[i], S.z[i], S.x[i + k1], S.z[i + k1], T.x[j], T.z[j], T.x[j + k2], T.z[j + k2]);
        if (t < 0) continue;
        const ya = U.lerp(S.y[i], S.y[i + k1], t), yb = U.lerp(T.y[j], T.y[j + k2], 0.5);
        const shared = [o.a, o.b].some(sid => { const st = G.stationById(sid); return (st === endsA || st === endsB) && U.dist(st.x, st.z, S.x[i], S.z[i]) < 0.35; });
        if (!shared && Math.abs(ya - yb) < 0.0075) flag(i, '다른 선로와 같은 높이에서 교차합니다. 높이를 바꾸십시오');
      }
    }
  }
  if (tr.hs) cost *= tune.highSpeedFactor;
  if (tr.elec) cost += tr.len * tune.costElectrifyKm;
  return { ok: !reason, reason, at, bad, cost, days: Math.max(2, Math.round(days)), kmG, kmV, kmT, rivers, earth };
};

// ---- Lines ----

/** Shortest path between two stations over one owner's finished tracks: [{track, rev}] or null. */
Net.path = function (G, owner, fromId, toId) {
  if (fromId === toId) return [];
  const dist = new Map([[fromId, 0]]), prev = new Map(), open = [fromId], done = new Set();
  while (open.length) {
    open.sort((a, b) => dist.get(a) - dist.get(b));
    const u = open.shift();
    if (u === toId) break;
    if (done.has(u)) continue;
    done.add(u);
    for (const t of G.adj(owner, u)) {
      const v = t.a === u ? t.b : t.a;
      const nd = dist.get(u) + t.len;
      if (!dist.has(v) || nd < dist.get(v)) { dist.set(v, nd); prev.set(v, { t, from: u }); open.push(v); }
    }
  }
  if (!prev.has(toId)) return null;
  const out = [];
  let v = toId;
  while (v !== fromId) { const p = prev.get(v); out.unshift({ track: p.t, rev: p.t.a !== p.from }); v = p.from; }
  return out;
};

/** Time in seconds to run L metres from stop to stop with top speed v (m/s) and acceleration a. */
Net.runTime = function (L, v, a) {
  const dAcc = v * v / a;
  return L >= dAcc ? L / v + v / a : 2 * Math.sqrt(L / a);
};

/**
 * Works out a line's route, running times and the trains it needs.
 * Sets line.route = {ok, reason, links:[{track, rev, len, from, to}], km, oneWaySec, roundSec, need, head:{peak,off}, deps}
 */
Net.routeLine = function (G, line) {
  const T = Net.TRAINS[line.train];
  const R = { ok: true, reason: '', links: [], km: 0, legs: [] };
  if (line.stops.length < 2) { R.ok = false; R.reason = '정차역이 둘 이상 있어야 합니다'; line.route = R; return R; }
  let sec = 0;
  for (let i = 0; i + 1 < line.stops.length; i++) {
    const p = Net.path(G, line.owner, line.stops[i], line.stops[i + 1]);
    if (!p) { R.ok = false; R.reason = '선로로 이어지지 않은 역이 있습니다'; break; }
    let L = 0, slow = Infinity;
    for (const seg of p) {
      if (T.elec && !seg.track.elec) { R.ok = false; R.reason = '전철화되지 않은 구간이 있어 전기 차량이 다닐 수 없습니다'; }
      if (seg.track.done > G.day) { R.ok = false; R.reason = '공사 중인 구간이 있습니다'; }
      L += seg.track.len;
      slow = Math.min(slow, seg.track.hs ? 300 : 160);
      R.links.push(Object.assign({ stopIdx: i }, seg));
    }
    const v = Math.min(T.speed, slow) / 3.6 * (G.co(line.owner).settings.eco ? 0.95 : 1);
    const t = Net.runTime(L * 1000, v, T.acc) + 40;
    R.legs.push({ km: L, sec: t, from: line.stops[i], to: line.stops[i + 1] });
    R.km += L; sec += t;
  }
  R.oneWaySec = sec;
  R.roundSec = sec * 2 + 600;
  R.need = Math.max(1, Math.ceil(R.roundSec / 60 / line.headPeak));
  const eff = h => Math.max(h, R.roundSec / 60 / Math.max(1, line.trains));
  R.head = { peak: eff(line.headPeak), off: eff(line.headOff) };
  // departures per direction per day
  let deps = 0;
  for (let m = line.start; m < line.end; m += 60) {
    const hr = Math.floor(m / 60) % 24;
    const peak = (hr >= 7 && hr < 9) || (hr >= 18 && hr < 20);
    deps += 60 / (peak ? R.head.peak : R.head.off);
  }
  R.deps = deps;
  R.hours = (line.end - line.start) / 60;
  line.route = R;
  return R;
};

/** Departure times (minutes after midnight) from the first stop, for the timetable. */
Net.timetable = function (line) {
  const R = line.route, out = [];
  if (!R || !R.ok) return out;
  let m = line.start;
  while (m < line.end) {
    out.push(Math.round(m));
    const hr = Math.floor(m / 60) % 24;
    const peak = (hr >= 7 && hr < 9) || (hr >= 18 && hr < 20);
    m += peak ? R.head.peak : R.head.off;
  }
  return out;
};
