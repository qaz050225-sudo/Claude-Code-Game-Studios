// Dedicated deck cards for 바스 (design/gdd/duel-deck-bas.md): per combo 6 allies + 3 scrolls, and
// the combo overrides that drive each deck's mechanic.
//   α 기록   — scrolls (mine and the enemy's) build 기록; 4 gained = a card, 6+ = scrolls cost -1; cards spend it.
//   β 인장   — every removed ally stamps 인장 (mine twice); 5 인장 turn into a 0-cost 지팡이 총.
//   γ 승급   — 꼼꼼함 allies grow; at attack 6 they rank up (도전, +0/+2) and the deck pays off ranked allies.
//   일반 인수인계 — a fallen 꼼꼼함 ally hands the attack it grew to another 꼼꼼함 ally.
// Counters live on the side object (s.bsRec, s.bsSeal); the cards add and spend them in any deck,
// only the combo passive turns them into draws, guns and cheaper scrolls (P.onRec / P.onSeal).
import { E, DEFS, ally, scroll } from '../cards.js';

const gold = '#e3c26b', ink = '#b49ad8';
const isAlly = (d) => d.kind === 'ally';
const mine = (s, f = () => true) => E.allies(s).filter(f);
const careful = (o) => o.per === '꼼꼼함';
const hasPer = (o, p) => o.per === p || (o.pers || []).includes(p) || (o.tpers || []).includes(p);
const kill = (t) => { if (!t) return; t.hp = 0; E.float(t, '처치', '#d66'); };
const V = (k, x = {}) => ({ set: 'v2', cls: '사제', deck: `bas.${k}`, ...x });
const byAtk = (arr) => arr.slice().sort((p, q) => E.atkOf(q) - E.atkOf(p));

/** Tuning (design/gdd/duel-deck-bas.md 공식·튜닝값). */
export const BAS_TUNE = {
  recMax: 10, recDraw: 4, recCheap: 6, // α
  sealMax: 9, sealGun: 5,              // β
  rankAtk: 6, rankHp: 0,               // γ
  onceAtk: 4,                          // 일반
};
const T = BAS_TUNE;

// ---- counters ------------------------------------------------------------------------------
/** α 기록: adds n (capped), then lets the combo passive react to what was gained. */
export function addRec(s, n) {
  const before = s.bsRec || 0; s.bsRec = Math.min(T.recMax, before + n);
  const got = s.bsRec - before; if (got <= 0) return;
  E.float(s.champ, `기록 ${s.bsRec}`, ink);
  if (s.P && s.P.onRec) s.P.onRec(s, got);
}
/** Spends n of a counter if there is that much; true when spent. */
function spend(s, key, n) { if ((s[key] || 0) < n) return false; s[key] -= n; E.float(s.champ, `${key === 'bsRec' ? '기록' : '인장'} -${n}`, ink); return true; }
/** Spends all of a counter; returns how much. */
function spendAll(s, key) { const n = s[key] || 0; s[key] = 0; if (n) E.float(s.champ, `${key === 'bsRec' ? '기록' : '인장'} -${n}`, ink); return n; }
/** β 인장: adds n (capped), then the combo passive may turn it into guns. */
export function addSeal(s, n) {
  s.bsSeal = Math.min(T.sealMax, (s.bsSeal || 0) + n);
  E.float(s.champ, `인장 ${s.bsSeal}`, ink);
  if (s.P && s.P.onSeal) s.P.onSeal(s);
}

// =============================================================================================
// α 감찰관 정장 — 기록 덱 (스크롤 통제)
// =============================================================================================
ally('dba_a_clerk', '서기 수습생', '사제', 1, 1, 2, '꼼꼼함', '등장: 기록 +1', V('a', { onSummon: (a, s) => addRec(s, 1) }));
ally('dba_a_archivist', '문서 보관인', '사제', 2, 2, 2, '평범함', '내가 스크롤을 쓸 때마다 +1/+0', V('a', { onScroll: (a) => E.buff(a, 1, 0) }));
ally('dba_a_aide', '감찰 보좌관', '사제', 3, 2, 3, '차분함', '등장: 기록 2를 써서 적 동료 하나 3 피해', V('a', { tgt: 'enemyAlly', dmg: 3,
  onSummon: (a, s, t) => { if (t && t.hp > 0 && spend(s, 'bsRec', 2)) E.hitAlly(t, 3); } }));
ally('dba_a_rejecter', '반려 담당관', '사제', 4, 3, 4, '꼼꼼함', '등장: 기록 3을 써서 적의 다음 스크롤을 무효로. 기록이 모자라면 기록 +2', V('a', {
  onSummon: (a, s) => { if (spend(s, 'bsRec', 3)) { s.other.nullNext = true; E.float(a, '반려', gold); } else addRec(s, 2); } }));
ally('dba_a_recorder', '기록관', '사제', 5, 3, 6, '평범함', '공격력 +기록의 절반 (내림)', V('a', { bonusAtk: (a, s) => Math.floor((s.bsRec || 0) / 2) }));
ally('dba_a_inquisitor', '대감찰관', '사제', 7, 5, 6, '꼼꼼함', '등장: 기록을 모두 써서 그만큼 1 피해를 적 동료·적 챔피언에게 무작위로', V('a', {
  onSummon: (a, s) => {
    const n = spendAll(s, 'bsRec');
    for (let i = 0; i < n; i++) { const pool = [...E.foeAllies(s).filter((o) => o.hp > 0), s.other.champ]; E.hit(pool[Math.floor(E.rng() * pool.length)], 1); }
  } }));

scroll('dba_a_copy', '사본 작성', 1, '카드 1장, 기록 +1', null, (c) => { E.draw(c.s, 1); addRec(c.s, 1); }, V('a', {
  ai: (s) => s.hand.length < E.tune('hand_limit') - 1 }));
scroll('dba_a_summons', '소환장', 2, '기록이 4 이상이면 기록 4를 써서 적 동료 하나를 적 손패로, 아니면 다음 적 턴 공격 불가', 'enemyAlly', (c) => {
  if (spend(c.s, 'bsRec', 4)) E.bounce(c.t); else { c.t.frozen = true; E.float(c.t, '소환', '#9cf'); } }, V('a', {
  ai: (s) => s.other.field.some((o) => E.atkOf(o) >= 3), aiPick: (s, st, pool) => byAtk(pool)[0] }));
/** 최종 판결문: all 기록 as damage to one target; what the ally does not need goes on to the enemy champion. */
const verdictDoc = (c) => {
  const n = spendAll(c.s, 'bsRec'); if (!n) return;
  if (c.t.champ) { E.hitChamp(c.s.other, n); return; }
  const over = Math.max(0, n - c.t.hp); E.hitAlly(c.t, n); if (over) E.hitChamp(c.s.other, over);
};
scroll('dba_a_verdict', '최종 판결문', 4, '기록을 모두 써서 그만큼 피해. 적 동료가 받고 남은 피해는 적 챔피언에게', 'enemyAny', verdictDoc, V('a', {
  ai: (s) => (s.bsRec || 0) >= 4,
  aiPick: (s, st, pool) => byAtk(pool.filter((o) => !o.champ && o.hp <= (s.bsRec || 0) && E.atkOf(o) >= 3))[0] || pool.find((o) => o.champ) }));

const A_DRAW = (s, got) => { const before = s.bsRecGot || 0; s.bsRecGot = before + got;
  const n = Math.floor(s.bsRecGot / T.recDraw) - Math.floor(before / T.recDraw); if (n > 0) E.draw(s, n); };

// =============================================================================================
// β 인장 반지 — 인장 덱 (악당)
// =============================================================================================
const villainBuff = (at, hp) => (a) => E.buff(a, at, hp);
ally('dba_b_forger', '서명 위조범', '사제', 1, 1, 1, '급함', '쓰러지면 인장 +1 · 악당 4장: +1/+1', V('b', { kws: ['악당'],
  onDeath: (a, s) => addSeal(s, 1), villain: [[4, villainBuff(1, 1)]] }));
ally('dba_b_snitch', '밀고자', '사제', 2, 2, 2, '평범함', '등장: 공격력 2 이하인 내 다른 동료 하나를 처치하고 +2/+1 · 악당 6장: +1/+1', V('b', { kws: ['악당'],
  tgt: 'myAlly', pick: (o) => E.atkOf(o) <= 2, aiPick: (s, st, pool) => pool.slice().sort((p, q) => E.atkOf(p) + p.hp - E.atkOf(q) - q.hp)[0],
  onSummon: (a, s, t) => { if (t && t !== a && t.hp > 0) { kill(t); E.buff(a, 2, 1); } }, villain: [[6, villainBuff(1, 1)]] }));
const gunsUsed = (s) => (s.skillsUsed || []).filter((id) => id === 'b_gun' || id === 'b_gun0').length;
ally('dba_b_bookkeeper', '장부 관리인', '사제', 3, 2, 4, '꼼꼼함', '내가 지팡이 총을 쓸 때마다 카드 1장 · 악당 5장: +0/+2', V('b', { kws: ['악당'],
  onSummon: (a, s) => { a.bsGuns = gunsUsed(s); },
  check: (a, s) => { const n = gunsUsed(s) - (a.bsGuns ?? gunsUsed(s)); a.bsGuns = gunsUsed(s); if (n > 0) E.draw(s, n); },
  villain: [[5, villainBuff(0, 2)]] }));
ally('dba_b_executioner', '처형 집행인', '사제', 4, 4, 3, '급함', '악당 6장: 적 동료 하나 2 피해', V('b', { kws: ['악당'],
  villain: [[6, (a, s) => { const t = E.killableFoe(s, 2) || E.bestFoeAlly(s); if (t) E.hitAlly(t, 2); }]] }));
ally('dba_b_collector', '인장 수집가', '사제', 5, 3, 5, '평범함', '쓰러지면 인장 +2 · 악당 5장: +2/+2 · 9장: 적 챔피언 3 피해', V('b', { kws: ['악당'],
  onDeath: (a, s) => addSeal(s, 2), villain: [[5, villainBuff(2, 2)], [9, (a, s) => E.hitChamp(s.other, 3)]] }));
ally('dba_b_judge', '봉인 판사', '사제', 7, 5, 6, '꼼꼼함', '등장: 인장을 모두 써서 하나당 적 동료 전체 1 피해 · 악당 8장: +2/+0', V('b', { kws: ['악당'],
  onSummon: (a, s) => { const n = spendAll(s, 'bsSeal'); for (const t of E.foeAllies(s).slice()) E.hitAlly(t, n); }, villain: [[8, villainBuff(2, 0)]] }));

const fodder = (o) => DEFS[o.id].token || o.id === 'dba_b_forger' || o.id === 'dba_b_collector' || E.atkOf(o) + o.hp <= 3;
scroll('dba_b_stamp', '날인', 1, '내 동료 하나를 처치하고 인장 +1, 카드 1장', 'myAlly', (c) => { kill(c.t); addSeal(c.s, 1); E.draw(c.s, 1); }, V('b', {
  ai: (s) => s.field.some(fodder) && s.hand.length <= 5, aiPick: (s, st, pool) => pool.filter(fodder).sort((p, q) => E.atkOf(p) + p.hp - E.atkOf(q) - q.hp)[0] || null }));
scroll('dba_b_ledger', '봉인 장부', 2, '인장을 모두 써서 하나당 카드 1장 (최대 3장)', null, (c) => { const n = spendAll(c.s, 'bsSeal'); E.draw(c.s, Math.min(3, n)); }, V('b', {
  ai: (s) => (s.bsSeal || 0) >= 2 && s.hand.length <= 4 }));
scroll('dba_b_purge', '숙청 명단', 4, '적 동료 하나 3 피해. 쓰러지면 인장 +2', 'enemyAlly', (c) => { E.hit(c.t, 3); if (c.t.hp <= 0) addSeal(c.s, 2); }, V('b', { dmg: 3 }));

// =============================================================================================
// γ 탑 문장 — 승급 덱 (꼼꼼함 성장)
// =============================================================================================
/** 승급 / self rank-up: 도전 on top of the personality it has (a 꼼꼼함 ally keeps growing). */
const giveChallenge = (a) => { if (!hasPer(a, '도전')) E.addPer(a, '도전'); };
const growOnce = (a, s) => { a.atk += 1; E.float(a, '+1공', gold); if (s.P && s.P.careful) s.P.careful(a, s); };
const nearestRank = (s, not) => mine(s, (o) => o !== not && careful(o) && !o.bsRank).sort((p, q) => q.atk - p.atk)[0] || null;
ally('dba_g_novice', '탑 견습생', '사제', 1, 1, 2, '꼼꼼함', '등장: 내 다른 꼼꼼함 동료 중 공격력이 가장 높은 하나 +1/+0', V('g', {
  onSummon: (a, s) => { const t = mine(s, (o) => o !== a && careful(o)).sort((p, q) => q.atk - p.atk)[0]; if (t) E.buff(t, 1, 0); } }));
ally('dba_g_scribe', '탑 필경사', '사제', 2, 1, 2, '꼼꼼함', '내 턴 끝: 승급하지 않은 다른 꼼꼼함 동료 중 공격력이 가장 높은 하나 +1/+0', V('g', {
  endTurn: (a, s) => { const t = nearestRank(s, a); if (t) E.buff(t, 1, 0); } }));
ally('dba_g_mentor', '교관 수사', '사제', 3, 2, 3, '꼼꼼함', '내 다른 도전 동료 공격력 +1', V('g', { aura: (a, o) => (o !== a && hasPer(o, '도전') ? 1 : 0) }));
ally('dba_g_warden', '탑 수문장', '사제', 4, 1, 5, '낯가림', '내 다른 동료가 받는 피해 -1', V('g', { guard: 1 }));
ally('dba_g_adept', '수석 감찰관', '사제', 5, 3, 5, '꼼꼼함', '공격력 6에 닿으면 도전을 얻고 적 동료 전체 1 피해 (한 번)', V('g', {
  check: (a, s) => { if (a.bsAdept || a.atk < T.rankAtk) return; a.bsAdept = true; giveChallenge(a); for (const t of E.foeAllies(s).slice()) E.hitAlly(t, 1); } }));
ally('dba_g_archon', '탑의 대주교', '사제', 8, 5, 7, '꼼꼼함', '등장: 내 다른 꼼꼼함 동료 전체 +2/+0', V('g', {
  onSummon: (a, s) => mine(s, (o) => o !== a && careful(o)).forEach((o) => E.buff(o, 2, 0)) }));

scroll('dba_g_drill', '반복 훈련', 3, '내 꼼꼼함 동료 전체가 턴 끝 성장을 한 번 더 한다 (공격력 +1, 조합 효과 포함)', null, (c) => mine(c.s, careful).forEach((o) => growOnce(o, c.s)), V('g', {
  ai: (s) => mine(s, careful).length >= 2 }));
scroll('dba_g_promote', '특별 승급', 4, '내 꼼꼼함 동료 하나 공격력을 6으로. 이미 6 이상이면 +1/+1', 'myAlly', (c) => {
  if (c.t.atk < T.rankAtk) E.buff(c.t, T.rankAtk - c.t.atk, 0); else E.buff(c.t, 1, 1); }, V('g', {
  pick: careful, ai: (s) => mine(s, careful).some((o) => o.atk <= 4),
  aiPick: (s, st, pool) => pool.slice().sort((p, q) => (T.rankAtk - q.atk) * 2 + q.hp - ((T.rankAtk - p.atk) * 2 + p.hp))[0] }));
scroll('dba_g_vow', '탑의 서약', 1, '내 동료 하나 꼼꼼함이 된다. 이미 꼼꼼함이면 +0/+2', 'myAlly', (c) => {
  if (careful(c.t)) E.buff(c.t, 0, 2); else { c.t.per = '꼼꼼함'; E.float(c.t, '꼼꼼함', gold); } }, V('g', {
  ai: (s) => s.field.length > 0, aiPick: (s, st, pool) => byAtk(pool.filter((o) => !careful(o) && o.per !== '낯가림'))[0] || pool.slice().sort((p, q) => p.hp - q.hp)[0] }));

/** γ: rank every 꼼꼼함 ally whose attack reached the threshold (once each). */
const rankUp = (s) => mine(s, (o) => careful(o) && !o.bsRank && o.atk >= T.rankAtk).forEach((o) => {
  o.bsRank = true; giveChallenge(o); E.buff(o, 0, T.rankHp); E.float(o, '승급', gold); });

// =============================================================================================
// 일반 조합 — 인수인계 덱 (꼼꼼함 입문)
// =============================================================================================
const graveCareful = (s) => s.grave.filter((id) => isAlly(DEFS[id]) && !DEFS[id].token && DEFS[id].per === '꼼꼼함');
ally('dba_n_trainee', '수습 감찰관', '사제', 1, 1, 2, '꼼꼼함', '쓰러지면 내 꼼꼼함 동료 중 공격력이 가장 높은 하나 +1/+0', V('n', {
  onDeath: (a, s) => { const t = mine(s, (o) => o !== a && o.hp > 0 && careful(o)).sort((p, q) => q.atk - p.atk)[0]; if (t) E.buff(t, 1, 0); } }));
ally('dba_n_heir', '후임자', '사제', 2, 1, 3, '꼼꼼함', '등장: 이번 판 쓰러진 내 꼼꼼함 동료 하나당 +1/+1 (최대 +3/+3)', V('n', {
  onSummon: (a, s) => { const n = Math.min(3, graveCareful(s).length); if (n) E.buff(a, n, n); } }));
ally('dba_n_escort', '인계 호위', '사제', 3, 2, 3, '꼼꼼함', '수호', V('n', { kws: ['수호'] }));
ally('dba_n_diligent', '근속 감찰관', '사제', 4, 3, 4, '꼼꼼함', '공격력 5 이상이면 한 턴에 2번 공격', V('n', { attacks: (a) => (a.atk >= 5 ? 2 : 1) }));
ally('dba_n_foreman', '교대 반장', '사제', 5, 3, 5, '평범함', '등장: 꼼꼼함이 아닌 내 다른 동료 중 공격력이 높은 둘이 꼼꼼함이 된다', V('n', {
  onSummon: (a, s) => byAtk(mine(s, (o) => o !== a && !careful(o) && o.per !== '낯가림')).slice(0, 2).forEach((o) => { o.per = '꼼꼼함'; E.float(o, '꼼꼼함', gold); }) }));
ally('dba_n_elder', '원로 감찰관', '사제', 7, 5, 6, '꼼꼼함', '내 턴 끝: 내 다른 꼼꼼함 동료 전체 +1/+0', V('n', {
  endTurn: (a, s) => mine(s, (o) => o !== a && careful(o)).forEach((o) => E.buff(o, 1, 0)) }));

scroll('dba_n_handover', '인수인계서', 2, '내 꼼꼼함 동료 하나를 처치하고 카드 2장', 'myAlly', (c) => { kill(c.t); E.draw(c.s, 2); }, V('n', {
  pick: careful,
  ai: (s) => s.hand.length <= 4 && mine(s, careful).length >= 2 && mine(s, careful).some((o) => o.hp <= 2 || o.used >= 1),
  aiPick: (s, st, pool) => pool.slice().sort((p, q) => (p.hp - q.hp) || (q.used - p.used))[0] }));
scroll('dba_n_check', '근무 점검', 1, '내 꼼꼼함 동료 전체 +0/+1. 셋 이상이면 카드 1장', null, (c) => {
  const list = mine(c.s, careful); list.forEach((o) => E.buff(o, 0, 1)); if (list.length >= 3) E.draw(c.s, 1); }, V('n', {
  ai: (s) => mine(s, careful).length >= 2 }));
scroll('dba_n_memorial', '추모', 4, '이번 판 쓰러진 내 꼼꼼함 동료 중 비용이 가장 높은 하나를 되살림', null, (c) => {
  const id = graveCareful(c.s).sort((p, q) => DEFS[q].cost - DEFS[p].cost)[0];
  if (!id) { E.log(`${c.s.name}: 되살릴 꼼꼼함 동료가 없음`); return; }
  c.s.grave.splice(c.s.grave.indexOf(id), 1); E.summon(c.s, id); }, V('n', {
  ai: (s) => graveCareful(s).some((id) => DEFS[id].cost >= 3) }));

/** 일반: what a fallen 꼼꼼함 ally grew passes on (attack above what it entered with). */
const inherit = (s, a) => {
  if (a.side !== s || !careful(a)) return;
  const n = Math.max(0, a.atk - (a.bsBase ?? DEFS[a.id].atk)); if (!n) return;
  const alive = mine(s, (o) => o !== a && o.hp > 0);
  const t = alive.filter(careful).sort((p, q) => q.hp - p.hp)[0] || alive.sort((p, q) => q.hp - p.hp)[0];
  if (t) { E.buff(t, n, 0); E.float(t, `인계 +${n}`, gold); }
};

// ---- default decks: this deck's cards first, other dedicated decks out --------------------
const focusOf = (k, old) => (d) => (d.deck === `bas.${k}` ? 5 : d.deck ? -99 : old(d));
const own = (k) => (d) => d.deck === `bas.${k}`;

/** Combo overrides merged over src/duel/champions.js. */
export const COMBOS = {
  a: {
    passive: '기록: 내가 스크롤을 쓰면 +1, 적이 스크롤을 쓰면 +2 (최대 10). 기록을 4 얻을 때마다 카드 1장, 기록 6 이상이면 내 스크롤 비용 -1',
    P: {
      played: (s, d) => { if (d.kind === 'scroll') addRec(s, 1); },
      foeScroll: (s) => addRec(s, 2),
      onRec: A_DRAW,
      cost: (d, v, s) => (d.kind === 'scroll' && (s.bsRec || 0) >= T.recCheap ? v - 1 : v),
    },
    rule: '동료 최대 14장', alliesMax: 14,
    focus: focusOf('a', (d) => (d.kind === 'scroll' ? 2 : 0)),
    want: (d) => (own('a')(d) && isAlly(d) ? (d.cost >= 7 ? 1 : 2) : 0),
  },
  b: {
    passive: '인장: 동료가 제거되면 인장 +1, 내 동료면 +2. 인장이 5가 되면 5를 써서 0비용 지팡이 총 1장을 패에',
    P: {
      removed: (s, a) => addSeal(s, a.side === s ? 2 : 1),
      onSeal: (s) => { while ((s.bsSeal || 0) >= T.sealGun) { s.bsSeal -= T.sealGun; E.addHand(s, 'b_gun0'); E.float(s.champ, '지팡이 총', gold); } },
    },
    focus: focusOf('b', (d) => ((d.kws || []).includes('악당') ? 4 : 0)),
    want: (d) => (own('b')(d) && isAlly(d) ? (d.cost >= 7 ? 2 : 3) : 0),
  },
  g: {
    passive: '승급: 꼼꼼함 동료는 턴 끝마다 체력도 +1. 공격력 6에 닿은 꼼꼼함 동료는 도전을 얻고 +0/+1 (한 번)',
    hp: 22, P: { careful: (a) => E.buff(a, 0, 1), check: rankUp },
    focus: focusOf('g', (d) => (d.per === '꼼꼼함' ? 3 : 0)),
    want: (d) => (own('g')(d) && isAlly(d) ? (d.cost >= 8 ? 2 : 3) : 0),
  },
  n: {
    passive: '인수인계: 내 꼼꼼함 동료가 제거되면 등장 뒤 오른 공격력을 다른 꼼꼼함 동료 하나에게 (없으면 다른 동료). 꼼꼼함 동료 공격력이 처음 4가 되면 카드 1장',
    P: {
      summoned: (a) => { a.bsBase = a.atk; },
      removed: inherit,
      careful: (a, s) => { if (!s.bsOnce && a.atk >= T.onceAtk) { s.bsOnce = true; E.draw(s, 1); } },
    },
    focus: focusOf('n', (d) => (d.per === '꼼꼼함' ? 2 : 0)),
    want: (d) => (own('n')(d) && isAlly(d) ? (d.cost >= 7 ? 2 : 3) : 0),
  },
};
