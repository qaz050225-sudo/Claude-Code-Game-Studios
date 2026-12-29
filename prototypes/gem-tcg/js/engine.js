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
const snap = e => ({ uid: e.uid, id: e.id, p: e.p, kind: e.kind, atk: e.atk, hp: e.hp, max: e.max, kw: Object.keys(e.kw), evolved: e.evolved, cnt: e.cnt, dead: e.dead });
const ev = (s, t, x) => { if (!s.quiet) s.ev.push({ t, ...x }); };
const inst = E.inst = (s, id) => ({ uid: s.uid++, id, dc: 0, a: 0, h: 0 });

/** 새 판. decks: [{heroes:[id,id], cards:{id:n}}, ...], first: 선공(0|1), 생략하면 무작위 */
E.create = ({ decks, seed = 1, first }) => {
  const s = { seed, uid: 1, round: 0, phase: 'mulligan', turn: 0, passes: 0, first: 0, token: -1, attacked: false, atk: null, winner: null, choices: [], queue: [], ev: [], mull: [false, false], P: [] };
  s.first = first ?? (rng(s) < 0.5 ? 0 : 1);
  decks.forEach((d, p) => {
    const P = { gem: tune.gem_hp, mind: 0, max: 0, free: 0, freeRound: 0, spells: 0, fallen: 0, ships: 0, know: 0, dosa: false, war: false, heroes: [], field: [], hand: [], deck: [] };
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
  const e = { uid: c ? c.uid : s.uid++, id, p, kind, atk: d.atk + (c?.a || 0), hp: d.hp + (c?.h || 0), max: d.hp + (c?.h || 0), kw: {}, src: [id], gained: 0, done: {}, cnt: 0, evolved: false, evoRound: 0, dead: false, acted: 0, guarded: 0, rallied: 0, once: {} };
  for (const k of d.kw) e.kw[k] = 1;
  return e;
};

E.ents = (s, p) => [...s.P[p].heroes.filter(h => !h.dead), ...s.P[p].field];
E.find = (s, uid) => { for (const P of s.P) { for (const e of P.field) if (e.uid === uid) return e; for (const e of P.heroes) if (e.uid === uid) return e; } return null; };
const heroOf = (s, p, id) => s.P[p].heroes.find(h => h.id === id && !h.dead);
const isPrep = E.isPrep = s => s.round <= tune.prep_rounds;
E.knows = (s, p) => s.P[p].spells >= 2;

/** 비용이 내려갈 수 있는 끝. 스스로를 되돌려 끝없이 내는 카드만 데이터에 floor를 둔다 */
E.floor = c => def(c.id).floor ?? 0;
E.cost = (s, p, c) => {
  const d = def(c.id); if (d.fixed) return d.cost; let n = (c.zero ? 0 : d.cost) + c.dc;
  const h = d.haru && heroOf(s, p, 'haru'); if (h?.evolved) n--;
  return Math.max(E.floor(c), n);
};
const isEquip = (s, p, c) => { const d = def(c.id); return d.type === 'unit' && d.kw.includes('장착'); };
/** 카드를 낼 수 있는 방식: summon, equip, spell */
E.modes = (s, p, c) => {
  const d = def(c.id); if (d.type === 'spell') return ['spell'];
  if (isEquip(s, p, c)) return ['equip'];
  return d.trait === '하나' && heroOf(s, p, 'haru')?.evolved ? ['summon', 'equip'] : ['summon'];
};
/** 카드(또는 효과)의 선택 대상. null이면 대상이 필요 없음 */
E.targets = (s, p, c, mode) => {
  const f = mode === 'equip' ? 'ally' : def(c.id).target; if (!f) return null;
  const q = 1 - p;
  return (f === 'ally' ? E.ents(s, p) : f === 'allyUnit' ? s.P[p].field : f === 'enemy' ? E.ents(s, q) : s.P[q].field).map(e => e.uid);
};
E.playable = (s, p, c) => {
  if (s.winner !== null || s.turn !== p || (s.phase !== 'main' && s.phase !== 'response')) return false;
  const d = def(c.id); if (E.cost(s, p, c) > s.P[p].mind) return false;
  if (s.phase === 'response' && d.type !== 'spell') return false;
  return E.modes(s, p, c).some(m => m === 'summon' || !(E.targets(s, p, c, m)?.length === 0));
};
E.canFree = (s, p) => { const P = s.P[p]; return s.winner === null && s.turn === p && (s.phase === 'main' || s.phase === 'response') && P.free < (isPrep(s) ? 1 : 2) && P.freeRound !== s.round && P.mind < P.max; };
/** 지금 공격을 선언할 수 있는 내 유닛과 영웅 */
E.attackers = (s, p) => {
  if (s.phase !== 'main' || s.turn !== p) return [];
  const free = e => e.atk > 0 && e.acted !== s.round;
  if (isPrep(s)) return E.ents(s, p).filter(e => free(e) && e.kw['기습']);
  return s.token === p && !s.attacked ? E.ents(s, p).filter(free) : [];
};
E.gemOpen = (s, p, e) => (isPrep(s) && !!(e?.kw ? e.kw['기습'] : e)) || s.P[1 - p].heroes.some(h => h.dead);
E.attackTargets = (s, p, e) => { const q = 1 - p, r = E.ents(s, q).map(x => x.uid); if (E.gemOpen(s, p, e)) r.push(gemOf(q)); return r; };
E.guards = (s, p) => s.phase === 'response' && s.atk.p !== p ? E.ents(s, p).filter(e => e.kw['수비'] && e.guarded !== s.round && e.atk > 0) : [];

/* ---------- 효과 ---------- */
const select = (s, p, to, self, target, it, trait) => {
  const q = 1 - p, P = s.P[p], Q = s.P[q];
  switch (to) {
    case 'self': return self && !self.dead ? [self] : [];
    case 'target': { const e = E.find(s, target); return e && !e.dead ? [e] : []; }
    case 'enemyUnits': return [...Q.field];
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
  for (const o of ops) {
    if (s.winner !== null) return;
    if (o.know && !ctx.know) continue;
    const n = (o.n || 0) + (ctx.know && o.kn || 0) + (o.op === 'dmg' && ctx.bonus || 0) + (o.perHana ? s.P[p].field.filter(e => def(e.id).trait === '하나').length : 0) + (o.per ? s.P[p].field.filter(e => def(e.id).trait === o.per).length : 0) + (o.fleet ? Math.min(o.fleet, s.P[p].ships - 1) : 0);
    const src = { p, type: ctx.spell ? 'spell' : 'ability', from: self?.uid };
    for (let i = 0, k = (o.times || 1) + (ctx.know && o.kt || 0); i < k; i++) {
      if (o.op === 'dmg') { for (const e of select(s, p, o.to, self, target, ctx.it, o.trait)) { const d = damage(s, e, n, src); if (ctx.spell) ctx.dealt += d; } reap(s); }
      else if (o.op === 'buff') for (const e of select(s, p, o.to, self, target, ctx.it, o.trait)) buff(s, e, o.a, o.h);
      else if (o.op === 'heal') for (const e of select(s, p, o.to, self, target, ctx.it, o.trait)) heal(s, e, n);
      else if (o.op === 'draw') drawCards(s, p, n);
      else if (o.op === 'haru') haru(s, p, n);
      else if (o.op === 'kw') for (const e of select(s, p, o.to, self, target, ctx.it, o.trait)) { e.kw[o.k] = o.k === '무적' ? s.round : 1; ev(s, 'kw', { e: snap(e), k: o.k }); }
      else if (o.op === 'destroy') { for (const e of select(s, p, o.to, self, target, ctx.it, o.trait)) destroy(s, e); reap(s); }
      else if (o.op === 'cheapCard') { const c = pick(s, s.P[p].hand.filter(c => !def(c.id).fixed && (!o.trait || def(c.id).trait === o.trait) && E.cost(s, p, c) > E.floor(c))); if (c) { c.dc -= n; ev(s, 'handBuff', { p, uid: c.uid }); } }
      else if (o.op === 'cheapIt') { const c = s.P[p].hand.find(c => c.uid === ctx.it?.uid); if (c) { c.dc -= n; ev(s, 'handBuff', { p, uid: c.uid }); } }
      else if (o.op === 'make') for (let j = 0; j < n; j++) { grow(s, p); note(s, p, 'aMake'); }
      else if (o.op === 'grow') grow(s, p);
      else if (o.op === 'forge') { const c = product(s, p); if (c && !(c.kw ??= []).includes(o.k) && c.kw.length < 3) { c.kw.push(o.k); ev(s, 'handBuff', { p, uid: c.uid }); } }
      else if (o.op === 'seek') { const D = s.P[p].deck, i = D.findLastIndex(c => def(c.id).trait === o.trait); if (i >= 0) { const [c] = D.splice(i, 1); c.dc -= n; addHand(s, p, c, 'draw'); note(s, p, 'aDraw', c); if (!D.length) win(s, 1 - p, 'deck'); } }
      else if (o.op === 'mind') { const P = s.P[p]; P.mind = Math.min(tune.mind_max, P.mind + n); ev(s, 'mind', { p, n }); }
      else if (o.op === 'copySelf' || o.op === 'copyIt') { const x = o.op === 'copyIt' ? ctx.it : self; if (x) { const c = inst(s, x.id); c.made = true; addHand(s, p, c, 'copy'); } }
      else if (o.op === 'recall') for (const e of select(s, p, o.to, self, target, ctx.it, o.trait)) recall(s, p, e, n);
      else if (o.op === 'spawn') { const P = s.P[p], th = def(ctx.id || self.id).theme, x = P.field.length + (s.hold === p ? 1 : 0) < tune.field_max && pick(s, Object.values(DEFS).filter(d => d.theme === th && d.type === 'unit' && d.cost === 1 && !d.kw.includes('장착'))); if (x) summon(s, p, inst(s, x.id)); }
      else if (o.op === 'cheapSpell') { const c = pick(s, s.P[p].hand.filter(c => def(c.id).type === 'spell' && E.cost(s, p, c) > E.floor(c))); if (c) { c.dc -= n; ev(s, 'handBuff', { p, uid: c.uid }); } }
    }
  }
};
/** 내 패의 생산품. 한 장만 있고, 생산할 때마다 커진다. */
const product = (s, p) => s.P[p].hand.find(c => c.id === 'prod');
const grow = (s, p) => { const c = product(s, p); if (c) { c.a++; c.h++; ev(s, 'handBuff', { p, uid: c.uid }); } else { const c = inst(s, 'prod'); c.made = true; addHand(s, p, c, 'copy'); } };
/** 진화한 영웅이 이 시점의 능력을 한 번 더 발동시키면 2 */
const reps = (s, e, w) => e.kind === 'unit' && s.P[e.p].heroes.some(h => !h.dead && h.evolved && def(h.id).evo.twice === w) ? 2 : 1;
/** e가 가진 능력 중 시점이 w인 것을 모두 발동 */
const fire = (s, e, w, it) => {
  const all = e.src.flatMap(id => def(id).ab.map((a, i) => [id + i, a])); if (e.evolved) (def(e.id).evo.ab || []).forEach((a, i) => all.push(['evo' + i, a]));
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
  const g = heroOf(s, q, 'guardian');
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
  if (a > 0 && e.id === 'war' && !s.P[e.p].war) { s.P[e.p].war = true; a++; }
  e.atk = Math.max(0, e.atk + a); if (a > 0) e.gained += a;
  e.max += h; e.hp += h;
  ev(s, 'buff', { uid: e.uid, a, h, e: snap(e) });
  if (a > 0) {
    if (e.id === 'guardian' || e.id === 'war') { e.cnt = e.gained; if (e.gained >= tune[def(e.id).need]) evolve(s, e); }
    fire(s, e, 'awaken');
  }
};
/** 영웅 진화. 진화 전 효과는 그대로 남는다. */
const evolve = E.evolve = (s, e) => {
  if (e.evolved || e.dead || e.kind !== 'hero') return;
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
    for (const e of all) { e.dead = true; e.hp = Math.max(0, e.hp); if (e.kind === 'unit') { const f = s.P[e.p].field; f.splice(f.indexOf(e), 1); } ev(s, 'die', { uid: e.uid, e: snap(e) }); }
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
    if (h) { buff(s, h, 0, 1); h.cnt++; if (h.cnt >= tune.evo_haru) evolve(s, h); }
  }
};
const summon = (s, p, c, slot, target) => {
  const e = makeEnt(s, p, c.id, 'unit', c), F = s.P[p].field; F.splice(slot ?? F.length, 0, e);
  ev(s, 'summon', { uid: e.uid, p, slot: F.indexOf(e), e: snap(e) });
  if (def(c.id).trait === '하나') { const h = heroOf(s, p, 'hana'); if (h) { if (h.evolved) buff(s, e, 2, 0); h.cnt++; if (h.cnt >= tune.evo_hana) evolve(s, h); } }
  if (def(c.id).trait === '함선') s.P[p].ships++;
  note(s, p, 'aSummon', e);
  for (const w of ['appear', isPrep(s) ? 'prep' : 'resolve', 'revive'])
    for (const a of def(c.id).ab) if (a.on === w && !(w === 'revive' && s.P[p].fallen < a.n)) for (let i = reps(s, e, w); i > 0; i--) { ev(s, 'trigger', { uid: e.uid, w, e: snap(e) }); runOps(s, p, a.do, e, target); if (w === 'revive' && i === 1) note(s, p, 'aRevive', e); }
  if (F.length >= tune.rally_at) for (const u of [...F]) if (u.rallied !== s.round) { u.rallied = s.round; fire(s, u, 'rally'); }
  reap(s); return e;
};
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
  if (dosa && !P.dosa && d.ab.some(a => a.do.some(o => o.op === 'dmg'))) { P.dosa = true; ctx.bonus = 1; }
  for (const a of d.ab) if (a.on === 'cast') runOps(s, p, a.do, null, target, ctx);
  if (s.winner !== null) return;
  if (know && d.know) { P.know++; const h = heroOf(s, p, 'scholar'); if (h) { h.cnt++; if (h.cnt >= tune.evo_scholar) evolve(s, h); } }
  if (dosa && !dosa.dead && ctx.dealt) { dosa.cnt += ctx.dealt; if (dosa.cnt >= tune.evo_taoist) evolve(s, dosa); }
  const sch = heroOf(s, p, 'scholar');
  if (sch) {
    if (P.spells === 2) { ev(s, 'trigger', { uid: sch.uid, w: 'hero', e: snap(sch) }); drawCards(s, p, 1); }
    if (sch.evolved && !c.copy) { const k = inst(s, c.id); k.copy = true; k.dc = c.dc - 1; k.made = true; addHand(s, p, k, 'copy'); }
  }
  const t = heroOf(s, p, 'taoist');
  if (t?.evolved) {
    ev(s, 'trigger', { uid: t.uid, w: 'hero', e: snap(t) });
    const x = pick(s, [gemOf(1 - p), ...s.P[1 - p].heroes.filter(h => !h.dead).map(h => h.uid)]);
    if (isGem(x)) damageGem(s, 1 - p, 1, { p, type: 'ability', from: t.uid }); else damage(s, E.find(s, x), 1, { p, type: 'ability', from: t.uid });
    reap(s);
  }
  for (const e of [...P.field, ...P.heroes.filter(h => !h.dead)]) if (!e.dead) fire(s, e, 'learn');
};

/* ---------- 라운드 ---------- */
const order = s => { const a = isPrep(s) ? s.first : s.token; return [a, 1 - a]; };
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
    s.token = isPrep(s) ? -1 : (s.round - tune.prep_rounds - 1) % 2 === 0 ? 1 - s.first : s.first;
    for (const P of s.P) { P.max = Math.min(tune.mind_max, s.round); P.mind = P.max; P.spells = 0; P.dosa = false; P.war = false; }
    ev(s, 'round', { round: s.round, token: s.token, prep: isPrep(s) });
    const o = order(s);
    for (const p of o) drawCards(s, p, 1);
    if (s.winner !== null) return;
    for (const p of o) for (const e of E.ents(s, p)) if (e.kw['회복']) heal(s, e, 999);
    for (const p of o) for (const e of E.ents(s, p)) {
      if (e.dead) continue;
      if (e.id === 'dawn') {
        const F = [...s.P[p].field], n = e.evolved ? 2 : 1; if (F.length) ev(s, 'trigger', { uid: e.uid, w: 'sunrise', e: snap(e) });
        for (let i = 0; i < n && F.length; i++) { const u = pick(s, F); F.splice(F.indexOf(u), 1); const k = e.evolved && i === 0 ? 2 : 1; buff(s, u, k, k); e.cnt++; }
        if (e.cnt >= tune.evo_dawn) evolve(s, e);
      }
      if (e.id === 'hana') { const c = pick(s, s.P[p].hand.filter(c => def(c.id).trait === '하나')); if (c) { c.a++; ev(s, 'handBuff', { p, uid: c.uid }); } }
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
    if (s.back !== undefined) { s.turn = s.back; delete s.back; s.phase = 'main'; }
    if (!s.queue.length) return;
    steps[s.queue.shift()](s);
  }
};

/* ---------- 공격 ---------- */
const declare = (s, p, list, ambush) => {
  for (const x of list) E.find(s, x.a).acted = s.round;
  if (!isPrep(s)) s.attacked = true;
  s.atk = { p, list, guards: [], stack: [] }; s.phase = 'response'; s.turn = 1 - p;
  ev(s, 'declare', { p, list: list.map(x => ({ ...x })) });
  if (!canRespond(s, 1 - p)) { resolveAttack(s); }
};
const canRespond = (s, p) => E.guards(s, p).length > 0 || s.P[p].hand.some(c => E.playable(s, p, c));
const strike = (s, a, t, src) => { for (let i = a.kw['치명'] ? 2 : 1; i > 0; i--) isGem(t) ? damageGem(s, -1 - t, a.atk, src) : damage(s, t, a.atk, src); };
const resolveAttack = s => {
  const A = s.atk, p = A.p; s.atk = null;
  while (A.stack.length && s.winner === null) { const x = A.stack.pop(); castSpell(s, x.p, x.c, x.target); reap(s); }
  for (const g of A.guards) {
    const G = E.find(s, g.g), a = E.find(s, g.a); if (!G || G.dead || !a || a.dead || s.winner !== null) { ev(s, 'fizzle', { uid: g.g }); continue; }
    ev(s, 'guardHit', { g: g.g, a: g.a, crit: !!G.kw['치명'] });
    strike(s, G, a, { p: 1 - p, type: 'combat', from: G.uid }); reap(s); ev(s, 'clashEnd', {}); if (!G.dead) note(s, 1 - p, 'aGuard', G); reap(s);
  }
  const groups = []; for (const x of A.list) { let g = groups.find(g => g.t === x.t); if (!g) groups.push(g = { t: x.t, as: [] }); g.as.push(x.a); }
  for (const g of groups) {
    if (s.winner !== null) break;
    const live = () => g.as.map(u => E.find(s, u)).filter(e => e && !e.dead);
    for (const a of live()) {
      if (a.id === 'war' && a.evolved) { ev(s, 'trigger', { uid: a.uid, w: 'attack', e: snap(a) }); for (const u of [...s.P[1 - p].field]) damage(s, u, Math.floor(a.atk / 2), { p, type: 'ability', from: a.uid }); reap(s); }
      fire(s, a, 'attack'); if (!a.dead) note(s, p, 'aAttack', a); reap(s);
    }
    const as = live(), T = isGem(g.t) ? null : E.find(s, g.t);
    for (const u of g.as) if (!as.some(a => a.uid === u)) ev(s, 'fizzle', { uid: u });
    if (!as.length || (T === null && !isGem(g.t)) || T?.dead) { for (const a of as) ev(s, 'fizzle', { uid: a.uid }); continue; }
    ev(s, 'clash', { as: as.map(a => a.uid), tg: g.t, counter: !!T && T.atk > 0, crit: as.some(a => a.kw['치명']) });
    const back = T ? T.atk : 0, field = s.P[p].field.length;
    for (const a of as) strike(s, a, T || g.t, { p, type: 'combat', from: a.uid });
    if (T) for (const a of as) if (back > 0 && !(a.id === 'war' && a.evolved && !field)) damage(s, a, back, { p: 1 - p, type: 'combat', from: T.uid });
    reap(s); ev(s, 'clashEnd', {});
  }
  if (isPrep(s)) for (const x of A.list) { const e = E.find(s, x.a); if (e && !e.dead && e.kw['기습']) destroy(s, e); }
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
    s.choices.shift(); s.phase = 'main'; ev(s, 'smite', { uid: e.uid }); destroy(s, e); reap(s); run(s); return s;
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
      for (const x of a.list) { const e = can.find(e => e.uid === x.a); if (!e) bad('공격할 수 없는 유닛입니다'); if (!E.attackTargets(s, p, e).includes(x.t)) bad('공격할 수 없는 대상입니다'); }
      declare(s, p, a.list.map(x => ({ a: x.a, t: x.t }))); return s;
    }
    if (a.type === 'play') {
      const x = takeCard(a.uid, a.target, a.mode), d = def(x.c.id);
      if (x.mode === 'summon' && P.field.length >= tune.field_max && !P.field.some(u => u.uid === a.replace)) bad('교체할 유닛을 골라야 합니다');
      const amb = x.mode === 'summon' && isPrep(s) && d.kw.includes('기습') && a.attack != null;
      if (amb && !E.attackTargets(s, p, { kw: { 기습: 1 } }).includes(a.attack)) bad('공격할 수 없는 대상입니다');
      pay(x); ev(s, 'play', { p, c: { ...x.c }, mode: x.mode, target: a.target }); paid(x); if (s.winner !== null) return s;
      if (x.mode === 'spell') { castSpell(s, p, x.c, a.target); reap(s); }
      else if (x.mode === 'equip') { equip(s, p, x.c, a.target); reap(s); }
      else {
        let slot = a.slot;
        if (P.field.length >= tune.field_max) { const old = P.field.find(u => u.uid === a.replace); slot = P.field.indexOf(old); s.hold = p; destroy(s, old); reap(s); delete s.hold; if (s.winner !== null) return s; }
        const e = summon(s, p, x.c, Math.min(slot ?? P.field.length, P.field.length), a.target === a.replace ? null : a.target);
        const T = amb && (isGem(a.attack) ? true : E.find(s, a.attack) && !E.find(s, a.attack).dead);
        if (T && !e.dead && s.winner === null && !s.choices.length) { declare(s, p, [{ a: e.uid, t: a.attack }], true); return s; }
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
  summon: (s, p, id) => { if (s.P[p].field.length < tune.field_max) { summon(s, p, inst(s, id)); run(s); } }, win: (s, p) => win(s, p, 'dev'),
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
