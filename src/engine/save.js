// Settings and progress, kept in localStorage when the browser allows it.
// Everything still works without storage: the game just forgets on reload.

const KEY = 'camelot.save.v1';

/** Storage key for a save: the guest save, or one per signed-in Google account. */
export function saveKey(accountId) {
  return accountId ? `${KEY}.g.${accountId}` : KEY;
}

/** Option lists shown in the settings screen. Values are provisional. */
export const OPTIONS = {
  /** 결투 = the duel battle (src/scenes/duel.js); 이전 = the old battle (src/scenes/battle.js). */
  battleMode: [
    { id: 'duel', label: '결투' },
    { id: 'classic', label: '이전' },
  ],
  textSpeed: [
    { id: 'slow', label: '느림', cps: 22 },
    { id: 'normal', label: '보통', cps: 45 },
    { id: 'fast', label: '빠름', cps: 90 },
    { id: 'instant', label: '즉시', cps: Infinity },
  ],
  autoSpeed: [
    { id: 'slow', label: '느림', delay: 2.4 },
    { id: 'normal', label: '보통', delay: 1.4 },
    { id: 'fast', label: '빠름', delay: 0.7 },
  ],
  volume: [
    { id: 0, label: '끄기' },
    { id: 0.35, label: '작게' },
    { id: 0.7, label: '보통' },
    { id: 1, label: '크게' },
  ],
  music: [
    { id: 0, label: '끄기' },
    { id: 0.3, label: '작게' },
    { id: 0.55, label: '보통' },
    { id: 0.85, label: '크게' },
  ],
  shake: [
    { id: true, label: '켜기' },
    { id: false, label: '끄기' },
  ],
  /** Large lifts the 10 px meta text onto the 12 px body font (src/engine/draw.js). */
  textSize: [
    { id: 'normal', label: '보통' },
    { id: 'large', label: '크게' },
  ],
  /** A short buzz on card play, being hit and a 5-star pull (src/engine/haptics.js). */
  vibrate: [
    { id: true, label: '켜기' },
    { id: false, label: '끄기' },
  ],
  /** Colours that stay apart for red-green colour vision (src/ui/color-aid.js). */
  colorAid: [
    { id: false, label: '끄기' },
    { id: true, label: '켜기' },
  ],
};

/**
 * Settings for a first run: the OS's reduced-motion wish turns shaking and vibration off (impeccable,
 * hallmark). A stored save keeps whatever the player chose.
 * @param {object} settings
 * @param {{matchMedia?:Function}} [win]
 */
export function firstRunSettings(settings, win = globalThis) {
  const reduce = !!(win && typeof win.matchMedia === 'function' && win.matchMedia('(prefers-reduced-motion: reduce)').matches);
  return reduce ? { ...settings, shake: false, vibrate: false } : { ...settings };
}

/** A fresh save. */
export function defaultSave() {
  return {
    settings: { battleMode: 'duel', textSpeed: 'normal', autoSpeed: 'normal', scale: 'auto', volume: 0.7, music: 0.55, shake: true, vibrate: true, textSize: 'normal', colorAid: false },
    progress: { cleared: {} },
    lobbyCharacter: 'protagonist',
    currency: { echo: 0 },
    /** The player's 15 scroll ids from the deck screen; null means the starter deck. */
    deck: null,
    /** Owned characters: id → {level, xp, awaken}. Filled with the starter by ensureGrowth. */
    roster: {},
    /** Owned equipment ids, and what each character wears: id → {slot: itemId}. */
    items: [],
    equip: {},
    /** The character chosen for replays of cleared stages. */
    fighter: 'protagonist',
    gacha: { pity: 0, pulls: 0 },
  };
}

/** Merges a stored save over the defaults so new fields always exist. */
export function mergeSave(stored) {
  const d = defaultSave();
  if (!stored || typeof stored !== 'object') return d;
  return {
    ...d,
    ...stored,
    settings: { ...d.settings, ...(stored.settings || {}) },
    progress: { ...d.progress, ...(stored.progress || {}), cleared: { ...((stored.progress || {}).cleared || {}) } },
    currency: { ...d.currency, ...(stored.currency || {}) },
    gacha: { ...d.gacha, ...(stored.gacha || {}) },
  };
}

/** Loads the save, or a fresh one. */
export function loadSave(accountId) {
  try {
    const raw = localStorage.getItem(saveKey(accountId));
    if (!raw) { const d = defaultSave(); d.settings = firstRunSettings(d.settings); return d; }
    return mergeSave(JSON.parse(raw));
  } catch {
    return defaultSave();
  }
}

/** Writes the save; returns false when storage is unavailable. */
export function writeSave(save, accountId) {
  try {
    localStorage.setItem(saveKey(accountId), JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

/** Looks up the chosen option of a setting. */
export function option(save, key) {
  return OPTIONS[key].find((o) => o.id === save.settings[key]) || OPTIONS[key][0];
}
