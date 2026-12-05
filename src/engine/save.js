// Settings and progress, kept in localStorage when the browser allows it.
// Everything still works without storage: the game just forgets on reload.

const KEY = 'camelot.save.v1';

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
  scale: [
    { id: 'auto', label: '자동' },
    { id: 1, label: '1배' },
    { id: 2, label: '2배' },
    { id: 3, label: '3배' },
  ],
  volume: [
    { id: 0, label: '끄기' },
    { id: 0.35, label: '작게' },
    { id: 0.7, label: '보통' },
    { id: 1, label: '크게' },
  ],
  shake: [
    { id: true, label: '켜기' },
    { id: false, label: '끄기' },
  ],
};

/** A fresh save. */
export function defaultSave() {
  return {
    settings: { textSpeed: 'normal', autoSpeed: 'normal', scale: 'auto', volume: 0.7, shake: true },
    progress: { cleared: {} },
    lobbyCharacter: 'protagonist',
    currency: { echo: 0 },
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
  };
}

/** Loads the save, or a fresh one. */
export function loadSave() {
  try {
    return mergeSave(JSON.parse(localStorage.getItem(KEY) || 'null'));
  } catch {
    return defaultSave();
  }
}

/** Writes the save; returns false when storage is unavailable. */
export function writeSave(save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

/** Looks up the chosen option of a setting. */
export function option(save, key) {
  return OPTIONS[key].find((o) => o.id === save.settings[key]) || OPTIONS[key][0];
}
