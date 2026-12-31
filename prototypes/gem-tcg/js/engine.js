// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명을 키워 보석을 깨는 카드 대전이 재미있는가?
// Date: 2026-12-27
// 룰 엔진. 화면을 모르고, 상태는 전부 복사 가능한 순수 데이터다. 결과는 s.ev(사건 목록)로 내보낸다.
{
const E = globalThis.Engine = {};
const def = E.def = id => DEFS[id];
/** 보석을 가리키는 대상 번호: 플레이어 0은 -1, 1은 -2. 나머지 대상은 uid(양수). */
const gemOf = E.gemOf = p => -1 - p;
const isGem = E.isGem = t => t < 0;

const rng = s => { s.seed = (s.seed + 0x6D2B79F5) | 0; let t = Math.imul(s.seed ^ s.seed >>> 15, 1 | s.seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = (s, a) => a.length ? a[Math.floor(rng(s) * a.length)] : null;
const shuffle = (s, a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const snap = e => ({ uid: e.uid, id: e.id, p: e.p, kind: e.kind, atk: e.atk, hp: e.hp, max: e.max, kw: Object.keys(e.kw), evolved: e.evolved, cnt: e.cnt, dead: e.dead, lane: e.lane });
const ev = (s, t, x) => { if (!s.quiet) s.ev.push({ t, ...x }); };
const inst = E.inst = (s, id) => ({ uid: s.uid++, id, dc: 0, a: 0, h: 0 });

/** 새 판. decks: [{heroes:[id,id], cards:{id:n}}, ...], first: 선공(0|1), 생략하면 무작위 */
E.create = ({ decks, seed = 1, first }) => {
  const s = { seed, uid: 1, round: 0, phase: 'mulligan', turn: 0, passes: 0, first: 0, token: -1, attacked: false, atk: null, winner: null, choices: [], queue: [], ev: [], mull: [false, false], P: [] };
  s.first = first ?? (rng(s) < 0.5 ? 0 : 1);
  decks.forEach((d, p) => {
    const P = { gem: tune.gem_hp, mind: 0, max: 0, free: 0, freeRound: 0, spells: 0, fallen: 0, ships: 0, know: 0, dosa: false, war: false, moved: 0, swapped: 0, heroes: [], field: [], hand: [], deck: [] };
    s.P.push(P);
    P.heroes = d.heroes.map(id => makeEnt(s, p, id, 'hero'));
    for (const [id, n] of Object.entries(d.cards)) for (let i = 0; i < n; i++) P.deck.push(inst(s, id));
    shuffle(s, P.deck);
    P.hand = P.deck.splice(0, tune.start_hand);
  });
  s.turn = s.first;
  return s;
};
const makeEnt = (s, p, id, kind, c) => {
  const d = def(id);
  const e = { uid: c ? c.uid : s.uid++, id, p, kind, atk: d.atk + (c?.a || 0), hp: d.hp + (c?.h || 0), max: d.hp + (c?.h || 0), kw: {}, src: [id], gained: 0, done: {}, cnt: 0, evolved: false, evoRound: 0, dead: false, acted: 0, guarded: 0, rallied: 0, lane: -1, born: 0, once: {} };
  for (const k of d.kw) e.kw[k] = 1;
  return e;
};

E.ents = (s, p) => [...s.P[p].heroes.filter(h => !h.dead), ...s.P[p].field];
E.find = (s, uid) => { for (const P of s.P) { for (const e of P.field) if (e.uid === uid) return e; for (const e of P.heroes) if (e.uid === uid) return e; } return null; };
const heroOf = (s, p, id) => s.P[p].heroes.find(h => h.id === id && !h.dead);

/* ---------- 유닛 줄 다섯 칸 ---------- */
/** 유닛 줄에 나와 있는가. 유닛은 언제나 칸(lane 0~4)에 있고, 뒤에 있는 영웅은 lane이 -1이다 */
const isFront = E.isFront = e => e.lane >= 0;
/** 유닛 줄에 나와 있는 영웅. 한 명까지만 나온다 */
const lead = E.lead = (s, p) => s.P[p].heroes.find(h => !h.dead && h.lane >= 0);
/** 영웅의 능력이 지금 켜져 있는가. 앞 영웅은 유닛 줄에 있을 때, 뒤 영웅(side가 back)은 뒤에 있을 때 켜진다. 진화한 능력도 같다. 유닛은 언제나 켜져 있다 */
const awake = E.awake = e => e.kind !== 'hero' || (!e.dead && (def(e.id).side === 'back') === (e.lane < 0));
/** 능력이 켜져 있을 때만 그 영웅을 준다 */
const lit = (s, p, id) => { const h = heroOf(s, p, id); return h && awake(h) ? h : undefined; };
/** 유닛 줄에 선 유닛과 영웅 */
const line = E.line = (s, p) => { const h = lead(s, p); return h ? [...s.P[p].field, h] : [...s.P[p].field]; };
E.at = (s, p, i) => line(s, p).find(e => e.lane === i) ?? null;
/** 비어 있는 칸 */
const free = E.freeLanes = (s, p) => { const used = new Set(line(s, p).map(e => e.lane)); if (s.hold?.p === p) used.add(s.hold.lane); return [0, 1, 2, 3, 4].slice(0, LANES).filter(i => !used.has(i)); };
const LANES = E.LANES = 5, near = (L, i) => [...L].sort((a, b) => Math.abs(a - i) - Math.abs(b - i) || a - b)[0];
/** 유닛을 더 놓을 수 있는가 */
const room = E.room = (s, p) => s.P[p].field.length + (s.hold?.p === p ? 1 : 0) < tune.field_max && free(s, p).length > 0;
/** e의 맞은편에 선 상대. 비어 있으면 보석 */
E.facing = (s, e) => { const x = E.at(s, 1 - e.p, e.lane); return x ? x.uid : gemOf(1 - e.p); };
/** 지금 할 수 있는 영웅 이동 [{uid, lane, cost, swap}]. lane -1은 뒤로 물러나기. 이동은 무료, 교체는 정신을 쓰고, 각각 라운드에 한 번 */
E.heroMoves = (s, p) => {
  if (s.winner !== null || s.turn !== p || !(s.phase === 'main' || (s.phase === 'response' && s.atk.p !== p))) return [];
  const P = s.P[p], f = lead(s, p), gaps = free(s, p), out = [], go = P.moved !== s.round;
  for (const h of P.heroes) {
    if (h.dead) continue; const swap = !!f && f !== h; if (swap ? P.swapped === s.round || P.mind < tune.swap_cost : !go) continue;
    if (h === f) out.push({ uid: h.uid, lane: -1, cost: 0, swap });
    for (let i = 0; i < LANES; i++) if (i !== h.lane && (f || gaps.length)) out.push({ uid: h.uid, lane: i, cost: swap ? tune.swap_cost : 0, swap });
  }
  return out;
};
/** 대비와 결심을 가르는 때. 앞선 라운드면 대비, 그 뒤면 결심 */
const isEarly = E.isEarly = s => s.round <= tune.early_rounds;
E.knows = (s, p) => s.P[p].spells >= 2;

/** 비용이 내려갈 수 있는 끝. 스스로를 되돌려 끝없이 내는 카드만 데이터에 floor를 둔다 */
E.floor = c => def(c.id).floor ?? 0;
E.cost = (s, p, c) => {
  const d = def(c.id); if (d.fixed) return d.cost; let n = (c.zero ? 0 : d.cost) + c.dc;
  const h = d.haru && lit(s, p, 'haru'); if (h?.evolved) n--;
  return Math.max(E.floor(c), n);
};
const isEquip = (s, p, c) => { const d = def(c.id); return d.type === 'unit' && d.kw.includes('장착'); };
/** 카드를 낼 수 있는 방식: summon, equip, spell */
E.modes = (s, p, c) => {
  const d = def(c.id); if (d.type === 'spell') return ['spell'];
  if (isEquip(s, p, c)) return ['equip'];
  return d.trait === '하나' && lit(s, p, 'haru')?.evolved ? ['summon', 'equip'] : ['summon'];
};
/** 조건이 붙은 효과의 조건. hp: 체력이 그 이하, atk: 공격력이 그 이상, hurt: 체력이 깎여 있음 */
const meets = E.meets = (e, w) => !w || ((w.hp === undefined || e.hp <= w.hp) && (w.atk === undefined || e.atk >= w.atk) && (!w.hurt || e.hp < e.max));
/** 카드가 고른 대상에 거는 조건 */
E.want = id => def(id).ab.flatMap(a => a.do).find(o => o.to === 'target' && o.if)?.if;
/** 카드(또는 효과)의 선택 대상. null이면 대상이 필요 없음 */
E.targets = (s, p, c, mode) => {
  const f = mode === 'equip' ? 'ally' : def(c.id).target; if (!f) return null;
  const q = 1 - p, w = mode === 'equip' ? null : E.want(c.id);
  return (f === 'ally' ? E.ents(s, p) : f === 'allyUnit' ? s.P[p].field : f === 'enemy' ? E.ents(s, q) : s.P[q].field).filter(e => meets(e, w)).map(e => e.uid);
};
E.playable = (s, p, c) => {
  if (s.winner !== null || s.turn !== p || (s.phase !== 'main' && s.phase !== 'response')) return false;
  const d = def(c.id); if (E.cost(s, p, c) > s.P[p].mind) return false;
  if (s.phase === 'response' && d.type !== 'spell') return false;
  return E.modes(s, p, c).some(m => m === 'summon' || !(E.targets(s, p, c, m)?.length === 0));
};
E.canFree = (s, p) => { const P = s.P[p]; return s.winner === null && s.turn === p && (s.phase === 'main' || s.phase === 'response') && P.free < (isEarly(s) ? 1 : 2) && P.freeRound !== s.round && P.mind < P.max; };
/** 지금 공격에 나설 수 있는 내 유닛과 영웅. 유닛 줄에 있어야 하고, 이번 라운드에 나온 유닛은 기습이 있어야 한다 */
E.attackers = (s, p) => s.phase === 'main' && s.turn === p && s.token === p && !s.attacked ? line(s, p).filter(e => e.atk > 0 && e.acted !== s.round && (e.kind === 'hero' || e.born !== s.round || e.kw['기습'])) : [];
E.guards = (s, p) => s.phase === 'response' && s.atk.p !== p ? line(s, p).filter(e => e.kw['수비'] && e.guarded !== s.round && e.atk > 0) : [];

/* ---------- 효과 ---------- */
const select = (s, p, to, self, target, it, trait) => {
  const q = 1 - p, P = s.P[p], Q = s.P[q];
  switch (to) {
    case 'self': return self && !self.dead ? [self] : [];
    case 'target': { const e = E.find(s, target); return e && !e.dead ? [e] : []; }
    case 'enemyUnits': return [...Q.field];
    case 'beside': { const e = E.find(s, target); return e ? s.P[e.p].field.filter(x => Math.abs(x.lane - e.lane) === 1) : []; }
    case 'enemyHeroes': return Q.heroes.filter(h => !h.dead);
    case 'heroes': return P.heroes.filter(h => !h.dead);
    case 'allies': return E.ents(s, p);
    case 'it': return it && it.kw && !it.dead ? [it] : [];
    case 'enemies': return E.ents(s, q);
    case 'allyUnits': return [...P.field];
    case 'tribe': case 'otherTribe': return P.field.filter(e => def(e.id).trait === trait && (to === 'tribe' || e !== self));
    case 'randTribe': return [pick(s, P.field.filter(e => def(e.id).trait === trait))].filter(Boolean);
    case 'randEnemyHero': return [pick(s, Q.heroes.filter(h => !h.dead))].filter(Boolean);
    case 'strongEnemy': return [...Q.field].sort((a, b) => b.atk - a.atk).slice(0, 1);
    case 'hana': return P.field.filter(e => def(e.id).trait === '하나');
    case 'otherHana': return P.field.filter(e => def(e.id).trait === '하나' && e !== self);
    case 'randEnemy': return [pick(s, E.ents(s, q))].filter(Boolean);
    case 'randEnemyUnit': return [pick(s, Q.field)].filter(Boolean);
    case 'randAllyUnit': return [pick(s, P.field)].filter(Boolean);
  }
  return [];
};
const runOps = (s, p, ops, self, target, ctx = {}) => {
  const side = ops.some(o => o.to === 'beside') ? select(s, p, 'beside', self, target) : null; /* 가운데가 먼저 쓰러져도 양옆은 그대로 맞는다 */
  for (const o of ops) {
    if (s.winner !== null) return;
    if (o.know && !ctx.know) continue;
    const n = (o.n || 0) + (ctx.know && o.kn || 0) + (o.op === 'dmg' && ctx.bonus || 0) + (o.perHana ? s.P[p].field.filter(e => def(e.id).trait === '하나').length : 0) + (o.per ? s.P[p].field.filter(e => def(e.id).trait === o.per).length : 0) + (o.fleet ? Math.min(o.fleet, s.P[p].ships - 1) : 0);
    const src = { p, type: ctx.spell ? 'spell' : 'ability', from: self?.uid };
    for (let i = 0, k = (o.times || 1) + (ctx.know && o.kt || 0); i < k; i++) {
      if (o.op === 'dmg') { for (const e of o.to === 'beside' ? side : select(s, p, o.to, self, target, ctx.it, o.trait)) { const d = damage(s, e, n, src); if (ctx.spell) ctx.dealt += d; } reap(s); }
      else if (o.op === 'buff') for (const e of select(s, p, o.to, self, target, ctx.it, o.trait)) { buff(s, e, o.a, o.h); if (self?.id === 'dawn' && e.kind === 'unit') dawned(s, self); }
      else if (o.op === 'heal') for (const e of select(s, p, o.to, self, target, ctx.it, o.trait)) heal(s, e, n);
      else if (o.op === 'draw') drawCards(s, p, n);
      else if (o.op === 'haru') haru(s, p, n);
      else if (o.op === 'kw') for (const e of select(s, p, o.to, self, target, ctx.it, o.trait)) { e.kw[o.k] = o.k === '무적' ? s.round : 1; ev(s, 'kw', { e: snap(e), k: o.k }); }
      else if (o.op === 'destroy') { for (const e of select(s, p, o.to, self, target, ctx.it, o.trait)) if (meets(e, o.if)) destroy(s, e); reap(s); }
      else if (o.op === 'cheapCard') { const c = pick(s, s.P[p].hand.filter(c => !def(c.id).fixed && (!o.trait || def(c.id).trait === o.trait) && E.cost(s, p, c) > E.floor(c))); if (c) { c.dc -= n; ev(s, 'handBuff', { p, uid: c.uid }); } }
      else if (o.op === 'cheapIt') { const c = s.P[p].hand.find(c => c.uid === ctx.it?.uid); if (c) { c.dc -= n; ev(s, 'handBuff', { p, uid: c.uid }); } }
      else if (o.op === 'make') for (let j = 0; j < n; j++) { grow(s, p); note(s, p, 'aMake'); }
      else if (o.op === 'grow') grow(s, p);
      else if (o.op === 'forge') { const c = product(s, p); if (c && !(c.kw ??= []).includes(o.k) && c.kw.length < 3) { c.kw.push(o.k); ev(s, 'handBuff', { p, uid: c.uid }); } }
      else if (o.op === 'seek') { const D = s.P[p].deck, i = D.findLastIndex(c => def(c.id).trait === o.trait); if (i >= 0) { const [c] = D.splice(i, 1); c.dc -= n; addHand(s, p, c, 'draw'); note(s, p, 'aDraw', c); if (!D.length) win(s, 1 - p, 'deck'); } }
      else if (o.op === 'mind') { const P = s.P[p]; P.mind = Math.min(tune.mind_max, P.mind + n); ev(s, 'mind', { p, n }); }
      else if (o.op === 'copySelf' || o.op === 'copyIt') { const x = o.op === 'copyIt' ? ctx.it : self; if (x) { const c = inst(s, x.id); c.made = true; addHand(s, p, c, 'copy'); } }
      else if (o.op === 'recall') for (const e of select(s, p, o.to, self, target, ctx.it, o.trait)) recall(s, p, e, n);
      else if (o.op === 'spawn') { const th = def(ctx.id || self.id).theme, x = room(s, p) && pick(s, Object.values(DEFS).filter(d => d.theme === th && d.type === 'unit' && d.cost === 1 && !d.kw.includes('장착'))); if (x) summon(s, p, inst(s, x.id)); }
      else if (o.op === 'cheapSpell') { const c = pick(s, s.P[p].hand.filter(c => def(c.id).type === 'spell' && E.cost(s, p, c) > E.floor(c))); if (c) { c.dc -= n; ev(s, 'handBuff', { p, uid: c.uid }); } }
    }
  }
};
/** 내 패의 생산품. 한 장만 있고, 생산할 때마다 커진다. */
const product = (s, p) => s.P[p].hand.find(c => c.id === 'prod');
const grow = (s, p) => { const c = product(s, p); if (c) { c.a++; c.h++; ev(s, 'handBuff', { p, uid: c.uid }); } else { const c = inst(s, 'prod'); c.made = true; addHand(s, p, c, 'copy'); } };
/** 진화한 영웅이 이 시점의 능력을 한 번 더 발동시키면 2. evo.first면 라운드마다 처음 한 번만 */
const reps = (s, e, w) => { const h = e.kind === 'unit' && s.P[e.p].heroes.find(h => !h.dead && h.evolved && awake(h) && def(h.id).evo.twice === w); if (!h) return 1; if (def(h.id).evo.first) { if (h.once.twice === s.round) return 1; h.once.twice = s.round; } return 2; };
/** e가 가진 능력 중 시점이 w인 것을 모두 발동 */
const fire = (s, e, w, it) => {
  /* 영웅의 능력은 제자리에 있을 때만 켜진다. 장착한 카드의 능력은 어디서든 이어진다. 숨진 유닛의 의지처럼 자리를 떠난 뒤 일어나는 것은 유닛 이야기다 */
  const d = def(e.id), hero = e.kind === 'hero', on = awake(e), all = e.src.flatMap((id, n) => hero && !n && !on ? [] : def(id).ab.map((a, i) => [id + i, a]));
  if (e.evolved && on) (d.evo.ab || []).forEach((a, i) => all.push(['evo' + i, a]));
  for (const [k, a] of all) {
    if (a.on !== w || s.winner !== null || (e.dead && w !== 'will' && w !== 'drift')) continue;
    if (w === 'awaken') { if (e.done[k] || e.gained < a.n) continue; e.done[k] = 1; }
    if ((a.trait && def(it.id).trait !== a.trait) || (a.minCost && !(def(it.id).cost >= a.minCost)) || (a.maxHand !== undefined && s.P[e.p].hand.length > a.maxHand)) continue;
    if (a.once) { if (e.once[k] === s.round) continue; e.once[k] = s.round; }
    for (let i = reps(s, e, w); i > 0; i--) { ev(s, 'trigger', { uid: e.uid, w, e: snap(e) }); runOps(s, e.p, a.do, e, null, { it }); }
    if (e.kind === 'unit' && (w === 'learn' || w === 'rally')) note(s, e.p, w === 'learn' ? 'aLearn' : 'aRally', e);
  }
};
/** p에게 일어난 일을 알린다. 영웅의 진화 횟수를 세고, 그 일을 기다리는 능력을 발동한다.
 *  aSummon 소환, aGuard 수비, aDie 아군 제거, eDie 적 제거, aEquip 장착, aHeal 회복, aAttack 공격, aRecall 되돌리기, aDraw 뽑기, aPlay 내기, aSpend 정신 쓰기, aAbil 능력 피해, aMake 생산, aLearn 습득, aRally 집결, aRevive 부흥 */
const note = (s, p, w, it, n = 1) => {
  if (s.winner !== null) return;
  for (const h of s.P[p].heroes) { const c = def(h.id).count; if (!c || h.dead || h.evolved || c.on !== w || (c.trait && def(it.id).trait !== c.trait)) continue; h.cnt += c.sum ? n : 1; if (h.cnt >= tune[def(h.id).need]) evolve(s, h); }
  for (const e of E.ents(s, p)) fire(s, e, w, it);
};
/** 유닛을 주인의 패로 되돌린다. 제거가 아니므로 의지는 발동하지 않는다. */
const recall = (s, p, e, n) => {
  const F = s.P[e.p].field, i = F.indexOf(e); if (i < 0) return; F.splice(i, 1); ev(s, 'recall', { uid: e.uid, e: snap(e) }); e.dead = true;
  fire(s, e, 'drift'); const c = inst(s, e.id); c.dc = -n; c.made = true; addHand(s, e.p, c, 'copy'); if (e.p === p) note(s, p, 'aRecall', c);
};
const damage = (s, e, n, src) => {
  if (e.dead || n <= 0) return 0;
  if (e.kw['무적'] || (src.type === 'spell' && e.kw['저항'])) { ev(s, 'block', { uid: e.uid, e: snap(e) }); return 0; }
  const real = Math.min(n, Math.max(0, e.hp)); e.hp -= n;
  ev(s, 'dmg', { uid: e.uid, n, e: snap(e), src: src.type, from: src.from });
  if (e.hp > 0 && e.id === 'admiral' && src.p !== e.p) { e.cnt++; if (e.cnt >= tune.evo_admiral) evolve(s, e); }
  if (src.type === 'ability' && real > 0) note(s, src.p, 'aAbil', e, real);
  return real;
};
const damageGem = (s, q, n, src) => {
  if (n <= 0 || s.winner !== null) return 0;
  let left = n;
  const g = lit(s, q, 'guardian');
  if (g && g.evolved && s.round > g.evoRound) {
    ev(s, 'cover', { uid: g.uid, p: q });
    if (g.kw['무적'] || (src.type === 'spell' && g.kw['저항'])) { ev(s, 'block', { uid: g.uid, e: snap(g) }); return 0; }
    const take = Math.min(left, g.hp); damage(s, g, take, src); left -= take;
  }
  if (left > 0) { s.P[q].gem -= left; ev(s, 'gem', { p: q, n: left, hp: Math.max(0, s.P[q].gem) }); if (s.P[q].gem <= 0) win(s, 1 - q, 'gem'); }
  return n;
};
const heal = (s, e, n) => { const k = Math.min(n, e.max - e.hp); if (k > 0 && !e.dead) { e.hp += k; ev(s, 'heal', { uid: e.uid, n: k, e: snap(e) }); note(s, e.p, 'aHeal', e, k); } };
const buff = (s, e, a, h) => {
  if (e.dead) return;
  if (a > 0 && e.id === 'war' && awake(e) && !s.P[e.p].war) { s.P[e.p].war = true; a++; }
  e.atk = Math.max(0, e.atk + a); if (a > 0) e.gained += a;
  e.max += h; e.hp += h;
  ev(s, 'buff', { uid: e.uid, a, h, e: snap(e) });
  if (a > 0) {
    if (e.id === 'guardian' || e.id === 'war') { e.cnt = e.gained; if (e.gained >= tune[def(e.id).need]) evolve(s, e); }
    fire(s, e, 'awaken');
  }
};
/** 여명의 기수가 유닛을 한 번 키웠다 */
const dawned = (s, h) => { h.cnt++; if (h.cnt >= tune.evo_dawn) evolve(s, h); };
/** 영웅 진화. 진화 전 효과는 그대로 남는다. */
const evolve = E.evolve = (s, e) => {
  if (e.evolved || e.dead || e.kind !== 'hero') return; if (!awake(e)) { if (!e.ready) { e.ready = true; ev(s, 'ready', { uid: e.uid, e: snap(e) }); } return; } /* 조건을 채워도 제자리에 서야 진화한다 */
  const x = def(e.id).evo; e.evolved = true; e.evoRound = s.round; e.atk += x.a; e.max += x.h; e.hp += x.h; for (const k of x.kw || []) e.kw[k] = 1;
  ev(s, 'evolve', { uid: e.uid, e: snap(e) });
  if (e.id === 'admiral') s.choices.push({ p: e.p, type: 'admiral' });
  if (e.id === 'hana') for (const u of s.P[e.p].field) if (def(u.id).trait === '하나') buff(s, u, 2, 0);
};
const destroy = (s, e) => { if (!e.dead) { e.hp = Math.min(e.hp, 0); e.gone = true; } };
/** 체력이 0 이하이거나 제거된 것들을 치우고 의지를 발동 */
const reap = s => {
  for (let guard = 0; guard < 50; guard++) {
    const all = [...s.P[0].field, ...s.P[1].field, ...s.P[0].heroes, ...s.P[1].heroes].filter(e => !e.dead && (e.hp <= 0 || e.gone));
    if (!all.length) return;
    for (const e of all) { e.dead = true; e.hp = Math.max(0, e.hp); if (e.kind === 'unit') { const f = s.P[e.p].field; f.splice(f.indexOf(e), 1); } else if (isFront(e)) s.P[e.p].moved = 0; /* 앞의 영웅이 쓰러지면 남은 영웅이 이번 라운드에 바로 나올 수 있다 */ ev(s, 'die', { uid: e.uid, e: snap(e) }); if (e.kind === 'hero') e.lane = -1; }
    for (const e of all) { fire(s, e, 'will'); if (e.kind === 'unit') { s.P[e.p].fallen++; note(s, e.p, 'aDie', e); note(s, 1 - e.p, 'eDie', e); } }
  }
};
const win = (s, p, why) => { if (s.winner === null) { s.winner = p; s.phase = 'over'; ev(s, 'win', { p, why }); } };
const addHand = (s, p, c, how) => {
  if (s.P[p].hand.length >= tune.hand_max) { ev(s, 'burn', { p, c: { ...c } }); return; }
  s.P[p].hand.push(c); ev(s, 'hand', { p, c: { ...c }, how });
};
const drawCards = (s, p, n) => {
  for (let i = 0; i < n && s.winner === null; i++) {
    const c = s.P[p].deck.pop(); if (c) { addHand(s, p, c, 'draw'); note(s, p, 'aDraw', c); }
    if (!s.P[p].deck.length) win(s, 1 - p, 'deck'); // 덱을 다 뽑으면 패배
  }
};
const haru = (s, p, n) => {
  for (let i = 0; i < n; i++) {
    const c = inst(s, pick(s, Object.values(DEFS).filter(d => d.trait === '하나' && d.type === 'unit')).id); c.zero = true; c.made = true;
    addHand(s, p, c, 'haru');
    const h = heroOf(s, p, 'haru');
    if (h) { if (awake(h)) buff(s, h, 0, 1); h.cnt++; if (h.cnt >= tune.evo_haru) evolve(s, h); }
  }
};
/** 유닛을 칸에 세운다. 칸을 정하지 않으면 가운데에서 가까운 빈칸 */
const summon = (s, p, c, lane, target) => {
  const e = makeEnt(s, p, c.id, 'unit', c), F = s.P[p].field; e.lane = lane ?? near(free(s, p), 2); e.born = s.round; F.push(e);
  ev(s, 'summon', { uid: e.uid, p, lane: e.lane, e: snap(e) });
  if (def(c.id).trait === '하나') { const h = heroOf(s, p, 'hana'); if (h) { if (h.evolved && awake(h)) buff(s, e, 2, 0); h.cnt++; if (h.cnt >= tune.evo_hana) evolve(s, h); } }
  if (def(c.id).trait === '함선') s.P[p].ships++;
  note(s, p, 'aSummon', e);
  for (const w of ['appear', isEarly(s) ? 'prep' : 'resolve', 'revive'])
    for (const a of def(c.id).ab) if (a.on === w && !(w === 'revive' && s.P[p].fallen < a.n)) for (let i = reps(s, e, w); i > 0; i--) { ev(s, 'trigger', { uid: e.uid, w, e: snap(e) }); runOps(s, p, a.do, e, target); if (w === 'revive' && i === 1) note(s, p, 'aRevive', e); }
  if (F.length >= E.rallyAt(s, p)) for (const u of [...F]) if (u.rallied !== s.round) { u.rallied = s.round; fire(s, u, 'rally'); }
  reap(s); return e;
};
/** 집결에 필요한 유닛 수. 능력이 켜진 사자왕이 하나 줄인다 */
E.rallyAt = (s, p) => tune.rally_at - (s.P[p].heroes.some(h => !h.dead && def(h.id).muster && awake(h)) ? 1 : 0);
const equip = (s, p, c, target) => {
  const e = E.find(s, target); if (!e || e.dead) return;
  const d = def(c.id); ev(s, 'equip', { uid: target, p, c: { ...c } });
  for (const k of [...d.kw, ...(c.kw || [])]) if (k !== '장착') e.kw[k] = 1;
  if (d.ab.length) e.src.push(c.id);
  buff(s, e, d.atk + c.a, d.hp + c.h); note(s, p, 'aEquip', e);
};
const castSpell = (s, p, c, target) => {
  const P = s.P[p], d = def(c.id), know = P.spells >= 2; P.spells++;
  ev(s, 'cast', { p, c: { ...c }, target, know: know && d.know });
  const ctx = { spell: true, know, bonus: 0, dealt: 0, id: c.id };
  const dosa = heroOf(s, p, 'taoist');
  if (dosa && awake(dosa) && !P.dosa && d.ab.some(a => a.do.some(o => o.op === 'dmg'))) { P.dosa = true; ctx.bonus = 1; }
  for (const a of d.ab) if (a.on === 'cast') runOps(s, p, a.do, null, target, ctx);
  if (s.winner !== null) return;
  if (know && d.know) { P.know++; const h = heroOf(s, p, 'scholar'); if (h) { h.cnt++; if (h.cnt >= tune.evo_scholar) evolve(s, h); } }
  if (dosa && !dosa.dead && ctx.dealt) { dosa.cnt += ctx.dealt; if (dosa.cnt >= tune.evo_taoist) evolve(s, dosa); }
  if (P.spells === 1 && !c.copy && lit(s, p, 'scholar')?.evolved) { const k = inst(s, c.id); k.copy = true; k.dc = c.dc - 1; k.made = true; addHand(s, p, k, 'copy'); }
  const t = lit(s, p, 'taoist');
  if (t?.evolved) {
    ev(s, 'trigger', { uid: t.uid, w: 'hero', e: snap(t) });
    const x = pick(s, [gemOf(1 - p), ...s.P[1 - p].heroes.filter(h => !h.dead).map(h => h.uid)]);
    if (isGem(x)) damageGem(s, 1 - p, 1, { p, type: 'ability', from: t.uid }); else damage(s, E.find(s, x), 1, { p, type: 'ability', from: t.uid });
    reap(s);
  }
  for (const e of [...P.field, ...P.heroes.filter(h => !h.dead)]) if (!e.dead) fire(s, e, 'learn');
};

/* ---------- 라운드 ---------- */
const order = s => [s.token, 1 - s.token];
const steps = {
  switch(s) { s.turn = 1 - s.turn; s.phase = 'main'; s.passes = 0; },
  endRound(s) {
    ev(s, 'sunset', { round: s.round });
    for (const p of order(s)) for (const e of E.ents(s, p)) if (!e.dead) fire(s, e, 'sunset');
    for (const p of order(s)) { const h = heroOf(s, p, 'admiral'); if (h && s.round >= tune.evo_admiral_round) evolve(s, h); }
    for (const P of s.P) for (const e of [...P.field, ...P.heroes]) if (e.kw['무적']) { delete e.kw['무적']; ev(s, 'stat', { uid: e.uid, e: snap(e) }); }
    s.queue.push('startRound');
  },
  startRound(s) {
    s.round++; s.passes = 0; s.attacked = false;
    s.token = s.round % 2 ? s.first : 1 - s.first; /* 공격권은 라운드마다 번갈아 온다 */
    for (const P of s.P) { P.max = Math.min(tune.mind_max, s.round); P.mind = P.max; P.spells = 0; P.dosa = false; P.war = false; }
    ev(s, 'round', { round: s.round, token: s.token });
    const o = order(s);
    for (const p of o) drawCards(s, p, 1);
    if (s.winner !== null) return;
    for (const p of o) for (const e of E.ents(s, p)) if (e.kw['회복'] && (awake(e) || e.src.some((id, n) => n && DEFS[id].kw.includes('회복')))) heal(s, e, 999); /* 영웅이 타고난 회복은 제자리에서만 */
    for (const p of o) for (const e of E.ents(s, p)) {
      if (e.dead) continue;
      if (e.id === 'dawn' && e.evolved && awake(e)) {
        const F = [...s.P[p].field], n = 2; if (F.length) ev(s, 'trigger', { uid: e.uid, w: 'sunrise', e: snap(e) });
        for (let i = 0; i < n && F.length; i++) { const u = pick(s, F); F.splice(F.indexOf(u), 1); buff(s, u, 1, 1); }
      }
      fire(s, e, 'sunrise');
    }
    s.turn = o[0]; s.phase = 'main';
  },
};
const run = s => {
  while (s.winner === null) {
    if (s.choices.length) {
      const c = s.choices[0], me = heroOf(s, c.p, 'admiral');
      if (!s.P[1 - c.p].field.length) { // 고를 적 유닛이 없으면 무작위 적 영웅에게 피해 10
        s.choices.shift(); const h = pick(s, s.P[1 - c.p].heroes.filter(h => !h.dead));
        if (h) { damage(s, h, 10, { p: c.p, type: 'ability', from: me?.uid }); reap(s); } continue;
      }
      s.phase = 'choice'; s.back = s.back ?? s.turn; s.turn = c.p; return;
    }
    if (s.back !== undefined) { s.turn = s.back; delete s.back; s.phase = s.atk ? 'response' : 'main'; } /* 대응하다가 고를 일이 생기면 고른 뒤 대응으로 돌아온다 */
    if (!s.queue.length) return;
    steps[s.queue.shift()](s);
  }
};

/* ---------- 공격 ---------- */
const declare = (s, p, as) => {
  const list = as.map(a => E.find(s, a)).sort((a, b) => a.lane - b.lane).map(e => ({ a: e.uid, t: E.facing(s, e) }));
  for (const x of list) E.find(s, x.a).acted = s.round;
  s.attacked = true;
  s.atk = { p, list, guards: [], stack: [] }; s.phase = 'response'; s.turn = 1 - p;
  ev(s, 'declare', { p, list: list.map(x => ({ ...x })) });
  if (!canRespond(s, 1 - p)) { resolveAttack(s); }
};
const canRespond = (s, p) => E.guards(s, p).length > 0 || E.heroMoves(s, p).length > 0 || s.P[p].hand.some(c => E.playable(s, p, c));
const strike = (s, a, t, src) => { for (let i = a.kw['치명'] ? 2 : 1; i > 0; i--) isGem(t) ? damageGem(s, -1 - t, a.atk, src) : damage(s, t, a.atk, src); };
const resolveAttack = s => {
  const A = s.atk, p = A.p; s.atk = null;
  while (A.stack.length && s.winner === null) { const x = A.stack.pop(); castSpell(s, x.p, x.c, x.target); reap(s); }
  for (const g of A.guards) {
    const G = E.find(s, g.g), a = E.find(s, g.a); if (!G || G.dead || !a || a.dead || s.winner !== null) { ev(s, 'fizzle', { uid: g.g }); continue; }
    ev(s, 'guardHit', { g: g.g, a: g.a, crit: !!G.kw['치명'] });
    strike(s, G, a, { p: 1 - p, type: 'combat', from: G.uid }); reap(s); ev(s, 'clashEnd', {}); if (!G.dead) note(s, 1 - p, 'aGuard', G); reap(s);
  }
  /* 왼쪽 칸부터 차례로, 저마다 맞은편을 친다. 치는 순간 맞은편이 비어 있으면 보석을 친다 */
  for (const x of A.list) {
    if (s.winner !== null) break; const a = E.find(s, x.a), up = () => a && !a.dead && E.find(s, x.a) === a && isFront(a);
    if (up()) {
      if (a.id === 'war' && a.evolved) { ev(s, 'trigger', { uid: a.uid, w: 'attack', e: snap(a) }); for (const u of [...s.P[1 - p].field]) damage(s, u, Math.floor(a.atk / 2), { p, type: 'ability', from: a.uid }); reap(s); }
      if (up()) fire(s, a, 'attack'); if (up()) note(s, p, 'aAttack', a); reap(s);
    }
    if (s.winner !== null) break; if (!up()) { ev(s, 'fizzle', { uid: x.a }); continue; }
    const t = E.facing(s, a), T = isGem(t) ? null : E.find(s, t), back = T ? T.atk : 0;
    ev(s, 'clash', { as: [a.uid], tg: t, counter: back > 0, crit: !!a.kw['치명'] });
    strike(s, a, T || t, { p, type: 'combat', from: a.uid });
    if (back > 0 && !(a.id === 'war' && a.evolved && !s.P[p].field.length)) damage(s, a, back, { p: 1 - p, type: 'combat', from: T.uid });
    reap(s); ev(s, 'clashEnd', {});
  }
  reap(s); if (s.winner !== null) return; /* 끝난 판은 over에 머문다. 차례를 넘기지 않는다 */ s.turn = p; s.phase = 'main'; s.queue.push('switch'); run(s);
};

/** 행동 하나를 적용한다. 규칙에 어긋나면 Error를 던지고 상태는 바꾸지 않는다. */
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
  if (s.turn !== p) bad('내 차례가 아닙니다');
  if (a.type === 'choose') {
    if (s.phase !== 'choice') bad('고를 것이 없습니다');
    const e = s.P[1 - p].field.find(u => u.uid === a.target); if (!e) bad('적 유닛을 골라야 합니다');
    s.choices.shift(); s.phase = s.atk ? 'response' : 'main'; ev(s, 'smite', { uid: e.uid }); destroy(s, e); reap(s); run(s); return s;
  }
  if (a.type === 'free') { if (!E.canFree(s, p)) bad('무료 정신을 받을 수 없습니다'); P.mind++; P.free++; P.freeRound = s.round; ev(s, 'free', { p }); return s; }
  const takeCard = (uid, target, mode) => {
    const c = P.hand.find(c => c.uid === uid); if (!c) bad('패에 없는 카드입니다');
    if (!E.playable(s, p, c)) bad(E.cost(s, p, c) > P.mind ? '정신이 부족합니다' : '지금은 낼 수 없습니다');
    mode ??= E.modes(s, p, c)[0]; if (!E.modes(s, p, c).includes(mode)) bad('낼 수 없는 방식입니다');
    const T = E.targets(s, p, c, mode);
    if (T && T.length && !T.includes(target)) bad('대상을 골라야 합니다');
    if (T && !T.length && mode !== 'summon') bad('대상이 없습니다');
    return { c, mode, cost: E.cost(s, p, c) };
  };
  if (a.type === 'hero') {
    const m = E.heroMoves(s, p).find(m => m.uid === a.uid && m.lane === a.lane); if (!m) bad('지금은 그 자리로 옮길 수 없습니다');
    const h = E.find(s, a.uid), f = lead(s, p), from = h.lane, u = a.lane >= 0 && P.field.find(u => u.lane === a.lane), shift = [];
    if (m.swap) { P.mind -= m.cost; P.swapped = s.round; f.lane = -1; } else P.moved = s.round; h.lane = -1;
    if (u) { const to = near(free(s, p), u.lane); u.lane = to; shift.push({ uid: u.uid, lane: to }); } /* 서 있던 유닛은 가장 가까운 빈칸으로 비켜 준다 */
    h.lane = a.lane; s.passes = 0; ev(s, 'move', { p, uid: h.uid, lane: h.lane, from, swap: m.swap ? f.uid : null, shift }); for (const x of P.heroes) if (x.ready) evolve(s, x);
    if (s.atk) for (const x of s.atk.list) { const e = E.find(s, x.a); if (e && isFront(e)) x.t = E.facing(s, e); } run(s); return s;
  }
  const pay = x => { P.mind -= x.cost; P.hand.splice(P.hand.indexOf(x.c), 1); }, paid = x => { note(s, p, 'aSpend', x.c, x.cost); note(s, p, 'aPlay', x.c); };
  if (s.phase === 'main') {
    if (a.type === 'pass') {
      s.passes++; ev(s, 'pass', { p });
      if (s.passes >= 2) { s.queue.push('endRound'); run(s); } else s.turn = 1 - p;
      return s;
    }
    if (a.type === 'attack') {
      const can = E.attackers(s, p); if (!a.list.length) bad('공격할 유닛이 없습니다');
      if (new Set(a.list.map(x => x.a)).size !== a.list.length) bad('같은 유닛이 두 번 공격할 수 없습니다');
      for (const x of a.list) if (!can.some(e => e.uid === x.a)) bad('공격할 수 없는 유닛입니다');
      declare(s, p, a.list.map(x => x.a)); return s;
    }
    if (a.type === 'play') {
      const x = takeCard(a.uid, a.target, a.mode), old = x.mode === 'summon' && !room(s, p) ? P.field.find(u => u.uid === a.replace) : null;
      if (x.mode === 'summon' && !old) { if (!room(s, p)) bad('교체할 유닛을 골라야 합니다'); if (a.lane != null && !free(s, p).includes(a.lane)) bad('빈칸에만 놓을 수 있습니다'); }
      pay(x); ev(s, 'play', { p, c: { ...x.c }, mode: x.mode, target: a.target }); paid(x); if (s.winner !== null) return s;
      if (x.mode === 'spell') { castSpell(s, p, x.c, a.target); reap(s); }
      else if (x.mode === 'equip') { equip(s, p, x.c, a.target); reap(s); }
      else {
        let lane = a.lane ?? undefined;
        if (old) { lane = old.lane; if (!old.dead) { s.hold = { p, lane }; destroy(s, old); reap(s); delete s.hold; if (s.winner !== null) return s; } }
        if (lane !== undefined && !free(s, p).includes(lane)) lane = undefined; if (lane !== undefined || room(s, p)) summon(s, p, x.c, lane, a.target === a.replace ? null : a.target);
      }
      if (s.winner === null) { s.queue.push('switch'); run(s); }
      return s;
    }
  }
  if (s.phase === 'response' && a.type === 'respond') {
    const A = s.atk, G = a.guards || [], can = E.guards(s, p);
    for (const g of G) if (!can.some(e => e.uid === g.g) || !A.list.some(x => x.a === g.a)) bad('수비할 수 없습니다');
    const x = a.uid != null ? takeCard(a.uid, a.target) : null;
    if (!x && !G.length) { ev(s, 'noResponse', { p }); resolveAttack(s); return s; }
    for (const g of G) { E.find(s, g.g).guarded = s.round; A.guards.push({ g: g.g, a: g.a }); ev(s, 'guard', { ...g }); }
    if (x) { pay(x); A.stack.push({ p, c: x.c, target: a.target }); ev(s, 'stack', { p, c: { ...x.c }, target: a.target }); paid(x); reap(s); if (s.winner !== null) return s; }
    s.turn = 1 - p; if (!canRespond(s, 1 - p)) resolveAttack(s);
    return s;
  }
  bad('지금은 할 수 없는 행동입니다');
};

E.clone = s => { const { ev: _, ...r } = s, c = JSON.parse(JSON.stringify(r)); c.ev = []; c.quiet = true; return c; };
/** 개발자 모드 도구. 규칙을 건너뛰고 상태를 직접 바꾼다. */
E.dev = {
  add: (s, p, id) => addHand(s, p, inst(s, id), 'dev'), draw: (s, p) => drawCards(s, p, 1), gem: (s, p, n) => { s.P[p].gem = n; if (n <= 0) win(s, 1 - p, 'gem'); },
  mind: (s, p, n) => { s.P[p].mind = n; s.P[p].max = Math.max(s.P[p].max, n); }, evolve: (s, uid) => { evolve(s, E.find(s, uid)); run(s); },
  kill: (s, uid) => { destroy(s, E.find(s, uid)); reap(s); run(s); }, buff: (s, uid, a, h) => { buff(s, E.find(s, uid), a, h); reap(s); run(s); }, heal: (s, uid) => heal(s, E.find(s, uid), 999),
  nextRound: s => { if (s.phase !== 'main') return; s.queue.push('endRound'); run(s); }, toRound: (s, n) => { for (let i = 0; i < 40 && s.round < n && s.winner === null && s.phase === 'main'; i++) { s.queue.push('endRound'); run(s); } },
  /** 바로 공격할 수 있는 유닛을 세운다 */ summon: (s, p, id, lane) => { if (room(s, p)) { const e = summon(s, p, inst(s, id), lane); e.born = 0; run(s); } },
  /** 영웅이나 유닛을 원하는 칸으로 옮긴다. -1은 뒤(영웅만). 서 있던 유닛은 비켜 준다 */ place: (s, uid, lane) => { const e = E.find(s, uid), u = s.P[e.p].field.find(u => u.lane === lane && u !== e), f = lead(s, e.p); if (e.dead || (lane < 0 && e.kind === 'unit')) return; if (e.kind === 'hero' && lane >= 0 && f && f !== e) f.lane = -1; const from = e.lane; e.lane = -1; if (u) { const L = free(s, e.p); if (!L.length) { e.lane = from; return; } u.lane = from >= 0 ? from : near(L, lane); } if (e.kind === 'unit' && f?.lane === lane) { e.lane = from; return; } e.lane = lane; }, win: (s, p) => win(s, p, 'dev'),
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
