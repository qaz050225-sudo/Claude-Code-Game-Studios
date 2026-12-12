// 멀린's dedicated deck cards and combo engines (design/gdd/duel-deck-merlin.md), on the real rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import './headless.mjs';
import { DEFS, E } from '../../../src/duel/cards.js';
import { sideFor, cardPool, kitOf, defaultDeck, deckProblems } from '../../../src/duel/loadout.js';
import { CHAMPS } from '../../../src/duel/champions.js';
import { TUNE } from '../../../src/duel/decks/merlin.js';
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
const withKit = (st, k) => { st.me.P = kitOf('merlin', k).P; return st; };
const KEYS = ['a', 'b', 'g', 'n'];

test('each 멀린 deck has 6 dedicated allies and 3 dedicated scrolls, open to any 마법사 champion', () => {
  const pool = new Set(cardPool('rowena'));
  for (const k of KEYS) {
    const ds = Object.values(DEFS).filter((d) => d.deck === `merlin.${k}`);
    assert.equal(ds.filter((d) => d.kind === 'ally').length, 6, k);
    assert.equal(ds.filter((d) => d.kind === 'scroll').length, 3, k);
    for (const d of ds) {
      assert.equal(d.set, 'v2'); assert.equal(d.cls, '마법사');
      assert.ok(d.id.startsWith(`dme_${k}_`), d.id);
      if (d.kind === 'ally') assert.ok(CHAMPS.merlin.tribes.includes(d.tribe));
      assert.ok(pool.has(d.id), `${d.id} usable by 로웨나`);
    }
  }
});

test('each default deck is legal and leads with its own dedicated cards only', () => {
  for (const k of KEYS) {
    const ids = defaultDeck('merlin', k);
    assert.deepEqual(deckProblems('merlin', k, ids), [], k);
    const own = new Set(Object.values(DEFS).filter((d) => d.deck === `merlin.${k}`).map((d) => d.id));
    for (const id of own) assert.ok(ids.includes(id), `${k} has ${id}`);
    assert.ok(ids.every((id) => !DEFS[id].deck || DEFS[id].deck === `merlin.${k}`), `${k}: no other deck's cards`);
  }
});

// ---- α 갈채 ----
test('α: 불굴 turns ramp into 갈채, the turn start adds 갈채, and 대배우 spends it all', () => {
  const st = withKit(fresh(), 'a'); const { me } = st;
  me.maxWill = 8; me.will = 10;
  E.playCard(me, card(me, 'dme_a_rehearse'));
  assert.equal(me.maxWill, 9); assert.equal(me.meClap || 0, 0);
  me.maxWill = 10;
  E.playCard(me, card(me, 'dme_a_rehearse'));
  assert.equal(me.maxWill, 10); assert.equal(me.meClap, 2);
  me.P.turnStart(me);
  assert.equal(me.meClap, 3);
  const u = E.summon(me, 'dme_a_usher');
  assert.equal(E.atkOf(u), DEFS.dme_a_usher.atk + TUNE.usherCap);
  me.will = 10;
  E.playCard(me, card(me, 'dme_a_star'));
  const s = me.field.find((o) => o.id === 'dme_a_star');
  assert.equal(s.atk, DEFS.dme_a_star.atk + 3); assert.equal(me.meClap, 0);
  assert.equal(E.atkOf(u), DEFS.dme_a_usher.atk);
});

test('α: skills cost 2 less at 불굴, 무대 감독 counts skills, 커튼콜 cashes 갈채 into champion damage', () => {
  const st = withKit(fresh(), 'a'); const { me, foe } = st;
  assert.equal(me.P.cost(DEFS.m_star, 3, me), 1);
  E.summon(me, 'dme_a_director');
  E.playCard(me, card(me, 'm_star'), foe.champ);
  assert.equal(me.meClap, 1);
  me.meClap = 4; const hp = foe.champ.hp, hand = me.hand.length;
  E.playCard(me, card(me, 'dme_a_bow'));
  assert.equal(foe.champ.hp, hp - 4); assert.equal(me.meClap, 0); assert.equal(me.hand.length, hand + 1);
});

test('α: 앵콜 요청 returns the last skill, enhanced only when it spends 갈채', () => {
  const st = withKit(fresh(), 'a'); const { me, foe } = st;
  E.playCard(me, card(me, 'm_star'), foe.champ);
  me.meClap = 2; me.will = 10;
  E.playCard(me, card(me, 'dme_a_encore'));
  assert.deepEqual(me.hand.map((h) => [h.id, h.enh]), [['m_star', false]]);
  me.hand = []; me.meClap = 4; me.will = 10;
  E.playCard(me, card(me, 'dme_a_encore'));
  assert.deepEqual(me.hand.map((h) => [h.id, h.enh]), [['m_star', true]]); assert.equal(me.meClap, 1);
});

// ---- β 박자 ----
test('β: every scroll adds a 박자; the 3rd sets the next scroll to fire twice', () => {
  const st = withKit(fresh(), 'b'); const { me, foe } = st;
  const t = E.summon(foe, 'n_golem');
  for (let i = 0; i < TUNE.beatAt - 1; i++) E.playCard(me, card(me, 'dme_b_stacc'), foe.champ);
  assert.equal(me.meBeat, TUNE.beatAt - 1); assert.ok(!me.echo);
  E.playCard(me, card(me, 'dme_b_stacc'), foe.champ);
  assert.equal(me.meBeat, 0); assert.ok(me.echo);
  const hp = t.hp; E.playCard(me, card(me, 'dme_b_stacc'), t);
  assert.equal(t.hp, hp - 2); assert.ok(!me.echo);
});

test('β: 2nd scroll costs 1 less; 악보 넘김이 draws on it; 피날레 grows with earlier scrolls', () => {
  const st = withKit(fresh(), 'b'); const { me, foe } = st;
  E.summon(me, 'dme_b_page'); me.deck = [{ uid: uid++, id: 'n_kid', enh: false, disc: 0 }];
  const f = card(me, 'dme_b_finale');
  E.playCard(me, card(me, 'dme_b_stacc'), foe.champ);
  assert.equal(E.state().me.scrollsTurn, 1);
  me.will = 10; E.playCard(me, card(me, 'dme_b_stacc'), foe.champ);
  assert.equal(me.will, 10); // 1 - 1 = 0
  assert.ok(me.hand.some((h) => h.id === 'n_kid'));
  const t = E.summon(foe, 'n_golem'); me.echo = false;
  E.playCard(me, f);
  assert.equal(t.hp, DEFS.n_golem.hp - 3);
});

test('β: 마도 지휘자 sets an echo after a 3-scroll turn', () => {
  const st = fresh(); const { me } = st;
  const m = E.summon(me, 'dme_b_maestro');
  me.scrollsTurn = 2; DEFS.dme_b_maestro.endTurn(m, me); assert.ok(!me.echo);
  me.scrollsTurn = 3; DEFS.dme_b_maestro.endTurn(m, me); assert.ok(me.echo);
});

// ---- γ 별빛 ----
test('γ: 별빛 builds only on turns ending alone, and at 3 the lone ally attacks twice', () => {
  const st = withKit(fresh(), 'g'); const { me } = st;
  const a = E.summon(me, 'dme_g_actor'), b = E.summon(me, 'n_kid');
  me.P.turnEnd(me); assert.equal(me.meStar || 0, 0);
  E.playCard(me, card(me, 'dme_g_exit'), b);
  assert.equal(me.field.length, 1); assert.equal(me.meStar, 1);
  assert.equal(me.P.attacks(a, me), 1);
  me.P.turnEnd(me); me.P.turnEnd(me);
  assert.equal(me.meStar, TUNE.starTwice); assert.equal(me.P.attacks(a, me), 2);
  for (let i = 0; i < 9; i++) me.P.turnEnd(me);
  assert.equal(me.meStar, TUNE.starMax);
});

test('γ: 프리마돈나 turns 별빛 into attack while alone; 막을 내리며 burns it all', () => {
  const st = withKit(fresh(), 'g'); const { me, foe } = st;
  me.meStar = 4;
  const d = E.summon(me, 'dme_g_diva'); E.cleanup();
  assert.equal(E.atkOf(d), DEFS.dme_g_diva.atk + 2 + 4);
  E.summon(me, 'n_kid'); E.cleanup();
  assert.equal(E.atkOf(d), DEFS.dme_g_diva.atk);
  const hp = foe.champ.hp; E.playCard(me, card(me, 'dme_g_bow'));
  assert.equal(me.meStar, 0); assert.equal(foe.champ.hp, hp - 8); // empty enemy field: every hit lands on the champion
});

test('γ: 대역 배우 calls a 신사 ally from the deck when it falls', () => {
  const st = fresh(); const { me } = st;
  me.deck = [{ uid: uid++, id: 'dme_g_mono', enh: false, disc: 0 }, { uid: uid++, id: 'n_kid', enh: false, disc: 0 }];
  const u = E.summon(me, 'dme_g_under'); u.hp = 0; E.cleanup();
  assert.deepEqual(me.field.map((o) => o.id), ['dme_g_mono']);
  const m = me.field[0]; E.hitAlly(m, 2); assert.equal(m.hp, DEFS.dme_g_mono.hp - 1);
});

// ---- 일반 별자리 ----
test('일반: 차분함 hits on the champion add 별자리; at 3 it completes (card, 차분함 +1/+0)', () => {
  const st = withKit(fresh(), 'n'); const { me, foe } = st;
  me.deck = [{ uid: uid++, id: 'n_kid', enh: false, disc: 0 }];
  const b = E.summon(me, 'dme_n_boy'); b.born = -1;
  me.meSign = 2; const hp = foe.champ.hp;
  E.attack(b, foe.champ);
  assert.equal(foe.champ.hp, hp - (DEFS.dme_n_boy.atk + 1 + 1)); // 소년 +1 (empty field), passive +1
  assert.equal(me.meSign, 0); assert.equal(b.atk, DEFS.dme_n_boy.atk + 1);
  assert.ok(me.hand.some((h) => h.id === 'n_kid'));
});

test('일반: 길잡이 별 makes a real attack (passive applies); 유성우 and 별똥별 read 별자리', () => {
  const st = withKit(fresh(), 'n'); const { me, foe } = st;
  const c = E.summon(me, 'dme_n_comet');
  const g = E.summon(foe, 'n_golem'); const hp = foe.champ.hp;
  E.playCard(me, card(me, 'dme_n_guide'), c);
  assert.equal(foe.champ.hp, hp - (DEFS.dme_n_comet.atk + 1)); assert.equal(me.meSign, 1); assert.equal(g.hp, DEFS.n_golem.hp - 1);
  E.playCard(me, card(me, 'dme_n_shower'));
  assert.equal(g.hp, DEFS.n_golem.hp - 1 - 2);
  foe.field = []; me.meSign = 2; const hp2 = foe.champ.hp; me.will = 10;
  E.playCard(me, card(me, 'dme_n_meteor'));
  assert.equal(me.meSign, 0); assert.equal(foe.champ.hp, hp2 - 4);
});
