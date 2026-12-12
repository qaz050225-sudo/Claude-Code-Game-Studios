// 가레스 전용 덱 카드와 네 조합의 엔진 (design/gdd/duel-deck-gareth.md), on the real rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import './headless.mjs';
import { DEFS, E } from '../../../src/duel/cards.js';
import { sideFor, cardPool, kitOf, defaultDeck, deckProblems } from '../../../src/duel/loadout.js';
import { GR_TUNE as T } from '../../../src/duel/decks/gareth.js';
const { duel } = await import('../../../src/duel/core.js');

function fresh(seed = 1) {
  duel.start({ seed, me: sideFor({}, 'gareth', {}), foe: sideFor({}, 'gareth', {}) }, { volume: () => 0 });
  const st = E.state();
  for (const s of [st.me, st.foe]) { s.field = []; s.hand = []; s.P = {}; s.will = 10; s.maxWill = 10; }
  st.active = 'me';
  return st;
}
let uid = 81000;
const card = (s, id, enh = false) => { const c = { uid: uid++, id, enh, disc: 0 }; s.hand.push(c); return c; };
const withP = (s, k) => { s.P = kitOf('gareth', k).P; };
const KEYS = ['a', 'b', 'g', 'n'];

test('each 가레스 deck has 6 allies and 3 scrolls, 기사 class, in 가레스 and 가웨인 pools', () => {
  for (const k of KEYS) {
    const ds = Object.values(DEFS).filter((d) => d.deck === `gareth.${k}`);
    assert.equal(ds.filter((d) => d.kind === 'ally').length, 6, k);
    assert.equal(ds.filter((d) => d.kind === 'scroll').length, 3, k);
    for (const d of ds) {
      assert.equal(d.set, 'v2'); assert.equal(d.cls, '기사'); assert.ok(d.id.startsWith(`dgr_${k}_`), d.id);
      assert.ok(cardPool('gareth').includes(d.id)); assert.ok(cardPool('gawain').includes(d.id), 'not deck-locked');
      if (d.kind === 'ally') assert.ok(['중립', '기사', '검사'].includes(d.tribe));
    }
  }
});

test('each default deck is legal and leads with its own deck cards', () => {
  for (const k of KEYS) {
    const ids = defaultDeck('gareth', k);
    assert.deepEqual(deckProblems('gareth', k, ids), [], k);
    const own = Object.values(DEFS).filter((d) => d.deck === `gareth.${k}`).map((d) => d.id);
    for (const id of own) assert.ok(ids.includes(id), `${k}: ${id}`);
    assert.ok(!ids.some((id) => DEFS[id].deck && DEFS[id].deck !== `gareth.${k}`));
  }
});

test('α: champion hits build 기세, the thresholds raise 급함 attack, 마지막 돌격 spends it', () => {
  const { me, foe } = fresh(); withP(me, 'a');
  const a = E.summon(me, 'dgr_a_lancer');
  assert.equal(E.atkOf(a), 2);
  E.attack(a, foe.champ);                       // +1 passive, +1 lancer
  assert.equal(me.grA, 2);
  me.grA = T.a.aura1; assert.equal(E.atkOf(a), 3);
  me.grA = T.a.aura2; assert.equal(E.atkOf(a), 4);
  const hp = foe.champ.hp; me.grA = 9;
  E.playCard(me, card(me, 'dgr_a_charge'));
  assert.equal(foe.champ.hp, hp - T.a.chargeCap); assert.equal(me.grA, 9 - T.a.chargeCap);
});

test('α: 견습 대장 spends 기세 only when it has enough', () => {
  const { me } = fresh(); withP(me, 'a');
  const b = E.summon(me, 'dgr_a_bugle');
  me.grA = T.a.captainCost - 1; E.summon(me, 'dgr_a_captain');
  assert.equal(b.tmpAtk, 0); assert.equal(me.grA, T.a.captainCost - 1);
  me.grA = T.a.captainCost; E.summon(me, 'dgr_a_captain');
  assert.equal(b.tmpAtk, T.a.captainAtk); assert.equal(me.grA, 0);
});

test('β: lost health becomes 투지, 각성 at the threshold buffs 검사, 되갚기 spends it', () => {
  const { me, foe } = fresh(); withP(me, 'b'); me.grBhp = me.champ.hp;
  const sw = E.summon(me, 'dgr_b_blood');
  E.playCard(me, card(me, 'dgr_b_oath'), sw);   // self 2 damage
  assert.equal(me.grB, 2);
  me.grB = T.b.wake; const at = sw.atk;
  me.P.turnStart(me);
  assert.equal(me.grB, 0); assert.equal(sw.atk, at + T.b.wakeAt);
  me.grB = 5; const hp = foe.champ.hp;
  E.playCard(me, card(me, 'dgr_b_payback'), foe.champ);
  assert.equal(foe.champ.hp, hp - 5); assert.equal(me.grB, 0);
});

test('β: 재기 heals big only with enough 투지', () => {
  const { me } = fresh(); withP(me, 'b'); me.champ.hp = 5; me.grBhp = 5; me.grB = 0;
  E.playCard(me, card(me, 'dgr_b_rise'));
  assert.equal(me.champ.hp, 5 + T.b.riseLow);
  me.grB = T.b.riseCost; const h = me.champ.hp;
  E.playCard(me, card(me, 'dgr_b_rise'));
  assert.equal(me.champ.hp, h + T.b.riseHeal); assert.equal(me.grB, 0);
});

test('γ: the new knight fusion works, 서임 grows and buffs, 교범 makes a pair', () => {
  const { me } = fresh(); withP(me, 'g');
  E.summon(me, 'dgr_g_squire'); E.summon(me, 'dgr_g_mentor');
  const p = E.fusePairs(me); assert.equal(p.length, 1); assert.equal(p[0].res, 'dgr_g_f_grad');
  // doFuse is not exported: run the same path (materials leave, result summoned, P.fused)
  me.field = []; const r = E.summon(me, 'dgr_g_f_grad'); me.P.fused(r, me);
  assert.equal(me.grG, 2);                     // grad's 등장 +1, fusion +1
  assert.equal(r.atk, DEFS.dgr_g_f_grad.atk + 2);
  const l = E.summon(me, 'dgr_g_lancer'), o = E.summon(me, 'n_kid');
  assert.equal(E.fusePairs(me).length, 0);
  E.playCard(me, card(me, 'dgr_g_manual'), o);
  assert.equal(o.fuseAs, 'dgr_g_bearer'); assert.equal(E.fusePairs(me)[0].res, 'dgr_g_f_lance');
  me.grG = T.g.freeAt; E.cleanup(); assert.equal(me.fuseFree, true);
  void l;
});

test('일반: [따라 하기] copies the 본보기, counts 연습, and 형님처럼! spends it on 급함', () => {
  const { me } = fresh(); withP(me, 'n');
  const m = E.summon(me, 'n_porter');           // 4/4 평범함
  const c = E.summon(me, 'dgr_n_mimic');
  assert.equal(c.atk, 4); assert.equal(c.hp, 4); assert.equal(me.grN, 1);
  me.grN = T.n.bonusAt - 1;
  const s2 = E.summon(me, 'dgr_n_shadow');      // model = mimic (급함), reaches 연습 3 → +1/+1 more
  assert.equal(s2.per, '급함'); assert.equal(s2.atk, DEFS.dgr_n_shadow.atk + 2); assert.equal(me.grN, T.n.bonusAt);
  const before = c.atk;
  E.playCard(me, card(me, 'dgr_n_graduate'));
  assert.equal(c.atk, before + T.n.graduateCap); assert.equal(me.grN, T.n.bonusAt - T.n.graduateCap);
  void m;
});

test('일반: 똑같이! summons a copy token shaped like the model', () => {
  const { me } = fresh(); withP(me, 'n');
  E.summon(me, 'dgr_n_rival');
  E.playCard(me, card(me, 'dgr_n_copy'));
  const t = me.field[me.field.length - 1];
  assert.equal(t.id, 'dgr_n_copy'); assert.equal(t.per, '급함'); assert.equal(t.atk, T.n.copyBase); assert.equal(me.grN, 1);
});
