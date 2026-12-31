// PROTOTYPE - NOT FOR PRODUCTION
// 룰 테스트: node --test tests/engine.test.js
const test = require('node:test'), A = require('node:assert/strict');
for (const f of ['config', 'js/cards', 'js/themes', 'js/engine', 'js/ai']) require('../' + f + '.js');
const E = Engine;
/** 원하는 영웅으로 시작해 r라운드까지 넘긴 판. 패는 비우고 정신은 10으로 둔다. 능력이 라운드마다 켜지지 않는 영웅으로 시작한다 */
const game = (h0 = ['war', 'scholar'], h1 = ['war', 'scholar'], round = 1) => {
  const cards = { c04: 40 }, s = E.create({ decks: [{ heroes: h0, cards }, { heroes: h1, cards }], seed: 3, first: 0 });
  E.act(s, 0, { type: 'mulligan', uids: [] }); E.act(s, 1, { type: 'mulligan', uids: [] });
  E.dev.toRound(s, round); for (const P of s.P) { P.hand = []; P.mind = 10; P.max = 10; } s.turn = 0; s.ev = []; return s;
};
const give = (s, p, id) => { E.dev.add(s, p, id); return s.P[p].hand.at(-1).uid; };
const play = (s, p, id, x = {}) => { s.turn = p; E.act(s, p, { type: 'play', uid: give(s, p, id), ...x }); return s; };
/** 지난 라운드부터 서 있던 유닛 */
const put = (s, p, id) => { E.dev.summon(s, p, id); return s.P[p].field.at(-1); };
const hero = (s, p, i = 0) => s.P[p].heroes[i];
/** 영웅을 앞으로 세운다 */
const stand = (s, p, i = 0) => { E.dev.place(s, hero(s, p, i).uid, true); return hero(s, p, i); };
/** p가 이번 라운드에 공격할 수 있는 판 */
const armed = (s, p = 0) => { s.P[p].right = true; s.turn = p; return s; };
const CARDS = Object.values(DEFS).filter(d => d.type !== 'hero');
const hit = (s, a, t) => E.act(s, a.p, { type: 'attack', a: a.uid, t: t.uid });

test('정신은 라운드마다 1씩 오르고 무료 정신은 최대치를 넘지 못한다', () => {
  const s = game(undefined, undefined, 3); s.P[0].mind = s.P[0].max = 3;
  A.equal(E.canFree(s, 0), false); s.P[0].mind = 1; E.act(s, 0, { type: 'free' }); A.equal(s.P[0].mind, 2); A.equal(s.turn, 0, '차례를 쓰지 않는다'); A.equal(E.canFree(s, 0), false);
  E.dev.toRound(s, 7); s.turn = 0; A.equal(s.P[0].max, 7); s.P[0].mind = 1; E.act(s, 0, { type: 'free' }); E.dev.nextRound(s); s.turn = 0; s.P[0].mind = 1; A.equal(E.canFree(s, 0), false, '판에 두 번까지');
});
test('유닛은 가운데, 왼쪽, 오른쪽, 맨 왼쪽, 맨 오른쪽 차례로 저절로 선다', () => {
  const s = game(), lanes = []; s.P[0].mind = 99; for (let i = 0; i < 5; i++) { play(s, 0, 'c04'); lanes.push(s.P[0].field.at(-1).lane); } A.deepEqual(lanes, [2, 1, 3, 0, 4]);
  const t = game(); stand(t, 0); play(t, 0, 'c04'); A.equal(t.P[0].field[0].lane, 1, '가운데에 영웅이 서 있으면 그다음 칸'); E.dev.kill(t, t.P[0].field[0].uid); play(t, 0, 'c04'); A.equal(t.P[0].field[0].lane, 1, '빈 칸이 생기면 앞 차례의 칸부터');
});
test('필드가 꽉 차면 물러날 유닛을 골라야 소환된다', () => {
  const s = game(), a = put(s, 0, 'c04'); while (E.room(s, 0)) put(s, 0, 'c04'); A.equal(s.P[0].field.length, 5); const id = give(s, 0, 'c10'), n = s.P[0].mind; A.throws(() => E.act(s, 0, { type: 'play', uid: id })); A.equal(s.P[0].mind, n, '거절하면 정신이 그대로다');
  E.act(s, 0, { type: 'play', uid: id, replace: a.uid }); A.equal(s.P[0].field.length, 5); A.equal(a.dead, true); A.equal(s.P[0].field.at(-1).lane, a.lane); s.turn = 0; A.deepEqual(E.heroMoves(s, 0), [], '빈칸이 없으면 영웅은 나설 수 없다');
});
test('포인트는 15까지 쌓이고, 10을 쓰면 다음 라운드 한 번만 공격할 수 있다', () => {
  const s = game(['war', 'dawn']); play(s, 0, 'a1'); A.equal(s.P[0].point, 2); play(s, 0, 'f1'); A.equal(s.P[0].point, 5); s.turn = 0; A.equal(E.canRight(s, 0), false); A.throws(() => E.act(s, 0, { type: 'right' }));
  E.dev.point(s, 0, 14); play(s, 0, 'f1'); A.equal(s.P[0].point, 15); const full = s.ev.filter(e => e.t === 'point').at(-1); A.deepEqual([full.n, full.now], [1, 15]);
  const u = put(s, 0, 'c04'), t = put(s, 1, 'c04'); s.turn = 0; s.passes = 1; E.act(s, 0, { type: 'right' }); A.deepEqual([s.P[0].point, s.P[0].next, s.P[0].right, s.turn, s.passes], [5, true, false, 0, 0]); A.throws(() => hit(s, u, t), '산 라운드에는 공격할 수 없다');
  E.dev.point(s, 0, 15); A.equal(E.canRight(s, 0), false, '한 라운드에 한 번'); E.dev.nextRound(s); s.turn = 0; A.deepEqual([s.P[0].right, s.P[0].next], [true, false]); A.ok(E.attackers(s, 0).length); E.dev.nextRound(s); s.turn = 0; A.equal(s.P[0].right, false); A.throws(() => hit(s, u, t));
});
test('공격권을 사면 상대에게 준비할 차례가 한 번은 돌아간다', () => { const s = game(); s.turn = 1; E.act(s, 1, { type: 'pass' }); E.dev.point(s, 0, 10); E.act(s, 0, { type: 'right' }); const r = s.round; E.act(s, 0, { type: 'pass' }); A.deepEqual([s.round, s.turn], [r, 1]); });
test('한 명씩, 맞은편과 상관없이 고른 대상을 때린다. 차례는 넘어가지 않고 서로 다친다', () => {
  const s = armed(game()), a = put(s, 0, 'c04'), b = put(s, 0, 'c02'), t = put(s, 1, 'c02'), far = put(s, 1, 'a7'); hit(s, a, far); A.deepEqual([far.hp, a.dead, s.turn], [3, true, 0], '반격');
  hit(s, b, t); A.deepEqual([t.hp, b.hp, s.turn], [2, 2, 0]); A.throws(() => hit(s, b, t), '한 라운드에 한 번'); E.act(s, 0, { type: 'pass' }); A.equal(s.turn, 1); E.act(s, 1, { type: 'pass' }); A.equal(b.hits, 0, '라운드가 바뀌면 다시 때릴 수 있다');
});
test('공격한 뒤에도 카드를 낼 수 있고, 상대 차례가 지난 뒤에도 남은 공격을 할 수 있다', () => { const s = armed(game()), a = put(s, 0, 'c02'), b = put(s, 0, 'c02'), t = put(s, 1, 'a7'); hit(s, a, t); play(s, 0, 'c04'); A.equal(s.turn, 1); E.act(s, 1, { type: 'pass' }); hit(s, b, t); A.equal(t.hp, 3); });
test('갓 나온 유닛은 다음 라운드부터, 영웅은 나선 라운드에 바로 공격한다', () => {
  const s = armed(game()), t = put(s, 1, 'c10'); play(s, 0, 'c04'); s.turn = 0; const u = s.P[0].field[0]; A.throws(() => hit(s, u, t)); const h = hero(s, 0); E.act(s, 0, { type: 'hero', uid: h.uid }); A.deepEqual(E.attackers(s, 0).map(e => e.uid), [h.uid]); hit(s, h, t); A.equal(t.hp, 4);
  E.dev.nextRound(s); armed(s); hit(s, u, t); A.equal(t.dead, true);
});
test('앞의 영웅은 뒤의 영웅을 지킨다. 앞에 영웅이 없으면 뒤의 영웅도 맞는다', () => {
  const s = armed(game()), a = put(s, 0, 'c04'), [x, y] = s.P[1].heroes, u = put(s, 1, 'c04'); A.deepEqual(E.prey(s, 0).map(e => e.uid).sort(), [x, y, u].map(e => e.uid).sort()); stand(s, 1); A.deepEqual(E.prey(s, 0).map(e => e.uid).sort(), [x, u].map(e => e.uid).sort(), '유닛은 영웅을 가리지 않는다');
  A.throws(() => hit(s, a, y)); hit(s, a, x); A.equal(x.hp, DEFS.war.hp - 4); const r = armed(game()), b = put(r, 0, 'c04'); hit(r, b, hero(r, 1, 1)); A.equal(hero(r, 1, 1).hp, DEFS.scholar.hp - 4); A.equal(b.hp, 4 - DEFS.scholar.atk, '뒤의 영웅도 반격한다');
});
test('공격권이 없어도 주문과 유닛과 영웅의 효과로 쓰러뜨릴 수 있다', () => { const s = game(), t = put(s, 1, 'c03'); play(s, 0, 'c11', { target: t.uid }); A.equal(t.dead, true); const h = hero(s, 1, 1); stand(s, 1); const n = h.hp; play(s, 0, 'c11', { target: h.uid }); A.equal(h.hp, n - 2, '주문은 뒤의 영웅도 고른다'); });
test('치명: 같은 대상이든 다른 대상이든 두 번 때리고, 때릴 때마다 반격받는다', () => {
  const s = armed(game()), a = put(s, 0, 'c09'), t = put(s, 1, 'a7'); t.atk = 1; hit(s, a, t); hit(s, a, t); A.deepEqual([t.dead, a.hp], [true, 4]); A.throws(() => hit(s, a, hero(s, 1))); const r = armed(game()), b = put(r, 0, 'c09'), x = put(r, 1, 'c01'), y = put(r, 1, 'c01'); hit(r, b, x); hit(r, b, y); A.deepEqual([x.dead, y.dead, b.hp], [true, true, 4]);
});
test('무자비: 공격할 때 반격받지 않지만, 맞을 때는 똑같이 다친다', () => { const s = armed(game()), a = put(s, 0, 'c03'), t = put(s, 1, 'a7'), full = t.hp; hit(s, a, t); A.deepEqual([a.hp, t.hp], [1, full - a.atk]); armed(s, 1); hit(s, t, a); A.deepEqual([a.dead, t.hp], [true, Math.max(0, full - 2 * a.atk)], '맞은 쪽의 반격은 그대로다'); });
test('저항: 주문 피해만 막는다. 회피: 어떤 피해든 한 번 막고 사라진다', () => {
  const s = armed(game()), r = put(s, 1, 'a4'), d = put(s, 1, 'c06'), a = put(s, 0, 'c02'); play(s, 0, 'c15', { target: r.uid }); A.equal(r.hp, 5); play(s, 0, 'c15', { target: r.uid }); A.equal(r.hp, 5, '저항은 닳지 않는다'); s.turn = 0; hit(s, a, r); A.equal(r.hp, 3);
  play(s, 0, 'c15', { target: d.uid }); A.deepEqual([d.hp, d.kw['회피']], [3, undefined]); A.equal(s.ev.filter(e => e.t === 'block').at(-1).by, '회피'); play(s, 0, 'c15', { target: d.uid }); A.equal(d.hp, 1);
  const q = armed(game()), m = put(q, 0, 'c06'), t = put(q, 1, 'a7'); hit(q, m, t); A.deepEqual([m.hp, t.hp], [3, 3], '반격도 피한다'); const k = put(q, 1, 'c06'); play(q, 0, 'c13', { target: k.uid }); A.equal(k.dead, true, '제거는 피해가 아니다');
});
test('영웅: 나서기와 물러나기는 라운드에 한 번 무료, 교체는 정신 1. 차례는 넘어가지 않는다', () => {
  const s = game(), [x, y] = s.P[0].heroes, go = h => E.act(s, 0, { type: 'hero', uid: h.uid }); go(x); A.deepEqual([x.lane, s.P[0].mind, s.turn], [2, 10, 0]); A.throws(() => go(x), '한 라운드에 두 번'); go(y); A.deepEqual([x.lane, y.lane, s.P[0].mind], [-1, 2, 9]); A.throws(() => go(x), '교체도 한 번');
  E.dev.nextRound(s); s.turn = 0; s.P[0].mind = 0; A.throws(() => go(x), '정신이 없다'); go(y); A.equal(E.lead(s, 0), undefined); A.throws(() => go(x), '물러난 라운드에 공짜로 바꿀 수 없다');
});
test('영웅의 능력은 앞 또는 뒤 한쪽에서만 켜진다', () => {
  const s = game(['war', 'scholar']), sc = hero(s, 0, 1); play(s, 0, 'c14'); A.equal(s.P[0].point, 1, '학자 군주는 뒤에서 켜진다'); stand(s, 0, 1); play(s, 0, 'c14'); A.equal(s.P[0].point, 1); A.equal(E.awake(sc), false);
  const t = game(['duneprince', 'windlady']), d = hero(t, 0); A.equal(E.awake(d), false); stand(t, 0); A.equal(E.awake(d), true); E.dev.point(t, 0, 5); A.equal(d.atk, DEFS.duneprince.atk + 1);
});
test('영웅 20명은 앞 또는 뒤 하나이고, 처음과 진화한 뒤의 글이 있다', () => { const H = Object.values(DEFS).filter(d => d.type === 'hero'); A.equal(H.length, 20); for (const h of H) { A.ok(['front', 'back'].includes(h.side), h.name); A.ok(h.text && h.evo.text && !/undefined|NaN|앞:|뒤:/.test(h.text + h.evo.text), h.name); } });
test('진화하면 누구나 +2/+2', () => { for (const h of Object.values(HEROES)) { const s = game([h.id, h.id === 'war' ? 'scholar' : 'war']), e = hero(s, 0); E.dev.evolve(s, e.uid); A.deepEqual([e.atk, e.max], [h.atk + 2, h.hp + 2], h.name); } });
test('라운드를 보내는 조건: 앞 영웅은 앞에서 4라운드, 뒤 영웅은 뒤에서 6라운드. 자리를 떠나도 센 것이 남는다', () => {
  const s = game(['haru', 'hana']), [w, c] = s.P[0].heroes; E.dev.nextRound(s); A.deepEqual([w.cnt, c.cnt], [0, 1], '제자리에서만 센다'); stand(s, 0); for (let i = 0; i < 3; i++) E.dev.nextRound(s); E.dev.place(s, w.uid, false); E.dev.nextRound(s); A.deepEqual([w.cnt, w.evolved], [3, false]); stand(s, 0); E.dev.nextRound(s); A.equal(w.evolved, true); A.equal(c.evolved, true);
});
test('진화하면 처음 능력 대신 진화한 능력을 쓴다', () => { const s = game(['haru', 'scholar'], undefined, 3), h = stand(s, 0); E.dev.nextRound(s); A.equal(s.P[0].point, 1); E.dev.evolve(s, h.uid); E.dev.nextRound(s); A.equal(s.P[0].point, 3); });
test('두 영웅이 모두 쓰러지면 바로 진다. 한 명이면 이어지고, 남은 영웅이 그 라운드에 나설 수 있다', () => {
  const s = game(), [x, y] = s.P[0].heroes; E.act(s, 0, { type: 'hero', uid: x.uid }); E.dev.buff(s, x.uid, 0, -99); A.deepEqual([x.dead, x.lane, s.winner], [true, -1, null]); E.act(s, 0, { type: 'hero', uid: y.uid }); A.ok(y.lane >= 0); E.dev.buff(s, y.uid, 0, -99); A.deepEqual([s.winner, s.phase], [1, 'over']); A.equal(s.ev.at(-1).why, 'heroes'); A.throws(() => E.act(s, 0, { type: 'pass' }));
});
test('두 마지막 영웅이 함께 쓰러지면 행동한 쪽이 이긴다', () => { for (const p of [0, 1]) { const s = game(['scholar', 'taoist'], ['scholar', 'taoist']); for (const q of [0, 1]) { E.dev.kill(s, hero(s, q).uid); stand(s, q, 1).hp = 1; } armed(s, p); hit(s, hero(s, p, 1), hero(s, 1 - p, 1)); A.equal(s.winner, p); } });
test('덱을 다 뽑으면 진다', () => { const s = game(); while (s.winner === null) E.dev.draw(s, 0); A.deepEqual([s.winner, s.P[0].deck.length], [1, 0]); });
test('대비는 6라운드까지만 발동한다', () => { const s = game(undefined, undefined, 6); play(s, 0, 'b1'); A.equal(s.P[0].field[0].atk, 2); const t = game(undefined, undefined, 7); play(t, 0, 'b1'); A.equal(t.P[0].field[0].atk, 1); });
test('지식은 이번 라운드에 주문을 두 번 쓴 다음부터 발동한다', () => { const s = game(); play(s, 0, 'b7'); play(s, 0, 'b7'); A.equal(s.P[0].hand.length, 2); const n = s.P[0].point; play(s, 0, 'b7'); A.equal(s.P[0].point, n + 2 + 1, '지식 2와 학자 군주 1'); });
test('습득은 내 주문에만, 일출과 일몰은 라운드의 처음과 끝에 발동한다', () => {
  const s = game(), a = put(s, 0, 'c01'); play(s, 1, 'c14'); A.equal(a.atk, 1); play(s, 0, 'c14'); A.equal(a.atk, 2); const t = game(), u = put(t, 0, 'h7'), v = put(t, 0, 'f5'); E.dev.nextRound(t); A.deepEqual([u.atk, u.hp], [3, 5]); A.equal(t.P[0].point, 1); A.equal(v.dead, false);
});
test('되돌아간 유닛은 처음 모습으로 주인의 패에 온다', () => { const s = game(['magus', 'duneprince']), u = put(s, 1, 'c04'); E.dev.buff(s, u.uid, 3, 3); play(s, 0, 'p49', { target: u.uid }); A.equal(s.P[1].field.length, 0); A.deepEqual({ ...s.P[1].hand.at(-1), uid: 0 }, { uid: 0, id: 'c04', dc: 0 }); });
test('규칙에 어긋난 행동은 상태를 바꾸지 않는다', () => {
  const s = armed(game()), a = put(s, 0, 'c04'); stand(s, 1); const was = JSON.stringify(s); for (const x of [{ type: 'attack', a: a.uid, t: hero(s, 1, 1).uid }, { type: 'attack', a: a.uid, t: a.uid }, { type: 'attack', a: 9999, t: 1 }, { type: 'right' }, { type: 'play', uid: 9999 }, { type: 'hero', uid: a.uid }, { type: 'nope' }]) A.throws(() => E.act(s, 0, x)); A.throws(() => E.act(s, 1, { type: 'pass' })); A.equal(JSON.stringify(s), was);
});
test('같은 씨앗은 같은 판이고, 사본은 원본을 바꾸지 않는다', () => { const a = aiMatch([STARTERS[0], STARTERS[5]], 77), b = aiMatch([STARTERS[0], STARTERS[5]], 77); A.deepEqual([a.winner, a.rounds, a.steps], [b.winner, b.rounds, b.steps]); const s = game(), was = JSON.stringify(s), c = E.clone(s); E.act(c, 0, { type: 'pass' }); A.equal(JSON.stringify(s), was); });
test('AI끼리의 모든 덱 짝이 끝나고, 판의 규칙이 끝까지 지켜진다', () => {
  for (let i = 0; i < 26; i++) {
    const s = E.create({ decks: [STARTERS[i % 13], STARTERS[(i * 5 + 2) % 13]], seed: 900 + i, first: i % 2 }); for (const p of [0, 1]) E.act(s, p, aiAct(s, p, 2)); let n = 0;
    for (; n < 3000 && s.winner === null; n++) { E.act(s, s.turn, aiAct(s, s.turn, i % 3)); s.ev = []; for (const P of s.P) { A.ok(P.field.length <= 5 && P.hand.length <= 10 && P.point >= 0 && P.point <= tune.point_max && P.mind >= 0); const L = [...P.field, ...P.heroes.filter(h => h.lane >= 0)].map(e => e.lane); A.equal(new Set(L).size, L.length, '한 칸에 하나'); A.ok(P.heroes.filter(h => h.lane >= 0).length < 2); A.ok(P.field.every(e => e.hp > 0)); } }
    A.notEqual(s.winner, null); A.ok(s.P[1 - s.winner].heroes.every(h => h.dead) || !s.P[1 - s.winner].deck.length);
  }
});
test('AI는 고를 수 있는 행동만 고르고, 이길 수 있는 타격은 놓치지 않는다', () => { const s = armed(game()), a = put(s, 0, 'c04'); E.dev.kill(s, hero(s, 1).uid); hero(s, 1, 1).hp = 3; const x = aiAct(s, 0, 2); A.deepEqual(x, { type: 'attack', a: a.uid, t: hero(s, 1, 1).uid }); });

/* ---------- 정신을 포인트로 바꾸기 ---------- */
test('정신 2를 포인트 1로 바꾼다. 정신 10이면 포인트 5이고, 차례는 넘어가지 않는다', () => {
  const s = game(['dawn', 'taoist']), go = () => E.act(s, 0, { type: 'trade' }); s.passes = 1; for (let i = 0; i < 5; i++) go(); A.deepEqual([s.P[0].mind, s.P[0].point, s.turn, s.passes], [0, 5, 0, 1]); A.throws(go, '정신이 없다'); s.P[0].mind = 1; A.throws(go, '1로는 바꿀 수 없다');
  s.P[0].mind = 10; E.dev.point(s, 0, 15); A.equal(E.canTrade(s, 0), false, '가득 차면 바꾸지 않는다'); s.turn = 1; A.throws(go);
});
test('AI도 남는 정신을 포인트로 바꾼다', () => { const s = game(['dawn', 'taoist'], ['dawn', 'taoist']); for (let a; (a = aiAct(s, 0, 2)).type === 'hero';) E.act(s, 0, a); A.deepEqual(aiAct(s, 0, 2), { type: 'trade' }); s.P[0].mind = 1; A.notEqual(aiAct(s, 0, 2).type, 'trade'); });

/* ---------- 영웅마다 다른 진화 ---------- */
const evolves = (s, e, fn, msg) => { A.equal(e.evolved, false, msg + ' 전'); fn(); A.equal(e.evolved, true, msg); };
test('조건은 어디에 있든 세고, 진화는 제자리에서 한다', () => {
  const s = game(['war', 'scholar']), c = stand(s, 0, 1); for (let i = 0; i < 5; i++) { s.P[0].mind = 10; play(s, 0, 'c14'); } A.deepEqual([c.cnt, c.met, c.evolved], [5, true, false], '앞에 나와 있어서 기다린다'); s.turn = 0; evolves(s, c, () => E.act(s, 0, { type: 'hero', uid: c.uid }), '뒤로 물러나면 바로 진화한다');
});
test('무신: 공격이든 반격이든 적을 4번 때리면 진화한다', () => {
  const s = armed(game()), w = stand(s, 0), t = put(s, 1, 'x2'); hit(s, w, t); A.equal(w.cnt, 1); armed(s, 1); hit(s, t, w); A.equal(w.cnt, 2, '반격'); w.hits = 0; armed(s); hit(s, w, put(s, 1, 'c06')); A.equal(w.cnt, 3, '회피가 막아도 센다'); w.hits = 0; evolves(s, w, () => hit(s, w, put(s, 1, 'c10')), '네 번째'); A.ok(w.kw['치명'] && w.kw['무자비']);
});
test('수호신: 일몰에 아군 영웅 모두를 돌보고, 회복 6에 진화한다', () => {
  const s = game(['guardian', 'dawn']), [g, d] = s.P[0].heroes; stand(s, 0); g.hp = d.hp = 5; E.dev.nextRound(s); A.deepEqual([g.hp, d.hp, g.cnt], [6, 6, 2]); g.hp = g.max; E.dev.nextRound(s); A.equal(g.cnt, 3, '실제로 찬 만큼만 센다'); d.hp = 5; evolves(s, g, () => play(s, 0, 'c05', { target: d.uid }), '유닛이 회복한 것도 센다');
  g.hp = 5; const h = d.hp, n = s.P[0].point; E.dev.nextRound(s); A.deepEqual([g.hp, d.hp, s.P[0].point], [6, h + 3, n + 2]);
});
test('학자 군주: 주문 5번에 진화하고, 뒤에 있는 동안 내 주문 비용이 1 싸다', () => {
  const s = game(), c = hero(s, 0, 1); evolves(s, c, () => { for (let i = 0; i < 5; i++) { s.P[0].mind = 10; play(s, 0, 'c15', { target: put(s, 1, 'c10').uid }); s.P[1].field.length = 0; } }, '주문 5번'); const at = id => E.cost(s, 0, { id, dc: 0 }); A.deepEqual([at('c14'), at('c15'), at('c04')], [2, 0, 3], '유닛은 그대로, 0보다 싸지지 않는다'); A.equal(E.cost(s, 1, { id: 'c14', dc: 0 }), 3); stand(s, 0, 1); A.equal(at('c14'), 3, '앞에 나오면 꺼진다');
});
test('불굴의 명장: 포인트를 10까지 채우면 진화한다', () => { const s = game(['admiral', 'scholar']), a = stand(s, 0); E.dev.point(s, 0, 8); s.turn = 0; E.act(s, 0, { type: 'trade' }); A.equal(a.evolved, false); evolves(s, a, () => E.act(s, 0, { type: 'trade' }), '10'); });
test('폭풍의 항해사는 함선 3장 소환, 함포 사령관은 함선으로 2명 처치', () => {
  A.deepEqual(CARDS.filter(d => d.tag === '함선').map(d => d.id), Array.from({ length: 12 }, (_, i) => 'u' + String(i + 1).padStart(2, '0')));
  const s = game(['gunner', 'navigator']), [g, n] = s.P[0].heroes; stand(s, 0); play(s, 0, 'u13'); play(s, 0, 'u01'); play(s, 0, 'u01'); A.equal(n.cnt, 2, '등대지기는 함선이 아니다'); s.P[0].mind = 9; evolves(s, n, () => play(s, 0, 'u01'), '세 번째 함선');
  armed(s); s.P[0].field.forEach(e => { e.born = 0; }); const ship = s.P[0].field[1], [x, y, z] = ['a1', 'a1', 'a1'].map(id => put(s, 1, id)); play(s, 0, 'c11', { target: x.uid }); A.equal(g.cnt, 0, '주문으로 잡은 것은 세지 않는다'); armed(s); hit(s, ship, y); A.equal(g.cnt, 1); const big = put(s, 0, 'u11'); armed(s, 1); evolves(s, g, () => hit(s, z, big), '반격으로 잡은 것도 센다');
});
test('태양의 왕: 최대 정신 10에 진화해 빈 칸을 태양 병사로 채우고, 있던 유닛을 키운다', () => {
  const s = game(['sunking', 'greatbird'], undefined, 7), k = stand(s, 0), u = put(s, 0, 'c04'); A.deepEqual(Object.keys(k.kw), ['무자비']); s.P[0].max = 7; s.P[0].mind = 9; play(s, 0, 'p22'); A.deepEqual([s.P[0].max, k.evolved], [8, false]); E.dev.nextRound(s); A.equal(s.P[0].max, 9, '더한 최대 정신은 다음 라운드에도 남는다');
  evolves(s, k, () => E.dev.nextRound(s), '10'); const F = s.P[0].field; A.deepEqual([u.atk, u.max], [6, 5]); A.equal(E.freeLanes(s, 0).length, 0); const sun = F.filter(e => e.id === 'x3'); A.equal(sun.length, 2); A.deepEqual([sun[0].atk, sun[0].hp, Object.keys(sun[0].kw)], [3, 2, ['치명', '무자비']]); E.dev.kill(s, sun[0].uid); E.dev.kill(s, sun[1].uid); E.dev.nextRound(s); A.equal(s.P[0].field.filter(e => e.id === 'x3').length, 1, '일출마다 한 명');
});
test('모래언덕의 왕자: 포인트 5마다 강해지고, 진화한 일몰에 한 번 내리치고 돌아간다', () => {
  const s = game(['duneprince', 'windlady']), d = stand(s, 0); d.hp -= 1; E.dev.point(s, 0, 4); A.equal(d.atk, 4); s.turn = 0; E.act(s, 0, { type: 'trade' }); A.equal(d.atk, 5, '정신으로 바꾼 포인트도 센다'); s.P[0].point = 0; E.dev.point(s, 0, 4); s.turn = 0; evolves(s, d, () => E.act(s, 0, { type: 'trade' }), '공격력 6'); A.deepEqual([d.atk, d.max], [8, 20]);
  play(s, 0, 'c08'); E.dev.buff(s, d.uid, 3, 1); A.deepEqual([d.atk, d.max], [8, 21], '공격력은 고정, 체력은 오른다'); const h = hero(s, 1, 1); h.hp = 9; put(s, 1, 'x2').hp = 10; E.dev.nextRound(s); A.equal(h.hp, 1, '뒤에 있어도 체력이 가장 낮으면 맞는다'); A.deepEqual([d.evolved, d.atk, d.max, d.cnt, d.met], [false, 4, 19, 0, false]); A.ok(s.ev.some(e => e.t === 'revert'));
});
test('불멸의 신조: 비용 4 이상을 소환하면 조각이 생기고, 조각 3번에 진화한다', () => {
  const s = game(['sunking', 'greatbird']), b = hero(s, 0, 1), hand = () => s.P[0].hand.filter(c => c.id === 'x4').length; play(s, 0, 'p25'); A.equal(hand(), 0); play(s, 0, 'b4'); A.equal(hand(), 1); const u = s.P[0].field[0], a = u.atk, h = hero(s, 0).atk; s.P[0].mind = 10; play(s, 0, 'x4'); A.deepEqual([u.atk, hero(s, 0).atk], [a + 1, h], '영웅은 빼고'); play(s, 0, 'x4');
  const n = hand(); evolves(s, b, () => play(s, 0, 'x4'), '세 번째'); A.equal(hand(), n + 3); A.equal(E.cost(s, 0, { id: 'x4', dc: 0 }), 0); E.dev.nextRound(s); A.equal(hand(), n + 4);
});
test('불의 사제: 불씨 7장으로 시작하고, 불씨 4번에 진화해 불을 다스리는 자를 부른다', () => {
  const s = E.create({ decks: [{ heroes: ['magus', 'duneprince'], cards: { c04: 40 } }, { heroes: ['war', 'scholar'], cards: { c04: 40 } }], seed: 5, first: 0 }), P = s.P[0], n = (a, id) => a.filter(c => c.id === id).length; A.equal(P.deck.length + P.hand.length, 47); A.equal(n([...P.deck, ...P.hand], 'x1'), 7);
  for (const p of [0, 1]) E.act(s, p, { type: 'mulligan', uids: [] }); A.ok(n(P.hand, 'x1') >= 1, '일출에 찾아온다'); const m = P.heroes[0], use = () => { P.mind = 10; s.turn = 0; const c = P.hand.find(c => c.id === 'x1'); E.act(s, 0, { type: 'play', uid: c.uid, target: put(s, 1, 'x2').uid }); s.P[1].field.length = 0; };
  for (let i = 0; i < 3; i++) { use(); E.dev.nextRound(s); P.hand = P.hand.filter(c => c.id === 'x1'); } evolves(s, m, use, '불씨 4번'); A.equal(n(P.deck, 'x1'), 0); A.equal(n(P.deck, 'x2'), 1); E.dev.nextRound(s); A.deepEqual([n(P.hand, 'x2'), n(P.deck, 'x2')], [1, 0]);
  for (let i = 0; i < 4; i++) put(s, 1, 'c10'); const hp = s.P[1].heroes.map(h => h.hp); P.mind = 10; s.turn = 0; E.act(s, 0, { type: 'play', uid: P.hand.find(c => c.id === 'x2').uid }); A.equal(s.P[1].field.length, 0); A.deepEqual(s.P[1].heroes.map(h => h.hp), hp, '영웅은 그대로'); E.dev.nextRound(s); A.equal(n(P.hand, 'x2'), 0, '한 장뿐이다');
});
test('패가 가득 차면 덱의 불씨는 덱에 남는다', () => { const s = E.create({ decks: [{ heroes: ['magus', 'duneprince'], cards: { c04: 40 } }, { heroes: ['war', 'scholar'], cards: { c04: 40 } }], seed: 5, first: 0 }), P = s.P[0]; for (const p of [0, 1]) E.act(s, p, { type: 'mulligan', uids: [] }); while (P.hand.length < 9) E.dev.add(s, 0, 'c04'); const n = P.deck.filter(c => c.id === 'x1').length; E.dev.evolve(s, P.heroes[0].uid); A.equal(P.hand.length, 10); A.equal(P.deck.filter(c => c.id === 'x1').length, n - 1); });
test('함선을 돕는 카드', () => { const s = game(['navigator', 'gunner']), t = put(s, 1, 'x2'), a = put(s, 0, 'u01'), b = put(s, 0, 'u14'); play(s, 0, 'u15'); A.deepEqual([a.atk, b.atk], [2, 2]); s.P[0].mind = 10; play(s, 0, 'u12'); A.equal(t.hp, 9 - 2, '함선 둘'); s.P[0].mind = 10; s.P[0].deck.push({ uid: 999, id: 'u08', dc: 0 }); play(s, 0, 'u18'); A.equal(E.cost(s, 0, s.P[0].hand.find(c => c.uid === 999)), 3); });
test('대전에서 생기는 카드는 덱에 넣을 수 없고, 무작위 소환에도 나오지 않는다', () => { const d = JSON.parse(JSON.stringify(STARTERS[8])); d.cards.p14 -= 1; d.cards.x3 = 1; A.equal(E.checkDeck(d).length, 1); A.ok(!POOL().some(d => d.token)); A.equal(CARDS.filter(d => d.token).length, 4); });
