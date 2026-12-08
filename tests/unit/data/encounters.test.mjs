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

test('every encounter names enemies that exist and builds a 20 + 20 battle', () => {
  for (const [id, enc] of Object.entries(ENCOUNTERS)) {
    for (const e of [...enc.enemies, ...(enc.reinforce || []).map((r) => r.enemy)]) assert.ok(ENEMIES[e], `${id} ${e}`);
    const opt = buildEncounter(id);
    assert.equal(opt.skillDeck.length, 20, id);
    assert.equal(opt.scrollDeck.length, 20, id);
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

test('the player deck is used as it is, with no story people forced in', () => {
  const deck = [...STARTER_SCROLLS];
  const out = scrollDeckFor(ENCOUNTERS['0-3'], deck);
  assert.deepEqual(out, deck);
  assert.ok(!out.some((id) => getScroll(id).name === '나모'));
});

test('a guest fighter keeps the scripted tutorial deck', () => {
  const mine = Array(15).fill(STARTER_SCROLLS[0]);
  assert.deepEqual(scrollDeckFor(ENCOUNTERS['0-2'], mine), ENCOUNTERS['0-2'].scrolls);
});

test('a deck of the wrong size falls back to the encounter deck', () => {
  assert.equal(scrollDeckFor(ENCOUNTERS['0-4'], ['x']).length, 20);
});

test('act 2: 21 stages, every battle line has an encounter, mid-boss at 12 and gatekeeper boss at 20', async () => {
  const { readFileSync } = await import('node:fs');
  const { parseScenario } = await import('../../../src/story/parser.js');
  const { ENCOUNTERS, ENEMIES } = await import('../../../src/data/encounters.js');
  const act2 = parseScenario(readFileSync(new URL('../../../assets/story/scenario.md', import.meta.url), 'utf8')).filter((s) => s.act === 2);
  assert.equal(act2.length, 21);
  for (const s of act2) assert.equal(!!ENCOUNTERS[s.id], s.hasBattle, `${s.id} battle and encounter agree`);
  const talk = (s) => s.commands.filter((c) => c.type === 'say' || c.type === 'narration').length;
  assert.ok(act2.some((s) => s.hasBattle && talk(s) === 0), 'some stages are battle only');
  assert.ok(act2.some((s) => s.hasBattle && talk(s) > 0), 'some stages have story and battle');
  assert.equal(ENCOUNTERS['2-12'].enemies[0], 'daLead');
  assert.ok(ENEMIES.daLead.phase2, 'the third team leader has a second phase');
  assert.equal(ENCOUNTERS['2-20'].enemies[0], 'carados');
  assert.equal(ENEMIES.carados.title, '카얼리온 정문의 문지기');
  assert.ok(!act2.some((s) => s.title.includes('공터')), 'no 공터 question scene');
});

test('act 3: 25 stages, story-only ends, mid-bosses at 9 and 17 and the vice-leader boss at 24', () => {
  const act3 = stages.filter((s) => s.act === 3);
  assert.equal(act3.length, 25);
  for (const s of act3) assert.equal(!!ENCOUNTERS[s.id], s.hasBattle, `${s.id} battle and encounter agree`);
  for (const id of ['3-1', '3-2', '3-25']) assert.equal(act3.find((s) => s.id === id).hasBattle, false, `${id} is story only`);
  for (const s of act3.slice(2, 24)) assert.ok(s.hasBattle, `${s.id} has a battle`);
  const talk = (s) => s.commands.filter((c) => c.type === 'say' || c.type === 'narration').length;
  assert.ok(act3.some((s) => s.hasBattle && talk(s) === 0), 'some stages are battle only');
  assert.ok(act3.some((s) => s.hasBattle && talk(s) > 0), 'some stages have story and battle');
  for (const [id, boss] of [['3-9', 'hook'], ['3-17', 'flesh'], ['3-24', 'turquine']]) {
    assert.deepEqual(ENCOUNTERS[id].enemies, [boss], `${id} is a lone boss`);
    assert.ok(ENEMIES[boss].phase2, `${boss} has a second phase`);
  }
  assert.equal(ENCOUNTERS['3-24'].hero, 'protagonist', 'the chosen fighter takes on 터퀸 경');
  for (const id of Object.keys(ENCOUNTERS).filter((k) => k.startsWith('3-'))) assert.ok(buildEncounter(id), id);
});
