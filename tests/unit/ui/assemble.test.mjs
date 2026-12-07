// The chapter card's letters land exactly in place, in order, without randomness.
import test from 'node:test';
import assert from 'node:assert/strict';
import { glyphState, assembleTime, ASSEMBLE } from '../../../src/ui/assemble.js';

test('every glyph starts scattered and dim, and lands in place at full alpha', () => {
  for (let i = 0; i < 8; i++) {
    const s = glyphState(i, i * ASSEMBLE.stagger);
    assert.equal(s.a, 0);
    assert.ok(s.dx !== 0 || s.dy !== 0, `glyph ${i} starts away from its place`);
    assert.deepEqual(glyphState(i, assembleTime(8)), { dx: 0, dy: 0, a: 1 });
  }
});

test('glyphs land one after another', () => {
  const t = ASSEMBLE.stagger * 3;
  assert.ok(glyphState(0, t).a > glyphState(2, t).a);
});

test('offsets are whole pixels and the same every run', () => {
  const a = glyphState(3, 0.3); const b = glyphState(3, 0.3);
  assert.deepEqual(a, b);
  assert.ok(Number.isInteger(a.dx) && Number.isInteger(a.dy));
});
