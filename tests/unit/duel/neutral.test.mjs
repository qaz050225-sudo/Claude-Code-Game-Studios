// The user's neutral set (design/gdd/duel-neutral.md) and 아서's passive, run on the real duel rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import './headless.mjs';
import { DEFS, E } from '../../../src/duel/cards.js';
import { sideFor } from '../../../src/duel/loadout.js';
const { duel } = await import('../../../src/duel/core.js');

function fresh(seed = 1, me = 'merlin') {
  duel.start({ seed, me: sideFor({}, me, {}), foe: sideFor({}, 'merlin', {}) }, { volume: () => 0 });
  const st = E.state();
  for (const s of [st.me, st.foe]) { s.field = []; if (me !== 'protagonist' || s === st.foe) s.P = {}; }
  return st;
}
const play = (s, id, t, ts = t ? [t] : []) => DEFS[id].play({ s, t, ts, c: { id } });

test('the neutral set has the 10 allies and 15 scrolls as designed (cost, attack/health, personality)', () => {
  const allies = Object.values(DEFS).filter((d) => d.set === 'v2' && d.kind === 'ally' && !d.cls);
  const scrolls = Object.values(DEFS).filter((d) => d.set === 'v2' && d.kind === 'scroll' && d.cls === '중립');
  assert.equal(allies.length, 10); assert.equal(scrolls.length, 15);
  assert.deepEqual(allies.map((d) => `${d.cost}:${d.atk}/${d.hp}`),
    ['1:1/1', '2:2/1', '5:4/4', '4:3/2', '3:1/3', '2:1/2', '1:3/1', '7:4/2', '9:5/6', '5:1/7']);
  assert.deepEqual(scrolls.map((d) => d.cost), [2, 1, 6, 2, 5, 10, 8, 1, 3, 4, 2, 3, 3, 5, 4]);
  assert.ok([...allies, ...scrolls].every((d) => (d.tribe || d.cls) === '중립'));
});

test('아서 gives every ally he summons +0/+1', () => {
  const { me } = fresh(1, 'protagonist');
  const a = E.summon(me, 'n_kid');
  assert.equal(a.hp, DEFS.n_kid.hp + 1);
});

test('외톨이 결투사 has +3 health only while alone', () => {
  const { me } = fresh();
  const a = E.summon(me, 'n_loner'); E.cleanup();
  assert.equal(a.max, DEFS.n_loner.hp + 3);
  E.summon(me, 'n_kid'); E.cleanup();
  assert.equal(a.max, DEFS.n_loner.hp);
});

test('하루살이 용병 stays through the turn it came and leaves at the end of the next', () => {
  const st = fresh(); const a = E.summon(st.me, 'n_merc');
  DEFS.n_merc.endTurn(a, st.me); assert.ok(a.hp > 0);
  st.turnId += 2; DEFS.n_merc.endTurn(a, st.me); assert.equal(a.hp, 0);
});

test('이름 없는 영웅 has all four personalities: two attacks a turn', () => {
  const { me, foe } = fresh();
  const h = E.summon(me, 'n_legend');
  assert.deepEqual(h.pers, ['급함', '차분함', '도전', '꼼꼼함']);
  const t = E.summon(foe, 'n_golem');
  E.attack(h, t); E.attack(h, t);
  assert.equal(t.hp, DEFS.n_golem.hp - 2 * DEFS.n_legend.atk);
});

test('청부 사냥꾼 removes the enemy ally the player picked when it arrives', () => {
  const { me, foe } = fresh();
  const weak = E.summon(foe, 'n_kid'), strong = E.summon(foe, 'n_porter');
  E.summon(me, 'n_hunter', { t: weak });
  assert.equal(weak.hp, 0); assert.ok(strong.hp > 0);
});

test('대청소 removes every ally on both sides', () => {
  const { me, foe } = fresh();
  const a = E.summon(me, 'n_kid'), b = E.summon(foe, 'n_porter');
  play(me, 'n_purge');
  assert.equal(a.hp, 0); assert.equal(b.hp, 0);
});

test('든든한 도시락 and 행운의 부적 change an ally card in hand, and it keeps them when summoned', () => {
  const { me } = fresh(3);
  me.hand = [{ uid: 9001, id: 'n_porter', enh: false, disc: 0 }];
  const c = me.hand[0];
  play(me, 'n_lunch', c); play(me, 'n_charm', c);
  assert.equal(c.mod.atk, 1); assert.equal(c.mod.hp, 2); assert.equal(c.mod.kws.length, 1);
  const a = E.summon(me, c.id, { mod: c.mod });
  assert.equal(a.atk, DEFS.n_porter.atk + 1); assert.equal(a.hp, DEFS.n_porter.hp + 2);
  assert.deepEqual(a.kwx, c.mod.kws);
});

test('훼방 throws away one card from the enemy hand', () => {
  const { me, foe } = fresh();
  foe.hand = [{ uid: 9101, id: 'n_kid' }, { uid: 9102, id: 'n_note' }];
  play(me, 'n_meddle');
  assert.equal(foe.hand.length, 1);
});

test('확인 사살 draws only when the target falls', () => {
  const { me, foe } = fresh();
  const small = E.summon(foe, 'n_kid'), big = E.summon(foe, 'n_golem');
  let n = me.hand.length; play(me, 'n_finish', big); assert.equal(me.hand.length, n);
  n = me.hand.length; play(me, 'n_finish', small); assert.equal(me.hand.length, n + 1);
});
