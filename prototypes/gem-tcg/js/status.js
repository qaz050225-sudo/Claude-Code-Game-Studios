// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-29
// 엔진 상태에서 화면에 적을 말을 뽑는다. 화면도 모르고 상태를 바꾸지도 않는다. 진행 단계, 할 수 없는 까닭, 능력치 변화, 결과 미리보기.
{
const S = globalThis.Status = {}, E = Engine;

/* ---------- 진행 단계 ---------- */
/** 라운드, 공격권, 행동권, 지금 단계. o는 화면만 아는 것: {busy, auto, both, asking, marks, next 상대 주문을 읽는 중, foe 상대가 한 일을 보여 주는 중, swapping 카드가 바뀌는 중, rest 차례가 막 돌아옴}
 *  step: next 상대 주문을 읽고 넘기기, swap 카드 교체, main 행동, ask 대상 고르기, foe 상대 행동, busy 처리 중, auto 자동 대전, over 끝 */
S.turn = (s, o = {}) => {
  const me = o.both ? s.turn : 0;
  const step = o.next ? 'next' /* 이 주문으로 대전이 끝나더라도 읽고 넘기는 것이 먼저다 */ : s.winner !== null ? 'over' : s.phase === 'mulligan' ? (o.marks ? 'swap' : 'busy') : o.asking ? 'ask' : o.auto ? 'auto' : s.turn !== me || (o.busy && o.foe) ? 'foe' : o.busy ? 'busy' : s.phase;
  return { round: Math.max(1, s.round), right: s.P.map(P => P.right), actor: s.winner !== null || s.phase === 'mulligan' ? null : s.turn, step };
};
/** 라운드 이름과, 이번 라운드에 누가 공격할 수 있는지 */
S.roundText = t => `${t.round}라운드`;
S.rightText = t => t.right[0] && t.right[1] ? '서로 공격 라운드' : t.right[0] ? '내 공격 라운드' : t.right[1] ? '상대 공격 라운드' : '';
/** p의 줄에 남은 공격 횟수. 공격권이 없으면 0 */
S.left = (s, p) => s.phase === 'main' && s.P[p].right ? E.line(s, p).reduce((n, e) => n + E.swings(s, e), 0) : 0;
/** 큰 단추: 문구가 곧 누르면 일어나는 일이다. on이 false면 눌러도 되는 일이 없다 */
S.button = (s, t, o = {}) => {
  const on = !o.rest; /* 차례가 막 돌아왔을 때는 잠깐 눌리지 않는다. 다음을 누르던 손이 내 차례를 넘기지 않게 */
  switch (t.step) {
    case 'next': return { look: 'next', on: true, label: '다음', tab: '상대 주문', hint: '상대가 낸 주문을 읽었으면 누르세요. 누르면 주문이 일어납니다' };
    case 'swap': return o.swapping ? { look: 'busy', on: false, label: '교체 중', tab: '', hint: '고른 카드를 바꾸고 있습니다' } : { look: 'go', on: true, label: o.marks.size ? `${o.marks.size}장 교체` : '이대로 시작', tab: '', hint: '고른 카드를 바꾸고 대전을 시작합니다' };
    case 'ask': return { look: 'ask', on: true, label: '취소', tab: '', hint: '고르기를 그만두고 되돌아갑니다' };
    /* 때릴 카드가 남았으면 단추에 그 수를 적는다. 되묻는 창은 띄우지 않는다 */
    case 'main': { const n = S.left(s, s.turn); return { look: n ? 'strike' : 'go', on, label: s.passes ? '라운드 끝' : '넘기기', tab: n ? `공격 ${n} 남음` : '내 차례', hint: (s.passes ? '둘 다 넘겨서 라운드를 끝냅니다' : '차례를 상대에게 넘깁니다') + (n ? `. 아직 공격이 ${n}번 남았습니다` : '') }; }
    case 'foe': return { look: 'wait', on: false, label: '상대 차례', tab: '', hint: '상대가 행동하고 있습니다' };
    case 'auto': return { look: 'busy', on: false, label: '자동 대전', tab: '', hint: '' };
    case 'over': return { look: 'busy', on: false, label: '끝', tab: '', hint: '' };
  }
  return { look: 'busy', on: false, label: '진행 중', tab: '', hint: '효과를 처리하고 있습니다' };
};
/** 포인트 판 아래에 적는 공격권의 상태: {look, label, sub}. look: need 모자람, can 살 수 있음, next 다음 라운드에 공격, now 이번 라운드에 공격 */
S.right = (s, p) => {
  const P = s.P[p], need = tune.right_cost - P.point;
  if (P.next) return { look: 'next', label: '다음 라운드', sub: '공격해요' };
  if (need <= 0) return { look: 'can', label: '공격권 얻기', sub: `포인트 ${tune.right_cost} 쓰기` };
  if (S.left(s, p)) return { look: 'now', label: '이번 라운드', sub: '공격 가능' };
  return { look: 'need', label: `${need} 더 모으기`, sub: '공격권까지' };
};

/** 정신을 포인트로 바꾸는 단추: {label, sub, on}. 못 누를 때는 까닭을 적는다 */
S.trade = (s, p) => { const P = s.P[p], full = P.point >= tune.point_max, poor = P.mind < tune.trade_mind; return { label: '포인트 +1', sub: full ? '포인트가 가득해요' : poor ? '정신이 모자라요' : `정신 ${tune.trade_mind} 쓰기`, on: !full && !poor }; };

/* ---------- 할 수 없는 까닭 ---------- */
/** p의 유닛이나 영웅 e가 지금 공격할 수 없는 까닭. 할 수 있으면 빈 글 */
S.whyAct = (s, p, e) => {
  if (s.phase !== 'main' || s.winner !== null || e.p !== p) return '';
  if (e.dead) return '쓰러진 영웅은 나설 수 없어요';
  if (s.turn !== p) return '상대가 행동할 차례예요';
  if (!E.isFront(e)) return '뒤에 있어요. 앞으로 끌어내면 싸울 수 있어요';
  if (e.kind === 'unit' && e.born === s.round) return '이번 라운드에 나왔어요. 다음 라운드부터 공격해요';
  if (e.atk <= 0) return '공격력이 0이면 공격할 수 없어요';
  if (!s.P[p].right) return s.P[p].next ? '다음 라운드에 공격할 수 있어요' : `공격권이 없어요. 포인트 ${tune.right_cost}으로 얻을 수 있어요`;
  return E.swings(s, e) ? '' : '이번 라운드 공격을 마쳤어요';
};
/** 영웅 e를 지금 옮길 수 없는 까닭. 옮길 수 있으면 빈 글 */
S.whyMove = (s, p, e) => {
  if (s.phase !== 'main' || s.winner !== null || e.p !== p) return '';
  if (e.dead) return '쓰러진 영웅은 나설 수 없어요';
  if (s.turn !== p) return '상대가 행동할 차례예요';
  if (E.heroMoves(s, p).some(m => m.uid === e.uid)) return '';
  const f = E.lead(s, p), P = s.P[p]; if (f && f !== e) return P.swapped === s.round ? '이번 라운드에 이미 교체했어요' : `교체에는 정신 ${tune.swap_cost}이 필요해요`;
  return P.moved === s.round ? '이번 라운드에 이미 자리를 옮겼어요' : '유닛 줄이 가득 찼어요';
};
/** 고른 이동이 무엇인지 한 줄 */
S.moveText = (s, m) => `${m.swap ? `교체, 정신 ${m.cost}` : m.lane < 0 ? '뒤로 물러나기' : '앞으로 나서기'}, 능력이 ${(DEFS[E.find(s, m.uid).id].side === 'back') === (m.lane < 0) ? '켜져요' : '꺼져요'}`;
/** 패의 카드를 지금 낼 수 없는 까닭 */
S.whyCard = (s, p, c) => {
  if (s.phase !== 'main' || s.winner !== null) return '';
  if (s.turn !== p) return '상대가 행동할 차례예요';
  const n = E.cost(s, p, c) - s.P[p].mind; if (n > 0) return `정신이 ${n} 모자라요`;
  return E.playable(s, p, c) ? '' : '고를 대상이 없어요';
};
/** 조건이 붙은 주문이 고를 수 있는 유닛 */
const WANT = w => [w.hp !== undefined && `체력이 ${w.hp} 이하인`, w.atk !== undefined && `공격력이 ${w.atk} 이상인`, w.hurt && '체력이 깎인'].filter(Boolean).join(', ');
/** 고를 수 없는 곳을 눌렀을 때의 까닭. t는 uid, o: {p, how: attack|card|replace, want: 카드의 대상 종류, id: 그 카드} */
S.whyTarget = (s, t, o) => {
  const e = t && E.find(s, t); if (!e) return ''; const ally = e.p === o.p;
  if (e.dead) return '이미 쓰러진 영웅이에요';
  if (o.how === 'attack') return ally ? '상대 카드를 골라 주세요' : E.prey(s, o.p).includes(e) ? '' : '앞의 영웅이 지키고 있어요. 앞의 영웅이 없어야 때릴 수 있어요';
  if (o.how === 'replace') return '내 유닛을 골라 주세요';
  const w = o.want || ''; if (w.startsWith('ally') !== ally) return ally ? '적을 골라 주세요' : '내 편을 골라 주세요';
  if (w.endsWith('Unit') && e.kind === 'hero') return '영웅에게는 쓸 수 없어요. 유닛을 골라 주세요';
  const c = o.id && E.want(o.id); return c && !E.meets(e, c) ? `${WANT(c)} 유닛만 고를 수 있어요` : '';
};

/* ---------- 카드 상태 ---------- */
/** 판 위 카드의 상태. down: 쓰러진 영웅. 공격권이 있는 라운드에는 남은 공격 횟수(go1, go2)와, 다 때렸으면 done */
S.mark = (s, e) => { if (e.dead) return 'down'; if (s.phase !== 'main' || !s.P[e.p].right) return ''; const n = E.swings(s, e); return n ? 'go' + n : e.hits ? 'done' : ''; };
/** 상세 화면에 적을 상태 문장. 키워드가 아니라 지금만 그런 것 */
S.notes = (s, e) => {
  if (e.dead) return ['쓰러졌어요. 다시 일어나지 않아요']; const L = [];
  if (e.kind === 'hero') { const k = DEFS[e.id].side === 'back'; if (e.met && !e.evolved) L.push(`조건을 다 채웠어요. ${k ? '뒤로 물러나면' : '앞으로 나서면'} 진화해요`);
    if (!e.evolved && !e.met) { const k = DEFS[e.id].cond.k; if (k === 'hit') L.push('공격과 반격을 모두 세요'); if (k === 'shipkill') L.push('공격, 반격, 효과로 처치한 적을 모두 세요'); }
    if (E.locked(e) && E.awake(e)) { const t = E.weakest(s, e.p); if (t) L.push(`일몰에 ${DEFS[t.id].name}에게 피해 ${e.atk}`); } if (!E.isFront(e) && E.lead(s, e.p)) L.push('앞의 영웅이 지켜 주어 공격받지 않아요'); }
  if (s.round > 0 && e.kind === 'unit' && e.born === s.round) L.push('이번 라운드에 나와서 다음 라운드부터 공격해요');
  if (s.phase === 'main' && s.P[e.p].right && e.hits) L.push(E.swings(s, e) ? `공격이 ${E.swings(s, e)}번 남았어요` : '이번 라운드 공격을 마쳤어요');
  return L;
};
/** 영웅의 능력이 켜지는 자리. 영웅마다 앞이나 뒤 하나뿐이다 */
S.side = id => DEFS[id].type !== 'hero' ? null : DEFS[id].side === 'back' ? '뒤' : '앞';
/** 진화하면 새로 생기는 것만. 처음부터 지닌 키워드는 그대로 남으므로 다시 적지 않는다 */
S.fresh = id => { const d = DEFS[id], held = d.kw, t = S.text(id, true), kw = [...new Set([...d.kw, ...d.evo.kw])]; return [kw.filter(k => !held.includes(k)).join(', '), t.replace(/^(?:(?:치명|저항|무자비|회피)(?:, |\. |$))+/, '')].filter(Boolean).join('. '); };
/** 지금 이 카드에 실제로 이어지는 효과 글. 진화한 영웅은 처음 능력 대신 진화한 능력을 쓰고, 처음부터 지닌 키워드는 남는다 */
S.text = (id, evolved) => { const d = DEFS[id]; return evolved && d.evo ? [[...new Set([...d.kw, ...d.evo.kw])].join(', '), d.evo.text.replace(/^(?:(?:치명|저항|무자비|회피)(?:, |\. |$))+/, '')].filter(Boolean).join('. ') : d.text; };
/** 비용 한 줄. 카드에 적힌 지금 비용과 같은 값을 쓰고, 달라졌으면 처음 비용과 차이를 함께 적는다 */
S.costText = (id, cost) => { const b = DEFS[id].cost, n = cost ?? b; return `비용 ${n}` + (n < b ? ` (기본 ${b}, 할인 ${b - n})` : n > b ? ` (기본 ${b}, 추가 ${n - b})` : ''); };
/** 진화까지 온 만큼: [{t: 할 일, n, of}]. 이미 진화했거나 쓰러졌으면 빈 목록 */
S.growth = (s, e) => { const d = DEFS[e.id]; if (!d.evo || e.evolved || e.dead) return []; return [{ t: condText(d), ...E.prog(s, e) }]; };
/** 판 위 영웅의 앞/뒤 표찰에 덧붙이는 말. 진화 전에는 온 만큼, 진화한 뒤에는 진화 */
S.badge = (s, e) => { if (e.kind !== 'hero' || e.dead) return ''; if (e.evolved) return '진화'; const g = E.prog(s, e); return `${g.n}/${g.of}`; };
/** 덱이 모자란 까닭을 하나씩. at: hero 영웅 칸에서, card 카드 칸에서 고친다. 판정은 Engine.checkDeck과 같다 */
S.deckIssues = d => {
  const L = [], n = Object.values(d.cards).reduce((a, b) => a + b, 0), h = new Set(d.heroes).size, th = DEFS[d.heroes[0]]?.theme, off = th ? Object.entries(d.cards).filter(([id]) => DEFS[id].theme !== th).reduce((a, [, k]) => a + k, 0) : 0, many = Object.entries(d.cards).find(([, k]) => k > tune.copies);
  if (h < 2) L.push({ at: 'hero', t: `영웅을 ${2 - h}명 더 골라 주세요` }); else if (new Set(d.heroes.map(x => DEFS[x].theme)).size > 1) L.push({ at: 'hero', t: '영웅 2명의 세력이 달라요' });
  if (off) L.push({ at: 'card', t: `세력이 다른 카드 ${off}장을 빼 주세요` }); if (many) L.push({ at: 'card', t: `${DEFS[many[0]].name}, ${tune.copies}장까지만 넣을 수 있어요` });
  if (n < tune.deck_size) L.push({ at: 'card', t: `카드를 ${tune.deck_size - n}장 더 넣어 주세요` }); else if (n > tune.deck_size) L.push({ at: 'card', t: `카드를 ${n - tune.deck_size}장 빼 주세요` }); return L;
};
/** 덱을 쓸 수는 있지만 알아 두면 좋은 것 한 줄 */
S.deckHint = d => d.heroes.length === 2 && d.heroes.every(h => DEFS[h]?.side === 'front') ? '앞 영웅만 둘이라 한 명의 능력은 늘 꺼져 있어요' : '';
/** 처음 값과 지금 값. 체력은 남은 양과 최대치를 따로 본다 */
S.stats = e => { const d = DEFS[e.id]; return { atk: { base: d.atk, now: e.atk, diff: e.atk - d.atk }, hp: { base: d.hp, now: Math.max(0, e.hp), max: e.max, diff: e.max - d.hp, hurt: Math.max(0, e.max - Math.max(0, e.hp)) } }; };

/* ---------- 상대 주문이 하는 일 ---------- */
/** 상대가 낸 주문 c가 판에 하는 일. evs는 엔진이 이미 남긴 뒤따르는 사건이라 화면에서 다시 셈하지 않는다. target은 고른 대상
 *  luck: 대상이 무작위라 미리 적지 않는다. hits: [{t, hp, dead, gone, block, a, h, kw}], why: 카드 글과 다른 까닭 한 줄. 뒤따르는 유닛과 영웅의 능력은 담지 않는다 */
S.spell = (c, evs, target) => {
  const ops = DEFS[c.id].ab.flatMap(a => a.do), at = evs.findIndex(e => e.t === 'cast'), H = new Map(), hit = t => { if (!H.has(t)) H.set(t, { t }); return H.get(t); }, know = !!evs[at]?.know, luck = ops.some(o => /^rand/.test(o.to || '') && (!o.know || know));
  let own = true; for (const e of evs.slice(at + 1)) {
    if (['play', 'round', 'clash', 'sunset'].includes(e.t)) break; if (e.t === 'trigger' || e.t === 'evolve') own = false;
    if (e.t === 'dmg' && e.src === 'spell') { const x = hit(e.uid); x.hp = Math.max(0, e.e.hp); if (!x.hp) x.dead = true; continue; } if (!own) continue;
    if (e.t === 'die') hit(e.uid).dead = true; else if (e.t === 'recall') hit(e.uid).gone = true; else if (e.t === 'block') hit(e.uid).block = true;
    else if (e.t === 'buff') { const x = hit(e.uid); x.a = (x.a || 0) + e.a; x.h = (x.h || 0) + e.h; x.hp = Math.max(0, e.e.hp); } else if (e.t === 'heal') hit(e.uid).hp = e.e.hp; else if (e.t === 'kw') hit(e.e.uid).kw = e.k;
  }
  if (luck) for (const t of [...H.keys()]) if (t !== target) H.delete(t);
  return { luck, hits: [...H.values()], why: [know && '지식 효과까지 발동', luck && '무작위 대상'].filter(Boolean).join(', ') };
};

/* ---------- 결과 미리보기 ---------- */
/** 상태를 베끼고, 아무도 볼 수 없는 것은 다른 씨앗으로 다시 섞는다. 진짜 난수와 숨은 카드가 새지 않는다 */
const guess = (s, p, k) => {
  const c = E.clone(s), Q = c.P[1 - p]; c.seed = Math.imul(k + 1, 0x5bd1e995) | 0; c.quiet = false; let r = c.seed >>> 0; const rnd = () => (r = Math.imul(r ^ r >>> 15, 0x2c1b3c6d) + 0x6D2B79F5 >>> 0) / 4294967296;
  const mixUp = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } }; mixUp(c.P[p].deck);
  const pool = [...Q.hand, ...Q.deck]; mixUp(pool); const n = Q.hand.length; Q.hand = pool.slice(0, n); Q.deck = pool.slice(n); return c;
};
/** 행동 a를 했을 때 판이 어떻게 되는지.
 *  list: [{t, from, lo, hi, dead, gone, sure, block}] 체력이 달라지거나, 사라지거나, 피해를 막아 낸 것만. 난수를 한 번이라도 썼거나 숨은 카드에 따라 갈리면 sure가 false다. 할 수 없는 행동이면 null */
S.preview = (s, p, a, times = 6) => {
  const ids = [0, 1].flatMap(q => E.ents(s, q)).map(e => [e.uid, e.hp]), runs = [], blocks = []; let luck = false;
  for (let k = 0; k < times; k++) {
    const c = guess(s, p, k), seed = c.seed; try { E.act(c, p, a); } catch { return null; }
    if (c.seed !== seed) luck = true; const of = t => new Set(c.ev.filter(e => e.t === t).map(e => e.uid)), left = of('recall'); blocks.push(of('block'));
    runs.push(new Map(ids.map(([t]) => { const e = E.find(c, t); return [t, left.has(t) ? 'gone' : !e || e.dead ? 0 : e.hp]; })));
    if (k === 1 && !luck && !c.ev.some(e => e.t === 'hand')) break; /* 난수도 숨은 카드도 없었다. 더 해 봐야 같다 */
  }
  const list = []; for (const [t, from] of ids) {
    const R = runs.map(r => r.get(t)), n = R.filter(x => x !== 'gone'), one = R.every(x => x === R[0]), block = blocks.every(b => b.has(t)); if (one && R[0] === from && !block) continue;
    list.push({ t, from, lo: n.length ? Math.min(...n) : null, hi: n.length ? Math.max(...n) : null, gone: one && !n.length, dead: one && R[0] === 0, sure: one && !luck, block: block && one && R[0] === from });
  }
  return { list, sure: !luck && list.every(x => x.sure) };
};
}
