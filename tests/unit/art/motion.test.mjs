import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attackStyle, attackLunge, ATTACK_FRAMES, IMPACT_FRAME } from '../../../src/art/silhouettes.js';
import { placeOf } from '../../../src/art/places.js';
import { CHARACTERS } from '../../../src/data/characters.js';
import { ALLIES } from '../../../src/data/allies.js';
import { ENEMIES } from '../../../src/data/encounters.js';

test('an attack is nine frames and lands on the impact frame', () => {
  assert.equal(ATTACK_FRAMES, 9);
  assert.ok(IMPACT_FRAME > 0 && IMPACT_FRAME < ATTACK_FRAMES - 1);
});

test('every silhouette has an attack style chosen by what it holds', () => {
  assert.equal(attackStyle({ acc: 'sword' }), 'slash');
  assert.equal(attackStyle({ acc: 'fists' }), 'punch');
  assert.equal(attackStyle({ acc: 'bow' }), 'shoot');
  assert.equal(attackStyle({ acc: 'staff' }), 'cast');
  assert.equal(attackStyle({ shape: 'slime' }), 'creature');
  const all = [...CHARACTERS.map((c) => c.silhouette), ...Object.values(ALLIES).map((a) => a.silhouette), ...Object.values(ENEMIES).map((e) => e.silhouette)];
  for (const r of all) assert.ok(['slash', 'punch', 'shoot', 'cast', 'creature'].includes(attackStyle(r)), JSON.stringify(r));
});

test('a melee figure reaches furthest toward its target on the impact frame', () => {
  for (const r of [{ acc: 'sword' }, { acc: 'fists' }, { shape: 'boss' }]) {
    const lunges = Array.from({ length: ATTACK_FRAMES }, (_, f) => attackLunge(r, f));
    assert.equal(Math.max(...lunges), lunges[IMPACT_FRAME], JSON.stringify(r));
    assert.equal(lunges[0], 0);
  }
});

test('the Caerleon rooftop is its own place and the archive tower keeps its own', () => {
  assert.equal(placeOf({ raw: '카얼리온 본부 · 80층 옥상 · 밤' }), 'hq');
  // Act 2 stays on the ground: the HQ's cellar, gate and lobby are not the rooftop
  assert.equal(placeOf({ raw: '카얼리온 본부 · 지하 창고 · 밤' }), 'basement');
  assert.equal(placeOf({ raw: '카얼리온 본부 정문 · 밤' }), 'street');
  assert.equal(placeOf({ raw: '카얼리온 본부 · 1층 로비 · 밤' }), 'tower');
  // Act 3's storeroom is not the Round Table's cellar hideout
  assert.equal(placeOf({ raw: '카얼리온 본부 · 22층 창고 · 밤' }), 'workshop');
  // '구역' is not a station: only '역 ' (a station name) or '승강장' picks the platform
  assert.equal(placeOf({ raw: '카얼리온 구역 · 지하 수로 · 밤' }), 'basement');
  assert.equal(placeOf({ raw: '카얼리온 구역 · 외곽 초소 거리 · 밤' }), 'street');
  assert.equal(placeOf({ raw: '카멜롯 역 승강장 · 해 질 무렵' }), 'platform');
  assert.equal(placeOf({ raw: '카얼리온 본부 옥상 · 밤' }), 'hq');
  assert.equal(placeOf({ raw: '카사르 탑 기록실 · 밤' }), 'tower');
});
