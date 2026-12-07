// 화면 흔들림 off: a startled bust holds still (the setting's hint promises no shaking).
import test from 'node:test';
import assert from 'node:assert/strict';
import { exprMotion } from '../../../src/scenes/dialogue.js';

test('a startled bust jitters with shaking on', () => {
  const moved = [0.05, 0.1, 0.15, 0.2].some((age) => exprMotion('당황', age).x !== 0);
  assert.ok(moved);
});

test('a startled bust holds still with shaking off', () => {
  for (const age of [0.05, 0.1, 0.15, 0.2]) assert.deepEqual(exprMotion('당황', age, true), { x: 0, y: 0 });
});
