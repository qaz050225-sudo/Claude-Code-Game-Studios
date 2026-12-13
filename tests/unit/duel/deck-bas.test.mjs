// 바스 dedicated decks (design/gdd/duel-deck-bas.md): α 기록, β 인장, γ 승급, 일반 인수인계 on the real rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import './headless.mjs';
import { DEFS, E } from '../../../src/duel/cards.js';
import { sideFor, cardPool, kitOf, defaultDeck, deckProblems } from '../../../src/duel/loadout.js';
import { BAS_TUNE } from '../../../src/duel/decks/bas.js';
const { duel } = await import('../../../src/duel/core.js');

function fresh(seed = 1) {
  duel.start({ seed, me: sideFor({}, 'merlin', {}), foe: sideFor({}, 'merlin', {}) }, { volume: () => 0 });
  const st = E.state();
  for (const s of [st.me, st.foe]) { s.field = []; s.hand = []; s.P = {}; s.will = 10; s.maxWill = 10; }
  st.active = 'me';
  return st;
}
let uid = 81000;
const card = (s, id, enh = false) => { const c = { uid: uid++, id, enh, disc: 0 }; s.hand.push(c); return c; };
const KEYS = ['a', 'b', 'g', 'n'];

test('each 바스 deck has 6 dedicated allies and 3 scrolls, 사제 cards any 사제 champion may take', () => {
  const pool = cardPool('bas');
  for (const k of KEYS) {
    const ds = Object.values(DEFS).filter((d) => d.deck === `bas.${k}`);
    assert.equal(ds.filter((d) => d.kind === 'ally').length, 6, k);
    assert.equal(ds.filter((d) => d.kind === 'scroll').length, 3, k);
    for (const d of ds) {
      assert.equal(d.set, 'v2'); assert.equal(d.cls, '사제'); assert.ok(d.id.startsWith(`dba_${k}_`), d.id);
      assert.ok(pool.includes(d.id), d.id);
      if (d.kind === 'ally') assert.ok(['중립', '사제'].includes(d.tribe));
    }
  }
});

test('each default deck is legal and carries its own dedicated cards, not the other decks\'', () => {
  for (const k of KEYS) {
    const ids = defaultDeck('bas', k);
    assert.deepEqual(deckProblems('bas', k, ids), [], k);
    const own = new Set(Object.values(DEFS).filter((d) => d.deck === `bas.${k}`).map((d) => d.id));
    assert.equal([...own].filter((id) => ids.includes(id)).length, 9, k);
    assert.ok(ids.every((id) => !DEFS[id].deck || DEFS[id].deck === `bas.${k}`), k);
  }
});

test('α: scrolls build 기록 (+1 mine, +2 the enemy\'s), 4 gained draws, 6+ makes scrolls cheaper', () => {
  const { me, foe } = fresh();
  me.P = kitOf('bas', 'a').P;
  const deck0 = me.deck.length;
  E.playCard(me, card(me, 'dba_a_copy')); // draw 1, +1 (card) +1 (passive) = 2
  assert.equal(me.bsRec, 2);
  st2(foe, me);
  assert.equal(me.bsRec, 4);
  assert.equal(deck0 - me.deck.length, 2, 'the card draws one, 4 기록 gained draws one');
  E.playCard(me, card(me, 'dba_a_copy'));
  assert.equal(me.bsRec, BAS_TUNE.recCheap);
  const c = card(me, 'dba_a_verdict');
  const w = me.will; E.playCard(me, c, foe.champ);
  assert.equal(w - me.will, DEFS.dba_a_verdict.cost - 1);
  assert.equal(me.bsRec, 1, 'all spent, then the verdict itself (a scroll) records +1');
});
/** The enemy plays a scroll on its own turn. */
function st2(foe, me) { const st = E.state(); st.active = 'foe'; foe.will = 10; E.playCard(foe, card(foe, 'n_note')); st.active = 'me'; }

test('α: 최종 판결문 spends all 기록, the rest of the damage goes to the enemy champion', () => {
  const { me, foe } = fresh();
  me.bsRec = 7; const t = E.summon(foe, 'n_kid'); const hp = foe.champ.hp;
  E.playCard(me, card(me, 'dba_a_verdict'), t);
  assert.equal(t.side.field.includes(t), false);
  assert.equal(hp - foe.champ.hp, 7 - DEFS.n_kid.hp);
});

test('β: removals stamp 인장 (mine count twice); at 5 the passive makes a 0-cost 지팡이 총', () => {
  const { me, foe } = fresh();
  me.P = kitOf('bas', 'b').P;
  const f = E.summon(me, 'dba_b_forger'); const k = E.summon(foe, 'n_kid');
  E.playCard(me, card(me, 'dba_b_stamp'), f); // mine +2, forger +1, stamp +1 = 4
  assert.equal(me.bsSeal, 4);
  assert.ok(!me.hand.some((h) => h.id === 'b_gun0'));
  E.hitAlly(k, 5); E.cleanup(); // enemy +1 → 5 → gun
  assert.equal(me.bsSeal, 0);
  assert.ok(me.hand.some((h) => h.id === 'b_gun0'));
});

test('β: 장부 관리인 draws when I use a 지팡이 총; 봉인 판사 spends 인장 as a sweep', () => {
  const { me, foe } = fresh();
  E.summon(me, 'dba_b_bookkeeper'); const n = me.hand.length;
  const g = card(me, 'b_gun0'); E.playCard(me, g, foe.champ);
  assert.equal(me.hand.length, n + 1, 'the gun left the hand and one card was drawn');
  me.bsSeal = 3; const t = E.summon(foe, 'n_porter');
  E.playCard(me, card(me, 'dba_b_judge'));
  assert.equal(t.hp, DEFS.n_porter.hp - 3); assert.equal(me.bsSeal, 0);
});

test('γ: a 꼼꼼함 ally that reaches attack 6 ranks up once (도전, +0/+rankHp); without the passive it does not', () => {
  const { me } = fresh();
  me.P = kitOf('bas', 'g').P;
  const a = E.summon(me, 'dba_g_mentor'); const b = E.summon(me, 'hild');
  E.playCard(me, card(me, 'dba_g_promote'), b);
  assert.equal(b.atk, BAS_TUNE.rankAtk);
  assert.ok((b.pers || []).includes('도전') && b.bsRank);
  assert.equal(b.max, DEFS.hild.hp + BAS_TUNE.rankHp);
  assert.equal(E.atkOf(b), BAS_TUNE.rankAtk + 1, '교관 수사 gives a 도전 ally +1');
  const max = b.max; E.cleanup(); assert.equal(b.max, max, 'once');
  assert.ok(!a.bsRank);
  const st = fresh(); st.me.P = {};
  const c = E.summon(st.me, 'hild'); E.playCard(st.me, card(st.me, 'dba_g_promote'), c);
  assert.ok(!c.bsRank);
});

test('γ: 반복 훈련 runs the end-of-turn growth with the combo hook (체력도 +1)', () => {
  const { me } = fresh();
  me.P = kitOf('bas', 'g').P;
  const a = E.summon(me, 'hild'); E.playCard(me, card(me, 'dba_g_drill'));
  assert.equal(a.atk, DEFS.hild.atk + 1); assert.equal(a.max, DEFS.hild.hp + 1);
});

test('일반: a fallen 꼼꼼함 ally hands the attack it grew to another 꼼꼼함 ally', () => {
  const { me, foe } = fresh();
  me.P = kitOf('bas', 'n').P;
  const grown = E.summon(me, 'dba_n_diligent'); const heir = E.summon(me, 'hild'); E.summon(me, 'n_kid');
  E.buff(grown, 3, 0);
  E.playCard(me, card(me, 'dba_n_handover'), grown);
  assert.equal(heir.atk, DEFS.hild.atk + 3);
  const st = fresh(); st.me.P = {};
  const g2 = E.summon(st.me, 'dba_n_diligent'), h2 = E.summon(st.me, 'hild'); E.buff(g2, 3, 0);
  E.playCard(st.me, card(st.me, 'dba_n_handover'), g2);
  assert.equal(h2.atk, DEFS.hild.atk);
  void foe;
});

test('일반: 후임자 grows per fallen 꼼꼼함 ally, 추모 brings the dearest back', () => {
  const { me } = fresh();
  me.grave = ['dba_n_elder', 'hild', 'n_kid'];
  const h = E.summon(me, 'dba_n_heir');
  assert.equal(h.atk, DEFS.dba_n_heir.atk + 2);
  E.playCard(me, card(me, 'dba_n_memorial'));
  assert.ok(me.field.some((o) => o.id === 'dba_n_elder'));
  assert.deepEqual(me.grave, ['hild', 'n_kid']);
});
