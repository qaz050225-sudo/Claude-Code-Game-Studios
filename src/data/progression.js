// Character growth: owned roster, one shared account level (every owned character fights at
// it; XP comes only from battles), awakening from duplicates, equipment, and the fighter a
// battle actually uses. All numbers are provisional and live
// in GROWTH so they can be tuned in one place.
import { CHARACTERS, getCharacter } from './characters.js';
import { activeSetBonus } from './equipment.js';
import { GEAR } from './gear.js';
import { getItem, canWear } from './items.js';
import { SLOTS } from './statuses.js';
import { ENCOUNTERS, GUESTS } from './encounters.js';

/** Growth tuning. */
export const GROWTH = {
  maxLevel: 20,
  /** XP to go from level lv to lv+1. */
  xpBase: 40, xpPerLevel: 20,
  hpPerLevel: 30,
  atkEveryLevels: 4, atkStep: 10,
  defEveryLevels: 6, defStep: 10,
  /** Levels at which skills[0], skills[1], skills[2] gain their + version. */
  upgradeLevels: [5, 10, 15],
  upgradeMult: 1.3,
  maxAwaken: 5,
  awakenHp: 50, awakenSoul: 4,
  /** Battle win XP: base + per battle stage in story order. */
  winXpBase: 40, winXpPerStage: 10,
  /** 잔향석 for winning a battle you have already cleared. */
  replayEcho: 20,
  /** General gear drops: always on a first clear, this often on a replay. */
  replayDropChance: 0.4,
  /** Chance a drop is for the fighter's own class. */
  dropOwnClass: 0.6,
  /** Stages per gear tier step inside an act (see dropTier). */
  stagesPerTier: 3,
  /** 잔향석 for a gear drop you already own. */
  dupeGearEcho: 15,
};

const BATTLE_ORDER = Object.keys(ENCOUNTERS);

/** XP needed to leave a level. */
export function xpToNext(lv) {
  return GROWTH.xpBase + GROWTH.xpPerLevel * lv;
}

/** Makes sure roster, items and equipment exist on a save (older saves lack them). */
export function ensureGrowth(save) {
  if (!save.roster || typeof save.roster !== 'object') save.roster = {};
  for (const c of CHARACTERS) if (c.starter && !save.roster[c.id]) save.roster[c.id] = { awaken: 0 };
  // one level for the whole account; an older save keeps its best character's level
  if (!save.account || typeof save.account !== 'object') {
    const best = Math.max(1, ...Object.values(save.roster).map((g) => g.level || 1));
    save.account = { level: best, xp: 0 };
  }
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

/**
 * Who goes into a party fight: the saved raid party (owned members only, as picked), or with
 * nothing saved the chosen fighter and then the other owned characters, up to n.
 * @param {object} save
 * @param {number} [n]
 * @returns {string[]} character ids
 */
export function raidParty(save, n = 3) {
  const owned = ownedCharacters(save).map((c) => c.id);
  const out = [];
  const picked = (save.raidParty || []).filter((id) => owned.includes(id));
  // a saved pick is kept as it is (fewer than n is fine); only with none saved is it filled
  for (const id of picked.length ? picked : [save.fighter, ...owned]) {
    if (out.length >= n) break;
    if (id && owned.includes(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

/** A character's growth: the shared level and XP with its own awakening, or null when not owned. */
export function growthOf(save, id) {
  ensureGrowth(save);
  const r = save.roster[id];
  return r ? { level: save.account.level, xp: save.account.xp, awaken: r.awaken || 0 } : null;
}

/**
 * Adds XP to the account level and levels up as far as it reaches.
 * @returns {{gained:number, from:number, to:number}}
 */
export function addXp(save, xp) {
  ensureGrowth(save);
  const g = save.account;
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
  const item = getItem(itemId);
  if (!item || item.slot !== slot || !save.items.includes(itemId) || !canWear(getCharacter(charId), item)) return false;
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
    atk: c.stats.atk + GROWTH.atkStep * Math.floor((lv - 1) / GROWTH.atkEveryLevels),
    def: c.stats.def + GROWTH.defStep * Math.floor((lv - 1) / GROWTH.defEveryLevels),
    sanityRes: 0,
    soul: GROWTH.awakenSoul * g.awaken,
  };
  const ids = Object.values(equipped(save, id));
  for (const itemId of ids) {
    const it = getItem(itemId);
    if (it && canWear(c, it)) for (const [k, v] of Object.entries(it.stats)) stats[k] = (stats[k] || 0) + v;
  }
  const set = activeSetBonus(id, ids);
  for (const [k, v] of Object.entries(set.stats)) stats[k] = (stats[k] || 0) + v;
  stats.sanityRes = Math.min(60, stats.sanityRes);
  const upgrades = levelUpgrades(c, lv);
  const skills = c.skills.map((s) => set.skillOverrides[s.id] || upgrades[s.id] || s);
  return { level: lv, stats, set, skills, ultimate: set.ultimate || c.soul.ultimate, upgrades, passives: set.passives };
}

/**
 * Who fights a stage's battle: a guest stays a guest; act 0 (the prologue) uses its scripted
 * fighter until cleared; from act 1 on, and on any cleared stage, the player's chosen fighter.
 */
export function fighterForStage(save, stageId) {
  const enc = ENCOUNTERS[stageId];
  if (!enc) return null;
  if (GUESTS[enc.hero]) return enc.hero;
  ensureGrowth(save);
  const cleared = save.progress && save.progress.cleared && save.progress.cleared[stageId];
  const act = Number(String(stageId).split('-')[0]);
  return cleared || act >= 1 ? save.fighter : enc.hero;
}

/** The general gear tier a stage drops: one step every stagesPerTier stages, two per act. */
export function dropTier(stageId) {
  const [act, num] = String(stageId).split('-').map(Number);
  return Math.min(5, 1 + 2 * (act || 0) + Math.floor(((num || 1) - 1) / GROWTH.stagesPerTier));
}

/**
 * Rolls a general gear drop for a stage.
 * @param {() => number} rnd
 * @param {string} [cls] the fighter's class, favoured by dropOwnClass
 */
export function rollDrop(stageId, rnd, cls) {
  const tier = dropTier(stageId);
  const classes = [...new Set(GEAR.map((g) => g.classes[0]))];
  const pickCls = cls && rnd() < GROWTH.dropOwnClass ? cls : classes[Math.floor(rnd() * classes.length) % classes.length];
  const pool = GEAR.filter((g) => g.tier === tier && g.classes[0] === pickCls);
  return pool[Math.floor(rnd() * pool.length) % pool.length];
}

/**
 * Rewards for winning a stage's battle: XP for the account (the only way to gain XP),
 * a general gear drop (always on a first clear, sometimes on a replay), and 잔향석 on replays.
 * @param {() => number} [rnd]
 * @returns {{fighter:string|null, xp:number, from:number, to:number, echo:number, drop:object|null, dropNew:boolean}}
 */
export function awardBattle(save, stageId, fighterId, rnd = Math.random) {
  ensureGrowth(save);
  const idx = Math.max(0, BATTLE_ORDER.indexOf(stageId));
  const xp = GROWTH.winXpBase + GROWTH.winXpPerStage * idx;
  const replay = !!(save.progress && save.progress.cleared && save.progress.cleared[stageId]);
  let echo = replay ? GROWTH.replayEcho : 0;
  let drop = null;
  let dropNew = false;
  if (!replay || rnd() < GROWTH.replayDropChance) {
    const c = getCharacter(fighterId);
    drop = rollDrop(stageId, rnd, c && c.cls);
    if (drop && !save.items.includes(drop.id)) { save.items.push(drop.id); dropNew = true; } else if (drop) echo += GROWTH.dupeGearEcho;
  }
  save.currency.echo = (save.currency.echo || 0) + echo;
  const r = addXp(save, xp);
  return { fighter: save.roster[fighterId] ? fighterId : null, xp, from: r.from, to: r.to, echo, drop, dropNew };
}

export { SLOTS };
