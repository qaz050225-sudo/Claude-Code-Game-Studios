// PROTOTYPE - NOT FOR PRODUCTION
// 테마와 새 카드 테스트: node --test tests/themes.test.js
const test = require('node:test'), A = require('node:assert/strict');
for (const f of ['config', 'js/cards', 'js/themes', 'js/engine', 'js/ai', 'js/icons']) require('../' + f + '.js');
const E = Engine, all = Object.values(DEFS), NEW = all.filter(d => d.theme !== 'east' && d.type !== 'hero' && !d.token);
/** 영웅과 라운드를 정한 판. 패는 비우고 정신은 10 */
const game = (h0 = ['lionking', 'smith'], round = 1) => {
  const s = E.create({ decks: [{ heroes: h0, cards: { c04: 40 } }, { heroes: ['dawn', 'war'], cards: { c04: 40 } }], seed: 3, first: 0 });
  E.act(s, 0, { type: 'mulligan', uids: [] }); E.act(s, 1, { type: 'mulligan', uids: [] }); E.dev.toRound(s, round);
  for (const P of s.P) { P.hand = []; P.mind = 10; P.max = 10; } s.turn = 0; s.ev = []; return s;
};
const put = (s, p, id) => { E.dev.summon(s, p, id); return s.P[p].field.at(-1); };
const use = (s, id, x = {}) => { E.dev.add(s, 0, id); s.turn = 0; s.P[0].mind = 10; E.act(s, 0, { type: 'play', uid: s.P[0].hand.at(-1).uid, ...x }); };
const hero = (s, id) => s.P[0].heroes.find(h => h.id === id);
/** 영웅을 능력이 켜지는 자리에 둔다 */
const stand = (s, id) => { E.dev.place(s, hero(s, id).uid, DEFS[id].side === 'back' ? -1 : 4); return hero(s, id); };
/** 두 영웅을 바꿔 세워 준비된 영웅이 모두 진화하게 한다. 실제 놀이에서는 라운드마다 한 번 */
const ripe = (s, id) => { const h = hero(s, id); if (h.ready && !h.evolved) { stand(s, id); E.evolve(s, h); } return h.evolved; };
/** u가 공격하고, 남은 대응은 모두 넘긴다 */
const hit = (s, u) => { s.token = 0; s.attacked = false; s.turn = 0; E.act(s, 0, { type: 'attack', list: [{ a: u.uid }] }); while (s.phase === 'response') E.act(s, s.turn, { type: 'respond' }); };

test('테마는 셋이고 테마마다 유닛과 주문이 54종이다', () => {
  A.deepEqual(Object.values(THEMES), ['대천경', '임페라토르', '카이반']);
  for (const t of Object.keys(THEMES)) A.equal(all.filter(d => d.theme === t && d.type !== 'hero' && !d.token).length, 54, t);
  for (const t of ['west', 'sand']) A.equal(all.filter(d => d.theme === t && d.type === 'hero').length, 6, t);
  A.equal(new Set(all.map(d => d.name)).size, all.length, '이름이 겹치지 않는다');
});
test('모든 카드에 문구, 아이콘, 진화 조건값이 있다', () => { for (const d of all) { A.ok(ICONS[d.id]?.length > 20, d.id); A.ok(!/undefined|NaN/.test(d.text + (d.evo?.text || '')), d.id + d.text); if (d.type === 'hero') { A.ok(tune[d.need] > 0, d.id); A.ok(!/[{}]/.test(condText(d))); } } });
test('두 테마의 카드 108장을 대비와 결심 라운드에 각각 실제로 낼 수 있다', () => {
  for (const d of NEW) for (const r of [2, 7]) {
    const s = game(undefined, r); put(s, 0, 'c04'); put(s, 1, 'c04').hp--; put(s, 1, 'c10'); E.dev.add(s, 0, d.id); const c = s.P[0].hand[0], mode = E.modes(s, 0, c)[0], T = E.targets(s, 0, c, mode); s.turn = 0; s.P[0].mind = 10;
    E.act(s, 0, { type: 'play', uid: c.uid, mode, target: T?.[0] }); A.ok(!s.P[0].hand.some(x => x.uid === c.uid), d.id); for (const P of s.P) A.ok(P.field.length <= tune.field_max);
  }
});
test('덱에는 한 테마만 넣을 수 있다', () => { A.deepEqual(E.checkDeck({ heroes: ['war', 'dawn'], cards: { c04: 3, u01: 3 } }).filter(x => /테마/.test(x)).length, 1); for (const d of STARTERS) A.deepEqual(E.checkDeck(d), [], d.name); });
const kill3 = (s, n) => { for (let i = 0; i < n; i++) E.dev.kill(s, put(s, 0, 'p25').uid); };
const names = (s, p) => s.P[p].field.map(u => u.id);
test('함선: 조타수와 보급선은 함선만 키우고, 포격과 기함은 함선 수만큼 세진다', () => {
  const s = game(['navigator', 'gunner']), a = put(s, 0, 'u01'), b = put(s, 0, 'u20'); put(s, 0, 'u14'); A.equal(a.atk, 2); A.equal(b.atk, 1);
  const t = game(['smith', 'orator']), f = t.P[1].heroes[0], hp = f.hp; put(t, 0, 'u05'); put(t, 0, 'u05'); use(t, 'u17', { target: f.uid }); A.equal(f.hp, hp - 4);
  const k = game(['smith', 'orator']), h = k.P[1].heroes[0], n = h.hp; for (let i = 0; i < 6; i++) E.dev.kill(k, put(k, 0, 'u09').uid); put(k, 0, 'u12'); A.equal(h.hp, n - 4, '최대 4');
});
test('집결: 유닛이 정해진 수만큼 모인 순간, 유닛마다 라운드에 1번', () => { const s = game(['navigator', 'gunner']), u = put(s, 0, 'u20'); while (s.P[0].field.length < tune.rally_at - 1) put(s, 0, 'c04'); A.equal(u.atk, 1); const x = put(s, 0, 'c04'); A.equal(u.atk, 2); E.dev.kill(s, x.uid); put(s, 0, 'c04'); A.equal(u.atk, 2); });
test('생산: 한 장이 계속 커지고, 비용은 2, 키워드는 3개까지, 장착하면 함께 붙는다', () => {
  const s = game(['smith', 'orator']), P = s.P[0]; stand(s, 'smith'); use(s, 'u45'); use(s, 'u46'); use(s, 'u47'); use(s, 'u48'); P.hand = P.hand.filter(c => c.id === 'prod'); A.equal(P.hand.length, 1); const c = P.hand[0]; A.equal(1 + c.a, 5); A.deepEqual(c.kw, ['저항', '회복', '치명']); put(s, 0, 'u41'); A.equal(c.kw.length, 3);
  c.dc = -5; A.equal(E.cost(s, 0, c), 2); const h = P.heroes[0], a = h.atk; s.turn = 0; P.mind = 10; E.act(s, 0, { type: 'play', uid: c.uid, mode: 'equip', target: h.uid }); A.equal(h.atk, a + 6); A.ok(h.kw['치명'] && h.kw['저항'] && h.kw['회복'] && !h.kw['장착']);
});
test('부흥: 내 유닛이 그만큼 쓰러진 뒤에만 발동한다', () => { const s = game(['magus', 'genielord']); A.equal(put(s, 0, 'p23').atk, 2); E.dev.kill(s, s.P[0].field[0].uid); kill3(s, 1); A.equal(put(s, 0, 'p23').atk, 4); });
test('순풍: 되돌아갈 때 발동하고, 의지는 발동하지 않으며, 비용이 준다', () => { const s = game(['magus', 'genielord']), u = put(s, 0, 'p37'); use(s, 'p47', { target: u.uid }); A.deepEqual(s.P[0].hand.map(c => c.id).sort(), ['c04', 'p37']); A.equal(E.cost(s, 0, s.P[0].hand.find(c => c.id === 'p37')), 0); A.equal(s.P[0].fallen, 0); });
test('정령: 계약은 정령만 키우고, 램프는 덱에서 정령을 찾는다', () => { const s = game(['sunking', 'windlady']), a = put(s, 0, 'p03'), b = put(s, 0, 'p05'); use(s, 'p18'); A.equal(a.atk, DEFS.p03.atk + 2); A.equal(b.atk, DEFS.p05.atk); s.P[0].deck.unshift(E.inst(s, 'p11')); use(s, 'p19'); const c = s.P[0].hand.find(c => c.id === 'p11'); A.equal(E.cost(s, 0, c), 4); });
test('양탄자 기수: 돌아올 때 비용이 줄지 않아, 다시 낼 때마다 싸지지 않는다', () => { const s = game(['magus', 'genielord']), u = put(s, 0, 'p42'); s.P[0].hand = []; for (let i = 0; i < 40 && !u.dead; i++) E.act(s, s.turn, { type: 'pass' }); const c = s.P[0].hand.find(c => c.id === 'p42'); A.ok(c, '일몰에 돌아온다'); A.equal(E.cost(s, 0, c), DEFS.p42.cost); });
test('신기루는 적 유닛을 주인의 패로, 불새는 복사본을 남긴다', () => { const s = game(['magus', 'genielord']), u = put(s, 1, 'c04'); use(s, 'p49', { target: u.uid }); A.equal(s.P[1].field.length, 0); A.equal(E.cost(s, 1, s.P[1].hand[0]), 3); E.dev.kill(s, put(s, 0, 'p29').uid); A.equal(s.P[0].hand[0].id, 'p29'); });
test('필드가 꽉 찼을 때 의지로 소환해도 최대 수를 넘지 않는다', () => { const s = game(), u = put(s, 0, 'u27'); while (s.P[0].field.length < tune.field_max) put(s, 0, 'c04'); use(s, 'u30', { replace: u.uid }); A.equal(s.P[0].field.length, tune.field_max); A.ok(names(s, 0).includes('u30')); });
test('왕의 심판은 공격력이 가장 높은 적을 제거한다', () => { const s = game(); put(s, 1, 'c04'); put(s, 1, 'c10'); use(s, 'u35'); A.deepEqual(names(s, 1), ['c04']); });
/** 영웅을 진화시킨 판 */
const evolved = (id, other, r) => { const s = game([id, other], r); stand(s, id); E.evolve(s, hero(s, id)); s.ev = []; return s; };
test('임페라토르 영웅 6명의 진화 조건', () => {
  let s = game(['navigator', 'lionking']); for (let i = 0; i < tune.evo_lionking; i++) { E.dev.kill(s, put(s, 0, 'u05').uid); if (i === tune.evo_navigator - 1) A.ok(ripe(s, 'navigator')); } A.ok(ripe(s, 'lionking'));
  s = game(['orator', 'inventor']); for (let i = 0; i < tune.evo_orator; i++) { s.round = i + 1; while (s.P[0].field.length) E.dev.kill(s, s.P[0].field[0].uid); while (s.P[0].field.length < tune.rally_at - 1) put(s, 0, 'c04'); put(s, 0, 'u20'); } A.ok(ripe(s, 'orator'));
  for (let i = 0; i < tune.evo_inventor / 2; i++) { s.P[0].hand = s.P[0].hand.slice(0, 3); use(s, 'u45'); } A.ok(ripe(s, 'inventor'));
  s = game(['smith', 'gunner'], 7); for (let i = 0; i < tune.evo_smith; i++) use(s, 'p46', { mode: 'equip', target: hero(s, 'gunner').uid }); A.ok(ripe(s, 'smith'));
  hero(s, 'gunner').cnt = tune.evo_gunner - 1; const b = put(s, 0, 'u05'); hit(s, b); A.ok(ripe(s, 'gunner'));
});
test('임페라토르 영웅의 진화 효과', () => {
  let s = evolved('lionking', 'smith'), u = put(s, 0, 'u20'); while (s.P[0].field.length < tune.rally_at) put(s, 0, 'c04'); A.equal(u.atk, 3, '집결이 두 번');
  s = evolved('inventor', 'smith'); use(s, 'u45'); A.equal(s.P[0].hand[0].a, 3, '생산마다 한 번 더 커진다');
  s = evolved('navigator', 'smith'); const f = s.P[1].heroes.map(h => h.hp).reduce((a, b) => a + b); put(s, 0, 'u05'); A.equal(s.P[1].heroes.map(h => h.hp).reduce((a, b) => a + b), f - 1, '함선 소환마다 피해 1');
});
test('카이반 영웅 6명의 진화 조건', () => {
  let s = game(['sunking', 'greatbird']); kill3(s, tune.evo_greatbird); A.ok(ripe(s, 'greatbird')); for (let i = 0; i < tune.evo_sunking; i++) E.dev.kill(s, put(s, 0, 'p23').uid); A.ok(ripe(s, 'sunking'));
  s = game(['magus', 'genielord']); put(s, 0, 'p07'); put(s, 0, 'p07'); for (let i = 0; i < 3; i++) use(s, 'p16'); A.ok(ripe(s, 'magus')); s.P[0].field = []; for (let i = 0; i < 4; i++) { E.dev.kill(s, put(s, 0, 'p13').uid); } A.ok(ripe(s, 'genielord'));
  s = game(['windlady', 'duneprince'], 7); for (let i = 0; i < 3; i++) use(s, 'p47', { target: put(s, 0, 'p39').uid }); A.ok(ripe(s, 'windlady'));
  hero(s, 'duneprince').cnt = tune.evo_duneprince - 1; hit(s, stand(s, 'duneprince')); A.ok(ripe(s, 'duneprince'));
});
test('카이반 영웅의 진화 효과', () => {
  let s = evolved('sunking', 'magus'); kill3(s, 2); A.equal(put(s, 0, 'p23').atk, 6, '부흥이 두 번');
  s = evolved('magus', 'sunking'); const u = put(s, 0, 'p07'); use(s, 'p16'); A.equal(u.atk, DEFS.p07.atk + 3, '습득이 두 번, 사제가 +1');
  s = evolved('genielord', 'magus'); A.equal(put(s, 0, 'p11').atk, 7);
  s = evolved('windlady', 'magus'); use(s, 'p47', { target: put(s, 0, 'p37').uid }); A.equal(s.P[0].hand.length, 3, '순풍이 두 번');
});
test('세 테마가 섞인 AI 대전이 끝까지 진행된다', () => { for (let i = 0; i < 48; i++) { const r = aiMatch([STARTERS[i % STARTERS.length], STARTERS[(i * 3 + 1) % STARTERS.length]], i + 500, i % 3); A.notEqual(r.winner, null); for (const P of r.state.P) A.ok(P.field.length <= tune.field_max && P.hand.length <= 10); } });

test('AI는 비용 0으로 같은 카드를 되돌리기만 되풀이하지 않는다', () => {
  // 바람 요정 두 장과 바람의 여왕이 모이면 끝없이 되돌리던 판들: [내 덱, 상대 덱, 씨앗]
  for (const [a, b, seed] of [[6, 9, 377], [8, 9, 481], [9, 1, 493], [9, 2, 499], [9, 4, 511], [9, 4, 515]]) A.notEqual(aiMatch([STARTERS[a], STARTERS[b]], seed).winner, null, `씨앗 ${seed}이 끝나지 않음`);
});

test('바람 요정: 되돌리고 또 깎아도 비용이 1 아래로 내려가지 않아, 정신이 바닥나면 끝난다', () => {
  const s = game(['windlady', 'duneprince'], 7), cost = c => E.cost(s, 0, c); put(s, 0, 'p38'); E.dev.add(s, 0, 'p38'); let n = 0;
  for (; n < 50; n++) { const c = s.P[0].hand.find(c => c.id === 'p38'); if (!E.playable(s, 0, c)) break; const before = s.P[0].mind; E.act(s, 0, { type: 'play', uid: c.uid, target: s.P[0].field.find(e => e.id === 'p38').uid }); A.ok(s.P[0].mind < before, '공짜로 냈다'); s.turn = 0; }
  A.ok(n < 12, `정신 10으로 ${n}번`); const c = s.P[0].hand.find(c => c.id === 'p38'); A.equal(cost(c), 1); c.zero = true; A.equal(cost(c), 1); A.match(DEFS.p38.text, /이 카드 비용은 최소 1$/);
  const t = game(['windlady', 'duneprince'], 7); use(t, 'p47', { target: put(t, 0, 'p37').uid }); A.equal(E.cost(t, 0, t.P[0].hand.find(c => c.id === 'p37')), 0, '다른 카드는 그대로 0까지 내려간다');
});
