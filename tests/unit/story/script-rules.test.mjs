import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseScenario } from '../../../src/story/parser.js';
import { stageLabel, chapterName } from '../../../src/story/chapters.js';
import { isHero } from '../../../src/story/cast.js';

const stages = parseScenario(readFileSync(new URL('../../../assets/story/scenario.md', import.meta.url), 'utf8'));
const spoken = (s) => s.commands.filter((c) => c.type === 'say' || c.type === 'narration');

test('no line or narration mentions an act number', () => {
  const bad = [];
  for (const s of stages) for (const c of spoken(s)) if (/[0-9０-９]\s*막/.test(c.text)) bad.push(`${s.id}: ${c.text}`);
  assert.deepEqual(bad, []);
});

test('the player character is never called 주인공 in play', () => {
  const bad = [];
  for (const s of stages) for (const c of spoken(s)) if ((c.name || '').includes('주인공') || c.text.includes('주인공')) bad.push(`${s.id}: ${c.text}`);
  assert.deepEqual(bad, []);
});

test('the hero speaks as 당신 until Merlin names him 아서, and as 아서 after', () => {
  const order = stages.flatMap((s) => s.commands.filter((c) => c.type === 'say' && isHero(c.name)).map((c) => ({ id: s.id, name: c.name, text: c.text })));
  const first = order.findIndex((c) => c.name === '아서');
  assert.ok(first > 0, 'the name 아서 is used');
  assert.equal(order[first].id, '1-1', 'the naming happens at the Round Table');
  assert.ok(order.slice(0, first).every((c) => c.name === '당신'));
  assert.ok(order.slice(first).every((c) => c.name === '아서'));
  const naming = stages.find((s) => s.id === '1-1').commands.find((c) => c.type === 'say' && c.name === '멀린' && c.text.includes('아서라고 부를게요'));
  assert.ok(naming, 'Merlin gives the name');
});

test('screens label a stage by chapter name, not act number', () => {
  assert.equal(stageLabel({ act: 1, num: 3, title: '말 많은 길동무' }), '아발론으로 · 3 · 말 많은 길동무');
  assert.equal(chapterName(0), '범죄자의 도시');
  assert.equal(chapterName(9), '');
});
