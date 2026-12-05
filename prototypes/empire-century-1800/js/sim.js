// PROTOTYPE - NOT FOR PRODUCTION
// Question: 휴대폰 화면에서 촘촘한 세계지도와 프로빈스 운영, 전선 전쟁을 끊김 없이 실시간으로 즐길 수 있을까?
// Date: 2026-12-05
// 시뮬레이션: 날짜, 경제, 병력, 이동·전투·점령, 전쟁과 강화, 외교, 기술, 사건, AI, 점수, 저장.
// 모든 무작위는 rng() (index.html), 모든 수치는 tune.<이름> (config.js).
'use strict';

const PERS = ['agg', 'bld', 'stb', 'dip'];
const PERS_NAME = { agg: '호전형', bld: '내정형', stb: '안정형', dip: '외교형' };
const DIFF = [
  { id: 'easy', name: '쉬움', mix: { agg: 0.07, bld: 0.43, stb: 0.43, dip: 0.07 }, bonus: 'easy_bonus', desc: 'AI는 대부분 안정형·내정형. 플레이어 혜택이 가장 크다.' },
  { id: 'normal', name: '보통', mix: { agg: 0.2, bld: 0.3, stb: 0.3, dip: 0.2 }, bonus: 'normal_bonus', desc: 'AI 성향이 고루 섞이고, 플레이어 혜택이 조금 있다.' },
  { id: 'hard', name: '어려움', mix: { agg: 0.25, bld: 0.25, stb: 0.25, dip: 0.25 }, bonus: 'hard_bonus', desc: 'AI 성향이 골고루 퍼진다. 혜택 없음.' },
  { id: 'real', name: '현실', mix: null, bonus: 'hard_bonus', desc: 'AI가 실제 역사에 가깝게 움직이고, 역사 속 선택을 한다. 혜택 없음.' },
];
const MONTHS_KO = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];

let G = null;         // 게임 전체 상태 (저장 대상)
let MD = null;        // 지도 정적 데이터
let NP = 0;           // 프로빈스 수
const TECH = {};      // id → 기술
const EV = {};        // id → 사건

// ---------------------------------------------------------------- 지도 정적 데이터
function initStatic() {
  MD = window.MAPDATA;
  NP = MD.prov.length;
  MD.px = new Float32Array(NP); MD.py = new Float32Array(NP); MD.area = new Int32Array(NP); MD.coastal = new Uint8Array(NP);
  MD.nb = []; MD.sea = []; MD.name = []; MD.pop0 = new Float32Array(NP); MD.dev0 = new Uint8Array(NP); MD.own0 = new Int16Array(NP);
  MD.bbox = [];
  MD.prov.forEach((p, i) => {
    MD.px[i] = p[0] + 0.5; MD.py[i] = p[1] + 0.5; MD.area[i] = p[2]; MD.pop0[i] = p[3]; MD.dev0[i] = p[4]; MD.own0[i] = p[5];
    MD.coastal[i] = p[6]; MD.name[i] = p[7]; MD.nb[i] = p[8]; MD.sea[i] = p[9]; MD.bbox[i] = [p[10], p[11], p[12], p[13]];
  });
  MD.coastList = []; for (let i = 0; i < NP; i++) if (MD.coastal[i]) MD.coastList.push(i);
  MD.lonOf = x => x / MD.K + MD.LON0; MD.latOf = y => MD.LAT0 - y / MD.K;
  MD.xOf = lon => (lon - MD.LON0) * MD.K; MD.yOf = lat => (MD.LAT0 - lat) * MD.K;
  window.TECHS.forEach(t => { TECH[t.id] = t; });
  window.EVENTS.list.forEach(e => { EV[e.id] = e; });
  SYSTEM_EVENTS.forEach(e => { EV[e.id] = e; });
}
function pdist(a, b) { // 프로빈스 사이 지도 거리 (날짜변경선 감안)
  let dx = Math.abs(MD.px[a] - MD.px[b]); dx = Math.min(dx, MD.W - dx);
  const dy = MD.py[a] - MD.py[b]; return Math.sqrt(dx * dx + dy * dy);
}
function inBoxes(i, boxes) {
  const lon = MD.lonOf(MD.px[i]), lat = MD.latOf(MD.py[i]);
  return boxes.some(b => lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3]);
}

// ---------------------------------------------------------------- 새 게임
function newGame(playerId, diffId) {
  const list = window.NATIONS.list;
  const N = list.length;
  const diff = DIFF.find(d => d.id === diffId) || DIFF[1];
  G = {
    v: 1, day: 0, player: list.findIndex(n => n.id === playerId), diff: diff.id, ended: false, continued: false,
    prov: { owner: Int16Array.from(MD.own0), ctrl: Int16Array.from(MD.own0), dev: Float32Array.from(MD.dev0), pop: Float32Array.from(MD.pop0), siege: new Float32Array(NP), siegeBy: new Int16Array(NP).fill(-1) },
    nations: [], armies: [], wars: [], nextArmy: 1, nextWar: 1, fired: {}, pending: [], news: [], battles: {}, lastScoreRank: [],
  };
  list.forEach((d, i) => {
    let pers = d.pers;
    if (diff.mix) { // 난이도별 성향 분포 (AI 실력은 그대로)
      let r = rng(), acc = 0; pers = 'stb';
      for (const k of PERS) { acc += diff.mix[k]; if (r < acc) { pers = k; break; } }
    }
    G.nations.push({
      i, id: d.id, name: d.name, color: d.color, alive: !d.dormant, pers, eff: d.eff, res: d.res, law: d.law, parliament: !!d.parliament,
      gold: 0, stab: 60, prestige: d.prestige, upkeep: 3, techs: [], research: null, prog: 0, bonuses: [],
      rel: new Array(N).fill(0), allies: [], trades: [], truce: {}, capital: -1, vote: null, income: 0, inc: {}, target: 0,
      soldiers: 0, score: 0, nbrs: [], colonizing: -1, warCheck: 4 + Math.floor(rng() * 8), flag: d.flag,
    });
  });
  // 시작 기술: 1800년 이전 기술은 행정 효율이 높은 나라일수록 이미 가지고 있다
  G.nations.forEach(n => {
    for (const t of window.TECHS) if (t.year <= 1800 && t.req.length === 0 && n.res >= 0.7) n.techs.push(t.id);
    if (n.res >= 0.95) ['skirmish'].forEach(id => { if (!n.techs.includes(id)) n.techs.push(id); });
  });
  // 시작 관계: 이웃은 약간 경계, 역사적 사이
  const R = (a, b, v) => { const x = idx(a), y = idx(b); if (x < 0 || y < 0) return; G.nations[x].rel[y] = v; G.nations[y].rel[x] = v; };
  R('FRA', 'GBR', -60); R('FRA', 'AUS', -50); R('FRA', 'RUS', -20); R('FRA', 'CIS', 70); R('FRA', 'NED', 50); R('FRA', 'ESP', 30);
  R('GBR', 'AUS', 40); R('GBR', 'POR', 70); R('GBR', 'HAN', 80); R('RUS', 'OTT', -50); R('RUS', 'SWE', -20); R('RUS', 'PER', -40);
  R('AUS', 'PRU', -10); R('CHN', 'KOR', 70); R('USA', 'GBR', -20); R('MAR', 'GBR', -40); R('MAR', 'HYD', -20); R('SIK', 'AFG', -40);
  R('BUR', 'SIA', -50); R('SIA', 'VIE', -30); R('OTT', 'PER', -30); R('SAU', 'OTT', -50); R('JAP', 'KOR', 10);
  // 시작 동맹과 무역 (역사적)
  const AL = (a, b) => allyNations(idx(a), idx(b)); const TR = (a, b) => setTrade(idx(a), idx(b), true);
  AL('GBR', 'POR'); AL('GBR', 'HAN'); AL('FRA', 'CIS'); AL('FRA', 'NED'); AL('AUS', 'NAP'); AL('CHN', 'KOR');
  TR('GBR', 'POR'); TR('GBR', 'USA'); TR('GBR', 'RUS'); TR('FRA', 'ESP'); TR('FRA', 'NED'); TR('NED', 'JAP'); TR('CHN', 'GBR'); TR('AUS', 'PRU'); TR('SWE', 'DEN');
  // 수도
  G.nations.forEach(n => { if (n.alive) setCapital(n); });
  recountNations();
  // 시작 병력과 국고
  G.nations.forEach(n => {
    if (!n.alive) return;
    n.upkeep = { agg: 4, stb: 4, bld: 3, dip: 3 }[n.pers];
    computeIncome(n); n.target = manpowerTarget(n); n.gold = Math.max(10, n.income * tune.start_gold_months);
    spawnArmies(n, n.target); n.research = pickResearch(n);
  });
  const p = G.nations[G.player];
  p.upkeep = 3;
  computeScores();
  news(`${dateStr()} · ${p.name}의 통치가 시작되었습니다.`, 'info');
  return G;
}
function idx(id) { return G.nations.findIndex(n => n.id === id); }
function nat(x) { return typeof x === 'number' ? G.nations[x] : G.nations[idx(x)]; }
function isPlayer(n) { return n.i === G.player; }
function diffBonus(n) { if (!isPlayer(n)) return 0; const d = DIFF.find(x => x.id === G.diff) || DIFF[1]; return CONFIG[d.bonus].value; }

function setCapital(n) {
  const d = window.NATIONS.list[n.i];
  const cx = MD.xOf(d.cap[0]), cy = MD.yOf(d.cap[1]);
  let best = -1, bd = 1e18;
  for (let i = 0; i < NP; i++) {
    if (G.prov.owner[i] !== n.i) continue;
    let dx = Math.abs(MD.px[i] - cx); dx = Math.min(dx, MD.W - dx); const dy = MD.py[i] - cy, dd = dx * dx + dy * dy;
    if (dd < bd) { bd = dd; best = i; }
  }
  n.capital = best;
}

// ---------------------------------------------------------------- 날짜
function dateOf(day) { const d = new Date(Date.UTC(1800, 0, 1 + day)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }; }
function dateStr(day = G.day) { const t = dateOf(day); return `${t.y}년 ${t.m}월 ${t.d}일`; }
function year() { return dateOf(G.day).y; }
function monthsBetween(a, b) { return (b - a) / 30.44; }

// ---------------------------------------------------------------- 국가 집계
function recountNations() {
  const N = G.nations.length;
  const pop = new Float64Array(N), dev = new Float64Array(N), cnt = new Int32Array(N), coast = new Int32Array(N);
  const nb = G.nations.map(() => new Set());
  for (let i = 0; i < NP; i++) {
    const o = G.prov.owner[i]; if (o < 0) continue;
    pop[o] += G.prov.pop[i]; dev[o] += G.prov.dev[i]; cnt[o]++; if (MD.coastal[i]) coast[o]++;
    for (const j of MD.nb[i]) { const q = G.prov.owner[j]; if (q !== o && q >= 0) nb[o].add(q); }
    for (const j of MD.sea[i]) { const q = G.prov.owner[j]; if (q !== o && q >= 0) nb[o].add(q); }
  }
  G.nations.forEach(n => {
    n.pop = pop[n.i]; n.dev = dev[n.i]; n.provs = cnt[n.i]; n.coast = coast[n.i]; n.nbrs = [...nb[n.i]];
    if (n.alive && n.provs === 0) eliminate(n);
    if (n.alive && (n.capital < 0 || G.prov.owner[n.capital] !== n.i)) setCapital(n);
  });
}
function hasNeighborUnowned(n) {
  for (let i = 0; i < NP; i++) if (G.prov.owner[i] === n.i) for (const j of MD.nb[i]) if (G.prov.owner[j] < 0) return true;
  return false;
}

// ---------------------------------------------------------------- 보너스·기술 효과
function fx(n, key) {
  let v = 0;
  for (const id of n.techs) { const t = TECH[id]; if (t && t.fx[key]) v += t.fx[key]; }
  for (const b of n.bonuses) if (b.k === key) v += b.v;
  return v;
}
function era(n) { let e = 0; for (const id of n.techs) { const t = TECH[id]; if (t && t.fx.era) e = Math.max(e, t.fx.era); } return e; }
function addBonus(n, k, v, months) { n.bonuses.push({ k, v, until: G.day + Math.round(months * 30.44) }); }

// ---------------------------------------------------------------- 경제
function provTax(i, n) {
  const dev = G.prov.dev[i];
  return G.prov.pop[i] / 1000 * tune.tax_per_million * n.eff * (1 + (dev - 5) * tune.dev_tax_bonus);
}
function computeIncome(n) {
  let tax = 0, coast = 0;
  for (let i = 0; i < NP; i++) {
    if (G.prov.owner[i] !== n.i || G.prov.ctrl[i] !== n.i) continue;
    tax += provTax(i, n); if (MD.coastal[i]) coast++;
  }
  const bonus = 1 + diffBonus(n);
  const stabF = 0.7 + n.stab * 0.006;
  tax *= (1 + fx(n, 'tax')) * stabF * bonus;
  let trade = coast * tune.coast_trade;
  for (const j of n.trades) { const m = G.nations[j]; if (m.alive) trade += tune.trade_income * (0.6 + Math.min(1.4, Math.sqrt(Math.max(0, m.income || 5) / 15))); }
  trade *= (1 + fx(n, 'trade')) * bonus;
  const reps = n.reparations || 0;
  const up = upkeepCost(n);
  n.inc = { tax, trade, upkeep: up, reps };
  n.income = tax + trade + reps - up;
  return n.income;
}
function upkeepMult(level) { return CONFIG['upkeep_mult_' + level].value; }
function moraleCap(n) { return CONFIG['morale_cap_' + n.upkeep].value * (1 + fx(n, 'mor')); }
function upkeepCost(n, level = n.upkeep) {
  return n.soldiers / 10000 * tune.upkeep_per_10k * upkeepMult(level) * (n.law === 'volunteer' ? tune.volunteer_cost : 1);
}
function atWarAny(n) { return G.wars.some(w => w.a.includes(n.i) || w.d.includes(n.i)); }
function manpowerTarget(n) {
  const war = atWarAny(n);
  const rate = n.law === 'volunteer' ? (war ? tune.volunteer_war : tune.volunteer_peace) : (war ? tune.conscript_war : tune.conscript_peace);
  const male = n.pop * 1000 * 0.5;
  const eff = Math.min(1, 0.25 + n.eff * 0.8);
  return male * rate * eff * (1 + fx(n, 'man')) * (1 + diffBonus(n) * 0.6);
}
function devCost(i) { const n = G.nations[G.prov.owner[i]]; return tune.dev_cost * G.prov.dev[i] * (1 - Math.min(0.6, fx(n, 'dev'))); }
function invest(n, i) {
  if (G.prov.owner[i] !== n.i || G.prov.dev[i] >= tune.dev_max) return false;
  const c = devCost(i); if (n.gold < c) return false;
  n.gold -= c; G.prov.dev[i] += 1; G.prov.pop[i] *= 1.02; return true;
}

// ---------------------------------------------------------------- 군대
function strength(a) { const n = G.nations[a.nat]; return a.soldiers * (0.35 + 0.65 * a.morale) * (0.6 + 0.4 * Math.min(1, a.supply)) * (1 + fx(n, 'cbt')) * (1 + diffBonus(n) * 0.5); }
function nationArmies(n) { return G.armies.filter(a => a.nat === n.i); }
function newArmy(n, prov, soldiers) {
  const a = { id: G.nextArmy++, nat: n.i, prov, soldiers, morale: moraleCap(n) * 0.8, supply: moraleCap(n), path: [], prog: 0, cost: 0, home: prov, mode: isPlayer(n) ? 'hold' : 'auto', retreat: 0, think: 0 };
  G.armies.push(a); return a;
}
function spawnArmies(n, total) {
  const k = Math.max(1, Math.min(tune.max_armies, Math.ceil(total / tune.army_size)));
  const own = []; for (let i = 0; i < NP; i++) if (G.prov.owner[i] === n.i) own.push(i);
  own.sort((a, b) => G.prov.pop[b] - G.prov.pop[a]);
  for (let s = 0; s < k; s++) {
    const p = s === 0 ? n.capital : own[Math.min(own.length - 1, Math.floor(s * own.length / k))];
    newArmy(n, p >= 0 ? p : n.capital, total / k);
  }
  n.soldiers = total;
}
function armyAt(p) { return G.armies.filter(a => a.prov === p && a.path.length === 0); }
function removeArmy(a) { const k = G.armies.indexOf(a); if (k >= 0) G.armies.splice(k, 1); if (UI_STATE.army === a.id) UI_STATE.army = 0; }

// 지나갈 수 있는 땅: 자기 땅, 동맹, 전쟁 중인 적과 그 점령지, 무주지
function passable(n, p) {
  const o = G.prov.owner[p], c = G.prov.ctrl[p];
  if (o < 0) return true;
  if (o === n.i || c === n.i) return true;
  if (n.allies.includes(o) || n.allies.includes(c)) return true;
  if (atWar(n.i, o) || atWar(n.i, c)) return true;
  return false;
}
function edgeDays(n, a, b, sea) {
  const d = pdist(a, b);
  if (sea === 2) return tune.embark_days + d / (tune.sea_px_day * (1 + fx(n, 'sea')));
  const v = tune.march_px_day * (1 + fx(n, 'move'));
  return (d / v) * (sea ? 1.6 : 1) + (sea ? 2 : 0);
}
// 다익스트라. 바닷길(2)은 해안에서 목표 해안으로만 (먼 해외 원정)
function findPath(n, from, to, opts = {}) {
  if (from === to) return [];
  const dist = new Map([[from, 0]]), prev = new Map(), heap = [[0, from]];
  const pop = () => { let bi = 0; for (let k = 1; k < heap.length; k++) if (heap[k][0] < heap[bi][0]) bi = k; return heap.splice(bi, 1)[0]; };
  let expanded = 0; const limit = opts.limit || 2500;
  while (heap.length) {
    const [d, u] = pop(); if (d > dist.get(u)) continue;
    if (u === to) break;
    if (++expanded > limit) break;
    const relax = (v, kind) => {
      if (v !== to && !passable(n, v)) return;
      const nd = d + edgeDays(n, u, v, kind);
      if (nd < (dist.has(v) ? dist.get(v) : 1e18)) { dist.set(v, nd); prev.set(v, u); heap.push([nd, v]); }
    };
    for (const v of MD.nb[u]) relax(v, 0);
    for (const v of MD.sea[u]) relax(v, 1);
    if (opts.ocean && MD.coastal[u]) for (const v of opts.ocean) if (v !== u) relax(v, 2);
  }
  if (!prev.has(to)) return null;
  const path = []; let c = to; while (c !== from) { path.unshift(c); c = prev.get(c); }
  return path;
}
// 육로가 없으면 바다 건너 (출발지 근처 해안 → 목표 근처 해안)
function routeTo(n, from, to) {
  if (!passable(n, to) && G.prov.owner[to] >= 0) return null;
  let p = findPath(n, from, to, { limit: 900 });
  if (p) return p;
  const landing = MD.coastList.filter(c => passable(n, c)).sort((a, b) => pdist(a, to) - pdist(b, to)).slice(0, 4);
  if (MD.coastal[to] && !landing.includes(to)) landing.unshift(to);
  p = findPath(n, from, to, { ocean: landing, limit: 4000 });
  return p;
}
function orderMove(a, to) {
  const n = G.nations[a.nat];
  if (a.prov === to) { a.path = []; return true; }
  const p = routeTo(n, a.prov, to); if (!p || !p.length) return false;
  a.path = p; a.prog = 0; a.cost = legCost(a); return true;
}
function legCost(a) {
  const n = G.nations[a.nat], b = a.path[0];
  const kind = MD.nb[a.prov].includes(b) ? 0 : MD.sea[a.prov].includes(b) ? 1 : 2;
  return Math.max(0.5, edgeDays(n, a.prov, b, kind) * (a.retreat > 0 ? 0.7 : 1));
}

// ---------------------------------------------------------------- 하루
function dailyTick() {
  const before = dateOf(G.day);
  G.day++;
  const now = dateOf(G.day);
  // 이동
  for (const a of G.armies) {
    if (a.retreat > 0) a.retreat--;
    if (!a.path.length) continue;
    a.prog += 1;
    if (a.prog >= a.cost) {
      const next = a.path.shift(); const n = G.nations[a.nat];
      if (!passable(n, next) && G.prov.owner[next] >= 0) { a.path = []; continue; }
      a.prov = next; a.prog = 0;
      if (a.path.length) a.cost = legCost(a);
    }
  }
  resolveBattles();
  sieges();
  supplyAndMorale();
  if (now.m !== before.m) monthlyTick(now);
}

function sidesAt(armies) {
  // 첫 군대와 그 적들로 두 편을 나눈다
  for (const a of armies) {
    const foes = armies.filter(b => atWar(a.nat, b.nat));
    if (!foes.length) continue;
    const friends = armies.filter(b => !atWar(a.nat, b.nat) && foes.some(f => atWar(b.nat, f.nat)));
    return [friends, foes];
  }
  return null;
}
function resolveBattles() {
  const byProv = new Map();
  for (const a of G.armies) { if (a.retreat > 0 || a.path.length && a.prog > 0.5) continue; if (!byProv.has(a.prov)) byProv.set(a.prov, []); byProv.get(a.prov).push(a); }
  const active = {};
  for (const [p, list] of byProv) {
    if (list.length < 2) continue;
    const s = sidesAt(list); if (!s) continue;
    const [A, B] = s;
    const owner = G.prov.ctrl[p];
    const strA = A.reduce((t, a) => t + strength(a), 0) * (A.some(a => a.nat === owner || G.nations[a.nat].allies.includes(owner)) ? tune.defender_bonus : 1);
    const strB = B.reduce((t, a) => t + strength(a), 0) * (B.some(a => a.nat === owner || G.nations[a.nat].allies.includes(owner)) ? tune.defender_bonus : 1);
    const lossA = strB * tune.battle_damage, lossB = strA * tune.battle_damage;
    const apply = (side, loss) => {
      const tot = side.reduce((t, a) => t + a.soldiers, 0) || 1;
      for (const a of side) {
        const l = Math.min(a.soldiers, loss * a.soldiers / tot);
        a.soldiers -= l; a.morale = Math.max(0, a.morale - (l / Math.max(1, a.soldiers + l)) * tune.morale_damage);
        G.prov.pop[G.prov.owner[p] >= 0 ? p : p] *= 0.99995;
      }
      return Math.min(tot, loss);
    };
    const la = apply(A, lossA), lb = apply(B, lossB);
    // 전쟁 점수: 전투 손실
    for (const w of G.wars) {
      const aSide = sideOf(w, A[0].nat), bSide = sideOf(w, B[0].nat);
      if (aSide && bSide && aSide !== bSide) { const v = (lb - la) / 20000; if (aSide === 'a') w.battle += v; else w.battle -= v; w.battle = Math.max(-40, Math.min(40, w.battle)); }
    }
    active[p] = { a: A[0].nat, b: B[0].nat };
    const broken = side => side.reduce((t, a) => t + a.morale * a.soldiers, 0) / Math.max(1, side.reduce((t, a) => t + a.soldiers, 0)) < tune.retreat_morale || side.reduce((t, a) => t + a.soldiers, 0) < 1500;
    const ba = broken(A), bb = broken(B);
    if (ba || bb) {
      const loser = ba && !bb ? A : bb && !ba ? B : (strA < strB ? A : B);
      const winner = loser === A ? B : A;
      battleEnd(p, winner, loser);
    }
  }
  G.battles = active;
}
function battleEnd(p, winner, loser) {
  const wn = G.nations[winner[0].nat], ln = G.nations[loser[0].nat];
  wn.prestige += 1; ln.prestige = Math.max(0, ln.prestige - 1);
  for (const a of loser) retreatArmy(a);
  const pl = G.player;
  if (winner.some(a => a.nat === pl) || loser.some(a => a.nat === pl)) {
    const won = winner.some(a => a.nat === pl);
    news(`${dateStr()} · ${MD.name[p]} 전투: ${won ? '승리!' : '패배.'} ${ln.name} 군이 물러났습니다.`, won ? 'good' : 'bad', p);
    sfx(won ? 'win' : 'lose');
  }
}
function retreatArmy(a) {
  const n = G.nations[a.nat];
  if (a.soldiers < 1500) { removeArmy(a); return; }
  // 가장 가까운 자기 편 땅
  let best = -1, bd = 1e9;
  const q = [a.prov], seen = new Set([a.prov]);
  while (q.length && seen.size < 400) {
    const u = q.shift();
    const c = G.prov.ctrl[u];
    if (u !== a.prov && (c === n.i || n.allies.includes(c)) && !armyAt(u).some(b => atWar(b.nat, n.i))) { const d = pdist(a.prov, u); if (d < bd) { bd = d; best = u; } if (best >= 0 && seen.size > 30) break; }
    for (const v of MD.nb[u].concat(MD.sea[u])) if (!seen.has(v)) { seen.add(v); q.push(v); }
  }
  if (best < 0) best = n.capital;
  a.retreat = 20; a.siege = 0;
  if (!orderMove(a, best)) { a.path = []; a.prov = n.capital; }
}

function sieges() {
  const atProv = new Map();
  for (const a of G.armies) { if (a.path.length || a.retreat > 0) continue; if (!atProv.has(a.prov)) atProv.set(a.prov, []); atProv.get(a.prov).push(a); }
  for (const [p, list] of atProv) {
    const c = G.prov.ctrl[p], o = G.prov.owner[p];
    if (list.some(a => list.some(b => atWar(a.nat, b.nat)))) continue; // 전투 중
    const lead = list[0], n = G.nations[lead.nat];
    let mode = null;
    if (o < 0 && c < 0) mode = 'col';
    else if (c >= 0 && atWar(n.i, c)) mode = 'siege';
    else if (o >= 0 && c !== o && (o === n.i || n.allies.includes(o)) && c >= 0 && atWar(n.i, c)) mode = 'siege';
    if (!mode) { if (G.prov.siegeBy[p] >= 0) { G.prov.siege[p] = 0; G.prov.siegeBy[p] = -1; } continue; }
    if (mode === 'col') {
      if (!isPlayer(n) && n.colonizing !== p) continue;
      if (G.prov.siegeBy[p] !== n.i) { G.prov.siegeBy[p] = n.i; G.prov.siege[p] = 0; }
      G.prov.siege[p] += 1 + fx(n, 'col');
      for (const a of list) if (a.nat === n.i) a.soldiers *= 1 - tune.colonize_attrition;
      const need = tune.colonize_days + G.prov.dev[p] * 5;
      if (G.prov.siege[p] >= need) {
        G.prov.owner[p] = G.prov.ctrl[p] = n.i; G.prov.siege[p] = 0; G.prov.siegeBy[p] = -1; n.colonizing = -1;
        dirtyProv(p, true); recountNations();
        if (isPlayer(n)) { news(`${dateStr()} · ${MD.name[p]}${josa(MD.name[p], '을/를')} 영토로 편입했습니다.`, 'good', p); sfx('win'); }
      }
      continue;
    }
    const tot = list.filter(a => a.nat === n.i || n.allies.includes(a.nat)).reduce((t, a) => t + a.soldiers, 0);
    if (G.prov.siegeBy[p] !== n.i) { G.prov.siegeBy[p] = n.i; G.prov.siege[p] = 0; }
    G.prov.siege[p] += Math.max(0.3, Math.min(2.5, tot / 25000));
    const isCap = G.nations.some(m => m.capital === p && m.i === o);
    const need = tune.siege_days + G.prov.dev[p] * tune.siege_days_dev + (isCap ? tune.capital_siege_days : 0);
    if (G.prov.siege[p] >= need) {
      const newCtrl = (o === n.i || n.allies.includes(o)) ? o : n.i;
      const was = c;
      G.prov.ctrl[p] = newCtrl; G.prov.siege[p] = 0; G.prov.siegeBy[p] = -1; dirtyProv(p, false);
      const pl = G.player;
      if (n.i === pl) news(`${dateStr()} · ${MD.name[p]}${josa(MD.name[p], '을/를')} 점령했습니다.`, 'good', p);
      else if (was === pl || o === pl) news(`${dateStr()} · ${MD.name[p]}${josa(MD.name[p], '이/가')} 적에게 함락되었습니다!`, 'bad', p);
      checkCapitulation();
    }
  }
}
function supplyAndMorale() {
  for (const a of G.armies) {
    const n = G.nations[a.nat], cap = moraleCap(n), c = G.prov.ctrl[a.prov];
    const friendly = c === n.i || n.allies.includes(c);
    if (friendly) { a.supply = Math.min(cap, a.supply + 0.04); a.morale = Math.min(cap, a.morale + tune.morale_regen); }
    else {
      a.supply = Math.max(0, a.supply - 0.008 * (1 - Math.min(0.7, fx(n, 'sup'))));
      a.morale = Math.min(cap, a.morale + tune.morale_regen * 0.3);
      if (a.supply < 0.3 * cap) a.soldiers *= 1 - tune.enemy_attrition;
    }
    if (a.supply > cap) a.supply = cap;
    if (a.morale > cap) a.morale = Math.max(cap, a.morale - 0.01);
  }
}

// ---------------------------------------------------------------- 한 달
function monthlyTick(now) {
  recountNations();
  const yrs = now.y;
  for (const n of G.nations) {
    if (!n.alive) continue;
    // 보너스 만료
    n.bonuses = n.bonuses.filter(b => b.until > G.day);
    for (const k in n.truce) if (n.truce[k] <= G.day) delete n.truce[k];
    // 경제
    n.soldiers = nationArmies(n).reduce((t, a) => t + a.soldiers, 0);
    computeIncome(n);
    n.gold += n.income;
    if (n.reparations) { n.repMonths--; if (n.repMonths <= 0) n.reparations = 0; }
    // 병력: 목표를 향해 동원/해산
    n.target = manpowerTarget(n);
    if (n.gold < 0) { // 빚: 세입으로 먹여 살릴 수 있는 만큼만 남기고 해산
      const perMan = upkeepCost(Object.assign({}, n, { soldiers: 10000 })) / 10000;
      const afford = Math.max(0, n.inc.tax + n.inc.trade + n.inc.reps) * 0.9 / Math.max(1e-6, perMan);
      if (afford < n.target) { if (isPlayer(n) && !n.debtWarned) { news(`${dateStr()} · 국고가 바닥나 군대 일부를 해산합니다. 유지비 단계를 낮추거나 강화하십시오.`, 'bad'); n.debtWarned = true; } n.target = afford; }
    } else n.debtWarned = false;
    const gap = n.target - n.soldiers;
    let delta = gap > 0 ? gap * tune.mobilize_rate * (n.gold < 0 ? 0 : 1) : gap * tune.demobilize_rate;
    reinforce(n, delta);
    // 인구 증가
    const war = atWarAny(n);
    const g = (tune.pop_growth + fx(n, 'grow')) / 12 * (war ? 0.5 : 1);
    for (let i = 0; i < NP; i++) if (G.prov.owner[i] === n.i) G.prov.pop[i] *= 1 + g;
    // 연구
    research(n, 30.44);
    // 안정도: 50 쪽으로, 전쟁·빚은 깎는다
    n.stab += (50 - n.stab) * 0.02 - (war ? 0.4 : 0) - (n.gold < 0 ? 1.5 : 0);
    n.stab = Math.max(0, Math.min(100, n.stab));
    n.prestige = Math.max(0, n.prestige * 0.998);
    // 관계는 천천히 0으로
    for (let j = 0; j < n.rel.length; j++) if (j !== n.i) n.rel[j] *= 0.985;
    // 의회 표결
    if (n.vote && G.day >= n.vote.day) resolveVote(n);
  }
  // 전쟁: 빈 전쟁 정리, AI 강화
  G.wars = G.wars.filter(w => w.a.some(i => G.nations[i].alive) && w.d.some(i => G.nations[i].alive));
  for (const w of [...G.wars]) aiPeace(w);
  // AI
  for (const n of G.nations) if (n.alive && !isPlayer(n)) aiMonthly(n);
  // 사건
  checkEvents(now);
  // 점수
  computeScores();
  if (now.m === 1) { saveGame(); if (now.y >= tune.end_year && !G.ended) endGame(); }
}
function reinforce(n, delta) {
  const arm = nationArmies(n);
  if (delta > 0) {
    const home = arm.filter(a => { const c = G.prov.ctrl[a.prov]; return c === n.i || n.allies.includes(c); });
    const want = Math.max(1, Math.min(tune.max_armies, Math.ceil((n.soldiers + delta) / tune.army_size)));
    if (arm.length < want && n.capital >= 0) { newArmy(n, n.capital, delta); n.soldiers += delta; return; }
    const tgt = home.length ? home : arm;
    if (!tgt.length) { if (n.capital >= 0) newArmy(n, n.capital, delta); n.soldiers += delta; return; }
    const tot = tgt.reduce((t, a) => t + a.soldiers, 0) || 1;
    for (const a of tgt) a.soldiers += delta * (tgt.length === 1 ? 1 : (0.5 / tgt.length + 0.5 * (1 - a.soldiers / tot) / Math.max(1, tgt.length - 1)));
  } else if (delta < 0 && arm.length) {
    const tot = arm.reduce((t, a) => t + a.soldiers, 0) || 1;
    for (const a of arm) a.soldiers = Math.max(0, a.soldiers + delta * a.soldiers / tot);
    // 너무 작아진 군단은 합친다
    const want = Math.max(1, Math.ceil(arm.reduce((t, a) => t + a.soldiers, 0) / tune.army_size));
    const sorted = arm.slice().sort((a, b) => a.soldiers - b.soldiers);
    while (sorted.length > want) {
      const s = sorted.shift(); const into = sorted[sorted.length - 1];
      if (atWarAny(n) && G.prov.ctrl[s.prov] !== n.i) break;
      into.soldiers += s.soldiers; removeArmy(s);
    }
  }
  n.soldiers = nationArmies(n).reduce((t, a) => t + a.soldiers, 0);
}

// ---------------------------------------------------------------- 기술
function techCost(t) {
  const gap = t.year - year();
  const f = gap > 0 ? 1 + Math.pow(gap / tune.tech_anachronism, 2) : Math.max(0.5, 1 - (-gap) / 60);
  return tune.tech_days * f;
}
function researchSpeed(n) { return n.res * (1 + fx(n, 'res')) * (1 + diffBonus(n) * 0.6) * (0.8 + n.stab / 250); }
function techAvailable(n, t) { return !n.techs.includes(t.id) && t.req.every(r => n.techs.includes(r)); }
function research(n, days) {
  if (!n.research) n.research = pickResearch(n);
  if (!n.research) return;
  const t = TECH[n.research];
  n.prog += days * researchSpeed(n) / techCost(t);
  if (n.prog >= 1) {
    n.techs.push(t.id); n.prog = 0;
    if (isPlayer(n)) { news(`${dateStr()} · 연구 완료: ${t.name}`, 'good'); sfx('tech'); }
    n.prestige += 1;
    n.research = isPlayer(n) ? (n.queue && n.queue.length ? n.queue.shift() : pickResearch(n)) : pickResearch(n);
  }
}
function daysLeft(n) {
  if (!n.research) return Infinity;
  return (1 - n.prog) * techCost(TECH[n.research]) / researchSpeed(n);
}
function pickResearch(n) {
  const pref = { agg: { mil: 0.6 }, bld: { eco: 0.7, ind: 0.7 }, dip: { eco: 0.8, soc: 0.8 }, stb: { soc: 0.8, mil: 0.85 } }[n.pers] || {};
  let best = null, bv = 1e18;
  for (const t of window.TECHS) if (techAvailable(n, t)) { const v = techCost(t) * (pref[t.cat] || 1); if (v < bv) { bv = v; best = t.id; } }
  return best;
}

// ---------------------------------------------------------------- 전쟁
function atWar(a, b) { if (a === b || a < 0 || b < 0) return false; return G.wars.some(w => (w.a.includes(a) && w.d.includes(b)) || (w.d.includes(a) && w.a.includes(b))); }
function sideOf(w, n) { return w.a.includes(n) ? 'a' : w.d.includes(n) ? 'd' : null; }
function warBetween(a, b) { return G.wars.find(w => (w.a.includes(a) && w.d.includes(b)) || (w.d.includes(a) && w.a.includes(b))); }
function declareWar(att, def, name) {
  const A = nat(att), D = nat(def);
  if (!A || !D || !A.alive || !D.alive || A.i === D.i || atWar(A.i, D.i)) return null;
  // 동맹이면 동맹을 깬다
  if (A.allies.includes(D.i)) breakAlliance(A.i, D.i);
  const w = { id: G.nextWar++, name: name || '전쟁', a: [A.i], d: [D.i], start: G.day, battle: 0, lastOffer: G.day };
  G.wars.push(w);
  A.stab = Math.max(0, A.stab - tune.war_stability_cost);
  setTrade(A.i, D.i, false); A.rel[D.i] = D.rel[A.i] = Math.min(-60, A.rel[D.i]);
  for (const m of D.nbrs) if (m !== A.i) G.nations[m].rel[A.i] -= tune.war_relation_cost * 0.4;
  delete A.truce[D.i]; delete D.truce[A.i];
  const pl = G.player;
  if (A.i === pl || D.i === pl) {
    news(`${dateStr()} · ${A.name}${josa(A.name, '이/가')} ${D.name}에 선전포고! (${w.name})`, 'war');
    sfx('war');
    if (D.i === pl) queuePlayerEvent('war_declared', { from: A.i, war: w.id });
  } else if (A.prestige > 30 || D.prestige > 30) news(`${dateStr()} · ${A.name}${josa(A.name, '과/와')} ${D.name}의 전쟁이 시작되었습니다. (${w.name})`, 'world');
  // 방어 동맹
  for (const al of D.allies.slice()) callAlly(al, w, 'd', A.i);
  for (const al of A.allies.slice()) if (rng() < 0.5 || al === pl) callAlly(al, w, 'a', D.i);
  return w;
}
function callAlly(al, w, side, enemy) {
  const m = G.nations[al]; if (!m.alive || atWar(al, enemy)) return;
  if (sideOf(w, al)) return;
  if (al === G.player) { queuePlayerEvent('ally_call', { war: w.id, side, enemy, friend: side === 'a' ? w.a[0] : w.d[0] }); return; }
  if (m.allies.includes(enemy)) return;
  joinWarSide(al, w, side);
}
function joinWarSide(n, w, side) {
  if (sideOf(w, n)) return;
  (side === 'a' ? w.a : w.d).push(n);
  const N = G.nations[n];
  for (const e of (side === 'a' ? w.d : w.a)) { setTrade(n, e, false); N.rel[e] = Math.min(N.rel[e], -40); G.nations[e].rel[n] = Math.min(G.nations[e].rel[n], -40); }
  if (n === G.player) { news(`${dateStr()} · ${w.name}에 참전했습니다.`, 'war'); sfx('war'); }
}
function joinWar(n, friend, enemy) { // 사건용: friend 편으로 enemy와의 전쟁에 들어간다
  const N = nat(n), F = nat(friend), En = nat(enemy); if (!N || !F || !En || !N.alive || !F.alive || !En.alive) return;
  const w = warBetween(F.i, En.i);
  if (w) joinWarSide(N.i, w, sideOf(w, F.i)); else declareWar(N.i, En.i);
}
function warScore(w) { // a편 기준 −100..100
  let occA = 0, occD = 0, devA = 1, devD = 1;
  for (let i = 0; i < NP; i++) {
    const o = G.prov.owner[i], c = G.prov.ctrl[i]; if (o < 0) continue;
    if (w.a.includes(o)) { devA += G.prov.dev[i]; if (w.d.includes(c)) occD += G.prov.dev[i]; }
    else if (w.d.includes(o)) { devD += G.prov.dev[i]; if (w.a.includes(c)) occA += G.prov.dev[i]; }
  }
  const leadD = G.nations[w.d[0]], leadA = G.nations[w.a[0]];
  const capA = leadD.capital >= 0 && w.a.includes(G.prov.ctrl[leadD.capital]) ? 15 : 0;
  const capD = leadA.capital >= 0 && w.d.includes(G.prov.ctrl[leadA.capital]) ? 15 : 0;
  const s = 100 * (occA / devD - occD / devA) * 1.4 + w.battle + capA - capD;
  return Math.max(-100, Math.min(100, s));
}
// 강화안: 승자(winSide)가 점령한, 패자 편 소유 프로빈스를 전쟁 점수 안에서 고른다
function treatyFor(w, winSide, score, wantGold = true) {
  const loserList = winSide === 'a' ? w.d : w.a, winList = winSide === 'a' ? w.a : w.d;
  const cands = [];
  for (let i = 0; i < NP; i++) if (loserList.includes(G.prov.owner[i]) && winList.includes(G.prov.ctrl[i])) cands.push(i);
  cands.sort((x, y) => G.prov.dev[y] - G.prov.dev[x]);
  const provs = []; let budget = Math.abs(score);
  for (const i of cands) { const c = G.prov.dev[i] * tune.peace_province_cost; if (c <= budget) { provs.push(i); budget -= c; } }
  const leader = G.nations[loserList[0]];
  if (!leader) return { provs, gold: 0, winSide };
  let months = 0;
  if (wantGold && budget >= tune.reparation_cost) months = Math.min(24, Math.floor(budget / tune.reparation_cost));
  const gold = Math.max(0, Math.round(Math.max(0, leader.income) * months));
  return { provs, gold, winSide };
}
function makePeace(w, treaty) {
  if (!G.wars.includes(w)) return;
  const winList = treaty ? (treaty.winSide === 'a' ? w.a : w.d) : [];
  const loseList = treaty ? (treaty.winSide === 'a' ? w.d : w.a) : [];
  const transfers = [];
  if (treaty) {
    for (const i of treaty.provs) { const to = G.prov.ctrl[i]; if (winList.includes(to)) { transfers.push([i, to]); } }
    if (treaty.gold > 0) {
      const L = G.nations[loseList[0]], Wn = G.nations[winList[0]];
      const per = treaty.gold / 24; L.reparations = (L.reparations || 0) - per; L.repMonths = 24; Wn.reparations = (Wn.reparations || 0) + per; Wn.repMonths = 24;
    }
  }
  G.wars.splice(G.wars.indexOf(w), 1);
  for (const [i, to] of transfers) { G.prov.owner[i] = to; }
  // 점령 해제: 이제 서로 전쟁 중이 아닌 곳의 통제를 주인에게
  for (let i = 0; i < NP; i++) {
    const o = G.prov.owner[i], c = G.prov.ctrl[i];
    if (o !== c && !(o >= 0 && c >= 0 && atWar(o, c))) { G.prov.ctrl[i] = o; G.prov.siege[i] = 0; G.prov.siegeBy[i] = -1; dirtyProv(i, true); }
    else if (transfers.some(t => t[0] === i)) dirtyProv(i, true);
  }
  // 휴전과 위상
  const all = w.a.concat(w.d);
  for (const x of w.a) for (const y of w.d) { G.nations[x].truce[y] = G.day + tune.truce_years * 365; G.nations[y].truce[x] = G.day + tune.truce_years * 365; }
  if (treaty) { for (const x of winList) G.nations[x].prestige += 8 + transfers.length; for (const x of loseList) G.nations[x].prestige = Math.max(0, G.nations[x].prestige - 6 - transfers.length); }
  // 남의 땅에 남은 군대는 귀환
  for (const a of G.armies) if (all.includes(a.nat)) {
    const n = G.nations[a.nat];
    if (!passable(n, a.prov)) { a.path = []; const home = a.home >= 0 && G.prov.owner[a.home] === n.i ? a.home : n.capital; if (!orderMove(a, home)) a.prov = n.capital; }
  }
  recountNations();
  const pl = G.player;
  if (all.includes(pl)) {
    const t = transfers.length ? ` 프로빈스 ${transfers.length}곳이 넘어갔습니다.` : '';
    const gtxt = treaty && treaty.gold ? ` 배상금 ${Math.round(treaty.gold)}.` : '';
    news(`${dateStr()} · ${w.name} 강화 조약 체결.${t}${gtxt}`, 'info');
    sfx('peace');
  } else if (transfers.length >= 3) news(`${dateStr()} · ${w.name} 종전: ${G.nations[winList[0]].name}${josa(G.nations[winList[0]].name, '이/가')} ${transfers.length}곳을 얻었습니다.`, 'world');
}
function peaceBetween(a, b) { const w = warBetween(nat(a).i, nat(b).i); if (w) makePeace(w, null); }
function peaceAll(n) { const N = nat(n); for (const w of G.wars.filter(w => sideOf(w, N.i))) makePeace(w, null); }
function checkCapitulation() {
  // 전쟁 지도자의 모든 땅이 점령되면 항복
  for (const w of [...G.wars]) for (const side of ['a', 'd']) {
    const lead = (side === 'a' ? w.a : w.d)[0]; if (lead === undefined) continue;
    let any = false; for (let i = 0; i < NP; i++) if (G.prov.owner[i] === lead && G.prov.ctrl[i] === lead) { any = true; break; }
    if (!any) { const win = side === 'a' ? 'd' : 'a'; makePeace(w, treatyFor(w, win, 100)); break; }
  }
}
function eliminate(n) {
  n.alive = false;
  for (const a of nationArmies(n)) removeArmy(a);
  for (const w of G.wars) { w.a = w.a.filter(x => x !== n.i); w.d = w.d.filter(x => x !== n.i); }
  G.wars = G.wars.filter(w => w.a.length && w.d.length);
  for (const m of G.nations) { m.allies = m.allies.filter(x => x !== n.i); m.trades = m.trades.filter(x => x !== n.i); }
  n.allies = []; n.trades = [];
  if (isPlayer(n)) { if (!G.over) G.over = G.over || '나라를 잃었습니다'; }
  else if (n.prestige > 8) news(`${dateStr()} · ${n.name}${josa(n.name, '이/가')} 지도에서 사라졌습니다.`, 'world');
}
function aiPeace(w) {
  const pl = G.player;
  const la = w.a[0], ld = w.d[0];
  const s = warScore(w), months = monthsBetween(w.start, G.day);
  if (months < 3) return;
  const playerSide = sideOf(w, pl);
  const playerLeader = (playerSide === 'a' && la === pl) || (playerSide === 'd' && ld === pl);
  const sinceOffer = monthsBetween(w.lastOffer, G.day);
  const winSide = s > 0 ? 'a' : 'd', mag = Math.abs(s);
  if (playerLeader) {
    if (sinceOffer < 6) return;
    if (mag >= 35 || (months > 24 && mag < 12)) {
      w.lastOffer = G.day;
      const tr = mag >= 12 ? treatyFor(w, winSide, mag) : null;
      queuePlayerEvent('peace_offer', { war: w.id, treaty: tr });
    }
    return;
  }
  if (mag >= 45 || (months > 30 && mag >= 20)) makePeace(w, treatyFor(w, winSide, mag));
  else if (months > 24 && mag < 12) makePeace(w, null);
}
// 플레이어가 제안하는 강화: AI가 받아들일지
function playerProposePeace(w, kind) {
  const pl = G.player, side = sideOf(w, pl), s = warScore(w) * (side === 'a' ? 1 : -1);
  const months = monthsBetween(w.start, G.day);
  if (kind === 'white') {
    const ok = s > -10 || (months > 18 && s > -30);
    if (ok) makePeace(w, null);
    return ok;
  }
  if (kind === 'demand') {
    if (s <= 5) return false;
    makePeace(w, treatyFor(w, side, s));
    return true;
  }
  if (kind === 'concede') { makePeace(w, treatyFor(w, side === 'a' ? 'd' : 'a', Math.max(20, -s))); return true; }
  return false;
}

// ---------------------------------------------------------------- 외교
function allyNations(a, b) { if (a < 0 || b < 0 || a === b) return; const A = G.nations[a], B = G.nations[b]; if (!A.allies.includes(b)) A.allies.push(b); if (!B.allies.includes(a)) B.allies.push(a); A.rel[b] = Math.max(A.rel[b], 50); B.rel[a] = Math.max(B.rel[a], 50); }
function breakAlliance(a, b) { const A = G.nations[a], B = G.nations[b]; A.allies = A.allies.filter(x => x !== b); B.allies = B.allies.filter(x => x !== a); A.rel[b] -= 30; B.rel[a] -= 30; }
function setTrade(a, b, on) {
  if (a < 0 || b < 0 || a === b) return; const A = G.nations[a], B = G.nations[b];
  if (on) { if (atWar(a, b)) return; if (!A.trades.includes(b)) A.trades.push(b); if (!B.trades.includes(a)) B.trades.push(a); }
  else { A.trades = A.trades.filter(x => x !== b); B.trades = B.trades.filter(x => x !== a); }
}
function addRel(a, b, v) { const A = nat(a), B = nat(b); if (!A || !B || A.i === B.i) return; A.rel[B.i] = Math.max(-100, Math.min(100, A.rel[B.i] + v)); B.rel[A.i] = Math.max(-100, Math.min(100, B.rel[A.i] + v)); }
// 플레이어의 외교 제안에 대한 AI 판단
function aiAccepts(n, kind, from) {
  const r = n.rel[from], F = G.nations[from];
  if (kind === 'ally') return !atWar(n.i, from) && n.allies.length < 4 && r + (n.pers === 'dip' ? 20 : n.pers === 'stb' ? 10 : 0) + (F.prestige - n.prestige) * 0.2 > 35;
  if (kind === 'trade') return !atWar(n.i, from) && r + (n.pers === 'bld' || n.pers === 'dip' ? 25 : 5) > 10 && n.trades.length < 6;
  if (kind === 'improve') return true;
  return false;
}

// ---------------------------------------------------------------- 의회와 법
function proposeLaw(n, law) {
  if (n.law === law) return 'same';
  if (!n.parliament) { n.law = law; n.stab = Math.max(0, n.stab - 5); return 'decree'; }
  if (n.vote) return 'pending';
  n.vote = { law, day: G.day + 30 };
  return 'vote';
}
function voteYes(n, law) {
  let yes = 50 + (n.stab - 50) * 0.35 + n.prestige * 0.05;
  const war = atWarAny(n);
  if (law === 'conscription') yes += war ? 22 : -14; else yes += war ? -18 : 12;
  if (n.gold < 0 && law === 'volunteer') yes += 10;
  return Math.max(5, Math.min(95, yes));
}
function resolveVote(n) {
  const v = n.vote; n.vote = null;
  const pct = voteYes(n, v.law) + (rng() - 0.5) * 24;
  const seats = 400, yes = Math.round(seats * Math.max(0, Math.min(100, pct)) / 100);
  const pass = yes > seats / 2;
  if (pass) n.law = v.law;
  if (isPlayer(n)) queuePlayerEvent('vote_result', { law: v.law, yes, no: seats - yes, pass });
}

// ---------------------------------------------------------------- AI
function aiMonthly(n) {
  const war = atWarAny(n);
  // 유지비 단계
  let lvl = { agg: 4, stb: 4, bld: 3, dip: 3 }[n.pers];
  if (war) lvl = 5;
  while (lvl > 1 && n.income - upkeepCost(n, lvl) + upkeepCost(n) < -Math.max(1, n.gold * 0.05) && n.gold < n.income * 3) lvl--;
  if (n.gold < 0) lvl = Math.min(lvl, 2);
  n.upkeep = lvl;
  // 법: 호전형과 전쟁 중엔 징병제, 내정·외교형 평시엔 모병제
  const wantLaw = (n.pers === 'agg' || war) ? 'conscription' : (n.pers === 'bld' || n.pers === 'dip') && !war && n.gold < n.income * 2 ? 'volunteer' : n.law;
  if (wantLaw !== n.law && !n.vote && rng() < 0.1) proposeLaw(n, wantLaw);
  // 개발 투자
  const save = { bld: 4, dip: 6, stb: 8, agg: 10 }[n.pers];
  if (n.gold > Math.max(20, n.income * save)) {
    let best = -1, bv = -1;
    for (let k = 0; k < 40; k++) { const i = Math.floor(rng() * NP); if (G.prov.owner[i] !== n.i || G.prov.dev[i] >= tune.dev_max) continue; const v = G.prov.pop[i] / G.prov.dev[i]; if (v > bv) { bv = v; best = i; } }
    if (best >= 0) invest(n, best);
  }
  // 군대
  aiArmies(n);
  // 외교 (3달마다)
  if ((G.day / 30 | 0) % 3 === n.i % 3) aiDiplomacy(n);
  // 전쟁
  n.warCheck--;
  if (n.warCheck <= 0) { n.warCheck = tune.ai_war_interval; aiConsiderWar(n); }
}
function nationStrength(n) { return nationArmies(n).reduce((t, a) => t + strength(a), 0) + 1; }
function aiConsiderWar(n) {
  if (G.diff === 'real') return; // 현실: 전쟁은 역사 사건으로만
  if (atWarAny(n) && n.pers !== 'agg') return;
  if (G.wars.filter(w => sideOf(w, n.i)).length >= 2) return;
  if (n.stab < 30 || n.gold < 0) return;
  const chance = { agg: 0.45, dip: 0.12, bld: 0.08, stb: 0.05 }[n.pers];
  if (rng() > chance) return;
  const ratio = { agg: 1.25, dip: 2.0, bld: 2.4, stb: 2.8 }[n.pers];
  const my = nationStrength(n) + n.allies.reduce((t, x) => t + nationStrength(G.nations[x]) * 0.5, 0);
  let best = null, bv = 0;
  for (const j of n.nbrs) {
    const m = G.nations[j]; if (!m.alive || n.allies.includes(j) || n.truce[j] || atWar(n.i, j)) continue;
    const their = nationStrength(m) + m.allies.reduce((t, x) => t + nationStrength(G.nations[x]), 0);
    const r = my / their; if (r < ratio) continue;
    const v = r * (1 - n.rel[j] / 150) * (1 + m.dev / 200);
    if (v > bv) { bv = v; best = m; }
  }
  if (best) declareWar(n.i, best.i, `${n.name}-${best.name} 전쟁`);
}
function aiDiplomacy(n) {
  // 동맹: 외교·안정형은 가까운 친구를 찾는다
  if ((n.pers === 'dip' || n.pers === 'stb') && n.allies.length < 3 && rng() < 0.4) {
    let best = null, bv = 30;
    for (const m of G.nations) {
      if (!m.alive || m.i === n.i || n.allies.includes(m.i) || atWar(n.i, m.i)) continue;
      const near = n.nbrs.includes(m.i) || m.nbrs.some(x => n.nbrs.includes(x));
      const v = n.rel[m.i] + (near ? 20 : 0) + m.prestige * 0.2;
      if (v > bv) { bv = v; best = m; }
    }
    if (best) {
      if (isPlayer(best)) { G.offers = G.offers || {}; const k = 'a' + n.i; if (!(G.offers[k] > G.day) && !(G.offers.any > G.day)) { G.offers[k] = G.day + 1460; G.offers.any = G.day + 240; queuePlayerEvent('alliance_offer', { from: n.i }); } }
      else if (aiAccepts(best, 'ally', n.i)) { allyNations(n.i, best.i); }
    }
  }
  // 무역
  if ((n.pers === 'bld' || n.pers === 'dip') && n.trades.length < 5 && rng() < 0.4) {
    const cands = G.nations.filter(m => m.alive && m.i !== n.i && !n.trades.includes(m.i) && !atWar(n.i, m.i) && n.rel[m.i] > -10);
    if (cands.length) {
      const m = cands[Math.floor(rng() * cands.length)];
      if (isPlayer(m)) { G.offers = G.offers || {}; const k = 't' + n.i; if (!(G.offers[k] > G.day) && !(G.offers.anyT > G.day)) { G.offers[k] = G.day + 1460; G.offers.anyT = G.day + 240; queuePlayerEvent('trade_offer', { from: n.i }); } }
      else if (aiAccepts(m, 'trade', n.i)) setTrade(n.i, m.i, true);
    }
  }
  // 관계: 동맹은 다지고, 이웃 강국은 경계
  for (const a of n.allies) addRel(n.i, a, 2);
  if (n.pers === 'dip') for (const j of n.nbrs) if (rng() < 0.3) addRel(n.i, j, 3);
}
// AI 군대: 전쟁이면 전선, 평시면 수비·무주지 편입
function aiArmies(n) {
  const arm = nationArmies(n);
  if (!arm.length) return;
  if (!atWarAny(n)) {
    // 평시: 무주지 편입 (하나씩)
    if (n.colonizing >= 0 && (G.prov.owner[n.colonizing] >= 0 || !arm.some(a => a.prov === n.colonizing || a.path.includes(n.colonizing)))) n.colonizing = -1;
    if (n.colonizing < 0 && (n.pers !== 'stb' || rng() < 0.3) && rng() < 0.5) {
      const target = nearestUnowned(n);
      if (target >= 0) {
        const a = arm.slice().sort((x, y) => pdist(x.prov, target) - pdist(y.prov, target))[0];
        if (a && orderMove(a, target)) n.colonizing = target;
      }
    }
    // 나머지는 국경 쪽 수비 위치로
    for (const a of arm) {
      if (a.path.length || a.prov === n.colonizing) continue;
      if (G.prov.owner[a.prov] !== n.i && G.prov.owner[a.prov] >= 0) orderMove(a, n.capital);
    }
    return;
  }
  for (const a of arm) aiArmyWar(a, n);
}
function nearestUnowned(n) {
  let best = -1, bd = 1e9;
  for (let i = 0; i < NP; i++) {
    if (G.prov.owner[i] !== n.i) continue;
    for (const j of MD.nb[i]) if (G.prov.owner[j] < 0 && G.prov.siegeBy[j] < 0) { const d = pdist(i, j) + rng() * 30; if (d < bd) { bd = d; best = j; } }
  }
  return best;
}
function aiArmyWar(a, n) {
  if (a.retreat > 0) return;
  if (a.path.length && a.think > G.day) return;
  a.think = G.day + 20;
  if (a.morale < moraleCap(n) * 0.45 && G.prov.ctrl[a.prov] === n.i) return; // 쉬는 중
  const enemies = new Set(); for (const w of G.wars) { const s = sideOf(w, n.i); if (s) for (const e of (s === 'a' ? w.d : w.a)) enemies.add(e); }
  const myStr = strength(a);
  // 후보: 우리 땅의 적군, 점령당한 우리 땅, 적의 땅
  let best = -1, bv = -1e9;
  const seen = new Map([[a.prov, 0]]), q = [a.prov];
  while (q.length && seen.size < 180) {
    const u = q.shift(), d = seen.get(u);
    for (const v of MD.nb[u].concat(MD.sea[u])) {
      if (seen.has(v) || !passable(n, v)) continue; seen.set(v, d + 1); q.push(v);
    }
  }
  for (const [p, d] of seen) {
    if (p === a.prov && G.prov.ctrl[p] === n.i) continue;
    const foes = G.armies.filter(b => b.prov === p && enemies.has(b.nat));
    const foeStr = foes.reduce((t, b) => t + strength(b), 0);
    const c = G.prov.ctrl[p], o = G.prov.owner[p];
    let v = -d * 3;
    if (foes.length) { if (foeStr > myStr * 1.3) continue; v += (o === n.i ? 60 : 25) + (myStr - foeStr) / 20000; }
    else if (o === n.i && enemies.has(c)) v += 50;
    else if (enemies.has(c)) { v += 20 + G.prov.dev[p] * 2; if (G.nations[o] && G.nations[o].capital === p) v += 25; }
    else continue;
    if (v > bv) { bv = v; best = p; }
  }
  if (best < 0) {
    // 육로로 닿는 적이 없으면 바다 건너 가장 가까운 적의 해안
    let tgt = -1, td = 1e9;
    for (const i of MD.coastList) if (enemies.has(G.prov.ctrl[i]) && !G.armies.some(b => b.prov === i && enemies.has(b.nat))) { const dd = pdist(a.prov, i); if (dd < td) { td = dd; tgt = i; } }
    if (tgt >= 0 && rng() < 0.5) orderMove(a, tgt);
    return;
  }
  if (best !== a.prov) orderMove(a, best);
}

// ---------------------------------------------------------------- 사건
// 사건 엔진에 넘기는 도구 상자 (data/events.js의 g)
const GX = {
  nm: x => { const n = nat(x); return n ? n.name : '?'; },
  j: (x, pair) => josa(GX.nm(x), pair),
  exists: x => { const n = nat(x); return !!(n && n.alive); },
  atWar: (a, b) => { const A = nat(a), B = nat(b); return !!(A && B && atWar(A.i, B.i)); },
  relation: (a, b) => { const A = nat(a), B = nat(b); return A && B ? A.rel[B.i] : 0; },
  relationMax: a => { const A = nat(a); return A ? Math.max(...A.rel.filter((_, k) => k !== A.i)) : 0; },
  allied: (a, b) => { const A = nat(a), B = nat(b); return !!(A && B && A.allies.includes(B.i)); },
  ownsIn: (x, boxes) => GX.ownedCount(x, boxes) > 0,
  ownedCount: (x, boxes) => { const n = nat(x); if (!n || !n.alive) return 0; let c = 0; for (let i = 0; i < NP; i++) if (G.prov.owner[i] === n.i && inBoxes(i, boxes)) c++; return c; },
  prestigeOf: x => { const n = nat(x); return n ? n.prestige : 0; },
  goldOf: x => nat(x).gold, stabOf: x => nat(x).stab, year: () => year(),
  income: x => Math.max(1, nat(x).income || 1),
  neighbors: x => nat(x).nbrs.map(i => G.nations[i].id),
  pickNeighbor: x => { const n = nat(x); const c = n.nbrs.filter(i => G.nations[i].alive && !n.allies.includes(i) && !atWar(n.i, i)); return c.length ? G.nations[c[Math.floor(rng() * c.length)]].id : null; },
  pickPartner: x => { const n = nat(x); const c = G.nations.filter(m => m.alive && m.i !== n.i && !n.allies.includes(m.i) && !atWar(n.i, m.i) && n.rel[m.i] > -20 && Math.abs(m.prestige - n.prestige) < 40); return c.length ? c[Math.floor(rng() * c.length)].id : null; },
  pickTradePartner: x => { const n = nat(x); const c = G.nations.filter(m => m.alive && m.i !== n.i && !n.trades.includes(m.i) && !atWar(n.i, m.i)); return c.length ? c[Math.floor(rng() * c.length)].id : null; },
  pickRival: x => { const n = nat(x); const c = G.nations.filter(m => m.alive && m.i !== n.i && n.rel[m.i] < 10 && (n.nbrs.includes(m.i) || m.prestige > 30)); return c.length ? c[Math.floor(rng() * c.length)].id : null; },
  gold: (x, v) => { const n = nat(x); if (n) n.gold += v; },
  prestige: (x, v) => { const n = nat(x); if (n) n.prestige = Math.max(0, n.prestige + v); },
  stab: (x, v) => { const n = nat(x); if (n) n.stab = Math.max(0, Math.min(100, n.stab + v)); },
  rel: (a, b, v) => addRel(a, b, v),
  war: (a, b, name) => declareWar(a, b, name),
  joinWar: (n, f, e) => joinWar(n, f, e),
  peace: (a, b) => peaceBetween(a, b), peaceAll: n => peaceAll(n),
  trade: (a, b, on) => { const A = nat(a), B = nat(b); if (A && B) setTrade(A.i, B.i, on); },
  ally: (a, b) => { const A = nat(a), B = nat(b); if (A && B && A.alive && B.alive && !atWar(A.i, B.i)) allyNations(A.i, B.i); },
  moraleAll: (x, f) => { const n = nat(x); for (const a of nationArmies(n)) a.morale = moraleCap(n) * f; },
  armyLoss: (x, f) => { const n = nat(x); for (const a of nationArmies(n)) a.soldiers *= 1 - f; },
  parl: (x, on) => { const n = nat(x); if (n) n.parliament = on; },
  law: (x, l) => { const n = nat(x); if (n) n.law = l; },
  upkeep: (x, l) => { const n = nat(x); if (n) n.upkeep = l; },
  rename: (x, name, color) => { const n = nat(x); if (!n) return; n.name = name; if (color) { n.color = color; dirtyAll(); } },
  bonus: (x, k, v, m) => addBonus(nat(x), k, v, m),
  techBoost: (x, f) => { const n = nat(x); if (n.research) n.prog = Math.min(0.99, n.prog + f); },
  popMul: (x, f, boxes) => { const n = nat(x); for (let i = 0; i < NP; i++) if (G.prov.owner[i] === n.i && (!boxes || inBoxes(i, boxes))) G.prov.pop[i] *= f; },
  transfer: (from, to, boxes) => {
    const A = nat(from), B = nat(to); if (!A || !B) return;
    if (!B.alive) { B.alive = true; }
    for (let i = 0; i < NP; i++) if (G.prov.owner[i] === A.i && inBoxes(i, boxes) && i !== A.capital) { G.prov.owner[i] = B.i; G.prov.ctrl[i] = B.i; dirtyProv(i, true); }
    for (const a of G.armies) if (a.nat === A.i && G.prov.owner[a.prov] === B.i) { a.path = []; a.prov = A.capital; }
    recountNations();
  },
  claimUnowned: (x, boxes) => { const n = nat(x); for (let i = 0; i < NP; i++) if (G.prov.owner[i] < 0 && inBoxes(i, boxes)) { G.prov.owner[i] = G.prov.ctrl[i] = n.i; dirtyProv(i, true); } recountNations(); },
  release: (newId, from, boxes) => {
    const R = nat(newId), F = nat(from); if (!R || !F || R.alive) return;
    let took = 0;
    for (let i = 0; i < NP; i++) if (G.prov.owner[i] === F.i && inBoxes(i, boxes) && i !== F.capital) { G.prov.owner[i] = R.i; G.prov.ctrl[i] = R.i; G.prov.siege[i] = 0; took++; dirtyProv(i, true); }
    if (!took) return;
    R.alive = true; R.gold = 30; R.stab = 55;
    for (const a of G.armies.slice()) if (a.nat === F.i && G.prov.owner[a.prov] === R.i) { a.path = []; a.prov = F.capital; }
    recountNations(); setCapital(R);
    R.techs = F.techs.filter(t => rng() < 0.8);
    computeIncome(R); R.target = manpowerTarget(R); spawnArmies(R, R.target * 0.8); R.research = pickResearch(R);
    news(`${dateStr()} · ${R.name}${josa(R.name, '이/가')} 세워졌습니다.`, 'world');
  },
  annex: (who, target) => {
    const W = nat(who), T = nat(target); if (!W || !T || !W.alive || !T.alive) return;
    for (let i = 0; i < NP; i++) if (G.prov.owner[i] === T.i) { G.prov.owner[i] = W.i; G.prov.ctrl[i] = W.i; dirtyProv(i, true); }
    for (const a of nationArmies(T)) { a.nat = W.i; a.mode = isPlayer(W) ? 'hold' : 'auto'; }
    if (isPlayer(T)) G.over = `${W.name}에 합병되었습니다`;
    news(`${dateStr()} · ${W.name}${josa(W.name, '이/가')} ${T.name}${josa(T.name, '을/를')} 합병했습니다.`, 'world');
    recountNations();
  },
  chain: (id, targets, ctx) => { for (const t of targets) { const n = nat(t); if (n && n.alive) fireEvent(EV[id], n, Object.assign({}, ctx)); } },
};
function josa(word, pair) {
  const [withB, without] = pair.split('/');
  const ch = word.charCodeAt(word.length - 1);
  if (ch < 0xAC00 || ch > 0xD7A3) return without;
  return (ch - 0xAC00) % 28 ? withB : without;
}
function evalText(v, n, ctx) { return typeof v === 'function' ? v(GX, n.id, ctx) : v; }
function checkEvents(now) {
  const day = G.day;
  for (const e of window.EVENTS.list) {
    if (e.chained || e.mtth || G.fired[e.id]) continue;
    if (!e.date) continue;
    const ed = e.date[0] * 12 + (e.date[1] - 1), nd = now.y * 12 + (now.m - 1);
    if (nd < ed) continue;
    if (nd > ed + 24) { G.fired[e.id] = 'skip'; continue; } // 너무 늦은 사건은 지나간다
    const who = e.who === 'ALL' ? G.nations.filter(n => n.alive).map(n => n.id) : [].concat(e.who);
    const ready = who.filter(id => { const n = nat(id); return n && n.alive && (!e.cond || e.cond(GX, id, {})); });
    if (!ready.length) continue;
    G.fired[e.id] = day;
    for (const id of ready) fireEvent(e, nat(id), {});
  }
  // 가상 사건: 나라마다 평균 random_event_months 달에 한 번
  const randomEvents = window.EVENTS.list.filter(e => e.mtth);
  for (const n of G.nations) {
    if (!n.alive) continue;
    const p = 1 / tune.random_event_months * (isPlayer(n) ? 1 : 0.6);
    if (rng() > p) continue;
    const ok = randomEvents.filter(e => !e.cond || e.cond(GX, n.id, {}));
    if (!ok.length) continue;
    let tot = ok.reduce((t, e) => t + 1 / e.mtth, 0), r = rng() * tot, pick = ok[0];
    for (const e of ok) { r -= 1 / e.mtth; if (r <= 0) { pick = e; break; } }
    fireEvent(pick, n, {});
  }
}
function fireEvent(e, n, ctx) {
  if (!e || !n.alive) return;
  if (e.pick) Object.assign(ctx, e.pick(GX, n.id));
  if (e.cond && e.chained && !e.cond(GX, n.id, ctx)) return;
  if (isPlayer(n)) { queuePlayerEvent(e.id, ctx); return; }
  // AI: 현실 난이도는 역사적 선택, 아니면 성향에 끌리는 선택
  let opt;
  if (G.diff === 'real') opt = e.opts.find(o => o.hist);
  if (!opt) {
    const ws = e.opts.map(o => Math.max(0.05, (o.ai && o.ai[n.pers]) || 0.3));
    if (G.diff === 'real') ws.forEach((w, k) => { if (e.opts[k].hist) ws[k] *= 5; });
    let tot = ws.reduce((a, b) => a + b, 0), r = rng() * tot; opt = e.opts[0];
    for (let k = 0; k < ws.length; k++) { r -= ws[k]; if (r <= 0) { opt = e.opts[k]; break; } }
  }
  try { opt.fx(GX, n.id, ctx); } catch (err) { console.error('event fx', e.id, err); }
  // 플레이어와 관계있는 나라거나 열강의 역사 사건이면 소식
  if (!e.mtth && (n.prestige > 25 || G.nations[G.player].nbrs.includes(n.i)) && (e.id !== 'dawn' || n.prestige >= 50) && e.id !== 'flu') {
    news(`${dateStr()} · ${n.name}: 「${e.title}」 — "${shorten(evalText(opt.t, n, ctx))}"`, 'world');
  }
}
function shorten(s) { return s.length > 34 ? s.slice(0, 33) + '…' : s; }
function queuePlayerEvent(id, ctx) { G.pending.push({ id, ctx }); }
function choosePlayerOption(item, k) {
  const e = EV[item.id], n = G.nations[G.player];
  const opt = e.opts[k];
  try { opt.fx(GX, n.id, item.ctx); } catch (err) { console.error('event fx', e.id, err); }
}

// 시스템 사건: 플레이어에게만 뜨는 알림과 제안
const SYSTEM_EVENTS = [
  { id: 'war_declared', title: '선전포고를 받았습니다', chained: true,
    text: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '이/가')} 우리에게 선전포고했습니다! 국경 너머로 적군이 몰려옵니다. 징병령에 따라 전시 동원이 시작됩니다.`,
    opts: [
      { t: '조국을 지키라! 한 치의 땅도 내주지 않으리라!', tip: '전쟁 계속 · 전군 사기 최대', fx: (g, n) => g.moraleAll(n, 1) },
      { t: '피를 흘리기 전에 화친을 청하라.', tip: '백지 강화를 제안 (적이 거절할 수 있음)', fx: (g, n, c) => { const w = G.wars.find(x => x.id === c.war); if (w && !playerProposePeace(w, 'white')) news(`${dateStr()} · 적이 화친을 거절했습니다.`, 'bad'); } },
    ] },
  { id: 'ally_call', title: '동맹의 부름', chained: true,
    text: (g, n, c) => `동맹국 ${g.nm(c.friend)}${g.j(c.friend, '이/가')} ${g.nm(c.enemy)}${g.j(c.enemy, '과/와')} 전쟁에 들어갔습니다. 동맹의 약속을 지켜 함께 싸우자고 합니다.`,
    opts: [
      { t: '약속은 지키는 것이로다. 함께 싸우리라!', tip: (g, n, c) => `${g.nm(c.enemy)}과 전쟁 · 위상 +5`, fx: (g, n, c) => { const w = G.wars.find(x => x.id === c.war); if (w) { joinWarSide(G.player, w, c.side); GX.prestige(n, 5); } } },
      { t: '이 싸움에는 끼지 않으리라.', tip: '동맹이 깨진다 · 위상 −10', fx: (g, n, c) => { breakAlliance(G.player, nat(c.friend).i); GX.prestige(n, -10); } },
    ] },
  { id: 'peace_offer', title: '강화 제의', chained: true,
    text: (g, n, c) => {
      const w = G.wars.find(x => x.id === c.war); if (!w) return '전쟁은 이미 끝났습니다.';
      const t = c.treaty; if (!t) return `${w.name}이 오래 이어지며 양쪽 모두 지쳤습니다. 적이 백지 강화를 제안합니다.`;
      const mine = sideOf(w, G.player) === t.winSide;
      const prov = t.provs.length ? `프로빈스 ${t.provs.length}곳(${t.provs.slice(0, 3).map(i => MD.name[i]).join(', ')}${t.provs.length > 3 ? ' 등' : ''})` : '땅 없음';
      return mine ? `${w.name}에서 우리가 우세합니다. 적이 ${prov}과 배상금 ${t.gold}을 내놓고 강화하자고 합니다.` : `${w.name}에서 우리가 밀리고 있습니다. 적이 ${prov}과 배상금 ${t.gold}을 요구합니다.`;
    },
    opts: [
      { t: '조건을 받아들이고 강화하노라.', tip: '전쟁 종료', fx: (g, n, c) => { const w = G.wars.find(x => x.id === c.war); if (w) makePeace(w, c.treaty); } },
      { t: '싸움은 아직 끝나지 않았다!', tip: '전쟁 계속', fx: () => {} },
    ] },
  { id: 'trade_offer', title: '통상 조약 제안', chained: true,
    text: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '이/가')} 서로의 항구를 열고 관세를 낮추는 통상 조약을 제안합니다.`,
    opts: [
      { t: '교역은 두 나라를 살찌우리라. 조약을 맺노라.', tip: (g, n, c) => `${g.nm(c.from)}과 무역 협정`, fx: (g, n, c) => { setTrade(G.player, nat(c.from).i, true); addRel(G.player, c.from, 10); } },
      { t: '우리 시장은 우리가 지키노라.', tip: '관계 −5', fx: (g, n, c) => addRel(G.player, c.from, -5) },
    ] },
  { id: 'vote_result', title: '의회 표결 결과', chained: true,
    text: (g, n, c) => `${c.law === 'conscription' ? '징병제' : '모병제'} 법안 표결이 끝났습니다. 찬성 ${c.yes}표, 반대 ${c.no}표로 법안이 ${c.pass ? '통과되었습니다' : '부결되었습니다'}.`,
    opts: [{ t: (g, n, c) => c.pass ? '의회의 뜻이 모였도다. 시행하라.' : '의회의 뜻을 존중하노라.', tip: (g, n, c) => c.pass ? `${c.law === 'conscription' ? '징병제' : '모병제'} 시행` : '법은 그대로', fx: () => {} }] },
];

// ---------------------------------------------------------------- 점수
function computeScores() {
  for (const n of G.nations) {
    if (!n.alive) { n.score = 0; continue; }
    const army = nationArmies(n).reduce((t, a) => t + a.soldiers * (1 + fx(n, 'cbt')), 0) / 10000;
    n.parts = { land: n.dev * tune.score_land, pop: n.pop / 1000 * tune.score_pop, army: army * tune.score_army, prestige: n.prestige * tune.score_prestige };
    n.score = n.parts.land + n.parts.pop + n.parts.army + n.parts.prestige;
  }
  G.lastScoreRank = G.nations.filter(n => n.alive).sort((a, b) => b.score - a.score).map(n => n.i);
}
function playerRank() { return G.lastScoreRank.indexOf(G.player) + 1; }
function endGame() { G.ended = true; computeScores(); G.showResults = true; }

// ---------------------------------------------------------------- 소식
function news(text, kind = 'info', prov = -1) { G.news.unshift({ text, kind, prov, day: G.day }); if (G.news.length > 60) G.news.pop(); }

// ---------------------------------------------------------------- 저장
const SAVE_KEY = 'empire1800-save';
function saveGame() {
  try {
    const p = G.prov;
    const data = Object.assign({}, G, { prov: { owner: Array.from(p.owner), ctrl: Array.from(p.ctrl), dev: Array.from(p.dev), pop: Array.from(p.pop, v => Math.round(v * 10) / 10), siege: Array.from(p.siege), siegeBy: Array.from(p.siegeBy) }, battles: {} });
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch (e) { return false; }
}
function hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }
function loadGame() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY)); if (!d || !d.prov) return false;
    d.prov = { owner: Int16Array.from(d.prov.owner), ctrl: Int16Array.from(d.prov.ctrl), dev: Float32Array.from(d.prov.dev), pop: Float32Array.from(d.prov.pop), siege: Float32Array.from(d.prov.siege), siegeBy: Int16Array.from(d.prov.siegeBy) };
    G = d; recountNations(); computeScores(); return true;
  } catch (e) { return false; }
}
