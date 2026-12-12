// 모드레드 dedicated deck cards and combo engines (design/gdd/duel-deck-mordred.md), on the real rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import './headless.mjs';
import { DEFS, E } from '../../../src/duel/cards.js';
import { sideFor, cardPool, kitOf, defaultDeck, deckProblems } from '../../../src/duel/loadout.js';
import { CHAMPS } from '../../../src/duel/champions.js';
import { SHADOW, CHAIN, BOUNTY, LURK } from '../../../src/duel/decks/mordred.js';
const { duel } = await import('../../../src/duel/core.js');

function fresh(seed = 1) {
  duel.start({ seed, me: sideFor({}, 'mordred', {}), foe: sideFor({}, 'merlin', {}) }, { volume: () => 0 });
  const st = E.state();
  for (const s of [st.me, st.foe]) { s.field = []; s.hand = []; s.P = {}; s.will = 10; s.maxWill = 10; }
  st.active = 'me';
  return st;
}
let uid = 81000;
const card = (s, id, enh = false) => { const c = { uid: uid++, id, enh, disc: 0 }; s.hand.push(c); return c; };
/** A field ally that may attack this turn (born on an earlier turn). */
const ready = (s, id) => { const a = E.summon(s, id); a.born = -1; return a; };

test('each 모드레드 deck has 6 dedicated allies and 3 scrolls, 도적 class, deck-tagged, in the 도적 pool', () => {
  const pool = new Set(cardPool('mordred'));
  for (const k of ['a', 'b', 'g', 'n']) {
    const cards = Object.values(DEFS).filter((d) => d.deck === `mordred.${k}`);
    assert.equal(cards.filter((d) => d.kind === 'ally').length, 6, k);
    assert.equal(cards.filter((d) => d.kind === 'scroll').length, 3, k);
    for (const d of cards) {
      assert.equal(d.set, 'v2'); assert.equal(d.cls, '도적'); assert.ok(d.id.startsWith(`dmo_${k}_`), d.id);
      assert.ok(pool.has(d.id), d.id);
      if (d.kind === 'ally') assert.ok(CHAMPS.mordred.tribes.includes(d.tribe), d.id);
    }
  }
  assert.ok(!pool.has('dmo_b_knife'), 'the knife is a token');
});

test('each default deck is legal and holds all its dedicated cards, and no other deck\'s', () => {
  for (const k of ['a', 'b', 'g', 'n']) {
    const deck = defaultDeck('mordred', k);
    assert.deepEqual(deckProblems('mordred', k, deck), [], k);
    const mine = Object.values(DEFS).filter((d) => d.deck === `mordred.${k}`).map((d) => d.id);
    for (const id of mine) assert.ok(deck.includes(id), `${k}: ${id}`);
    assert.ok(deck.every((id) => !DEFS[id].deck || DEFS[id].deck === `mordred.${k}`), k);
  }
});

test('α: 친근함 champion hits build 그림자; tier 1 adds attack, tier 2 chips at turn end', () => {
  const { me, foe } = fresh(); me.P = kitOf('mordred', 'a').P;
  const a = ready(me, 'dmo_a_lookout'); // 등장: 그림자 +1
  assert.equal(me.moShadow, 1);
  const base = E.atkOf(a);
  E.attack(a, foe.champ); assert.equal(me.moShadow, 2);
  a.used = 0; E.attack(a, foe.champ); assert.equal(me.moShadow, SHADOW.tier1);
  assert.equal(E.atkOf(a), base + 1);
  const shade = ready(me, 'dmo_a_shade'); E.cleanup();
  assert.equal(shade.per, '친근함', '그림자 분신 turns 친근함 at tier 1');
  me.moShadow = SHADOW.tier2; const hp = foe.champ.hp;
  me.P.turnEnd(me); assert.equal(foe.champ.hp, hp - 1);
  me.moShadow = 0; E.cleanup(); assert.equal(shade.per, '평범함');
});

test('α: 그림자 폭발 spends all 그림자 for that much damage; 그림자 군주 spends 3 to kill', () => {
  const { me, foe } = fresh(); me.P = kitOf('mordred', 'a').P; me.moShadow = 5;
  const t = E.summon(foe, 'n_porter'); // 4/4
  E.playCard(me, card(me, 'dmo_a_burst'), t);
  assert.equal(me.moShadow, 0); assert.ok(!foe.field.includes(t));
  const big = E.summon(foe, 'n_golem'); me.moShadow = 2;
  E.playCard(me, card(me, 'dmo_a_lord'), big); assert.ok(foe.field.includes(big), 'not enough 그림자');
  const big2 = E.summon(foe, 'n_golem'); me.moShadow = 3; me.will = 10;
  E.playCard(me, card(me, 'dmo_a_lord'), big2); assert.ok(!foe.field.includes(big2)); assert.equal(me.moShadow, 0);
});

test('β: every 3rd card of a turn adds a knife, a 6-card turn gives +1 will next turn', () => {
  const { me } = fresh(); me.P = kitOf('mordred', 'b').P; me.cardsTurn = 0;
  for (let i = 0; i < 2; i++) E.playCard(me, card(me, 'dmo_b_cutpurse'));
  assert.equal(me.hand.filter((h) => h.id === 'dmo_b_knife').length, 1, 'the 2nd 꼬마 칼잡이 (연계 2) brings one');
  E.playCard(me, card(me, 'dmo_b_cutpurse'));
  assert.equal(me.hand.filter((h) => h.id === 'dmo_b_knife').length, 3, '3rd card: 연계 knife + passive knife');
  while (me.cardsTurn < CHAIN.surge) E.playCard(me, me.hand.find((h) => h.id === 'dmo_b_knife') || card(me, 'dmo_b_knife'), me.other.champ);
  assert.equal(me.willNext, 1);
});

test('β: 독사단 암살자 kills at 연계 4, otherwise deals 2', () => {
  const { me, foe } = fresh(); me.P = kitOf('mordred', 'b').P;
  const t = E.summon(foe, 'n_golem'); me.cardsTurn = 0;
  E.playCard(me, card(me, 'dmo_b_assassin'), t); assert.equal(t.hp, DEFS.n_golem.hp - 2);
  me.cardsTurn = 3; E.playCard(me, card(me, 'dmo_b_assassin'), t); assert.ok(!foe.field.includes(t));
});

test('γ: removed enemy allies chip the champion and pay gold, more when marked; gold is spent', () => {
  const { me, foe } = fresh(); me.P = kitOf('mordred', 'g').P;
  const t = E.summon(foe, 'n_kid'), u = E.summon(foe, 'n_kid');
  E.playCard(me, card(me, 'dmo_g_poster'), t); assert.ok(t.bounty);
  const hp = foe.champ.hp;
  t.hp = 0; u.hp = 0; E.cleanup();
  assert.equal(foe.champ.hp, hp - 2 * BOUNTY.chip);
  assert.equal(me.moGold, 2 * BOUNTY.gold + BOUNTY.bonus);
  E.playCard(me, card(me, 'dmo_g_settle'));
  assert.equal(me.moGold, 0); assert.equal(foe.champ.hp, hp - 2 * BOUNTY.chip - (2 * BOUNTY.gold + BOUNTY.bonus));
});

test('γ: 청부 대금 does 3 with 2 gold, 1 without; 빚 독촉꾼 hits marked allies harder', () => {
  const { me, foe } = fresh(); me.P = kitOf('mordred', 'g').P;
  const t = E.summon(foe, 'n_golem');
  E.playCard(me, card(me, 'dmo_g_fee'), t); assert.equal(t.hp, DEFS.n_golem.hp - 1);
  me.moGold = 2; E.playCard(me, card(me, 'dmo_g_fee'), t); assert.equal(t.hp, DEFS.n_golem.hp - 4); assert.equal(me.moGold, 0);
  const g = E.summon(foe, 'n_golem'); g.bounty = true; const d = ready(me, 'dmo_g_dun');
  E.attack(d, g); assert.equal(g.hp, DEFS.n_golem.hp - E.atkOf(d) - 2);
});

test('일반: 친근함 allies gain 잠복 at my turn end (max 3) and spend it on a champion hit', () => {
  const { me, foe } = fresh(); me.P = kitOf('mordred', 'n').P;
  const a = ready(me, 'dmo_n_patient'); const plain = ready(me, 'n_kid');
  for (let i = 0; i < 4; i++) me.P.turnEnd(me);
  assert.equal(a.lurk, LURK.max); assert.ok(!plain.lurk);
  const hp = foe.champ.hp, n = me.hand.length;
  E.attack(a, foe.champ);
  assert.equal(foe.champ.hp, hp - E.atkOf(a) - LURK.max); assert.equal(a.lurk, 0);
  assert.equal(me.hand.length, n + 1, '참을성 많은 자객 draws when it spends');
});

test('일반: 기습 spends one ally\'s 잠복 for double damage', () => {
  const { me, foe } = fresh(); me.P = kitOf('mordred', 'n').P;
  const a = ready(me, 'dmo_n_hawk'); a.lurk = 3; assert.equal(E.atkOf(a), DEFS.dmo_n_hawk.atk + 2);
  const t = E.summon(foe, 'n_golem');
  E.playCard(me, card(me, 'dmo_n_pounce'), [a, t]);
  assert.equal(a.lurk, 0); assert.equal(t.hp, DEFS.n_golem.hp - 6);
});
