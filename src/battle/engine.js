// Card battle rules as pure state changes: no drawing, no timers, a seeded random source.
// The battle scene calls these and animates what they record in `battle.events`.
//
// Flow:  createBattle → (player plays cards: playCard / playUltimate) → endTurn
//        → stepEnemy … until phase leaves 'enemy' (endRound + startTurn run inside)
// Phases: 'player' | 'enemy' | 'won' | 'lost'
// Numbers come from BATTLE_RULES (src/data/statuses.js) and the card data.
import { BATTLE_RULES, STATUSES } from '../data/statuses.js';

/** Statuses that lose one stack at the end of every round. */
const DECAYING = new Set(['bleed', 'burn', 'weak', 'vulnerable', 'fear', 'regen']);

/**
 * Small seeded random generator (mulberry32). Same seed, same battle.
 * @param {number} seed
 * @returns {() => number} returns [0, 1)
 */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rnd) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Creates a battle and deals the opening hand.
 * @param {{
 *   hero: {id:string, name:string, hp:number, atk?:number, def?:number, ultimate?:object, soulHitMult?:number, sanityRes?:number, soulMult?:number},
 *     sanityRes: % less sanity lost from blockable losses; soulMult: multiplies every 혼향 gain
 *     passives: equipment synergies, see firePassive / passiveDamage
 *   skillDeck: object[], scrollDeck: object[],
 *   enemies: {id:string, name:string, hp:number, pattern:object[]}[],
 *   seed?: number, noDeath?: boolean, shuffle?: boolean, rules?: object
 * }} opt  shuffle:false keeps deck order (tests); noDeath keeps the hero at 1 HP (tutorial)
 */
export function createBattle(opt) {
  const rules = { ...BATTLE_RULES, ...(opt.rules || {}) };
  const rnd = seededRandom(opt.seed ?? 1);
  let uid = 0;
  const pile = (cards, kind) => ({
    draw: (opt.shuffle === false ? cards.slice() : shuffle(cards, rnd)).map((card) => ({ uid: ++uid, kind, card })),
    hand: [],
    discard: [],
  });
  const h = opt.hero;
  const b = {
    rules, rnd, turn: 0, phase: 'player', noDeath: !!opt.noDeath,
    hero: {
      id: h.id, name: h.name, maxHp: h.hp, hp: h.hp, atk: h.atk || 0, def: h.def || 0,
      sanity: rules.sanityMax, will: 0, willCap: 0, willNext: 0, soul: 0, statuses: {},
      panic: false, panicTurn: false, ultimate: h.ultimate || null, ultReady: false, soulHitMult: h.soulHitMult || 1,
      sanityRes: h.sanityRes || 0, soulMult: h.soulMult || 1, passives: h.passives || [],
    },
    piles: { skill: pile(opt.skillDeck, 'skill'), scroll: pile(opt.scrollDeck, 'scroll') },
    enemies: opt.enemies.map((e, key) => ({
      ...e, key, maxHp: e.hp, hp: e.hp, statuses: {}, step: 0, intent: null, dead: false,
    })),
    allies: [],
    scrollsThisTurn: 0, scrollsTotal: 0, cardsPlayed: 0, kills: 0, enemyCursor: 0,
    events: [],
  };
  for (let i = 0; i < rules.startHandSkill; i++) drawCard(b, 'skill');
  for (let i = 0; i < rules.startHandScroll; i++) drawCard(b, 'scroll');
  b.enemies.forEach((e) => pickIntent(b, e));
  firePassive(b, 'battleStart');
  startTurn(b, true);
  return b;
}

function emit(b, ev) { b.events.push(ev); }

/**
 * Runs the hero's equipment synergies for a moment:
 * {t:'on', when:'battleStart'|'turnStart'|'scroll'|'cost0'|'debuff'|'kill', effects:[...]}.
 * Synergies never trigger each other (a debuff from a synergy does not fire 'debuff').
 */
function firePassive(b, when) {
  const h = b.hero;
  if (!h.passives || !h.passives.length || b.inPassive) return;
  const list = h.passives.filter((p) => p.t === 'on' && p.when === when);
  if (!list.length) return;
  b.inPassive = true;
  for (const p of list) {
    emit(b, { type: 'passive', text: p.label || '' });
    for (const e of p.effects) applyEffect(b, e, undefined, { cardName: p.label || '' });
  }
  b.inPassive = false;
}

/** Flat damage the hero's synergies add to a hit: {t:'dmgBonus', v, if?}. */
function passiveDamage(b, target) {
  let v = 0;
  for (const p of b.hero.passives || []) if (p.t === 'dmgBonus' && (!p.if || condition(b, p.if, target))) v += p.v;
  return v;
}

/** Living enemies, left to right. */
export function aliveEnemies(b) { return b.enemies.filter((e) => !e.dead); }

/** True while the hero's sanity is below the shaken line. */
export function isShaken(b) { return b.hero.sanity < b.rules.sanityShaken; }

function stacks(unit, s) { return unit.statuses[s] || 0; }

function addStatus(b, unit, s, v, who) {
  unit.statuses[s] = (unit.statuses[s] || 0) + v;
  if (unit.statuses[s] <= 0) delete unit.statuses[s];
  emit(b, { type: 'status', target: who, s, v });
}

function useStack(unit, s) {
  if (!unit.statuses[s]) return false;
  unit.statuses[s] -= 1;
  if (unit.statuses[s] <= 0) delete unit.statuses[s];
  return true;
}

function debuffKinds(unit) {
  return Object.keys(unit.statuses).filter((s) => STATUSES[s] && STATUSES[s].kind === 'debuff' && unit.statuses[s] > 0).length;
}

/**
 * Draws one card of a kind into the hand. An empty pile costs sanity; a full hand burns the card.
 * @returns {'drawn'|'burned'|'empty'}
 */
export function drawCard(b, kind) {
  const p = b.piles[kind];
  if (!p.draw.length) {
    loseSanity(b, b.rules.emptyDeckSanityLoss, false);
    emit(b, { type: 'emptyDeck', kind });
    return 'empty';
  }
  const c = p.draw.shift();
  if (p.hand.length >= b.rules.handLimitPerKind) {
    p.discard.push(c);
    emit(b, { type: 'burn', kind, name: c.card.name });
    return 'burned';
  }
  p.hand.push(c);
  emit(b, { type: 'draw', kind });
  return 'drawn';
}

/** Reduces sanity. `blockable` losses are cancelled one per 평정 stack. Hitting 0 starts panic. */
export function loseSanity(b, v, blockable = true) {
  const h = b.hero;
  if (v <= 0) return;
  if (blockable && useStack(h, 'calm')) { emit(b, { type: 'calm' }); return; }
  if (blockable && h.sanityRes) v = Math.max(1, Math.round(v * (1 - h.sanityRes / 100)));
  h.sanity = Math.max(0, h.sanity - v);
  emit(b, { type: 'sanity', v: -v });
  if (h.sanity === 0 && !h.panic) { h.panic = true; emit(b, { type: 'panic' }); }
}

function gainSanity(b, v) {
  const h = b.hero;
  const before = h.sanity;
  h.sanity = Math.min(b.rules.sanityMax, h.sanity + v);
  if (h.sanity > before) emit(b, { type: 'sanity', v: h.sanity - before });
}

function healHero(b, v) {
  const h = b.hero;
  const before = h.hp;
  h.hp = Math.min(h.maxHp, h.hp + v);
  if (h.hp > before) emit(b, { type: 'heal', target: 'hero', v: h.hp - before });
}

function addSoul(b, v) {
  const h = b.hero;
  if (!h.ultimate || h.ultReady) return;
  h.soul = Math.min(b.rules.soulMax, h.soul + v * (h.soulMult || 1));
  if (h.soul >= b.rules.soulMax) { h.ultReady = true; emit(b, { type: 'ultReady' }); }
}

/** Damage to the hero. Guard absorbs first (unless pierce); 방어 reduces each hit. */
function hurtHero(b, amount, { pierce = false, direct = false } = {}) {
  const h = b.hero;
  let v = Math.max(0, Math.floor(amount) - (direct ? 0 : h.def));
  let blocked = 0;
  if (!pierce && !direct && h.statuses.guard) {
    blocked = Math.min(h.statuses.guard, v);
    h.statuses.guard -= blocked;
    if (h.statuses.guard <= 0) delete h.statuses.guard;
    v -= blocked;
  }
  h.hp -= v;
  if (b.noDeath && h.hp < 1) h.hp = 1;
  emit(b, { type: 'dmg', target: 'hero', v, blocked });
  if (!direct) addSoul(b, b.rules.soulPerHit * h.soulHitMult);
  if (h.hp <= 0) { h.hp = 0; b.phase = 'lost'; emit(b, { type: 'lost' }); }
  return v;
}

/** Damage to an enemy, with guard and death. */
function hurtEnemy(b, e, amount, { pierce = false, direct = false } = {}) {
  if (e.dead) return 0;
  let v = Math.max(0, Math.floor(amount));
  let blocked = 0;
  if (!pierce && !direct && e.statuses.guard) {
    blocked = Math.min(e.statuses.guard, v);
    e.statuses.guard -= blocked;
    if (e.statuses.guard <= 0) delete e.statuses.guard;
    v -= blocked;
  }
  e.hp -= v;
  emit(b, { type: 'dmg', target: e.key, v, blocked });
  if (e.hp <= 0) killEnemy(b, e);
  return v;
}

/**
 * A boss with `phase2` does not die at 0 HP the first time: it rises with phase two's HP,
 * pattern and look, and calls in its summons. phase2: {hp, pattern, name?, silhouette?, color?, summon?: enemy defs}.
 */
function enterPhase(b, e) {
  const p = e.phase2;
  e.phased = true;
  e.maxHp = p.hp; e.hp = p.hp;
  e.pattern = p.pattern; e.step = 0;
  e.statuses = {};
  if (p.name) e.name = p.name;
  if (p.silhouette) e.silhouette = p.silhouette;
  if (p.color) e.color = p.color;
  emit(b, { type: 'phase', target: e.key, name: e.name });
  pickIntent(b, e);
  for (const def of p.summon || []) addEnemy(b, def);
}

function killEnemy(b, e) {
  if (e.phase2 && !e.phased) { enterPhase(b, e); return; }
  e.hp = 0;
  e.dead = true;
  b.kills += 1;
  emit(b, { type: 'kill', target: e.key, name: e.name });
  gainSanity(b, b.rules.killSanity);
  if (aliveEnemies(b).length) firePassive(b, 'kill');
  if (!aliveEnemies(b).length && b.phase !== 'lost') { b.phase = 'won'; emit(b, { type: 'won' }); }
}

function condition(b, cond, target) {
  const h = b.hero;
  switch (cond) {
    case 'sanityBelow50': return h.sanity < 50;
    case 'scrollThisTurn': return b.scrollsThisTurn > 0;
    case 'targetBleeding': return !!target && stacks(target, 'bleed') > 0;
    case 'targetDebuffed': return !!target && debuffKinds(target) > 0;
    case 'hpBelow50': return h.hp <= h.maxHp / 2;
    case 'guardUp': return stacks(h, 'guard') > 0;
    default: return false;
  }
}

/**
 * The damage one hit of a hero card does to a target, after every modifier.
 * Exposed so the card text can show the real number.
 * @param {object} b battle
 * @param {object} e dmg effect
 * @param {object|null} target enemy
 * @param {{focus?:boolean, ally?:boolean}} [ctx]
 */
export function heroHitDamage(b, e, target, ctx = {}) {
  const h = b.hero;
  let v = e.v || 0;
  const sc = e.scale;
  if (sc && sc.status) v += stacks(sc.on === 'target' ? (target || { statuses: {} }) : h, sc.status) * sc.per;
  else if (sc && sc.debuffKinds) v += (target ? debuffKinds(target) : 0) * sc.per;
  else if (sc && sc.lostHpPct) v += Math.floor((h.maxHp - h.hp) * sc.lostHpPct);
  else if (sc && sc.scrollsUsed) v += b.scrollsTotal * sc.per;
  if (e.if && e.bonus && condition(b, e.if, target)) v += e.bonus;
  if (!ctx.ally) {
    v += stacks(h, 'strength') + h.atk + passiveDamage(b, target);
    if (isShaken(b)) v -= b.rules.shakenPowerPenalty;
    if (stacks(h, 'weak')) v *= b.rules.weakMult;
    if (ctx.focus) v *= 2;
  }
  if (target && stacks(target, 'vulnerable')) v *= b.rules.vulnerableMult;
  return Math.max(0, Math.floor(v));
}

function pickTarget(b, key) {
  const alive = aliveEnemies(b);
  return alive.find((e) => e.key === key) || alive[0] || null;
}

/** Applies one effect of a hero card (or of an ally, with ctx.ally). */
function applyEffect(b, e, targetKey, ctx) {
  if (b.phase === 'won' || b.phase === 'lost') return;
  const h = b.hero;
  switch (e.t) {
    case 'dmg': {
      const hits = e.hits || 1;
      for (let i = 0; i < hits; i++) {
        let targets;
        if (e.target === 'all') targets = aliveEnemies(b);
        else if (e.target === 'random') {
          const alive = aliveEnemies(b);
          targets = alive.length ? [alive[Math.floor(b.rnd() * alive.length)]] : [];
        } else targets = [pickTarget(b, targetKey)].filter(Boolean);
        for (const t of targets) hurtEnemy(b, t, heroHitDamage(b, e, t, ctx), { pierce: e.pierce });
      }
      break;
    }
    case 'status':
      if (e.target === 'self') addStatus(b, h, e.s, e.v, 'hero');
      else if (e.target === 'all') aliveEnemies(b).forEach((t) => addStatus(b, t, e.s, e.v, t.key));
      else if (e.target === 'random') {
        const alive = aliveEnemies(b);
        const t = alive.length ? alive[Math.floor(b.rnd() * alive.length)] : null;
        if (t) addStatus(b, t, e.s, e.v, t.key);
      } else { const t = pickTarget(b, targetKey); if (t) addStatus(b, t, e.s, e.v, t.key); }
      if (e.target !== 'self' && STATUSES[e.s] && STATUSES[e.s].kind === 'debuff') firePassive(b, 'debuff');
      break;
    case 'heal': healHero(b, e.v); break;
    case 'healFull': healHero(b, h.maxHp); break;
    case 'sanity': if (e.v >= 0) gainSanity(b, e.v); else loseSanity(b, -e.v, false); break;
    case 'cleanse':
      for (const s of Object.keys(h.statuses)) {
        if ((e.s && s === e.s) || (!e.s && STATUSES[s] && STATUSES[s].kind === 'debuff')) delete h.statuses[s];
      }
      emit(b, { type: 'cleanse' });
      break;
    case 'selfDmg': hurtHero(b, e.v, { direct: true }); break;
    case 'draw': for (let i = 0; i < e.v; i++) drawCard(b, e.kind); break;
    case 'will': h.will += e.v; emit(b, { type: 'will', v: e.v }); break;
    case 'willNext': h.willNext += e.v; break;
    case 'soul': addSoul(b, e.v); break;
    case 'companion':
    case 'turret':
      {
        // a turret synergy {t:'turret', turns, v} keeps turrets up longer and hitting harder
        const boost = e.t === 'turret' ? (h.passives || []).find((p) => p.t === 'turret') : null;
        const each = boost ? e.each.map((x) => (x.t === 'dmg' ? { ...x, v: x.v + boost.v } : x)) : e.each;
        b.allies.push({ name: ctx.cardName || '', kind: e.t, turns: e.turns + (boost ? boost.turns : 0), each });
      }
      emit(b, { type: 'ally', name: ctx.cardName || '' });
      break;
    default: break;
  }
}

/** The will a card costs right now (가속 lowers it by 1). */
export function cardCost(b, card) {
  return Math.max(0, card.cost - (stacks(b.hero, 'haste') ? 1 : 0));
}

/** True when the hero may play this hand card now. */
export function canPlay(b, kind, index) {
  if (b.phase !== 'player' || b.hero.panicTurn) return false;
  const c = b.piles[kind].hand[index];
  return !!c && cardCost(b, c.card) <= b.hero.will;
}

/** True when a card needs one enemy picked (a single-target hit or debuff). */
export function needsTarget(card) {
  return card.effects.some((e) => (e.t === 'dmg' && (!e.target || e.target === 'enemy')) || (e.t === 'status' && (!e.target || e.target === 'enemy')));
}

function resolveCard(b, card, targetKey, kind) {
  const h = b.hero;
  if (stacks(h, 'bleed')) hurtHero(b, stacks(h, 'bleed'), { direct: true });
  if (b.phase === 'lost') return;
  const focus = card.effects.some((e) => e.t === 'dmg') && useStack(h, 'focus');
  emit(b, { type: 'play', kind, name: card.name, target: targetKey });
  for (const e of card.effects) applyEffect(b, e, targetKey, { focus, cardName: card.name });
}

/**
 * Plays a card from the hand.
 * @param {'skill'|'scroll'} kind
 * @param {number} index position in that hand
 * @param {number} [targetKey] enemy key for single-target cards (defaults to the first alive)
 * @returns {boolean} false when it could not be played
 */
export function playCard(b, kind, index, targetKey) {
  if (!canPlay(b, kind, index)) return false;
  const h = b.hero;
  const p = b.piles[kind];
  const [c] = p.hand.splice(index, 1);
  const cost = cardCost(b, c.card);
  if (c.card.cost > cost) useStack(h, 'haste');
  h.will -= cost;
  p.discard.push(c);
  b.cardsPlayed += 1;
  resolveCard(b, c.card, targetKey, kind);
  if (kind === 'scroll') { b.scrollsThisTurn += 1; b.scrollsTotal += 1; }
  addSoul(b, b.rules.soulPerCard);
  if (kind === 'scroll') firePassive(b, 'scroll');
  if (c.card.cost === 0) firePassive(b, 'cost0');
  return true;
}

/** Plays the 혼향 ultimate once the gauge is full. Costs no will. */
export function playUltimate(b, targetKey) {
  const h = b.hero;
  if (b.phase !== 'player' || h.panicTurn || !h.ultReady || !h.ultimate) return false;
  h.ultReady = false;
  h.soul = 0;
  b.cardsPlayed += 1;
  resolveCard(b, h.ultimate, targetKey, 'ult');
  return true;
}

/**
 * Starts the hero's turn: guard drops, will grows and refills, turn-start statuses, draws.
 * @param {boolean} [first] the opening turn (the opening hand replaces the draw)
 */
export function startTurn(b, first = false) {
  const h = b.hero;
  const r = b.rules;
  b.turn += 1;
  b.phase = 'player';
  b.scrollsThisTurn = 0;
  delete h.statuses.guard;
  h.willCap = Math.min(r.willMax, r.willStart + (b.turn - 1) * r.willGrowth);
  h.will = h.willCap + h.willNext;
  h.willNext = 0;
  emit(b, { type: 'turn', turn: b.turn });
  if (stacks(h, 'burn')) hurtHero(b, stacks(h, 'burn'), { direct: true });
  if (stacks(h, 'regen')) healHero(b, stacks(h, 'regen'));
  if (stacks(h, 'erosion')) {
    h.maxHp = Math.max(1, h.maxHp - stacks(h, 'erosion'));
    h.hp = Math.min(h.hp, h.maxHp);
    loseSanity(b, stacks(h, 'erosion') * 2);
  }
  if (b.phase === 'lost') return;
  firePassive(b, 'turnStart');
  if (b.phase === 'lost') return;
  if (!first) {
    for (let i = 0; i < r.drawPerTurnSkill; i++) drawCard(b, 'skill');
    for (let i = 0; i < r.drawPerTurnScroll; i++) drawCard(b, 'scroll');
  }
  h.panicTurn = h.panic;
}

/** Ends the hero's turn: companions and turrets act, panic ends, then the enemies' phase begins. */
export function endTurn(b) {
  if (b.phase !== 'player') return false;
  const h = b.hero;
  for (const a of b.allies) {
    emit(b, { type: 'allyAct', name: a.name });
    for (const e of a.each) applyEffect(b, e, undefined, { ally: true, cardName: a.name });
    a.turns -= 1;
  }
  b.allies = b.allies.filter((a) => a.turns > 0);
  if (b.phase !== 'player') return true;
  if (h.panicTurn) {
    h.panic = false;
    h.panicTurn = false;
    gainSanity(b, Math.max(0, b.rules.panicRecoverTo - h.sanity));
    emit(b, { type: 'panicEnd' });
  }
  b.phase = 'enemy';
  b.enemyCursor = 0;
  return true;
}

function pickIntent(b, e) {
  e.intent = e.pattern[e.step % e.pattern.length];
}

/** The damage an enemy action would deal to the hero per hit, for the intent display. */
export function enemyHitDamage(b, e, action) {
  let v = (action.dmg || 0) + stacks(e, 'strength');
  if (stacks(e, 'weak')) v *= b.rules.weakMult;
  if (stacks(b.hero, 'vulnerable')) v *= b.rules.vulnerableMult;
  return Math.max(0, Math.floor(v));
}

function enemyAct(b, e) {
  const a = e.intent;
  e.step += 1;
  if (useStack(e, 'stun')) { emit(b, { type: 'miss', target: e.key, reason: 'stun' }); return; }
  if (stacks(e, 'fear') && b.rnd() < stacks(e, 'fear') * b.rules.fearFailPerStack) {
    emit(b, { type: 'miss', target: e.key, reason: 'fear' });
    return;
  }
  emit(b, { type: 'act', target: e.key, name: a.name });
  if (stacks(e, 'bleed')) hurtEnemy(b, e, stacks(e, 'bleed'), { direct: true });
  if (e.dead) return;
  if (a.dmg) for (let i = 0; i < (a.hits || 1) && b.phase === 'enemy'; i++) hurtHero(b, enemyHitDamage(b, e, a));
  if (b.phase !== 'enemy') return;
  if (a.san) loseSanity(b, a.san);
  if (a.guard) addStatus(b, e, 'guard', a.guard, e.key);
  if (a.heal) { e.hp = Math.min(e.maxHp, e.hp + a.heal); emit(b, { type: 'heal', target: e.key, v: a.heal }); }
  if (a.status) {
    const s = a.status;
    if (s.target === 'self') addStatus(b, e, s.s, s.v, e.key);
    else addStatus(b, b.hero, s.s, s.v, 'hero');
  }
}

/**
 * Runs the next living enemy's turn. After the last one, ends the round and starts the hero's turn.
 * @returns {boolean} true while more enemy steps remain
 */
export function stepEnemy(b) {
  if (b.phase !== 'enemy') return false;
  while (b.enemyCursor < b.enemies.length && b.enemies[b.enemyCursor].dead) b.enemyCursor++;
  if (b.enemyCursor >= b.enemies.length) { endRound(b); return false; }
  const e = b.enemies[b.enemyCursor++];
  if (stacks(e, 'burn')) hurtEnemy(b, e, stacks(e, 'burn'), { direct: true });
  if (!e.dead && stacks(e, 'erosion')) {
    e.maxHp = Math.max(1, e.maxHp - stacks(e, 'erosion'));
    if (e.hp > e.maxHp) e.hp = e.maxHp;
  }
  if (!e.dead && b.phase === 'enemy') enemyAct(b, e);
  if (b.phase !== 'enemy') return false;
  const more = b.enemies.slice(b.enemyCursor).some((x) => !x.dead);
  if (!more) { endRound(b); return false; }
  return true;
}

/** Runs the whole enemy phase at once (tests, skipping). */
export function runEnemyPhase(b) {
  while (stepEnemy(b)) { /* next enemy */ }
}

/** End of the round: decaying statuses lose a stack, enemies pick their next intent, the hero's turn starts. */
export function endRound(b) {
  for (const u of [b.hero, ...aliveEnemies(b)]) {
    for (const s of Object.keys(u.statuses)) if (DECAYING.has(s)) useStack(u, s);
  }
  aliveEnemies(b).forEach((e) => pickIntent(b, e));
  startTurn(b);
}

/**
 * Brings a new enemy into the battle (reinforcements). It acts from the next enemy phase.
 * @param {{id:string, name:string, hp:number, pattern:object[]}} def
 */
export function addEnemy(b, def) {
  const e = { ...def, key: b.enemies.length, maxHp: def.hp, hp: def.hp, statuses: {}, step: 0, intent: null, dead: false };
  b.enemies.push(e);
  pickIntent(b, e);
  if (b.phase === 'won') b.phase = 'player';
  emit(b, { type: 'join', target: e.key, name: e.name });
  return e;
}
