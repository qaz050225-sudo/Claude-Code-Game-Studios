// Dedicated deck cards for 랜슬롯 (design/gdd/duel-deck-lancelot.md): per combo 6 allies + 3 scrolls,
// and the combo overrides that drive each deck's mechanic.
//   α 투혼 — my champion's lost health becomes 투혼; 광폭 strengthens allies, 투혼 5+ more; cards spend 투혼.
//   β 연격 — the number of attacks my allies made this turn; the 3rd attack on hits harder, 6 draws.
//   γ 관중 — every removed ally (both sides) is 관중; 관중 5+ gives attack; cards spend 관중.
//   일반 수련 — each 평범함 ally levels up as it attacks (3: +1/+1, 6: 도전).
// Counters live on the side (s.lrSpirit, s.lrCrowd) or the ally (a.lrXp); 연격 is read off the field.
import { E, DEFS, ally, scroll } from '../cards.js';

/** Tuning (design/gdd/duel-deck-lancelot.md 공식·튜닝값). */
export const LA_TUNE = {
  spiritPer: 2, spiritMax: 8, spiritHigh: 5, // α: lost health per 투혼, cap, threshold for +2/+1
  chainHit: 3, chainDraw: 6, // β: from the 3rd attack +1 damage, the 6th draws (once a turn)
  crowdMax: 10, crowdAtk: 6, crowdHeal: 2, // γ: cap, threshold for +1 attack, heals a turn
  xpStat: 3, xpDuel: 6, // 일반: 수련 for +1/+1 and for 도전
};
const T = LA_TUNE;
const gold = '#e3c26b';
const isAlly = (d) => d.kind === 'ally';
const has = (d, kw) => (d.kws || []).includes(kw);
const mine = (s) => E.allies(s);
const kill = (t) => { if (!t) return; t.hp = 0; E.float(t, '제거', '#d66'); };
const V = (k, x = {}) => ({ set: 'v2', cls: '격투가', deck: `lancelot.${k}`, ...x });
/** Turns a stat bonus on and off with a condition (kept on the ally under key). */
function toggle(a, key, on, at, hp) {
  if (on && !a[key]) { a[key] = true; a.atk += at; a.hp += hp; a.max += hp; }
  else if (!on && a[key]) { a[key] = false; a.atk -= at; a.max -= hp; a.hp = Math.min(a.hp, a.max); }
}
const byAtk = (arr) => arr.slice().sort((p, q) => E.atkOf(q) - E.atkOf(p));

// ---- α 투혼 -----------------------------------------------------------------------------------
/** 투혼 on a side (any champion may gain it from cards; α also turns lost health into it). */
export const spiritOf = (s) => s.lrSpirit || 0;
export function addSpirit(s, n) {
  const v = Math.min(T.spiritMax, spiritOf(s) + n) - spiritOf(s); if (v <= 0) return;
  s.lrSpirit = spiritOf(s) + v; E.float(s.champ, `투혼 ${s.lrSpirit}`, '#d66');
}
/** Spends up to n 투혼; returns how much was spent. */
export function spendSpirit(s, n) { const v = Math.min(n, spiritOf(s)); s.lrSpirit = spiritOf(s) - v; return v; }

ally('dla_a_bruise', '피멍 견습생', '격투가', 1, 2, 2, '평범함', '등장: 내 챔피언 2 피해. 광폭: 공격력 +1', V('a', { kws: ['광폭'],
  onSummon: (a, s) => E.hitChamp(s, 2), bonusAtk: (a, s) => (E.rage(s) ? 1 : 0) }));
ally('dla_a_rookie', '각오한 신참', '격투가', 2, 2, 3, '급함', '등장: 투혼 +1', V('a', { onSummon: (a, s) => addSpirit(s, 1) }));
ally('dla_a_scar', '흉터 수집가', '격투가', 3, 2, 4, '꼼꼼함', '이 동료가 나온 뒤 내 챔피언이 잃은 체력 2마다 공격력 +1 (최대 +4)', V('a', {
  onSummon: (a, s) => { a.lost0 = s.lost || 0; }, bonusAtk: (a, s) => Math.min(4, Math.floor(((s.lost || 0) - (a.lost0 || 0)) / 2)) }));
ally('dla_a_monk', '투혼의 수도승', '격투가', 4, 3, 4, '평범함', '등장: 투혼을 최대 4 써서 쓴 만큼 +1/+1', V('a', {
  onSummon: (a, s) => { const v = spendSpirit(s, 4); if (v) E.buff(a, v, v); } }));
ally('dla_a_wall', '철벽 레슬러', '격투가', 5, 2, 8, '낯가림', '광폭: 내 턴 끝에 내 챔피언 체력 +2', V('a', { kws: ['광폭'],
  endTurn: (a, s) => { if (E.rage(s)) E.healChamp(s, 2); } }));
ally('dla_a_avatar', '투혼의 화신', '격투가', 7, 6, 6, '도전', '등장: 투혼이 4 이상이면 투혼 4를 쓰고 적 동료 전체 2 피해', V('a', {
  onSummon: (a, s) => { if (spiritOf(s) >= 4) { spendSpirit(s, 4); E.foeAllies(s).forEach((t) => E.hitAlly(t, 2)); } } }));

scroll('dla_a_grit', '이를 악물다', 1, '내 챔피언 2 피해, 내 동료 하나 +1/+2', 'myAlly', (c) => { E.hitChamp(c.s, 2); E.buff(c.t, 1, 2); },
  V('a', { kws: ['광폭'], ai: (s) => s.champ.hp > 8 }));
const burst = (c) => E.hit(c.t, 2 + spendSpirit(c.s, T.spiritMax));
scroll('dla_a_burst', '투혼 폭발', 3, '투혼을 모두 써서 적 하나에 2 + 쓴 투혼만큼 피해', 'enemyAny', burst, V('a', {
  ai: (s) => spiritOf(s) >= 4 || s.other.champ.hp <= 2 + spiritOf(s),
  aiPick: (s, st, pool) => { const n = 2 + spiritOf(s); if (s.other.champ.hp <= n) return s.other.champ;
    return byAtk(pool.filter((o) => !o.champ && o.hp <= n && E.atkOf(o) >= 4))[0] || s.other.champ; } }));
scroll('dla_a_hold', '마지막 버팀', 2, '투혼 2를 써서 내 챔피언 체력 +6. 투혼이 2보다 적으면 체력 +2', null, (c) => {
  if (spiritOf(c.s) >= 2) { spendSpirit(c.s, 2); E.healChamp(c.s, 6); } else E.healChamp(c.s, 2); },
  V('a', { heal: true, ai: (s) => s.champ.hp <= s.champ.max * 0.35 }));

// ---- β 연격 -----------------------------------------------------------------------------------
/** 연격: attacks my allies on the field made this turn (0 when it is not my turn). */
export const chainOf = (s) => (E.state().active === s.key ? s.field.reduce((n, o) => n + (o.used || 0), 0) : 0);

ally('dla_b_rope', '줄넘기 소년', '격투가', 1, 1, 2, '도전', '연격 4 이상이면 공격력 +2', V('b', { bonusAtk: (a, s) => (chainOf(s) >= 4 ? 2 : 0) }));
ally('dla_b_jab', '잽 연습생', '격투가', 2, 2, 2, '급함', '공격한 뒤 이번 턴 공격력 +1', V('b', { strike: (a) => { a.tmpAtk += 1; return 0; } }));
ally('dla_b_coach', '콤보 교관', '격투가', 3, 2, 3, '평범함', '등장: 내 다른 동료 하나 이번 턴 도전', V('b', { tgt: 'myAlly',
  onSummon: (a, s, t) => { if (t && t !== a) { t.atkTurn = Math.max(t.atkTurn || 0, 2); E.float(t, '도전', gold); } },
  aiPick: (s, st, pool) => byAtk(pool.filter((o) => o.born !== E.state().turnId))[0] || null }));
ally('dla_b_beat', '박자 고수', '격투가', 3, 2, 4, '평범함', '연격 3 이상이면 한 턴에 2번 공격', V('b', { attacks: (a, s) => (chainOf(s) >= 3 ? 2 : 1) }));
ally('dla_b_master', '연타의 달인', '격투가', 4, 3, 4, '도전', '이번 턴 4번째 이후의 공격이면 +2 피해', V('b', {
  strike: (a) => (chainOf(a.side) >= 3 ? 2 : 0) })); // used is counted after the strike, so 3 before = the 4th
ally('dla_b_rush', '쇄도하는 권투가', '격투가', 5, 4, 3, '급함', '급함 · 도전', V('b', { pers: ['도전'] }));

const one2 = (c) => { E.tmpBuff(c.t, 1); if (chainOf(c.s) >= 3) E.draw(c.s, 1); };
scroll('dla_b_onetwo', '원투', 1, '내 동료 하나 이번 턴 +1/+0. 연격 3 이상이면 카드 1장', 'myAlly', one2, V('b'));
scroll('dla_b_finish', '러시 피니시', 2, '적 챔피언에게 연격만큼 피해 (최대 5)', null, (c) => E.hitChamp(c.s.other, Math.min(5, chainOf(c.s))), V('b', {
  ai: (s) => chainOf(s) >= 4 || (chainOf(s) >= 1 && s.other.champ.hp <= chainOf(s)) }));
const spent = (o) => o.used > 0 && o.used >= Math.max(o.per === '도전' || (o.pers || []).includes('도전') ? 2 : 1, o.atkTurn || 0);
scroll('dla_b_again', '숨 돌릴 틈 없이', 2, '이번 턴 공격한 내 동료 하나가 1번 더 공격할 수 있다', 'myAlly', (c) => { c.t.atkTurn = c.t.used + 1; E.float(c.t, '1번 더', gold); },
  V('b', { pick: (o) => o.used > 0, ai: (s) => s.field.some((o) => spent(o) && E.atkOf(o) >= 2),
    aiPick: (s, st, pool) => byAtk(pool.filter(spent))[0] || null }));

// ---- γ 관중 -----------------------------------------------------------------------------------
export const crowdOf = (s) => s.lrCrowd || 0;
export function addCrowd(s, n) { const v = Math.min(T.crowdMax, crowdOf(s) + n); if (v === crowdOf(s)) return; s.lrCrowd = v; E.float(s.champ, `관중 ${v}`, '#c9a'); }
export function spendCrowd(s, n) { const v = Math.min(n, crowdOf(s)); s.lrCrowd = crowdOf(s) - v; return v; }

ally('dla_g_bait', '투기장 미끼', '격투가', 1, 1, 2, '낯가림', '제거되면 적 동료 하나 2 피해', V('g', { kws: ['악당'],
  onDeath: (a, s) => { const t = E.killableFoe(s, 2) || E.bestFoeAlly(s); if (t) E.hitAlly(t, 2); } }));
ally('dla_g_dog', '피 냄새 투견꾼', '격투가', 2, 2, 2, '급함', '악당 4장: +1/+1 · 8장: 도전이 된다', V('g', { kws: ['악당'],
  villain: [[4, (a) => E.buff(a, 1, 1)], [8, (a) => { a.per = '도전'; }]] }));
ally('dla_g_agitator', '관중석 선동꾼', '격투가', 3, 2, 3, '평범함', '이 동료가 나온 뒤 제거된 동료 하나마다 공격력 +1 (최대 +4)', V('g', { kws: ['악당'],
  onSummon: (a) => { a.r0 = E.state().removed; }, bonusAtk: (a) => Math.min(4, E.state().removed - (a.r0 ?? E.state().removed)) }));
ally('dla_g_promoter', '죽음의 흥행사', '격투가', 4, 3, 4, '평범함', '내 턴 끝: 관중이 2 이상이면 관중 2를 쓰고 카드 1장', V('g', { kws: ['악당'],
  endTurn: (a, s) => { if (crowdOf(s) >= 2) { spendCrowd(s, 2); E.draw(s, 1); } } }));
ally('dla_g_headsman', '처형인 대장', '격투가', 5, 4, 4, '평범함', '등장: 체력 3 이하 적 동료 하나 제거', V('g', { kws: ['악당'], tgt: 'enemyAlly',
  pick: (o) => o.hp <= 3, onSummon: (a, s, t) => { if (t && t.side !== s && t.hp <= 3) kill(t); } }));
ally('dla_g_lord', '투기장 맹주', '격투가', 7, 5, 6, '도전', '등장: 관중이 4 이상이면 관중 4를 쓰고 적 동료 전체 2 피해 · 악당 10장: +2/+2', V('g', { kws: ['악당'],
  onSummon: (a, s) => { if (crowdOf(s) >= 4) { spendCrowd(s, 4); E.foeAllies(s).forEach((t) => E.hitAlly(t, 2)); } },
  villain: [[10, (a) => E.buff(a, 2, 2)]] }));

let tradeMine = null; // the AI's first pick for 피의 거래, read by its second step
const tradeable = (s, m) => s.other.field.filter((e) => e.hp <= E.atkOf(m) && (DEFS[e.id].cost || 0) > (DEFS[m.id].cost || 0));
scroll('dla_g_trade', '피의 거래', 1, '내 동료 하나를 제거하고, 적 동료 하나에 그 공격력만큼 피해', 'myAlly', (c) => {
  const [m, e] = c.ts; if (!m) return; const n = E.atkOf(m); kill(m); if (e) E.hitAlly(e, n); }, V('g', {
  tgts: ['myAlly', 'enemyAlly'], ai: (s) => s.field.some((m) => tradeable(s, m).length > 0),
  aiPick: (s, st, pool, c, i) => {
    if (i === 0) { tradeMine = pool.filter((m) => tradeable(s, m).length).sort((p, q) => DEFS[p.id].cost - DEFS[q.id].cost)[0] || null; return tradeMine; }
    return tradeMine ? byAtk(pool.filter((e) => e.hp <= E.atkOf(tradeMine)))[0] || null : null; } }));
scroll('dla_g_cheer', '관중의 환호', 2, '관중이 3 이상이면 관중 3을 쓰고 내 동료 전체 +1/+1. 아니면 내 동료 하나 +1/+1', null, (c) => {
  if (crowdOf(c.s) >= 3) { spendCrowd(c.s, 3); mine(c.s).forEach((o) => E.buff(o, 1, 1)); } else { const o = byAtk(mine(c.s))[0]; if (o) E.buff(o, 1, 1); } },
  V('g', { ai: (s) => s.field.length >= (crowdOf(s) >= 3 ? 2 : 1) }));
scroll('dla_g_finale', '피날레', 4, '관중을 모두 써서 적 챔피언에게 그만큼 피해 (최대 8). 관중이 없으면 2 피해', null, (c) => {
  const v = spendCrowd(c.s, 8); E.hitChamp(c.s.other, v || 2); }, V('g', { ai: (s) => crowdOf(s) >= 6 || s.other.champ.hp <= Math.max(2, crowdOf(s)) }));

// ---- 일반 수련 ---------------------------------------------------------------------------------
/** 수련 on an ally: crossing 3 gives +1/+1, crossing 6 makes it 도전 (any champion's cards may add it). */
export function train(a, n) {
  const was = a.lrXp || 0; a.lrXp = was + n; E.float(a, `수련 ${a.lrXp}`, gold);
  if (was < T.xpStat && a.lrXp >= T.xpStat) E.buff(a, 1, 1);
  if (was < T.xpDuel && a.lrXp >= T.xpDuel && a.per !== '도전') { a.per = '도전'; E.float(a, '도전', gold); }
}
const plain = (o) => o.per === '평범함';

ally('dla_n_pup', '도장 막내', '격투가', 1, 1, 2, '평범함', '등장: 수련 +2', V('n', { onSummon: (a) => train(a, 2) }));
ally('dla_n_sand', '모래주머니 짐꾼', '격투가', 2, 2, 3, '평범함', '수련 3 이상이면 받는 피해 -1', V('n', { armor: (a) => ((a.lrXp || 0) >= T.xpStat ? 1 : 0) }));
ally('dla_n_coach', '도장 사범', '격투가', 3, 2, 3, '평범함', '등장: 내 다른 평범함 동료 하나 수련 +2', V('n', { tgt: 'myAlly', pick: plain,
  onSummon: (a, s, t) => { if (t && t !== a && t.side === s) train(t, 2); },
  aiPick: (s, st, pool) => pool.slice().sort((p, q) => ((q.lrXp || 0) % 3 === 1) - ((p.lrXp || 0) % 3 === 1) || E.atkOf(q) - E.atkOf(p))[0] || null }));
ally('dla_n_fist', '정권 달인', '격투가', 4, 4, 4, '평범함', '수련 3 이상이면 공격 +2 피해', V('n', { strike: (a) => ((a.lrXp || 0) >= T.xpStat ? 2 : 0) }));
ally('dla_n_grad', '졸업생 선배', '격투가', 5, 4, 5, '평범함', '등장: 내 다른 도전 동료 하나마다 +1/+1 (최대 +3)', V('n', {
  onSummon: (a, s) => { const v = Math.min(3, mine(s).filter((o) => o !== a && o.per === '도전').length); if (v) E.buff(a, v, v); } }));
ally('dla_n_master', '도장 관장', '격투가', 6, 4, 6, '평범함', '내 턴 끝: 내 평범함 동료 전체 수련 +1', V('n', { endTurn: (a, s) => mine(s).filter(plain).forEach((o) => train(o, 1)) }));

scroll('dla_n_basics', '기본기', 1, '내 평범함 동료 하나 수련 +2', 'myAlly', (c) => train(c.t, 2), V('n', { pick: plain,
  aiPick: (s, st, pool) => pool.slice().sort((p, q) => ((q.lrXp || 0) % 3 >= 1) - ((p.lrXp || 0) % 3 >= 1) || E.atkOf(q) - E.atkOf(p))[0] || null }));
scroll('dla_n_spar', '대련', 2, '내 평범함 동료 둘이 각각 수련 +1, 이번 턴 +1/+0', 'myAlly', (c) => c.ts.forEach((t) => { train(t, 1); E.tmpBuff(t, 1); }), V('n', {
  tgts: ['myAlly', 'myAlly'], pick: plain, ai: (s) => s.field.filter(plain).length >= 2 }));
scroll('dla_n_exam', '승급 심사', 3, '내 동료 하나의 수련이 6이 된다 (3을 넘기면 +1/+1, 도전이 된다)', 'myAlly', (c) => train(c.t, Math.max(0, T.xpDuel - (c.t.lrXp || 0))), V('n', {
  pick: (o) => (o.lrXp || 0) < T.xpDuel && o.per !== '도전', aiPick: (s, st, pool) => byAtk(pool)[0] || null }));

// ---- combos -----------------------------------------------------------------------------------
const deckFocus = (k, old) => (d) => (d.deck === `lancelot.${k}` ? 6 : d.deck ? -99 : old(d));
const deckWant = (k) => (d) => (d.deck === `lancelot.${k}` ? (isAlly(d) && d.cost >= 5 ? 2 : 3) : 0);

/** Combo overrides merged over src/duel/champions.js (keys a, b, g, n; 'base' for the champion). */
export const COMBOS = {
  a: {
    hp: 25, // central balance: .61 at 27; α 30 → 27: sim .63 with the 투혼 engine (design doc 공식·튜닝값)
    passive: `투혼: 내 챔피언이 잃은 체력 ${T.spiritPer}마다 +1 (최대 ${T.spiritMax}). 광폭 동안 내 동료 +1/+1, 투혼 ${T.spiritHigh} 이상이면 +2/+1`,
    P: {
      check: (s) => {
        const got = Math.floor((s.lost || 0) / T.spiritPer), d = got - (s.lrGot || 0);
        if (d > 0) { s.lrGot = got; addSpirit(s, d); }
        mine(s).forEach((o) => toggle(o, 'lrOn', E.rage(s), 0, 1));
      },
      atk: (a, s) => (E.rage(s) ? (spiritOf(s) >= T.spiritHigh ? 2 : 1) : 0),
    },
    focus: deckFocus('a', (d) => (d.tribe === '격투가' ? 3 : has(d, '광폭') ? 2 : 0)), want: deckWant('a'),
  },
  b: {
    hp: 24, // β 25 → 24: sim .58
    passive: `연격(이번 턴 내 동료의 공격 횟수): ${T.chainHit}번째 공격부터 +1 피해, ${T.chainDraw}번째 공격이면 카드 1장 (턴당 1번)`,
    P: {
      strike: (a, t, s) => {
        const k = chainOf(s) + 1; // this attack's number (used counts it after the strike)
        if (k >= T.chainDraw && !s.flagT.lrDraw) { s.flagT.lrDraw = true; E.float(s.champ, `연격 ${k}`, gold); E.draw(s, 1); }
        return k >= T.chainHit ? 1 : 0;
      },
    },
    focus: deckFocus('b', (d) => (d.aggroDraw ? 4 : d.per === '도전' ? 3 : 0)), want: deckWant('b'),
  },
  g: {
    hp: 25, // γ 27 → 25, heals 3 → 2 a turn: sim .60 (hp 23 gave .63, so hp is not the lever)
    passive: `동료가 제거될 때마다(양쪽) 관중 +1 (최대 ${T.crowdMax}), 그때 내 챔피언 체력 +1 (턴당 ${T.crowdHeal}). 관중 ${T.crowdAtk} 이상이면 내 동료 공격력 +1. 악당 동료 비용 -1`,
    P: {
      removed: (s) => {
        addCrowd(s, 1);
        const f = s.flagT || (s.flagT = {});
        if ((f.lr || 0) < T.crowdHeal) { f.lr = (f.lr || 0) + 1; E.healChamp(s, 1); }
      },
      atk: (a, s) => (crowdOf(s) >= T.crowdAtk ? 1 : 0),
      cost: (d, v) => (isAlly(d) && has(d, '악당') ? v - 1 : v),
    },
    focus: deckFocus('g', (d) => (has(d, '악당') ? 4 : 0)), want: deckWant('g'),
  },
  n: {
    passive: `평범함 동료 체력 +1. 내 평범함 동료가 공격하면 그 동료 수련 +1 (수련 ${T.xpStat}: +1/+1, ${T.xpDuel}: 도전이 된다)`,
    P: {
      summoned: (a) => { if (a.per === '평범함') { a.hp += 1; a.max += 1; } },
      handHp: (d) => (d.per === '평범함' ? 1 : 0),
      strike: (a) => { if (a.per === '평범함') train(a, 1); return 0; },
    },
    focus: deckFocus('n', (d) => (d.per === '평범함' ? 2 : 0)), want: deckWant('n'),
  },
};
