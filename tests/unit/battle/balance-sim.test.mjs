// Balance lab (tools/balance-sim.mjs): the maths, determinism, and that its player wears the
// gear the encounter tuning assumes (without it every act-1 fight reads as unwinnable).
import test from 'node:test';
import assert from 'node:assert/strict';
import { wilson, playOut, fights } from '../../../tools/balance-sim.mjs';

test('wilson bounds hold the rate and stay inside 0..1', () => {
  assert.deepEqual(wilson(0, 0), [0, 1]);
  const [lo, hi] = wilson(10, 20);
  assert.ok(lo < 0.5 && hi > 0.5 && lo > 0 && hi < 1);
  assert.ok(wilson(20, 20)[1] > 0.999);
});

test('the same seed plays the same battle', () => {
  const f = fights().list.find((x) => x.name === '스토리 0-3');
  assert.deepEqual(playOut(f.opt, 'casual', 5), playOut(f.opt, 'casual', 5));
});

test('a geared story player wins an early act-1 fight', () => {
  const { list, save } = fights();
  const f = list.find((x) => x.name === '스토리 1-3');
  let won = 0;
  for (let s = 1; s <= 10; s++) won += playOut(f.opt, 'focused', s).won;
  assert.ok(won >= 8, `won ${won}/10`);
  assert.ok(Number.isInteger(save.account.level) && save.account.level > 1);
});

test('단속 is fought at its gate level, not the story end level', () => {
  const { list } = fights();
  const raid = list.find((x) => x.name.startsWith('단속') && x.name.endsWith('easy') && x.opt.hero);
  const last = list.filter((x) => x.name.startsWith('스토리') && x.opt.hero?.id === raid.opt.hero.id).pop();
  assert.ok(raid.level < last.level);
  assert.ok(raid.opt.hero.hp < last.opt.hero.hp, `${raid.opt.hero.hp} vs ${last.opt.hero.hp}`);
});
