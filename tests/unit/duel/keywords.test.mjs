// Ally keywords 수호, 도박꾼 and 반격 (design/gdd/duel.md 3.7), run on the real duel rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import './headless.mjs';
import { DEFS, E } from '../../../src/duel/cards.js';
import { sideFor } from '../../../src/duel/loadout.js';
const { duel } = await import('../../../src/duel/core.js');

/** A fresh duel with both fields empty and no champion hooks in the way. */
function fresh(seed = 1) {
  duel.start({ seed, me: sideFor({}, 'protagonist', {}), foe: sideFor({}, 'merlin', {}) }, { volume: () => 0 });
  const st = E.state();
  for (const s of [st.me, st.foe]) { s.field = []; s.P = {}; }
  return st;
}

test('수호 takes the damage meant for the ally on its right', () => {
  const { me } = fresh();
  const guard = E.summon(me, 'loren'), right = E.summon(me, 'tobi');
  const took = E.hitAlly(right, 2);
  assert.equal(took, 2);
  assert.equal(right.hp, DEFS.tobi.hp);
  assert.equal(guard.hp, DEFS.loren.hp - 2);
});

test('수호 does not cover the ally on its left', () => {
  const { me } = fresh();
  const left = E.summon(me, 'tobi'), guard = E.summon(me, 'loren');
  E.hitAlly(left, 1);
  assert.equal(left.hp, DEFS.tobi.hp - 1);
  assert.equal(guard.hp, DEFS.loren.hp);
});

test('반격 sends the damage it took back to the attacking ally', () => {
  const { me, foe } = fresh();
  const counter = E.summon(foe, 'en'), striker = E.summon(me, 'pell');
  E.attack(striker, counter);
  assert.equal(counter.hp, DEFS.en.hp - DEFS.pell.atk);
  assert.equal(striker.hp, DEFS.pell.hp - DEFS.pell.atk);
});

test('an ally without 반격 hits back nothing', () => {
  const { me, foe } = fresh();
  const plain = E.summon(foe, 'tobi'), striker = E.summon(me, 'pell');
  E.attack(striker, plain);
  assert.equal(striker.hp, DEFS.pell.hp);
});

test('도박꾼 gains +1 attack or +1 health for every card its side draws', () => {
  const { me } = fresh(7);
  const g = E.summon(me, 'liz');
  E.draw(me, 3);
  assert.equal((g.atk - DEFS.liz.atk) + (g.hp - DEFS.liz.hp), 3);
  assert.equal(g.max, g.hp);
});
