// 랜슬롯's dedicated deck cards and combo mechanics (design/gdd/duel-deck-lancelot.md), on the real rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import './headless.mjs';
import { DEFS, E } from '../../../src/duel/cards.js';
import { sideFor, cardPool, kitOf, defaultDeck, deckProblems } from '../../../src/duel/loadout.js';
import { LA_TUNE } from '../../../src/duel/decks/lancelot.js';
const { duel } = await import('../../../src/duel/core.js');

function fresh(seed = 1) {
  duel.start({ seed, me: sideFor({}, 'merlin', {}), foe: sideFor({}, 'merlin', {}) }, { volume: () => 0 });
  const st = E.state();
  for (const s of [st.me, st.foe]) { s.field = []; s.hand = []; s.P = {}; s.will = 10; s.maxWill = 10; s.flagT = {}; }
  st.active = 'me';
  return st;
}
let uid = 81000;
const card = (s, id, enh = false) => { const c = { uid: uid++, id, enh, disc: 0 }; s.hand.push(c); return c; };
const KEYS = ['a', 'b', 'g', 'n'];

test('each 랜슬롯 deck has 6 dedicated allies and 3 scrolls, 격투가 class, open to every 격투가 champion', () => {
  for (const k of KEYS) {
    const ds = Object.values(DEFS).filter((d) => d.deck === `lancelot.${k}`);
    assert.equal(ds.filter((d) => d.kind === 'ally').length, 6, k);
    assert.equal(ds.filter((d) => d.kind === 'scroll').length, 3, k);
    for (const d of ds) {
      assert.equal(d.set, 'v2'); assert.equal(d.cls, '격투가'); assert.ok(d.id.startsWith(`dla_${k}_`), d.id);
      if (d.kind === 'ally') assert.ok(['중립', '격투가'].includes(d.tribe));
      assert.ok(cardPool('lancelot').includes(d.id) && cardPool('tilda').includes(d.id), d.id);
      assert.ok(!cardPool('merlin').includes(d.id));
    }
  }
});

test('each default deck is legal and leads with its own dedicated cards', () => {
  for (const k of KEYS) {
    const d = defaultDeck('lancelot', k);
    assert.deepEqual(deckProblems('lancelot', k, d), [], k);
    const own = new Set(d.filter((id) => DEFS[id].deck === `lancelot.${k}`));
    assert.equal(own.size, 9, k);
    assert.ok(!d.some((id) => DEFS[id].deck && DEFS[id].deck !== `lancelot.${k}`), k);
  }
});

test('α 투혼: lost health becomes 투혼, 광폭 + 투혼 5 lift allies to +2/+1, 투혼 폭발 spends it', () => {
  const { me, foe } = fresh(); me.P = kitOf('lancelot', 'a').P; me.champ.max = 20; me.champ.hp = 20;
  const o = E.summon(me, 'n_kid');
  E.playCard(me, card(me, 'dla_a_bruise')); // 2 lost → 투혼 1
  assert.equal(me.lrSpirit, 1);
  E.hitChamp(me, 8); E.cleanup(); // 10 lost, hp 10 = 광폭 (50%) → 투혼 5
  assert.equal(me.lrSpirit, LA_TUNE.spiritHigh);
  assert.equal(E.atkOf(o), DEFS.n_kid.atk + 2); assert.equal(o.max, DEFS.n_kid.hp + 1);
  E.playCard(me, card(me, 'dla_a_burst'), foe.champ);
  assert.equal(foe.champ.hp, foe.champ.max - 7); assert.equal(me.lrSpirit, 0);
  assert.equal(E.atkOf(o), DEFS.n_kid.atk + 1); // still 광폭, 투혼 below 5
});

test('α 투혼의 수도승 and 마지막 버팀 spend 투혼 for stats and health', () => {
  const { me } = fresh(); me.lrSpirit = 6; me.champ.hp = 10;
  E.playCard(me, card(me, 'dla_a_monk'));
  const m = me.field[0]; assert.deepEqual([m.atk, m.hp], [DEFS.dla_a_monk.atk + 4, DEFS.dla_a_monk.hp + 4]);
  E.playCard(me, card(me, 'dla_a_hold')); assert.equal(me.champ.hp, 16); assert.equal(me.lrSpirit, 0);
  E.playCard(me, card(me, 'dla_a_hold')); assert.equal(me.champ.hp, 18);
});

test('β 연격: the 3rd attack of a turn deals +1, the 6th draws one card once', () => {
  const { me, foe } = fresh(); me.P = kitOf('lancelot', 'b').P;
  const a = E.summon(me, 'n_kid'), b = E.summon(me, 'n_kid'), c = E.summon(me, 'n_kid');
  for (const x of [a, b, c]) { x.born = -1; x.atkTurn = 2; }
  me.deck = [{ uid: uid++, id: 'n_kid', enh: false, disc: 0 }, { uid: uid++, id: 'n_kid', enh: false, disc: 0 }];
  const hp0 = foe.champ.hp;
  E.attack(a, foe.champ); E.attack(b, foe.champ); assert.equal(foe.champ.hp, hp0 - 2);
  E.attack(c, foe.champ); assert.equal(foe.champ.hp, hp0 - 4); // 1 + 1 연격
  E.attack(a, foe.champ); E.attack(b, foe.champ); assert.equal(me.hand.length, 0);
  E.attack(c, foe.champ); assert.equal(me.hand.length, 1);
  E.playCard(me, card(me, 'dla_b_finish')); assert.equal(foe.champ.hp, hp0 - 10 - 5); // 연격 6, capped at 5
});

test('β 박자 고수 gets a 2nd attack at 연격 3; 숨 돌릴 틈 없이 grants one more', () => {
  const { me, foe } = fresh();
  const beat = E.summon(me, 'dla_b_beat'); beat.born = -1;
  const x = E.summon(me, 'n_kid'); x.born = -1; x.used = 2;
  E.attack(beat, foe.champ); // 연격 3
  assert.ok(E.state().active === 'me' && beat.used === 1 && DEFS.dla_b_beat.attacks(beat, me) === 2);
  x.used = 1; assert.equal(DEFS.dla_b_beat.attacks(beat, me), 1);
  E.playCard(me, card(me, 'dla_b_again'), x); assert.equal(x.atkTurn, 2);
});

test('γ 관중: removals on both sides add 관중 and heal (cap per turn); 관중 at the threshold gives +1 attack; 피날레 spends it', () => {
  const { me, foe } = fresh(); me.P = kitOf('lancelot', 'g').P; me.champ.hp = 10;
  const o = E.summon(me, 'n_runner');
  const N = LA_TUNE.crowdAtk;
  for (let i = 0; i < N; i++) { const t = E.summon(i % 2 ? me : foe, 'n_kid'); t.hp = 0; E.cleanup(); }
  assert.equal(me.lrCrowd, N); assert.equal(me.champ.hp, 10 + LA_TUNE.crowdHeal);
  assert.equal(E.atkOf(o), DEFS.n_runner.atk + 1);
  E.playCard(me, card(me, 'dla_g_finale')); assert.equal(foe.champ.hp, foe.champ.max - N); assert.equal(me.lrCrowd, 0);
  assert.equal(E.atkOf(o), DEFS.n_runner.atk);
});

test('γ 피의 거래 trades my ally for its attack in damage; 악당 allies cost 1 less', () => {
  const { me, foe } = fresh(); me.P = kitOf('lancelot', 'g').P;
  const m = E.summon(me, 'n_porter'), e = E.summon(foe, 'n_porter');
  E.playCard(me, card(me, 'dla_g_trade'), [m, e]); E.cleanup();
  assert.equal(me.field.length, 0); assert.equal(foe.field.length, 0); assert.equal(me.lrCrowd, 2);
  const w = me.will; E.playCard(me, card(me, 'dla_g_dog')); assert.equal(me.will, w - 1);
});

test('일반 수련: a 평범함 ally levels by attacking (3: +1/+1, 6: 도전); 승급 심사 jumps to 6', () => {
  const { me, foe } = fresh(); me.P = kitOf('lancelot', 'n').P;
  const o = E.summon(me, 'n_kid'); o.born = -1;
  assert.equal(o.max, DEFS.n_kid.hp + 1);
  for (let i = 0; i < 3; i++) { o.used = 0; E.attack(o, foe.champ); }
  assert.equal(o.lrXp, 3); assert.equal(o.atk, DEFS.n_kid.atk + 1);
  const p = E.summon(me, 'n_kid');
  E.playCard(me, card(me, 'dla_n_exam'), p);
  assert.equal(p.lrXp, LA_TUNE.xpDuel); assert.equal(p.per, '도전'); assert.equal(p.atk, DEFS.n_kid.atk + 1);
});

test('일반 도장 사범 and 기본기 add 수련 to a 평범함 ally', () => {
  const { me } = fresh();
  const o = E.summon(me, 'n_kid');
  E.playCard(me, card(me, 'dla_n_coach'), o); assert.equal(o.lrXp, 2);
  E.playCard(me, card(me, 'dla_n_basics'), o); assert.equal(o.lrXp, 4); assert.equal(o.atk, DEFS.n_kid.atk + 1);
});
