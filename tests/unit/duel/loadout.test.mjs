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

test('the card pool matches the design docs: 128 allies to deck, 91 scrolls', () => {
  const allies = Object.values(DEFS).filter((d) => d.kind === 'ally' && !d.token && !d.fused && !d.foe && !d.deck);
  const scrolls = Object.values(DEFS).filter((d) => d.kind === 'scroll' && !d.deck && !d.token);
  assert.equal(allies.length, 128);
  assert.equal(scrolls.length, 91);
});

test('every deck but 아서 α has 6 dedicated allies and 3 dedicated scrolls (design/gdd/duel-decks.md)', () => {
  const decks = {};
  for (const d of Object.values(DEFS)) if (d.deck && !d.token && !d.fused) { const k = decks[d.deck] = decks[d.deck] || { ally: 0, scroll: 0 }; if (k[d.kind] !== undefined) k[d.kind]++; }
  const want = Object.keys(CHAMPS).flatMap((c) => ['a', 'b', 'g', 'n'].filter((k) => !(c === 'protagonist' && k === 'a')).map((k) => `${c}.${k}`));
  assert.deepEqual(Object.keys(decks).sort(), want.sort());
  for (const [k, v] of Object.entries(decks)) assert.deepEqual(v, { ally: 6, scroll: 3 }, k);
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
  const four = [...Array(4).fill('n_kid'), ...deck.slice(4)];
  assert.ok(deckProblems('protagonist', null, four).some((p) => p.includes('최대 3장')));
  const pool = new Set(cardPool('merlin'));
  assert.ok(pool.has('niko') && pool.has('rail') && !pool.has('rat') && !pool.has('furnace'));
  // the user's neutral set (duel-neutral.md) replaced the old neutral allies and scrolls
  assert.ok(pool.has('n_kid') && pool.has('n_spark') && !pool.has('pip') && !pool.has('ember'));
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

// duel-scrolls.md "어그로 뽑기": a 1-cost draw scroll for 모험가, 도적 and 격투가, each with its own condition
const AGGRO = [['protagonist', 'g'], ['lancelot', 'b'], ['tilda', 'b'], ['mordred', 'b']];
const DRAW_CASES = { // id -> [side where the condition is off, side where it is on]
  radio: [{ field: [{ per: '평범함' }] }, { field: [{ per: '급함' }] }],
  cheer: [{ killsTurn: 0 }, { killsTurn: 1 }],
  combo: [{ cardsTurn: 2 }, { cardsTurn: 3 }],
};

test('모험가, 도적 and 격투가 each have one aggro draw scroll that draws 1, or 2 when its own condition holds', () => {
  const ids = Object.values(DEFS).filter((d) => d.aggroDraw);
  assert.deepEqual(ids.map((d) => d.cls).sort(), ['격투가', '도적', '모험가']);
  const keep = E.draw;
  try {
    E.draw = (s, n) => { s.drawn = n; };
    for (const [id, sides] of Object.entries(DRAW_CASES)) {
      const got = sides.map((x) => { const s = { field: [], other: { field: [] }, P: {}, ...x }; DEFS[id].play({ s }); return s.drawn; });
      assert.deepEqual(got, [1, 2], id);
    }
  } finally { E.draw = keep; }
});

test('the 모험가, 도적 and 격투가 aggro combos put their class draw scroll in the default deck', () => {
  for (const [c, k] of AGGRO) {
    const d = defaultDeck(c, k), mine = Object.values(DEFS).find((x) => x.aggroDraw && x.cls === CHAMPS[c].cls);
    assert.ok(d.includes(mine.id), `${c}/${k}`);
  }
});
