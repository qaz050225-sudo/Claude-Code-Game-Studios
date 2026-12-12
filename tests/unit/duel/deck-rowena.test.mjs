// 로웨나 dedicated decks (design/gdd/duel-deck-rowena.md): 6 allies + 3 scrolls per combo and each
// deck engine (정밀도 · 압력 · 포탄 · 부품) on the real rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import './headless.mjs';
import { DEFS, E } from '../../../src/duel/cards.js';
import { sideFor, cardPool, kitOf, defaultDeck, deckProblems } from '../../../src/duel/loadout.js';
import { ROWENA_TUNE as T } from '../../../src/duel/decks/rowena.js';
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

test('each 로웨나 deck has 6 allies and 3 scrolls with the deck fields, in the 마법사 pool', () => {
  const pool = new Set(cardPool('rowena'));
  for (const k of KEYS) {
    const ds = Object.values(DEFS).filter((d) => d.deck === `rowena.${k}`);
    assert.equal(ds.filter((d) => d.kind === 'ally').length, 6, k);
    assert.equal(ds.filter((d) => d.kind === 'scroll').length, 3, k);
    for (const d of ds) {
      assert.equal(d.set, 'v2'); assert.equal(d.cls, '마법사'); assert.ok(d.id.startsWith(`dro_${k}_`), d.id);
      assert.ok(pool.has(d.id), d.id); assert.ok(d.text.length > 0, d.id);
      if (d.kind === 'ally') assert.ok(['중립', '마법사'].includes(d.tribe));
    }
  }
  assert.ok(cardPool('merlin').includes('dro_a_rivet'), 'not deck-locked: another 마법사 may take them');
});

test('each default deck is legal and carries its own deck cards', () => {
  for (const k of KEYS) {
    const d = defaultDeck('rowena', k);
    assert.deepEqual(deckProblems('rowena', k, d), [], k);
    const own = new Set(d.filter((id) => DEFS[id].deck === `rowena.${k}`));
    assert.ok(own.size >= 8, `${k}: ${own.size}`);
    assert.ok(!d.some((id) => DEFS[id].deck && DEFS[id].deck !== `rowena.${k}`), k);
  }
});

test('α: 꼼꼼함 growth adds 정밀도, attack 5 makes a 완성품 once, 오브 spends 정밀도', () => {
  const { me } = fresh(); me.P = kitOf('rowena', 'a').P;
  const g = E.summon(me, 'dro_a_foreman'); g.atk = 4; me.rwPrec = 0;
  E.cleanup(); assert.ok(!g.rwDone);
  me.P.careful(g, me); assert.equal(me.rwPrec, 1);
  g.atk = 5; E.cleanup();
  assert.ok(g.rwDone); assert.equal(me.rwPrec, 1 + T.a.donePrec); const hp = g.max;
  E.cleanup(); assert.equal(g.max, hp, 'only once');
  me.rwPrec = 7; const atk = g.atk;
  E.playCard(me, card(me, 'dro_a_master'));
  assert.equal(g.atk, atk + 2);
  assert.equal(me.rwPrec, T.a.donePrec, '정밀도 emptied, then 오브 itself (4+2) becomes a 완성품');
});

test('α: 출하 시험 hits for the chosen 5+ attack ally', () => {
  const { me, foe } = fresh();
  const m = E.summon(me, 'dro_a_golem'); m.atk = 6; const t = E.summon(foe, 'n_golem');
  E.playCard(me, card(me, 'dro_a_ship'), [m, t]);
  assert.equal(t.hp, DEFS.n_golem.hp - 6);
});

test('β: cheap cards build 압력 and 분출 hits every enemy at the threshold', () => {
  const { me, foe } = fresh(); me.P = kitOf('rowena', 'b').P;
  const t = E.summon(foe, 'n_porter'); const v = E.summon(me, 'dro_b_valve');
  me.rwPress = T.b.ventAt - 2; const hp0 = foe.champ.hp;
  E.playCard(me, card(me, 'dro_b_hiss'), foe.champ); // 1 damage, +1 from the card, +1 from the passive → vent
  assert.equal(me.rwPress, 0);
  assert.equal(foe.champ.hp, hp0 - 1 - T.b.ventDmg);
  assert.equal(t.hp, DEFS.n_porter.hp - T.b.ventDmg);
  assert.equal(v.atk, DEFS.dro_b_valve.atk + 1);
});

test('β: 배출 turns the stored 압력 into champion damage; without the passive 압력 never vents', () => {
  const { me, foe } = fresh();
  me.rwPress = 3; const hp0 = foe.champ.hp;
  E.playCard(me, card(me, 'dro_b_release'));
  assert.equal(foe.champ.hp, hp0 - 3); assert.equal(me.rwPress, 0);
  me.rwPress = 0; for (let i = 0; i < 8; i++) E.playCard(me, card(me, 'dro_b_hiss'), foe.champ);
  assert.equal(me.rwPress, 8);
});

test('γ: scrolls load 포탄, 불굴 fires them all at turn start (거포 +1 each)', () => {
  const { me, foe } = fresh(); me.P = kitOf('rowena', 'g').P;
  E.playCard(me, card(me, 'dro_g_cast')); assert.equal(me.rwShell, 2);
  me.rwShell = 4; E.summon(me, 'dro_g_cannon');
  const hp0 = foe.champ.hp;
  me.maxWill = 9; me.P.turnStart(me); assert.equal(me.rwShell, 4, 'no fire below 불굴');
  me.maxWill = 10; me.P.turnStart(me);
  assert.equal(me.rwShell, 0);
  assert.equal(foe.champ.hp, hp0 - T.g.champTick - 4 * (T.g.shellDmg + T.g.cannonPlus)); // empty enemy field: every shell hits the champion
});

test('일반: my allies dying leave 부품 and enough parts assemble a 시제품 골렘', () => {
  const { me } = fresh(); me.P = kitOf('rowena', 'n').P; me.rwPart = 0;
  const kid = E.summon(me, 'dro_n_scav'); const junk = E.summon(me, 'dro_n_junk'); E.cleanup();
  kid.hp = 0; E.cleanup(); // 꼼꼼함 +2 from the passive, +1 from the card
  assert.equal(me.rwPart, T.n.partCareful + 1);
  assert.equal(junk.atk, DEFS.dro_n_junk.atk + 1);
  const x = E.summon(me, 'n_kid'); E.playCard(me, card(me, 'dro_n_strip'), x); // +1 death, +2 card → 6 ≥ 5
  assert.equal(me.field.filter((o) => o.id === T.n.golem).length, 1);
  assert.equal(me.rwPart, T.n.partCareful + 1 + T.n.partAlly + 2 - T.n.partsPerGolem);
});
