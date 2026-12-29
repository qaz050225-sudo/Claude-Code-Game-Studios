// PROTOTYPE - NOT FOR PRODUCTION
// 화면에 적는 말과 전투 기록 테스트: node --test tests/status.test.js
const test = require('node:test'), A = require('node:assert/strict');
for (const f of ['config', 'js/cards', 'js/themes', 'js/engine', 'js/ai', 'js/status', 'js/chronicle']) require('../' + f + '.js');
const E = Engine, S = Status, C = Chronicle, G1 = -2;
const game = (h0 = ['dawn', 'taoist'], h1 = ['dawn', 'taoist'], round = 1) => {
  const cards = { c04: 40 }, s = E.create({ decks: [{ heroes: h0, cards }, { heroes: h1, cards }], seed: 3, first: 0 });
  E.act(s, 0, { type: 'mulligan', uids: [] }); E.act(s, 1, { type: 'mulligan', uids: [] });
  E.dev.toRound(s, round); for (const P of s.P) { P.hand = []; P.mind = 10; P.max = 10; } s.ev = []; return s;
};
const put = (s, p, id) => { E.dev.summon(s, p, id); return s.P[p].field.at(-1); };
const give = (s, p, id) => { E.dev.add(s, p, id); return s.P[p].hand.at(-1); };
/** 전투 라운드이고 내가 공격할 수 있는 판 */
const mine = () => { const s = game(undefined, undefined, 8); s.token = 0; s.turn = 0; s.attacked = false; return s; };

test('진행 단계: 공격권과 행동권을 따로 말한다', () => {
  const s = mine(); let t = S.turn(s); A.deepEqual([t.prep, t.token, t.used, t.actor, t.step], [false, 0, false, 0, 'main']); A.equal(S.tokenText(t), '내 공격권'); A.equal(S.roundText(t), '8라운드');
  s.turn = 1; t = S.turn(s); A.deepEqual([t.token, t.actor, t.step], [0, 1, 'foe']); A.equal(S.button(s, t).on, false);
  s.turn = 0; s.attacked = true; A.equal(S.tokenText(S.turn(s)), '내 공격 끝'); s.token = 1; s.attacked = false; A.equal(S.tokenText(S.turn(s)), '상대 공격권');
  const p = game(undefined, undefined, 3); p.turn = 0; t = S.turn(p); A.equal(t.token, null); A.equal(S.roundText(t), '준비 3/6'); A.equal(S.tokenText(t), '기습만 공격');
  A.equal(S.turn(p, { busy: true }).step, 'busy'); A.equal(S.turn(p, { auto: true }).step, 'auto');
});
test('큰 단추의 문구는 누르면 일어나는 일과 같다', () => {
  const s = mine(), b = o => S.button(s, S.turn(s, o), o); put(s, 0, 'c04'); s.turn = 0;
  A.equal(b({}).label, '넘기기'); { const c = E.clone(s); E.act(c, 0, { type: 'pass' }); A.equal(c.turn, 1); A.equal(c.round, s.round); }
  s.passes = 1; A.equal(b({}).label, '라운드 끝'); { const c = E.clone(s); E.act(c, 0, { type: 'pass' }); A.equal(c.round, s.round + 1); } s.passes = 0;
  A.deepEqual([b({ plan: [{}, {}] }).label, b({ plan: [{}, {}] }).look], ['공격 2', 'strike']); A.deepEqual([b({ asking: {} }).label, b({ asking: {} }).on], ['취소', true]); A.equal(b({ asking: { must: true } }).on, false); A.equal(b({ busy: true }).on, false);
});
test('엔진이 거절하는 행동에는 까닭이 있고, 받아 주는 행동에는 없다', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const s = E.create({ decks: [STARTERS[seed % STARTERS.length], STARTERS[(seed + 1) % STARTERS.length]], seed, first: seed % 2 }); for (const p of [0, 1]) E.act(s, p, { type: 'mulligan', uids: [] });
    for (let i = 0; i < 300 && s.winner === null; i++) {
      for (const p of [0, 1]) if (s.phase === 'main' || s.phase === 'response') {
        const L = new Set((s.phase === 'main' ? E.attackers(s, p) : s.turn === p ? E.guards(s, p) : []).map(e => e.uid));
        for (const e of [...s.P[p].heroes, ...s.P[p].field]) A.equal(!S.whyAct(s, p, e), L.has(e.uid), `${e.id} ${s.phase} ${S.whyAct(s, p, e)}`);
        for (const c of s.P[p].hand) A.equal(!S.whyCard(s, p, c), E.playable(s, p, c), `${c.id} ${S.whyCard(s, p, c)}`);
      }
      E.act(s, s.turn, aiAct(s, s.turn, 2)); s.ev = [];
    }
  }
});
test('무효 대상의 까닭: 닫힌 보석, 내 편, 영웅을 못 고르는 주문', () => {
  const s = mine(), a = put(s, 0, 'c04'), f = put(s, 1, 'c04'); A.match(S.whyTarget(s, G1, { p: 0, how: 'attack' }), /쓰러져야/); A.match(S.whyTarget(s, a.uid, { p: 0, how: 'attack' }), /내 편/); A.equal(S.whyTarget(s, f.uid, { p: 0, how: 'attack' }), '');
  A.match(S.whyTarget(s, s.P[1].heroes[0].uid, { p: 0, how: 'card', want: 'enemyUnit' }), /영웅에게는/); A.match(S.whyTarget(s, a.uid, { p: 0, how: 'card', want: 'enemy' }), /적을/); A.match(S.whyTarget(s, G1, { p: 0, how: 'card', want: 'enemy' }), /보석/);
});
test('미리보기는 진짜 판을 건드리지 않고, 막지 않으면 결과와 맞는다', () => {
  let n = 0; for (let seed = 1; seed <= 24; seed++) {
    const s = E.create({ decks: [STARTERS[seed % STARTERS.length], STARTERS[(seed * 3 + 1) % STARTERS.length]], seed, first: seed % 2 }); for (const p of [0, 1]) E.act(s, p, { type: 'mulligan', uids: [] });
    for (let i = 0; i < 400 && s.winner === null; i++) {
      if (s.phase === 'main' && E.attackers(s, s.turn).length) {
        const p = s.turn, list = E.attackers(s, p).map(e => ({ a: e.uid, t: E.attackTargets(s, p, e)[0] })), was = JSON.stringify(s), v = S.preview(s, p, { type: 'attack', list }); A.equal(JSON.stringify(s), was, '미리보기가 상태를 바꿨다'); A(v);
        const c = E.clone(s); E.act(c, p, { type: 'attack', list }); while (c.phase === 'response' && c.winner === null) E.act(c, c.turn, { type: 'respond' });
        for (const x of v.list) if (x.sure) { n++; const e = E.isGem(x.t) ? null : E.find(c, x.t), hp = E.isGem(x.t) ? Math.max(0, c.P[-1 - x.t].gem) : !e || e.dead ? 0 : e.hp; if (!x.gone) A.equal(hp, x.lo, `${seed}/${i} ${x.t}`); }
      }
      E.act(s, s.turn, aiAct(s, s.turn, 2)); s.ev = [];
    }
  } A(n > 100, '견줄 것이 너무 적다 ' + n);
});
test('무작위에 달린 결과는 확정으로 적지 않는다', () => {
  const s = mine(); for (const id of ['c04', 'c04', 'c04']) put(s, 1, id); s.turn = 0; const id = Object.keys(DEFS).find(i => DEFS[i].type === 'spell' && !DEFS[i].target && DEFS[i].ab.some(a => a.on === 'cast' && a.do.some(o => o.op === 'dmg' && o.to === 'randEnemy'))); A(id, '무작위 피해 주문이 없다');
  const c = give(s, 0, id); s.P[0].mind = 10; const v = S.preview(s, 0, { type: 'play', uid: c.uid }, 12); A(v && !v.sure); A(v.list.every(x => !x.sure));
});
test('할 수 없는 행동의 미리보기는 없다', () => { const s = mine(); A.equal(S.preview(s, 1, { type: 'pass' }), null); });
test('능력치: 처음 값, 지금 값, 다친 양을 나눈다', () => {
  const s = mine(), e = put(s, 0, 'c04'), d = DEFS.c04; E.dev.buff(s, e.uid, 2, 3); e.hp -= 1; const x = S.stats(e); A.deepEqual([x.atk.base, x.atk.now, x.atk.diff], [d.atk, d.atk + 2, 2]); A.deepEqual([x.hp.now, x.hp.max, x.hp.diff, x.hp.hurt], [d.hp + 2, d.hp + 3, 3, 1]);
});
test('카드 상태: 공격하면 마침, 라운드가 바뀌면 풀린다', () => {
  const s = mine(), a = put(s, 0, 'c04'), h = s.P[1].heroes[0]; s.turn = 0; A.equal(S.mark(s, a), ''); E.act(s, 0, { type: 'attack', list: [{ a: a.uid, t: h.uid }] }); while (s.phase === 'response') E.act(s, s.turn, { type: 'respond' }); const b = E.find(s, a.uid); if (b) { A.equal(S.mark(s, b), 'done'); A.match(S.notes(s, b)[0], /공격했어요/); E.dev.toRound(s, s.round + 1); const c = E.find(s, a.uid); if (c) A.equal(S.mark(s, c), ''); }
  h.dead = true; A.equal(S.mark(s, h), 'down');
});
test('기록: 처리 순서대로 적고, 상대가 뽑은 카드와 상대 패의 이름은 새지 않는다', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const s = E.create({ decks: [STARTERS[seed % STARTERS.length], STARTERS[(seed + 2) % STARTERS.length]], seed, first: seed % 2 }), L = C.make(s); for (const p of [0, 1]) E.act(s, p, { type: 'mulligan', uids: [] });
    for (let i = 0; i < 500 && s.winner === null; i++) { const ev = s.ev.splice(0), from = L.lines.length; C.read(L, ev); if (from < 380) { const got = L.lines.slice(from); A.equal(got.filter(x => x.k === 'dmg').length, ev.filter(e => e.t === 'dmg' || e.t === 'gem').length); A.equal(got.filter(x => x.t === '카드 1장 뽑음').length, ev.filter(e => e.t === 'hand' && e.p === 1 && e.how === 'draw').length); for (const x of got) { A(!/undefined|null|NaN/.test(x.t), x.t); if (x.k === 'draw' && x.p === 1) A(/^(카드 1장 뽑음|패에 카드 1장 들어옴)$/.test(x.t), x.t); } } E.act(s, s.turn, aiAct(s, s.turn, 2)); }
    A(L.lines.length <= 400);
  }
});
test('기록: 강화의 까닭은 수치가 맞는 효과만 적는다', () => {
  const s = mine(), L = C.make(s), a = put(s, 0, 'c04'); s.ev = []; L.names[a.uid] = ['c04', 0]; s.turn = 0; const eq = Object.keys(DEFS).find(i => DEFS[i].kw?.includes('장착') && !DEFS[i].ab.length), c = give(s, 0, eq); s.ev = [];
  E.act(s, 0, { type: 'play', uid: c.uid, target: a.uid }); C.read(L, s.ev.splice(0)); A.equal(L.why[a.uid].at(-1).by, `${DEFS[eq].name} 장착`);
  E.dev.buff(s, a.uid, 7, 7); C.read(L, s.ev.filter(e => e.t === 'buff')); A.equal(L.why[a.uid].at(-1).by, null);
});
