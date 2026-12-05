// Settings and progress, kept in localStorage when the browser allows it.
// Everything still works without storage: the game just forgets on reload.

const KEY = 'camelot.save.v1';

/** Storage key for a save: the guest save, or one per signed-in Google account. */
export function saveKey(accountId) {
  return accountId ? `${KEY}.g.${accountId}` : KEY;
}

/** Option lists shown in the settings screen. Values are provisional. */
export const OPTIONS = {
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
};

/** A fresh save. */
export function defaultSave() {
  return {
    settings: { textSpeed: 'normal', autoSpeed: 'normal', scale: 'auto', volume: 0.7, music: 0.55, shake: true },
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
    return mergeSave(JSON.parse(localStorage.getItem(saveKey(accountId)) || 'null'));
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
