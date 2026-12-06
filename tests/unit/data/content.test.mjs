import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTERS, buildSkillDeck } from '../../../src/data/characters.js';
import { SCROLLS } from '../../../src/data/scrolls.js';
import { SETS, ITEMS, activeSetBonus } from '../../../src/data/equipment.js';
import { STATUSES, SLOTS } from '../../../src/data/statuses.js';
import { describeEffects, describeEffect, statusGlossary } from '../../../src/data/describe.js';

const allEffects = (effects) => effects.flatMap((e) => [e, ...(e.each ? allEffects(e.each) : [])]);

test('there are ten playable characters with unique ids', () => {
  assert.equal(CHARACTERS.length, 10);
  assert.equal(new Set(CHARACTERS.map((c) => c.id)).size, 10);
});

test('supporting cast is not playable', () => {
  const names = CHARACTERS.map((c) => c.name);
  for (const n of ['나모', '나 조원', '가 팀장', '차장']) assert.ok(!names.includes(n), n);
});

test('every character has five skills and an ultimate', () => {
  for (const c of CHARACTERS) {
    assert.equal(c.skills.length, 5, c.id);
    assert.ok(c.soul.ultimate.effects.length > 0, c.id);
  }
});

test('a skill deck is twenty cards (5 skills × 4)', () => {
  for (const c of CHARACTERS) assert.equal(buildSkillDeck(c).length, 20);
});

test('there are one hundred scroll cards including fifteen companions', () => {
  assert.equal(SCROLLS.length, 100);
  assert.equal(SCROLLS.filter((s) => s.category === 'companion').length, 15);
  assert.equal(new Set(SCROLLS.map((s) => s.id)).size, 100);
  assert.equal(new Set(SCROLLS.map((s) => s.name)).size, 100);
});

test('scroll cards cover heal damage debuff and buff', () => {
  for (const cat of ['attack', 'heal', 'debuff', 'buff']) {
    assert.ok(SCROLLS.some((s) => s.category === cat), cat);
  }
});

test('there are ten sets of eight slots each owned by a different character', () => {
  assert.equal(SETS.length, 10);
  assert.equal(ITEMS.length, 80);
  assert.equal(new Set(SETS.map((s) => s.owner)).size, 10);
  for (const s of SETS) {
    assert.deepEqual(s.items.map((i) => i.slot), SLOTS.map((x) => x.id));
    assert.ok(CHARACTERS.some((c) => c.id === s.owner), s.owner);
  }
});

test('five piece bonuses replace skills the owner really has', () => {
  for (const s of SETS) {
    const owner = CHARACTERS.find((c) => c.id === s.owner);
    const ids = owner.skills.map((k) => k.id);
    const replaced = Object.keys(s.bonus5.skills);
    assert.equal(replaced.length, 2, s.id);
    for (const id of replaced) assert.ok(ids.includes(id), `${s.id} → ${id}`);
  }
});

test('four set pieces give the stat bonus but keep the skills', () => {
  const ids = SETS[0].items.slice(0, 4).map((i) => i.id);
  const b = activeSetBonus('protagonist', ids);
  assert.deepEqual(b.tiers, [3]);
  assert.deepEqual(b.skillOverrides, {});
});

test('combination A (머리 윗옷 반지 바지 신발) changes two skills and the deck shows them', () => {
  const ids = ['head', 'top', 'ring', 'bottom', 'shoes'].map((sl) => `set_dusk_${sl}`);
  const b = activeSetBonus('protagonist', ids);
  assert.deepEqual(b.combos, ['A']);
  assert.ok(b.passives.length > 0);
  const deck = buildSkillDeck(CHARACTERS[0], b.skillOverrides);
  assert.equal(deck.filter((k) => k.name === '단속봉 연타').length, 4);
  assert.equal(deck.filter((k) => k.name === '단속봉 타격').length, 0);
});

test('combination B (머리 무기 장갑 윗옷 반지) changes two other skills', () => {
  const ids = ['head', 'weapon', 'gloves', 'top', 'ring'].map((sl) => `set_dusk_${sl}`);
  const b = activeSetBonus('protagonist', ids);
  assert.deepEqual(b.combos, ['B']);
  assert.deepEqual(Object.keys(b.skillOverrides).sort(), ['pro_subdue', 'pro_warn']);
});

test('every set has two combinations that change different skills, each with a synergy', () => {
  for (const s of SETS) {
    const a = Object.keys(s.combos.A.skills); const bk = Object.keys(s.combos.B.skills);
    assert.equal(a.length, 2, s.id); assert.equal(bk.length, 2, s.id);
    assert.ok(!a.some((k) => bk.includes(k)), `${s.id} combos overlap`);
    assert.ok(s.combos.A.passives.length && s.combos.B.passives.length, s.id);
    assert.ok(s.combos.B.text, s.id);
  }
});

test('all eight pieces turn on both combinations and the ultimate', () => {
  const b = activeSetBonus('protagonist', SETS[0].items.map((i) => i.id));
  assert.deepEqual(b.combos, ['A', 'B']);
  assert.ok(b.ultimate);
});

test('another characters set pieces do not count', () => {
  const ids = SETS[1].items.map((i) => i.id);
  assert.equal(activeSetBonus('protagonist', ids).count, 0);
});

test('every status used by content exists', () => {
  const effects = [
    ...CHARACTERS.flatMap((c) => [...c.skills, c.soul.ultimate].flatMap((k) => allEffects(k.effects))),
    ...SCROLLS.flatMap((s) => allEffects(s.effects)),
    ...SETS.flatMap((s) => [...Object.values(s.combos.A.skills), ...Object.values(s.combos.B.skills), s.bonus8.ultimate].flatMap((k) => allEffects(k.effects))),
    ...SETS.flatMap((s) => [...s.combos.A.passives, ...s.combos.B.passives].flatMap((p) => allEffects(p.effects || []))),
  ];
  for (const e of effects) {
    if (e.t === 'status') assert.ok(STATUSES[e.s], e.s);
    assert.ok(describeEffect(e).length > 0, JSON.stringify(e));
  }
});

test('descriptions read as korean rules text', () => {
  assert.equal(describeEffects([{ t: 'dmg', v: 6 }]), '피해 6');
  assert.equal(describeEffects([{ t: 'dmg', v: 4, hits: 2 }, { t: 'status', s: 'disillusion', v: 1, target: 'enemy' }]), '피해 4 × 2, 환멸 1 부여');
  assert.equal(describeEffects([{ t: 'mind', v: 10, target: 'all' }]), '모든 적의 정신력 10 감소 (사람만)');
  assert.equal(describeEffects([{ t: 'turret', turns: 2, each: [{ t: 'dmg', v: 3 }] }]), '설치 2턴: 매 턴 피해 3');
});

test('companion cards summon people who never appear in the story', () => {
  const comps = SCROLLS.filter((s) => s.category === 'companion');
  const story = ['나모', '나 조원', '가 팀장', '차장', '멀린', '랜슬롯', '가웨인', '가레스', '갤러해드', '모드레드', '아서'];
  for (const c of comps) {
    const [e] = c.effects;
    assert.equal(e.t, 'summon', c.name);
    assert.equal(e.ally.skills.length, 3, c.name);
    assert.ok(!story.some((n) => c.name.includes(n)), c.name);
  }
  assert.equal(new Set(comps.map((c) => c.effects[0].ally.id)).size, 15);
});

test('a companion card text names the three skills and the enhanced last turn', () => {
  const owen = SCROLLS.find((s) => s.name === '대장장이 오웬');
  const lines = statusGlossary(owen.effects);
  assert.ok(lines[0].startsWith('① 망치질'));
  assert.ok(lines[3].includes('1→2→3→1→2'));
  assert.ok(lines[3].includes('달군 쇠는 강화: 피해 75, 후회 3 부여'), lines[3]);
});
