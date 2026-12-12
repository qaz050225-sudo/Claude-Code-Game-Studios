// Loads every champion's dedicated deck cards (design/gdd/duel-decks.md) and collects the
// combo overrides src/duel/champions.js merges over its combos.
import * as protagonist from './protagonist.js';
import * as merlin from './merlin.js';
import * as rowena from './rowena.js';
import * as lancelot from './lancelot.js';
import * as tilda from './tilda.js';
import * as gawain from './gawain.js';
import * as gareth from './gareth.js';
import * as galahad from './galahad.js';
import * as bas from './bas.js';
import * as mordred from './mordred.js';

export const DECK_COMBOS = Object.fromEntries(Object.entries({ protagonist, merlin, rowena, lancelot, tilda, gawain, gareth, galahad, bas, mordred }).map(([k, m]) => [k, m.COMBOS || {}]));
