import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGE_REWARDS, ownedScrolls, validateDeck, activeDeck, DECK_RULES } from '../../../src/data/collection.js';
import { STARTER_SCROLLS } from '../../../src/data/encounters.js';

const save = (cleared = {}, deck = null) => ({ progress: { cleared }, deck });

test('a fresh save owns exactly the starter deck', () => {
  assert.deepEqual([...ownedScrolls(save())].sort(), [...new Set(STARTER_SCROLLS)].sort());
});

test('clearing a stage adds its rewards', () => {
  const owned = ownedScrolls(save({ '0-1': true }));
  for (const id of STAGE_REWARDS['0-1']) assert.ok(owned.includes(id));
  assert.equal(owned.length, new Set(STARTER_SCROLLS).size + STAGE_REWARDS['0-1'].length);
});

test('acts 0 and 1 hand out three new cards a stage, act 2 one, and no card twice', () => {
  const seen = new Set();
  for (const [stage, ids] of Object.entries(STAGE_REWARDS)) {
    assert.equal(ids.length, stage.startsWith('2-') ? 1 : 3, stage);
    for (const id of ids) {
      assert.ok(!STARTER_SCROLLS.includes(id), `${stage} rewards a starter card`);
      assert.ok(!seen.has(id), `${stage} hands out ${id} again`);
      seen.add(id);
    }
  }
});

test('a scroll deck is 20 cards and the starter deck has 20', () => {
  assert.equal(DECK_RULES.size, 20);
  assert.equal(STARTER_SCROLLS.length, 20);
});

test('an old 15-card saved deck is kept and topped up to 20 (regression: the 15→20 change)', () => {
  const old = [...new Set(STARTER_SCROLLS)].slice(0, 15);
  const d = activeDeck(save({}, old));
  assert.equal(d.length, 20);
  assert.deepEqual(d.slice(0, 15), old);
  assert.equal(validateDeck(d, ownedScrolls(save())).ok, true);
});

test('the starter deck is legal', () => {
  assert.equal(validateDeck(STARTER_SCROLLS, ownedScrolls(save())).ok, true);
});

test('deck rules: size, copies, ownership', () => {
  const owned = ownedScrolls(save());
  const u = [...new Set(STARTER_SCROLLS)];
  assert.equal(validateDeck(STARTER_SCROLLS.slice(0, 19), owned).ok, false);
  const three = [...u.slice(0, 17), u[0], u[0], u[1]];
  assert.match(validateDeck(three, owned).reason, new RegExp(`${DECK_RULES.maxCopies}장`));
  const foreign = [...STARTER_SCROLLS.slice(0, 19), STAGE_REWARDS['0-6'][0]];
  assert.equal(validateDeck(foreign, owned).ok, false);
  assert.equal(validateDeck(foreign, ownedScrolls(save({ '0-6': true }))).ok, true);
});

test('an illegal saved deck falls back to the starter', () => {
  assert.deepEqual(activeDeck(save({}, ['nope'])), STARTER_SCROLLS);
  const u = [...new Set(STARTER_SCROLLS)];
  const two = [...u.slice(0, 15), u[0], u[1], u[2], u[3], u[4]];
  assert.deepEqual(activeDeck(save({}, two)), two);
});
