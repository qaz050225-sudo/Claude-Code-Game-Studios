// The gacha's turning 잔향석: computed facets, ordered dither, no randomness.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gemPixels, GEM, GEM_RAMP } from '../../../src/art/echo-gem.js';

test('a frame is the same picture every time and repeats after a sixth of a turn', () => {
  assert.deepEqual(gemPixels(3), gemPixels(3));
  assert.deepEqual(gemPixels(2), gemPixels(2 + GEM.frames));
});

test('the gem is lit: it uses at least four tones of the ramp, dithered between', () => {
  const tones = new Set(gemPixels(0).flat().filter((v) => v >= 0));
  assert.ok(tones.size >= 4, `tones ${[...tones]}`);
  for (const v of tones) assert.ok(v < GEM_RAMP.length);
});

test('the gem turns: neighbouring frames differ', () => {
  assert.notDeepEqual(gemPixels(0), gemPixels(1));
});

test('the gem fills a solid silhouette with no holes inside a row', () => {
  for (const row of gemPixels(5)) {
    const on = row.map((v) => v >= 0);
    const first = on.indexOf(true); const last = on.lastIndexOf(true);
    if (first < 0) continue;
    for (let i = first; i <= last; i++) assert.ok(on[i], 'no gaps between the first and last lit px');
  }
});
