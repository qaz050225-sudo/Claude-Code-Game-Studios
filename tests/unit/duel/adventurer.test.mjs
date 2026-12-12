// 모험가 cards, 아서's new skills and player-chosen targets (design/gdd/duel-adventurer.md), on the real rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import './headless.mjs';
import { DEFS, E } from '../../../src/duel/cards.js';
import { sideFor, cardPool, kitOf, comboSlots } from '../../../src/duel/loadout.js';
import { CHAMPS } from '../../../src/duel/champions.js';
const { duel } = await import('../../../src/duel/core.js');

function fresh(seed = 1) {
  duel.start({ seed, me: sideFor({}, 'merlin', {}), foe: sideFor({}, 'merlin', {}) }, { volume: () => 0 });
  const st = E.state();
  for (const s of [st.me, st.foe]) { s.field = []; s.hand = []; s.P = {}; s.will = 10; s.maxWill = 10; }
  st.active = 'me';
  return st;
}
let uid = 70000;
const card = (s, id, enh = false) => { const c = { uid: uid++, id, enh, disc: 0 }; s.hand.push(c); return c; };

test('the 모험가 set has the 17 allies and 11 scrolls as designed, only for 모험가 champions', () => {
  const allies = Object.values(DEFS).filter((d) => d.cls === '모험가' && d.set === 'v2' && !d.deck && d.kind === 'ally');
  const scrolls = Object.values(DEFS).filter((d) => d.cls === '모험가' && d.set === 'v2' && !d.deck && d.kind === 'scroll');
  assert.deepEqual(allies.map((d) => `${d.cost}:${d.atk}/${d.hp}:${d.per}`),
    ['1:1/1:급함', '2:2/1:차분함', '2:1/2:평범함', '4:2/4:평범함', '3:3/3:도전', '4:4/3:평범함', '5:2/5:평범함', '6:3/3:평범함', '6:0/8:평범함', '9:9/7:꼼꼼함', '8:5/5:친근함',
    '4:4/3:평범함', '6:3/3:평범함', '3:2/4:급함', '6:3/7:도전', '5:2/7:평범함', '5:5/5:평범함']);
  assert.deepEqual(scrolls.map((d) => d.cost), [1, 1, 1, 2, 2, 3, 4, 4, 4, 6, 5]);
  assert.ok(cardPool('protagonist').includes('v_rookie'));
  assert.ok(!cardPool('merlin').includes('v_rookie') && !cardPool('merlin').includes('v_sling'));
});

test('아서 has the five new skills', () => {
  assert.deepEqual(CHAMPS.protagonist.skills, ['a_cheer', 'a_scout', 'a_volley', 'a_bandage', 'a_breath']);
  assert.deepEqual(CHAMPS.protagonist.skills.map((id) => DEFS[id].cost), [0, 0, 1, 1, 2]);
});

test('a two-target card hits exactly the two enemies the player picked', () => {
  const { me, foe } = fresh();
  const a = E.summon(foe, 'n_kid'), b = E.summon(foe, 'n_golem'), c = E.summon(foe, 'n_porter');
  E.playCard(me, card(me, 'v_sling'), [a, b]);
  assert.equal(a.hp, 0); assert.equal(b.hp, DEFS.n_golem.hp - 1); assert.equal(c.hp, DEFS.n_porter.hp);
});

test('a two-target card still plays when only one enemy is there, and auto play fills both steps', () => {
  const { me, foe } = fresh();
  const a = E.summon(foe, 'n_golem');
  const c = card(me, 'v_sling');
  assert.deepEqual(E.autoPicks(me, c), [a]);
  E.summon(foe, 'n_kid');
  assert.equal(E.autoPicks(me, c).length, 2);
});

test('어깨 두드리기 buffs a field ally or an ally card in hand', () => {
  const { me } = fresh();
  const f = E.summon(me, 'n_kid'), h = card(me, 'v_twin');
  E.playCard(me, card(me, 'a_cheer'), [f]); assert.equal(f.atk, DEFS.n_kid.atk + 2);
  E.playCard(me, card(me, 'a_cheer', true), [h]); assert.deepEqual([h.mod.atk, h.mod.hp], [3, 1]);
});

test('정찰 draws even with no enemy ally to hit', () => {
  const { me } = fresh();
  const n = me.deck.length, c = card(me, 'a_scout');
  assert.ok(E.canPlay(me, c));
  E.playCard(me, c, []);
  assert.equal(me.deck.length, n - 1);
});

test('붕대 감기 only names hurt allies and heals them fully', () => {
  const { me } = fresh();
  const a = E.summon(me, 'n_golem'), c = card(me, 'a_bandage');
  assert.ok(!E.canPlay(me, c));
  a.hp = 2; E.playCard(me, c, [a]); assert.equal(a.hp, a.max);
});

test('숨 고르기 gives back up to 4 will, never past the maximum', () => {
  const { me } = fresh();
  me.will = 7; E.playCard(me, card(me, 'a_breath'), []); assert.equal(me.will, 9);
  me.will = 2; E.playCard(me, card(me, 'a_breath'), []); assert.equal(me.will, 4);
});

test('부적 두른 견습생 takes no damage from scrolls but does from allies', () => {
  const { me, foe } = fresh();
  const w = E.summon(foe, 'v_ward');
  E.playCard(me, card(me, 'v_trap'), [w]); assert.equal(w.hp, 2);
  const k = E.summon(me, 'n_runner'); E.attack(k, w); assert.equal(w.hp, 0);
});

test('노련한 생존가 survives the first lethal hit with 1 health only under 가속, not the second', () => {
  const { me } = fresh();
  const off = E.summon(me, 'v_vet');
  E.hitAlly(off, 10, true); assert.ok(off.hp <= 0); // 최대 의지 10: no 가속
  me.maxWill = 5; const v = E.summon(me, 'v_vet');
  E.hitAlly(v, 10, true); assert.equal(v.hp, 1);
  E.hitAlly(v, 1, true); assert.equal(v.hp, 0);
});

test('의뢰인 호위병 and 약초꾼 할멈 (only under 향기) get cheaper in hand', () => {
  const { me, foe } = fresh();
  const g = card(me, 'v_guard'), h = card(me, 'v_herb');
  E.hitChamp(me, 1); assert.equal(g.disc, 1); assert.equal(h.disc, 0);
  const a = E.summon(me, 'n_kid'); a.hp = 0; E.cleanup(); assert.equal(h.disc, 0); // no 향기: field 0 vs 0
  E.summon(foe, 'n_golem'); const b = E.summon(me, 'n_kid'); b.hp = 0; E.cleanup(); assert.equal(h.disc, 1); // 향기: 0 vs 1
});

test('길드 선배 gives every ally card in hand +1/+1 when it is removed', () => {
  const { me } = fresh();
  const h = card(me, 'v_twin'), e = E.summon(me, 'v_elder');
  e.hp = 0; E.cleanup();
  assert.deepEqual([h.mod.atk, h.mod.hp], [1, 1]);
});

test('말없는 거인 gains +3/+0 per hit only while alone, and can attack', () => {
  const { me, foe } = fresh();
  const g = E.summon(me, 'v_giant');
  E.hitAlly(g, 1, true); assert.equal(g.atk, 3);
  E.summon(me, 'n_kid'); E.hitAlly(g, 1, true); assert.equal(g.atk, 3);
  const t = E.summon(foe, 'n_golem'); E.attack(g, t); assert.equal(t.hp, DEFS.n_golem.hp - 3);
});

test('지도 수집가 adds two scrolls from outside the deck once, at 12 attack', () => {
  const { me } = fresh();
  const m = E.summon(me, 'v_mapper'); E.cleanup(); assert.equal(me.hand.length, 0);
  m.atk = 12; E.cleanup(); E.cleanup();
  assert.equal(me.hand.length, 2);
  assert.ok(me.hand.every((h) => DEFS[h.id].kind === 'scroll' && !me.deckIds.includes(h.id)));
});

test('미끼 작전, 귀환 신호, 헐값 계약서, 기절 가루 and 소매치기 do what they say', () => {
  const { me, foe } = fresh();
  const a = E.summon(me, 'n_kid'), n = me.hand.length;
  E.playCard(me, card(me, 'v_bait'), [a]); assert.equal(a.hp <= 0 || !me.field.includes(a), true); assert.equal(me.hand.length, n + 2);
  const b = E.summon(me, 'n_porter'); E.playCard(me, card(me, 'v_recall'), [b]); assert.ok(!me.field.includes(b)); assert.ok(me.hand.some((h) => h.id === 'n_porter'));
  const h = me.hand.find((x) => x.id === 'n_porter'); E.playCard(me, card(me, 'v_contract'), [h]); assert.equal(h.disc, 1);
  const t = E.summon(foe, 'n_golem'); E.playCard(me, card(me, 'v_stun'), [t]); assert.ok(t.frozen);
  foe.hand = [{ uid: 1, id: 'n_note' }, { uid: 2, id: 'n_purge' }, { uid: 3, id: 'n_kid' }];
  me.will = 10; E.playCard(me, card(me, 'v_pickpocket'), []); assert.deepEqual(foe.hand.map((x) => x.id), ['n_note', 'n_kid']);
});

test('아서 α brings three skills as 2 + 2 + 1 cards, so the deck is 45', () => {
  const k = kitOf('protagonist', 'a');
  assert.deepEqual(k.skills, ['aa_rush', 'aa_rush', 'aa_supply', 'aa_supply', 'aa_camp']);
  const side = sideFor({}, 'protagonist', Object.fromEntries(comboSlots('protagonist').a.map((x) => [x.slot, x.item])));
  assert.equal(side.combo, 'a'); assert.equal(side.deck.length, 45);
});

test('아서 α: three 모험가 allies give every ally +2/+2, and it goes when they drop below three', () => {
  const { me } = fresh(); me.P = kitOf('protagonist', 'a').P;
  const k = E.summon(me, 'n_kid'), a = E.summon(me, 'v_rookie'), b = E.summon(me, 'v_twin'); E.cleanup();
  assert.equal(k.atk, DEFS.n_kid.atk);
  const c = E.summon(me, 'v_blade'); E.cleanup();
  assert.deepEqual([k.atk, k.max], [DEFS.n_kid.atk + 2, DEFS.n_kid.hp + 2]);
  c.hp = 0; E.cleanup();
  assert.equal(a.atk, DEFS.v_rookie.atk);
});

test('출발 신호 gives three chosen allies 급함 and 차분함 for this turn; 조급한 탐험가 becomes 도전', () => {
  const { me } = fresh();
  const a = E.summon(me, 'n_kid'), b = E.summon(me, 'n_porter'), e = E.summon(me, 'v_eager');
  E.playCard(me, card(me, 'aa_rush'), [a, b, e]);
  assert.deepEqual(a.tpers, ['급함', '차분함']); assert.equal(e.per, '도전'); assert.deepEqual(e.tpers, ['차분함']);
});

test('보급 요청 takes a 모험가 ally and a scroll from the deck', () => {
  const { me } = fresh();
  me.deck = [{ uid: 1, id: 'n_kid' }, { uid: 2, id: 'v_rookie' }, { uid: 3, id: 'n_note' }];
  E.playCard(me, card(me, 'aa_supply'), []);
  assert.deepEqual(me.hand.map((h) => h.id).sort(), ['n_note', 'v_rookie']);
});

test('야영 heals every ally fully; 대식가 용병 gains +1/+0 when healed', () => {
  const { me } = fresh();
  const g = E.summon(me, 'v_glutton'), k = E.summon(me, 'n_golem'); g.hp = 1; k.hp = 2;
  E.playCard(me, card(me, 'aa_camp'), []);
  assert.equal(k.hp, k.max); assert.equal(g.hp, g.max); assert.equal(g.atk, DEFS.v_glutton.atk + 1);
});

test('거리의 싸움꾼 gets +0/+1 whenever it gains attack, also for one turn (숫돌)', () => {
  const { me } = fresh();
  const w = E.summon(me, 'v_brawler');
  E.playCard(me, card(me, 'v_whet'), [w]);
  assert.equal(E.atkOf(w), DEFS.v_brawler.atk + 3); assert.equal(w.max, DEFS.v_brawler.hp + 1);
  E.summon(me, 'v_bard'); assert.equal(w.max, DEFS.v_brawler.hp + 2);
});

test('야전 의무병 gives the chosen ally +1/+3 when summoned', () => {
  const { me } = fresh();
  const k = E.summon(me, 'n_kid'); E.summon(me, 'v_medic', { t: k });
  assert.deepEqual([k.atk, k.max], [DEFS.n_kid.atk + 1, DEFS.n_kid.hp + 3]);
});

test('방패 들어: +0/+3 until my next turn, or no damage at all with three allies', () => {
  const { me } = fresh();
  const a = E.summon(me, 'n_kid');
  E.playCard(me, card(me, 'v_shields'), [a]); assert.equal(a.max, DEFS.n_kid.hp + 3);
  E.summon(me, 'n_porter'); const b = E.summon(me, 'n_golem');
  E.playCard(me, card(me, 'v_shields'), [b]); E.hitAlly(b, 5, true); assert.equal(b.hp, DEFS.n_golem.hp);
});

test('승전 잔치 gives every ally +2/+0; 뒤를 부탁해 moves one ally into another', () => {
  const { me } = fresh();
  const a = E.summon(me, 'n_kid'), b = E.summon(me, 'n_porter');
  E.playCard(me, card(me, 'v_feast'), []); assert.equal(a.atk, DEFS.n_kid.atk + 2);
  me.will = 10; E.playCard(me, card(me, 'v_legacy'), [a, b]);
  assert.ok(!me.field.includes(a)); assert.deepEqual([b.atk, b.max], [DEFS.n_porter.atk + 2 + 3, DEFS.n_porter.hp + 1]);
});

test('뒤를 부탁해 does not hand on the α +2/+2 aura (it stays with the passive)', () => {
  const { me } = fresh(); me.P = kitOf('protagonist', 'a').P;
  const a = E.summon(me, 'v_rookie'), b = E.summon(me, 'v_twin'), c = E.summon(me, 'v_blade'); E.cleanup();
  assert.equal(a.atk, DEFS.v_rookie.atk + 2);
  me.will = 10; E.playCard(me, card(me, 'v_legacy'), [a, c]); E.cleanup();
  assert.equal(c.atk, DEFS.v_blade.atk + DEFS.v_rookie.atk); // aura gone: two 모험가 allies left
});
