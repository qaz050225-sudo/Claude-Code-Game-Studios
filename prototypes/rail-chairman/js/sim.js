// PROTOTYPE - NOT FOR PRODUCTION
// The company simulation: calendar, demand and fares, costs, loans and bankruptcy, rivals, news, saving.
'use strict';

const Sim = {};
Sim.START = Date.UTC(2026, 0, 1);

Sim.newGame = function (opt) {
  const world = World.generate(opt);
  U.currency = world.currency;
  const G = {
    opt, world, day: 0, dayFrac: 0, tod: 6 * 60, // tod: train clock, minutes after midnight
    companies: [], stations: [], tracks: [], lines: [], nextId: 1,
    news: [], month: { idx: 0 }, history: [], outcome: null, dirty: true,
    econ: { rate: tune.loanRateYear, power: 1, boom: 1 },
    startCash: tune.startCash * (world.econScale || 1) * ({ easy: 1.6, normal: 1, hard: 0.7 }[opt.difficulty || 'normal']),
  };
  Sim.attach(G);
  const r = U.makeRng(opt.seed * 31 + 5);
  const names = new Set();
  const playerName = opt.companyName || world.namer.company(world.capital.name.slice(0, 2));
  names.add(playerName);
  G.companies.push(Sim.newCompany(G, 0, playerName, U.PLAYER_COLOR, true, G.startCash));
  const nR = opt.rivals === 'random' || opt.rivals == null ? r.int(tune.rivalsMin, tune.rivalsMax) : opt.rivals;
  const kinds = ['intercity', 'metro', 'aggressive', 'regional', 'intercity', 'regional'];
  const bigCities = world.cities.filter(c => c.kind !== 'town').sort((a, b) => b.pop - a.pop);
  for (let i = 0; i < nR; i++) {
    let nm;
    for (let t = 0; t < 20; t++) { nm = world.namer.company(); if (!names.has(nm)) break; }
    names.add(nm);
    const co = Sim.newCompany(G, i + 1, nm, U.RIVAL_COLORS[i % U.RIVAL_COLORS.length], false, tune.rivalStartCash * (world.econScale || 1) * r.range(0.7, 1.4));
    co.ai = { kind: kinds[i % kinds.length], home: (bigCities[(i + 1) % Math.max(1, bigCities.length)] || world.capital).id, offset: r.int(0, 20), boldness: r.range(0.5, 1) };
    G.companies.push(co);
  }
  Sim.news(G, '사회', `${world.name} 철도 시장 개방. ${G.companies.length}개 회사가 면허를 받았다`);
  return G;
};

Sim.newCompany = function (G, id, name, color, isPlayer, cash) {
  return {
    id, name, color, isPlayer, cash, debt: 0, bankrupt: false,
    settings: { maintTrack: 1, maintCar: 1, crew: 1, staff: 1, eco: false, marketing: 0, fareBase: tune.fareBase, farePerKm: tune.farePerKm },
    distress: { noCash: 0, overLimit: 0 },
    rate: { rev: 0, retail: 0, pax: 0, cost: 0, costs: {} },
    acc: { rev: 0, cost: 0, pax: 0, built: 0, costs: {} },
    last: null, valueHist: [],
  };
};

/** Helpers that are rebuilt after loading, never saved. */
Sim.attach = function (G) {
  G.stationById = id => G.stations.find(s => s.id === id);
  G.co = id => G.companies[id];
  G.player = () => G.companies[0];
  G._adj = null;
  G.adj = (owner, sid) => {
    if (!G._adj) {
      G._adj = new Map();
      for (const t of G.tracks) {
        if (t.done > G.day) continue;
        for (const s of [t.a, t.b]) { const k = t.owner + ':' + s; if (!G._adj.has(k)) G._adj.set(k, []); G._adj.get(k).push(t); }
      }
    }
    return G._adj.get(owner + ':' + sid) || [];
  };
  G.touch = (now) => { G._adj = null; G.dirty = true; if (now) G.dirtyNow = true; for (const l of G.lines) Net.routeLine(G, l); };
};

// ---- Calendar ----
Sim.date = function (day) { return new Date(Sim.START + day * 86400000); };
Sim.dateText = function (day) { const d = Sim.date(day); return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`; };
Sim.monthText = function (day) { const d = Sim.date(day); return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월`; };

Sim.news = function (G, tag, text, co) {
  G.news.unshift({ day: G.day, tag, text, co: co == null ? -1 : co });
  if (G.news.length > 60) G.news.pop();
  events.push({ type: 'news', tag, text });
};

// ---- Actions (player and rivals) ----

Sim.loanBase = G => tune.loanBase * (G.world.econScale || 1);
Sim.loanLimit = function (G, co) { return Sim.loanBase(G) + tune.loanAssetShare * Sim.assets(G, co); };
Sim.assets = function (G, co) {
  let v = 0;
  for (const t of G.tracks) if (t.owner === co.id) v += t.cost * 0.8;
  for (const s of G.stations) if (s.owner === co.id) v += s.cost * 0.8;
  for (const l of G.lines) if (l.owner === co.id) v += l.trains * l.cars * Net.TRAINS[l.train].cost * 0.7;
  return v;
};
Sim.value = function (G, co) { return co.cash - co.debt + Sim.assets(G, co); };

Sim.spend = function (G, co, m, what) {
  co.cash -= m;
  co.acc.built += m;
  if (co.isPlayer) events.push({ type: 'spend', m, what });
};

Sim.borrow = function (G, co, m) {
  const room = Sim.loanLimit(G, co) - co.debt;
  m = Math.min(m, room);
  if (m <= 0.001) return 0;
  co.debt += m; co.cash += m;
  return m;
};
Sim.repay = function (G, co, m) {
  m = Math.min(m, co.debt, Math.max(0, co.cash));
  co.debt -= m; co.cash -= m;
  return m;
};

Sim.addStation = function (G, owner, x, z, rot, level, hm, check) {
  const co = G.co(owner);
  if (check.cost > co.cash) return null;
  const st = { id: G.nextId++, owner, x, z, rot, level, hm, y: check.y, cost: check.cost, name: Net.nameStation(G, x, z), done: G.day + Math.round(tune.buildDaysStation * (level === 'tunnel' ? 2 : level === 'elevated' ? 1.4 : 1)) };
  G.stations.push(st);
  Sim.spend(G, co, check.cost, 'station');
  G.touch();
  return st;
};

Sim.addTrack = function (G, owner, plan, sampled, check) {
  const co = G.co(owner);
  if (check.cost > co.cash) return null;
  const t = {
    id: G.nextId++, owner, a: plan.a.id, b: plan.b.id, ctrl: plan.ctrl.map(p => [p[0], p[1]]), legs: plan.legs.map(l => ({ mode: l.mode, h: l.h, straight: !!l.straight })),
    hs: !!plan.hs, elec: !!plan.elec, cost: check.cost, len: sampled.len, s: sampled.s, legSeq: sampled.legSeq, bb: sampled.bb,
    km: { g: check.kmG, v: check.kmV, t: check.kmT }, done: G.day + check.days,
  };
  G.tracks.push(t);
  Sim.spend(G, co, check.cost, 'track');
  G.touch();
  return t;
};

Sim.removeTrack = function (G, t) {
  if (G.lines.some(l => l.route && l.route.links.some(k => k.track === t))) return '이 선로를 쓰는 노선이 있습니다';
  G.tracks.splice(G.tracks.indexOf(t), 1);
  G.co(t.owner).cash += t.cost * (t.done > G.day ? 0.8 : tune.refundShare);
  G.touch();
  return '';
};
Sim.removeStation = function (G, s) {
  if (G.tracks.some(t => t.a === s.id || t.b === s.id)) return '연결된 선로를 먼저 철거하십시오';
  G.stations.splice(G.stations.indexOf(s), 1);
  G.co(s.owner).cash += s.cost * (s.done > G.day ? 0.8 : tune.refundShare);
  G.touch();
  return '';
};

Sim.LINE_COLORS = [0xe2492a, 0x1d6fb8, 0x3a9d4f, 0xe0a21b, 0x8c4fb0, 0x14939a, 0xc2577e, 0x6b7a2d, 0x5a4fcf, 0x9b5a2a];
Sim.addLine = function (G, owner, stops, train, opts = {}) {
  const T = Net.TRAINS[train];
  const own = G.lines.filter(l => l.owner === owner);
  const co = G.co(owner);
  const line = {
    id: G.nextId++, owner, name: opts.name || `${own.length + 1}호선`, color: co.isPlayer ? Sim.LINE_COLORS[own.length % Sim.LINE_COLORS.length] : co.color,
    stops: stops.slice(), train, cars: opts.cars || T.def, trains: 0, headPeak: opts.headPeak || 10, headOff: opts.headOff || 15,
    start: 330, end: 1440, fareMul: 1, stats: { pax: 0, rev: 0, lf: 0 },
  };
  G.lines.push(line);
  Net.routeLine(G, line);
  if (opts.trains) Sim.setTrains(G, line, opts.trains);
  G.dirty = true;
  return line;
};

/** Buys or sells trains for a line; returns the money moved (negative when bought). */
Sim.setTrains = function (G, line, n) {
  const co = G.co(line.owner), T = Net.TRAINS[line.train];
  n = Math.max(0, Math.round(n));
  const per = T.cost * line.cars;
  if (n > line.trains) {
    const can = Math.floor(Math.max(0, co.cash) / per);
    const add = Math.min(n - line.trains, can);
    if (add <= 0) return 0;
    Sim.spend(G, co, add * per, 'train'); line.trains += add;
  } else if (n < line.trains) {
    co.cash += (line.trains - n) * per * tune.trainResale; line.trains = n;
  }
  Net.routeLine(G, line); G.dirty = true;
  return line.trains;
};

Sim.setCars = function (G, line, cars) {
  const co = G.co(line.owner), T = Net.TRAINS[line.train];
  cars = U.clamp(Math.round(cars), T.min, T.max);
  const diff = (cars - line.cars) * line.trains * T.cost;
  if (diff > 0 && diff > co.cash) return false;
  if (diff > 0) Sim.spend(G, co, diff, 'train'); else co.cash -= diff * tune.trainResale;
  line.cars = cars; G.dirty = true;
  return true;
};

Sim.setTrainType = function (G, line, type) {
  if (type === line.train) return true;
  const co = G.co(line.owner), A = Net.TRAINS[line.train], B = Net.TRAINS[type];
  const cars = U.clamp(line.cars, B.min, B.max);
  const refund = line.trains * line.cars * A.cost * tune.trainResale, price = line.trains * cars * B.cost;
  if (price - refund > co.cash) return false;
  co.cash += refund; Sim.spend(G, co, price, 'train');
  line.train = type; line.cars = cars;
  Net.routeLine(G, line); G.dirty = true;
  return true;
};

Sim.removeLine = function (G, line) {
  const co = G.co(line.owner);
  co.cash += line.trains * line.cars * Net.TRAINS[line.train].cost * tune.trainResale;
  G.lines.splice(G.lines.indexOf(line), 1);
  G.dirty = true;
};

// ---- Time ----

/** Advances the calendar by d game days (fractional). */
Sim.advance = function (G, d) {
  if (G.outcome) return;
  G.dayFrac += d;
  while (G.dayFrac >= 1) {
    G.dayFrac -= 1;
    const before = Sim.date(G.day).getUTCMonth();
    G.day++;
    Sim.daily(G);
    if (Sim.date(G.day).getUTCMonth() !== before) Sim.monthly(G);
    if (G.outcome) return;
  }
};

Sim.daily = function (G) {
  // construction finished today
  let opened = false;
  for (const t of G.tracks) if (t.done === G.day) { opened = true; if (t.owner === 0) events.push({ type: 'opened', what: 'track' }); }
  for (const s of G.stations) if (s.done === G.day) { opened = true; if (s.owner === 0) events.push({ type: 'opened', what: 'station', id: s.id }); }
  if (opened) G.touch();
  if (G.dirty && (G.dirtyNow || G.day - (G.demandDay || -99) >= 6)) { Sim.computeDemand(G); G.dirty = false; G.dirtyNow = false; G.demandDay = G.day; }
  for (const co of G.companies) {
    if (co.bankrupt) continue;
    const inc = (co.rate.rev + co.rate.retail) / 30, out = co.rate.cost / 30;
    co.cash += inc - out;
    co.acc.rev += inc; co.acc.cost += out; co.acc.pax += co.rate.pax / 30;
    for (const k in co.rate.costs) co.acc.costs[k] = (co.acc.costs[k] || 0) + co.rate.costs[k] / 30;
    // distress: out of cash, or over the loan limit
    co.distress.noCash = co.cash < 0 ? co.distress.noCash + 1 : 0;
    co.distress.overLimit = co.debt > Sim.loanLimit(G, co) + 0.01 ? co.distress.overLimit + 1 : 0;
    const limit = tune.graceMonths * 30;
    if (co.isPlayer && (co.distress.noCash === 60 || co.distress.overLimit === 60)) Sim.news(G, '경영', `${co.name}, 자금 경색 두 달째. 채권단이 상환 계획을 요구했다`, co.id);
    if (co.isPlayer && (co.distress.noCash === 150 || co.distress.overLimit === 150)) Sim.news(G, '경영', `${co.name}, 파산 신청까지 한 달. 이사회 긴급 소집`, co.id);
    if (co.distress.noCash >= limit || co.distress.overLimit >= limit) Sim.bankrupt(G, co);
    if (!co.isPlayer && !co.bankrupt) AI.daily(G, co);
    if (!co.isPlayer && !co.bankrupt && (G.day + co.ai.offset) % Math.round(tune.rivalThinkDays) === 0 && G.day >= tune.rivalFirstBuildDay) AI.think(G, co);
  }
  if (G.companies[0].bankrupt) return;
};

Sim.bankrupt = function (G, co) {
  co.bankrupt = true;
  const why = co.distress.noCash >= tune.graceMonths * 30 ? '현금이 바닥난 채 6개월' : '대출 한도를 넘긴 채 6개월';
  Sim.news(G, '경영', `${co.name} 파산. ${why}을 버티지 못했다`, co.id);
  if (co.isPlayer) { G.outcome = { win: false, reason: why, day: G.day }; events.push({ type: 'over' }); return; }
  G.lines = G.lines.filter(l => l.owner !== co.id);
  G.tracks = G.tracks.filter(t => t.owner !== co.id);
  G.stations = G.stations.filter(s => s.owner !== co.id);
  G.touch();
};

Sim.monthly = function (G) {
  const d = Sim.date(G.day);
  const label = Sim.monthText(G.day - 1);
  let total = 0;
  for (const co of G.companies) {
    if (co.bankrupt) continue;
    // interest and tax are booked at month end
    const interest = co.debt * G.econ.rate / 12;
    co.cash -= interest; co.acc.cost += interest; co.acc.costs.interest = interest;
    const profit = co.acc.rev - co.acc.cost;
    const tax = profit > 0 ? profit * tune.taxRate : 0;
    co.cash -= tax; co.acc.cost += tax; co.acc.costs.tax = tax;
    co.last = { label, rev: co.acc.rev, cost: co.acc.cost, costs: co.acc.costs, pax: co.acc.pax, built: co.acc.built, profit: co.acc.rev - co.acc.cost };
    co.valueHist.push({ label, value: Sim.value(G, co), cash: co.cash, pax: co.acc.pax, profit: co.last.profit });
    if (co.valueHist.length > 120) co.valueHist.shift();
    total += co.acc.pax;
    co.acc = { rev: 0, cost: 0, pax: 0, built: 0, costs: {} };
  }
  for (const co of G.companies) if (!co.bankrupt) co.share = total > 0 ? co.last.pax / total : 0;
  G.history.push({ label, total });
  // yearly growth in January
  if (d.getUTCMonth() === 0) Sim.yearly(G);
  Events.monthly(G);
  for (const co of G.companies) if (!co.isPlayer && !co.bankrupt) AI.tune(G, co);
  G.dirty = true;
  // win check
  const me = G.player();
  const rivals = G.companies.filter(c => !c.isPlayer && !c.bankrupt);
  const myV = Sim.value(G, me);
  const leads = !me.bankrupt && me.share > tune.winShare && rivals.every(c => Sim.value(G, c) < myV);
  G.leadMonths = leads ? (G.leadMonths || 0) + 1 : 0;
  if (!G.wonOnce && G.leadMonths >= tune.winHoldMonths && G.history.length >= tune.winMinMonths) {
    G.outcome = { win: true, day: G.day, share: me.share, value: myV };
    Sim.news(G, '경제', `${me.name}, 국내 철도 승객 ${U.pct(me.share)} 차지하며 업계 1위로`, 0);
    events.push({ type: 'win' });
  }
  events.push({ type: 'month', label });
};

Sim.yearly = function (G) {
  const w = G.world;
  for (const c of w.cities) {
    const served = G.stations.some(s => U.dist(s.x, s.z, c.x, c.z) < c.R * 1.1 && s.done <= G.day);
    const g = w.growth * G.econ.boom + (served ? tune.stationGrowthBonus : 0) + (c.kind === 'town' ? -0.004 : 0.002);
    c.pop *= 1 + g;
    for (const b of c.blocks) { b.res *= 1 + g; b.jobs *= 1 + g; }
  }
  World.buildDemand(w);
  w.population = w.cities.reduce((s, c) => s + c.pop, 0);
  Sim.news(G, '사회', `통계청: 지난해 인구 ${U.pct(w.growth, 1)} 증가, 총인구 ${U.people(w.population)}`);
};

// ---- Demand: where people go, and whether they take the train ----

Sim.computeDemand = function (G) {
  const w = G.world, D = w.dem, dw = D.w;
  const cellOf = k => D.at.get(k);
  const lam = tune.logitPerMin;
  // 1. per company, the lines that run and their stations
  const nets = [];
  for (const co of G.companies) {
    co.rate = { rev: 0, retail: 0, pax: 0, cost: 0, costs: {} };
    if (co.bankrupt) { nets.push(null); continue; }
    const lines = G.lines.filter(l => l.owner === co.id && l.route && l.route.ok && l.trains > 0);
    nets.push(lines.length ? { co, lines } : null);
    for (const l of G.lines) if (l.owner === co.id) l.stats = { pax: 0, rev: 0, lf: 0, crowd: l.stats ? l.stats.crowd || 0 : 0 };
  }
  for (const s of G.stations) s.board = 0;
  // 2. shortest generalised cost between stations, per company
  for (const net of nets) {
    if (!net) continue;
    const st = net.co.settings;
    const vot = tune.valueOfTimePerMin * G.world.wealth;
    const relPen = Math.max(0, 1 - Math.min(st.maintTrack, st.maintCar)) * 14;
    const staffPen = [3, 0, -1.5][st.staff];
    const stations = new Set();
    for (const l of net.lines) for (const s of l.stops) stations.add(s);
    net.stations = [...stations];
    net.idx = new Map(net.stations.map((s, i) => [s, i]));
    const nodes = []; // (line, stop index)
    const byStation = net.stations.map(() => []);
    for (const l of net.lines) l.stops.forEach((s, i) => { byStation[net.idx.get(s)].push(nodes.length); nodes.push({ l, i, s }); });
    const wait = l => (l.route.head.peak * 0.4 + l.route.head.off * 0.6) / 2 * tune.waitWeight + Math.max(0, (l.stats.crowd || 0) - 0.85) * 25;
    const fareB = l => st.fareBase * l.fareMul, fareK = l => st.farePerKm * l.fareMul;
    net.gc = []; net.prev = []; net.fare = []; net.km = []; net.time = [];
    for (let si = 0; si < net.stations.length; si++) {
      const N = nodes.length;
      const cost = new Float64Array(N).fill(Infinity), fare = new Float64Array(N), km = new Float64Array(N), time = new Float64Array(N), prev = new Int32Array(N).fill(-1);
      const open = [];
      for (const ni of byStation[si]) {
        const l = nodes[ni].l;
        time[ni] = wait(l) + relPen + staffPen; fare[ni] = fareB(l);
        cost[ni] = time[ni] + fare[ni] / vot; open.push(ni);
      }
      const done = new Uint8Array(N);
      while (open.length) {
        let bi = 0; for (let k = 1; k < open.length; k++) if (cost[open[k]] < cost[open[bi]]) bi = k;
        const u = open[bi]; open[bi] = open[open.length - 1]; open.pop();
        if (done[u]) continue; done[u] = 1;
        const { l, i } = nodes[u];
        // ride along the line
        for (const di of [-1, 1]) {
          const j = i + di;
          if (j < 0 || j >= l.stops.length) continue;
          const leg = l.route.legs[Math.min(i, j)];
          const v = u + di; // nodes of a line are contiguous
          const t2 = time[u] + leg.sec / 60, f2 = fare[u] + leg.km * fareK(l);
          const c2 = t2 + f2 / vot;
          if (c2 < cost[v]) { cost[v] = c2; time[v] = t2; fare[v] = f2; km[v] = km[u] + leg.km; prev[v] = u; open.push(v); }
        }
        // change to another line here
        for (const v of byStation[net.idx.get(nodes[u].s)]) {
          if (v === u) continue;
          const l2 = nodes[v].l;
          const t2 = time[u] + tune.transferMin + wait(l2), f2 = fare[u] + fareB(l2) * 0.5;
          const c2 = t2 + f2 / vot;
          if (c2 < cost[v]) { cost[v] = c2; time[v] = t2; fare[v] = f2; km[v] = km[u]; prev[v] = u; open.push(v); }
        }
      }
      // best arrival node per station
      const gc = new Float64Array(net.stations.length).fill(Infinity), best = new Int32Array(net.stations.length).fill(-1);
      for (let n = 0; n < N; n++) { const ti = net.idx.get(nodes[n].s); if (cost[n] < gc[ti]) { gc[ti] = cost[n]; best[ti] = n; } }
      net.gc.push(gc); net.prev.push({ prev, best }); net.fare.push(Array.from(best, b => b >= 0 ? fare[b] : 0)); net.km.push(Array.from(best, b => b >= 0 ? km[b] : 0));
    }
    net.nodes = nodes;
    net.mkt = 0.25 * Math.log(1 + st.marketing / 0.3) / lam;
  }
  // 3. coverage: demand cells within walking distance of a station that is served
  const cover = new Map(); // cell -> [{n: netIndex, si, walk, w}]
  const Rk = tune.catchmentKm;
  nets.forEach((net, ni) => {
    if (!net) return;
    net.stations.forEach((sid, si) => {
      const s = G.stationById(sid);
      if (!s || s.done > G.day) return;
      for (let j = Math.floor(s.z - Rk - 1); j <= Math.floor(s.z + Rk + 1); j++) for (let i = Math.floor(s.x - Rk - 1); i <= Math.floor(s.x + Rk + 1); i++) {
        if (i < 0 || j < 0 || i >= dw) continue;
        const k = j * dw + i, q = cellOf(k);
        if (!q || q.res + q.jobs + q.tour <= 0) continue;
        const d = U.dist(i + 0.5, j + 0.5, s.x, s.z);
        const wgt = U.clamp(1 - d / (Rk + 0.75), 0, 1);
        if (wgt <= 0) continue;
        let a = cover.get(k); if (!a) cover.set(k, a = []);
        a.push({ n: ni, si, walk: Math.max(0.3, d * 0.8) * tune.walkMinPerKm, w: wgt, sid });
      }
    });
  });
  const cells = [...cover.keys()];
  // 4. trips from each covered cell (production-constrained gravity), split between rail and road
  // local trips fall off within a town or two; a thinner long-distance share reaches far cities
  const decay = tune.distanceDecayKm, lDecay = tune.longDecayKm, lShare = tune.longTripShare;
  const reachOf = d => Math.exp(-d / decay) + lShare * Math.exp(-d / lDecay);
  const attrQ = q => q.jobs + q.tour * 2.2 + q.res * 0.15;
  const attr = k => attrQ(cellOf(k));
  if (!w.denCache || w.denCacheYear !== Sim.date(G.day).getUTCFullYear()) { w.denCache = new Map(); w.denCacheYear = Sim.date(G.day).getUTCFullYear(); }
  const den = w.denCache;
  for (const i of cells) {
    if (den.has(i)) continue;
    const xi = i % dw + 0.5, zi = Math.floor(i / dw) + 0.5;
    let s = 0;
    for (const q of D.list) { const d = Math.max(0.6, U.dist(xi, zi, q.x, q.z)); s += attrQ(q) * reachOf(d); }
    den.set(i, s);
  }
  const vot0 = tune.valueOfTimePerMin;
  const loads = new Map(); // line id -> Float64Array per link direction
  let total = 0;
  const flowsByNet = nets.map(() => new Map()); // key si*1000+ti -> flow
  for (const i of cells) {
    const ci = cover.get(i);
    const xi = i % dw + 0.5, zi = Math.floor(i / dw) + 0.5;
    const qi = cellOf(i);
    const prod = qi.res * tune.tripsPerResident * G.econ.boom;
    const dn = den.get(i);
    if (prod <= 0 || dn <= 0) continue;
    const econ = qi.econ || 1;
    const vot = vot0 * econ;
    const bigCity = qi.city >= 0 && G.world.cities[qi.city].pop > 1e6;
    for (const j of cells) {
      if (j === i) continue;
      const cj = cover.get(j);
      const xj = j % dw + 0.5, zj = Math.floor(j / dw) + 0.5;
      const d = Math.max(0.6, U.dist(xi, zi, xj, zj));
      const qj = cellOf(j);
      const T = prod * attrQ(qj) * reachOf(d) / dn;
      if (T < 5) continue;
      // road option
      const sameCity = qi.city === qj.city && qi.city >= 0;
      const carMin = tune.carMinutesFixed + d / tune.carKmh * 60 * (sameCity && bigCity ? 1.6 : 1);
      const carGC = carMin + d * tune.carCostPerKm / vot;
      let sumE = Math.exp(-lam * carGC);
      const opts = [];
      // each company's best rail option between the two cells
      for (let a = 0; a < ci.length; a++) {
        const A = ci[a], net = nets[A.n];
        for (let b = 0; b < cj.length; b++) {
          const B = cj[b];
          if (B.n !== A.n || B.si === A.si) continue;
          const gcR = net.gc[A.si][B.si];
          if (!isFinite(gcR)) continue;
          const fare = net.fare[A.si][B.si];
          const tot = A.walk + B.walk + gcR - fare / (tune.valueOfTimePerMin * G.world.wealth) + fare / vot - net.mkt;
          let o = opts.find(q => q.n === A.n);
          const reach = Math.log(A.w * B.w + 1e-6);
          if (!o) { o = { n: A.n, gc: tot, reach, si: A.si, ti: B.si, fare }; opts.push(o); }
          else if (tot - reach < o.gc - o.reach) Object.assign(o, { gc: tot, reach, si: A.si, ti: B.si, fare });
        }
      }
      if (!opts.length) continue;
      for (const o of opts) { o.e = Math.exp(-lam * o.gc + o.reach); sumE += o.e; }
      for (const o of opts) {
        const f = T * o.e / sumE;
        if (f < 1) continue;
        const key = o.si * 4096 + o.ti;
        const m = flowsByNet[o.n];
        m.set(key, (m.get(key) || 0) + f);
      }
    }
  }
  // 5. assign station-to-station flows to lines, with capacity
  nets.forEach((net, ni) => {
    if (!net) return;
    const co = net.co, flows = flowsByNet[ni];
    const linkLoad = new Map(net.lines.map(l => [l, new Float64Array(l.stops.length * 2)]));
    const paths = [];
    for (const [key, f] of flows) {
      const si = Math.floor(key / 4096), ti = key % 4096;
      const P = net.prev[si];
      let n = P.best[ti];
      const used = [];
      let guard = 0;
      while (n >= 0 && guard++ < 500) {
        const p = P.prev[n];
        if (p >= 0 && net.nodes[p].l === net.nodes[n].l) {
          const l = net.nodes[n].l, i0 = net.nodes[p].i, i1 = net.nodes[n].i;
          const slot = Math.min(i0, i1) * 2 + (i1 > i0 ? 0 : 1);
          used.push([l, slot]);
        }
        n = p;
      }
      for (const [l, slot] of used) linkLoad.get(l)[slot] += f;
      paths.push({ si, ti, f, used });
    }
    // peak-hour load factor per line
    const factor = new Map();
    for (const l of net.lines) {
      const T = Net.TRAINS[l.train];
      const capH = 60 / l.route.head.peak * l.cars * T.cap;
      const arr = linkLoad.get(l);
      let mx = 0; for (const v of arr) mx = Math.max(mx, v);
      const peak = mx / 30 * tune.peakShare;
      const lf = peak / Math.max(1, capH);
      l.stats.lf = lf; l.stats.crowd = lf;
      factor.set(l, lf > 1.3 ? 1.3 / lf : 1);
    }
    let pax = 0, rev = 0;
    for (const p of paths) {
      let k = 1; for (const [l] of p.used) k = Math.min(k, factor.get(l));
      const f = p.f * k;
      const fare = net.fare[p.si][p.ti];
      pax += f; rev += f * fare;
      const lset = new Set(p.used.map(u => u[0]));
      for (const l of lset) { l.stats.pax += f / lset.size; l.stats.rev += f * fare / lset.size; }
      const s = G.stationById(net.stations[p.si]); if (s) s.board += f;
    }
    co.rate.pax = pax; co.rate.rev = rev;
    total += pax;
  });
  // station shops: rent from covered commercial jobs
  for (const s of G.stations) {
    if (s.done > G.day) continue;
    const co = G.co(s.owner);
    if (co.bankrupt) continue;
    let jobs = 0;
    for (let j = Math.floor(s.z - 1); j <= Math.floor(s.z + 1); j++) for (let i = Math.floor(s.x - 1); i <= Math.floor(s.x + 1); i++) {
      if (i < 0 || j < 0 || i >= dw) continue;
      const q = cellOf(j * dw + i); if (q && U.dist(i + 0.5, j + 0.5, s.x, s.z) < tune.catchmentKm + 0.5) jobs += q.com;
    }
    co.rate.retail += jobs * tune.retailPerJob * (s.board > 0 ? 1 : 0.3);
  }
  for (const co of G.companies) if (!co.bankrupt) Sim.costRates(G, co);
  G.railTotal = total;
};

/** Monthly operating costs of a company, by item. */
Sim.costRates = function (G, co) {
  const st = co.settings, c = { track: 0, station: 0, car: 0, power: 0, fuel: 0, staff: 0, marketing: 0 };
  for (const t of G.tracks) {
    if (t.owner !== co.id || t.done > G.day) continue;
    c.track += (t.km.g * tune.maintGroundKm + t.km.v * tune.maintElevatedKm + t.km.t * tune.maintTunnelKm + (t.elec ? t.len * tune.maintCatenaryKm : 0)) * (t.hs ? 1.4 : 1) * st.maintTrack;
  }
  for (const s of G.stations) {
    if (s.owner !== co.id || s.done > G.day) continue;
    c.station += (s.level === 'tunnel' ? tune.stationCostUnder : s.level === 'elevated' ? tune.stationCostElevated : tune.stationCostGround) * [0.55, 1, 1.6][st.staff];
  }
  for (const l of G.lines) {
    if (l.owner !== co.id) continue;
    const T = Net.TRAINS[l.train];
    c.car += l.trains * l.cars * tune.carMaintPerMonth * T.maint * st.maintCar;
    if (!l.route || !l.route.ok || l.trains <= 0) continue;
    const carKm = 2 * l.route.deps * l.route.km * l.cars * 30;
    if (T.elec) c.power += carKm * tune.kwhPerCarKm * T.energy * tune.electricityPerKwh * G.econ.power * (st.eco ? 0.86 : 1);
    else c.fuel += carKm * tune.dieselPerCarKm * G.econ.power * 0.6;
    const trainHours = 2 * l.route.deps * l.route.oneWaySec / 3600 * 30;
    c.staff += trainHours * tune.staffPerTrainHour * st.crew * (T.hs ? 1.6 : 1);
  }
  c.marketing = st.marketing;
  co.rate.costs = c;
  co.rate.cost = Object.values(c).reduce((a, b) => a + b, 0);
};

Sim.COST_NAMES = { track: '선로 유지보수', station: '역 운영', car: '차량 정비', power: '전기 요금', fuel: '연료비', staff: '승무 인건비', marketing: '광고·홍보', interest: '대출 이자', tax: '법인세' };

// ---- Saving ----
Sim.save = function (G) {
  return JSON.stringify({
    v: 1, opt: G.opt, day: G.day, dayFrac: G.dayFrac, tod: G.tod, nextId: G.nextId, seed, econ: G.econ,
    companies: G.companies.map(c => ({ ...c, rate: undefined })),
    stations: G.stations.map(s => ({ id: s.id, owner: s.owner, x: s.x, z: s.z, rot: s.rot, level: s.level, hm: s.hm, y: s.y, cost: s.cost, name: s.name, done: s.done })),
    tracks: G.tracks.map(t => ({ id: t.id, owner: t.owner, a: t.a, b: t.b, ctrl: t.ctrl, legs: t.legs, hs: t.hs, elec: t.elec, cost: t.cost, done: t.done, km: t.km })),
    lines: G.lines.map(l => ({ ...l, route: undefined })),
    news: G.news, history: G.history, pops: G.world.cities.map(c => c.pop), growth: G.world.growth,
    when: Date.now(), label: `${G.world.name} · ${Sim.dateText(G.day)}`,
  });
};

Sim.load = function (json) {
  const d = JSON.parse(json);
  const world = World.generate(d.opt);
  U.currency = world.currency;
  const G = { opt: d.opt, world, day: d.day, dayFrac: d.dayFrac || 0, tod: d.tod || 360, nextId: d.nextId, companies: [], stations: d.stations, tracks: [], lines: [], news: d.news || [], history: d.history || [], outcome: null, dirty: true, econ: d.econ || { rate: tune.loanRateYear, power: 1, boom: 1 }, month: {} };
  Sim.attach(G);
  seed = d.seed;
  G.companies = d.companies.map(c => Object.assign(Sim.newCompany(G, c.id, c.name, c.color, c.isPlayer, c.cash), c, { rate: { rev: 0, retail: 0, pax: 0, cost: 0, costs: {} } }));
  world.growth = d.growth || world.growth;
  (d.pops || []).forEach((p, i) => {
    const c = world.cities[i]; if (!c) return;
    const k = p / c.pop; c.pop = p;
    for (const b of c.blocks) { b.res *= k; b.jobs *= k; }
  });
  World.buildDemand(world);
  for (const t of d.tracks) {
    const plan = { a: G.stationById(t.a), b: G.stationById(t.b), ctrl: t.ctrl, legs: t.legs, hs: t.hs, elec: t.elec };
    if (!plan.a || !plan.b) continue;
    const sm = Net.sampleTrack(G, plan);
    G.tracks.push(Object.assign({}, t, { len: sm.len, s: sm.s, legSeq: sm.legSeq, bb: sm.bb }));
  }
  G.lines = d.lines.map(l => Object.assign({}, l));
  G.touch();
  return G;
};

Sim.slots = function () {
  const out = [];
  for (const k of ['auto', '1', '2', '3']) {
    try {
      const raw = localStorage.getItem('railchair.save.' + k);
      if (raw) { const meta = JSON.parse(raw); out.push({ slot: k, label: meta.label, when: meta.when }); }
      else out.push({ slot: k, empty: true });
    } catch (e) { out.push({ slot: k, empty: true }); }
  }
  return out;
};
Sim.saveTo = function (G, slot) {
  try { localStorage.setItem('railchair.save.' + slot, Sim.save(G)); return true; } catch (e) { return false; }
};
Sim.loadFrom = function (slot) {
  const raw = localStorage.getItem('railchair.save.' + slot);
  return raw ? Sim.load(raw) : null;
};

// ---- Economy news and incidents ----
const Events = {};
Events.monthly = function (G) {
  const roll = rng();
  if (roll < 0.09) {
    const up = rng() < 0.5;
    G.econ.rate = U.clamp(G.econ.rate + (up ? 0.0025 : -0.0025), 0.01, 0.12);
    Sim.news(G, '경제', `중앙은행, 기준금리 ${up ? '인상' : '인하'}. 기업 대출 금리 연 ${(G.econ.rate * 100).toFixed(2)}%`);
  } else if (roll < 0.15) {
    const k = rng() < 0.55 ? 1.08 : 0.94;
    G.econ.power = U.clamp(G.econ.power * k, 0.6, 1.8);
    Sim.news(G, '산업', `산업용 전기요금 ${k > 1 ? '8% 인상' : '6% 인하'}. 철도 운영사 비용 ${k > 1 ? '부담 커져' : '숨통'}`);
  } else if (roll < 0.2) {
    const k = rng() < 0.5 ? 1.05 : 0.95;
    G.econ.boom = U.clamp(G.econ.boom * k, 0.7, 1.3);
    Sim.news(G, '경제', k > 1 ? '소비 회복세 뚜렷. 주말 이동 수요 늘어' : '경기 둔화 우려. 기업들 출장 줄인다');
  } else if (roll < 0.24) {
    const c = G.world.cities[Math.floor(rng() * G.world.cities.length)];
    c.tourAppeal *= 1.15;
    for (const b of c.blocks) b.tour *= 1.15;
    Sim.news(G, '문화', `${c.name}, 국제 행사 유치 확정. 관광객 증가 예상`);
  }
  // incidents depend on maintenance
  for (const co of G.companies) {
    if (co.bankrupt) continue;
    const lines = G.lines.filter(l => l.owner === co.id && l.trains > 0);
    if (!lines.length) continue;
    const m = Math.min(co.settings.maintTrack, co.settings.maintCar);
    const p = 0.035 * Math.pow(2 - m, 3) * (co.settings.crew === 1 ? 1.25 : 0.8);
    if (rng() < p) {
      const l = lines[Math.floor(rng() * lines.length)];
      const what = m < 0.85 ? ['선로 균열', '차량 출입문 고장', '전차선 단전'] : ['신호 장애', '차량 고장', '선로 낙하물'];
      Sim.news(G, '사고', `${co.name} ${l.name}, ${what[Math.floor(rng() * what.length)]}로 운행 지연. 승객 불만 잇따라`, co.id);
      l.stats.crowd = (l.stats.crowd || 0) + 0.3;
    }
  }
};
