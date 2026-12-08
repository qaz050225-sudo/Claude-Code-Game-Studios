import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseScenario, parseLine, parseTags, unescapeMd } from '../../../src/story/parser.js';
import { parseDirection, parseCg, parseBackground } from '../../../src/story/directions.js';

const md = readFileSync(new URL('../../../assets/story/scenario.md', import.meta.url), 'utf8');
const stages = parseScenario(md);
const byId = Object.fromEntries(stages.map((s) => [s.id, s]));

test('scenario parses every stage of acts 0 to 3 in order', () => {
  const act2 = Array.from({ length: 21 }, (_, i) => `2-${i + 1}`);
  const act3 = Array.from({ length: 25 }, (_, i) => `3-${i + 1}`);
  assert.deepEqual(stages.map((s) => s.id), ['0-1', '0-2', '0-3', '0-4', '0-5', '0-6', '0-7', '1-1', '1-2', '1-3', '1-4', '1-5', '1-6', '1-7', '1-8', '1-9', '1-10', '1-11', '1-12', '1-13', '1-14', '1-15', ...act2, ...act3]);
  assert.equal(byId['0-1'].title, '카멜롯으로 가는 길');
  assert.equal(byId['0-2'].title, '첫 임무');
});

test('stage two merges pre and post battle around one battle', () => {
  const s = byId['0-2'];
  const battles = s.commands.filter((c) => c.type === 'battle');
  assert.equal(battles.length, 1);
  assert.equal(s.hasBattle, true);
  const i = s.commands.indexOf(battles[0]);
  assert.ok(i > 10 && i < s.commands.length - 10, 'battle sits between the two halves');
});

test('stages three to six each merge two halves around one battle', () => {
  for (const id of ['0-3', '0-4', '0-5', '0-6']) {
    const battles = byId[id].commands.filter((c) => c.type === 'battle');
    assert.equal(battles.length, 1, id);
    assert.ok(byId[id].notes.length >= 1, `${id} has a writer note`);
  }
});

test('stage one has no battle and ends with blackout', () => {
  const s = byId['0-1'];
  assert.equal(s.hasBattle, false);
  const last = s.commands.at(-1);
  assert.equal(last.type, 'direction');
  assert.ok(parseDirection(last.text).end);
});

test('writer notes are not played', () => {
  const played = stages.flatMap((s) => s.commands.map((c) => c.text || ''));
  assert.ok(!played.some((t) => t.includes('전투 없이 스토리만 진행해요')));
  assert.ok(!played.some((t) => t.includes('튜토리얼 안내는 나모가')));
  assert.ok(byId['0-1'].notes.length >= 1);
});

test('first stage opens with background then se', () => {
  const [a, b] = byId['0-1'].commands;
  assert.deepEqual([a.type, a.text], ['bg', '검은 화면']);
  assert.deepEqual([b.type, b.text], ['se', '증기기관 소리, 멀리서 울리는 기적']);
});

test('dialogue line with expression parses name expr text', () => {
  assert.deepEqual(parseLine('**가 팀장 (피곤)** 「……신입이군.」'),
    { type: 'say', name: '가 팀장', expr: '피곤', text: '……신입이군.' });
});

test('dialogue line without expression has null expr', () => {
  const l = parseLine('**???** 「……열려 있다.」');
  assert.equal(l.name, '???');
  assert.equal(l.expr, null);
});

test('narration is not a dialogue line', () => {
  assert.equal(parseLine('창밖으로 들판이 지나간다.'), null);
});

test('escaped tags split into multiple commands', () => {
  const tags = parseTags('**\\[배경\\]** 시장 뒷골목 · 밤 **\\[BGM\\]** 긴장감 (낮게 깔리는 현악)');
  assert.deepEqual(tags.map((t) => [t.type, t.text]),
    [['bg', '시장 뒷골목 · 밤'], ['bgm', '긴장감 (낮게 깔리는 현악)']]);
});

test('unescape removes markdown escapes', () => {
  assert.equal(unescapeMd('1\\~2스테이지 **굵게**'), '1~2스테이지 굵게');
});

test('direction keywords map to actions', () => {
  assert.equal(parseDirection('침묵 2초').wait, 2);
  assert.equal(parseDirection('화면이 붉게 번쩍이고 크게 흔들림').flash, 'red');
  assert.equal(parseDirection('화면이 붉게 번쩍이고 크게 흔들림').shake, 2);
  assert.equal(parseDirection('가레스 등장 (불쑥) · 이름 표시').banner, '가레스');
  assert.equal(parseDirection('암전 — 7스테이지 끝').end, true);
});

test('cg document splits title and lines', () => {
  const cg = parseCg('발령장 클로즈업 — 「발령지: 카멜롯 / 소속: 도시 단속반 황혼 제1단속팀」');
  assert.equal(cg.title, '발령장 클로즈업');
  assert.deepEqual(cg.lines, ['발령지: 카멜롯', '소속: 도시 단속반 황혼 제1단속팀']);
});

test('background time of day', () => {
  assert.equal(parseBackground('카멜롯 역 승강장 · 해 질 무렵').time, 'dusk');
  assert.equal(parseBackground('증기기관차 객실 · 오후').time, 'day');
  assert.equal(parseBackground('공터 · 밤').time, 'night');
});

test('background keeps the full text so keywords after the dot still pick the place', () => {
  const bg = parseBackground('원탁 본거지 · 어두운 지하실');
  assert.equal(bg.place, '원탁 본거지');
  assert.ok(bg.raw.includes('지하실'));
});
