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
const put = (s, p, id, lane) => { E.dev.summon(s, p, id, lane); return s.P[p].field.at(-1); };
const give = (s, p, id) => { E.dev.add(s, p, id); return s.P[p].hand.at(-1); };
/** 전투 라운드이고 내가 공격할 수 있는 판 */
const mine = () => { const s = game(undefined, undefined, 8); s.token = 0; s.turn = 0; s.attacked = false; return s; };

test('진행 단계: 공격권과 행동권을 따로 말한다', () => {
  const s = mine(); let t = S.turn(s); A.deepEqual([t.token, t.used, t.actor, t.step], [0, false, 0, 'main']); A.equal(S.tokenText(t), '내 공격권'); A.equal(S.roundText(t), '8라운드');
  s.turn = 1; t = S.turn(s); A.deepEqual([t.token, t.actor, t.step], [0, 1, 'foe']); A.equal(S.button(s, t).on, false);
  s.turn = 0; s.attacked = true; A.equal(S.tokenText(S.turn(s)), '내 공격 끝'); s.token = 1; s.attacked = false; A.equal(S.tokenText(S.turn(s)), '상대 공격권');
  const p = game(undefined, undefined, 3); p.turn = 0; t = S.turn(p); A.equal(t.token, 0); A.equal(S.roundText(t), '3라운드');
  /* 상대 주문을 읽는 동안은 무엇보다 먼저 다음이다. 끝난 판이어도 그렇다 */ { const o = { next: true, busy: true, foe: true }, n = S.turn(p, o), w = S.turn({ ...p, winner: 1 }, o), b = S.button(p, n, o); A.deepEqual([n.step, w.step, b.look, b.on, b.label], ['next', 'next', 'next', true, '다음']); }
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
test('영웅을 옮길 수 없는 까닭은 엔진의 판정과 맞는다', () => {
  for (let seed = 1; seed <= 6; seed++) { const s = E.create({ decks: [STARTERS[seed], STARTERS[seed + 6]], seed, first: seed % 2 }); for (const p of [0, 1]) E.act(s, p, { type: 'mulligan', uids: [] });
    for (let i = 0; i < 300 && s.winner === null; i++) { if (s.phase === 'main' || s.phase === 'response') for (const p of [0, 1]) for (const h of s.P[p].heroes) A.equal(!S.whyMove(s, p, h), E.heroMoves(s, p).some(m => m.uid === h.uid), S.whyMove(s, p, h)); E.act(s, s.turn, aiAct(s, s.turn, 2)); s.ev = []; } }
});
test('무효 대상의 까닭: 맞은편, 내 편, 영웅을 못 고르는 주문, 조건이 안 맞는 유닛', () => {
  const s = mine(), a = put(s, 0, 'c04'), f = put(s, 1, 'c04'); A.match(S.whyTarget(s, f.uid, { p: 0, how: 'attack' }), /맞은편/); A.match(S.whyTarget(s, f.uid, { p: 0, how: 'card', want: 'enemyUnit', id: 'c17' }), /체력이 3 이하인/); f.hp = 3; A.equal(S.whyTarget(s, f.uid, { p: 0, how: 'card', want: 'enemyUnit', id: 'c17' }), '');
  A.match(S.whyTarget(s, s.P[1].heroes[0].uid, { p: 0, how: 'card', want: 'enemyUnit' }), /영웅에게는/); A.match(S.whyTarget(s, a.uid, { p: 0, how: 'card', want: 'enemy' }), /적을/); A.match(S.whyTarget(s, G1, { p: 0, how: 'card', want: 'enemy' }), /보석/);
});
test('미리보기는 진짜 판을 건드리지 않고, 막지 않으면 결과와 맞는다', () => {
  let n = 0; for (let seed = 1; seed <= 24; seed++) {
    const s = E.create({ decks: [STARTERS[seed % STARTERS.length], STARTERS[(seed * 3 + 1) % STARTERS.length]], seed, first: seed % 2 }); for (const p of [0, 1]) E.act(s, p, { type: 'mulligan', uids: [] });
    for (let i = 0; i < 400 && s.winner === null; i++) {
      if (s.phase === 'main' && E.attackers(s, s.turn).length) {
        const p = s.turn, list = E.attackers(s, p).map(e => ({ a: e.uid })), was = JSON.stringify(s), v = S.preview(s, p, { type: 'attack', list }); A.equal(JSON.stringify(s), was, '미리보기가 상태를 바꿨다'); A(v);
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
  const s = mine(), e = (E.dev.place(s, s.P[0].heroes[1].uid, 0), s.P[0].heroes[0].dead = true, put(s, 0, 'c04')), d = DEFS.c04; E.dev.buff(s, e.uid, 2, 3); e.hp -= 1; const x = S.stats(e); A.deepEqual([x.atk.base, x.atk.now, x.atk.diff], [d.atk, d.atk + 2, 2]); A.deepEqual([x.hp.now, x.hp.max, x.hp.diff, x.hp.hurt], [d.hp + 2, d.hp + 3, 3, 1]);
});
test('카드 상태: 공격하면 마침, 라운드가 바뀌면 풀린다', () => {
  const s = mine(), h = s.P[1].heroes[0], a = put(s, 0, 'c04', 1); s.turn = 0; A.equal(S.mark(s, a), ''); E.act(s, 0, { type: 'attack', list: [{ a: a.uid }] }); while (s.phase === 'response') E.act(s, s.turn, { type: 'respond' }); const b = E.find(s, a.uid); if (b) { A.equal(S.mark(s, b), 'done'); A.match(S.notes(s, b)[0], /공격했어요/); E.dev.toRound(s, s.round + 1); const c = E.find(s, a.uid); if (c) A.equal(S.mark(s, c), ''); }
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
test('비용 줄은 카드에 적힌 지금 비용과 같다', () => {
  const s = mine(), c = give(s, 0, 'a4'), b = DEFS.a4.cost; A.equal(S.costText('a4', E.cost(s, 0, c)), `비용 ${b}`); c.dc = -1; A.equal(S.costText('a4', E.cost(s, 0, c)), `비용 ${b - 1} (기본 ${b}, 할인 1)`); c.dc = 2; A.equal(S.costText('a4', E.cost(s, 0, c)), `비용 ${b + 2} (기본 ${b}, 추가 2)`); A.equal(S.costText('a4'), `비용 ${b}`);
});
test('진화한 영웅 20명의 글: 남는 효과는 남기고, 바뀌거나 끝난 효과는 적지 않는다', () => {
  const H = Object.values(DEFS).filter(d => d.type === 'hero'); A.equal(H.length, 20); for (const d of H) for (const v of [false, true]) { const t = S.text(d.id, v); A(t.endsWith(`뒤: ${d.back.text}`), d.name); for (const k of d.kw) A(t.startsWith(k), d.name); A(!/앞: *(뒤|\.|$)/.test(t), t); } const plain = (id, v) => { const x = S.parts(id, v); return [x.kw, x.front].filter(Boolean).join('. '); };
  for (const d of H) { A.equal(plain(d.id, false), d.text); const t = plain(d.id, true); A(!/진화할 때/.test(t), d.name); if (!d.evo.now) { A(t.startsWith(d.text), d.name); A(t.endsWith(d.evo.text), d.name); } }
  A(!plain('dawn', true).includes('하나에게')); A.match(plain('dawn', true), /\+2\/\+2, \+1\/\+1/); A.equal(plain('admiral', true), '수비'); A.match(plain('taoist', true), /첫 피해 주문의 피해 \+1\. 주문을 쓸 때마다/);
  /* 글이 엔진과 맞는지: 여명의 기수는 다음 라운드에 둘을 +2/+2, +1/+1 */
  const s = game(['dawn', 'taoist'], undefined, 7), a = put(s, 0, 'c04'), b = put(s, 0, 'c04'); a.atk = b.atk; const u = a.atk + b.atk; E.dev.evolve(s, s.P[0].heroes[0].uid); E.dev.place(s, s.P[0].heroes[0].uid, 0); E.dev.nextRound(s); A.equal(a.atk + b.atk, u + 3); A.equal(Math.abs(a.atk - b.atk), 1);
});
test('진화까지 온 만큼을 조건마다 적는다', () => {
  const s = game(['dawn', 'admiral'], undefined, 7), [d, h] = s.P[0].heroes; d.cnt = 3; h.cnt = 1; A.deepEqual(S.growth(s, d).map(x => [x.n, x.of]), [[3, tune.evo_dawn]]); const g = S.growth(s, h); A.deepEqual(g.map(x => [x.n, x.of]), [[1, 2], [7, 8]]); A(!/\{|또는/.test(g.map(x => x.t).join())); E.dev.evolve(s, d.uid); A.deepEqual(S.growth(s, d), []);
});
test('덱의 까닭은 엔진의 판정과 늘 맞는다', () => {
  const ok = d => A.equal(S.deckIssues(d).length > 0, E.checkDeck(d).length > 0, JSON.stringify(d.heroes)), c = x => JSON.parse(JSON.stringify(x)); STARTERS.forEach(ok);
  const one = c(STARTERS[0]); one.heroes.pop(); ok(one); A.deepEqual(S.deckIssues(one), [{ at: 'hero', t: '영웅을 1명 더 골라 주세요' }]); const mix = c(STARTERS[0]); mix.heroes = [...STARTERS[4].heroes]; ok(mix); A.deepEqual(S.deckIssues(mix), [{ at: 'card', t: '세력이 다른 카드 40장을 빼 주세요' }]);
  const few = c(STARTERS[0]); few.cards.a1 = 1; ok(few); A.equal(S.deckIssues(few)[0].t, '카드를 2장 더 넣어 주세요'); const many = c(STARTERS[0]); many.cards.a1 = 4; ok(many); A.equal(S.deckIssues(many).length, 2); ok({ heroes: [], cards: {} });
});
test('미리보기: 막는 쪽이 먼저 쓰러뜨린 공격자와 맞서다 쓰러진 공격자를 나눈다', () => {
  const s = mine(), a = put(s, 0, 'c04', 0), g = put(s, 1, 'c04', 1), t = s.P[1].heroes[0]; E.dev.place(s, t.uid, 0); g.kw['수비'] = 1; g.atk = a.hp; s.turn = 0; give(s, 1, 'b6'); s.P[1].mind = 0; E.act(s, 0, { type: 'attack', list: [{ a: a.uid }] }); A.equal(s.phase, 'response');
  let v = S.preview(s, 1, { type: 'respond', guards: [{ g: g.uid, a: a.uid }] }); const x = v.list.find(q => q.t === a.uid); A(x.dead && x.early); A(!v.list.some(q => q.t === t.uid), '먼저 쓰러지면 대상은 다치지 않는다');
  t.atk = a.hp; g.atk = 0; v = S.preview(s, 1, { type: 'respond' }); const y = v.list.find(q => q.t === a.uid); A(y.dead && !y.early); A(v.list.some(q => q.t === t.uid));
});

test('상대 주문이 하는 일: 엔진의 사건 그대로 적고, 까닭의 합은 실제 피해와 같다', () => {
  let shown = 0, luck = 0, tied = 0; for (let k = 1; k <= 40; k++) { const s = E.create({ decks: [STARTERS[k % 13], STARTERS[(k * 3 + 1) % 13]], seed: k, first: k % 2 }); for (const p of [0, 1]) E.act(s, p, { type: 'mulligan', uids: [] }); s.ev = [];
    for (let i = 0; i < 500 && s.winner === null; i++) { const was = E.clone(s), a = aiAct(s, s.turn, 1); E.act(s, s.turn, a); const ev = s.ev.splice(0), j = ev.findIndex(e => (e.t === 'play' && e.mode === 'spell') || e.t === 'stack'); if (j < 0) continue;
      const e = ev[j], x = S.spell(e.c, ev.slice(j + 1), was, e.target); shown++; if (x.luck) { luck++; A(x.hits.every(h => h.t === e.target)); continue; } if (x.wait) { A(x.hits.length <= 1); continue; }
      for (const h of x.hits) if (h.hp !== undefined && h.t > 0) { const last = ev.filter(q => q.t === 'dmg' && q.src === 'spell' && q.uid === h.t)[0]; if (last) { A(h.hp >= 0); if (h.hp === 0) A.equal(h.dead, true); } }
      const m = x.why.match(/^피해 (\d+)(?:씩 \d+번)?(?: \((.+)\))?$/); if (m && m[2]) { tied++; A.equal([...m[2].matchAll(/\d+/g)].reduce((n, q) => n + +q[0], 0), +m[1], x.why); } } }
  A(shown > 60 && tied > 3, [shown, luck, tied].join());
});
