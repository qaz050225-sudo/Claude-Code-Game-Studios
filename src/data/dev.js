// Developer accounts: signed-in accounts whose name is listed here play with everything
// unlocked, for testing. Matching is by the account's display name, so it is a convenience,
// not a security boundary (the save is the player's own either way).
import { CHARACTERS } from './characters.js';
import { ITEMS } from './equipment.js';
import { GEAR } from './gear.js';
import { GROWTH, ensureGrowth } from './progression.js';

/** Who counts as a developer, and what they get. */
export const DEV = {
  names: ['오형택'],
  /** 잔향석 is topped back up to this every time the save is touched, so it never runs out. */
  echo: 99999999,
};

/** True when the signed-in account is a developer account. */
export function isDev(account) {
  return !!(account && DEV.names.includes(String(account.name || '').trim()));
}

/**
 * Gives a developer account its perks on the save: endless 잔향석 and 행동력, every character, every
 * piece of equipment and the top level. Does nothing for anyone else.
 * @param {object} save
 * @param {{name?:string}|null} account
 * @returns {boolean} whether the perks were applied
 */
export function applyDev(save, account) {
  if (!save) return false;
  if (!isDev(account)) { if (save.dev) delete save.dev; return false; }
  ensureGrowth(save);
  save.dev = true; // endless 행동력 (see stamina() in modes.js)
  save.currency.echo = DEV.echo;
  for (const c of CHARACTERS) if (!save.roster[c.id]) save.roster[c.id] = { awaken: 0 };
  const have = new Set(save.items);
  for (const it of [...ITEMS, ...GEAR]) if (!have.has(it.id)) save.items.push(it.id);
  save.account.level = GROWTH.maxLevel;
  save.account.xp = 0;
  return true;
}
