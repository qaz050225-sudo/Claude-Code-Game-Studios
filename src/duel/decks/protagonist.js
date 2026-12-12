// Dedicated deck cards for protagonist (design/gdd/duel-decks.md): per combo 6 allies + 3 scrolls, and
// the combo overrides that drive each deck's mechanic. Filled in per champion.
import { E, DEFS, ally, scroll } from '../cards.js'; // eslint-disable-line no-unused-vars

/** Combo overrides merged over src/duel/champions.js (keys a, b, g, n; 'base' for the champion). */
export const COMBOS = {};
