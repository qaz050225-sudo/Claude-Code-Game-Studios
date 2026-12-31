// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-29
// 엔진 상태에서 화면에 적을 말을 뽑는다. 화면도 모르고 상태를 바꾸지도 않는다. 진행 단계, 할 수 없는 까닭, 능력치 변화, 결과 미리보기.
{
const S = globalThis.Status = {}, E = Engine;

/* ---------- 진행 단계 ---------- */
/** 라운드, 공격권, 행동권, 지금 단계. o는 화면만 아는 것: {busy, auto, both, asking, marks, plan, guards, next 상대 주문을 읽는 중, foe 상대가 한 일을 보여 주는 중, swapping 카드가 바뀌는 중, rest 차례가 막 돌아옴}
 *  step: next 상대 주문을 읽고 넘기기, swap 카드 교체, main 행동, response 대응, choice 강제 선택, ask 대상 고르기, foe 상대 행동, busy 처리 중, auto 자동 대전, over 끝 */
S.turn = (s, o = {}) => {
  const me = o.both ? s.turn : 0;
  const step = o.next ? 'next' /* 이 주문으로 대전이 끝나더라도 읽고 넘기는 것이 먼저다 */ : s.winner !== null ? 'over' : s.phase === 'mulligan' ? (o.marks ? 'swap' : 'busy') : o.asking ? 'ask' : o.auto ? 'auto' : s.turn !== me || (o.busy && o.foe) ? 'foe' : o.busy ? 'busy' : s.phase;
  return { round: Math.max(1, s.round), token: s.token < 0 ? null : s.token, used: s.attacked, fight: s.atk ? s.atk.p : null, actor: s.winner !== null || s.phase === 'mulligan' ? null : s.turn, step };
};
/** 라운드 이름과 공격권을 적는 말 */
S.roundText = t => `${t.round}라운드`;
S.tokenText = t => t.fight !== null ? `${t.fight === 0 ? '내' : '상대'} 공격 중` : t.token === null ? '' : `${t.token === 0 ? '내' : '상대'} 공격${t.used ? ' 끝' : '권'}`;
/** 큰 단추: 문구가 곧 누르면 일어나는 일이다. on이 false면 눌러도 되는 일이 없다 */
S.button = (s, t, o = {}) => {
  const plan = o.plan?.length || 0, guards = o.guards?.length || 0, on = !o.rest; /* 차례가 막 돌아왔을 때는 잠깐 눌리지 않는다. 다음을 누르던 손이 내 차례를 넘기지 않게 */
  switch (t.step) {
    case 'next': return { look: 'next', on: true, label: '다음', tab: '상대 주문', hint: '상대가 낸 주문을 읽었으면 누르세요. 누르면 주문이 일어납니다' };
    case 'swap': return o.swapping ? { look: 'busy', on: false, label: '교체 중', tab: '', hint: '고른 카드를 바꾸고 있습니다' } : { look: 'go', on: true, label: o.marks.size ? `${o.marks.size}장 교체` : '이대로 시작', tab: '', hint: '고른 카드를 바꾸고 대전을 시작합니다' };
    case 'ask': return o.asking.must ? { look: 'ask', on: false, label: '고르세요', tab: '', hint: '대상을 하나 골라야 합니다' } : { look: 'ask', on: true, label: '취소', tab: '', hint: '고르기를 그만두고 되돌아갑니다' };
    case 'main': return plan ? { look: 'strike', on, label: `공격 ${plan}`, tab: '공격 확정', hint: `고른 유닛 ${plan}명으로 공격합니다` } : s.passes ? { look: 'go', on, label: '라운드 끝', tab: '내 차례', hint: '둘 다 넘겨서 라운드를 끝냅니다' } : { look: 'go', on, label: '넘기기', tab: '내 차례', hint: '행동을 상대에게 넘깁니다' };
    case 'response': return { look: 'guard', on, label: guards ? `수비 ${guards}` : s.atk.guards.length ? '이대로 진행' : '넘기기', tab: guards ? '수비 확정' : E.guards(s, s.turn).length || E.heroMoves(s, s.turn).length ? '막을 차례' : '대응할 차례', hint: guards ? `고른 유닛 ${guards}명으로 막습니다` : '더 하지 않고 공격을 처리합니다' };
    case 'foe': return { look: 'wait', on: false, label: '상대 차례', tab: '', hint: '상대가 행동하고 있습니다' };
    case 'auto': return { look: 'busy', on: false, label: '자동 대전', tab: '', hint: '' };
    case 'over': return { look: 'busy', on: false, label: '끝', tab: '', hint: '' };
  }
  return { look: 'busy', on: false, label: '진행 중', tab: '', hint: '효과를 처리하고 있습니다' };
};

/* ---------- 할 수 없는 까닭 ---------- */
/** p의 유닛이나 영웅 e가 지금 싸움에 나설 수 없는 까닭. 나설 수 있으면 빈 글 */
S.whyAct = (s, p, e) => {
  if (s.winner !== null || s.phase === 'mulligan' || e.p !== p) return '';
  if (e.dead) return '쓰러진 영웅은 나설 수 없어요';
  if (s.turn !== p) return '상대가 행동할 차례예요';
  if (s.phase === 'response' && s.atk.p === p) return '공격은 이미 시작됐어요. 주문으로만 대응할 수 있어요';
  if (!E.isFront(e)) return '뒤에 있어요. 유닛 줄로 끌어내면 싸울 수 있어요';
  if (s.phase === 'response') return !e.kw['수비'] ? '수비가 있어야 먼저 막을 수 있어요. 맞은편 공격은 저절로 맞받아쳐요' : e.guarded === s.round ? '이번 라운드에 이미 막았어요' : e.atk <= 0 ? '공격력이 0이면 막을 수 없어요' : '';
  if (s.phase !== 'main') return '';
  if (e.acted === s.round) return '이번 라운드에 이미 공격했어요';
  if (s.token !== p) return '이번 라운드 공격권은 상대에게 있어요';
  if (s.attacked) return '이번 라운드 공격은 이미 했어요';
  if (e.kind === 'unit' && e.born === s.round && !e.kw['기습']) return '이번 라운드에 나왔어요. 다음 라운드부터 공격할 수 있어요';
  return e.atk <= 0 ? '공격력이 0이면 공격할 수 없어요' : '';
};
/** 영웅 e를 지금 옮길 수 없는 까닭. 옮길 수 있으면 빈 글 */
S.whyMove = (s, p, e) => {
  if (s.winner !== null || s.phase === 'mulligan' || e.p !== p) return '';
  if (e.dead) return '쓰러진 영웅은 나설 수 없어요';
  if (s.turn !== p) return '상대가 행동할 차례예요';
  if (E.heroMoves(s, p).some(m => m.uid === e.uid)) return '';
  if (s.phase === 'response') { if (s.atk.p === p) return '공격하는 동안에는 자리를 바꿀 수 없어요'; } else if (s.phase !== 'main') return '';
  const f = E.lead(s, p), P = s.P[p]; if (f && f !== e) return P.swapped === s.round ? '이번 라운드에 이미 교체했어요' : `교체에는 정신 ${tune.swap_cost}이 필요해요`;
  return P.moved === s.round ? '이번 라운드에 이미 자리를 옮겼어요' : '유닛 줄이 가득 찼어요';
};
/** 고른 이동이 무엇인지 한 줄 */
S.moveText = (s, m) => { const e = E.find(s, m.uid), was = E.isFront(e), name = m.swap ? `교체, 정신 ${m.cost}` : m.lane < 0 ? '뒤로 물러나기' : was ? '칸 옮기기' : '앞으로 나서기'; if (was === m.lane >= 0) return name; const on = (DEFS[e.id].side === 'back') === (m.lane < 0); return `${name}, ${e.ready && on && !e.evolved ? '진화해요' : `능력이 ${on ? '켜져요' : '꺼져요'}`}`; };
/** 패의 카드를 지금 낼 수 없는 까닭 */
S.whyCard = (s, p, c) => {
  if (s.winner !== null || s.phase === 'mulligan') return '';
  if (s.turn !== p) return '상대가 행동할 차례예요';
  if (s.phase === 'response' && DEFS[c.id].type !== 'spell') return '대응할 때는 주문만 쓸 수 있어요';
  const n = E.cost(s, p, c) - s.P[p].mind; if (n > 0) return `정신이 ${n} 모자라요`;
  return E.playable(s, p, c) ? '' : '고를 대상이 없어요';
};
/** 조건이 붙은 주문이 고를 수 있는 유닛 */
const WANT = w => [w.hp !== undefined && `체력이 ${w.hp} 이하인`, w.atk !== undefined && `공격력이 ${w.atk} 이상인`, w.hurt && '체력이 깎인'].filter(Boolean).join(', ');
/** 고를 수 없는 곳을 눌렀을 때의 까닭. t는 uid 또는 보석 번호, o: {p, how: attack|guard|card|replace|smite, want: 카드의 대상 종류, id: 그 카드} */
S.whyTarget = (s, t, o) => {
  if (t === null || t === undefined) return '';
  const gem = E.isGem(t), e = gem ? null : E.find(s, t), side = gem ? -1 - t : e?.p, ally = side === o.p; if (!gem && !e) return '';
  if (e?.dead) return '이미 쓰러진 영웅이에요';
  if (o.how === 'attack') return '맞은편만 칠 수 있어요. 맞은편이 비어 있으면 보석을 쳐요';
  if (o.how === 'guard') return '나를 공격하는 카드만 막을 수 있어요';
  if (o.how === 'replace') return '내 필드의 유닛을 골라 주세요';
  if (o.how === 'smite') return '상대 필드의 유닛을 골라 주세요';
  if (gem) return '보석은 고를 수 없어요';
  const w = o.want || ''; if (w.startsWith('ally') !== ally) return ally ? '적을 골라 주세요' : '내 편을 골라 주세요';
  if (w.endsWith('Unit') && e.kind === 'hero') return '영웅에게는 쓸 수 없어요. 유닛을 골라 주세요';
  const c = o.id && E.want(o.id); return c && !E.meets(e, c) ? `${WANT(c)} 유닛만 고를 수 있어요` : '';
};

/* ---------- 카드 상태 ---------- */
/** 판 위 카드의 상태. done: 이번 라운드에 할 일을 마침(지금 싸우는 중이면 아직 아니다), down: 쓰러진 영웅 */
S.mark = (s, e) => e.dead ? 'down' : s.atk && (s.atk.list.some(x => x.a === e.uid) || s.atk.guards.some(x => x.g === e.uid)) ? '' : s.round > 0 && (e.acted === s.round || e.guarded === s.round) ? 'done' : '';
/** 상세 화면에 적을 상태 문장. 키워드가 아니라 지금만 그런 것 */
S.notes = (s, e) => {
  const L = []; if (e.dead) L.push('쓰러졌어요. 다시 일어나지 않아요');
  if (e.kind === 'hero' && !e.dead) { const k = DEFS[e.id].side === 'back'; L.push(E.awake(e) ? `${k ? '뒤' : '앞'}에 있어서 능력이 켜졌어요` : k ? '앞에 나와서 능력이 꺼졌어요. 뒤로 물러나면 켜져요' : '뒤에 있어서 능력이 꺼졌어요. 앞으로 나서면 켜져요'); if (e.ready && !e.evolved) L.push(`진화 조건을 채웠어요. ${k ? '뒤로 물러나면' : '앞으로 나서면'} 진화해요`); }
  if (s.round > 0 && !e.dead) { if (e.kind === 'unit' && e.born === s.round && !e.kw['기습']) L.push('이번 라운드에 나와서 다음 라운드부터 공격해요'); if (e.acted === s.round) L.push('이번 라운드에 공격했어요'); if (e.guarded === s.round) L.push('이번 라운드에 막았어요'); }
  if (e.kw?.['무적'] && !e.dead) L.push('무적은 이번 라운드가 끝나면 사라져요');
  return L;
};
/** 영웅의 능력이 켜지는 자리. 영웅마다 앞이나 뒤 하나뿐이다 */
S.side = id => DEFS[id].type !== 'hero' ? null : DEFS[id].side === 'back' ? '뒤' : '앞';
/** 지금 이 카드에 실제로 이어지는 효과 글. 진화해도 처음 효과는 남으므로 둘을 잇고, 바뀌거나 한 번으로 끝나는 영웅만 데이터의 evo.now를 쓴다 */
S.text = (id, evolved) => { const d = DEFS[id]; return evolved && d.evo ? d.evo.now ?? [d.text, d.evo.text].filter(Boolean).join('. ') : d.text; };
/** 비용 한 줄. 카드에 적힌 지금 비용과 같은 값을 쓰고, 달라졌으면 처음 비용과 차이를 함께 적는다 */
S.costText = (id, cost) => { const b = DEFS[id].cost, n = cost ?? b; return `비용 ${n}` + (n < b ? ` (기본 ${b}, 할인 ${b - n})` : n > b ? ` (기본 ${b}, 추가 ${n - b})` : ''); };
/** 진화까지의 조건과 지금까지 온 만큼: [{t: 할 일, n, of}]. 이미 진화했거나 쓰러졌으면 빈 목록 */
S.growth = (s, e) => { const d = DEFS[e.id]; if (!d.evo || e.evolved || e.dead) return []; const of = tune[d.need], L = [{ t: d.cond.replace(/,? 또는 .*/, '').replace('{n}', of), n: Math.min(e.cnt, of), of }]; if (e.id === 'admiral') L.push({ t: `${tune.evo_admiral_round}라운드가 끝나기`, n: Math.min(s.round, tune.evo_admiral_round), of: tune.evo_admiral_round }); return L; };
/** 덱이 모자란 까닭을 하나씩. at: hero 영웅 칸에서, card 카드 칸에서 고친다. 판정은 Engine.checkDeck과 같다 */
S.deckIssues = d => {
  const L = [], n = Object.values(d.cards).reduce((a, b) => a + b, 0), h = new Set(d.heroes).size, th = DEFS[d.heroes[0]]?.theme, off = th ? Object.entries(d.cards).filter(([id]) => DEFS[id].theme !== th).reduce((a, [, k]) => a + k, 0) : 0, many = Object.entries(d.cards).find(([, k]) => k > tune.copies);
  if (h < 2) L.push({ at: 'hero', t: `영웅을 ${2 - h}명 더 골라 주세요` }); else if (new Set(d.heroes.map(x => DEFS[x].theme)).size > 1) L.push({ at: 'hero', t: '영웅 2명의 세력이 달라요' });
  if (off) L.push({ at: 'card', t: `세력이 다른 카드 ${off}장을 빼 주세요` }); if (many) L.push({ at: 'card', t: `${DEFS[many[0]].name}, ${tune.copies}장까지만 넣을 수 있어요` });
  if (n < tune.deck_size) L.push({ at: 'card', t: `카드를 ${tune.deck_size - n}장 더 넣어 주세요` }); else if (n > tune.deck_size) L.push({ at: 'card', t: `카드를 ${n - tune.deck_size}장 빼 주세요` }); return L;
};
/** 처음 값과 지금 값. 체력은 남은 양과 최대치를 따로 본다 */
S.stats = e => { const d = DEFS[e.id]; return { atk: { base: d.atk, now: e.atk, diff: e.atk - d.atk }, hp: { base: d.hp, now: Math.max(0, e.hp), max: e.max, diff: e.max - d.hp, hurt: Math.max(0, e.max - Math.max(0, e.hp)) } }; };

/* ---------- 상대 주문이 하는 일 ---------- */
/** 상대가 낸 주문 c가 판에 하는 일. evs는 엔진이 이미 남긴 뒤따르는 사건이라 화면에서 다시 셈하지 않는다. was는 주문을 내기 전 상태, target은 고른 대상
 *  luck: 대상이 무작위라 미리 적지 않는다. wait: 대응으로 쌓여 아직 풀리지 않았다. hits: [{t, hp, dead, gone, block, a, h, kw, ask}], why: 카드 글과 다른 까닭 한 줄. 뒤따르는 영웅 능력은 담지 않는다 */
S.spell = (c, evs, was, target) => {
  const ops = DEFS[c.id].ab.filter(a => a.on === 'cast').flatMap(a => a.do), luck = ops.some(o => /^rand/.test(o.to || '')), at = evs.findIndex(e => e.t === 'cast'), wait = at < 0 || evs[at].c.uid !== c.uid, H = new Map(), hit = t => { if (!H.has(t)) H.set(t, { t }); return H.get(t); };
  if (wait) { if (target) hit(target).ask = true; return { luck, wait, hits: [...H.values()], why: '대응이 끝나면 일어나요' }; }
  const cast = evs[at]; let own = true, first = null;
  for (const e of evs.slice(at + 1)) {
    if (['cast', 'play', 'round', 'clash', 'guardHit', 'declare', 'fizzle'].includes(e.t)) break; if (e.t === 'trigger' || e.t === 'evolve') own = false;
    if (e.t === 'dmg' && e.src === 'spell') { first ??= e.n; const x = hit(e.uid); x.hp = Math.max(0, e.e.hp); if (!x.hp) x.dead = true; continue; } if (!own) continue;
    if (e.t === 'die') hit(e.uid).dead = true; else if (e.t === 'recall') hit(e.uid).gone = true; else if (e.t === 'block') hit(e.uid).block = true; else if (e.t === 'gem') { const x = hit(E.gemOf(e.p)); x.hp = e.hp; if (!e.hp) x.dead = true; }
    else if (e.t === 'buff') { const x = hit(e.uid); x.a = (x.a || 0) + e.a; x.h = (x.h || 0) + e.h; x.hp = Math.max(0, e.e.hp); } else if (e.t === 'heal') hit(e.uid).hp = e.e.hp; else if (e.t === 'kw') hit(e.e.uid).kw = e.k;
  }
  const o = ops.find(o => o.op === 'dmg'), L = []; let why = ''; if (o && first !== null) {
    let rest = first - (o.n || 0); if (o.n) L.push(`카드 ${o.n}`); if (cast.know && o.kn && rest >= o.kn) { L.push(`지식 +${o.kn}`); rest -= o.kn; }
    const h = was?.P[cast.p].heroes.find(h => h.id === 'taoist' && E.awake(h)); if (rest > 0 && h && !was.P[cast.p].dosa) { L.push(`${DEFS.taoist.name} +1`); rest--; } if (rest > 0) L.push(`${o.per || (o.perHana ? '하나' : '그 밖')} +${rest}`);
    const n = (o.times || 1) + (cast.know && o.kt || 0); if (L.length > 1 || n > 1 || luck) why = `피해 ${first}${n > 1 ? `씩 ${n}번` : ''}${L.length > 1 ? ` (${L.join(', ')})` : ''}`;
  }
  if (luck) { why = ['무작위 대상', why].filter(Boolean).join(', '); for (const t of [...H.keys()]) if (t !== target) H.delete(t); }
  return { luck, wait, hits: [...H.values()], why };
};

/* ---------- 결과 미리보기 ---------- */
/** 상태를 베끼고, 아무도 볼 수 없는 것은 다른 씨앗으로 다시 섞는다. 진짜 난수와 숨은 카드가 새지 않는다 */
const guess = (s, p, k) => {
  const c = E.clone(s), Q = c.P[1 - p]; c.seed = Math.imul(k + 1, 0x5bd1e995) | 0; c.quiet = false; let r = c.seed >>> 0; const rnd = () => (r = Math.imul(r ^ r >>> 15, 0x2c1b3c6d) + 0x6D2B79F5 >>> 0) / 4294967296;
  const mixUp = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } }; mixUp(c.P[p].deck);
  const pool = [...Q.hand, ...Q.deck]; mixUp(pool); const n = Q.hand.length; Q.hand = pool.slice(0, n); Q.deck = pool.slice(n); return c;
};
/** 행동 a(또는 이어서 할 행동의 목록)를 했을 때 판이 어떻게 되는지. 상대가 막거나 대응하지 않는다고 본다.
 *  list: [{t, from, lo, hi, dead, gone, sure, early}] 체력이 달라지거나 사라지는 것만. early는 수비에게 먼저 맞아 쓰러져 공격을 못 하는 카드다. 난수를 한 번이라도 썼거나 숨은 카드에 따라 갈리면 sure가 false다. 할 수 없는 행동이면 null */
S.preview = (s, p, a, times = 6) => {
  const ids = [...s.P[0].heroes, ...s.P[1].heroes, ...s.P[0].field, ...s.P[1].field].filter(e => !e.dead).map(e => [e.uid, Math.max(0, e.hp)]), gems = [0, 1].map(q => [E.gemOf(q), Math.max(0, s.P[q].gem)]), runs = [], firsts = []; let luck = false;
  for (let k = 0; k < times; k++) {
    const c = guess(s, p, k), seed = c.seed; try { for (const x of [].concat(a)) E.act(c, p, x); for (let i = 0; i < 6 && c.phase === 'response' && c.winner === null; i++) E.act(c, c.turn, { type: 'respond' }); } catch { return null; }
    if (c.seed !== seed) luck = true;
    const f = new Set(); let on = null; for (const e of c.ev) { if (e.t === 'guardHit') on = e.a; else if (e.t === 'clashEnd') on = null; else if (e.t === 'die' && e.uid === on) f.add(e.uid); } firsts.push(f);
    const left = new Set(c.ev.filter(e => e.t === 'recall').map(e => e.uid));
    runs.push(new Map([...ids.map(([t]) => { const e = E.find(c, t); return [t, left.has(t) ? 'gone' : !e || e.dead ? 0 : e.hp]; }), ...gems.map(([t]) => [t, Math.max(0, c.P[-1 - t].gem)])]));
    if (k === 1 && !luck && !c.ev.some(e => e.t === 'hand')) break; /* 난수도 숨은 카드도 없었다. 더 해 봐야 같다 */
  }
  const list = []; for (const [t, from] of [...ids, ...gems]) {
    const R = runs.map(r => r.get(t)), n = R.filter(x => x !== 'gone'), one = R.every(x => x === R[0]); if (one && R[0] === from) continue;
    list.push({ t, from, lo: n.length ? Math.min(...n) : null, hi: n.length ? Math.max(...n) : null, gone: one && !n.length, dead: one && R[0] === 0, sure: one && !luck, early: firsts.every(f => f.has(t)) });
  }
  return { list, sure: !luck && list.every(x => x.sure) };
};
}
