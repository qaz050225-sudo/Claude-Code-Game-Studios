// Character draw (뽑기): spend 잔향석 for a character or an equipment piece.
// A duplicate character awakens (up to GROWTH.maxAwaken); a duplicate item turns back into
// 잔향석. A character is guaranteed at least once every `pity` pulls. Rates are provisional.
import { CHARACTERS } from './characters.js';
import { ITEMS } from './equipment.js';
import { GROWTH, ensureGrowth } from './progression.js';

/** Draw tuning. */
export const GACHA = {
  cost: 100,
  multi: 5,
  multiCost: 450,
  /** Chances per pull; whatever is left is an equipment piece. */
  rate5: 0.06,
  rate4: 0.16,
  pity: 10,
  /** 잔향석 back for an item you already have, or a character past full awakening. */
  dupeItemEcho: 25,
  dupeMaxEcho: 60,
};

const POOL5 = CHARACTERS.filter((c) => !c.starter && c.rarity === 5);
const POOL4 = CHARACTERS.filter((c) => !c.starter && c.rarity === 4);
const pick = (list, rnd) => list[Math.floor(rnd() * list.length) % list.length];

/**
 * Rolls one result without touching a save.
 * @param {() => number} rnd uniform in [0,1)
 * @param {boolean} forceCharacter pity: skip equipment
 * @returns {{kind:'character'|'item', id:string, rarity:number}}
 */
export function roll(rnd, forceCharacter = false) {
  const r = rnd();
  const r5 = GACHA.rate5;
  const r4 = GACHA.rate5 + GACHA.rate4;
  if (r < r5) return { kind: 'character', id: pick(POOL5, rnd).id, rarity: 5 };
  if (r < r4 || forceCharacter) {
    // pity rolls keep the 5★ share of the character rate
    if (forceCharacter && r >= r4 && rnd() < GACHA.rate5 / r4) return { kind: 'character', id: pick(POOL5, rnd).id, rarity: 5 };
    return { kind: 'character', id: pick(POOL4, rnd).id, rarity: 4 };
  }
  const it = pick(ITEMS, rnd);
  return { kind: 'item', id: it.id, rarity: 3 };
}

/**
 * Pays for and applies `count` pulls.
 * @param {object} save
 * @param {number} count 1 or GACHA.multi
 * @param {() => number} rnd
 * @returns {{ok:boolean, reason?:string, results:{kind:string, id:string, rarity:number, isNew:boolean, note:string}[]}}
 */
export function pull(save, count, rnd) {
  ensureGrowth(save);
  const price = count === GACHA.multi ? GACHA.multiCost : GACHA.cost * count;
  if ((save.currency.echo || 0) < price) return { ok: false, reason: `잔향석이 ${price - (save.currency.echo || 0)} 부족해요`, results: [] };
  save.currency.echo -= price;
  const results = [];
  for (let i = 0; i < count; i++) {
    const force = save.gacha.pity >= GACHA.pity - 1;
    const r = roll(rnd, force);
    save.gacha.pulls += 1;
    let isNew = false;
    let note = '';
    if (r.kind === 'character') {
      save.gacha.pity = 0;
      const g = save.roster[r.id];
      if (!g) { save.roster[r.id] = { level: 1, xp: 0, awaken: 0 }; isNew = true; note = '새 캐릭터'; }
      else if (g.awaken < GROWTH.maxAwaken) { g.awaken += 1; note = `각성 ${g.awaken}`; }
      else { save.currency.echo += GACHA.dupeMaxEcho; note = `잔향석 +${GACHA.dupeMaxEcho}`; }
    } else {
      save.gacha.pity += 1;
      if (!save.items.includes(r.id)) { save.items.push(r.id); isNew = true; note = '새 장비'; }
      else { save.currency.echo += GACHA.dupeItemEcho; note = `잔향석 +${GACHA.dupeItemEcho}`; }
    }
    results.push({ ...r, isNew, note });
  }
  return { ok: true, results };
}
