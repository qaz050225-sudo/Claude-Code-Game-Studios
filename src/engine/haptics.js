// Haptics: a short buzz at the few moments that land (card play, being hit, a 5-star pull),
// behind the 진동 setting. Devices with no vibration API simply stay still.
import { option } from './save.js';

/** Vibration per moment, in ms (or a pattern). */
export const HAPTIC = { card: 12, hit: 28, pull: [40, 60, 80] };

/**
 * Buzzes for one moment when the player allows it and the device can.
 * @param {object} save
 * @param {'card'|'hit'|'pull'} moment
 * @returns {boolean} whether a vibration was asked for
 */
export function buzz(save, moment, nav = globalThis.navigator) {
  if (!option(save, 'vibrate').id || !nav || typeof nav.vibrate !== 'function') return false;
  return nav.vibrate(HAPTIC[moment]) !== false;
}
