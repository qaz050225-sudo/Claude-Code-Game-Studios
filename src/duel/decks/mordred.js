// Dedicated deck cards for 모드레드 (design/gdd/duel-deck-mordred.md): per combo 6 allies + 3 scrolls,
// and the combo overrides that drive each deck's mechanic.
//   α 그림자 (s.moShadow): 친근함 동료가 적 챔피언을 칠 때 쌓이고, 단계(3·6)가 효과를 바꾸고, 카드가 쓴다.
//   β 연계 (s.cardsTurn): 한 턴에 낸 카드 수가 문턱이 되고, 3번째마다 던지는 칼(0비용)이 손패에 와 연계를 잇는다.
//   γ 현상금 (a.bounty) → 금화 (s.moGold): 표식 → 제거 → 금화 → 소모.
//   일반 잠복 (a.lurk): 친근함 동료마다 내 턴 끝에 쌓이고 (최대 3), 적 챔피언을 칠 때나 카드로 쓴다.
import { E, DEFS, ally, scroll } from '../cards.js';

const isAlly = (d) => d.kind === 'ally';
const has = (d, kw) => (d.kws || []).includes(kw);
const V = (k) => ({ set: 'v2', cls: '도적', deck: `mordred.${k}` });
const C = { shadow: '#9a8ad0', knife: '#cfd6e0', gold: '#e3c26b', lurk: '#7fb08a' };
const byAtk = (arr) => arr.slice().sort((p, q) => E.atkOf(q) - E.atkOf(p));
const friendly = (o) => o.per === '친근함';
/** A deck's cards first, other champions' deck cards out, the rest as the old focus ranked them. */
const focusOf = (k, old) => (d) => (d.deck === `mordred.${k}` ? 6 : d.deck ? -99 : old(d));

// ---- α 그림자 -------------------------------------------------------------------------------
/** Tuning (α): cap and the two tiers. */
export const SHADOW = { max: 10, tier1: 3, tier2: 6 };
const shadow = (s) => s.moShadow || 0;
function addShadow(s, n) {
  const v = Math.min(SHADOW.max, shadow(s) + n); if (v === shadow(s)) return;
  s.moShadow = v; E.float(s.champ, `그림자 ${v}`, C.shadow);
}
/** Spends n 그림자 when there is that much; returns whether it was spent. */
function spendShadow(s, n) {
  if (shadow(s) < n) return false;
  s.moShadow = shadow(s) - n; E.float(s.champ, `그림자 ${s.moShadow}`, C.shadow); return true;
}

ally('dmo_a_lookout', '지붕 위 망꾼', '도적', 1, 1, 2, '친근함', '등장: 그림자 +1', { ...V('a'), onSummon: (a, s) => addShadow(s, 1) });
ally('dmo_a_courier', '그림자 전령', '도적', 2, 2, 2, '친근함', '그림자 3 이상일 때 적 챔피언을 치면 카드 1장', { ...V('a'),
  onChamp: (a, s) => { if (shadow(s) >= SHADOW.tier1) E.draw(s, 1); } });
ally('dmo_a_veil', '베일 쓴 자객', '도적', 3, 3, 2, '친근함', '그림자 6 이상: 한 턴에 2번 공격', { ...V('a'),
  attacks: (a, s) => (shadow(s) >= SHADOW.tier2 ? 2 : 1) });
// the per change is the card's own: 친근함 while 그림자 3+, back to 평범함 below it
ally('dmo_a_shade', '그림자 분신', '도적', 4, 3, 5, '평범함', '그림자 3 이상인 동안 친근함이 된다', { ...V('a'),
  check: (a, s) => { const on = shadow(s) >= SHADOW.tier1; if (on && a.per !== '친근함') { a.per = '친근함'; E.float(a, '친근함', C.shadow); } else if (!on && a.per === '친근함') a.per = '평범함'; } });
ally('dmo_a_boss', '가면 쓴 두목', '도적', 5, 4, 5, '친근함', '등장: 그림자 +2, 내 다른 친근함 동료 전체 +1/+0', { ...V('a'),
  onSummon: (a, s) => { addShadow(s, 2); E.allies(s).forEach((o) => { if (o !== a && friendly(o)) E.buff(o, 1, 0); }); } });
ally('dmo_a_lord', '그림자 군주', '도적', 7, 5, 6, '친근함', '등장: 그림자 3을 쓰고 적 동료 하나 처치', { ...V('a'), tgt: 'enemyAlly',
  onSummon: (a, s, t) => { if (t && t.hp > 0 && spendShadow(s, 3)) { t.hp = 0; E.float(t, '처치', '#d66'); } },
  aiPick: (s, st, pool) => byAtk(pool)[0] });

scroll('dmo_a_mark', '그림자 표식', 1, '그림자 +1, 카드 1장', null, (c) => { addShadow(c.s, 1); E.draw(c.s, 1); }, { ...V('a'),
  ai: (s) => s.hand.length <= E.tune('hand_limit') - 2 });
const deal = (c) => { const n = spendShadow(c.s, 2) ? 2 : 1; E.draw(c.s, n); };
scroll('dmo_a_deal', '그림자 거래', 2, '그림자 2를 쓰고 카드 2장. 그림자가 모자라면 1장', null, deal, { ...V('a'),
  ai: (s) => shadow(s) >= SHADOW.tier1 + 2 && s.hand.length <= E.tune('hand_limit') - 3 });
// spends everything (capped at 6 damage); the AI waits for a kill or a big hit
const burstN = (s) => Math.min(6, shadow(s));
scroll('dmo_a_burst', '그림자 폭발', 3, '그림자를 모두 쓰고, 쓴 만큼 적 동료나 적 챔피언 하나에 피해 (최대 6)', 'enemyAny', (c) => {
  const n = burstN(c.s); if (!n) return; c.s.moShadow = shadow(c.s) - n; E.float(c.s.champ, `그림자 ${c.s.moShadow}`, C.shadow); E.hit(c.t, n); }, { ...V('a'),
  ai: (s) => burstN(s) >= 4 && (s.other.champ.hp <= burstN(s) || s.other.field.some((o) => o.hp <= burstN(s) && E.atkOf(o) >= 3)),
  aiPick: (s, st, pool) => (s.other.champ.hp <= burstN(s) ? s.other.champ : byAtk(pool.filter((o) => !o.champ && o.hp <= burstN(s)))[0] || s.other.champ) });

const SHADOW_P = {
  champHit: (a, s) => { if (friendly(a)) addShadow(s, 1); },
  atk: (a, s) => (friendly(a) && shadow(s) >= SHADOW.tier1 ? 1 : 0),
  turnEnd: (s) => { if (shadow(s) >= SHADOW.tier2) E.hitChamp(s.other, 1); },
};

// ---- β 연계 ---------------------------------------------------------------------------------
/** Tuning (β): every nth card of a turn brings a knife; a turn of `surge` cards gives +1 will next turn. */
export const CHAIN = { every: 3, surge: 6 };
const chain = (s) => s.cardsTurn || 0;
/** 연계 n: this card is at least the nth card played this turn (it counts itself). */
const chainAt = (s, n) => chain(s) >= n;
const knife = (s, n = 1) => { for (let i = 0; i < n; i++) E.addHand(s, 'dmo_b_knife'); E.float(s.champ, `칼 +${n}`, C.knife); };

scroll('dmo_b_knife', '던지는 칼', 0, '적 동료나 적 챔피언 하나에 1 피해', 'enemyAny', (c) => E.hit(c.t, 1), { set: 'v2', cls: '도적', token: true, dmg: 1 });
ally('dmo_b_cutpurse', '꼬마 칼잡이', '도적', 1, 1, 1, '급함', '연계 2: 등장 시 던지는 칼 1장을 손패에', { ...V('b'),
  onSummon: (a, s) => { if (chainAt(s, 2)) knife(s); } });
ally('dmo_b_smoker', '연막 투척수', '도적', 2, 2, 1, '급함', '연계 3: 등장 시 적 동료 하나 2 피해', { ...V('b'), tgt: 'enemyAlly',
  onSummon: (a, s, t) => { if (t && chainAt(s, 3)) E.hitAlly(t, 2); }, aiPick: (s, st, pool) => byAtk(pool.filter((o) => o.hp <= 2))[0] || byAtk(pool)[0] });
ally('dmo_b_dasher', '쌍단검 질주자', '도적', 2, 2, 2, '평범함', '연계 3: 등장 시 급함, 이번 턴 +2/+0', { ...V('b'),
  onSummon: (a, s) => { if (chainAt(s, 3)) { a.haste = true; E.tmpBuff(a, 2); } } });
ally('dmo_b_acrobat', '칼날 곡예사', '도적', 3, 3, 2, '급함', '내가 스크롤을 낼 때마다 이번 턴 +1/+0', { ...V('b'), onScroll: (a) => E.tmpBuff(a, 1) });
ally('dmo_b_gang', '독사단 소매치기', '도적', 4, 3, 3, '급함', '등장: 이번 턴 이것 전에 낸 카드 1장마다 던지는 칼 1장을 손패에 (최대 3)', { ...V('b'),
  onSummon: (a, s) => { const n = Math.min(3, chain(s) - 1); if (n > 0) knife(s, n); } });
ally('dmo_b_assassin', '독사단 암살자', '도적', 5, 4, 3, '급함', '연계 4: 등장 시 적 동료 하나 처치 · 아니면 2 피해', { ...V('b'), tgt: 'enemyAlly',
  onSummon: (a, s, t) => { if (!t) return; if (chainAt(s, 4)) { t.hp = 0; E.float(t, '처치', '#d66'); } else E.hitAlly(t, 2); },
  aiPick: (s, st, pool) => (chainAt(s, 3) ? byAtk(pool)[0] : byAtk(pool.filter((o) => o.hp <= 2))[0] || byAtk(pool)[0]) });

// "this card is the nth" counts itself: playCard raises cardsTurn before the scroll resolves
const nth = (s) => chain(s);
scroll('dmo_b_quick', '잽싼 손', 0, '카드 1장. 이번 턴 3번째 이후 카드면 던지는 칼 1장도 손패에', null, (c) => { E.draw(c.s, 1); if (nth(c.s) >= CHAIN.every) knife(c.s); }, { ...V('b'),
  ai: (s) => s.hand.length <= E.tune('hand_limit') - 2 });
scroll('dmo_b_tempo', '선수 필승', 1, '이번 턴 의지 +1. 3번째 이후 카드면 +2', null, (c) => { c.s.will += nth(c.s) >= CHAIN.every ? 2 : 1; }, { ...V('b'),
  ai: (s, c) => s.hand.some((h) => h !== c && DEFS[h.id].cost >= 1) });
const stormN = (s) => Math.min(6, chain(s) - 1);
scroll('dmo_b_storm', '칼날 폭풍', 2, '이번 턴 이것 전에 낸 카드 1장마다 무작위 적(동료나 챔피언)에 1 피해 (최대 6)', null, (c) => {
  for (let i = 0; i < stormN(c.s); i++) { const pool = [...E.foeAllies(c.s).filter((o) => o.hp > 0), c.s.other.champ]; E.hit(pool[Math.floor(E.rng() * pool.length)], 1); } }, { ...V('b'),
  ai: (s) => stormN(s) >= 3 });

const CHAIN_P = {
  accelWill: 6,
  played: (s) => {
    if (chain(s) % CHAIN.every === 0) knife(s);
    if (chain(s) === CHAIN.surge && !s.moSurge) { s.moSurge = true; s.willNext = (s.willNext || 0) + 1; E.float(s.champ, '다음 턴 의지 +1', C.gold); }
  },
  turnStart: (s) => { s.moSurge = false; },
};

// ---- γ 현상금 · 금화 ------------------------------------------------------------------------
/** Tuning (γ): gold per removed enemy ally, extra gold when it was marked, chip damage per removed enemy ally. */
export const BOUNTY = { gold: 1, bonus: 2, chip: 1 };
const gold = (s) => s.moGold || 0;
function addGold(s, n) { s.moGold = gold(s) + n; E.float(s.champ, `금화 ${s.moGold}`, C.gold); }
function spendGold(s, n) { if (gold(s) < n) return false; s.moGold = gold(s) - n; E.float(s.champ, `금화 ${s.moGold}`, C.gold); return true; }
function mark(t) { if (!t || t.bounty) return; t.bounty = true; E.float(t, '현상금', C.gold); }
const unmarked = (pool) => byAtk(pool.filter((o) => !o.bounty))[0] || byAtk(pool)[0];

ally('dmo_g_rookie', '현상금 사냥 견습', '도적', 1, 1, 2, '급함', '등장: 적 동료 하나에 현상금', { ...V('g'), tgt: 'enemyAlly',
  onSummon: (a, s, t) => mark(t), aiPick: (s, st, pool) => unmarked(pool) });
ally('dmo_g_dun', '빚 독촉꾼', '도적', 2, 2, 2, '평범함', '현상금 붙은 동료를 치면 +2 피해 · 악당 3장: 공격력 +1', { ...V('g'), kws: ['악당'],
  strike: (a, t) => (t.bounty ? 2 : 0), villain: [[3, (a) => { a.atk += 1; }]] });
ally('dmo_g_fence', '장물아비', '도적', 3, 2, 4, '평범함', '등장: 금화 3을 쓰고 카드 2장 (모자라면 그대로)', { ...V('g'),
  onSummon: (a, s) => { if (spendGold(s, 3)) E.draw(s, 2); } });
ally('dmo_g_whip', '가시 채찍 집행자', '도적', 4, 4, 3, '급함', '적 동료를 쓰러뜨리면 금화 +1 · 악당 5장: +1/+1', { ...V('g'), kws: ['악당'],
  onKill: (a) => addGold(a.side, 1), villain: [[5, (a) => { a.atk += 1; a.hp += 1; a.max += 1; }]] });
ally('dmo_g_board', '수배 게시판 관리인', '도적', 5, 2, 6, '낯가림', '내 턴 시작: 현상금 없는 가장 센 적 동료에 현상금 · 악당 6장: +0/+3', { ...V('g'), kws: ['악당'],
  startTurn: (a, s) => { const t = byAtk(E.foeAllies(s).filter((o) => !o.bounty))[0]; mark(t); }, villain: [[6, (a) => { a.hp += 3; a.max += 3; }]] });
ally('dmo_g_crown', '가시 왕관 처형인', '도적', 7, 6, 5, '급함', '등장: 금화를 모두 쓰고, 1마다 무작위 적 동료 1 피해', { ...V('g'), kws: ['악당'],
  onSummon: (a, s) => { const n = gold(s); if (!n) return; spendGold(s, n); for (let i = 0; i < n; i++) { const pool = E.foeAllies(s).filter((o) => o.hp > 0); if (!pool.length) break; E.hitAlly(pool[Math.floor(E.rng() * pool.length)], 1); } } });

scroll('dmo_g_poster', '수배지', 1, '적 동료 하나에 현상금, 카드 1장', 'enemyAlly', (c) => { mark(c.t); E.draw(c.s, 1); }, { ...V('g'),
  pick: (o) => !o.bounty, aiPick: (s, st, pool) => unmarked(pool) });
scroll('dmo_g_fee', '청부 대금', 2, '적 동료 하나 1 피해. 금화 2를 쓸 수 있으면 쓰고 3 피해', 'enemyAlly', (c) => E.hitAlly(c.t, spendGold(c.s, 2) ? 3 : 1), { ...V('g'), dmg: 1,
  aiPick: (s, st, pool) => { const n = gold(s) >= 2 ? 3 : 1; return byAtk(pool.filter((o) => o.hp <= n))[0] || byAtk(pool)[0]; } });
const settleN = (s) => Math.min(6, gold(s));
scroll('dmo_g_settle', '장부 정산', 3, '금화를 모두 쓰고, 쓴 만큼 적 챔피언 피해 (최대 6)', null, (c) => { const n = settleN(c.s); spendGold(c.s, gold(c.s)); E.hitChamp(c.s.other, n); }, { ...V('g'),
  ai: (s) => settleN(s) >= 5 || (settleN(s) >= 2 && s.other.champ.hp <= settleN(s)) });

const BOUNTY_P = {
  removed: (s, a) => { if (a.side === s) return; E.hitChamp(s.other, BOUNTY.chip); addGold(s, BOUNTY.gold + (a.bounty ? BOUNTY.bonus : 0)); },
  cost: (d, v) => (isAlly(d) && has(d, '악당') ? v - 1 : v),
};

// ---- 일반 잠복 ------------------------------------------------------------------------------
/** Tuning (일반): most 잠복 an ally holds. */
export const LURK = { max: 3 };
const lurk = (a) => a.lurk || 0;
function addLurk(a, n) { const v = Math.min(LURK.max, lurk(a) + n); if (v === lurk(a)) return; a.lurk = v; E.float(a, `잠복 ${v}`, C.lurk); }
/** Spends all of an ally's 잠복; returns how much (and runs the ally's onLurk). */
function spendLurk(a, s) {
  const n = lurk(a); if (!n) return 0; a.lurk = 0; E.float(a, `잠복 ${n} 사용`, C.lurk);
  const d = DEFS[a.id]; if (d.onLurk) d.onLurk(a, s, n); return n;
}

ally('dmo_n_scout', '덤불 정찰병', '중립', 1, 1, 2, '친근함', '잠복 1로 등장', { ...V('n'), onSummon: (a) => addLurk(a, 1) });
ally('dmo_n_hawk', '그늘 매', '도적', 2, 2, 1, '친근함', '잠복 3이면 공격력 +2', { ...V('n'), bonusAtk: (a) => (lurk(a) >= LURK.max ? 2 : 0) });
ally('dmo_n_patient', '참을성 많은 자객', '도적', 3, 2, 4, '친근함', '잠복을 쓰면 카드 1장', { ...V('n'), onLurk: (a, s) => E.draw(s, 1) });
ally('dmo_n_hunter', '조용한 사냥꾼', '도적', 4, 3, 4, '친근함', '내 턴 끝: 다른 친근함 동료 하나 잠복 +1', { ...V('n'),
  endTurn: (a, s) => { const t = E.allies(s).filter((o) => o !== a && friendly(o) && lurk(o) < LURK.max).sort((p, q) => E.atkOf(q) - E.atkOf(p))[0]; if (t) addLurk(t, 1); } });
ally('dmo_n_ranger', '숲 그림자 레인저', '중립', 5, 4, 5, '친근함', '등장: 내 친근함 동료 전체 잠복 +1', { ...V('n'),
  onSummon: (a, s) => E.allies(s).forEach((o) => { if (friendly(o)) addLurk(o, 1); }) });
ally('dmo_n_waiter', '숨어 기다린 자', '도적', 6, 5, 5, '친근함', '잠복을 쓰면 쓴 만큼 무작위 적 동료 하나에도 피해', { ...V('n'),
  onLurk: (a, s, n) => { const pool = E.foeAllies(s).filter((o) => o.hp > 0); if (pool.length) E.hitAlly(pool[Math.floor(E.rng() * pool.length)], n); } });

scroll('dmo_n_hush', '숨죽이기', 1, '내 친근함 동료 하나 잠복 +2, 카드 1장', 'myAlly', (c) => { addLurk(c.t, 2); E.draw(c.s, 1); }, { ...V('n'),
  pick: (o) => friendly(o), aiPick: (s, st, pool) => pool.slice().sort((p, q) => lurk(p) - lurk(q) || E.atkOf(q) - E.atkOf(p))[0] });
scroll('dmo_n_pounce', '기습', 2, '내 동료 하나가 잠복을 모두 쓰고, 쓴 잠복 ×2 피해를 적 동료 하나에', 'myAlly', (c) => {
  const [m, t] = c.ts; if (!m || !t) return; const n = spendLurk(m, c.s); E.hitAlly(t, n * 2); }, { ...V('n'),
  tgts: ['myAlly', 'enemyAlly'], pick: (o, s) => (o.side === s ? lurk(o) > 0 : true),
  ai: (s) => s.field.some((o) => lurk(o) >= 2) && s.other.field.length > 0,
  aiPick: (s, st, pool, c, i) => {
    if (i === 0) return pool.slice().sort((p, q) => lurk(q) - lurk(p))[0];
    const n = 2 * Math.max(0, ...s.field.map(lurk)); return byAtk(pool.filter((o) => o.hp <= n))[0] || byAtk(pool)[0]; } });
scroll('dmo_n_volley', '일제 사격', 4, '내 동료 전체가 잠복을 모두 쓰고, 쓴 잠복 1마다 무작위 적(동료나 챔피언)에 1 피해', null, (c) => {
  const n = E.allies(c.s).slice().reduce((t, o) => t + spendLurk(o, c.s), 0);
  for (let i = 0; i < n; i++) { const pool = [...E.foeAllies(c.s).filter((o) => o.hp > 0), c.s.other.champ]; E.hit(pool[Math.floor(E.rng() * pool.length)], 1); } }, { ...V('n'),
  ai: (s) => s.field.reduce((t, o) => t + lurk(o), 0) >= 5 });

const LURK_P = {
  turnEnd: (s) => E.allies(s).forEach((o) => { if (friendly(o)) addLurk(o, 1); }),
  strike: (a, t, s) => (t.champ && friendly(a) ? spendLurk(a, s) : 0),
};

/** Combo overrides merged over src/duel/champions.js (keys a, b, g, n). */
export const COMBOS = {
  a: { hp: 18, passive: '친근함 동료가 적 챔피언을 치면 그림자 +1 (최대 10). 그림자 3 이상: 친근함 동료 공격력 +1 · 6 이상: 내 턴 끝에 적 챔피언 1 피해',
    P: SHADOW_P, focus: focusOf('a', (d) => (d.per === '친근함' ? 3 : 0)),
    want: (d) => (d.deck === 'mordred.a' ? (d.cost <= 2 ? 3 : d.cost >= 7 ? 1 : 2) : 0) },
  b: { hp: 17, passive: '가속이 최대 의지 6까지 켜진다. 한 턴에 3번째·6번째… 카드를 낼 때마다 던지는 칼(비용 0, 1 피해)을 손패에. 한 턴에 카드 6장째를 내면 다음 턴 의지 +1',
    P: CHAIN_P, focus: focusOf('b', (d) => (d.aggroDraw ? 4 : !isAlly(d) ? (d.dmg ? 2 : 0) : d.cost <= 2 ? 2 : d.cost >= 4 ? -1 : 0)),
    want: (d) => (d.deck === 'mordred.b' ? 3 : 0) },
  g: { hp: 24, passive: '악당 동료 비용 -1. 적 동료가 제거될 때마다 적 챔피언 1 피해와 금화 +1, 현상금 붙은 동료면 금화 +2 더',
    P: BOUNTY_P, focus: focusOf('g', (d) => (has(d, '악당') ? 4 : 0)),
    want: (d) => (d.deck === 'mordred.g' ? (d.cost >= 7 ? 1 : d.cost >= 3 ? 2 : 3) : 0) },
  n: { hp: 23, passive: '내 턴 끝: 내 친근함 동료마다 잠복 +1 (최대 3). 친근함 동료가 적 챔피언을 치면 잠복을 모두 쓰고 그만큼 피해 +',
    P: LURK_P, focus: focusOf('n', (d) => (d.per === '친근함' ? 2 : 0)),
    want: (d) => (d.deck === 'mordred.n' ? (d.cost >= 4 ? 2 : 3) : 0) },
};
