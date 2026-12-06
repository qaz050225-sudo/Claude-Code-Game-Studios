// Card battle rules as pure state changes: no drawing, no timers, a seeded random source.
// The battle scene calls these and animates what they record in `battle.events`.
//
// Flow:  createBattle → (player plays cards: playCard / playUltimate) → endTurn
//        → stepAlly … (companions on the field, one at a time) → stepEnemy … until phase
//        leaves 'enemy' (endRound + startTurn run inside)
// Phases: 'player' | 'ally' | 'enemy' | 'won' | 'lost'
// Numbers come from BATTLE_RULES (src/data/statuses.js) and the card data.
import { BATTLE_RULES, STATUSES } from '../data/statuses.js';
import {
  initUnit, applyDebuff, applyBuff, clearDebuffs, tickUnit, unitMods, hitChance, recalcMax,
  afflictionStacks, debuffCount, startManifest, healUnit, RANDOM_MANIFESTS,
} from './afflictions.js';
import { allySkillIndex, enhancedEffects } from '../data/allies.js';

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
      panic: false, dazed: false, panicTurn: false, ultimate: h.ultimate || null, ultReady: false, soulHitMult: h.soulHitMult || 1,
      sanityRes: h.sanityRes || 0, soulMult: h.soulMult || 1, passives: h.passives || [],
    },
    piles: { skill: pile(opt.skillDeck, 'skill'), scroll: pile(opt.scrollDeck, 'scroll') },
    enemies: opt.enemies.map((e, key) => newEnemy(rules, e, key)),
    allies: [], turrets: [], allyUid: 0, allyCursor: 0,
    scrollsThisTurn: 0, scrollsTotal: 0, cardsPlayed: 0, kills: 0, enemyCursor: 0,
    events: [],
  };
  initUnit(b.hero, 'hero');
  b.actor = b.hero;
  for (let i = 0; i < rules.startHandSkill; i++) drawCard(b, 'skill');
  for (let i = 0; i < rules.startHandScroll; i++) drawCard(b, 'scroll');
  b.enemies.forEach((e) => { pickIntent(b, e); openEnemy(b, e); });
  firePassive(b, 'battleStart');
  startTurn(b, true);
  return b;
}

function emit(b, ev) { b.events.push(ev); }

/** A fresh enemy unit. Human enemies (def.human) have sanity; Fomor do not. */
function newEnemy(rules, def, key) {
  const e = { ...def, key, maxHp: def.hp, hp: def.hp, statuses: {}, step: 0, intent: null, dead: false, broken: 0 };
  initUnit(e, key);
  if (def.human) { e.sanity = rules.enemySanityMax; e.sanityMax = rules.enemySanityMax; }
  return e;
}

/** Buffs an enemy starts with (def.opening: [{s, v}], from the act's difficulty). */
function openEnemy(b, e, list = e.opening) {
  const prev = b.actor;
  b.actor = null;
  for (const o of list || []) addStatus(b, e, o.s, o.v, e.key);
  b.actor = prev;
}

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

function stacks(unit, s) { return unit.statuses[s] || afflictionStacks(unit, s); }

/** Adds a status: buffs and debuffs follow their stacking rules, plain ones just count. */
function addStatus(b, unit, s, v, who) {
  const kind = STATUSES[s] && STATUSES[s].kind;
  if (kind === 'debuff') return applyDebuff(b, unit, s, v);
  if (kind === 'buff') return applyBuff(b, unit, s, v);
  unit.statuses[s] = (unit.statuses[s] || 0) + v;
  if (unit.statuses[s] <= 0) delete unit.statuses[s];
  emit(b, { type: 'status', target: who, s, v });
  return true;
}

function useStack(unit, s) {
  if (!unit.statuses[s]) return false;
  unit.statuses[s] -= 1;
  if (unit.statuses[s] <= 0) delete unit.statuses[s];
  return true;
}

function debuffKinds(unit) { return debuffCount(unit); }

/** Damage dealt multiplier from buffs, debuffs and (hero) the dazed state. */
export function atkMult(b, unit) {
  let m = 1 + unitMods(unit).atk;
  if (unit === b.hero && unit.dazed) m += b.rules.dazedAtk;
  return Math.max(0, m);
}

/** Damage taken multiplier from buffs, debuffs and a broken mind. */
export function takenMult(b, unit) {
  let m = 1 + unitMods(unit).taken;
  if (unit.broken) m += b.rules.enemyBrokenTaken;
  return Math.max(0, m);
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

/** Reduces sanity. `blockable` losses shrink with 정신력 저항. Hitting 0 starts panic. */
export function loseSanity(b, v, blockable = true) {
  const h = b.hero;
  if (v <= 0) return;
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

function healHero(b, v) { healUnit(b, b.hero, v); }

/**
 * Sanity damage to a human enemy. At or below enemyBreakAt of its max it breaks: it loses
 * its next action and takes more damage, then refills at the action after.
 */
function loseEnemySanity(b, e, v) {
  if (e.dead || e.sanity == null || v <= 0) return;
  e.sanity = Math.max(0, e.sanity - v);
  emit(b, { type: 'mind', target: e.key, v: -v });
  if (!e.broken && e.sanity <= e.sanityMax * b.rules.enemyBreakAt) {
    e.broken = 1;
    emit(b, { type: 'mindBreak', target: e.key });
  }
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
  initUnit(e, e.key);
  e.broken = 0;
  if (p.name) e.name = p.name;
  if (p.silhouette) e.silhouette = p.silhouette;
  if (p.color) e.color = p.color;
  emit(b, { type: 'phase', target: e.key, name: e.name });
  pickIntent(b, e);
  openEnemy(b, e, p.opening);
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
    case 'targetManifest': return !!target && !!target.manifest;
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
 * @param {{ally?:boolean}} [ctx]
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
    v += h.atk + passiveDamage(b, target);
    if (isShaken(b)) v -= b.rules.shakenPowerPenalty;
    v *= atkMult(b, h);
  }
  if (target) v *= takenMult(b, target);
  return Math.max(0, Math.floor(v + 1e-6)); // 1e-6: 100 × 1.15 must stay 115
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
        for (const t of targets) {
          // the hero's despair and fear can make a hit miss; companions and turrets never do
          const p = ctx.ally ? 1 : hitChance(b, h);
          if (p < 1 && b.rnd() >= p) { emit(b, { type: 'miss', target: t.key, reason: 'miss' }); continue; }
          hurtEnemy(b, t, heroHitDamage(b, e, t, ctx), { pierce: e.pierce });
        }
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
    case 'mind':
      if (e.target === 'all') aliveEnemies(b).forEach((t) => loseEnemySanity(b, t, e.v));
      else { const t = pickTarget(b, targetKey); if (t) loseEnemySanity(b, t, e.v); }
      break;
    case 'heal': healHero(b, e.v); break;
    case 'healFull': healHero(b, h.maxHp); break;
    case 'sanity': if (e.v >= 0) gainSanity(b, e.v); else loseSanity(b, -e.v, false); break;
    case 'cleanse':
      if (!e.s) { clearDebuffs(b, h); delete h.statuses.stun; delete h.statuses.erosion; }
      else if (h.statuses[e.s]) delete h.statuses[e.s];
      else {
        h.debuffs = h.debuffs.filter((d) => d.s !== e.s);
        if (h.manifest && (h.manifest.s === e.s || (e.s === 'fear' && h.manifest.s === 'fear5'))) clearDebuffs(b, h);
        recalcMax(h);
      }
      emit(b, { type: 'cleanse' });
      break;
    case 'selfDmg': hurtHero(b, e.v, { direct: true }); break;
    case 'draw': for (let i = 0; i < e.v; i++) drawCard(b, e.kind); break;
    case 'will': h.will += e.v; emit(b, { type: 'will', v: e.v }); break;
    case 'willNext': h.willNext += e.v; break;
    case 'soul': addSoul(b, e.v); break;
    case 'turret':
      {
        // a turret synergy {t:'turret', turns, v} keeps turrets up longer and hitting harder
        const boost = (h.passives || []).find((p) => p.t === 'turret');
        const each = boost ? e.each.map((x) => (x.t === 'dmg' ? { ...x, v: x.v + boost.v } : x)) : e.each;
        b.turrets.push({ name: ctx.cardName || '', turns: e.turns + (boost ? boost.turns : 0), each });
      }
      emit(b, { type: 'turret', name: ctx.cardName || '' });
      break;
    case 'summon': summonAlly(b, e.ally); break;
    case 'mend':
      for (const a of b.allies) {
        const v = Math.min(e.v, a.maxHp - a.hp);
        a.hp += v;
        emit(b, { type: 'heal', target: allyKey(a), v });
      }
      break;
    case 'taunt':
      if (ctx.allyUnit) { ctx.allyUnit.taunt = true; emit(b, { type: 'taunt', target: allyKey(ctx.allyUnit) }); }
      break;
    default: break;
  }
}

/** The key a companion goes by in events: 'a' and its uid. */
export function allyKey(a) { return `a${a.uid}`; }

/** The field slot a new companion takes: right of the hero (0) first, then left (1), then any free one. */
export function freeSlot(b) {
  for (let s = 0; s < b.rules.allyMax; s++) if (!b.allies.some((a) => a.slot === s)) return s;
  return -1;
}

/** True when the field has no room for another companion. */
export function fieldFull(b) { return freeSlot(b) < 0; }

/** True when a card brings a companion onto the field. */
export function summons(card) { return card.effects.some((e) => e.t === 'summon'); }

function summonAlly(b, def) {
  const slot = freeSlot(b);
  if (slot < 0 || !def) return;
  const a = {
    uid: ++b.allyUid, id: def.id, name: def.name, title: def.title, color: def.color, silhouette: def.silhouette,
    skills: def.skills, slot, hp: def.hp, maxHp: def.hp, acts: 0, turns: b.rules.allyTurns, taunt: false,
  };
  b.allies.push(a);
  b.allies.sort((x, y) => x.slot - y.slot);
  emit(b, { type: 'ally', target: allyKey(a), name: a.name, slot });
}

/** The skill a companion uses on its next action, and whether it is the enhanced last one. */
export function nextAllySkill(b, a) {
  const skill = a.skills[allySkillIndex(a.acts)];
  const final = a.acts === a.turns - 1;
  return { skill, final, effects: final ? enhancedEffects(skill, b.rules) : skill.fx };
}

function removeAlly(b, a, type) {
  b.allies = b.allies.filter((x) => x !== a);
  emit(b, { type, target: allyKey(a), name: a.name, slot: a.slot });
}

/** Damage to a companion. At 0 HP it leaves the field. */
function hurtAlly(b, a, amount) {
  const v = Math.max(0, Math.floor(amount));
  a.hp -= v;
  emit(b, { type: 'dmg', target: allyKey(a), v, blocked: 0 });
  if (a.hp <= 0) { a.hp = 0; removeAlly(b, a, 'allyDown'); }
  return v;
}

/** The will a card costs right now. */
export function cardCost(b, card) {
  return Math.max(0, card.cost);
}

/** True when the hero may play this hand card now. */
export function canPlay(b, kind, index) {
  if (b.phase !== 'player' || b.hero.panicTurn) return false;
  const c = b.piles[kind].hand[index];
  return !!c && cardCost(b, c.card) <= b.hero.will && !(summons(c.card) && fieldFull(b));
}

/** True when a card needs one enemy picked (a single-target hit or debuff). */
export function needsTarget(card) {
  return card.effects.some((e) => ((e.t === 'dmg' || e.t === 'status' || e.t === 'mind') && (!e.target || e.target === 'enemy')));
}

function resolveCard(b, card, targetKey, kind) {
  emit(b, { type: 'play', kind, name: card.name, target: targetKey });
  // a stunned hero's next card is spent for nothing
  if (useStack(b.hero, 'stun')) { emit(b, { type: 'miss', target: 'hero', reason: 'stun' }); return; }
  for (const e of card.effects) applyEffect(b, e, targetKey, { cardName: card.name });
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
  b.actor = h;
  b.scrollsThisTurn = 0;
  delete h.statuses.guard;
  h.willCap = Math.min(r.willMax, r.willStart + (b.turn - 1) * r.willGrowth);
  h.will = h.willCap + h.willNext;
  h.willNext = 0;
  emit(b, { type: 'turn', turn: b.turn });
  if (stacks(h, 'erosion')) {
    h.baseMax = Math.max(1, h.baseMax - stacks(h, 'erosion') * r.erosionHp);
    recalcMax(h);
    loseSanity(b, stacks(h, 'erosion') * 2);
  }
  // sanity at the start of the turn: ≤70 dazes this turn, ≤30 brings a random manifestation
  h.dazed = h.sanity <= r.sanityDazed;
  if (h.dazed) emit(b, { type: 'dazed' });
  if (h.sanity <= r.sanityBreak && !h.manifest) {
    startManifest(b, h, RANDOM_MANIFESTS[Math.floor(b.rnd() * RANDOM_MANIFESTS.length)]);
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

/**
 * Ends the hero's turn: turrets fire, then the companions on the field act one at a time
 * (stepAlly), then the enemies (stepEnemy). With nobody on the field it goes straight to the enemies.
 */
export function endTurn(b) {
  if (b.phase !== 'player') return false;
  for (const a of b.turrets) {
    emit(b, { type: 'turretAct', name: a.name });
    for (const e of a.each) applyEffect(b, e, undefined, { ally: true, cardName: a.name });
    a.turns -= 1;
  }
  b.turrets = b.turrets.filter((a) => a.turns > 0);
  if (b.phase !== 'player') return true;
  if (b.allies.length) {
    b.phase = 'ally';
    b.allyCursor = 0;
    return true;
  }
  finishHeroTurn(b);
  return true;
}

/**
 * Runs the next companion's action: its skill in turn (1, 2, 3, 1, 2), enhanced on its last
 * turn, after which it leaves. After the last companion the enemies' phase begins.
 * @returns {boolean} true while more companion steps remain
 */
export function stepAlly(b) {
  if (b.phase !== 'ally') return false;
  const order = b.allies.slice().sort((x, y) => x.slot - y.slot);
  const a = order[b.allyCursor++];
  if (a) {
    const { skill, final, effects } = nextAllySkill(b, a);
    emit(b, { type: 'allyAct', target: allyKey(a), name: a.name, skill: skill.name, final });
    for (const e of effects) applyEffect(b, e, undefined, { ally: true, allyUnit: a, cardName: a.name });
    if (b.phase !== 'ally') return false;
    a.acts += 1;
    if (a.acts >= a.turns) { removeAlly(b, a, 'allyLeave'); b.allyCursor -= 1; }
  }
  if (b.allyCursor < b.allies.length) return true;
  finishHeroTurn(b);
  return false;
}

/** The hero's end-of-turn bits once everyone on their side has acted. */
function finishHeroTurn(b) {
  const h = b.hero;
  tickUnit(b, h);
  h.dazed = false;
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

/** The damage an enemy action deals to the hero per hit, before 방어 and the hit roll. */
export function enemyHitDamage(b, e, action) {
  const v = (action.dmg || 0) * atkMult(b, e) * takenMult(b, b.hero);
  return Math.max(0, Math.floor(v + 1e-6));
}

/** The companion an enemy attack goes to, or null for the hero. */
function enemyAllyTarget(b) {
  if (!b.allies.length) return null;
  const t = b.allies.find((x) => x.taunt);
  if (t) return t;
  if (b.rnd() < b.rules.allyTargetChance) return b.allies[Math.floor(b.rnd() * b.allies.length)];
  return null;
}

function enemyAct(b, e) {
  const a = e.intent;
  e.step += 1;
  if (useStack(e, 'stun')) { emit(b, { type: 'miss', target: e.key, reason: 'stun' }); return; }
  if (e.broken === 1) { e.broken = 2; emit(b, { type: 'miss', target: e.key, reason: 'mind' }); return; }
  if (e.broken === 2) {
    e.broken = 0;
    e.sanity = e.sanityMax;
    emit(b, { type: 'mindRestore', target: e.key });
  }
  // an attack can go to a companion instead: always to one that taunts, else by chance;
  // the companion takes the whole action, so its sanity loss and debuffs miss the hero
  const ally = a.dmg ? enemyAllyTarget(b) : null;
  emit(b, { type: 'act', target: e.key, name: a.name, at: ally ? allyKey(ally) : 'hero' });
  if (a.dmg) {
    const p = hitChance(b, e);
    for (let i = 0; i < (a.hits || 1) && b.phase === 'enemy'; i++) {
      if (ally && ally.hp <= 0) break;
      if (p < 1 && b.rnd() >= p) { emit(b, { type: 'miss', target: ally ? allyKey(ally) : 'hero', reason: 'miss' }); continue; }
      if (ally) hurtAlly(b, ally, (a.dmg || 0) * atkMult(b, e));
      else hurtHero(b, enemyHitDamage(b, e, a));
    }
  }
  if (b.phase !== 'enemy') return;
  if (ally) {
    if (a.guard) addStatus(b, e, 'guard', a.guard, e.key);
    if (a.heal) healUnit(b, e, a.heal);
    for (const s of [].concat(a.status || [])) if (s.target === 'self') addStatus(b, e, s.s, s.v, e.key);
    return;
  }
  if (a.san) loseSanity(b, a.san);
  if (a.guard) addStatus(b, e, 'guard', a.guard, e.key);
  if (a.heal) healUnit(b, e, a.heal);
  for (const s of [].concat(a.status || [])) {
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
  b.actor = e;
  delete e.statuses.guard; // like the hero's, an enemy's guard lasts until its own next turn
  if (stacks(e, 'erosion')) {
    e.baseMax = Math.max(1, e.baseMax - stacks(e, 'erosion') * b.rules.erosionHp);
    recalcMax(e);
  }
  if (!e.dead && b.phase === 'enemy') enemyAct(b, e);
  if (!e.dead) tickUnit(b, e);
  b.actor = null;
  if (b.phase !== 'enemy') return false;
  const more = b.enemies.slice(b.enemyCursor).some((x) => !x.dead);
  if (!more) { endRound(b); return false; }
  return true;
}

/** Runs the companions' and the whole enemy phase at once (tests, skipping). */
export function runEnemyPhase(b) {
  while (stepAlly(b)) { /* next companion */ }
  while (stepEnemy(b)) { /* next enemy */ }
}

/** End of the round: enemies pick their next action, the hero's turn starts. */
export function endRound(b) {
  aliveEnemies(b).forEach((e) => pickIntent(b, e));
  b.allies.forEach((a) => { a.taunt = false; });
  startTurn(b);
}

/**
 * Brings a new enemy into the battle (reinforcements). It acts from the next enemy phase.
 * @param {{id:string, name:string, hp:number, pattern:object[]}} def
 */
export function addEnemy(b, def) {
  const e = newEnemy(b.rules, def, b.enemies.length);
  b.enemies.push(e);
  pickIntent(b, e);
  openEnemy(b, e);
  if (b.phase === 'won') b.phase = 'player';
  emit(b, { type: 'join', target: e.key, name: e.name });
  return e;
}
