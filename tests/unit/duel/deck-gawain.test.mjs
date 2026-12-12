// 가웨인's dedicated decks (design/gdd/duel-deck-gawain.md): cards, the four engines, default decks.
import test from 'node:test';
import assert from 'node:assert/strict';
import './headless.mjs';
import { DEFS, E } from '../../../src/duel/cards.js';
import { sideFor, cardPool, kitOf, defaultDeck, deckProblems } from '../../../src/duel/loadout.js';
import { GW_TUNE as T } from '../../../src/duel/decks/gawain.js';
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
const ready = (a) => { a.born = -1; return a; };
const KEYS = ['a', 'b', 'g', 'n'];

test('each 가웨인 deck has 6 allies and 3 scrolls, 기사 class, in 가웨인 and 가레스 pools', () => {
  for (const k of KEYS) {
    const ds = Object.values(DEFS).filter((d) => d.deck === `gawain.${k}`);
    assert.equal(ds.filter((d) => d.kind === 'ally').length, 6, k);
    assert.equal(ds.filter((d) => d.kind === 'scroll').length, 3, k);
    for (const d of ds) {
      assert.equal(d.set, 'v2'); assert.equal(d.cls, '기사'); assert.ok(d.id.startsWith(`dga_${k}_`), d.id);
      assert.ok(cardPool('gawain').includes(d.id), d.id);
      if (d.kind === 'ally') assert.ok(['중립', '기사', '검사'].includes(d.tribe));
    }
  }
});

test('each default deck is legal and carries its own dedicated cards', () => {
  for (const k of KEYS) {
    const d = defaultDeck('gawain', k);
    assert.deepEqual(deckProblems('gawain', k, d), [], k);
    const own = new Set(d.filter((id) => DEFS[id].deck === `gawain.${k}`));
    assert.equal(own.size, 9, k);
    assert.ok(!d.some((id) => DEFS[id].deck && DEFS[id].deck !== `gawain.${k}`), k);
  }
});

test('α: a struck 낯가림 wall gains 인내 and reflects; at the threshold the reflection grows', () => {
  const { me, foe } = fresh(); me.P = kitOf('gawain', 'a').P;
  const wall = E.summon(me, 'dga_a_bearer');
  assert.equal(me.gwVow, 1); // 등장: 인내 +1
  E.state().active = 'foe';
  const x = ready(E.summon(foe, 'n_porter'));
  E.attack(x, wall);
  assert.equal(wall.hp, 4 - (4 - 1)); // 4 attack, 1 blocked
  assert.equal(me.gwVow, 2);
  assert.equal(x.hp, 4 - T.thorns);
  me.gwVow = T.vowHigh - 1;
  const y = ready(E.summon(foe, 'barin'));
  E.hitAlly(wall, -1); wall.hp = 20;
  E.attack(y, wall);
  assert.equal(me.gwVow, T.vowHigh);
  assert.equal(y.hp, 6 - T.thornsHigh);
});

test('α: 흰 빛 spends 3 인내 for 5 damage, 심판의 성의 turns all 인내 into face damage', () => {
  const { me, foe } = fresh();
  const t = E.summon(foe, 'barin');
  me.gwVow = 2; E.playCard(me, card(me, 'dga_a_ray'), t);
  assert.equal(t.hp, 4); assert.equal(me.gwVow, 2);
  me.gwVow = 4; E.playCard(me, card(me, 'dga_a_ray'), t);
  assert.ok(t.hp <= 0); assert.equal(me.gwVow, 1);
  me.gwVow = 7; const hp = foe.champ.hp;
  E.playCard(me, card(me, 'dga_a_verdict'));
  assert.equal(foe.champ.hp, hp - 7); assert.equal(me.gwVow, 0);
});

test('β: 햇살 builds each turn and on 불굴 cards; every sunStep is +1 max will, then face damage once 불굴', () => {
  const { me, foe } = fresh(); me.P = kitOf('gawain', 'b').P; me.maxWill = 4; me.will = 10;
  me.gwSun = T.sunStep - 2;
  me.P.turnStart(me);
  assert.equal(me.gwSun, T.sunStep - 1); assert.equal(me.maxWill, 4);
  E.playCard(me, card(me, 'dga_b_noon')); // a 불굴 card: 햇살 +1 → converts
  assert.equal(me.gwSun, 0); assert.equal(me.maxWill, 5);
  me.maxWill = 10; me.gwSun = T.sunStep - 1; const hp = foe.champ.hp, hand = me.hand.length;
  me.P.turnStart(me);
  assert.equal(foe.champ.hp, hp - T.sunBurn);
  assert.equal(me.hand.length, hand + 1); assert.equal(me.hand.at(-1).id, 'g_galatine0');
});

test('β: 한낮의 종 spends all 햇살 for twice the damage', () => {
  const { me, foe } = fresh(); me.gwSun = 3; const hp = foe.champ.hp;
  E.playCard(me, card(me, 'dga_b_bell'), foe.champ);
  assert.equal(foe.champ.hp, hp - 6); assert.equal(me.gwSun, 0);
});

test('γ: ending the turn alone adds 묵주; at beadDuel the lone ally attacks twice', () => {
  const { me } = fresh(); me.P = kitOf('gawain', 'g').P;
  const a = E.summon(me, 'dga_g_pilgrim');
  assert.equal(a.atk, 2 + T.gentAtk); // 신사 +gentAtk/+1
  me.P.turnEnd(me); assert.equal(me.gwBead, 1);
  E.summon(me, 'n_kid'); me.P.turnEnd(me); assert.equal(me.gwBead, 1); // not alone: nothing
  me.field.pop();
  me.gwBead = T.beadDuel - 1; assert.equal(me.P.attacks(a, me), 1);
  me.gwBead = T.beadDuel; assert.equal(me.P.attacks(a, me), 2);
  assert.equal(E.atkOf(a), 2 + T.gentAtk + 3); // 고독한 순례자: + 묵주, max 3
});

test('γ: 자리 비키는 종자 steps back to hand for 묵주, 홀로 서기 clears the field, 묵주 기도 pays out', () => {
  const { me } = fresh();
  const s = E.summon(me, 'dga_g_step'); const keep = E.summon(me, 'dga_g_rosary');
  DEFS.dga_g_step.endTurn(s, me);
  assert.ok(!me.field.includes(s)); assert.equal(me.gwBead, 1); assert.ok(me.hand.some((h) => h.id === 'dga_g_step'));
  E.summon(me, 'n_kid'); E.summon(me, 'patrol');
  E.playCard(me, card(me, 'dga_g_alone'), keep);
  assert.deepEqual(me.field, [keep]); assert.equal(keep.atk, 2);
  me.gwBead = 9; E.playCard(me, card(me, 'dga_g_prayer'), keep);
  assert.equal(keep.atk, 2 + T.beadCap); assert.equal(me.gwBead, 0);
});

test('일반: a wall at chargeHp charges on my turn start (can attack, +atk) and keeps 낯가림 to restore', () => {
  const { me, foe } = fresh(); me.P = kitOf('gawain', 'n').P;
  const w = ready(E.summon(me, 'dga_n_fortress')); w.hp = w.max = T.chargeHp;
  const low = ready(E.summon(me, 'dga_n_banner'));
  const t = E.summon(foe, 'barin');
  me.P.turnStart(me);
  assert.equal(w.per, '평범함'); assert.equal(low.per, '낯가림');
  assert.equal(E.atkOf(w), 2 + T.chargeAtk + 1); // +1 from 깃발 방패병
  E.attack(w, t); E.attack(w, t); // 움직이는 성채: twice while charging
  assert.equal(w.used, 2);
  assert.equal(w.perBack, '낯가림'); // the engine's turn end puts 낯가림 back
});

test('일반: 방패 다지기 charges a wall it lifts to chargeHp; 철벽 수호자 strikes when it charges', () => {
  const { me, foe } = fresh();
  const b = ready(E.summon(me, 'dga_n_bulwark')); b.hp = b.max = T.chargeHp - 2;
  const t = E.summon(foe, 'n_kid');
  E.playCard(me, card(me, 'dga_n_temper'), b);
  assert.equal(b.per, '평범함'); assert.equal(t.hp <= 0 || !foe.field.includes(t), true);
});
