// PROTOTYPE - NOT FOR PRODUCTION
// Rival companies: each picks projects by its own taste, may run beside or across the player's lines.
'use strict';

const AI = {};

/** Monthly: fares, trains and loans for existing lines. */
AI.tune = function (G, co) {
  const me = G.player(), k = G.world.econScale || 1;
  for (const l of G.lines) {
    if (l.owner !== co.id || !l.route || !l.route.ok) continue;
    if (l.stats.lf > 1 && co.cash > l.cars * Net.TRAINS[l.train].cost * 1.5) Sim.setTrains(G, l, l.trains + 1);
    else if (l.stats.lf < 0.25 && l.trains > Math.max(1, Math.ceil(l.route.need / 2))) Sim.setTrains(G, l, l.trains - 1);
    if (l.trains === 0 && co.cash > l.cars * Net.TRAINS[l.train].cost * 2) Sim.setTrains(G, l, Math.max(1, Math.ceil(l.route.need / 2)));
  }
  // aggressive rivals price under the player
  if (co.ai.kind === 'aggressive' && G.history.length >= tune.rivalUndercutAfterMonths) {
    if (!co.priceWar) { co.priceWar = true; Sim.news(G, '경제', `${co.name}, 운임 ${Math.round((1 - tune.rivalUndercut) * 100)}% 인하. ${me.name}과 가격 경쟁 돌입`, co.id); }
    co.settings.fareBase = Math.min(tune.fareBase, me.settings.fareBase * tune.rivalUndercut);
    co.settings.farePerKm = Math.min(tune.farePerKm, me.settings.farePerKm * tune.rivalUndercut);
  }
  // cut costs when losing money, spend on maintenance when rich
  if (co.last && co.last.profit < 0) { co.settings.maintTrack = 0.9; co.settings.marketing = 0; }
  else if (co.cash > 40 * k) { co.settings.maintTrack = 1; co.settings.marketing = Math.min(0.4 * k, co.cash * 0.003); }
  if (co.cash < -2) Sim.borrow(G, co, -co.cash + 5 * k);
  if (co.cash > 60 * k && co.debt > 0) Sim.repay(G, co, Math.min(co.debt, co.cash - 40 * k));
};

/** Every few weeks: maybe start a new project. */
AI.think = function (G, co) {
  const w = G.world;
  const room = Sim.loanLimit(G, co) - co.debt;
  const budget = co.cash + Math.max(0, room) * (0.6 + 0.4 * co.ai.boldness);
  if (budget < 18 * (w.econScale || 1)) return;
  const projects = AI.candidates(G, co);
  if (!projects.length) return;
  projects.sort((a, b) => b.score - a.score);
  const pick = projects[Math.floor(rng() * Math.min(3, projects.length))];
  AI.build(G, co, pick, budget);
  void w;
};

AI.candidates = function (G, co) {
  const w = G.world, cs = w.cities, out = [];
  const k = w.econScale || 1; // towns sit k times farther apart than on the base map
  const home = cs[co.ai.home] || w.capital;
  const playerServes = c => G.stations.some(s => s.owner === 0 && U.dist(s.x, s.z, c.x, c.z) < c.R * 1.3);
  const mineIn = c => G.stations.find(s => s.owner === co.id && U.dist(s.x, s.z, c.x, c.z) < c.R * 1.2);
  const budget = co.cash + Math.max(0, Sim.loanLimit(G, co) - co.debt) * (0.6 + 0.4 * co.ai.boldness);
  if (co.ai.kind === 'metro') {
    const c = [...cs].sort((a, b) => b.pop - a.pop)[rng() < 0.7 ? 0 : 1] || home;
    const has = G.lines.some(l => l.owner === co.id && l.metroCity === c.id);
    if (c.R > 1.2 && !has && budget > 120) out.push({ type: 'metro', city: c, score: c.pop / 1e5 });
  }
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
    const A = cs[i], B = cs[j];
    const d = U.dist(A.x, A.z, B.x, B.z);
    if (d < 6 || d > (co.ai.kind === 'intercity' ? 110 : 60) * k) continue;
    if (d * 1.5 + 20 > budget) continue;
    if (co.ai.kind === 'regional' && U.dist(A.x, A.z, home.x, home.z) > 45 * k && U.dist(B.x, B.z, home.x, home.z) > 45 * k) continue;
    // already linked by this company?
    const near = (s, c) => { const st = G.stationById(s); return st && U.dist(st.x, st.z, c.x, c.z) < c.R * 1.6 + 0.5; };
    if (G.lines.some(l => l.owner === co.id && l.stops.some(s => near(s, A)) && l.stops.some(s => near(s, B)))) continue;
    let score = Math.sqrt(A.pop * B.pop) * A.econ * B.econ * Math.exp(-d / (40 * k)) / (d / k * 1.2 + 10) / 1e4;
    if (co.ai.kind === 'aggressive' && playerServes(A) && playerServes(B)) score *= 3;
    if (co.ai.kind === 'intercity') score *= d > 30 * k ? 1.6 : 0.6;
    if (mineIn(A) || mineIn(B)) score *= 1.4;
    out.push({ type: 'link', A, B, d, score: score * (0.7 + rng() * 0.6) });
  }
  return out;
};

/** Finds a station spot near (x,z) facing rot; reuses the company's own station when close. */
AI.station = function (G, co, city, x, z, rot, budget, preferUnder, street) {
  const own = G.stations.find(s => s.owner === co.id && U.dist(s.x, s.z, x, z) < Math.max(1.2, city.R * 0.6));
  if (own) return { st: own, cost: 0 };
  const levels = preferUnder ? [['tunnel', 22], ['elevated', 18], ['ground', 0]] : [['ground', 0], ['elevated', 16], ['elevated', 28], ['elevated', 48], ['tunnel', 22]];
  for (const [level, hm] of levels) {
    if (street) { const chk = Net.checkStation(G, x, z, rot, level, hm, co.id); if (chk.ok && chk.cost < budget) return { plan: { x, z, rot, level, hm, chk }, cost: chk.cost }; continue; }
    for (let ring = 0; ring < 6; ring++) {
      const tries = ring === 0 ? 1 : 6;
      for (let k = 0; k < tries; k++) {
        const a = k / tries * Math.PI * 2 + ring;
        const px = x + Math.cos(a) * ring * 0.18, pz = z + Math.sin(a) * ring * 0.18;
        const chk = Net.checkStation(G, px, pz, rot, level, hm, co.id);
        if (chk.ok && chk.cost < budget) return { plan: { x: px, z: pz, rot, level, hm, chk }, cost: chk.cost };
      }
    }
  }
  return null;
};

AI.build = function (G, co, p, budget) {
  if (p.type === 'metro') return AI.buildMetro(G, co, p.city, budget);
  // first try stations inside the towns; if the line cannot get out, settle for stations on the outskirts
  if (!AI.buildPair(G, co, p, budget, false)) AI.buildPair(G, co, p, budget, true);
};

/** Plans and builds one line between two towns. Returns true when construction started. */
AI.buildPair = function (G, co, p, budget, edge) {
  const { A, B } = p;
  const ang = Math.atan2(B.z - A.z, B.x - A.x);
  const rich = budget > 150;
  // big places with money: a central underground station; otherwise a station on the edge facing the other city
  const spot = (c, s) => {
    const centre = !edge && rich && c.pop > 1.5e6;
    const k = edge ? 1.25 : centre ? 0.15 : c.pop > 2e5 ? 0.55 : 0.85;
    const x = c.x + Math.cos(ang) * s * c.R * k, z = c.z + Math.sin(ang) * s * c.R * k;
    const sn = !centre && !edge && World.snapStreet(G.world, x, z, 0.2);
    return sn ? { x: sn.x, z: sn.z, rot: sn.rot, under: false, street: true } : { x, z, rot: ang, under: centre };
  };
  const pa = spot(A, 1), pb = spot(B, -1);
  const sa = AI.station(G, co, A, pa.x, pa.z, pa.rot, budget * 0.35, pa.under, pa.street);
  if (!sa) { co.ai.why = 'no station A ' + A.name; return false; }
  const sb = AI.station(G, co, B, pb.x, pb.z, pb.rot, budget * 0.35, pb.under, pb.street);
  if (!sb) { co.ai.why = 'no station B ' + B.name; return false; }
  const temp = [];
  const mk = q => q.st || { id: -1 - temp.length, owner: co.id, x: q.plan.x, z: q.plan.z, rot: q.plan.rot, level: q.plan.level, y: q.plan.chk.y };
  const stA = mk(sa); temp.push(stA); const stB = mk(sb); temp.push(stB);
  const dx = stB.x - stA.x, dz = stB.z - stA.z, d = Math.hypot(dx, dz);
  if (d < 1) return false;
  const ux = dx / d, uz = dz / d;
  // leave each town on its own leg, then cross the country
  const outA = edge ? 0.4 : Math.max(0.4, A.R * 1.35 - U.dist(stA.x, stA.z, A.x, A.z)), outB = edge ? 0.4 : Math.max(0.4, B.R * 1.35 - U.dist(stB.x, stB.z, B.x, B.z));
  if (outA + outB > d * 0.8) return false;
  const bend = (rng() - 0.5) * d * 0.06;
  const nx = -uz, nz = ux;
  const along = (st, sign, out) => {
    const c = Math.cos(st.rot), sn = Math.sin(st.rot), k = (c * ux + sn * uz) * sign >= 0 ? 1 : -1;
    return Math.abs(c * ux + sn * uz) > 0.5 ? [st.x + c * k * out, st.z + sn * k * out] : [st.x + ux * sign * out, st.z + uz * sign * out];
  };
  const ctrl = [along(stA, 1, outA), [stA.x + dx * 0.5 + nx * bend, stA.z + dz * 0.5 + nz * bend], along(stB, -1, outB)];
  const hs = co.ai.kind === 'intercity' && d > 45 && budget > 110;
  const added = temp.filter(q => q.id < 0);
  G.stations.push(...added);
  const options = [];
  const cityModes = [['ground', 0], ['elevated', 24], ['elevated', 45], ['tunnel', 26]];
  const midModes = [['ground', 0], ['elevated', 30], ['tunnel', 35]];
  let tries = 0;
  const elec = budget > d * 1.6 + 60;
  outer: for (const [m2, h2] of midModes) for (const [m1, h1] of cityModes) {
    if (tries++ > 9) break outer;
    const plan = { a: stA, b: stB, ctrl, legs: [{ mode: m1, h: h1, straight: true }, { mode: m2, h: h2 }, { mode: m2, h: h2 }, { mode: m1, h: h1, straight: true }], hs, elec };
    const sm = Net.sampleTrack(G, plan);
    if (!sm) continue;
    const chk = Net.checkTrack(G, sm, co.id);
    if (chk.ok) { options.push({ plan, sm, chk }); if (options.length >= 2) break outer; }
    else co.ai.why = 'track: ' + chk.reason;
  }
  for (const q of added) G.stations.splice(G.stations.indexOf(q), 1);
  if (!options.length) return false;
  options.sort((a, b) => a.chk.cost - b.chk.cost);
  const best = options[0];
  const T = !elec ? 'dmu' : d > 70 && hs ? 'hsr' : d > 30 ? 'exp' : 'emu';
  const carsCost = Net.TRAINS[T].cost * Net.TRAINS[T].def * 2;
  const total = best.chk.cost + sa.cost + sb.cost + carsCost;
  if (total > budget) { co.ai.why = 'budget ' + total.toFixed(0) + '>' + budget.toFixed(0); return false; }
  if (co.cash < total) Sim.borrow(G, co, total - co.cash + 3);
  if (co.cash < total) return true;
  const realA = sa.st || Sim.addStation(G, co.id, sa.plan.x, sa.plan.z, sa.plan.rot, sa.plan.level, sa.plan.hm, sa.plan.chk);
  const realB = sb.st || Sim.addStation(G, co.id, sb.plan.x, sb.plan.z, sb.plan.rot, sb.plan.level, sb.plan.hm, sb.plan.chk);
  if (!realA || !realB) return true;
  best.plan.a = realA; best.plan.b = realB;
  const sm2 = Net.sampleTrack(G, best.plan);
  const chk2 = Net.checkTrack(G, sm2, co.id);
  if (!chk2.ok) return true;
  const t = Sim.addTrack(G, co.id, best.plan, sm2, chk2);
  if (!t) return true;
  const line = Sim.addLine(G, co.id, [realA.id, realB.id], T, { name: `${A.name.slice(0, 2)}${B.name.slice(0, 2)}선`, headPeak: d > 40 ? 20 : 12, headOff: d > 40 ? 40 : 20 });
  line.pendingTrains = 2;
  co.pending = co.pending || [];
  co.pending.push(line.id);
  co.ai.why = '';
  Sim.news(G, '산업', `${co.name}, ${A.name}–${B.name} ${Math.round(d * G.world.kmPerUnit)}km 노선 착공. 개통 목표 ${Sim.monthText(t.done)}`, co.id);
  return true;
};

AI.buildMetro = function (G, co, city, budget) {
  const n = city.R > 3 ? 4 : 3;
  const ang = rng() * Math.PI;
  const span = city.R * 0.75;
  const stops = [];
  let spent = 0;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) - 0.5;
    const x = city.x + Math.cos(ang) * span * 2 * t, z = city.z + Math.sin(ang) * span * 2 * t;
    const s = AI.station(G, co, city, x, z, ang, (budget - spent) * 0.25, true);
    if (!s) return;
    stops.push(s); spent += s.cost;
  }
  // build stations, then tunnels between neighbours
  const real = [];
  for (const s of stops) {
    const st = s.st || Sim.addStation(G, co.id, s.plan.x, s.plan.z, s.plan.rot, s.plan.level, s.plan.hm, s.plan.chk);
    if (!st) return;
    real.push(st);
  }
  for (let i = 0; i + 1 < real.length; i++) {
    if (G.tracks.some(t => t.owner === co.id && ((t.a === real[i].id && t.b === real[i + 1].id) || (t.b === real[i].id && t.a === real[i + 1].id)))) continue;
    let ok = false;
    for (const depth of [24, 34, 46]) {
      const plan = { a: real[i], b: real[i + 1], ctrl: [], legs: [{ mode: 'tunnel', h: depth }], hs: false, elec: true };
      const sm = Net.sampleTrack(G, plan); const chk = Net.checkTrack(G, sm, co.id);
      if (!chk.ok) continue;
      if (co.cash < chk.cost) Sim.borrow(G, co, chk.cost - co.cash + 2);
      if (Sim.addTrack(G, co.id, plan, sm, chk)) { ok = true; break; }
    }
    if (!ok) return;
  }
  const line = Sim.addLine(G, co.id, real.map(s => s.id), 'emu', { name: `${city.name} 도시철도`, headPeak: 6, headOff: 10, cars: 6 });
  line.metroCity = city.id;
  line.pendingTrains = 4;
  co.pending = co.pending || [];
  co.pending.push(line.id);
  Sim.news(G, '산업', `${co.name}, ${city.name} 지하철 착공. 정거장 ${real.length}곳`, co.id);
};

/** Daily: put trains on lines whose tracks have opened. */
AI.daily = function (G, co) {
  if (!co.pending || !co.pending.length) return;
  co.pending = co.pending.filter(id => {
    const l = G.lines.find(q => q.id === id);
    if (!l) return false;
    Net.routeLine(G, l);
    if (!l.route.ok) return true;
    const n = Math.min(l.pendingTrains || 2, Math.max(1, l.route.need));
    if (co.cash < n * l.cars * Net.TRAINS[l.train].cost) Sim.borrow(G, co, n * l.cars * Net.TRAINS[l.train].cost - co.cash + 2);
    Sim.setTrains(G, l, n);
    if (l.trains > 0) Sim.news(G, '교통', `${co.name} ${l.name} 개통`, co.id);
    return l.trains === 0;
  });
};
