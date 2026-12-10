// Duel loadout (design/gdd/duel-champions.md, duel.md 3.2 and 3.6): combos from gear, kits,
// deck rules, and the old enemies turned into a duel opponent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFS, E } from '../../../src/duel/cards.js';
import { CHAMPS } from '../../../src/duel/champions.js';
import { comboOf, combosOn, comboClash, comboSlots, kitOf, cardPool, defaultDeck, deckProblems } from '../../../src/duel/loadout.js';
import { foeSide, foeCard } from '../../../src/duel/foes.js';
import { DUEL_TUNE } from '../../../src/duel/config.js';
import { battleSceneFor } from '../../../src/duel/mode.js';

const DUSK = (slots) => Object.fromEntries(slots.map((s) => [s, `set_dusk_${s}`]));

test('the card pool matches the design docs: 101 allies to deck, 68 scrolls', () => {
  const allies = Object.values(DEFS).filter((d) => d.kind === 'ally' && !d.token && !d.fused && !d.foe);
  const scrolls = Object.values(DEFS).filter((d) => d.kind === 'scroll');
  assert.equal(allies.length, 101);
  assert.equal(scrolls.length, 68);
});

test('ten champions, each with five skills and four combos whose swapped skills exist', () => {
  assert.equal(Object.keys(CHAMPS).length, 10);
  for (const ch of Object.values(CHAMPS)) {
    assert.equal(ch.skills.length, 5, ch.id);
    for (const k of ['a', 'b', 'g', 'n']) {
      const kit = kitOf(ch.id, k);
      assert.equal(kit.skills.length, 5);
      for (const id of kit.skills) assert.ok(DEFS[id] && DEFS[id].kind === 'skill', `${ch.id} ${k} ${id}`);
    }
  }
});

test('α, β and γ turn on from the set pieces; γ wins over α when both are worn', () => {
  assert.equal(comboOf('protagonist', {}), null);
  assert.equal(comboOf('protagonist', DUSK(['head', 'top', 'bottom'])), 'a');
  assert.equal(comboOf('protagonist', DUSK(['ring', 'shoes', 'weapon'])), 'b');
  const g = Object.fromEntries(comboSlots('protagonist').g.map(({ slot, item }) => [slot, item]));
  assert.deepEqual(Object.keys(g).sort(), ['gloves', 'head', 'necklace', 'ring', 'weapon']);
  assert.equal(comboOf('protagonist', g), 'g');
  for (const id of Object.keys(CHAMPS)) assert.equal(comboSlots(id).g.length, 5, id);
});

test('the 일반 조합 needs general gear in its three slots', () => {
  const eq = { head: 'g_adventurer_head_1', shoes: 'g_adventurer_shoes_3', weapon: 'g_adventurer_weapon_5' };
  assert.deepEqual(combosOn('protagonist', eq), ['n']);
});

test('a second combo is refused: putting on the piece that completes it is a clash', () => {
  const eq = DUSK(['head', 'top', 'bottom', 'ring', 'shoes']);
  assert.ok(comboClash('protagonist', eq, 'weapon', 'set_dusk_weapon'));
  assert.equal(comboClash('protagonist', DUSK(['ring', 'shoes']), 'weapon', 'set_dusk_weapon'), null);
});

test('a combo changes HP and two skills (one for 일반)', () => {
  const base = kitOf('rowena', null), a = kitOf('rowena', 'a'), n = kitOf('rowena', 'n');
  assert.equal(base.hp, 18); assert.equal(a.hp, 19);
  assert.equal(base.skills.filter((id, i) => a.skills[i] !== id).length, 2);
  assert.equal(base.skills.filter((id, i) => n.skills[i] !== id).length, 1);
});

test('decks: 40 cards, ally cap, three copies, only the champion\'s tribes and class', () => {
  const size = DUEL_TUNE.deck_size.value;
  const deck = defaultDeck('protagonist', null);
  assert.equal(deck.length, size);
  assert.deepEqual(deckProblems('protagonist', null, deck), []);
  assert.ok(deckProblems('protagonist', null, deck.slice(1)).length > 0);
  const four = [...Array(4).fill('pip'), ...deck.slice(4)];
  assert.ok(deckProblems('protagonist', null, four).some((p) => p.includes('최대 3장')));
  const pool = new Set(cardPool('merlin'));
  assert.ok(pool.has('niko') && pool.has('rail') && !pool.has('rat') && !pool.has('furnace'));
});

test('combo deck rules are checked: β 아서 needs 12 machines and no heroes', () => {
  const deck = defaultDeck('protagonist', 'b');
  assert.deepEqual(deckProblems('protagonist', 'b', deck), []);
  assert.ok(deckProblems('protagonist', 'b', defaultDeck('protagonist', null)).length > 0);
});

test('enemies become a foe champion and ally cards from their own numbers', () => {
  const thug = { id: 'tA', name: '패거리', hp: 240, pattern: [{ dmg: 50 }, { dmg: 80 }], human: true };
  const runt = { id: 'tB', name: '꼬마', hp: 120, pattern: [{ dmg: 20, hits: 2 }] };
  const side = foeSide([runt, thug], { act: 0 });
  assert.equal(side.name, '패거리');
  assert.equal(side.deck.length, DUEL_TUNE.deck_size.value + 5);
  const c = DEFS[foeCard('tB', runt)];
  assert.equal(c.per, '도전');
  assert.ok(side.hp >= DUEL_TUNE.foe_hp_min.value && side.hp <= DUEL_TUNE.foe_hp_max.value);
});

test('the battle mode setting picks the scene: duel by default, the old battle on 이전', () => {
  assert.equal(battleSceneFor({ settings: {} }), 'duel');
  assert.equal(battleSceneFor({ settings: { battleMode: 'classic' } }), 'battle');
});

test('every champion and combo gets a default deck that meets its own rule', () => {
  const broken = [];
  for (const id of Object.keys(CHAMPS)) {
    for (const k of [null, 'a', 'b', 'g', 'n']) {
      const p = deckProblems(id, k, defaultDeck(id, k));
      if (p.length) broken.push(`${id}/${k}: ${p.join(', ')}`);
    }
  }
  assert.deepEqual(broken, []);
});

// duel-scrolls.md "어그로 뽑기": one 1-cost draw scroll per class, each with its own condition
const AGGRO = [['protagonist', 'g'], ['rowena', 'b'], ['lancelot', 'b'], ['tilda', 'b'], ['gareth', 'a'], ['galahad', 'b'], ['mordred', 'b']];
const DRAW_CASES = { // id -> [side where the condition is off, side where it is on]
  radio: [{ field: [{ per: '평범함' }] }, { field: [{ per: '급함' }] }],
  shorthand: [{ scrollsTurn: 0 }, { scrollsTurn: 1 }],
  cheer: [{ killsTurn: 0 }, { killsTurn: 1 }],
  herald: [{ field: [{}], other: { field: [{}] } }, { field: [{}, {}], other: { field: [{}] } }],
  grace: [{ healedTurn: 0 }, { healedTurn: 3 }],
  combo: [{ cardsTurn: 2 }, { cardsTurn: 3 }],
};

test('each class has one aggro draw scroll that draws 1, or 2 when its own condition holds', () => {
  const ids = Object.values(DEFS).filter((d) => d.aggroDraw);
  assert.deepEqual(ids.map((d) => d.cls).sort(), ['격투가', '기사', '도적', '마법사', '모험가', '사제']);
  const keep = E.draw;
  try {
    E.draw = (s, n) => { s.drawn = n; };
    for (const [id, sides] of Object.entries(DRAW_CASES)) {
      const got = sides.map((x) => { const s = { field: [], other: { field: [] }, P: {}, ...x }; DEFS[id].play({ s }); return s.drawn; });
      assert.deepEqual(got, [1, 2], id);
    }
  } finally { E.draw = keep; }
});

test('every class aggro combo puts its class draw scroll in the default deck', () => {
  for (const [c, k] of AGGRO) {
    const d = defaultDeck(c, k), mine = Object.values(DEFS).find((x) => x.aggroDraw && x.cls === CHAMPS[c].cls);
    assert.ok(d.includes(mine.id), `${c}/${k}`);
  }
});
