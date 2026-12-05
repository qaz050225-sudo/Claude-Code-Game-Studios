// The two-phase gatekeeper: rising at 0 HP with less HP, a new pattern and two summons.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, aliveEnemies, playCard } from '../../../src/battle/engine.js';
import { buildEncounter, ENEMIES } from '../../../src/data/encounters.js';

const fresh = () => createBattle(buildEncounter('1-15'));
/** Empties an enemy through the engine's own card path: a free card that hits for 9999. */
function empty(b, e) {
  const card = { id: 't', name: 't', cost: 0, type: 'attack', effects: [{ t: 'dmg', v: 9999 }] };
  b.piles.skill.hand.unshift({ card });
  playCard(b, 'skill', 0, e.key);
}

test('phase two has less HP than phase one, four skills, three of them stronger', () => {
  const d = ENEMIES.lucius;
  assert.ok(d.phase2.hp < d.hp);
  // three blows and the fear roar that hits and frightens
  assert.equal(d.pattern.length, 4);
  assert.ok(d.pattern[3].dmg > 0 && d.pattern[3].status.s === 'fear');
  assert.equal(d.phase2.pattern.length, 4);
  for (let k = 0; k < 3; k++) assert.ok(d.phase2.pattern[k].dmg > d.pattern[k].dmg, `skill ${k} grows`);
  assert.equal(d.phase2.summon.length, 2);
});

test('the boss rises once with summons, and the battle is not won yet', () => {
  const b = fresh();
  const boss = b.enemies[0];
  empty(b, boss);
  assert.equal(boss.dead, false);
  assert.equal(boss.phased, true);
  assert.equal(boss.hp, boss.maxHp);
  assert.ok(boss.silhouette.broken);
  assert.equal(aliveEnemies(b).length, 3);
  assert.notEqual(b.phase, 'won');
  assert.ok(b.events.some((e) => e.type === 'phase'));
});

test('emptying phase two kills it for good', () => {
  const b = fresh();
  const boss = b.enemies[0];
  empty(b, boss);
  empty(b, boss);
  assert.equal(boss.dead, true);
  for (const e of aliveEnemies(b)) empty(b, e);
  assert.equal(b.phase, 'won');
});
