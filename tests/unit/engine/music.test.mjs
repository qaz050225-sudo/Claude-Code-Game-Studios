import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trackForBgm } from '../../../src/engine/music.js';

test('every story bgm line plays the story piece; 정지 and 무음 are silence', () => {
  assert.equal(trackForBgm('아발론 (바닥에 깔리는 저음)'), 'story');
  assert.equal(trackForBgm('원탁의 테마 (조금 밝아진 곡)'), 'story');
  assert.equal(trackForBgm('긴장감 (낮게 깔리는 현악)'), 'story');
  assert.equal(trackForBgm('정지'), null);
  assert.equal(trackForBgm('무음'), null);
});

test('recorded tracks point at files that ship in assets/music', async () => {
  const { FILE_TRACKS } = await import('../../../src/engine/music.js');
  const { existsSync } = await import('node:fs');
  for (const [id, t] of Object.entries(FILE_TRACKS)) assert.ok(existsSync(`assets/${t.src}`), `${id} ${t.src}`);
  for (const id of ['menu', 'story', 'battle', 'boss', 'lucius1', 'lucius2']) assert.ok(FILE_TRACKS[id], id);
});

test('Lucius Tiberius has his own piece per phase; other fights fall back', async () => {
  const { battleTrack } = await import('../../../src/engine/music.js');
  assert.equal(battleTrack(['lucius'], true), 'lucius1');
  assert.equal(battleTrack([{ id: 'lucius', phased: false }], true), 'lucius1');
  assert.equal(battleTrack([{ id: 'lucius', phased: true }], true), 'lucius2');
  assert.equal(battleTrack([{ id: 'thug' }], false), 'battle');
  assert.equal(battleTrack([{ id: 'overseer' }], true), 'boss');
});

test('recorded tracks rest 2.5 s between play-throughs', async () => {
  const { LOOP_GAP } = await import('../../../src/engine/music.js');
  assert.equal(LOOP_GAP, 2.5);
});
