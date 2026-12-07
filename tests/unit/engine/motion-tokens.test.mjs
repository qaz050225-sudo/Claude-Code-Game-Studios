// One easing curve and a few durations; numbers that change roll to their exact value.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EASE, DUR, tween, roll } from '../../../src/engine/motion.js';

test('the easing curve starts at 0, ends at 1 and never goes back', () => {
  assert.equal(EASE(0), 0);
  assert.equal(EASE(1), 1);
  let last = 0;
  for (let k = 0; k <= 1; k += 0.05) { const v = EASE(k); assert.ok(v >= last); last = v; }
});

test('durations are short feedback, a little longer for things that enter', () => {
  assert.ok(DUR.press < DUR.ui && DUR.ui < DUR.enter && DUR.enter <= DUR.roll);
  assert.ok(DUR.press <= 0.12);
});

test('tween waits out its delay, then clamps to 0..1', () => {
  assert.equal(tween(0.1, 0.5, 0.2), 0);
  assert.equal(tween(5, 0.5, 0.2), 1);
  assert.ok(tween(0.45, 0.5, 0.2) > 0 && tween(0.45, 0.5, 0.2) < 1);
});

test('a rolled number is a whole number that lands exactly on its value', () => {
  assert.equal(roll(1234, 0, 0.9), 0);
  assert.equal(roll(1234, 0.9, 0.9), 1234);
  assert.equal(roll(1234, 9, 0.9), 1234);
  const mid = roll(1234, 0.3, 0.9);
  assert.ok(Number.isInteger(mid) && mid > 0 && mid < 1234);
});

test('a rolled number with a delay holds at 0 until it starts', () => {
  assert.equal(roll(50, 0.2, 0.9, 0.3), 0);
  assert.equal(roll(50, 1.2, 0.9, 0.3), 50);
});

test('the shared breath loops over DUR.loop in held steps', async () => {
  const { breath } = await import('../../../src/engine/motion.js');
  assert.equal(breath(0), 0);
  assert.equal(breath(DUR.loop / 2), 1);
  assert.equal(breath(DUR.loop), 0);
  for (let t = 0; t < DUR.loop; t += 0.05) assert.equal(breath(t) * 6, Math.round(breath(t) * 6));
});
