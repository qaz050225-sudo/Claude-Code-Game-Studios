// Taste-skill grounds: overlays and floating panels use the palette's ground tokens
// (veil, scrim, cover, surface), never a one-off rgba typed into a scene.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PAL } from '../../../src/art/palette.js';

const ROOT = new URL('../../../src/', import.meta.url).pathname;
const files = ['scenes', 'ui', 'engine'].flatMap((d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith('.js')).map((f) => path.join(ROOT, d, f)));

test('the four ground tokens exist', () => {
  for (const k of ['veil', 'scrim', 'cover', 'surface']) assert.ok(PAL[k], k);
});

test('no scene types its own overlay or panel fill', () => {
  const off = [];
  const bad = /(fillStyle = |fill: )'rgba\((5,5,7|0,0,0|14,12,18|10,9,13),0\.(6|7|8|9)\d*\)'/g;
  for (const f of files) for (const m of fs.readFileSync(f, 'utf8').matchAll(bad)) off.push(`${path.basename(f)}: ${m[0]}`);
  assert.deepEqual(off, []);
});
