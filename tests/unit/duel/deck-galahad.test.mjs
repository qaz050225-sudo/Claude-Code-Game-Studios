// 갤러해드 dedicated deck cards and combo engines (design/gdd/duel-deck-galahad.md), on the real rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import './headless.mjs';
import { DEFS, E } from '../../../src/duel/cards.js';
import { sideFor, cardPool, kitOf, defaultDeck, deckProblems } from '../../../src/duel/loadout.js';
import { GL } from '../../../src/duel/decks/galahad.js';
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
const P = (k) => kitOf('galahad', k).P;
const KEYS = ['a', 'b', 'g', 'n'];

test('each 갤러해드 deck has 6 dedicated allies and 3 scrolls, cls 사제, open to every 사제 champion', () => {
  for (const k of KEYS) {
    const mine = Object.values(DEFS).filter((d) => d.deck === `galahad.${k}` && !d.token);
    assert.equal(mine.filter((d) => d.kind === 'ally').length, 6, k);
    assert.equal(mine.filter((d) => d.kind === 'scroll').length, 3, k);
    for (const d of mine) {
      assert.equal(d.set, 'v2'); assert.equal(d.cls, '사제'); assert.ok(d.id.startsWith(`dgl_${k}_`));
      if (d.kind === 'ally') assert.ok(['중립', '사제'].includes(d.tribe));
      assert.ok(cardPool('galahad').includes(d.id) && cardPool('bas').includes(d.id), d.id);
    }
  }
});

test('each default deck is legal and carries its own deck cards, not the other three', () => {
  for (const k of KEYS) {
    const ids = defaultDeck('galahad', k);
    assert.deepEqual(deckProblems('galahad', k, ids), [], k);
    const own = Object.values(DEFS).filter((d) => d.deck === `galahad.${k}` && !d.token).map((d) => d.id);
    for (const id of own) assert.ok(ids.includes(id), `${k}: ${id}`);
    assert.ok(!ids.some((id) => DEFS[id].deck && DEFS[id].deck !== `galahad.${k}`), k);
  }
});

test('α: healing gives 이슬 (two under 향기), and 이슬 3 cuts damage to my allies by 1', () => {
  const { me, foe } = fresh(); me.P = P('a'); me.champ.hp = 10;
  E.healChamp(me, 2); assert.equal(me.glDew, 1); // no 향기: 1
  E.summon(foe, 'n_kid'); // now 향기 (0 < 1)
  E.healChamp(me, 2); assert.equal(me.glDew, 3);
  const o = E.summon(me, 'n_porter'); E.summon(foe, 'n_kid'); // keep 향기 off is fine: armor reads 이슬
  E.hitAlly(o, 3); assert.equal(o.hp, DEFS.n_porter.hp - 2);
  me.glDew = GL.dewArmorAt - 1; E.hitAlly(o, 1); assert.equal(o.hp, DEFS.n_porter.hp - 3);
});

test('α: 이슬 방패 수사 spends 이슬 to block, 성녀 spends all 이슬 as an AoE', () => {
  const { me, foe } = fresh(); me.glDew = 1;
  const w = E.summon(me, 'dgl_a_warden');
  E.hitAlly(w, 3); assert.equal(w.hp, DEFS.dgl_a_warden.hp); assert.equal(me.glDew, 0);
  E.hitAlly(w, 3); assert.equal(w.hp, DEFS.dgl_a_warden.hp - 3);
  const t = E.summon(foe, 'n_golem'); me.glDew = 7;
  E.playCard(me, card(me, 'dgl_a_saint'));
  assert.equal(t.hp, DEFS.n_golem.hp - 3); assert.equal(me.glDew, 0);
});

test('α: 안개 성역 freezes every enemy with 이슬 4, else only the strongest', () => {
  const { me, foe } = fresh();
  const a = E.summon(foe, 'n_kid'), b = E.summon(foe, 'n_porter');
  E.playCard(me, card(me, 'dgl_a_sanct')); assert.deepEqual([a.frozen, b.frozen], [false, true]);
  b.frozen = false; me.glDew = 4;
  E.playCard(me, card(me, 'dgl_a_sanct')); assert.deepEqual([a.frozen, b.frozen, me.glDew], [true, true, 0]);
});

test('β: starts wounded; every heal adds 빛 and 빛 3 bursts on the enemy champion and allies', () => {
  const st = fresh(); const { me, foe } = st; me.P = P('b');
  me.champ.hp = me.champ.max; me.P.duelStart(me); assert.equal(me.champ.hp, me.champ.max - GL.woundStart);
  const t = E.summon(foe, 'n_golem'), hp0 = foe.champ.hp;
  E.healChamp(me, 1); E.healChamp(me, 1); assert.equal(me.glLight, 2); assert.equal(foe.champ.hp, hp0);
  E.healChamp(me, 1);
  assert.equal(me.glLight, 0); assert.equal(foe.champ.hp, hp0 - GL.burstChamp); assert.equal(t.hp, DEFS.n_golem.hp - GL.burstAlly);
  me.champ.hp = me.champ.max; E.healChamp(me, 3); assert.equal(me.glLight, 0); // a heal at full health is no heal
});

test('β: 정죄의 빛 spends all 빛 for extra damage; 헌신 costs 0 under β', () => {
  const { me, foe } = fresh(); me.glLight = 2; const hp0 = foe.champ.hp;
  E.playCard(me, card(me, 'dgl_b_smite'), foe.champ); assert.equal(foe.champ.hp, hp0 - 4); assert.equal(me.glLight, 0);
  me.P = P('b'); me.will = 0; me.champ.hp = 10;
  assert.ok(E.playCard(me, card(me, 'dgl_b_devote'))); assert.equal(me.champ.hp, 12); assert.equal(me.glLight, 2);
});

test('β: 맹세의 성기사 hits the enemy champion once per healing action, never on the enemy turn by itself', () => {
  const st = fresh(); const { me, foe } = st; me.champ.hp = 10;
  E.summon(me, 'dgl_b_paladin'); const hp0 = foe.champ.hp;
  E.playCard(me, card(me, 'dgl_b_devote')); assert.equal(foe.champ.hp, hp0 - 1);
  E.cleanup(); assert.equal(foe.champ.hp, hp0 - 1);
});

test('γ: three cards of cost 5+ complete the 성배 and hand out 성배의 기사 once', () => {
  const { me } = fresh(); me.P = P('g');
  E.playCard(me, card(me, 'dgl_g_bishop')); me.will = 10;
  E.playCard(me, card(me, 'dgl_g_quest')); me.will = 10; // cost 3: no 성배
  assert.equal(me.glGrail, 1);
  E.playCard(me, card(me, 'dgl_g_chalice')); me.will = 10;
  assert.ok(!me.hand.some((h) => h.id === 'dgl_g_knight'));
  E.playCard(me, card(me, 'dgl_g_relic')); me.will = 10;
  assert.equal(me.hand.filter((h) => h.id === 'dgl_g_knight').length, 1);
  me.field = []; E.playCard(me, card(me, 'dgl_g_bishop'));
  assert.equal(me.hand.filter((h) => h.id === 'dgl_g_knight').length, 1);
});

test('γ: 성배 시종 wakes under 불굴; 성물 관리인 discounts the dearest 5+ card', () => {
  const { me } = fresh(); const p = E.summon(me, 'dgl_g_page');
  assert.equal(E.atkOf(p), DEFS.dgl_g_page.atk + 3);
  me.maxWill = 9; assert.equal(E.atkOf(p), DEFS.dgl_g_page.atk);
  const k = E.summon(me, 'dgl_g_keeper'); const big = card(me, 'dgl_g_descent'); card(me, 'dgl_g_bishop');
  DEFS.dgl_g_keeper.startTurn(k, me); assert.equal(big.disc, 1);
});

test('일반: 환대 counts 친근함 summons; 3 gives +1 attack, 4 heals at turn end, 6 makes every summon 친근함', () => {
  const { me } = fresh(); me.P = P('n'); me.champ.hp = 5;
  const a = E.summon(me, 'dgl_n_host'); E.summon(me, 'dgl_n_host');
  assert.equal(E.atkOf(a), DEFS.dgl_n_host.atk);
  E.summon(me, 'dgl_n_host'); assert.equal(me.glHosp, GL.hospAtk); assert.equal(E.atkOf(a), DEFS.dgl_n_host.atk + 1);
  const plain = E.summon(me, 'n_kid'); assert.equal(me.glHosp, 3); assert.equal(plain.per, '평범함');
  E.summon(me, 'dgl_n_host'); me.P.turnEnd(me); assert.equal(me.champ.hp, 5 + 4);
  me.field = []; me.glHosp = GL.hospAll;
  const late = E.summon(me, 'n_kid'); assert.equal(late.per, '친근함');
});

test('일반: 환대의 악사 befriends an ally, 우정의 맹세 hits for twice the 친근함 count', () => {
  const { me, foe } = fresh(); const kid = E.summon(me, 'n_kid');
  E.playCard(me, card(me, 'dgl_n_minstrel'), kid); assert.equal(kid.per, '친근함');
  const t = E.summon(foe, 'n_golem');
  E.playCard(me, card(me, 'dgl_n_pact'), t); assert.equal(t.hp, DEFS.n_golem.hp - 4);
});
