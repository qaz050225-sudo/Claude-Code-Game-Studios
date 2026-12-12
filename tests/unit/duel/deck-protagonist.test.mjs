// 아서's dedicated deck cards and combo engines (design/gdd/duel-deck-protagonist.md), on the real rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import './headless.mjs';
import { DEFS, E } from '../../../src/duel/cards.js';
import { sideFor, cardPool, kitOf, defaultDeck, deckProblems } from '../../../src/duel/loadout.js';
import { CHAMPS } from '../../../src/duel/champions.js';
import { AR_TUNE } from '../../../src/duel/decks/protagonist.js';
const { duel } = await import('../../../src/duel/core.js');

function fresh(seed = 1) {
  duel.start({ seed, me: sideFor({}, 'merlin', {}), foe: sideFor({}, 'merlin', {}) }, { volume: () => 0 });
  const st = E.state();
  for (const s of [st.me, st.foe]) { s.field = []; s.hand = []; s.P = {}; s.will = 10; s.maxWill = 10; s.arSteam = 0; s.arTrack = 0; s.arBaton = 0; }
  st.active = 'me';
  return st;
}
let uid = 81000;
const card = (s, id, enh = false) => { const c = { uid: uid++, id, enh, disc: 0 }; s.hand.push(c); return c; };
const deckCards = (k) => Object.values(DEFS).filter((d) => d.deck === `protagonist.${k}`);

for (const k of ['b', 'g', 'n']) {
  test(`deck ${k}: 6 allies + 3 scrolls, v2 모험가, in 아서's pool`, () => {
    const cs = deckCards(k);
    assert.equal(cs.filter((d) => d.kind === 'ally').length, 6);
    assert.equal(cs.filter((d) => d.kind === 'scroll').length, 3);
    const pool = new Set(cardPool('protagonist'));
    for (const d of cs) {
      assert.equal(d.set, 'v2'); assert.equal(d.cls, '모험가'); assert.match(d.id, new RegExp(`^dar_${k}_`));
      assert.ok(pool.has(d.id), d.id);
      if (d.kind === 'ally') assert.ok(CHAMPS.protagonist.tribes.includes(d.tribe), d.id);
    }
  });
  test(`deck ${k}: the default deck is legal and carries every dedicated card`, () => {
    const dd = defaultDeck('protagonist', k);
    assert.deepEqual(deckProblems('protagonist', k, dd), []);
    for (const d of deckCards(k)) assert.ok(dd.includes(d.id), d.id);
    assert.ok(!dd.some((id) => DEFS[id].deck && DEFS[id].deck !== `protagonist.${k}`));
  });
}

test('α is untouched and the base default deck keeps out the decks\' cards', () => {
  assert.equal(CHAMPS.protagonist.combos.a.passive, '내 필드에 모험가 동료가 3장 이상이면 내 동료 전체 +2/+2');
  assert.deepEqual(CHAMPS.protagonist.skills, ['a_cheer', 'a_scout', 'a_volley', 'a_bandage', 'a_breath']);
  assert.ok(!defaultDeck('protagonist', null).some((id) => DEFS[id].deck));
  assert.deepEqual(deckProblems('protagonist', null, defaultDeck('protagonist', null)), []);
});

// ---- β 증기 압력 ----
test('β: summoning a 기계 ally adds steam, and at 4 steam 과열 gives 기계 allies +1 attack', () => {
  const { me } = fresh(); me.P = kitOf('protagonist', 'b').P;
  const k = E.summon(me, 'dar_b_kettle'); // passive +1, its own +1
  assert.equal(me.arSteam, 2);
  assert.equal(E.atkOf(k), DEFS.dar_b_kettle.atk);
  E.summon(me, 'dar_b_piston'); E.summon(me, 'rat'); // +1, +1
  assert.equal(me.arSteam, AR_TUNE.steamHot);
  assert.equal(E.atkOf(k), DEFS.dar_b_kettle.atk + 1);
});

test('β: 압력계 골렘 wakes at 4 steam; 증기 분사 spends it all, which ends 과열', () => {
  const { me, foe } = fresh(); me.P = kitOf('protagonist', 'b').P;
  const g = E.summon(me, 'dar_b_gauge'); g.born = -1; const t = E.summon(foe, 'n_golem');
  me.arSteam = 3; E.state().active = 'me';
  assert.equal(E.atkOf(g), DEFS.dar_b_gauge.atk);
  me.arSteam = 5;
  assert.equal(E.atkOf(g), DEFS.dar_b_gauge.atk + 2 + 1); // its +2 and 과열 +1
  E.playCard(me, card(me, 'dar_b_blast'), [t]);
  assert.equal(t.hp, DEFS.n_golem.hp - 5);
  assert.equal(me.arSteam, 0);
  assert.equal(E.atkOf(g), DEFS.dar_b_gauge.atk);
});

test('β: 과부하 needs 6 steam for 도전, otherwise it adds 2', () => {
  const { me } = fresh();
  const a = E.summon(me, 'rat');
  E.playCard(me, card(me, 'dar_b_overdrive'));
  assert.equal(me.arSteam, 2); assert.ok(!a.atkTurn);
  me.arSteam = 7;
  E.playCard(me, card(me, 'dar_b_overdrive'));
  assert.equal(me.arSteam, 1); assert.equal(a.atkTurn, 2);
});

test('β: 증기 거상 turns every 2 steam into +1/+1', () => {
  const { me } = fresh();
  me.arSteam = 5;
  const c = E.summon(me, 'dar_b_colossus');
  assert.deepEqual([c.atk, c.hp], [DEFS.dar_b_colossus.atk + 2, DEFS.dar_b_colossus.hp + 2]);
  assert.equal(me.arSteam, 0);
});

// ---- γ 추적 → 황혼 ----
test('γ: hitting the enemy champion adds 추적; once 가속 is off, every 4 추적 is +1 attack', () => {
  const { me, foe } = fresh(); me.P = kitOf('protagonist', 'g').P;
  const a = E.summon(me, 'dar_g_cub'); a.born = -1;
  const hp = foe.champ.hp;
  E.attack(a, foe.champ);
  assert.equal(foe.champ.hp, hp - DEFS.dar_g_cub.atk);
  assert.equal(me.arTrack, 2); // passive +1, 골목 추적견 +1
  me.arTrack = 4; me.maxWill = 10;
  assert.equal(E.atkOf(a), DEFS.dar_g_cub.atk + 1);
  me.maxWill = 4; // 가속: the bonus waits
  assert.equal(E.atkOf(a), DEFS.dar_g_cub.atk);
});

test('γ: 최후 통첩 spends all 추적 as champion damage; 현상금 사냥꾼 spends 1 to hit for 3', () => {
  const { me, foe } = fresh();
  me.arTrack = 4; const hp = foe.champ.hp;
  E.playCard(me, card(me, 'dar_g_verdict'));
  assert.equal(foe.champ.hp, hp - 4); assert.equal(me.arTrack, 0);
  const t = E.summon(foe, 'n_golem');
  E.playCard(me, card(me, 'dar_g_bounty'), t);
  assert.equal(t.hp, DEFS.n_golem.hp, 'no 추적, no shot');
  me.arTrack = 1; me.will = 10;
  E.playCard(me, card(me, 'dar_g_bounty'), t);
  assert.equal(t.hp, DEFS.n_golem.hp - 3); assert.equal(me.arTrack, 0);
});

// ---- 일반 바통 릴레이 ----
test('일반: an ally striking on the turn it arrived passes the baton; 3 baton is a card and resets', () => {
  const { me, foe } = fresh(); me.P = kitOf('protagonist', 'n').P;
  me.deck = [{ uid: uid++, id: 'n_kid', enh: false, disc: 0 }];
  const t = E.summon(foe, 'n_golem');
  const old = E.summon(me, 'n_runner'); old.born = -1;
  E.attack(old, t);
  assert.equal(me.arBaton || 0, 0, 'an ally from an earlier turn does not pass the baton');
  E.summon(me, 'dar_n_page'); // +1
  const r = E.summon(me, 'n_runner'); E.attack(r, t); // +1
  assert.equal(me.arBaton, 2);
  const hand = me.hand.length;
  const r2 = E.summon(me, 'n_runner'); E.attack(r2, t); // +1 → 3 → card
  assert.equal(me.arBaton, 0); assert.equal(me.hand.length, hand + 1);
});

test('일반: 마지막 주자 gets cheaper as baton rises; 결승 테이프 spends it on one ally', () => {
  const { me } = fresh();
  const h = card(me, 'dar_n_anchor');
  E.playCard(me, card(me, 'dar_n_gun'), E.summon(me, 'n_kid'));
  E.summon(me, 'dar_n_page');
  assert.equal(h.disc, 2); assert.equal(me.arBaton, 2);
  const a = E.summon(me, 'n_kid');
  E.playCard(me, card(me, 'dar_n_tape'), a);
  assert.deepEqual([a.atk, a.hp], [DEFS.n_kid.atk + 2, DEFS.n_kid.hp + 2]); assert.ok(a.haste); assert.equal(me.arBaton, 0);
});
