// Taste-skill type scale: a few sizes on the pixel fonts' own grids, nothing in between.
// Galmuri9 is drawn at 10, Galmuri11 at 12; 16, 24 and 48 are the heading steps.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { TYPE } from '../../../src/engine/draw.js';

const ROOT = new URL('../../../src/', import.meta.url).pathname;
const DIRS = ['scenes', 'ui', 'engine'];
const files = DIRS.flatMap((d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith('.js')).map((f) => path.join(ROOT, d, f)));

test('the type scale is five steps, each at least 1.2x the one below', () => {
  const steps = Object.values(TYPE).sort((a, b) => a - b);
  assert.equal(steps.length, 5);
  for (let i = 1; i < steps.length; i++) assert.ok(steps[i] / steps[i - 1] >= 1.2, `${steps[i - 1]} → ${steps[i]}`);
});

test('every text size in the interface is a step of the scale', () => {
  const allowed = new Set(Object.values(TYPE));
  const off = [];
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/size: ?(\d+)/g)) if (!allowed.has(Number(m[1]))) off.push(`${path.basename(f)}: ${m[0]}`);
  }
  assert.deepEqual(off, []);
});
