// PROTOTYPE - NOT FOR PRODUCTION
// 룰 테스트: node --test tests/engine.test.js
const test = require('node:test'), A = require('node:assert/strict');
for (const f of ['config', 'js/cards', 'js/themes', 'js/engine', 'js/ai']) require('../' + f + '.js');
const E = Engine, G1 = -2;
/** 원하는 영웅으로 시작해 r라운드까지 넘긴 판. 패는 비우고 정신은 10으로 둔다. */
const game = (h0 = ['admiral', 'guardian'], h1 = ['admiral', 'guardian'], round = 1) => {
  const cards = { c04: 40 }, s = E.create({ decks: [{ heroes: h0, cards }, { heroes: h1, cards }], seed: 3, first: 0 });
  E.act(s, 0, { type: 'mulligan', uids: [] }); E.act(s, 1, { type: 'mulligan', uids: [] });
  E.dev.toRound(s, round); for (const P of s.P) { P.hand = []; P.mind = 10; P.max = 10; } return s;
};
const give = (s, p, id) => { E.dev.add(s, p, id); return s.P[p].hand.at(-1).uid; };
const play = (s, p, id, x = {}) => { s.turn = p; E.act(s, p, { type: 'play', uid: give(s, p, id), ...x }); return s; };
/** 칸에 세운다. 지난 라운드부터 서 있던 것으로 본다 */
const put = (s, p, id, lane) => { E.dev.summon(s, p, id, lane); return s.P[p].field.at(-1); };
const hero = (s, p, i = 0) => s.P[p].heroes[i];
/** 영웅을 앞으로 세운 판 */
const stand = (s, p, i = 0, lane = 4) => { E.dev.place(s, hero(s, p, i).uid, lane); return hero(s, p, i); };
/** p가 공격할 수 있는 때로 만든다 */
const token = (s, p) => { s.token = p; s.attacked = false; s.turn = p; s.phase = 'main'; return s; };
/** 공격하고 남은 대응은 모두 넘긴다 */
const hit = (s, p, ...us) => { E.act(s, p, { type: 'attack', list: us.map(u => ({ a: u.uid })) }); while (s.phase === 'response') E.act(s, s.turn, { type: 'respond' }); };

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
test('공격권은 1라운드 선공부터 번갈아 오고, 갓 나온 유닛은 기습이 있어야 공격한다', () => {
  const s = game(); A.equal(s.token, 0); play(s, 0, 'c04', { lane: 0 }); play(s, 0, 'c03', { lane: 1 }); s.turn = 0; const [slow, fast] = s.P[0].field; A.deepEqual(E.attackers(s, 0).map(e => e.uid), [fast.uid]);
  A.throws(() => E.act(s, 0, { type: 'attack', list: [{ a: slow.uid }] })); hit(s, 0, fast); A.equal(s.P[1].gem, 20 - DEFS.c03.atk); A.equal(fast.dead, false); A.equal(E.attackers(s, 0).length, 0);
  E.dev.nextRound(s); A.equal(s.token, 1); A.equal(E.attackers(s, 0).length, 0); E.dev.nextRound(s); s.turn = 0; A.equal(s.token, 0); A.equal(E.attackers(s, 0).length, 2);
});
test('맞은편과 서로 치고, 맞은편이 비어 있으면 보석을 친다. 안 나선 유닛은 그대로다', () => {
  const s = token(game(), 0), a = put(s, 0, 'c04', 0), b = put(s, 0, 'c04', 3), c = put(s, 0, 'c04', 4), t = put(s, 1, 'c02', 0), other = put(s, 1, 'c02', 4); A.equal(E.facing(s, a), t.uid); A.equal(E.facing(s, b), G1);
  hit(s, 0, a, b); A.equal(t.dead, true); A.equal(a.hp, 3); A.equal(s.P[1].gem, 17); A.equal(b.hp, 4); A.equal(c.hp, 4); A.equal(other.hp, 3);
});
test('치기 전에 맞은편이 쓰러지면 보석을 친다', () => { const s = token(game(), 0), a = put(s, 0, 'c04', 0), t = put(s, 1, 'c01', 0); give(s, 0, 'c11'); give(s, 1, 'c12'); E.act(s, 0, { type: 'attack', list: [{ a: a.uid }] }); const shield = s.P[1].hand[0].uid; E.act(s, 1, { type: 'respond', uid: shield, target: hero(s, 1).uid }); E.act(s, 0, { type: 'respond', uid: s.P[0].hand[0].uid, target: t.uid }); while (s.phase === 'response') E.act(s, s.turn, { type: 'respond' }); A.equal(t.dead, true); A.equal(s.P[1].gem, 17); A.equal(a.hp, 4); });
test('유닛은 고른 빈칸에 서고, 찬 칸에는 놓을 수 없다', () => { const s = game(); play(s, 0, 'c04', { lane: 4 }); A.equal(s.P[0].field[0].lane, 4); A.throws(() => play(s, 0, 'c04', { lane: 4 })); A.throws(() => play(s, 0, 'c04', { lane: 5 })); play(s, 0, 'c04'); A.equal(s.P[0].field[1].lane, 2); });
test('영웅: 앞으로 나서기와 칸 옮기기는 무료로 라운드에 한 번, 교체는 정신 1로 한 번. 차례는 넘어가지 않는다', () => {
  const s = game(), [x, y] = s.P[0].heroes, go = (h, lane) => E.act(s, 0, { type: 'hero', uid: h.uid, lane }), mind = () => s.P[0].mind; s.turn = 0; A.deepEqual([x.lane, y.lane], [-1, -1]);
  go(x, 2); A.equal(x.lane, 2); A.equal(mind(), 10); A.equal(s.turn, 0); A.throws(() => go(x, 3), '한 라운드에 두 번'); go(y, 2); A.deepEqual([x.lane, y.lane, mind()], [-1, 2, 9]); A.throws(() => go(x, 2), '교체도 한 번');
  E.dev.nextRound(s); s.turn = 0; s.P[0].mind = 0; A.throws(() => go(x, 2), '정신이 없다'); go(y, -1); A.equal(E.lead(s, 0), undefined); A.throws(() => go(x, 1), '물러난 라운드에 공짜로 바꿀 수 없다');
});
test('영웅도 칸을 차지한다: 서 있던 유닛은 비켜 주고, 다섯 칸이 다 차면 나설 수 없다', () => {
  const s = game(), u = put(s, 0, 'c04', 2), h = hero(s, 0); s.turn = 0; E.act(s, 0, { type: 'hero', uid: h.uid, lane: 2 }); A.equal(h.lane, 2); A.equal(u.lane, 1); for (let i = 0; i < 9; i++) put(s, 0, 'c04'); A.equal(s.P[0].field.length, 4); A.equal(new Set(E.line(s, 0).map(e => e.lane)).size, 5);
  E.dev.nextRound(s); s.turn = 0; const v = E.at(s, 0, 0); E.act(s, 0, { type: 'hero', uid: h.uid, lane: 0 }); A.equal(h.lane, 0); A.equal(v.lane, 2); const f = game(); for (let i = 0; i < 5; i++) put(f, 0, 'c04'); f.turn = 0; A.equal(E.heroMoves(f, 0).length, 0);
});
test('막는 쪽은 공격을 보고 영웅을 끼워 넣을 수 있고, 치는 쪽은 자리를 바꿀 수 없다', () => {
  const s = token(game(), 0), a = put(s, 0, 'c04', 1), h = hero(s, 1); E.act(s, 0, { type: 'attack', list: [{ a: a.uid }] }); A.equal(s.phase, 'response'); A.equal(s.atk.list[0].t, G1); E.act(s, 1, { type: 'hero', uid: h.uid, lane: 1 }); A.equal(s.turn, 1); A.equal(s.atk.list[0].t, h.uid); s.turn = 0; A.equal(E.heroMoves(s, 0).length, 0); s.turn = 1;
  const hp = h.hp; E.act(s, 1, { type: 'respond' }); A.equal(s.P[1].gem, 20); A.equal(h.hp, hp - 3); A.equal(a.hp, 4 - h.atk);
});
test('앞의 영웅이 쓰러지면 남은 영웅이 그 라운드에 무료로 나온다. 둘 다 쓰러져도 보석이 남으면 이어진다', () => {
  const s = game(), [x, y] = s.P[0].heroes; s.turn = 0; E.act(s, 0, { type: 'hero', uid: x.uid, lane: 0 }); E.dev.buff(s, x.uid, 0, -99); A.equal(x.dead, true); A.equal(x.lane, -1); s.turn = 0; const m = s.P[0].mind; E.act(s, 0, { type: 'hero', uid: y.uid, lane: 0 }); A.equal(y.lane, 0); A.equal(s.P[0].mind, m); E.dev.buff(s, y.uid, 0, -99); A.equal(s.winner, null); E.act(s, 0, { type: 'pass' });
});
test('영웅의 능력은 앞 또는 뒤 한쪽에서만 켜진다', () => {
  const s = game(['war', 'dawn']), [w, d] = s.P[0].heroes, a = w.atk; s.P[0].mind = 10; A.equal(E.awake(w), false); A.equal(E.awake(d), true); play(s, 0, 'a8', { target: w.uid }); A.equal(w.atk, a + 1, '무신은 뒤에서 더 오르지 않는다'); const n = d.cnt; play(s, 0, 'c04'); let u = s.P[0].field.at(-1); A.deepEqual([u.atk, u.hp], [DEFS.c04.atk + 1, DEFS.c04.hp + 1], '여명의 기수는 뒤에서 처음 소환한 유닛을 키운다'); A.equal(d.cnt, n + 1);
  E.dev.nextRound(s); s.P[0].mind = 10; stand(s, 0, 1); play(s, 0, 'c04'); u = s.P[0].field.at(-1); A.deepEqual([u.atk, u.hp], [DEFS.c04.atk, DEFS.c04.hp], '앞에서는 꺼진다'); stand(s, 0, 0); play(s, 0, 'a8', { target: w.uid }); A.equal(w.atk, a + 3, '앞에서 처음 오를 때 +1 더');
});
test('영웅 20명은 앞 또는 뒤 하나이고 효과 글이 있다. 두 쪽을 모두 가진 영웅은 없다', () => { const H = Object.values(HEROES), back = H.filter(h => h.side === 'back'); A.equal(H.length, 20); A.equal(back.length, 9); for (const h of H) { A.ok(h.text.length > 1, h.id); A.equal(h.back, undefined, h.id); A.ok(h.side === undefined || h.side === 'back', h.id); } });
test('진화 조건은 어디서나 세고, 진화는 제자리에 섰을 때 한다', () => {
  const s = game(['war', 'dawn']), [w, d] = s.P[0].heroes; E.dev.buff(s, w.uid, tune.evo_war, 0); A.equal(w.evolved, false); A.equal(w.ready, true); s.turn = 0; E.act(s, 0, { type: 'hero', uid: w.uid, lane: 1 }); A.equal(w.evolved, true);
  const r = game(['war', 'scholar']), q = stand(r, 0, 1); r.P[0].mind = 99; for (let i = 0; i < tune.evo_scholar + 3; i++) play(r, 0, 'b7'); A.equal(q.evolved, false); A.equal(q.ready, true); E.dev.toRound(r, 2); r.turn = 0; r.P[0].mind = 10; E.act(r, 0, { type: 'hero', uid: q.uid, lane: -1 }); A.equal(q.evolved, true);
});
test('지역마다 직접 타격 주문: 1비용 피해 1, 2비용 피해 2, 조건 제거, 조건 없는 제거', () => {
  for (const [one, two, cond, kill, theme] of [['c15', 'c16', 'c17', 'c18', 'east'], ['u51', 'u52', 'u53', 'u54', 'west'], ['p51', 'p52', 'p53', 'p54', 'sand']]) {
    A.deepEqual([one, two, cond, kill].map(i => DEFS[i].theme), [theme, theme, theme, theme]); A.deepEqual([DEFS[one].cost, DEFS[two].cost], [1, 2]);
    let s = game(), t = put(s, 1, 'c10', 2); t.kw = {}; play(s, 0, one, { target: t.uid }); A.equal(t.hp, 6, one); play(s, 0, two, { target: t.uid }); A.equal(t.hp, 4, two); A.throws(() => play(s, 0, two, { target: hero(s, 1).uid }), '영웅은 못 고른다');
    s = game(); t = put(s, 1, 'c10', 2); t.kw = {}; play(s, 0, kill, { target: DEFS[kill].target ? t.uid : undefined }); A.equal(t.dead, true, kill); A.equal(hero(s, 1).dead, false);
  }
  const s = game(), big = put(s, 1, 'c10', 0), small = put(s, 1, 'c02', 1), only = (id, L) => A.deepEqual(E.targets(s, 0, { id }, 'spell'), L.map(e => e.uid), id); only('c17', [small]); only('u53', [big]); only('p53', []); big.hp--; only('p53', [big]); s.turn = 0; const k = give(s, 0, 'c17'); A.throws(() => E.act(s, 0, { type: 'play', uid: k, target: big.uid }));
  const q = game(), L = [0, 1, 2, 4].map(i => put(q, 1, 'c04', i)); play(q, 0, 'u52', { target: L[1].uid }); A.deepEqual(L.map(e => e.hp), [3, 2, 3, 4], '산탄은 양옆 칸만');
});
test('수비: 어느 칸이든 공격자 하나를 먼저 치고 반격은 받지 않는다. 라운드마다 1번', () => {
  const s = token(game(undefined, ['guardian', 'war']), 0), g = put(s, 1, 'c02', 4), a = put(s, 0, 'c01', 0), b = put(s, 0, 'c04', 1); E.act(s, 0, { type: 'attack', list: [{ a: a.uid }, { a: b.uid }] }); A.equal(s.phase, 'response'); A.deepEqual(E.guards(s, 1).map(e => e.uid), [g.uid]);
  E.act(s, 1, { type: 'respond', guards: [{ g: g.uid, a: a.uid }] }); while (s.phase === 'response') E.act(s, s.turn, { type: 'respond' }); A.equal(a.dead, true); A.equal(g.hp, 3); A.equal(s.P[1].gem, 17); const h = game(undefined, ['admiral', 'dawn']); h.phase = 'response'; h.turn = 1; h.atk = { p: 0, list: [], guards: [], stack: [] }; A.equal(E.guards(h, 1).length, 0, '뒤의 영웅은 막지 않는다'); stand(h, 1); A.equal(E.guards(h, 1).length, 1);
});

test('치명은 두 번 치되 반격은 한 번. 왼쪽 칸부터 차례로 싸운다', () => {
  const s = token(game(), 1), b = put(s, 1, 'c09', 3), t = put(s, 0, 'c10', 3), a = put(s, 1, 'c04', 0); s.ev = []; hit(s, 1, b, a); A.equal(t.dead, true); A.equal(b.dead, true); A.deepEqual(s.ev.filter(e => e.t === 'clash').map(e => e.as[0]), [a.uid, b.uid]);
});
test('대응은 마지막부터 거꾸로 처리한다', () => {
  const s = token(game(), 1), a = put(s, 1, 'c04', 1), t = put(s, 0, 'c01', 2); const veil = give(s, 0, 'c12'), arrow = give(s, 1, 'c11');
  E.act(s, 1, { type: 'attack', list: [{ a: a.uid }] }); E.act(s, 0, { type: 'respond', uid: veil, target: t.uid });
  E.act(s, 1, { type: 'respond', uid: arrow, target: t.uid }); while (s.phase === 'response') E.act(s, s.turn, { type: 'respond' });
  A.equal(t.dead, true); // 화살이 장막보다 먼저 처리됨
});
test('무신: 라운드마다 첫 강화 +1, 각성 8에 진화', () => {
  const s = game(['war', 'admiral']), w = stand(s, 0); play(s, 0, 'a9', { target: w.uid }); const up = DEFS.a9.ab[0].do[0].a; A.equal(w.atk, DEFS.war.atk + up + 1); play(s, 0, 'a9', { target: w.uid }); A.equal(w.atk, DEFS.war.atk + 2 * up + 1); A.equal(w.evolved, false);
  s.P[0].mind = 10; play(s, 0, 'a8', { target: w.uid }); A.equal(w.evolved, true); A.equal(w.atk, DEFS.war.atk + 2 * up + 2 + DEFS.war.evo.a); A.equal(w.max, DEFS.war.hp + DEFS.war.evo.h);
});
test('수호신: 진화 다음 라운드부터, 앞에 있을 때 보석 피해를 대신 받고 남은 피해는 보석으로', () => {
  const s = game(undefined, ['guardian', 'dawn']), g = stand(s, 1), a = put(s, 0, 'a4', 0); E.dev.evolve(s, g.uid); token(s, 0); hit(s, 0, a); A.equal(s.P[1].gem, 18);
  E.dev.toRound(s, 2); g.hp = 1; token(s, 0); hit(s, 0, a); A.equal(g.dead, true); A.equal(s.P[1].gem, 17);
  const b = game(undefined, ['guardian', 'dawn']), u = put(b, 0, 'a4', 0); E.dev.evolve(b, hero(b, 1).uid); E.dev.toRound(b, 2); token(b, 0); hit(b, 0, u); A.equal(b.P[1].gem, 18, '뒤에서는 지키지 않는다');
});
test('학자 군주: 뒤에서 라운드마다 첫 주문에 드로우, 지식 발동에 진화, 진화하면 첫 주문만 복사하고 복사본은 다시 복사되지 않는다', () => {
  const s = game(['scholar', 'dawn']), h = hero(s, 0); s.P[0].mind = 99; const n = s.P[0].deck.length;
  play(s, 0, 'c12', { target: h.uid }); A.equal(s.P[0].deck.length, n - 1); play(s, 0, 'c12', { target: h.uid }); A.equal(s.P[0].deck.length, n - 1, '두 번째 주문은 뽑지 않는다');
  for (let i = 0; i < tune.evo_scholar; i++) { A.equal(h.evolved, false); play(s, 0, 'b7'); } A.equal(h.evolved, true); E.dev.nextRound(s); s.P[0].mind = 99; s.P[0].hand = [];
  play(s, 0, 'c12', { target: h.uid }); const c = s.P[0].hand.find(x => x.id === 'c12'); A.equal(E.cost(s, 0, c), DEFS.c12.cost - 1); s.turn = 0; E.act(s, 0, { type: 'play', uid: c.uid, target: h.uid }); A.equal(s.P[0].hand.some(x => x.id === 'c12'), false);
});
test('명장: 두 번 버티면 진화하고 적 유닛을 골라 제거한다. 없으면 영웅에게 10', () => {
  let s = game(['admiral', 'dawn']), h = stand(s, 0); const a = put(s, 1, 'c04'), b = put(s, 1, 'c04');
  for (let i = 0; i < 2; i++) play(s, 1, 'c11', { target: h.uid });
  A.equal(s.phase, 'choice'); A.equal(s.turn, 0); E.act(s, 0, { type: 'choose', target: b.uid }); A.equal(b.dead, true); A.equal(a.dead, false); A.equal(s.phase, 'main');
  s = game(['admiral', 'dawn']); E.dev.evolve(s, stand(s, 0).uid); A.equal(s.P[1].heroes.some(x => x.max - x.hp === 10), true);
  s = game(['admiral', 'dawn'], undefined, 8); stand(s, 0); A.equal(hero(s, 0).evolved, false); E.dev.nextRound(s); A.equal(hero(s, 0).evolved, true);
});
test('도사: 첫 피해 주문 +1, 누적 10에 진화', () => {
  const s = game(['taoist', 'dawn']), h = stand(s, 0), t = hero(s, 1); s.P[0].mind = 99; play(s, 0, 'c11', { target: t.uid }); A.equal(t.max - t.hp, 3); play(s, 0, 'c11', { target: t.uid }); A.equal(t.max - t.hp, 5);
  play(s, 0, 'b6', { target: t.uid }); A.equal(t.max - t.hp, 10); A.equal(h.cnt, 10); A.equal(h.evolved, true);
});
test('하나 영웅: 5번 소환하면 진화하고, 그 뒤 소환된 유닛이 +2/+0을 받는다', () => {
  const s = game(['hana', 'haru']), h = hero(s, 0); s.P[0].mind = 99; for (let i = 0; i < tune.evo_hana; i++) play(s, 0, 'h1', { replace: E.room(s, 0) ? undefined : s.P[0].field[0].uid });
  A.equal(h.evolved, true); const atk = DEFS.h1.atk; A.ok(s.P[0].field.every(u => u.atk === atk + 2)); play(s, 0, 'h1', { replace: s.P[0].field[0].uid }); A.equal(s.P[0].field.at(-1).atk, atk + 2); A.equal(h.atk, 4);
});
test('하루 영웅: 하루마다 +0/+1, 6번에 진화, 비용 -1과 장착', () => {
  const s = game(['haru', 'hana']), h = stand(s, 0); s.P[0].mind = 99; for (let i = 0; i < 3; i++) play(s, 0, 'f2'); A.equal(h.evolved, true); A.equal(h.max, DEFS.haru.hp + 6 + DEFS.haru.evo.h); A.equal(s.P[0].hand.length, 6); A.equal(E.cost(s, 0, s.P[0].hand[0]), 0);
  const c = s.P[0].hand.find(c => c.id === 'f2') || { id: 'f2', dc: 0 }; A.equal(E.cost(s, 0, c), 2); s.P[0].hand = []; const atk = h.atk; play(s, 0, 'h4', { mode: 'equip', target: h.uid }); A.equal(h.atk, atk + DEFS.h4.atk); A.equal(s.P[0].field.length, 0);
});
test('덱을 다 뽑으면 패배한다', () => { const s = game(); s.P[0].deck.splice(1); s.turn = 0; E.dev.draw(s, 0); A.equal(s.winner, 1); });
test('같은 씨앗은 같은 판이 되고, 무작위 대전 60판이 끝까지 간다', () => {
  A.deepEqual(aiMatch([STARTERS[0], STARTERS[1]], 9).state.P, aiMatch([STARTERS[0], STARTERS[1]], 9).state.P);
  for (let i = 0; i < 60; i++) { const r = aiMatch([STARTERS[i % 13], STARTERS[(i * 3 + 1) % 13]], i + 100, i % 3); A.notEqual(r.winner, null); for (const P of r.state.P) { A.ok(P.field.length <= tune.field_max); const L = [...P.field, ...P.heroes.filter(h => h.lane >= 0)].map(e => e.lane); A.equal(new Set(L).size, L.length); A.ok(P.heroes.filter(h => h.lane >= 0).length < 2); A.ok(P.hand.length <= 10); } }
});
test('기본 덱은 모두 규칙에 맞는다', () => { for (const d of STARTERS) A.deepEqual(E.checkDeck(d), [], d.name); });
test('끝난 판은 over에 머문다: 공격으로 보석을 깨도 차례와 큐가 움직이지 않고 승리는 한 번만', () => {
  for (const how of ['respond', 'direct', 'ambush', 'spell']) {
    const s = game(['dawn', 'taoist']), p = 0, q = 1; s.ev = []; s.P[q].gem = 1; token(s, p);
    if (how === 'ambush') { play(s, p, 'c03', { lane: 0 }); token(s, p); hit(s, p, s.P[p].field[0]); }
    else if (how === 'spell') { stand(s, p, 1); E.dev.evolve(s, hero(s, p, 1).uid); let n = 0; while (s.winner === null && n++ < 60) { s.phase = 'main'; s.queue = []; s.P[p].mind = 10; play(s, p, 'b6', { target: hero(s, q, 1).uid }); hero(s, q, 1).hp = 18; } }
    else { const u = put(s, p, 'c04', 0); if (how === 'respond') give(s, q, 'b6'); hit(s, p, u); }
    A.equal(s.winner, p, how); A.equal(s.phase, 'over', how); A.deepEqual(s.queue, [], how); A.equal(s.ev.filter(e => e.t === 'win').length, 1, how); A.throws(() => E.act(s, s.turn, { type: 'pass' }));
  }
});
test('AI끼리 붙인 판은 모두 over로 끝난다', () => { for (let k = 0; k < STARTERS.length; k++) { const { state: s } = aiMatch([STARTERS[k], STARTERS[(k + 3) % STARTERS.length]], 900 + k, 0); A.notEqual(s.winner, null); A.equal(s.phase, 'over'); A.deepEqual(s.queue, []); } });
