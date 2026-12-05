import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  initUnit, applyDebuff, applyBuff, tickUnit, unitMods, hitChance, afflictionStacks,
} from '../../../src/battle/afflictions.js';
import { BATTLE_RULES, DEBUFFS, BUFFS } from '../../../src/data/statuses.js';

// A bare battle and unit: afflictions only need rules, events and the acting unit.
const world = () => ({ rules: { ...BATTLE_RULES }, events: [], actor: null });
const unit = (hp = 1000) => initUnit({ hp, maxHp: hp, statuses: {} }, 'u');
const near = (a, b) => Math.abs(a - b) < 1e-9;

test('disillusion lowers max hp three percent a stack', () => {
  const b = world(); const u = unit();
  applyDebuff(b, u, 'disillusion', 2);
  assert.equal(u.maxHp, 940);
  assert.equal(u.hp, 940);
});

test('reaching max stacks manifests, wipes the stacks and halves max hp for three turns', () => {
  const b = world(); const u = unit();
  applyDebuff(b, u, 'regret', 2);
  applyDebuff(b, u, 'disillusion', DEBUFFS.disillusion.max);
  assert.equal(u.manifest.s, 'disillusion');
  assert.equal(u.debuffs.length, 0, 'every stack wiped');
  assert.equal(u.maxHp, 500);
  for (let t = 0; t < BATTLE_RULES.manifestTurns; t++) tickUnit(b, u);
  assert.equal(u.manifest, null);
  assert.equal(u.maxHp, 1000);
  assert.equal(u.hp, 500, 'lost hp does not come back');
});

test('no debuff lands while a manifestation holds', () => {
  const b = world(); const u = unit();
  applyDebuff(b, u, 'regret', 5);
  assert.equal(applyDebuff(b, u, 'despair', 1), false);
  assert.equal(afflictionStacks(u, 'despair'), 0);
});

test('a third debuff kind pushes out the oldest', () => {
  const b = world(); const u = unit();
  applyDebuff(b, u, 'regret', 1);
  applyDebuff(b, u, 'despair', 1);
  applyDebuff(b, u, 'disillusion', 1);
  assert.deepEqual(u.debuffs.map((d) => d.s), ['despair', 'disillusion']);
});

test('a new stack refreshes the debuff back to three turns', () => {
  const b = world(); const u = unit();
  applyDebuff(b, u, 'despair', 1);
  tickUnit(b, u); tickUnit(b, u);
  assert.equal(u.debuffs[0].turns, 1);
  applyDebuff(b, u, 'despair', 1);
  assert.equal(u.debuffs[0].turns, BATTLE_RULES.debuffTurns);
  assert.ok(near(hitChance(b, u), 0.94));
});

test('fear does nothing alone, shows its five stack stage, and turns full at ten', () => {
  const b = world(); const u = unit();
  applyDebuff(b, u, 'fear', 4);
  assert.deepEqual(unitMods(u), { atk: 0, taken: 0, hit: 0, maxHp: 0 });
  applyDebuff(b, u, 'fear', 1);
  assert.equal(u.manifest.s, 'fear5');
  assert.equal(u.manifest.turns, DEBUFFS.fear.early.turns);
  assert.ok(near(unitMods(u).atk, -0.05) && near(unitMods(u).hit, -0.1));
  assert.equal(applyDebuff(b, u, 'regret', 1), false, 'others blocked during fear5');
  applyDebuff(b, u, 'fear', 5);
  assert.equal(u.manifest.s, 'fear');
  assert.equal(u.manifest.turns, BATTLE_RULES.manifestTurns);
  assert.equal(u.maxHp, 750);
  assert.ok(near(unitMods(u).atk, -0.15));
});

test('joy gives three percent more at five stacks', () => {
  const b = world(); const u = unit();
  applyBuff(b, u, 'joy', 4);
  assert.ok(near(unitMods(u).atk, 0.04));
  applyBuff(b, u, 'joy', 3);
  assert.equal(afflictionStacks(u, 'joy'), BUFFS.joy.max);
  assert.ok(near(unitMods(u).atk, 0.08));
});

test('scent at two stacks cuts damage taken by seven and a half percent', () => {
  const b = world(); const u = unit();
  applyBuff(b, u, 'scent', 2);
  assert.ok(near(unitMods(u).taken, -0.075));
});

test('eclipse heals per stack, and at three cleanses every debuff and is used up', () => {
  const b = world(); const u = unit();
  u.hp = 500;
  applyDebuff(b, u, 'regret', 2);
  applyBuff(b, u, 'eclipse', 2);
  assert.equal(u.hp, 540);
  applyBuff(b, u, 'eclipse', 1);
  assert.equal(u.hp, 560 + 100);
  assert.equal(u.debuffs.length, 0);
  assert.equal(u.buffs.eclipse, undefined);
});

test('rise heals and grows max hp per stack, more at ten, with five percent attack', () => {
  const b = world(); const u = unit();
  applyBuff(b, u, 'rise', 3);
  assert.equal(u.maxHp, 1060);
  assert.equal(u.hp, 1060);
  applyBuff(b, u, 'rise', 7);
  assert.equal(u.maxHp, 1000 + 200 + 100);
  assert.ok(near(unitMods(u).atk, 0.05));
});

test('buffs last five own turns and a new stack refreshes them', () => {
  const b = world(); const u = unit();
  applyBuff(b, u, 'joy', 1);
  for (let t = 0; t < 4; t++) tickUnit(b, u);
  applyBuff(b, u, 'joy', 1);
  for (let t = 0; t < 4; t++) tickUnit(b, u);
  assert.equal(afflictionStacks(u, 'joy'), 2);
  tickUnit(b, u);
  assert.equal(afflictionStacks(u, 'joy'), 0);
});

test('what a unit puts on itself in its own turn skips that turn tick', () => {
  const b = world(); const u = unit();
  b.actor = u;
  applyBuff(b, u, 'joy', 1);
  tickUnit(b, u);
  assert.equal(u.buffs.joy.turns, BATTLE_RULES.buffTurns);
});
