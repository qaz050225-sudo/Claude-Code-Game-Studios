// Story battles: every stage with a battle command has an encounter that can be built.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ENCOUNTERS, ENEMIES, buildEncounter, scrollDeckFor, STARTER_SCROLLS } from '../../../src/data/encounters.js';
import { getScroll } from '../../../src/data/scrolls.js';
import { parseScenario } from '../../../src/story/parser.js';

const stages = parseScenario(readFileSync(new URL('../../../assets/story/scenario.md', import.meta.url), 'utf8'));

test('every stage with a battle has an encounter', () => {
  for (const s of stages.filter((x) => x.hasBattle)) assert.ok(ENCOUNTERS[s.id], s.id);
});

test('every encounter names enemies that exist and builds a 15 + 15 battle', () => {
  for (const [id, enc] of Object.entries(ENCOUNTERS)) {
    for (const e of [...enc.enemies, ...(enc.reinforce || []).map((r) => r.enemy)]) assert.ok(ENEMIES[e], `${id} ${e}`);
    const opt = buildEncounter(id);
    assert.equal(opt.skillDeck.length, 15, id);
    assert.equal(opt.scrollDeck.length, 15, id);
  }
});

test('stages three to six bring disillusion, stun and erosion threats in', () => {
  const statuses = (id) => ENCOUNTERS[id].enemies.flatMap((e) => ENEMIES[e].pattern).map((a) => a.status && a.status.s);
  assert.ok(statuses('0-3').includes('disillusion'));
  assert.ok(ENCOUNTERS['0-3'].enemies.every((e) => ENEMIES[e].human), 'gangs are human');
  assert.ok(!ENEMIES.mud.human, 'fomor are not');
  assert.ok(statuses('0-4').includes('stun'));
  assert.ok(statuses('0-5').includes('erosion'));
});

test('the player deck is used and the story companions are swapped in', () => {
  const deck = [...STARTER_SCROLLS];
  const out = scrollDeckFor(ENCOUNTERS['0-3'], deck);
  assert.equal(out.length, 15);
  assert.ok(out.some((id) => getScroll(id).name === '나모'));
  assert.deepEqual(out.slice(0, 10), deck.slice(0, 10));
});

test('a guest fighter keeps the scripted tutorial deck', () => {
  const mine = Array(15).fill(STARTER_SCROLLS[0]);
  assert.deepEqual(scrollDeckFor(ENCOUNTERS['0-2'], mine), ENCOUNTERS['0-2'].scrolls);
});

test('a deck of the wrong size falls back to the encounter deck', () => {
  assert.equal(scrollDeckFor(ENCOUNTERS['0-4'], ['x']).length, 15);
});
