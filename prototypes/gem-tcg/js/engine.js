// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-31
// 룰 엔진. 화면을 모르고, 상태는 전부 복사 가능한 순수 데이터다. 결과는 s.ev(사건 목록)로 내보낸다.
//   이기는 법: 상대 영웅 2명을 모두 쓰러뜨린다. 덱을 다 뽑은 쪽은 진다.
//   공격: 포인트 10을 쓰면 다음 라운드에 공격권이 생긴다. 공격권이 있는 라운드에는 내 차례에 한 명씩 대상을 골라 때린다. 공격은 차례를 쓰지 않는다.
{
const E = globalThis.Engine = {};
const def = E.def = id => DEFS[id];

const rng = s => { s.seed = (s.seed + 0x6D2B79F5) | 0; let t = Math.imul(s.seed ^ s.seed >>> 15, 1 | s.seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = (s, a) => a.length ? a[Math.floor(rng(s) * a.length)] : null;
const shuffle = (s, a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const snap = e => ({ uid: e.uid, id: e.id, p: e.p, kind: e.kind, atk: e.atk, hp: e.hp, max: e.max, kw: Object.keys(e.kw), evolved: e.evolved, cnt: e.cnt, dead: e.dead, lane: e.lane });
const ev = (s, t, x) => { if (!s.quiet) s.ev.push({ t, ...x }); };
const inst = E.inst = (s, id) => ({ uid: s.uid++, id, dc: 0 });

/** 새 판. decks: [{heroes:[id,id], cards:{id:n}}, ...], first: 1라운드에 먼저 행동하는 쪽(0|1), 생략하면 무작위 */
E.create = ({ decks, seed = 1, first }) => {
  const s = { seed, uid: 1, round: 0, phase: 'mulligan', turn: 0, passes: 0, first: 0, lead: 0, winner: null, queue: [], ev: [], mull: [false, false], P: [] };
  s.first = first ?? (rng(s) < 0.5 ? 0 : 1);
  decks.forEach((d, p) => {
    const P = { mind: 0, max: 0, free: 0, freeRound: 0, spells: 0, point: 0, right: false, next: false, moved: 0, swapped: 0, heroes: [], field: [], hand: [], deck: [] };
    s.P.push(P);
    P.heroes = d.heroes.map(id => makeEnt(s, p, id, 'hero'));
    for (const [id, n] of Object.entries(d.cards)) for (let i = 0; i < n; i++) P.deck.push(inst(s, id));
    shuffle(s, P.deck);
    P.hand = P.deck.splice(0, tune.start_hand);
  });
  s.lead = s.turn = s.first;
  return s;
};
const makeEnt = (s, p, id, kind, c) => {
  const d = def(id), e = { uid: c ? c.uid : s.uid++, id, p, kind, atk: d.atk, hp: d.hp, max: d.hp, kw: {}, cnt: 0, evolved: false, evoRound: 0, dead: false, hits: 0, lane: -1, born: 0 };
  for (const k of d.kw) e.kw[k] = 1;
  return e;
};

E.ents = (s, p) => [...s.P[p].heroes.filter(h => !h.dead), ...s.P[p].field];
E.find = (s, uid) => { for (const P of s.P) { for (const e of P.field) if (e.uid === uid) return e; for (const e of P.heroes) if (e.uid === uid) return e; } return null; };

/* ---------- 유닛 줄 다섯 칸 ---------- */
const LANES = E.LANES = 5, ORDER = E.ORDER = [2, 1, 3, 0, 4]; /* 가운데, 왼쪽, 오른쪽, 맨 왼쪽, 맨 오른쪽 */
/** 유닛 줄에 나와 있는가. 유닛은 언제나 칸(lane 0~4)에 있고, 뒤에 있는 영웅은 lane이 -1이다 */
const isFront = E.isFront = e => e.lane >= 0;
/** 유닛 줄에 나와 있는 영웅. 한 명까지만 나온다 */
const front = E.lead = (s, p) => s.P[p].heroes.find(h => !h.dead && h.lane >= 0);
/** 영웅의 능력이 지금 켜져 있는가. 앞 영웅은 유닛 줄에 있을 때, 뒤 영웅(side가 back)은 뒤에 있을 때 켜진다. 유닛은 언제나 켜져 있다 */
const awake = E.awake = e => e.kind !== 'hero' || (!e.dead && (def(e.id).side === 'back') === (e.lane < 0));
/** 유닛 줄에 선 유닛과 영웅 */
const line = E.line = (s, p) => { const h = front(s, p); return h ? [...s.P[p].field, h] : [...s.P[p].field]; };
E.at = (s, p, i) => line(s, p).find(e => e.lane === i) ?? null;
/** 비어 있는 칸. 서는 차례대로 */
const free = E.freeLanes = (s, p) => { const used = new Set(line(s, p).map(e => e.lane)); return ORDER.filter(i => !used.has(i)); };
/** 유닛을 더 놓을 수 있는가 */
const room = E.room = (s, p) => s.P[p].field.length < tune.field_max && free(s, p).length > 0;
/** 지금 할 수 있는 영웅 이동 [{uid, lane, cost, swap}]. lane -1은 뒤로 물러나기, 0 이상은 저절로 정해지는 칸. 나서기와 물러나기는 무료, 교체는 정신을 쓰고, 각각 라운드에 한 번 */
E.heroMoves = (s, p) => {
  if (s.winner !== null || s.turn !== p || s.phase !== 'main') return [];
  const P = s.P[p], f = front(s, p), gap = free(s, p)[0], out = [];
  for (const h of P.heroes) {
    if (h.dead) continue;
    if (h === f) { if (P.moved !== s.round) out.push({ uid: h.uid, lane: -1, cost: 0, swap: false }); }
    else if (f) { if (P.swapped !== s.round && P.mind >= tune.swap_cost) out.push({ uid: h.uid, lane: f.lane, cost: tune.swap_cost, swap: true }); }
    else if (P.moved !== s.round && gap !== undefined) out.push({ uid: h.uid, lane: gap, cost: 0, swap: false });
  }
  return out;
};

/* ---------- 카드를 내는 조건 ---------- */
/** 대비가 통하는 라운드인가 */
const isEarly = E.isEarly = s => s.round <= tune.early_rounds;
/** 지식이 통하는가: 이번 라운드에 다른 주문을 이미 2번 이상 썼다 */
E.knows = (s, p) => s.P[p].spells >= 2;
E.cost = (s, p, c) => Math.max(0, def(c.id).cost + c.dc);
/** 조건이 붙은 제거의 조건. hp: 체력이 그 이하, atk: 공격력이 그 이상, hurt: 체력이 깎여 있음 */
const meets = E.meets = (e, w) => !w || ((w.hp === undefined || e.hp <= w.hp) && (w.atk === undefined || e.atk >= w.atk) && (!w.hurt || e.hp < e.max));
/** 카드가 고른 대상에 거는 조건 */
E.want = id => def(id).ab.flatMap(a => a.do).find(o => o.to === 'target' && (o.hp !== undefined || o.atk !== undefined || o.hurt));
/** 카드의 선택 대상. null이면 대상이 필요 없음 */
E.targets = (s, p, c) => {
  const f = def(c.id).target; if (!f) return null; const q = 1 - p, w = E.want(c.id);
  return (f === 'ally' ? E.ents(s, p) : f === 'allyUnit' ? s.P[p].field : f === 'enemy' ? E.ents(s, q) : s.P[q].field).filter(e => meets(e, w)).map(e => e.uid);
};
E.playable = (s, p, c) => s.winner === null && s.turn === p && s.phase === 'main' && E.cost(s, p, c) <= s.P[p].mind && (def(c.id).type === 'unit' || E.targets(s, p, c)?.length !== 0);
E.canFree = (s, p) => { const P = s.P[p]; return s.winner === null && s.turn === p && s.phase === 'main' && P.free < (isEarly(s) ? 1 : 2) && P.freeRound !== s.round && P.mind < P.max; };

/* ---------- 포인트와 공격 ---------- */
/** 포인트를 써서 다음 라운드의 공격권을 살 수 있는가. 라운드에 한 번 */
E.canRight = (s, p) => s.winner === null && s.turn === p && s.phase === 'main' && !s.P[p].next && s.P[p].point >= tune.right_cost;
/** 이번 라운드에 더 때릴 수 있는 횟수. 공격권과 차례는 따지지 않는다 */
E.swings = (s, e) => e.dead || !isFront(e) || e.atk <= 0 || (e.kind === 'unit' && e.born === s.round) ? 0 : Math.max(0, (e.kw['치명'] ? 2 : 1) - e.hits);
/** 지금 공격할 수 있는 내 유닛과 영웅 */
E.attackers = (s, p) => s.winner === null && s.phase === 'main' && s.turn === p && s.P[p].right ? line(s, p).filter(e => E.swings(s, e)) : [];
/** p가 때릴 수 있는 상대. 적 유닛과 앞의 영웅은 언제나 고를 수 있다. 뒤의 영웅은 앞의 영웅이 지켜 주므로, 앞에 영웅이 없을 때만 고를 수 있다 */
E.prey = (s, p) => { const q = 1 - p, f = front(s, q); return f ? line(s, q) : E.ents(s, q); };

/* ---------- 효과 ---------- */
const select = (s, p, to, self, target, it) => {
  const P = s.P[p], Q = s.P[1 - p], one = x => x ? [x] : [];
  switch (to) {
    case 'self': return self && !self.dead ? [self] : [];
    case 'target': { const e = E.find(s, target); return e && !e.dead ? [e] : []; }
    case 'it': return it && !it.dead ? [it] : [];
    case 'allyUnits': return [...P.field];
    case 'allies': return E.ents(s, p);
    case 'heroes': return P.heroes.filter(h => !h.dead);
    case 'enemyUnits': return [...Q.field];
    case 'enemies': return E.ents(s, 1 - p);
    case 'enemyHeroes': return Q.heroes.filter(h => !h.dead);
    case 'randAllyUnit': return one(pick(s, P.field));
    case 'randEnemy': return one(pick(s, E.ents(s, 1 - p)));
    case 'randEnemyUnit': return one(pick(s, Q.field));
    case 'randEnemyHero': return one(pick(s, Q.heroes.filter(h => !h.dead)));
    case 'strongEnemy': return [...Q.field].sort((a, b) => b.atk - a.atk).slice(0, 1);
  }
  return [];
};
const runOps = (s, p, ops, self, target, ctx = {}) => {
  const src = { p, type: ctx.spell ? 'spell' : 'ability', from: self?.uid };
  for (const o of ops) for (let i = o.times || 1; i > 0; i--) {
    if (s.winner !== null) return;
    if (o.know && !ctx.know) continue;
    const to = o.to && select(s, p, o.to, self, target, ctx.it), P = s.P[p];
    switch (o.op) {
      case 'dmg': for (const e of to) damage(s, e, o.n, src); reap(s); break;
      case 'heal': for (const e of to) heal(s, e, o.n); break;
      case 'buff': for (const e of to) buff(s, e, o.a, o.h); break;
      case 'kw': for (const e of to) if (!e.kw[o.k]) { e.kw[o.k] = 1; ev(s, 'kw', { e: snap(e), k: o.k }); } break;
      case 'destroy': for (const e of to) if (meets(e, o)) e.gone = true; reap(s); break;
      case 'recall': for (const e of to) recall(s, e); break;
      case 'draw': drawCards(s, p, o.n); break;
      case 'point': gain(s, p, o.n, self?.uid); break;
      case 'cheap': { const c = pick(s, P.hand.filter(c => E.cost(s, p, c) > 0)); if (c) { c.dc -= o.n; ev(s, 'handBuff', { p, uid: c.uid }); } break; }
      case 'spawn': for (let k = 0; k < o.n && room(s, p); k++) summon(s, p, inst(s, pick(s, Object.values(DEFS).filter(d => d.theme === ctx.theme && d.type === 'unit' && d.cost === 1)).id)); break;
    }
  }
};
/** e가 지금 가진 능력. 진화한 영웅은 처음 능력 대신 진화한 능력을 쓴다 */
E.abil = e => e.evolved ? def(e.id).evo.ab : def(e.id).ab;
/** e가 가진 능력 중 시점이 w인 것을 발동. 영웅의 능력은 제자리에 있을 때만 켜진다 */
const fire = (s, e, w, x = {}) => {
  for (const a of E.abil(e)) if (a.on === w && s.winner === null && !e.dead && awake(e)) { ev(s, 'trigger', { uid: e.uid, w, e: snap(e) }); runOps(s, e.p, a.do, e, x.target, { it: x.it, theme: def(e.id).theme }); }
};
const gain = (s, p, n, from) => { const P = s.P[p], k = Math.min(n, tune.point_max - P.point); P.point += k; ev(s, 'point', { p, n: k, now: P.point, from }); };
/** 유닛을 주인의 패로 되돌린다. 필드에서 얻은 것은 모두 사라진다 */
const recall = (s, e) => { const F = s.P[e.p].field, i = F.indexOf(e); if (i < 0) return; F.splice(i, 1); ev(s, 'recall', { uid: e.uid, e: snap(e) }); e.dead = true; addHand(s, e.p, inst(s, e.id), 'back'); };
const damage = (s, e, n, src) => {
  if (e.dead || n <= 0) return 0;
  const by = src.type === 'spell' && e.kw['저항'] ? '저항' : e.kw['회피'] ? '회피' : null;
  if (by) { if (by === '회피') delete e.kw['회피']; ev(s, 'block', { uid: e.uid, e: snap(e), by }); return 0; }
  e.hp -= n; ev(s, 'dmg', { uid: e.uid, n, e: snap(e), src: src.type, from: src.from }); return n;
};
const heal = (s, e, n) => { const k = Math.min(n, e.max - e.hp); if (k > 0 && !e.dead) { e.hp += k; ev(s, 'heal', { uid: e.uid, n: k, e: snap(e) }); } };
const buff = (s, e, a, h) => { if (e.dead) return; e.atk = Math.max(0, e.atk + a); e.max += h; e.hp += h; ev(s, 'buff', { uid: e.uid, a, h, e: snap(e) }); };
/** 영웅 진화. 능력이 진화한 것으로 바뀌고 능력치가 오른다 */
const evolve = (s, e) => {
  if (e.evolved || e.dead || e.kind !== 'hero') return;
  const x = def(e.id).evo; e.evolved = true; e.evoRound = s.round; e.atk += x.a; e.max += x.h; e.hp += x.h; for (const k of x.kw) e.kw[k] = 1;
  ev(s, 'evolve', { uid: e.uid, e: snap(e) });
};
/** 쓰러지거나 제거된 것을 치운다. 영웅 2명이 모두 쓰러진 쪽이 진다. 양쪽이 함께 다 쓰러지면 그 일을 일으킨 쪽이 이긴다 */
const reap = s => {
  const all = s.P.flatMap(P => [...P.field, ...P.heroes]).filter(e => !e.dead && (e.hp <= 0 || e.gone)); if (!all.length) return;
  for (const e of all) {
    e.dead = true; e.hp = Math.max(0, e.hp); const P = s.P[e.p];
    if (e.kind === 'unit') P.field.splice(P.field.indexOf(e), 1); else if (isFront(e)) P.moved = 0; /* 앞의 영웅이 쓰러지면 남은 영웅이 이번 라운드에 바로 나올 수 있다 */
    ev(s, 'die', { uid: e.uid, e: snap(e) }); if (e.kind === 'hero') e.lane = -1;
  }
  const out = s.P.map(P => P.heroes.every(h => h.dead)); if (out[0] || out[1]) win(s, out[0] && out[1] ? s.turn : out[0] ? 1 : 0, 'heroes');
};
const win = (s, p, why) => { if (s.winner === null) { s.winner = p; s.phase = 'over'; ev(s, 'win', { p, why }); } };
const addHand = (s, p, c, how) => {
  if (s.P[p].hand.length >= tune.hand_max) { ev(s, 'burn', { p, c: { ...c } }); return; }
  s.P[p].hand.push(c); ev(s, 'hand', { p, c: { ...c }, how });
};
const drawCards = (s, p, n) => {
  for (let i = 0; i < n && s.winner === null; i++) {
    const c = s.P[p].deck.pop(); if (c) addHand(s, p, c, 'draw');
    if (!s.P[p].deck.length) win(s, 1 - p, 'deck'); // 덱을 다 뽑으면 패배
  }
};
/** 유닛을 세운다. 칸은 가운데, 왼쪽, 오른쪽, 맨 왼쪽, 맨 오른쪽 차례로 저절로 정해진다 */
const summon = (s, p, c, target) => {
  const e = makeEnt(s, p, c.id, 'unit', c); e.lane = free(s, p)[0]; e.born = s.round; s.P[p].field.push(e);
  ev(s, 'summon', { uid: e.uid, p, lane: e.lane, e: snap(e) });
  fire(s, e, 'appear', { target }); if (isEarly(s)) fire(s, e, 'prep', { target });
  for (const h of s.P[p].heroes) if (!h.dead) fire(s, h, 'aSummon', { it: e });
  return e;
};
const castSpell = (s, p, c, target) => {
  const d = def(c.id), know = E.knows(s, p); s.P[p].spells++;
  ev(s, 'cast', { p, c: { ...c }, target, know: know && d.know });
  runOps(s, p, d.ab[0].do, null, target, { spell: true, know, theme: d.theme });
  for (const e of E.ents(s, p)) fire(s, e, 'learn');
};
/** a가 t를 때린다. 서로 동시에 다치고, 무자비는 반격을 받지 않는다 */
const strike = (s, a, t) => {
  a.hits++; fire(s, a, 'strike'); if (s.winner !== null || a.dead || t.dead) return;
  const back = a.kw['무자비'] ? 0 : t.atk;
  ev(s, 'clash', { a: a.uid, t: t.uid, back });
  damage(s, t, a.atk, { p: a.p, type: 'combat', from: a.uid }); damage(s, a, back, { p: t.p, type: 'combat', from: t.uid });
  reap(s); ev(s, 'clashEnd', {});
};

/* ---------- 라운드 ---------- */
const order = s => [s.lead, 1 - s.lead];
const steps = {
  switch(s) { s.turn = 1 - s.turn; s.passes = 0; },
  endRound(s) {
    s.turn = s.lead; ev(s, 'sunset', { round: s.round });
    for (const p of order(s)) for (const e of E.ents(s, p)) fire(s, e, 'sunset');
    if (s.winner !== null) return;
    /* 제자리에서 라운드를 보낸 영웅은 진화에 다가간다. 자리를 떠나도 센 것은 남는다 */
    for (const p of order(s)) for (const h of s.P[p].heroes) if (!h.evolved && awake(h) && ++h.cnt >= tune['evo_' + def(h.id).side]) evolve(s, h);
    s.queue.push('startRound');
  },
  startRound(s) {
    s.round++; s.passes = 0; s.lead = s.turn = s.round % 2 ? s.first : 1 - s.first; /* 먼저 행동하는 쪽은 라운드마다 바뀐다 */
    for (const P of s.P) { P.max = Math.min(tune.mind_max, s.round); P.mind = P.max; P.spells = 0; P.right = P.next; P.next = false; for (const e of [...P.field, ...P.heroes]) e.hits = 0; }
    s.phase = 'main'; ev(s, 'round', { round: s.round, lead: s.lead, right: s.P.map(P => P.right) });
    for (const p of order(s)) drawCards(s, p, 1);
    for (const p of order(s)) for (const e of E.ents(s, p)) fire(s, e, 'sunrise');
  },
};
const run = s => { while (s.winner === null && s.queue.length) steps[s.queue.shift()](s); };

/** 행동 하나를 적용한다. 규칙에 어긋나면 Error를 던지고 상태는 바꾸지 않는다.
 *  mulligan {uids} / play {uid, target?, replace?} / attack {a, t} / hero {uid} / right / free / pass. 차례가 넘어가는 것은 play와 pass뿐이다 */
E.act = (s, p, a) => {
  const bad = m => { throw new Error(m); };
  if (s.winner !== null) bad('이미 끝난 판입니다');
  const P = s.P[p];
  if (a.type === 'mulligan') {
    if (s.phase !== 'mulligan' || s.mull[p]) bad('지금은 교체할 수 없습니다');
    const back = P.hand.filter(c => a.uids.includes(c.uid));
    P.hand = P.hand.filter(c => !a.uids.includes(c.uid)); P.hand.push(...P.deck.splice(0, back.length)); P.deck.push(...back); shuffle(s, P.deck); s.mull[p] = true;
    if (s.mull[0] && s.mull[1]) { ev(s, 'start', { first: s.first }); s.queue.push('startRound'); run(s); }
    return s;
  }
  if (s.phase !== 'main') bad('지금은 할 수 없는 행동입니다');
  if (s.turn !== p) bad('내 차례가 아닙니다');
  switch (a.type) {
    case 'free': if (!E.canFree(s, p)) bad('무료 정신을 받을 수 없습니다'); P.mind++; P.free++; P.freeRound = s.round; ev(s, 'free', { p }); return s;
    /* 공격권을 사면 상대에게 준비할 차례가 한 번은 돌아간다 */
    case 'right': if (!E.canRight(s, p)) bad('공격권을 얻을 수 없습니다'); P.point -= tune.right_cost; P.next = true; s.passes = 0; ev(s, 'right', { p, now: P.point }); return s;
    case 'hero': {
      const m = E.heroMoves(s, p).find(m => m.uid === a.uid); if (!m) bad('지금은 그 영웅을 옮길 수 없습니다');
      const h = E.find(s, a.uid), f = front(s, p), from = h.lane;
      if (m.swap) { P.mind -= m.cost; P.swapped = s.round; f.lane = -1; } else P.moved = s.round;
      h.lane = m.lane; s.passes = 0; ev(s, 'move', { p, uid: h.uid, lane: h.lane, from, swap: m.swap ? f.uid : null }); return s;
    }
    case 'attack': {
      const x = E.attackers(s, p).find(e => e.uid === a.a), t = E.prey(s, p).find(e => e.uid === a.t); if (!x) bad('공격할 수 없는 카드입니다'); if (!t) bad('공격할 수 없는 대상입니다');
      s.passes = 0; strike(s, x, t); return s;
    }
    case 'pass': s.passes++; ev(s, 'pass', { p }); if (s.passes >= 2) { s.queue.push('endRound'); run(s); } else s.turn = 1 - p; return s;
    case 'play': {
      const c = P.hand.find(c => c.uid === a.uid); if (!c) bad('패에 없는 카드입니다');
      const d = def(c.id), cost = E.cost(s, p, c), T = E.targets(s, p, c), unit = d.type === 'unit';
      if (cost > P.mind) bad('정신이 부족합니다'); if (T && T.length && !T.includes(a.target)) bad('대상을 골라야 합니다'); if (T && !T.length && !unit) bad('대상이 없습니다');
      const old = unit && !room(s, p) ? P.field.find(u => u.uid === a.replace) : null; if (unit && !old && !room(s, p)) bad('교체할 유닛을 골라야 합니다');
      P.mind -= cost; P.hand.splice(P.hand.indexOf(c), 1); ev(s, 'play', { p, c: { ...c }, mode: d.type, target: a.target });
      if (unit) { if (old) { old.gone = true; reap(s); } summon(s, p, c, a.target); } else castSpell(s, p, c, a.target);
      s.queue.push('switch'); run(s); return s;
    }
  }
  bad('지금은 할 수 없는 행동입니다');
};

E.clone = s => { const { ev: _, ...r } = s, c = JSON.parse(JSON.stringify(r)); c.ev = []; c.quiet = true; return c; };
/** 개발자 모드 도구. 규칙을 건너뛰고 상태를 직접 바꾼다. */
E.dev = {
  add: (s, p, id) => addHand(s, p, inst(s, id), 'dev'), draw: (s, p) => drawCards(s, p, 1), point: (s, p, n) => { s.P[p].point = 0; gain(s, p, n); }, right: (s, p) => { s.P[p].right = true; },
  mind: (s, p, n) => { s.P[p].mind = n; s.P[p].max = Math.max(s.P[p].max, n); }, evolve: (s, uid) => evolve(s, E.find(s, uid)),
  kill: (s, uid) => { E.find(s, uid).gone = true; reap(s); }, buff: (s, uid, a, h) => { buff(s, E.find(s, uid), a, h); reap(s); }, heal: (s, uid) => heal(s, E.find(s, uid), 999), kw: (s, uid, k) => { E.find(s, uid).kw[k] = 1; },
  nextRound: s => { if (s.phase !== 'main') return; s.queue.push('endRound'); run(s); }, toRound: (s, n) => { for (let i = 0; i < 40 && s.round < n && s.phase === 'main'; i++) E.dev.nextRound(s); },
  /** 바로 공격할 수 있는 유닛을 세운다 */ summon: (s, p, id) => { if (room(s, p)) summon(s, p, inst(s, id)).born = 0; },
  /** 영웅을 앞이나 뒤로 옮긴다 */ place: (s, uid, out) => { const e = E.find(s, uid), f = front(s, e.p); if (e.dead || e.kind !== 'hero') return; if (!out) e.lane = -1; else if (f !== e) { const to = f ? f.lane : free(s, e.p)[0]; if (to === undefined) return; if (f) f.lane = -1; e.lane = to; } }, win: (s, p) => win(s, p, 'dev'),
};
/** 덱 규칙 검사. 문제가 없으면 빈 배열 */
E.checkDeck = d => {
  const r = [], n = Object.values(d.cards).reduce((a, b) => a + b, 0);
  if (d.heroes.length !== 2 || new Set(d.heroes).size !== 2) r.push('영웅 2명이 필요해요');
  if (n !== tune.deck_size) r.push(`카드 ${n}/${tune.deck_size}장`);
  if (new Set([...d.heroes, ...Object.keys(d.cards)].map(id => def(id).theme)).size > 1) r.push('한 테마의 카드만 넣을 수 있어요');
  if (Object.values(d.cards).some(k => k > tune.copies)) r.push(`같은 카드는 ${tune.copies}장까지`);
  return r;
};
}
