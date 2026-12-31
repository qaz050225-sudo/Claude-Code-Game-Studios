// PROTOTYPE - NOT FOR PRODUCTION
// 화면에 적는 말과 전투 기록 테스트: node --test tests/status.test.js
const test = require('node:test'), A = require('node:assert/strict');
for (const f of ['config', 'js/cards', 'js/themes', 'js/engine', 'js/ai', 'js/status', 'js/chronicle']) require('../' + f + '.js');
const E = Engine, S = Status, C = Chronicle;
const game = (h0 = ['war', 'scholar'], h1 = ['war', 'scholar'], round = 1) => {
  const cards = { c04: 40 }, s = E.create({ decks: [{ heroes: h0, cards }, { heroes: h1, cards }], seed: 3, first: 0 });
  E.act(s, 0, { type: 'mulligan', uids: [] }); E.act(s, 1, { type: 'mulligan', uids: [] });
  E.dev.toRound(s, round); for (const P of s.P) { P.hand = []; P.mind = 10; P.max = 10; } s.turn = 0; s.ev = []; return s;
};
const put = (s, p, id) => { E.dev.summon(s, p, id); return s.P[p].field.at(-1); };
const give = (s, p, id) => { E.dev.add(s, p, id); return s.P[p].hand.at(-1); };
/** 이번 라운드에 내가 공격할 수 있는 판 */
const mine = () => { const s = game(undefined, undefined, 3); s.P[0].right = true; s.turn = 0; return s; };
const deals = (n, f) => { for (let k = 1; k <= n; k++) { const s = E.create({ decks: [STARTERS[k % 13], STARTERS[(k * 3 + 1) % 13]], seed: k, first: k % 2 }); for (const p of [0, 1]) E.act(s, p, { type: 'mulligan', uids: [] }); s.ev = []; f(s, k); } };

test('진행 단계: 공격권과 행동권을 따로 말한다', () => {
  const s = mine(); let t = S.turn(s); A.deepEqual([t.right, t.actor, t.step], [[true, false], 0, 'main']); A.equal(S.rightText(t), '내 공격 라운드'); A.equal(S.roundText(t), '3라운드');
  s.turn = 1; t = S.turn(s); A.deepEqual([t.actor, t.step], [1, 'foe']); A.equal(S.button(s, t).on, false); s.P[1].right = true; A.equal(S.rightText(S.turn(s)), '서로 공격 라운드'); s.P[0].right = false; A.equal(S.rightText(S.turn(s)), '상대 공격 라운드'); s.P[1].right = false; A.equal(S.rightText(S.turn(s)), '');
  /* 상대 주문을 읽는 동안은 무엇보다 먼저 다음이다. 끝난 판이어도 그렇다 */ const p = game(); { const o = { next: true, busy: true, foe: true }, n = S.turn(p, o), w = S.turn({ ...p, winner: 1 }, o), b = S.button(p, n, o); A.deepEqual([n.step, w.step, b.look, b.on, b.label], ['next', 'next', 'next', true, '다음']); }
  A.equal(S.turn(p, { busy: true }).step, 'busy'); A.equal(S.turn(p, { auto: true }).step, 'auto');
});
test('큰 단추의 문구는 누르면 일어나는 일과 같고, 남은 공격을 함께 적는다', () => {
  const s = mine(), b = o => S.button(s, S.turn(s, o), o), a = put(s, 0, 'c04'), k = put(s, 0, 'c09'), t = put(s, 1, 'a7'); t.atk = 0; A.deepEqual([b({}).label, b({}).tab, b({}).look], ['넘기기', '공격 3 남음', 'strike']); { const c = E.clone(s); E.act(c, 0, { type: 'pass' }); A.equal(c.turn, 1); A.equal(c.round, s.round); }
  s.passes = 1; A.equal(b({}).label, '라운드 끝'); { const c = E.clone(s); E.act(c, 0, { type: 'pass' }); A.equal(c.round, s.round + 1); } s.passes = 0; E.act(s, 0, { type: 'attack', a: k.uid, t: t.uid }); A.equal(b({}).tab, '공격 2 남음'); s.P[0].right = false; A.deepEqual([b({}).tab, b({}).look], ['내 차례', 'go']);
  A.deepEqual([b({ asking: {} }).label, b({ asking: {} }).on], ['취소', true]); A.equal(b({ busy: true }).on, false); A.equal(b({ rest: true }).on, false);
});
test('공격권 칸의 글: 모자람, 살 수 있음, 산 뒤, 공격하는 라운드', () => {
  const s = game(['war', 'dawn']), w = () => S.right(s, 0); s.P[0].point = 7; A.deepEqual([w().look, w().label], ['need', '3 더 모으기']); s.P[0].point = 12; A.deepEqual([w().look, w().label, w().sub], ['can', '공격권 얻기', '포인트 10 쓰기']); A.equal(E.canRight(s, 0), true); E.act(s, 0, { type: 'right' }); A.equal(w().look, 'next'); put(s, 0, 'c04'); E.dev.nextRound(s); A.equal(w().look, 'now'); s.P[0].field[0].hits = 1; A.equal(w().look, 'need');
});
test('엔진이 거절하는 행동에는 까닭이 있고, 받아 주는 행동에는 없다', () => {
  deals(8, s => { for (let i = 0; i < 400 && s.winner === null; i++) { for (const p of [0, 1]) { const L = new Set(E.attackers(s, p).map(e => e.uid)); for (const e of [...s.P[p].heroes, ...s.P[p].field]) A.equal(!S.whyAct(s, p, e), L.has(e.uid), `${e.id} ${S.whyAct(s, p, e)}`); for (const c of s.P[p].hand) A.equal(!S.whyCard(s, p, c), E.playable(s, p, c), `${c.id} ${S.whyCard(s, p, c)}`); for (const h of s.P[p].heroes) A.equal(!S.whyMove(s, p, h), E.heroMoves(s, p).some(m => m.uid === h.uid), S.whyMove(s, p, h)); for (const e of [...s.P[1 - p].heroes, ...s.P[1 - p].field]) A.equal(!S.whyTarget(s, e.uid, { p, how: 'attack' }), E.prey(s, p).includes(e), e.id); } E.act(s, s.turn, aiAct(s, s.turn, 2)); s.ev = []; } });
});
test('무효 대상의 까닭: 지켜 주는 영웅, 내 편, 영웅을 못 고르는 주문, 조건이 안 맞는 유닛', () => {
  const s = mine(), a = put(s, 0, 'c04'), f = put(s, 1, 'c04'), [x, y] = s.P[1].heroes; f.hp = f.max = 5; A.match(S.whyTarget(s, f.uid, { p: 0, how: 'card', want: 'enemyUnit', id: 'c17' }), /체력이 4 이하인/); f.hp = 3; A.equal(S.whyTarget(s, f.uid, { p: 0, how: 'card', want: 'enemyUnit', id: 'c17' }), ''); E.dev.place(s, x.uid, true); A.match(S.whyTarget(s, y.uid, { p: 0, how: 'attack' }), /앞의 영웅이 지키고/); A.match(S.whyTarget(s, a.uid, { p: 0, how: 'attack' }), /상대 카드/);
  A.match(S.whyTarget(s, x.uid, { p: 0, how: 'card', want: 'enemyUnit' }), /영웅에게는/); A.match(S.whyTarget(s, a.uid, { p: 0, how: 'card', want: 'enemy' }), /적을/); A.match(S.whyTarget(s, f.uid, { p: 0, how: 'replace' }), /내 유닛/);
});
test('미리보기는 진짜 판을 건드리지 않고, 확정이라고 한 것은 결과와 맞는다', () => {
  let n = 0; deals(16, (s, seed) => { for (let i = 0; i < 400 && s.winner === null; i++) {
    const p = s.turn, L = E.attackers(s, p); if (L.length) { const act = { type: 'attack', a: L[i % L.length].uid, t: E.prey(s, p)[i % E.prey(s, p).length].uid }, was = JSON.stringify(s), v = S.preview(s, p, act); A.equal(JSON.stringify(s), was, '미리보기가 상태를 바꿨다'); A(v); const c = E.clone(s); E.act(c, p, act); for (const x of v.list) if (x.sure) { n++; const e = E.find(c, x.t); if (!x.gone) A.equal(!e || e.dead ? 0 : e.hp, x.lo, `${seed}/${i} ${x.t}`); } }
    E.act(s, s.turn, aiAct(s, s.turn, 2)); s.ev = []; } }); A(n > 100, '견줄 것이 너무 적다 ' + n);
});
test('미리보기: 반격, 무자비, 회피를 모두 셈한다', () => {
  const s = mine(), a = put(s, 0, 'c04'), b = put(s, 0, 'c03'), t = put(s, 1, 'a7'), d = put(s, 1, 'c06'), v = (x, y) => S.preview(s, 0, { type: 'attack', a: x.uid, t: y.uid }).list, of = (l, e) => l.find(x => x.t === e.uid); let l = v(a, t); A.deepEqual([of(l, t).from, of(l, t).lo, of(l, a).dead], [7, 3, true]); l = v(b, t); A.equal(of(l, t).lo, t.hp - b.atk); A.equal(of(l, b), undefined); l = v(a, d); A.equal(of(l, d).block, true); A.equal(of(l, a).lo, 0); A.equal(S.preview(s, 0, { type: 'attack', a: a.uid, t: a.uid }), null); A.equal(S.preview(s, 1, { type: 'pass' }), null);
});
test('무작위에 달린 결과는 확정으로 적지 않는다', () => { const s = mine(); for (let i = 0; i < 3; i++) put(s, 1, 'c04'); const c = give(s, 0, 'b10'), v = S.preview(s, 0, { type: 'play', uid: c.uid }, 12); A(v && !v.sure); A(v.list.every(x => !x.sure)); });
test('능력치: 처음 값, 지금 값, 다친 양을 나눈다', () => { const s = mine(), e = put(s, 0, 'c04'), d = DEFS.c04; E.dev.buff(s, e.uid, 2, 3); e.hp -= 1; const x = S.stats(e); A.deepEqual([x.atk.base, x.atk.now, x.atk.diff], [d.atk, d.atk + 2, 2]); A.deepEqual([x.hp.now, x.hp.max, x.hp.diff, x.hp.hurt], [d.hp + 2, d.hp + 3, 3, 1]); });
test('카드 상태: 남은 공격 횟수, 다 때림, 쓰러짐. 라운드가 바뀌면 풀린다', () => {
  const s = mine(), a = put(s, 0, 'c09'), t = put(s, 1, 'a7'); t.atk = 0; A.equal(S.mark(s, a), 'go2'); A.equal(S.mark(s, t), ''); E.act(s, 0, { type: 'attack', a: a.uid, t: t.uid }); A.equal(S.mark(s, a), 'go1'); E.act(s, 0, { type: 'attack', a: a.uid, t: t.uid }); A.equal(S.mark(s, a), 'done'); A.match(S.notes(s, a).join(), /마쳤어요/); E.dev.nextRound(s); A.equal(S.mark(s, a), ''); const h = s.P[1].heroes[0]; h.dead = true; A.equal(S.mark(s, h), 'down');
});
test('기록: 처리 순서대로 적고, 상대가 뽑은 카드와 상대 패의 이름은 새지 않는다', () => {
  deals(12, s => { const L = C.make(s); for (let i = 0; i < 500 && s.winner === null; i++) { const ev = s.ev.splice(0), from = L.lines.length; C.read(L, ev); if (from < 380) { const got = L.lines.slice(from), n = f => ev.filter(f).length; A.equal(got.filter(x => x.k === 'dmg').length, n(e => e.t === 'dmg')); A.equal(got.filter(x => x.k === 'attack').length, n(e => e.t === 'clash')); A.equal(got.filter(x => x.k === 'right').length, n(e => e.t === 'right')); A.equal(got.filter(x => x.t === '카드 1장 뽑음').length, n(e => e.t === 'hand' && e.p === 1 && e.how === 'draw')); for (const x of got) { A(!/undefined|null|NaN|보석/.test(x.t), x.t); if (x.k === 'draw' && x.p === 1) A(/^(카드 1장 뽑음|패에 카드 1장 들어옴|덱에 (불씨|불을 다스리는 자) \d장 섞음)$/.test(x.t), x.t); } } E.act(s, s.turn, aiAct(s, s.turn, 2)); } A(L.lines.length <= 400); });
});
test('기록: 강화의 까닭은 수치가 맞는 효과만 적는다', () => { const s = mine(), a = put(s, 0, 'c04'), L = C.make(s), c = give(s, 0, 'a9'); s.ev = []; E.act(s, 0, { type: 'play', uid: c.uid, target: a.uid }); C.read(L, s.ev.splice(0)); A.equal(L.why[a.uid].at(-1).by, DEFS.a9.name); E.dev.buff(s, a.uid, 7, 7); C.read(L, s.ev.filter(e => e.t === 'buff')); A.equal(L.why[a.uid].at(-1).by, null); });
test('비용 줄은 카드에 적힌 지금 비용과 같다', () => {
  const s = mine(), c = give(s, 0, 'a4'), b = DEFS.a4.cost; A.equal(S.costText('a4', E.cost(s, 0, c)), `비용 ${b}`); c.dc = -1; A.equal(S.costText('a4', E.cost(s, 0, c)), `비용 ${b - 1} (기본 ${b}, 할인 1)`); c.dc = 2; A.equal(S.costText('a4', E.cost(s, 0, c)), `비용 ${b + 2} (기본 ${b}, 추가 2)`); A.equal(S.costText('a4'), `비용 ${b}`);
});
test('영웅 20명의 글: 진화하면 새 능력이 처음 능력을 대신하고, 지닌 키워드는 한 번씩만 적는다', () => {
  const H = Object.values(DEFS).filter(d => d.type === 'hero'); A.equal(H.length, 20); for (const d of H) { A.equal(S.side(d.id), d.side === 'back' ? '뒤' : '앞'); A.equal(S.text(d.id, false), d.text); const t = S.text(d.id, true); A(!/undefined|앞:|뒤:/.test(t), d.name); for (const k of [...d.kw, ...d.evo.kw]) A.equal(t.split(k).length, 2, `${d.name}: ${t}`); if (d.ab.length) A(!t.includes(d.text + '. ' + d.evo.text), d.name); } A.equal(S.text('war', true), '무자비, 치명');
});
test('진화까지 온 만큼을 적는다', () => { const s = game(['war', 'scholar']), [w, c] = s.P[0].heroes; w.cnt = 3; c.cnt = 9; A.deepEqual(S.growth(s, w).map(x => [x.t, x.n, x.of]), [['적을 4번 타격하기', 3, 4]]); A.deepEqual(S.growth(s, c).map(x => [x.n, x.of]), [[5, 5]]); const t = game(['admiral', 'sunking']); E.dev.point(t, 0, 7); t.P[0].max = 8; A.deepEqual(t.P[0].heroes.flatMap(h => S.growth(t, h)).map(x => [x.n, x.of]), [[7, 10], [8, 10]]); E.dev.evolve(s, w.uid); A.deepEqual(S.growth(s, w), []); });
test('덱의 까닭은 엔진의 판정과 늘 맞는다', () => {
  const ok = d => A.equal(S.deckIssues(d).length > 0, E.checkDeck(d).length > 0, JSON.stringify(d.heroes)), c = x => JSON.parse(JSON.stringify(x)); STARTERS.forEach(ok);
  const one = c(STARTERS[0]); one.heroes.pop(); ok(one); A.deepEqual(S.deckIssues(one), [{ at: 'hero', t: '영웅을 1명 더 골라 주세요' }]); const mix = c(STARTERS[0]); mix.heroes = [...STARTERS[4].heroes]; ok(mix); A.deepEqual(S.deckIssues(mix), [{ at: 'card', t: '세력이 다른 카드 40장을 빼 주세요' }]);
  const few = c(STARTERS[0]); few.cards.a1 = 1; ok(few); A.equal(S.deckIssues(few)[0].t, '카드를 2장 더 넣어 주세요'); const many = c(STARTERS[0]); many.cards.a1 = 4; ok(many); A.equal(S.deckIssues(many).length, 2); ok({ heroes: [], cards: {} });
});
test('앞 영웅만 둘인 덱에는 알림이 있고, 기본 덱에는 없다', () => { A.match(S.deckHint({ heroes: ['war', 'guardian'], cards: {} }), /앞 영웅만/); for (const d of STARTERS) A.equal(S.deckHint(d), '', d.name); });
test('상대 주문이 하는 일: 엔진의 사건 그대로 적는다', () => {
  let shown = 0, luck = 0; deals(40, s => { for (let i = 0; i < 500 && s.winner === null; i++) { E.act(s, s.turn, aiAct(s, s.turn, 1)); const ev = s.ev.splice(0), j = ev.findIndex(e => e.t === 'play' && e.mode === 'spell'); if (j < 0) continue; const e = ev[j], x = S.spell(e.c, ev.slice(j + 1), e.target); shown++; if (x.luck) { luck++; A(x.hits.every(h => h.t === e.target)); A.match(x.why, /무작위/); continue; } for (const h of x.hits) { const last = ev.filter(q => q.t === 'dmg' && q.src === 'spell' && q.uid === h.t).at(-1); if (last && !h.a) A.equal(h.hp, Math.max(0, last.e.hp)); if (h.hp === 0) A.equal(h.dead, true); } } }); A(shown > 60 && luck > 0, [shown, luck].join());
});
