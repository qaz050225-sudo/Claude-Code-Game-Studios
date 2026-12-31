// PROTOTYPE - NOT FOR PRODUCTION
// 테마와 카드 전부 테스트: node --test tests/themes.test.js
const test = require('node:test'), A = require('node:assert/strict');
for (const f of ['config', 'js/cards', 'js/themes', 'js/engine', 'js/ai', 'js/icons']) require('../' + f + '.js');
const E = Engine, all = Object.values(DEFS), CARDS = all.filter(d => d.type !== 'hero'), HEROES = all.filter(d => d.type === 'hero');
const WORDS = ['출현', '일출', '일몰', '습득', '대비', '지식', '치명', '저항', '무자비', '회피'];
const game = (h0, round = 1) => { const s = E.create({ decks: [{ heroes: h0, cards: { c04: 40 } }, { heroes: ['war', 'scholar'], cards: { c04: 40 } }], seed: 3, first: 0 }); for (const p of [0, 1]) E.act(s, p, { type: 'mulligan', uids: [] }); E.dev.toRound(s, round); for (const P of s.P) { P.hand = []; P.mind = 10; P.max = 10; } s.turn = 0; s.ev = []; return s; };
const put = (s, p, id) => { E.dev.summon(s, p, id); return s.P[p].field.at(-1); };

test('테마는 셋이고 테마마다 유닛과 주문이 54종, 영웅은 8명과 6명씩이다', () => {
  A.deepEqual(Object.values(THEMES), ['대천경', '임페라토르', '카이반']); for (const t of Object.keys(THEMES)) A.equal(CARDS.filter(d => d.theme === t && !d.token).length, 54, t); A.deepEqual(['east', 'west', 'sand'].map(t => HEROES.filter(d => d.theme === t).length), [8, 6, 6]); A.equal(new Set(all.map(d => d.name)).size, all.length, '이름이 겹치지 않는다');
});
test('모든 카드에 그림과 글이 있고, 글에는 남긴 키워드만 나온다', () => {
  for (const d of all) { A.ok(ICONS[d.id]?.length > 20, d.id); const t = d.text + ' ' + (d.evo?.text || ''); A.ok(!/undefined|NaN|[{}]/.test(t), d.id + t); A.ok(!/무적|기습|의지|수비|결심|장착|각성|집결|생산|부흥|순풍|보석/.test(t), `${d.name}: ${t}`); for (const k of [...d.kw, ...(d.evo?.kw || [])]) A.ok(WORDS.includes(k), k); if (d.type === 'hero') A.ok(!/[{}]/.test(condText(d))); }
  A.deepEqual([...new Set(all.flatMap(d => [...d.ab, ...(d.evo?.ab || [])]).map(a => a.on))].sort(), ['aSummon', 'appear', 'cast', 'every', 'evolve', 'learn', 'prep', 'start', 'static', 'sunrise', 'sunset']);
});
test('유닛 하나에 효과는 하나, 키워드까지 더해 두 가지를 넘지 않는다', () => { for (const d of CARDS.filter(d => d.type === 'unit')) { A.ok(d.ab.length <= 1, d.name); A.ok(d.ab.length + d.kw.length <= 2, d.name); } });
test('글에 적힌 수치는 카드가 실제로 하는 일과 같다', () => { for (const d of all) for (const [ab, text] of [[d.ab, d.text], [d.evo?.ab || [], d.evo?.text || '']]) for (const o of ab.flatMap(a => a.do)) { if (o.op === 'point') A.match(text, new RegExp(`포인트 \\+${o.n}`), d.name); if (o.op === 'dmg' && typeof o.n === 'number') A.match(text, new RegExp(`피해 ${o.n}`), d.name); if (o.op === 'heal') A.match(text, new RegExp(`체력을 ${o.n} 회복`), d.name); if (o.op === 'draw') A.match(text, new RegExp(`${o.n}장 뽑기`), d.name); } });
test('카드 166장을 대비가 통하는 라운드와 아닌 라운드에 각각 실제로 낸다', () => {
  for (const d of CARDS) for (const r of [2, 7]) {
    const s = game(HEROES.filter(h => h.theme === d.theme).slice(0, 2).map(h => h.id), r); put(s, 0, 'c04'); const a = put(s, 1, 'c04'); a.hp--; put(s, 1, 'c10'); E.dev.add(s, 0, d.id); const c = s.P[0].hand[0], T = E.targets(s, 0, c); s.turn = 0; s.P[0].mind = 10; if (T) A.ok(T.length, d.name);
    E.act(s, 0, { type: 'play', uid: c.uid, target: T?.[0] }); A.ok(!s.P[0].hand.some(x => x.uid === c.uid), d.id); A.ok(s.ev.length > 1, d.id); for (const P of s.P) A.ok(P.field.length <= tune.field_max);
  }
});
test('영웅 20명의 능력이 처음에도 진화한 뒤에도 실제로 발동한다', () => {
  for (const h of HEROES) for (const evo of [false, true]) {
    if (!(evo ? h.evo : h).ab.length) continue; /* 무신과 진화 전 태양의 왕은 키워드가 능력이다 */ const mate = HEROES.find(x => x.theme === h.theme && x.id !== h.id && x.side !== h.side), s = game([h.id, mate.id], 3), e = s.P[0].heroes[0]; if (h.side === 'front') E.dev.place(s, e.uid, true); else E.dev.place(s, s.P[0].heroes[1].uid, true); if (evo) E.dev.evolve(s, e.uid);
    put(s, 0, 'c04'); const t = put(s, 1, 'c10'); e.hp -= 4; E.dev.add(s, 0, 'c04'); s.ev = []; const on = (evo ? h.evo.ab : h.ab).map(a => a.on).find(w => !['evolve', 'static', 'start'].includes(w));
    if (h.id === 'sunking') s.P[0].field.splice(0, 1); if (h.id === 'magus') { s.P[0].hand = []; s.P[0].deck.unshift({ uid: 900, id: evo ? 'x2' : 'x1', dc: 0 }); } s.ev = [];
    if (on === 'learn') { E.dev.add(s, 0, 'c14'); s.turn = 0; E.act(s, 0, { type: 'play', uid: s.P[0].hand.at(-1).uid }); } else if (on === 'aSummon') { s.turn = 0; E.dev.add(s, 0, 'b4'); E.act(s, 0, { type: 'play', uid: s.P[0].hand.at(-1).uid }); } else if (on === 'every') E.dev.point(s, 0, 5); else E.dev.nextRound(s);
    const i = s.ev.findIndex(x => x.t === 'trigger' && x.uid === e.uid && x.w === on); A.ok(i >= 0, `${h.name} ${evo}`); A.ok(['dmg', 'block', 'buff', 'heal', 'kw', 'point', 'handBuff', 'hand', 'summon'].includes(s.ev[i + 1]?.t), `${h.name} ${evo} ${s.ev[i + 1]?.t}`);
  }
});
test('덱에는 한 테마만 넣을 수 있고, 기본 덱 13개는 모두 규칙에 맞는다', () => { A.equal(E.checkDeck({ heroes: ['war', 'dawn'], cards: { c04: 3, u01: 3 } }).filter(x => /테마/.test(x)).length, 1); A.equal(STARTERS.length, 13); for (const d of STARTERS) A.deepEqual(E.checkDeck(d), [], d.name); });
test('기본 덱마다 포인트를 주는 카드가 있어 스스로 공격권을 얻을 수 있다', () => { for (const d of STARTERS) { const n = Object.entries(d.cards).filter(([id]) => DEFS[id].ab.some(a => a.do.some(o => o.op === 'point'))).reduce((a, [, k]) => a + k, 0); A.ok(n >= 8, `${d.name} ${n}`); } });
test('비용을 깎아도 0보다 싸지지 않는다', () => { const s = game(['navigator', 'gunner']); E.dev.add(s, 0, 'u01'); const c = s.P[0].hand[0]; for (let i = 0; i < 4; i++) E.dev.nextRound(s); A.ok(E.cost(s, 0, c) >= 0); });
