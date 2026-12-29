// PROTOTYPE - NOT FOR PRODUCTION
// 룰 테스트: node --test tests/engine.test.js
const test = require('node:test'), A = require('node:assert/strict');
for (const f of ['config', 'js/cards', 'js/themes', 'js/engine', 'js/ai']) require('../' + f + '.js');
const E = Engine, G1 = -2;
/** 원하는 영웅으로 시작해 r라운드까지 넘긴 판. 패는 비우고 정신은 10으로 둔다. */
const game = (h0 = ['dawn', 'taoist'], h1 = ['dawn', 'taoist'], round = 1) => {
  const cards = { c04: 40 }, s = E.create({ decks: [{ heroes: h0, cards }, { heroes: h1, cards }], seed: 3, first: 0 });
  E.act(s, 0, { type: 'mulligan', uids: [] }); E.act(s, 1, { type: 'mulligan', uids: [] });
  E.dev.toRound(s, round); for (const P of s.P) { P.hand = []; P.mind = 10; P.max = 10; } return s;
};
const give = (s, p, id) => { E.dev.add(s, p, id); return s.P[p].hand.at(-1).uid; };
const play = (s, p, id, x = {}) => { s.turn = p; E.act(s, p, { type: 'play', uid: give(s, p, id), ...x }); return s; };
const put = (s, p, id) => { E.dev.summon(s, p, id); return s.P[p].field.at(-1); };
const hero = (s, p, i = 0) => s.P[p].heroes[i];

test('정신은 라운드마다 1씩 오르고 무료 정신은 최대치를 넘지 못한다', () => {
  const s = game(undefined, undefined, 3); s.P[0].mind = s.P[0].max = 3; s.turn = 0;
  A.equal(E.canFree(s, 0), false); s.P[0].mind = 1; E.act(s, 0, { type: 'free' }); A.equal(s.P[0].mind, 2); A.equal(E.canFree(s, 0), false);
  E.dev.toRound(s, 7); s.turn = 0; s.P[0].mind = 1; A.equal(E.canFree(s, 0), true); E.act(s, 0, { type: 'free' }); A.equal(E.canFree(s, 0), false);
  E.dev.toRound(s, 8); s.turn = 0; s.P[0].mind = 1; A.equal(E.canFree(s, 0), false);
});
test('필드가 꽉 차면 기존 유닛을 제거하고 소환하며 의지가 발동한다', () => {
  const s = game(); const a = put(s, 0, 'c08'); while (s.P[0].field.length < tune.field_max) put(s, 0, 'c04'); const foe = put(s, 1, 'c04');
  A.throws(() => play(s, 0, 'c04')); play(s, 0, 'c04', { replace: a.uid });
  A.equal(s.P[0].field.length, tune.field_max); A.equal(foe.hp, 2);
});
test('준비 라운드: 기습은 보석을 때리고 제거된다. 일반 유닛은 공격할 수 없다', () => {
  const s = game(); play(s, 0, 'c03', { attack: G1 }); A.equal(s.P[1].gem, 18); A.equal(s.P[0].field.length, 0);
  put(s, 0, 'c04'); s.turn = 0; A.equal(E.attackers(s, 0).length, 0);
});
test('수비는 준비 라운드의 기습을 막는다. 라운드마다 1번', () => {
  const s = game(); const g = put(s, 1, 'c02'); play(s, 0, 'c03', { attack: G1 }); A.equal(s.phase, 'response');
  E.act(s, 1, { type: 'respond', guards: [{ g: g.uid, a: s.atk.list[0].a }] });
  A.equal(s.P[1].gem, 20); A.equal(g.hp, 3); play(s, 0, 'c03', { attack: G1 }); A.equal(s.P[1].gem, 18);
});
test('7라운드부터 기습 유닛은 공격해도 제거되지 않고, 보석은 영웅이 죽어야 열린다', () => {
  const s = game(undefined, undefined, 7); A.equal(s.token, 1); const u = put(s, 1, 'c03'); s.turn = 1;
  A.equal(E.attackTargets(s, 1, u).includes(-1), false); E.dev.kill(s, hero(s, 0).uid); A.equal(E.attackTargets(s, 1, u).includes(-1), true);
  E.act(s, 1, { type: 'attack', list: [{ a: u.uid, t: -1 }] }); A.equal(s.P[0].gem, 18); A.equal(u.dead, false); A.equal(E.attackers(s, 1).length, 0);
});
test('여럿이 한 대상을 치면 모두 반격받고, 치명은 두 번 치되 반격은 한 번', () => {
  const s = game(undefined, undefined, 7); const a = put(s, 1, 'c04'), b = put(s, 1, 'c09'), t = put(s, 0, 'c10'); s.turn = 1;
  E.act(s, 1, { type: 'attack', list: [{ a: a.uid, t: t.uid }, { a: b.uid, t: t.uid }] });
  A.equal(t.dead, true); A.equal(a.dead, true); A.equal(b.dead, true); // 3 + 4x2 = 11 >= 7, 반격 7씩
});
test('대응은 마지막부터 거꾸로 처리한다', () => {
  const s = game(undefined, undefined, 7); const a = put(s, 1, 'c04'), t = put(s, 0, 'c01'); const veil = give(s, 0, 'c12'), arrow = give(s, 1, 'c11'); s.turn = 1; s.P[0].heroes[1].dead = true; s.P[0].heroes[1].hp = 0;
  E.act(s, 1, { type: 'attack', list: [{ a: a.uid, t: t.uid }] }); E.act(s, 0, { type: 'respond', uid: veil, target: t.uid });
  E.act(s, 1, { type: 'respond', uid: arrow, target: t.uid }); if (s.phase === 'response') E.act(s, s.turn, { type: 'respond' });
  A.equal(t.dead, true); // 화살이 장막보다 먼저 처리됨
});
test('무신: 라운드마다 첫 강화 +1, 각성 8에 진화', () => {
  const s = game(['war', 'guardian']), w = hero(s, 0); play(s, 0, 'a9', { target: w.uid }); A.equal(w.atk, 7); play(s, 0, 'a9', { target: w.uid }); A.equal(w.atk, 9); A.equal(w.evolved, false);
  s.P[0].mind = 10; play(s, 0, 'a9', { target: w.uid }); play(s, 0, 'a8', { target: w.uid }); A.equal(w.evolved, true); A.equal(w.atk, 13); A.equal(w.max, 18);
});
test('수호신: 진화 다음 라운드부터 보석 피해를 대신 받고 남은 피해는 보석으로', () => {
  const s = game(['dawn', 'taoist'], ['guardian', 'dawn']), g = hero(s, 1); E.dev.evolve(s, g.uid); play(s, 0, 'c03', { attack: G1 }); A.equal(s.P[1].gem, 18);
  E.dev.toRound(s, 2); g.hp = 1; s.P[0].mind = 10; play(s, 0, 'c03', { attack: G1 }); A.equal(g.dead, true); A.equal(s.P[1].gem, 17);
});
test('학자 군주: 두 번째 주문에 드로우, 지식 2번에 진화, 복사본은 다시 복사되지 않는다', () => {
  const s = game(['scholar', 'dawn']), h = hero(s, 0); s.P[0].mind = 99; const n = s.P[0].deck.length;
  play(s, 0, 'c12', { target: h.uid }); A.equal(s.P[0].deck.length, n); play(s, 0, 'c12', { target: h.uid }); A.equal(s.P[0].deck.length, n - 1);
  play(s, 0, 'b7'); A.equal(s.P[0].deck.length, n - 3); play(s, 0, 'b7'); A.equal(h.evolved, true); s.P[0].hand = [];
  play(s, 0, 'c12', { target: h.uid }); const c = s.P[0].hand[0]; A.equal(c.id, 'c12'); A.equal(E.cost(s, 0, c), 1); s.turn = 0; E.act(s, 0, { type: 'play', uid: c.uid, target: h.uid }); A.equal(s.P[0].hand.length, 0);
});
test('명장: 두 번 버티면 진화하고 적 유닛을 골라 제거한다. 없으면 영웅에게 10', () => {
  let s = game(['admiral', 'dawn']), h = hero(s, 0); const a = put(s, 1, 'c04'), b = put(s, 1, 'c04');
  for (let i = 0; i < 2; i++) play(s, 1, 'c11', { target: h.uid });
  A.equal(s.phase, 'choice'); A.equal(s.turn, 0); E.act(s, 0, { type: 'choose', target: b.uid }); A.equal(b.dead, true); A.equal(a.dead, false); A.equal(s.phase, 'main');
  s = game(['admiral', 'dawn']); E.dev.evolve(s, hero(s, 0).uid); A.equal(s.P[1].heroes.some(x => x.max - x.hp === 10), true);
  s = game(['admiral', 'dawn'], undefined, 8); A.equal(hero(s, 0).evolved, false); E.dev.nextRound(s); A.equal(hero(s, 0).evolved, true);
});
test('도사: 첫 피해 주문 +1, 누적 10에 진화', () => {
  const s = game(['taoist', 'dawn']), h = hero(s, 0), t = hero(s, 1); s.P[0].mind = 99; play(s, 0, 'c11', { target: t.uid }); A.equal(t.max - t.hp, 3); play(s, 0, 'c11', { target: t.uid }); A.equal(t.max - t.hp, 5);
  play(s, 0, 'b6', { target: t.uid }); A.equal(t.max - t.hp, 10); A.equal(h.cnt, 10); A.equal(h.evolved, true);
});
test('하나 영웅: 5번 소환하면 진화하고, 그 뒤 소환된 유닛이 +2/+0을 받는다', () => {
  const s = game(['hana', 'haru']), h = hero(s, 0); s.P[0].mind = 99; for (let i = 0; i < tune.evo_hana; i++) play(s, 0, 'h1', { replace: s.P[0].field.length < tune.field_max ? undefined : s.P[0].field[0].uid });
  A.equal(h.evolved, true); const atk = DEFS.h1.atk; A.ok(s.P[0].field.every(u => u.atk === atk + 2)); play(s, 0, 'h1', { replace: s.P[0].field[0].uid }); A.equal(s.P[0].field[0].atk, atk + 2); A.equal(h.atk, 4);
});
test('하루 영웅: 하루마다 +0/+1, 6번에 진화, 비용 -1과 장착', () => {
  const s = game(['haru', 'hana']), h = hero(s, 0); s.P[0].mind = 99; for (let i = 0; i < 3; i++) play(s, 0, 'f2'); A.equal(h.evolved, true); A.equal(h.max, DEFS.haru.hp + 6 + DEFS.haru.evo.h); A.equal(s.P[0].hand.length, 6); A.equal(E.cost(s, 0, s.P[0].hand[0]), 0);
  const c = s.P[0].hand.find(c => c.id === 'f2') || { id: 'f2', dc: 0 }; A.equal(E.cost(s, 0, c), 2); s.P[0].hand = []; const atk = h.atk; play(s, 0, 'h4', { mode: 'equip', target: h.uid }); A.equal(h.atk, atk + DEFS.h4.atk); A.equal(s.P[0].field.length, 0);
});
test('덱을 다 뽑으면 패배한다', () => { const s = game(); s.P[0].deck.splice(1); s.turn = 0; E.dev.draw(s, 0); A.equal(s.winner, 1); });
test('같은 씨앗은 같은 판이 되고, 무작위 대전 60판이 끝까지 간다', () => {
  A.deepEqual(aiMatch([STARTERS[0], STARTERS[1]], 9).state.P, aiMatch([STARTERS[0], STARTERS[1]], 9).state.P);
  for (let i = 0; i < 60; i++) { const r = aiMatch([STARTERS[i % 4], STARTERS[(i * 3 + 1) % 4]], i + 100, i % 3); A.notEqual(r.winner, null); for (const P of r.state.P) { A.ok(P.field.length <= tune.field_max); A.ok(P.hand.length <= 10); } }
});
test('기본 덱은 모두 규칙에 맞는다', () => { for (const d of STARTERS) A.deepEqual(E.checkDeck(d), [], d.name); });
test('끝난 판은 over에 머문다: 공격으로 보석을 깨도 차례와 큐가 움직이지 않고 승리는 한 번만', () => {
  for (const how of ['respond', 'direct', 'ambush', 'spell']) {
    const s = how === 'ambush' ? game() : game(undefined, undefined, 7); s.ev = []; const p = how === 'ambush' ? 0 : s.token, q = 1 - p; s.P[q].gem = 1; if (how !== 'ambush') E.dev.kill(s, hero(s, q).uid); s.turn = p; s.phase = 'main';
    if (how === 'ambush') play(s, 0, 'c03', { attack: G1 });
    else if (how === 'spell') { E.dev.evolve(s, hero(s, p, 1).uid); let n = 0; while (s.winner === null && n++ < 60) { s.phase = 'main'; s.queue = []; s.P[p].mind = 10; play(s, p, 'b6', { target: hero(s, q, 1).uid }); hero(s, q, 1).hp = 18; } }
    else { const u = put(s, p, 'c04'); if (how === 'respond') give(s, q, 'b6'); E.act(s, p, { type: 'attack', list: [{ a: u.uid, t: -1 - q }] }); if (s.phase === 'response') E.act(s, q, { type: 'respond' }); }
    A.equal(s.winner, p, how); A.equal(s.phase, 'over', how); A.deepEqual(s.queue, [], how); A.equal(s.ev.filter(e => e.t === 'win').length, 1, how); A.throws(() => E.act(s, s.turn, { type: 'pass' }));
  }
});
test('AI끼리 붙인 판은 모두 over로 끝난다', () => { for (let k = 0; k < STARTERS.length; k++) { const { state: s } = aiMatch([STARTERS[k], STARTERS[(k + 3) % STARTERS.length]], 900 + k, 0); A.notEqual(s.winner, null); A.equal(s.phase, 'over'); A.deepEqual(s.queue, []); } });
