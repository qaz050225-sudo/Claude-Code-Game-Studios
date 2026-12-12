// Dedicated deck cards for 틸다 (design/gdd/duel-deck-tilda.md): per combo 6 allies + 3 scrolls,
// and the combo overrides that drive each deck's mechanic. Four side counters, one per deck, live on
// the duel side object so any 격투가 champion's copies of these cards can move them:
//   α 노림수 (s.tiMark, 0..5)    — 친근함 동료가 적 챔피언을 칠 때 쌓고, 급소 찌르기·밤도둑 대장이 쓴다
//   β 감개   (s.tiReel, 3마다 풀림) — 가속 동안 카드를 내면 감기고, 풀릴 때 적 챔피언 1 피해 + 카드 반응
//   γ 원한   (s.tiGrudge)         — 내 동료가 쓰러지면 쌓이고, 4에 닿으면 족쇄가 끊긴다 (패시브, 한 번)
//   일반 연타 (s.tiCombo, 턴마다)   — 내 동료의 공격 수, 3연타째부터 +1 피해, 6연타째 적 챔피언 2 피해
import { E, DEFS, ally, scroll } from '../cards.js';

const V = (k) => ({ set: 'v2', cls: '격투가', deck: `tilda.${k}` });
const gold = '#e3c26b', violet = '#c9a';
const mine = (s, f = () => true) => E.allies(s).filter(f);
const isAlly = (d) => d.kind === 'ally';
const has = (d, kw) => (d.kws || []).includes(kw);
const count = (ids, f) => ids.filter((id) => f(DEFS[id])).length;
const perAtLeast = (per, n) => (ids) => (count(ids, (d) => isAlly(d) && d.per === per) >= n ? null : `${per} 동료 ${n}장 이상`);
const alliesMax = (n) => (ids) => (count(ids, isAlly) <= n ? null : `동료 최대 ${n}장`);
const both = (...fs) => (ids) => fs.map((f) => f(ids)).find(Boolean) || null;
const byAtk = (arr) => arr.slice().sort((p, q) => E.atkOf(q) - E.atkOf(p));
/** Turns a stat bonus on and off with a condition (copied from champions.js). */
function toggle(a, key, on, at, hp) {
  if (on && !a[key]) { a[key] = true; a.atk += at; a.hp += hp; a.max += hp; E.float(a, `+${at}/+${hp}`, gold); }
  else if (!on && a[key]) { a[key] = false; a.atk -= at; a.max -= hp; a.hp = Math.min(a.hp, a.max); }
}
/** Calls a custom card hook (onMark, onSnap) on every ally of mine that has it. */
const fieldHook = (s, k) => { for (const o of s.field.slice()) { const f = DEFS[o.id][k]; if (f) f(o, s); } };
/** Focus for a deck: its own cards first, other champions' dedicated cards out, the old focus after. */
const focusOf = (k, old) => (d) => (d.deck === `tilda.${k}` ? 5 : d.deck ? -99 : old(d));

// =============================================================================================
// α 노림수 — 친근함 기습 덱
// =============================================================================================
/** 노림수 tuning: cap and the threshold where the passive's champion bonus turns on. */
export const MARK = { max: 5, on: 3, bonus: 1 };
export const mark = (s) => s.tiMark || 0;
/** Adds 노림수 (capped); allies with onMark answer each gain. */
export function gainMark(s, n = 1) {
  const v = Math.min(MARK.max, mark(s) + n); if (v === mark(s)) return;
  for (let i = mark(s); i < v; i++) { s.tiMark = i + 1; fieldHook(s, 'onMark'); }
  E.float(s.champ, `노림수 ${v}`, violet);
}
/** Spends every 노림수; returns how many. */
export function spendMark(s) { const n = mark(s); s.tiMark = 0; if (n) E.float(s.champ, `노림수 -${n}`, violet); return n; }
/** An ally strikes the enemy champion outside an attack, with the champion's strike and champHit hooks. */
function ambush(a, s) {
  const extra = s.P.strike ? s.P.strike(a, s.other.champ, s) : 0;
  E.strikeChamp(a); if (extra > 0) E.hitChamp(s.other, extra);
  if (s.P.champHit) s.P.champHit(a, s);
}
const friendly = (a) => a.per === '친근함';
ally('dti_a_peek', '덤불 정찰꾼', '격투가', 1, 1, 2, '친근함', '노림수 2 이상이면 공격력 +1', { ...V('a'), bonusAtk: (a, s) => (mark(s) >= 2 ? 1 : 0) });
ally('dti_a_purse', '줄타기 소매치기', '격투가', 2, 2, 1, '친근함', '적 챔피언을 치면 카드 1장 (턴에 한 번)', { ...V('a'),
  onChamp: (a, s) => { const t = E.state().turnId; if (a.pursed === t) return; a.pursed = t; E.draw(s, 1); } });
ally('dti_a_lookout', '망루지기', '중립', 3, 1, 5, '낯가림', '내가 노림수를 얻을 때마다 내 챔피언 체력 +1', { ...V('a'), onMark: (a, s) => E.healChamp(s, 1) });
ally('dti_a_knife', '그림자 칼잡이', '격투가', 4, 3, 3, '친근함', '소환 시 노림수 +1, 그 뒤 노림수 3 이상이면 적 챔피언을 바로 친다', { ...V('a'),
  onSummon: (a, s) => { gainMark(s, 1); if (mark(s) >= 3) ambush(a, s); } });
ally('dti_a_thief', '밤도둑 대장', '격투가', 5, 4, 4, '친근함', '소환 시 노림수를 모두 쓰고, 쓴 수만큼 +1/+1', { ...V('a'),
  onSummon: (a, s) => { const n = spendMark(s); if (n) E.buff(a, n, n); } });
ally('dti_a_boss', '골목 두목', '격투가', 6, 5, 5, '친근함', '내 다른 친근함 동료 공격력 +1, 노림수 5면 +2', { ...V('a'),
  aura: (me, o) => (o !== me && friendly(o) ? (mark(me.side) >= MARK.max ? 2 : 1) : 0) });

scroll('dti_a_target', '표적 지정', 1, '노림수 +1, 카드 1장', null, (c) => { gainMark(c.s, 1); E.draw(c.s, 1); }, { ...V('a'),
  ai: (s) => s.hand.length <= 8 });
scroll('dti_a_vital', '급소 찌르기', 2, '노림수를 모두 써서, 적 하나에 (쓴 수 + 1) 피해', 'enemyAny', (c) => { const n = spendMark(c.s); E.hit(c.t, n + 1); }, { ...V('a'), dmg: 2,
  ai: (s) => mark(s) >= MARK.max || (mark(s) >= 2 && s.other.field.some((o) => o.hp <= mark(s) + 1 && E.atkOf(o) >= 3)) || mark(s) + 1 >= s.other.champ.hp,
  aiPick: (s, st, pool) => (mark(s) + 1 >= s.other.champ.hp ? s.other.champ : byAtk(pool.filter((o) => !o.champ && o.hp <= mark(s) + 1 && E.atkOf(o) >= 3))[0] || s.other.champ) });
scroll('dti_a_vanish', '그림자 숨기', 2, '내 동료 하나 친근함이 된다. 노림수 3 이상이면 +2/+0도', 'myAlly', (c) => {
  c.t.per = '친근함'; E.float(c.t, '친근함', gold); if (mark(c.s) >= MARK.on) E.buff(c.t, 2, 0); }, { ...V('a'), kws: ['친근함'],
  pick: (o) => !friendly(o) && !DEFS[o.id].fused, ai: (s) => s.field.some((o) => !friendly(o) && E.atkOf(o) >= 2) });

const PASSIVE_A = '친근함 동료 공격력 +1. 친근함 동료가 적 챔피언을 치면 노림수 +1 (최대 5). 노림수 3 이상이면 친근함 동료가 적 챔피언을 칠 때 +1 피해';
const P_A = {
  atk: (a) => (friendly(a) ? 1 : 0),
  strike: (a, t, s) => (t.champ && friendly(a) && mark(s) >= MARK.on ? MARK.bonus : 0),
  champHit: (a, s) => { if (friendly(a)) gainMark(s, 1); },
  // 뒤통수 · 뒷골목 strike the champion outside an attack (no strike/champHit hook): the passive answers here
  played: (s, d, t) => { if ((d.id === 'ti_back' || d.id === 'alley') && t && !t.champ && friendly(t)) { if (mark(s) >= MARK.on) E.hitChamp(s.other, MARK.bonus); gainMark(s, 1); } },
};

// =============================================================================================
// β 감개 — 가속 덱
// =============================================================================================
/** 감개 tuning: how many winds make a snap, and the champion damage a snap deals. */
export const REEL = { snap: 3, dmg: 1 };
export const reel = (s) => s.tiReel || 0;
/** Winds 감개; every REEL.snap winds it snaps (적 챔피언 1 피해, then passive and card answers). */
export function wind(s, n = 1) {
  s.tiReel = reel(s) + n;
  if (s.tiReel < REEL.snap) { E.float(s.champ, `감개 ${s.tiReel}`, gold); return; }
  while (s.tiReel >= REEL.snap) { s.tiReel -= REEL.snap; snap(s); }
}
/** 감개가 풀린다 (also called directly by cards that snap it at any count). */
export function snap(s) {
  s.tiSnaps = (s.tiSnaps || 0) + 1; E.float(s.champ, '감개 풀림', gold); E.log(`${s.name}: 감개 풀림`);
  E.hitChamp(s.other, REEL.dmg);
  if (s.P.onSnap) s.P.onSnap(s);
  fieldHook(s, 'onSnap');
}
ally('dti_b_spool', '실패 소년', '중립', 1, 1, 1, '급함', '가속: 소환 시 감개 +1', { ...V('b'), kws: ['가속'], onSummon: (a, s) => { if (E.accel(s)) wind(s, 1); } });
ally('dti_b_runner', '사슬 주자', '격투가', 2, 2, 1, '급함', '감개가 풀릴 때마다 +1/+1', { ...V('b'), onSnap: (a) => E.buff(a, 1, 1) });
ally('dti_b_winder', '태엽 감개공', '격투가', 2, 1, 3, '차분함', '감개가 풀릴 때마다 카드 1장', { ...V('b'), onSnap: (a, s) => E.draw(s, 1) });
ally('dti_b_lash', '채찍 무희', '격투가', 3, 2, 3, '도전', '감개 2 이상이면 공격력 +2', { ...V('b'), bonusAtk: (a, s) => (reel(s) >= 2 ? 2 : 0) });
ally('dti_b_brake', '브레이크공', '중립', 3, 2, 4, '평범함', '소환 시 내 최대 의지 -1, 카드 1장', { ...V('b'), kws: ['가속'],
  onSummon: (a, s) => { s.maxWill = Math.max(1, s.maxWill - 1); E.float(s.champ, '최대 의지 -1', violet); E.draw(s, 1); } });
ally('dti_b_cyclone', '회오리 사슬꾼', '격투가', 5, 3, 4, '급함', '소환 시 감개가 풀린다', { ...V('b'), onSummon: (a, s) => snap(s) });

scroll('dti_b_wind', '되감기', 1, '감개 +1 (3이면 풀려 적 챔피언 1 피해), 카드 1장', null, (c) => { wind(c.s, 1); E.draw(c.s, 1); }, { ...V('b'),
  ai: (s) => s.hand.length <= 8 });
scroll('dti_b_tighten', '사슬 조이기', 1, '내 최대 의지 -1, 이번 턴 의지 +2', null, (c) => {
  c.s.maxWill = Math.max(1, c.s.maxWill - 1); c.s.will += 2; E.float(c.s.champ, '의지 +2', gold); }, { ...V('b'), kws: ['가속'],
  ai: (s, c) => s.maxWill >= 5 && s.maxWill <= 7 && s.hand.some((h) => h !== c && DEFS[h.id].cost >= 2) });
scroll('dti_b_flick', '사슬 튕기기', 2, '적 하나에 (감개 + 1) 피해, 그 뒤 감개가 풀린다', 'enemyAny', (c) => { E.hit(c.t, reel(c.s) + 1); snap(c.s); }, { ...V('b'), dmg: 2,
  aiPick: (s, st, pool) => byAtk(pool.filter((o) => !o.champ && o.hp <= reel(s) + 1 && E.atkOf(o) >= 2))[0] || s.other.champ });

const PASSIVE_B = '가속이 최대 의지 6까지 켜진다. 가속 동안 카드를 낼 때마다 감개 +1. 감개 3이면 풀려 적 챔피언 1 피해';
const P_B = {
  accelWill: 6,
  played: (s) => { if (E.accel(s)) wind(s, 1); },
};

// =============================================================================================
// γ 원한 — 향기 덱
// =============================================================================================
/** 원한 tuning: the count that breaks the shackle, and strike bonuses before/after it breaks. */
export const GRUDGE = { brk: 4, scent: 2, scentFree: 3, free: 1, spendCap: 5 };
export const grudge = (s) => s.tiGrudge || 0;
export function gainGrudge(s, n = 1) { s.tiGrudge = grudge(s) + n; E.float(s.champ, `원한 ${s.tiGrudge}`, '#d66'); }
ally('dti_g_captive', '사슬 묶인 포로', '중립', 1, 1, 2, '평범함', '쓰러지면 원한 +1', { ...V('g'), onDeath: (a, s) => gainGrudge(s, 1) });
ally('dti_g_martyr', '쇠사슬 방패꾼', '격투가', 2, 1, 4, '낯가림', '쓰러지면 원한 +1, 내 동료 하나 +1/+1', { ...V('g'),
  onDeath: (a, s) => { gainGrudge(s, 1); const o = byAtk(mine(s, (x) => x !== a && x.hp > 0))[0]; if (o) E.buff(o, 1, 1); } });
ally('dti_g_rebel', '족쇄 찬 반역자', '격투가', 3, 2, 4, '도전', '원한 4 이상이면 +2/+2', { ...V('g'), check: (a, s) => toggle(a, 'tiRebel', grudge(s) >= GRUDGE.brk, 2, 2) });
ally('dti_g_avenger', '복수귀', '격투가', 4, 3, 4, '평범함', '원한 1마다 공격력 +1 (최대 +4)', { ...V('g'), bonusAtk: (a, s) => Math.min(4, grudge(s)) });
ally('dti_g_lone', '홀로 선 검투사', '격투가', 5, 4, 6, '평범함', '향기: 받는 피해 -1', { ...V('g'), kws: ['향기'], armor: (a) => (E.scent(a.side) ? 1 : 0) });
ally('dti_g_breaker', '족쇄 파괴자', '격투가', 6, 5, 6, '도전', '소환 시 원한 +2. 향기면 적 동료 하나 3 피해', { ...V('g'), kws: ['향기'],
  onSummon: (a, s) => { const on = E.scent(s); gainGrudge(s, 2); if (!on) return; const t = E.killableFoe(s, 3) || E.bestFoeAlly(s); if (t) E.hitAlly(t, 3); } });

scroll('dti_g_grind', '이를 갈다', 1, '원한 +1. 향기면 카드 1장', null, (c) => { gainGrudge(c.s, 1); if (E.scent(c.s)) E.draw(c.s, 1); }, { ...V('g'), kws: ['향기'],
  ai: (s) => s.hand.length <= 8 });
scroll('dti_g_unchain', '사슬 끊기', 3, '원한을 모두 써서, 내 동료 하나 +X/+X (X = 쓴 수, 최대 5)', 'myAlly', (c) => {
  const n = grudge(c.s); c.s.tiGrudge = 0; const x = Math.min(GRUDGE.spendCap, n); if (n) E.float(c.s.champ, `원한 -${n}`, '#d66'); if (x) E.buff(c.t, x, x); }, { ...V('g'),
  // with 틸다 γ the AI keeps 원한 until the shackle breaks, then spends it
  ai: (s) => grudge(s) >= 3 && (!s.P.tiGrudge || s.tiBroken), aiPick: (s, st, pool) => byAtk(pool.filter((o) => o.per !== '낯가림'))[0] || pool[0] });
scroll('dti_g_stand', '배수진', 2, '원한 +1. 적 동료가 내 동료보다 많은 수만큼 카드 (최대 3)', null, (c) => {
  gainGrudge(c.s, 1); E.draw(c.s, Math.max(0, Math.min(3, c.s.other.field.length - c.s.field.length))); }, { ...V('g'), kws: ['향기'],
  ai: (s) => s.other.field.length - s.field.length >= 2 && s.hand.length <= 7 });

const PASSIVE_G = '향기면 내 동료가 공격할 때 +2 피해. 내 동료가 쓰러지거나 향기인 채 내 턴이 시작되면 원한 +1. 원한 4가 되면 족쇄가 끊긴다 (한 번): 이후 향기가 아니어도 +1 피해, 향기면 +3';
const P_G = {
  tiGrudge: true,
  strike: (a, t, s) => (E.scent(s) ? (s.tiBroken ? GRUDGE.scentFree : GRUDGE.scent) : (s.tiBroken ? GRUDGE.free : 0)),
  removed: (s, a) => { if (a.side === s) gainGrudge(s, 1); },
  turnStart: (s) => { if (E.scent(s)) gainGrudge(s, 1); },
  check: (s) => { if (!s.tiBroken && grudge(s) >= GRUDGE.brk) { s.tiBroken = true; E.float(s.champ, '족쇄가 끊겼다', '#d66'); E.log(`${s.name}: 족쇄가 끊겼다`); } },
};

// =============================================================================================
// 일반 연타 — 도전 입문 덱
// =============================================================================================
/** 연타 tuning: the attack from which strikes deal +1, and the one that hits the champion. */
export const COMBO = { from: 3, burst: 6, burstDmg: 2 };
/** This turn's 연타 (0 on a turn where nobody has attacked yet). */
export const combo = (s) => (s.tiComboT === E.state().turnId ? s.tiCombo : 0);
/** Adds n to this turn's 연타; the champion's onCombo answers each step. */
export function bump(s, n = 1) {
  for (let i = 0; i < n; i++) { const v = combo(s) + 1; s.tiCombo = v; s.tiComboT = E.state().turnId; if (s.P.onCombo) s.P.onCombo(s, v); }
  E.float(s.champ, `${combo(s)}연타`, gold);
}
// without 틸다 일반's passive these allies count their own attacks, so the 연타 cards still work
const selfCount = (a) => { if (!a.side.P.tiCombo) bump(a.side, 1); return 0; };
const challenger = (o) => o.per === '도전' || (o.pers || []).includes('도전');
ally('dti_n_pup', '견습 사슬꾼', '격투가', 1, 1, 2, '도전', '', { ...V('n'), strike: selfCount });
ally('dti_n_jab', '잽 연습생', '격투가', 2, 2, 2, '도전', '3연타째부터 이 동료 공격 +1 피해', { ...V('n'), strike: (a) => { selfCount(a); return combo(a.side) >= 3 ? 1 : 0; } });
ally('dti_n_bell', '공 울리는 심판', '중립', 3, 2, 3, '평범함', '소환 시 내 도전 동료 하나 이번 턴 공격 1번 더', { ...V('n'), tgt: 'myAlly', strike: selfCount,
  pick: (o) => challenger(o), aiPick: (s, st, pool) => byAtk(pool.filter((o) => o.born !== E.state().turnId))[0] || null,
  onSummon: (a, s, t) => { if (!t || t === a) return; t.atkTurn = 3; E.float(t, '1번 더', gold); } });
ally('dti_n_coach', '사슬 코치', '격투가', 3, 2, 3, '꼼꼼함', '내 턴 끝: 이번 턴 4연타 이상이면 카드 1장', { ...V('n'), strike: selfCount,
  endTurn: (a, s) => { if (combo(s) >= 4) E.draw(s, 1); } });
ally('dti_n_twin', '쌍사슬 투사', '격투가', 4, 3, 4, '도전', '이번 턴 5연타 이상이면 3번 공격', { ...V('n'), strike: selfCount, attacks: (a, s) => (combo(s) >= 5 ? 3 : 1) });
ally('dti_n_king', '사슬 투기왕', '격투가', 7, 5, 6, '도전', '이번 턴 연타 1마다 공격력 +1 (최대 +4)', { ...V('n'), strike: selfCount, bonusAtk: (a, s) => Math.min(4, combo(s)) });

scroll('dti_n_rally', '몰아치기', 2, '이번 턴 연타 +2, 카드 1장', null, (c) => { bump(c.s, 2); E.draw(c.s, 1); }, { ...V('n'),
  ai: (s) => s.field.filter((o) => o.per !== '낯가림' && o.born !== E.state().turnId).length >= 2 });
scroll('dti_n_volley', '사슬 연격', 3, '적 하나에 1 피해를 이번 턴 연타 수만큼 (최대 6)', 'enemyAny', (c) => {
  const n = Math.min(6, combo(c.s)); for (let i = 0; i < n; i++) { if (!c.t.champ && c.t.hp <= 0) break; E.hit(c.t, 1); } }, { ...V('n'), dmg: 3,
  ai: (s) => combo(s) >= 3, aiPick: (s, st, pool) => byAtk(pool.filter((o) => !o.champ && o.hp <= Math.min(6, combo(s)) && E.atkOf(o) >= 3))[0] || s.other.champ });
scroll('dti_n_coil', '사슬 감기', 2, '내 동료 하나 도전이 되고 +0/+1', 'myAlly', (c) => { c.t.per = '도전'; E.buff(c.t, 0, 1); E.float(c.t, '도전', gold); }, { ...V('n'), kws: ['도전'],
  pick: (o) => !challenger(o) && !DEFS[o.id].fused, ai: (s) => s.field.some((o) => !challenger(o) && E.atkOf(o) >= 2) });

const PASSIVE_N = '도전 동료 체력 +1. 내 턴에 내 동료가 공격할 때마다 연타 +1 (턴마다 0부터). 3연타째부터 공격 +1 피해, 6연타째에 적 챔피언 2 피해';
const P_N = {
  tiCombo: true,
  summoned: (a) => { if (a.per === '도전') { a.hp += 1; a.max += 1; } },
  handHp: (d) => (d.per === '도전' ? 1 : 0),
  strike: (a, t, s) => { bump(s, 1); return combo(s) >= COMBO.from ? 1 : 0; },
  onCombo: (s, v) => { if (v === COMBO.burst) { E.float(s.other.champ, '연타!', gold); E.hitChamp(s.other, COMBO.burstDmg); } },
};

// ---- combo overrides -------------------------------------------------------------------------
const wantOf = (k, map) => (d) => (d.deck === `tilda.${k}` ? (map[d.id] || 3) : 0);
/** Combo overrides merged over src/duel/champions.js (keys a, b, g, n). */
export const COMBOS = {
  a: { passive: PASSIVE_A, P: P_A, rule: '친근함 동료 6장 이상', check: perAtLeast('친근함', 6),
    focus: focusOf('a', (d) => (d.per === '친근함' ? 3 : 0)), want: wantOf('a', { dti_a_boss: 2 }) },
  b: { passive: PASSIVE_B, P: P_B, hp: 20,
    focus: focusOf('b', (d) => (d.aggroDraw ? 4 : !isAlly(d) ? (d.dmg ? 2 : 0) : d.cost <= 2 ? 2 : d.cost >= 6 ? -99 : 0)), want: wantOf('b', {}) },
  g: { passive: PASSIVE_G, P: P_G, hp: 31, rule: '동료 최대 16장', alliesMax: 16, check: alliesMax(16),
    focus: focusOf('g', (d) => (has(d, '향기') ? 3 : d.kind === 'scroll' ? 1 : 0)),
    want: wantOf('g', { dti_g_captive: 2, dti_g_martyr: 2, dti_g_avenger: 2, dti_g_breaker: 2 }) },
  n: { passive: PASSIVE_N, P: P_N, hp: 27, rule: '도전 동료 6장 이상, 동료 최대 18장', alliesMax: 18, check: both(perAtLeast('도전', 6), alliesMax(18)),
    focus: focusOf('n', (d) => (d.per === '도전' ? 2 : 0)), want: wantOf('n', { dti_n_bell: 2, dti_n_coach: 2, dti_n_king: 2 }) },
};
