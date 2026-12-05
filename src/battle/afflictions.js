// Buffs and debuffs on one battle unit (hero or enemy): stacking, turns, manifestation and
// the modifiers they add up to. Pure state changes recorded in `b.events`, like engine.js.
// Numbers come from DEBUFFS, BUFFS and BATTLE_RULES (src/data/statuses.js).
//
// Unit fields used here:
//   who       'hero' or the enemy key (event target)
//   hp, maxHp, baseMax   maxHp = baseMax × (1 + maxHp modifiers)
//   debuffs   [{s, stacks, turns, fresh}] oldest first, at most rules.debuffSlots kinds
//   manifest  {s, turns, fresh} | null   s is a debuff id, or 'fear5' for fear's early stage
//   buffs     {[s]: {stacks, turns, fresh}}
// `fresh` marks an entry the unit put on itself during its own turn: that turn's tick skips it,
// so a duration always counts whole turns of the unit that carries it.
import { DEBUFFS, BUFFS } from '../data/statuses.js';

/** Manifestations the ≤30 sanity rule picks from. */
export const RANDOM_MANIFESTS = ['disillusion', 'regret', 'despair', 'fear5'];

function emit(b, ev) { b.events.push(ev); }

/**
 * Gives a unit empty buff and debuff state.
 * @param {object} u unit with hp and maxHp
 * @param {string|number} who event target id
 */
export function initUnit(u, who) {
  u.who = who;
  u.baseMax = u.maxHp;
  u.debuffs = [];
  u.manifest = null;
  u.buffs = {};
  return u;
}

function addMods(out, mods, times = 1) {
  for (const k of Object.keys(mods || {})) out[k] = (out[k] || 0) + mods[k] * times;
}

/** The modifiers a manifestation adds. */
export function manifestMods(s) {
  if (s === 'fear5') return DEBUFFS.fear.early.mods;
  return (DEBUFFS[s] && DEBUFFS[s].manifest) || {};
}

/**
 * Every modifier on a unit, summed.
 * @returns {{atk:number, taken:number, hit:number, maxHp:number}}
 */
export function unitMods(u) {
  const out = { atk: 0, taken: 0, hit: 0, maxHp: 0 };
  for (const d of u.debuffs || []) addMods(out, DEBUFFS[d.s].per, d.stacks);
  if (u.manifest) addMods(out, manifestMods(u.manifest.s));
  for (const s of Object.keys(u.buffs || {})) {
    const def = BUFFS[s];
    const e = u.buffs[s];
    addMods(out, def.per, e.stacks);
    if (e.stacks >= def.max) addMods(out, def.full);
  }
  return out;
}

/** Stacks of a buff or debuff on a unit (0 when absent). */
export function afflictionStacks(u, s) {
  if (u.buffs && u.buffs[s]) return u.buffs[s].stacks;
  const d = (u.debuffs || []).find((x) => x.s === s);
  return d ? d.stacks : 0;
}

/** Recomputes max HP from baseMax and the maxHp modifiers; HP never exceeds it. */
export function recalcMax(u) {
  const m = 1 + unitMods(u).maxHp;
  u.maxHp = Math.max(1, Math.round(u.baseMax * m));
  if (u.hp > u.maxHp) u.hp = u.maxHp;
}

/** Heals a unit up to its max HP and records it. */
export function healUnit(b, u, v) {
  const before = u.hp;
  u.hp = Math.min(u.maxHp, u.hp + v);
  if (u.hp > before) emit(b, { type: 'heal', target: u.who, v: u.hp - before });
}

/** Starts a manifestation: every debuff's stacks go, except fear's during its early stage. */
export function startManifest(b, u, s) {
  const turns = s === 'fear5' ? DEBUFFS.fear.early.turns : b.rules.manifestTurns;
  u.manifest = { s, turns, fresh: b.actor === u };
  u.debuffs = s === 'fear5' ? u.debuffs.filter((d) => d.s === 'fear') : [];
  emit(b, { type: 'manifest', target: u.who, s });
  recalcMax(u);
}

/**
 * Adds stacks of a debuff. Blocked while a manifestation holds (fear may still stack during
 * its own early stage). A new kind past the slot limit pushes out the oldest one.
 * @returns {boolean} false when blocked
 */
export function applyDebuff(b, u, s, v) {
  const def = DEBUFFS[s];
  if (!def || v <= 0) return false;
  if (u.manifest && !(u.manifest.s === 'fear5' && s === 'fear')) {
    emit(b, { type: 'blocked', target: u.who, s });
    return false;
  }
  let d = u.debuffs.find((x) => x.s === s);
  if (!d) {
    while (u.debuffs.length >= b.rules.debuffSlots) {
      const out = u.debuffs.shift();
      emit(b, { type: 'evict', target: u.who, s: out.s });
    }
    d = { s, stacks: 0, turns: 0, fresh: false };
    u.debuffs.push(d);
  }
  d.stacks = Math.min(def.max, d.stacks + v);
  d.turns = b.rules.debuffTurns;
  d.fresh = b.actor === u;
  emit(b, { type: 'status', target: u.who, s, v });
  if (d.stacks >= def.max) startManifest(b, u, s);
  else if (def.early && d.stacks >= def.early.at && !u.manifest) startManifest(b, u, 'fear5');
  else recalcMax(u);
  return true;
}

/** Removes every debuff and the manifestation. */
export function clearDebuffs(b, u) {
  const had = u.manifest;
  u.debuffs = [];
  u.manifest = null;
  if (had) emit(b, { type: 'manifestEnd', target: u.who, s: had.s });
  recalcMax(u);
}

/**
 * Adds stacks of a buff, runs what each new stack and reaching max do at once.
 * @returns {boolean}
 */
export function applyBuff(b, u, s, v) {
  const def = BUFFS[s];
  if (!def || v <= 0) return false;
  const e = u.buffs[s] || (u.buffs[s] = { stacks: 0, turns: 0, fresh: false });
  const add = Math.min(def.max - e.stacks, v);
  e.stacks += add;
  e.turns = b.rules.buffTurns;
  e.fresh = b.actor === u;
  emit(b, { type: 'status', target: u.who, s, v });
  if (def.onStack && add > 0) {
    if (def.onStack.maxHp) u.baseMax += def.onStack.maxHp * add;
    recalcMax(u);
    if (def.onStack.heal) healUnit(b, u, def.onStack.heal * add);
  }
  if (add > 0 && e.stacks >= def.max) {
    emit(b, { type: 'buffFull', target: u.who, s });
    const f = def.onFull || {};
    if (f.cleanse) clearDebuffs(b, u);
    if (f.maxHp) u.baseMax += f.maxHp;
    if (f.consume) delete u.buffs[s];
    recalcMax(u);
    if (f.heal) healUnit(b, u, f.heal);
  }
  recalcMax(u);
  return true;
}

function countDown(entry) {
  if (entry.fresh) { entry.fresh = false; return false; }
  entry.turns -= 1;
  return entry.turns <= 0;
}

/**
 * The end of a unit's own turn: every debuff, buff and the manifestation loses a turn.
 */
export function tickUnit(b, u) {
  u.debuffs = u.debuffs.filter((d) => {
    const gone = countDown(d);
    if (gone) emit(b, { type: 'expire', target: u.who, s: d.s });
    return !gone;
  });
  for (const s of Object.keys(u.buffs)) {
    if (countDown(u.buffs[s])) { delete u.buffs[s]; emit(b, { type: 'expire', target: u.who, s }); }
  }
  if (u.manifest && countDown(u.manifest)) {
    const s = u.manifest.s;
    u.manifest = null;
    emit(b, { type: 'manifestEnd', target: u.who, s });
  }
  recalcMax(u);
}

/** Chance that one hit of this unit lands. */
export function hitChance(b, u) {
  return Math.max(b.rules.minHit, Math.min(1, 1 + unitMods(u).hit));
}

/** Kinds of debuff on a unit; a manifestation counts as one. */
export function debuffCount(u) {
  return (u.debuffs || []).length + (u.manifest ? 1 : 0);
}
