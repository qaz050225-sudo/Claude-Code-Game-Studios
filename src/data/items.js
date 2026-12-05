// One lookup for everything that goes in an equipment slot: character set pieces and general
// gear, and the rule for who may wear what.
import { ITEMS, SETS } from './equipment.js';
import { GEAR, TIER_NAME } from './gear.js';
import { CLASSES } from './characters.js';

const ALL = new Map([...ITEMS, ...GEAR].map((it) => [it.id, it]));

/** Any equipment item by id. */
export function getItem(id) {
  return ALL.get(id) || null;
}

/** True when the character may wear the item: its own set, or general gear of its class. */
export function canWear(character, item) {
  if (!character || !item) return false;
  if (item.owner) return item.owner === character.id;
  return item.classes.includes(character.cls);
}

/** A short label for who may wear an item: "멀린 전용" or "기사". */
export function wearLabel(item, nameOf) {
  if (item.owner) return `${nameOf(item.owner)} 전용`;
  return item.classes.map((c) => CLASSES[c].name).join(' · ');
}

/** "정예" style grade for gear, or the set name for set pieces. */
export function gradeLabel(item) {
  if (item.owner) return SETS.find((s) => s.id === item.set).name;
  return TIER_NAME[item.tier - 1];
}
