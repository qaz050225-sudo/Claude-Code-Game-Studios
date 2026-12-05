import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, composeLoop, trackForBgm } from '../../../src/engine/music.js';

test('every track writes a loop with pad, bass and a lead', () => {
  for (const [id, t] of Object.entries(TRACKS)) {
    const loop = composeLoop(t);
    const voices = new Set(loop.events.map((e) => e.voice));
    assert.ok(voices.has('pad') && voices.has('bass'), id);
    assert.ok(voices.has('keys') || voices.has('bell'), `${id} has a lead`);
    assert.ok(loop.events.every((e) => e.beat >= 0 && e.beat < loop.beats), `${id} events inside the loop`);
  }
});

test('the same track writes the same tune every time', () => {
  assert.deepEqual(composeLoop(TRACKS.dusk), composeLoop(TRACKS.dusk));
});

test('melody notes stay inside the track range', () => {
  for (const id of ['dusk', 'roundtable', 'avalon', 'tension']) {
    const t = TRACKS[id];
    for (const e of composeLoop(t).events.filter((x) => x.voice === 'keys' || x.voice === 'bell')) {
      assert.ok(e.midi >= t.range[0] && e.midi <= t.range[1], `${id} ${e.midi}`);
    }
  }
});

test('battle tracks have drums, quiet ones do not', () => {
  assert.ok(composeLoop(TRACKS.battle).events.some((e) => e.voice === 'drum'));
  assert.ok(composeLoop(TRACKS.boss).events.some((e) => e.voice === 'drum'));
  assert.ok(!composeLoop(TRACKS.dusk).events.some((e) => e.voice === 'drum'));
});

test('story bgm lines pick a track by keyword', () => {
  assert.equal(trackForBgm('아발론의 낮은 울림'), 'avalon');
  assert.equal(trackForBgm('원탁 · 조용한 피아노'), 'roundtable');
  assert.equal(trackForBgm('긴장감'), 'tension');
  assert.equal(trackForBgm('정지'), null);
  assert.equal(trackForBgm('거리의 소음'), 'dusk');
});
