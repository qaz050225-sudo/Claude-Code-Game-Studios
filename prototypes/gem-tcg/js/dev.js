// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-27
// 개발자 모드: 전투 조작, 카드 수치 편집, 조절값, AI끼리 시뮬레이션.
{
const D = globalThis.Dev = {}, A = App, B = Battle, E = Engine, { $, el } = App; let tab = 'board', side = 0, pickId = 'c01', simRun = 0;
const b = (t, f) => el('button.b', { onclick: async () => { Sound.play('ui_tap'); const r = await f(); if (r === false) note('연출이 끝난 뒤 내 차례에 눌러 주세요'); } }, t), row = (...c) => el('div.row', {}, c), h = t => el('h3', {}, t);
const note = t => { const n = $('#dev-note'); if (n) n.textContent = t; };
const opts = (list, cur, fn, label) => el('select', { 'aria-label': label, onchange: e => fn(e.target.value) }, list.map(([v, t]) => el('option', { value: v, selected: String(v) === String(cur) }, t)));
const num = (v, fn, label) => el('input', { type: 'number', value: v, 'aria-label': label, inputMode: 'numeric', onchange: e => fn(+e.target.value) });
const tog = (t, k, after) => el('label.t', {}, t, el('input', { type: 'checkbox', checked: B[k], onchange: e => { B[k] = e.target.checked; after?.(); } }));
const cards = () => Object.values(DEFS).filter(d => d.type !== 'hero').map(d => [d.id, `${THEMES[d.theme]} ${d.cost} ${d.name}`]);
const TABS = { board: '판', card: '카드', tune: '수치', sim: '실험' };
const area = (v, ro) => el('textarea', { rows: 5, value: v, readOnly: ro, 'aria-label': '내용', onfocus: e => e.target.select() });
const PAGE = {
  board() {
    const s = B.state; if (!s) return [el('p', {}, '대전을 시작하면 여기서 판을 바꿀 수 있어요.'), b('AI끼리 자동 대전 보기', () => { B.auto = true; D.toggle(); A.fight(); })];
    let lane = 2, mind = 10, gem = s.P[side].gem, rd = 7; const es = [0, 1].flatMap(p => E.ents(s, p).map(e => [e.uid, `${p ? '상대' : '나'} ${DEFS[e.id].name} ${e.atk}/${e.hp}`])); let u = es[0]?.[0]; const on = f => () => B.dev(x => { const e = E.find(x, +u); if (e && !e.dead) f(x, +u); }).then(r => (D.draw(), r));
    return [row(...[[0, '나'], [1, '상대']].map(([p, t]) => el('button.b', { 'aria-pressed': side === p, onclick: () => { side = p; D.draw(); } }, t))),
      h('카드'), row(opts(cards(), pickId, v => pickId = v, '카드 고르기')), row(b('패에 넣기', () => B.dev(x => E.dev.add(x, side, pickId))), b('바로 소환', () => DEFS[pickId].type === 'unit' ? B.dev(x => E.dev.summon(x, side, pickId)) : note('유닛만 소환할 수 있어요')), b('1장 뽑기', () => B.dev(x => E.dev.draw(x, side)))),
      h('정신, 보석, 라운드'), row(num(mind, v => mind = v, '정신'), b('정신 바꾸기', () => B.dev(x => E.dev.mind(x, side, mind)))), row(num(gem, v => gem = v, '보석 체력'), b('보석 바꾸기', () => B.dev(x => E.dev.gem(x, side, gem)))), row(num(rd, v => rd = v, '라운드'), b('라운드로 이동', () => B.dev(x => E.dev.toRound(x, rd))), b('다음 라운드', () => B.dev(x => E.dev.nextRound(x)))),
      h('유닛과 영웅'), row(opts(es, u, v => u = v, '유닛 고르기')), row(opts([[-1, '영웅 자리'], ...[0, 1, 2, 3, 4].map(i => [i, `유닛 줄 ${i + 1}번 칸`])], lane, v => lane = +v, '자리 고르기'), b('자리 옮기기', on((x, i) => E.dev.place(x, i, lane)))), row(b('진화', on(E.dev.evolve)), b('제거', on((x, i) => E.find(x, i).kind === 'unit' ? E.dev.kill(x, i) : E.dev.buff(x, i, 0, -99)))), row(b('+1/+1', on((x, i) => E.dev.buff(x, i, 1, 1))), b('+3/+0', on((x, i) => E.dev.buff(x, i, 3, 0))), b('회복', on(E.dev.heal))),
      h('전장'), row(opts([['', '테마에 맞게 무작위'], ...Arena.ids.map(k => [k, Arena.LIST[k].name])], B.arena || '', v => { B.arena = v; if (v && B.on) V.setArena(v); }, '전장 고르기')), h('보기와 조작'), tog('상대 패 보기', 'peek', B.refresh), tog('상대도 내가 조작', 'both', B.refresh), tog('자동 대전', 'auto', B.refresh), row(b('되돌리기', () => B.undo()), b('이기기', () => B.dev(x => E.dev.win(x, 0))), b('지기', () => B.dev(x => E.dev.win(x, 1)))),
      h('상태'), (() => { const t = area(JSON.stringify(E.clone(s))); return el('div', {}, t, row(b('이 상태 불러오기', () => { try { B.load(JSON.parse(t.value)); } catch { note('상태 글을 읽을 수 없어요'); } }), b('새로 읽기', () => D.draw()))); })()];
  },
  card() {
    const d = DEFS[pickId], keys = d.type === 'spell' ? ['cost'] : ['cost', 'atk', 'hp'], S = A.save, set = (k, v) => { if (!Number.isFinite(v)) return; S.cards[d.id] = { ...S.cards[d.id], [k]: Math.max(0, v) }; if (S.cards[d.id][k] === A.base[d.id][k]) delete S.cards[d.id][k]; if (!Object.keys(S.cards[d.id]).length) delete S.cards[d.id]; A.patchCards(); A.store(); D.draw(); }, heroes = Object.values(HEROES).map(x => [x.id, `영웅 ${x.name}`]), kk = d.type === 'hero' ? ['atk', 'hp'] : keys, n = Object.keys(S.cards).length;
    return [row(opts([...heroes, ...cards()], pickId, v => { pickId = v; D.draw(); }, '카드 고르기')), ...kk.map(k => row(el('span', {}, `${{ cost: '비용', atk: '공격력', hp: '체력' }[k]} (기본 ${A.base[d.id][k]})`), el('span.n', {}, num(d[k], v => set(k, v), k)))), A.rich(d.text || '능력 없음'), row(b('이 카드 되돌리기', () => { delete S.cards[d.id]; A.patchCards(); A.store(); D.draw(); }), b('전부 되돌리기', () => { S.cards = {}; A.patchCards(); A.store(); D.draw(); })), h(`바꾼 카드 ${n}장`), area(JSON.stringify(S.cards, null, 1), true), el('p', {}, '다음 판부터 새 수치로 시작해요. 이 기기에만 저장돼요.')];
  },
  tune() { return [...Object.entries(CONFIG).filter(([, c]) => c.label).map(([k, c]) => { const o = el('output', {}, c.value); return el('label.tune', {}, el('span', {}, c.label), o, el('input', { type: 'range', min: c.min, max: c.max, step: c.step, value: c.value, oninput: e => { tune[k] = +e.target.value; o.textContent = c.value; A.save.tune[k] = c.value; if (k === 'fx') A.save.fx = c.value; if (k === 'volume') Sound.vol(); A.store(); } })); }), b('저장한 수치 지우기', () => { A.save.tune = {}; A.save.fx = 1; A.store(); location.reload(); })]; },
  sim() {
    const n = el('input', { type: 'number', value: 6, min: 1, max: 50, 'aria-label': '대진마다 판 수' }), out = el('div', {}), go = b('시작', async () => {
      const id = ++simRun, W = STARTERS.map(() => [0, 0]); let first = 0, rounds = 0, k = 0; const pairs = []; for (let i = 0; i < STARTERS.length; i++) for (let j = i + 1; j < STARTERS.length; j++) for (let g = 0; g < n.value; g++) pairs.push([i, j, g]);
      for (const [i, j, g] of pairs) { if (id !== simRun) return; const f = g % 2, r = aiMatch(f ? [STARTERS[j], STARTERS[i]] : [STARTERS[i], STARTERS[j]], 1000 + k * 7919, 2), w = (r.winner === 0) !== !!f ? i : j; W[i][1]++; W[j][1]++; W[w][0]++; first += r.winner === r.first; rounds += r.rounds; k++;
        if (k % 3 === 0 || k === pairs.length) { out.replaceChildren(el('p', {}, `${k}/${pairs.length}판, 선공 승률 ${Math.round(first / k * 100)}%, 평균 ${(rounds / k).toFixed(1)}라운드`), el('table', {}, el('tr', {}, el('th', {}, '덱'), el('th', {}, '승'), el('th', {}, '승률')), STARTERS.map((d, q) => el('tr', {}, el('td', {}, d.name), el('td', {}, `${W[q][0]}/${W[q][1]}`), el('td', {}, W[q][1] ? `${Math.round(W[q][0] / W[q][1] * 100)}%` : ''))))); await new Promise(r => setTimeout(r, 0)); } } });
    return [el('p', {}, '기본 덱을 AI(어려움)끼리 서로 붙여요. 바꾼 카드 수치와 조절값이 그대로 들어가요.'), row(el('span', {}, '대진마다 판 수'), el('span.n', {}, n)), row(go, b('멈추기', () => { simRun++; })), out];
  },
};
D.draw = () => { const d = $('#dev'); if (d.hidden) return; const y = d.scrollTop; d.replaceChildren(el('header', {}, el('h2', {}, '개발자 모드'), b('닫기', D.toggle)), row(...Object.entries(TABS).map(([k, t]) => el('button.b', { 'aria-pressed': k === tab, onclick: () => { tab = k; D.draw(); } }, t))), el('p', { id: 'dev-note', role: 'status' }), ...PAGE[tab]().flat()); d.scrollTop = y; };
D.toggle = () => { const d = $('#dev'); d.hidden = !d.hidden; if (!d.hidden) { A.closeDetail(); D.draw(); } };
}
