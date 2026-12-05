// Character growth: owned roster, levels and experience, awakening from duplicates,
// equipment, and the fighter a battle actually uses. All numbers are provisional and live
// in GROWTH so they can be tuned in one place.
import { CHARACTERS, getCharacter } from './characters.js';
import { ITEMS, activeSetBonus } from './equipment.js';
import { SLOTS } from './statuses.js';
import { ENCOUNTERS, GUESTS } from './encounters.js';

/** Growth tuning. */
export const GROWTH = {
  maxLevel: 20,
  /** XP to go from level lv to lv+1. */
  xpBase: 40, xpPerLevel: 20,
  hpPerLevel: 3,
  atkEveryLevels: 4,
  defEveryLevels: 6,
  /** Levels at which skills[0], skills[1], skills[2] gain their + version. */
  upgradeLevels: [5, 10, 15],
  upgradeMult: 1.3,
  maxAwaken: 5,
  awakenHp: 5, awakenSoul: 4,
  /** Battle win XP: base + per battle stage in story order. */
  winXpBase: 40, winXpPerStage: 10,
  /** 잔향석 for winning a battle you have already cleared. */
  replayEcho: 20,
};

const BATTLE_ORDER = Object.keys(ENCOUNTERS);

/** XP needed to leave a level. */
export function xpToNext(lv) {
  return GROWTH.xpBase + GROWTH.xpPerLevel * lv;
}

/** Makes sure roster, items and equipment exist on a save (older saves lack them). */
export function ensureGrowth(save) {
  if (!save.roster || typeof save.roster !== 'object') save.roster = {};
  for (const c of CHARACTERS) if (c.starter && !save.roster[c.id]) save.roster[c.id] = { level: 1, xp: 0, awaken: 0 };
  if (!Array.isArray(save.items)) save.items = [];
  if (!save.equip || typeof save.equip !== 'object') save.equip = {};
  if (!save.gacha) save.gacha = { pity: 0, pulls: 0 };
  if (!save.fighter || !save.roster[save.fighter]) save.fighter = 'protagonist';
  return save;
}

/** Owned characters in catalogue order. */
export function ownedCharacters(save) {
  ensureGrowth(save);
  return CHARACTERS.filter((c) => save.roster[c.id]);
}

/** A character's growth record, or null when not owned. */
export function growthOf(save, id) {
  ensureGrowth(save);
  return save.roster[id] || null;
}

/**
 * Adds XP and levels up as far as it reaches.
 * @returns {{gained:number, from:number, to:number}}
 */
export function addXp(save, id, xp) {
  const g = growthOf(save, id);
  if (!g) return { gained: 0, from: 0, to: 0 };
  const from = g.level;
  g.xp += xp;
  while (g.level < GROWTH.maxLevel && g.xp >= xpToNext(g.level)) { g.xp -= xpToNext(g.level); g.level += 1; }
  if (g.level >= GROWTH.maxLevel) g.xp = 0;
  return { gained: xp, from, to: g.level };
}

/** The + version of a skill: every number it deals, guards or heals grows by upgradeMult. */
export function upgradeSkill(s) {
  const up = (v) => Math.ceil(v * GROWTH.upgradeMult);
  const grow = (e) => {
    const n = { ...e };
    if ((e.t === 'dmg' || e.t === 'heal') && e.v) n.v = up(e.v);
    if (e.t === 'status' && e.s === 'guard') n.v = up(e.v);
    if (e.each) n.each = e.each.map(grow);
    return n;
  };
  return { ...s, id: `${s.id}_plus`, name: `${s.name}+`, effects: s.effects.map(grow) };
}

/** Skills a level has upgraded: skill id → + version. */
export function levelUpgrades(character, level) {
  const out = {};
  GROWTH.upgradeLevels.forEach((lv, i) => {
    const s = character.skills[i];
    if (s && level >= lv) out[s.id] = upgradeSkill(s);
  });
  return out;
}

/** The level at which a skill gains its + version, or 0. */
export function upgradeLevelOf(character, skillId) {
  const i = character.skills.findIndex((s) => s.id === skillId);
  return i >= 0 && i < GROWTH.upgradeLevels.length ? GROWTH.upgradeLevels[i] : 0;
}

/** Item ids a character has equipped, by slot. */
export function equipped(save, id) {
  ensureGrowth(save);
  return save.equip[id] || (save.equip[id] = {});
}

/** Who holds an item, or null. */
export function holderOf(save, itemId) {
  ensureGrowth(save);
  for (const [cid, slots] of Object.entries(save.equip)) if (Object.values(slots).includes(itemId)) return cid;
  return null;
}

/**
 * Puts an owned item on a character, taking it off whoever had it; null clears the slot.
 * @returns {boolean} whether anything changed
 */
export function equipItem(save, charId, slot, itemId) {
  const e = equipped(save, charId);
  if (!itemId) { const had = !!e[slot]; delete e[slot]; return had; }
  const item = ITEMS.find((it) => it.id === itemId);
  if (!item || item.slot !== slot || !save.items.includes(itemId)) return false;
  const holder = holderOf(save, itemId);
  if (holder) for (const [s, id] of Object.entries(save.equip[holder])) if (id === itemId) delete save.equip[holder][s];
  e[slot] = itemId;
  return true;
}

/**
 * A character's battle stats, skills and ultimate with level, awakening and equipment applied.
 * @returns {{level:number, stats:{hp:number, atk:number, def:number, sanityRes:number, soul:number}, set:object, skills:object[], ultimate:object, upgrades:Record<string,object>}}
 */
export function fighterProfile(save, id) {
  const c = getCharacter(id);
  const g = growthOf(save, id) || { level: 1, xp: 0, awaken: 0 };
  const lv = g.level;
  const stats = {
    hp: c.stats.hp + GROWTH.hpPerLevel * (lv - 1) + GROWTH.awakenHp * g.awaken,
    atk: c.stats.atk + Math.floor((lv - 1) / GROWTH.atkEveryLevels),
    def: c.stats.def + Math.floor((lv - 1) / GROWTH.defEveryLevels),
    sanityRes: 0,
    soul: GROWTH.awakenSoul * g.awaken,
  };
  const ids = Object.values(equipped(save, id));
  for (const itemId of ids) {
    const it = ITEMS.find((x) => x.id === itemId);
    if (it) for (const [k, v] of Object.entries(it.stats)) stats[k] = (stats[k] || 0) + v;
  }
  const set = activeSetBonus(id, ids);
  for (const [k, v] of Object.entries(set.stats)) stats[k] = (stats[k] || 0) + v;
  stats.sanityRes = Math.min(60, stats.sanityRes);
  const upgrades = levelUpgrades(c, lv);
  const skills = c.skills.map((s) => set.skillOverrides[s.id] || upgrades[s.id] || s);
  return { level: lv, stats, set, skills, ultimate: set.ultimate || c.soul.ultimate, upgrades };
}

/**
 * Who fights a stage's battle: a guest stays a guest; an uncleared stage uses its scripted
 * fighter; a cleared stage can be replayed with the player's chosen fighter.
 */
export function fighterForStage(save, stageId) {
  const enc = ENCOUNTERS[stageId];
  if (!enc) return null;
  if (GUESTS[enc.hero]) return enc.hero;
  ensureGrowth(save);
  const cleared = save.progress && save.progress.cleared && save.progress.cleared[stageId];
  return cleared ? save.fighter : enc.hero;
}

/**
 * Rewards for winning a stage's battle: XP for the fighter (guests give none), and
 * 잔향석 when the stage was cleared before.
 * @returns {{fighter:string|null, xp:number, from:number, to:number, echo:number}}
 */
export function awardBattle(save, stageId, fighterId) {
  ensureGrowth(save);
  const idx = Math.max(0, BATTLE_ORDER.indexOf(stageId));
  const xp = GROWTH.winXpBase + GROWTH.winXpPerStage * idx;
  const replay = !!(save.progress && save.progress.cleared && save.progress.cleared[stageId]);
  const echo = replay ? GROWTH.replayEcho : 0;
  save.currency.echo = (save.currency.echo || 0) + echo;
  if (!save.roster[fighterId]) return { fighter: null, xp: 0, from: 0, to: 0, echo };
  const r = addXp(save, fighterId, xp);
  return { fighter: fighterId, xp, from: r.from, to: r.to, echo };
}

export { SLOTS };
