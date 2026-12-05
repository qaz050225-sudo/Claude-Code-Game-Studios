// Story sound cues: which foley a [SE] line plays and which bed a [BGM] line picks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { seRecipes } from '../../../src/engine/foley.js';
import { bedFor, BEDS, SOUNDS } from '../../../src/engine/sound.js';

test('SE lines map to foley recipes', () => {
  assert.deepEqual(seRecipes('멀리서 떨어지는 물방울 소리'), ['drip']);
  assert.deepEqual(seRecipes('쇠사슬이 끌리는 소리'), ['chain']);
  assert.deepEqual(seRecipes('채찍 소리'), ['whip']);
  assert.deepEqual(seRecipes('술집에서 새어 나오는 노랫소리'), []);
});

test('every recipe a cue or a game sound names exists', () => {
  // read the recipe table from the source: building it needs a real AudioContext
  const src = readFileSync(new URL('../../../src/engine/foley.js', import.meta.url), 'utf8');
  const defined = new Set([...src.matchAll(/^\s{4}(\w+): \(w, g/gm)].map((m) => m[1]));
  for (const list of Object.values(SOUNDS)) for (const s of list) assert.ok(defined.has(s.r), `missing recipe ${s.r}`);
  for (const b of BEDS) if (b.ev) assert.ok(defined.has(b.ev), `missing bed event ${b.ev}`);
});

test('BGM lines pick a bed, and 정지 stops it', () => {
  assert.equal(bedFor('아발론 (바닥에 깔리는 저음)').k, '아발론');
  assert.equal(bedFor('기록실 (조용한 시계 소리)').k, '기록실');
  assert.equal(bedFor('정지'), null);
  assert.equal(bedFor('처음 듣는 곡').k, '');
});
