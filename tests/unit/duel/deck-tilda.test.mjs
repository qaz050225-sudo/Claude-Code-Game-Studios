// 틸다's dedicated deck cards and combo mechanics (design/gdd/duel-deck-tilda.md), on the real rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import './headless.mjs';
import { DEFS, E } from '../../../src/duel/cards.js';
import { sideFor, cardPool, kitOf, defaultDeck, deckProblems } from '../../../src/duel/loadout.js';
import { CHAMPS } from '../../../src/duel/champions.js';
import { MARK, REEL, GRUDGE, COMBO, mark, reel, grudge, combo } from '../../../src/duel/decks/tilda.js';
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
const deckCards = (k) => Object.values(DEFS).filter((d) => d.deck === `tilda.${k}`);
/** An ally that has been on my field since an earlier turn (ready to attack). */
const ready = (s, id) => { const a = E.summon(s, id); a.born = -1; return a; };

test('each 틸다 deck has 6 allies and 3 scrolls, v2 · 격투가, legal tribes, unique ids', () => {
  for (const k of KEYS) {
    const cs = deckCards(k);
    assert.equal(cs.filter((d) => d.kind === 'ally').length, 6, k);
    assert.equal(cs.filter((d) => d.kind === 'scroll').length, 3, k);
    for (const d of cs) {
      assert.equal(d.set, 'v2'); assert.equal(d.cls, '격투가'); assert.match(d.id, new RegExp(`^dti_${k}_`));
      if (d.kind === 'ally') assert.ok(CHAMPS.tilda.tribes.includes(d.tribe), d.id);
      assert.ok(cardPool('tilda').includes(d.id), d.id);
      assert.ok(cardPool('lancelot').includes(d.id), `${d.id} is not deck-locked`);
    }
  }
});

test('each default deck is legal and carries all nine of its cards, none of the other decks', () => {
  for (const k of KEYS) {
    const ids = defaultDeck('tilda', k);
    assert.deepEqual(deckProblems('tilda', k, ids), [], k);
    assert.equal(new Set(ids.filter((id) => DEFS[id].deck === `tilda.${k}`)).size, 9, k);
    assert.ok(!ids.some((id) => DEFS[id].deck && DEFS[id].deck !== `tilda.${k}`), k);
  }
});

// ---- α 노림수 ----
test('α: a 친근함 ally hitting the champion builds 노림수; from 3 it hits for +1', () => {
  const { me, foe } = fresh(); me.P = kitOf('tilda', 'a').P;
  const a = ready(me, 'dti_a_purse'); // 2/1 친근함, +1 from the passive
  const hp0 = foe.champ.hp;
  E.attack(a, foe.champ);
  assert.equal(foe.champ.hp, hp0 - 3); assert.equal(mark(me), 1);
  me.tiMark = MARK.on; a.used = 0; a.pursed = null;
  const hp1 = foe.champ.hp; E.attack(a, foe.champ);
  assert.equal(foe.champ.hp, hp1 - 4); assert.equal(mark(me), MARK.on + 1);
  me.tiMark = MARK.max; a.used = 0; E.attack(a, foe.champ); assert.equal(mark(me), MARK.max, 'capped');
});

test('α: 급소 찌르기 spends every 노림수 for (n+1) damage; 밤도둑 대장 turns them into stats', () => {
  const { me, foe } = fresh();
  me.tiMark = 4; const hp0 = foe.champ.hp;
  E.playCard(me, card(me, 'dti_a_vital'), foe.champ);
  assert.equal(foe.champ.hp, hp0 - 5); assert.equal(mark(me), 0);
  me.tiMark = 3; E.playCard(me, card(me, 'dti_a_thief'));
  const t = me.field.find((o) => o.id === 'dti_a_thief');
  assert.equal(t.atk, 7); assert.equal(t.hp, 7); assert.equal(mark(me), 0);
});

test('α: 그림자 칼잡이 strikes the champion on summon once 노림수 reaches 3; 망루지기 heals per gain', () => {
  const { me, foe } = fresh(); me.P = kitOf('tilda', 'a').P;
  E.summon(me, 'dti_a_lookout'); me.champ.hp = 10;
  me.tiMark = 1; let hp0 = foe.champ.hp; E.playCard(me, card(me, 'dti_a_knife'));
  assert.equal(foe.champ.hp, hp0, 'mark 2: no strike'); assert.equal(me.champ.hp, 11);
  me.tiMark = 2; hp0 = foe.champ.hp; E.playCard(me, card(me, 'dti_a_knife'));
  // 3 attack +1 friendly, +1 for 노림수 3, then the strike adds one more 노림수
  assert.equal(foe.champ.hp, hp0 - 5); assert.equal(mark(me), 4); assert.equal(me.champ.hp, 13);
});

// ---- β 감개 ----
test('β: cards played during 가속 wind 감개; at 3 it snaps for 1 champion damage and wakes onSnap allies', () => {
  const { me, foe } = fresh(); me.P = kitOf('tilda', 'b').P; me.maxWill = 5;
  const r = E.summon(me, 'dti_b_runner'); E.summon(me, 'dti_b_winder');
  me.deck = [{ uid: uid++, id: 'n_kid', disc: 0 }, { uid: uid++, id: 'n_kid', disc: 0 }, { uid: uid++, id: 'n_kid', disc: 0 }];
  const hp0 = foe.champ.hp;
  E.playCard(me, card(me, 'n_kid')); E.playCard(me, card(me, 'n_note'));
  assert.equal(reel(me), 2); assert.equal(foe.champ.hp, hp0);
  E.playCard(me, card(me, 'n_note'));
  assert.equal(reel(me), 0); assert.equal(foe.champ.hp, hp0 - REEL.dmg);
  assert.equal(r.atk, 3); assert.equal(r.max, 2); assert.equal(me.tiSnaps, 1);
  me.maxWill = 9; E.playCard(me, card(me, 'n_note')); assert.equal(reel(me), 0, 'no 가속: no wind');
});

test('β: 사슬 튕기기 hits for 감개+1 then snaps; 사슬 조이기 trades max will for will now', () => {
  const { me, foe } = fresh(); me.tiReel = 2; const hp0 = foe.champ.hp;
  E.playCard(me, card(me, 'dti_b_flick'), foe.champ);
  assert.equal(foe.champ.hp, hp0 - 3 - REEL.dmg); assert.equal(reel(me), 2, 'a direct snap keeps the count');
  me.maxWill = 7; me.will = 3; E.playCard(me, card(me, 'dti_b_tighten'));
  assert.equal(me.maxWill, 6); assert.equal(me.will, 4 - 1);
});

// ---- γ 원한 ----
test('γ: my allies dying and 향기 turn starts build 원한; at the break count the shackle breaks', () => {
  const { me, foe } = fresh(); me.P = kitOf('tilda', 'g').P;
  const c = E.summon(me, 'dti_g_captive'); c.hp = 0; E.cleanup();
  assert.equal(grudge(me), 2, 'passive +1 and the card +1');
  E.summon(foe, 'n_kid'); me.P.turnStart(me); assert.equal(grudge(me), 3);
  assert.ok(!me.tiBroken);
  me.P.turnStart(me); E.cleanup();
  assert.equal(grudge(me), GRUDGE.brk); assert.ok(me.tiBroken);
  me.tiGrudge = 0; E.cleanup(); assert.ok(me.tiBroken, 'once broken it stays');
});

test('γ: strike bonus is +2 with 향기 before the break, +3 after, +1 without 향기 after', () => {
  const { me, foe } = fresh(); me.P = kitOf('tilda', 'g').P;
  const a = ready(me, 'dti_g_avenger'), k = foe.champ;
  E.summon(foe, 'n_golem'); E.summon(foe, 'n_golem');
  assert.equal(me.P.strike(a, k, me), 2);
  me.tiBroken = true; assert.equal(me.P.strike(a, k, me), 3);
  foe.field = []; assert.equal(me.P.strike(a, k, me), 1);
  me.tiBroken = false; assert.equal(me.P.strike(a, k, me), 0);
});

test('γ: 사슬 끊기 spends 원한 into +X/+X (cap 5); 반역자 and 복수귀 read the count', () => {
  const { me } = fresh();
  const rb = E.summon(me, 'dti_g_rebel'), av = E.summon(me, 'dti_g_avenger');
  me.tiGrudge = 7; E.cleanup();
  assert.equal(rb.atk, 4); assert.equal(E.atkOf(av), 3 + 4);
  E.playCard(me, card(me, 'dti_g_unchain'), av);
  assert.equal(grudge(me), 0); assert.equal(av.atk, 3 + GRUDGE.spendCap); assert.equal(rb.atk, 2, 'rebel bonus goes with the 원한');
});

// ---- 일반 연타 ----
test('일반: each attack adds 연타; from the 3rd it deals +1, the 6th hits the champion for 2', () => {
  const { me, foe } = fresh(); me.P = kitOf('tilda', 'n').P;
  const a = ready(me, 'dti_n_pup'); a.atk = 1; // 1/2 도전 (+1 hp), attacks twice
  const hp0 = foe.champ.hp;
  E.attack(a, foe.champ); E.attack(a, foe.champ);
  assert.equal(foe.champ.hp, hp0 - 2); assert.equal(combo(me), 2);
  for (let i = 0; i < 3; i++) { a.used = 0; E.attack(a, foe.champ); }
  assert.equal(combo(me), 5); assert.equal(foe.champ.hp, hp0 - 2 - 3 * 2);
  a.used = 0; const hp1 = foe.champ.hp; E.attack(a, foe.champ);
  assert.equal(foe.champ.hp, hp1 - 2 - COMBO.burstDmg);
  E.state().turnId += 1; assert.equal(combo(me), 0, 'a new turn starts at 0');
});

test('일반: 쌍사슬 투사 attacks 3 times from 5연타; 사슬 연격 deals 1 per 연타; cards count alone without the passive', () => {
  const { me, foe } = fresh();
  const t = ready(me, 'dti_n_twin');
  const tw = DEFS.dti_n_twin; assert.equal(tw.attacks(t, me), 1);
  me.tiCombo = 5; me.tiComboT = E.state().turnId; assert.equal(tw.attacks(t, me), 3);
  const hp0 = foe.champ.hp; E.playCard(me, card(me, 'dti_n_volley'), foe.champ); assert.equal(foe.champ.hp, hp0 - 5);
  me.tiComboT = -1; E.attack(t, foe.champ); assert.equal(combo(me), 1, 'no passive: the ally counts itself');
});
