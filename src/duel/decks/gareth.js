// Dedicated deck cards for 가레스 (design/gdd/duel-deck-gareth.md): per combo 6 allies + 3 scrolls,
// and the combo overrides that drive each deck's engine. Each deck keeps a counter on its side:
//   α 기세 (s.grA)  — 내 동료가 적 챔피언을 칠 때 쌓이고, 급함 동료 공격력 문턱 · 피해로 쓴다
//   β 투지 (s.grB)  — 내 챔피언이 잃은 체력만큼 쌓이고, 10이면 각성, 카드가 회복·피해로 쓴다
//   γ 서임 (s.grG)  — 융합할 때마다 쌓이고, 융합 동료 강화 · 공짜 융합 문턱
//   일반 연습 (s.grN) — [따라 하기] 카드를 쓸 때마다 쌓이고, 따라 한 동료 강화 · 급함 전체 강화로 쓴다
// The cards are not deck-locked (any 기사 champion may take them); the counters work without the
// passive too, the passive only adds the thresholds.
import { E, DEFS, FUSIONS, ally, scroll } from '../cards.js';
import { KNIGHT_FUSIONS } from '../cards-more.js';

// ---- 튜닝값 (design/gdd/duel-deck-gareth.md 공식·튜닝값) -----------------------------------
/** Every number the four engines read. */
export const GR_TUNE = {
  a: { cap: 10, aura1: 3, aura2: 7, twin: 5, captainCost: 3, captainAtk: 2, breachCost: 3, breach: 2, breachUp: 4, chargeCap: 6 },
  b: { cap: 10, wake: 8, wakeAt: 2, wakeHp: 2, blood: 5, bloodAtk: 2, vowCost: 2, avengerCost: 4, avengerHit: 2, paybackCap: 6, riseCost: 6, riseHeal: 6, riseLow: 2 },
  g: { buffAt: 2, freeAt: 3, marshal: 2, marshalUp: 3, accolade: 2 },
  n: { cap: 5, bonusAt: 3, mimicCap: 4, copyBase: 2, copyCap: 5, graduateCap: 3, rivalAt: 3 },
};
const T = GR_TUNE;
const V = (k, x = {}) => ({ set: 'v2', cls: '기사', deck: `gareth.${k}`, ...x });
const gold = '#e3c26b', dim = '#c9a';
const mine = (s, f = () => true) => E.allies(s).filter(f);
const isAlly = (d) => d.kind === 'ally';
const hasty = (a) => a.per === '급함' || (a.pers || []).includes('급함') || (a.tpers || []).includes('급함') || !!a.haste;
/** A side counter: add (capped, shown over my champion), read and spend. */
const ctr = (key, label, cap) => ({
  get: (s) => s[key] || 0,
  add(s, n) { const v = Math.min(cap(), (s[key] || 0) + n); if (v === (s[key] || 0)) return; s[key] = v; E.float(s.champ, `${label} ${v}`, gold); },
  spend(s, n) { const v = Math.min(s[key] || 0, n); if (v <= 0) return 0; s[key] -= v; E.float(s.champ, `${label} -${v}`, dim); return v; },
});

// =============================================================================================
// α 견습 기사복 — 기세 덱: 적 챔피언을 칠수록 쌓이는 기세, 문턱마다 급함이 세지고, 다 쓰면 마무리
// =============================================================================================
const MO = ctr('grA', '기세', () => T.a.cap);
ally('dgr_a_bugle', '나팔수 소년', '중립', 1, 1, 1, '급함', '등장: 기세 +1', V('a', { onSummon: (a, s) => MO.add(s, 1) }));
ally('dgr_a_lancer', '어린 창기병', '검사', 2, 2, 2, '급함', '적 챔피언을 치면 기세 +1 더', V('a', { onChamp: (a, s) => MO.add(s, 1) }));
ally('dgr_a_herald', '깃발 전령', '중립', 2, 2, 1, '급함', `등장: 기세 ${T.a.aura1} 이상이면 카드 1장`, V('a', { onSummon: (a, s) => { if (MO.get(s) >= T.a.aura1) E.draw(s, 1); } }));
ally('dgr_a_squire', '돌격 종자', '검사', 3, 3, 2, '급함', '쓰러지면 기세 +2', V('a', { onDeath: (a, s) => MO.add(s, 2) }));
ally('dgr_a_twin', '쌍칼 견습생', '검사', 3, 2, 3, '급함', `기세 ${T.a.twin} 이상이면 한 턴에 2번 공격`, V('a', { attacks: (a, s) => (MO.get(s) >= T.a.twin ? 2 : 1) }));
ally('dgr_a_captain', '견습 대장', '기사', 4, 3, 3, '급함', `등장: 기세 ${T.a.captainCost}을 써서 내 다른 급함 동료 전체 이번 턴 +${T.a.captainAtk}/+0`, V('a', {
  onSummon: (a, s) => { if (MO.get(s) < T.a.captainCost) return; MO.spend(s, T.a.captainCost); mine(s, (o) => o !== a && hasty(o)).forEach((o) => E.tmpBuff(o, T.a.captainAtk)); } }));
scroll('dgr_a_shout', '돌격 함성', 1, '카드 1장, 기세 +1', null, (c) => { E.draw(c.s, 1); MO.add(c.s, 1); }, V('a', { ai: (s) => s.hand.length <= 8 }));
const breach = (c) => { const up = MO.get(c.s) >= T.a.breachCost; if (up) MO.spend(c.s, T.a.breachCost); E.hitChamp(c.s.other, up ? T.a.breachUp : T.a.breach); };
scroll('dgr_a_breach', '돌파', 2, `적 챔피언 ${T.a.breach} 피해. 기세 ${T.a.breachCost}을 쓸 수 있으면 써서 대신 ${T.a.breachUp} 피해`, null, breach, V('a', {
  ai: (s) => MO.get(s) >= T.a.breachCost + T.a.aura1 || s.other.champ.hp <= (MO.get(s) >= T.a.breachCost ? T.a.breachUp : T.a.breach) }));
const charge = (c) => { const n = MO.spend(c.s, Math.min(MO.get(c.s), T.a.chargeCap)); E.hitChamp(c.s.other, n); };
scroll('dgr_a_charge', '마지막 돌격', 5, `기세를 모두 써서 쓴 만큼 적 챔피언 피해 (최대 ${T.a.chargeCap})`, null, charge, V('a', {
  ai: (s) => MO.get(s) >= Math.min(s.other.champ.hp, T.a.chargeCap) }));
const ALPHA = {
  hp: 15,
  passive: `급함 동료는 소환된 턴에도 적 챔피언을 칠 수 있다. 내 동료가 적 챔피언을 칠 때마다 기세 +1 (최대 ${T.a.cap}). 기세 ${T.a.aura1} 이상이면 급함 동료 공격력 +1, ${T.a.aura2} 이상이면 +2`,
  P: { bornChamp: (a) => a.per === '급함', champHit: (a, s) => MO.add(s, 1),
    atk: (a, s) => (!hasty(a) ? 0 : MO.get(s) >= T.a.aura2 ? 2 : MO.get(s) >= T.a.aura1 ? 1 : 0) },
  focus: (d) => (d.deck === 'gareth.a' ? 5 : d.deck ? -99 : d.aggroDraw ? 4 : isAlly(d) && d.cost > 4 ? -99 : d.per === '급함' ? 3 : 0),
  want: (d) => (d.deck === 'gareth.a' && isAlly(d) ? (d.cost >= 3 ? 2 : 3) : 0),
};

// =============================================================================================
// β 형님의 반지 — 투지 덱: 잃은 체력이 투지가 되고, 10이면 각성, 투지를 회복·피해·강화로 바꾼다
// =============================================================================================
const GR = ctr('grB', '투지', () => T.b.cap);
const swords = (s) => mine(s, (o) => o.tribe === '검사');
ally('dgr_b_scar', '흉터 견습생', '검사', 1, 2, 2, '급함', '등장: 내 챔피언 1 피해', V('b', { onSummon: (a, s) => E.hitChamp(s, 1) }));
ally('dgr_b_shield', '피투성이 방패수', '검사', 3, 1, 6, '낯가림', '피해를 받을 때마다 투지 +1', V('b', { onHurt: (a) => GR.add(a.side, 1) }));
ally('dgr_b_blood', '피 맛 본 검사', '검사', 3, 3, 3, '평범함', `투지 ${T.b.blood} 이상이면 공격력 +${T.b.bloodAtk}`, V('b', { bonusAtk: (a, s) => (GR.get(s) >= T.b.blood ? T.b.bloodAtk : 0) }));
ally('dgr_b_vow', '복수의 서약자', '검사', 4, 3, 4, '꼼꼼함', `내 턴 끝: 투지 ${T.b.vowCost}를 써서 +1/+1`, V('b', {
  endTurn: (a, s) => { if (GR.get(s) >= T.b.vowCost) { GR.spend(s, T.b.vowCost); E.buff(a, 1, 1); } } }));
ally('dgr_b_berserk', '광전사 견습', '검사', 5, 4, 4, '평범함', '등장: 투지를 모두 써서 쓴 투지 2마다 +1/+1', V('b', {
  onSummon: (a, s) => { const n = Math.floor(GR.get(s) / 2); if (n) { GR.spend(s, n * 2); E.buff(a, n, n); } } }));
ally('dgr_b_avenger', '복수귀 견습', '검사', 6, 5, 5, '급함', `등장: 투지 ${T.b.avengerCost}를 쓸 수 있으면 써서 적 동료 전체 ${T.b.avengerHit} 피해`, V('b', {
  onSummon: (a, s) => { if (GR.get(s) < T.b.avengerCost || !E.foeAllies(s).length) return; GR.spend(s, T.b.avengerCost); E.foeAllies(s).forEach((t) => E.hitAlly(t, T.b.avengerHit)); } }));
scroll('dgr_b_oath', '피의 맹세', 0, '내 챔피언 2 피해, 내 검사 동료 하나 이번 턴 +2/+0', 'myAlly', (c) => { E.hitChamp(c.s, 2); E.tmpBuff(c.t, 2); }, V('b', {
  pick: (o) => o.tribe === '검사', ai: (s) => s.champ.hp > 8 && swords(s).some((o) => o.used === 0 && !o.frozen && o.per !== '낯가림' && o.born !== E.state().turnId),
  aiPick: (s, st, pool) => pool.filter((o) => o.used === 0 && o.per !== '낯가림').sort((p, q) => E.atkOf(q) - E.atkOf(p))[0] }));
const payback = (c) => { const n = GR.spend(c.s, Math.min(GR.get(c.s), T.b.paybackCap)); E.hit(c.t, n); };
scroll('dgr_b_payback', '되갚기', 2, `투지를 모두 써서 적 하나에 쓴 만큼 피해 (최대 ${T.b.paybackCap})`, 'enemyAny', payback, V('b', {
  ai: (s) => GR.get(s) >= 4 || (GR.get(s) >= 2 && s.other.champ.hp <= GR.get(s)),
  aiPick: (s, st, pool) => { const n = Math.min(GR.get(s), T.b.paybackCap); if (s.other.champ.hp <= n) return s.other.champ;
    return pool.filter((o) => !o.champ && o.hp <= n).sort((p, q) => E.atkOf(q) - E.atkOf(p))[0] || s.other.champ; } }));
const rise = (c) => { if (GR.get(c.s) >= T.b.riseCost) { GR.spend(c.s, T.b.riseCost); E.healChamp(c.s, T.b.riseHeal); E.draw(c.s, 2); } else E.healChamp(c.s, T.b.riseLow); };
scroll('dgr_b_rise', '재기', 3, `투지 ${T.b.riseCost}을 쓸 수 있으면 써서 내 챔피언 체력 +${T.b.riseHeal}, 카드 2장. 아니면 체력 +${T.b.riseLow}`, null, rise, V('b', {
  heal: true, ai: (s) => (GR.get(s) >= T.b.riseCost && s.champ.hp <= s.champ.max - 4) || s.champ.hp <= 6 }));
const BETA = {
  passive: `광폭이면 내 검사 동료 도전. 내 챔피언이 잃은 체력 1마다 투지 +1 (최대 ${T.b.cap}). 내 턴 시작에 투지가 ${T.b.wake} 이상이면 모두 써서 내 검사 동료 전체 +${T.b.wakeAt}/+${T.b.wakeHp} (각성)`,
  P: { attacks: (a, s) => (E.rage(s) && a.tribe === '검사' ? 2 : 1),
    duelStart: (s) => { s.grBhp = s.champ.hp; },
    check: (s) => { const hp = s.champ.hp; if (s.grBhp === undefined) s.grBhp = hp; if (hp < s.grBhp) GR.add(s, s.grBhp - hp); s.grBhp = hp; },
    turnStart: (s) => { if (GR.get(s) < T.b.wake) return; GR.spend(s, GR.get(s)); E.log(`${s.name}: 각성`); swords(s).forEach((o) => E.buff(o, T.b.wakeAt, T.b.wakeHp)); } },
  focus: (d) => (d.deck === 'gareth.b' ? 5 : d.deck ? -99 : d.tribe === '검사' ? 3 : (d.kws || []).includes('광폭') ? 2 : 0),
  want: (d) => (d.deck === 'gareth.b' && isAlly(d) ? (d.cost >= 5 ? 2 : 3) : 0),
};

// =============================================================================================
// γ 존경의 휘장 — 서임 덱: 새 기사단 융합 둘, 교범으로 짝을 만들고, 융합할수록 서임이 쌓인다
// =============================================================================================
const SE = ctr('grG', '서임', () => 99);
ally('dgr_g_squire', '견습 종자 톰', '기사', 1, 1, 3, '평범함', '기사단 융합: 교관 기사 노엘 → 서임받은 톰', V('g', { knightFuse: true }));
ally('dgr_g_bearer', '방패잡이 견습생', '기사', 2, 1, 4, '낯가림', '기사단 융합: 돌격 창병 → 창방패 기사', V('g', { knightFuse: true }));
ally('dgr_g_lancer', '돌격 창병', '검사', 3, 3, 2, '급함', '기사단 융합: 방패잡이 견습생 → 창방패 기사', V('g', { knightFuse: true }));
ally('dgr_g_mentor', '교관 기사 노엘', '기사', 4, 3, 4, '꼼꼼함', '기사단 융합: 견습 종자 톰 → 서임받은 톰', V('g', { knightFuse: true }));
const herald = (a, s) => E.tutor(s, (d) => d.knightFuse, SE.get(s) >= T.g.buffAt ? 2 : 1);
ally('dgr_g_herald', '서임 전령', '기사', 2, 2, 3, '평범함', `등장: 덱에서 기사단 융합 소재 1장을 패에 (서임 ${T.g.buffAt} 이상이면 2장)`, V('g', { onSummon: herald }));
ally('dgr_g_marshal', '기사단장 아그라', '기사', 6, 4, 6, '평범함', `등장: 내 융합 동료 전체 +${T.g.marshal}/+${T.g.marshal} (서임 ${T.g.freeAt} 이상이면 +${T.g.marshalUp}/+${T.g.marshalUp})`, V('g', {
  onSummon: (a, s) => { const n = SE.get(s) >= T.g.freeAt ? T.g.marshalUp : T.g.marshal; mine(s, (o) => o.fused).forEach((o) => E.buff(o, n, n)); } }));
// 융합 결과 (덱에 넣는 카드가 아님)
ally('dgr_g_f_grad', '서임받은 톰', '기사', 0, 6, 6, '도전', '등장: 서임 +1', { fused: true, cls: '기사', onSummon: (a, s) => SE.add(s, 1) });
ally('dgr_g_f_lance', '창방패 기사', '기사', 0, 5, 7, '급함', '등장: 적 동료 하나 3 피해', { fused: true, cls: '기사',
  onSummon: (a, s) => { const t = E.killableFoe(s, 3) || E.bestFoeAlly(s); if (t) E.hitAlly(t, 3); } });
/** The two new 기사단 fusions (sorted ids joined by +). */
export const GARETH_FUSIONS = { 'dgr_g_mentor+dgr_g_squire': 'dgr_g_f_grad', 'dgr_g_bearer+dgr_g_lancer': 'dgr_g_f_lance' };
const fuseMap = (s) => ({ ...FUSIONS, ...(s.P.fusions || {}) });
/** The id t would need to be to pair with another ally of mine, or null. */
function partnerFor(s, t) {
  if (t.fused) return null;
  const m = fuseMap(s);
  for (const o of s.field) {
    if (o === t) continue;
    const oid = o.fuseAs || o.id;
    for (const k of Object.keys(m)) { const [p, q] = k.split('+'); if (p === oid) return q; if (q === oid) return p; }
  }
  return null;
}
scroll('dgr_g_manual', '기사단 교범', 1, '내 동료 하나가 이번 턴 다른 내 동료의 융합 짝으로 셈', 'myAlly', (c) => {
  const id = partnerFor(c.s, c.t); if (!id) return; c.t.fuseAs = id; E.float(c.t, '⚙', gold); }, V('g', { kws: ['융합'],
  pick: (o, s) => !!partnerFor(s, o), ai: (s) => !s.fused && !E.fusePairs(s).length && s.will >= 2,
  aiPick: (s, st, pool) => pool.slice().sort((p, q) => E.atkOf(p) + p.hp - E.atkOf(q) - q.hp)[0] }));
scroll('dgr_g_reform', '재편성', 2, `이번 턴 이미 융합했어도 한 번 더 융합할 수 있다. 서임 ${T.g.buffAt} 이상이면 카드 1장`, null, (c) => {
  c.s.fused = false; if (SE.get(c.s) >= T.g.buffAt) E.draw(c.s, 1); }, V('g', { kws: ['융합'], ai: (s) => s.fused && E.fusePairs(s).length > 0 }));
scroll('dgr_g_accolade', '서임식', 3, `내 융합 동료 하나 +${T.g.accolade}/+${T.g.accolade}, 서임 +1`, 'myFused', (c) => { E.buff(c.t, T.g.accolade, T.g.accolade); SE.add(c.s, 1); }, V('g', { kws: ['융합'] }));
const GAMMA = {
  hp: 28,
  passive: `기사·검사 동료도 융합 소재가 된다 (기사단 융합). 융합할 때마다 서임 +1, 융합 동료 +1/+1로 등장 (서임 ${T.g.buffAt} 이상이면 +2/+2), ${T.g.freeAt} 이상이면 융합에 의지가 들지 않는다`,
  P: { fusions: { ...KNIGHT_FUSIONS, ...GARETH_FUSIONS },
    fused: (r, s) => { SE.add(s, 1); const n = SE.get(s) >= T.g.buffAt ? 2 : 1; E.buff(r, n, n); },
    check: (s) => { if (SE.get(s) >= T.g.freeAt) s.fuseFree = true; } },
  focus: (d) => (d.deck === 'gareth.g' ? 5 : d.deck ? -99 : d.knightFuse ? 4 : 0),
  want: (d) => (d.deck === 'gareth.g' && isAlly(d) ? (d.id === 'dgr_g_marshal' || d.id === 'dgr_g_herald' ? 2 : 3) : d.knightFuse ? 2 : 0),
};

// =============================================================================================
// 일반 조합 — 따라 하기 덱: 본보기(가장 최근에 나온 내 동료)를 흉내 내며 연습을 쌓고, 연습을 급함 전체에 쓴다
// =============================================================================================
const PR = ctr('grN', '연습', () => T.n.cap);
/** 본보기: my most recent ally on the field other than self (no tokens, no fusion results). */
const modelOf = (s, self) => mine(s, (o) => o !== self && !DEFS[o.id].token && !o.fused).sort((p, q) => q.uid - p.uid)[0] || null;
/** One [따라 하기]: the passive counts it (and may buff what copied). */
const practice = (s, a) => { if (s.P.mimic) s.P.mimic(s, a); };
/** A copy token shaped like the model. */
function copyOf(s, m, at, hp) {
  const a = E.summon(s, 'dgr_n_copy'); if (!a) return null;
  a.name = `${m.name} 흉내`; a.per = m.per; a.pers = m.pers ? m.pers.slice() : null; a.tribe = m.tribe; a.atk = at; a.hp = hp; a.max = hp;
  return a;
}
ally('dgr_n_copy', '흉내쟁이', '중립', 0, 1, 1, '급함', '본보기를 따라 한 모습', { token: true, cls: '기사' });
ally('dgr_n_rival', '라이벌 견습생', '검사', 1, 2, 1, '급함', `연습 ${T.n.rivalAt} 이상이면 공격력 +1`, V('n', { bonusAtk: (a, s) => (PR.get(s) >= T.n.rivalAt ? 1 : 0) }));
ally('dgr_n_mimic', '따라쟁이 견습생', '중립', 2, 1, 1, '급함', `등장: 본보기의 공격력·체력이 된다 (최대 ${T.n.mimicCap}/${T.n.mimicCap}) [따라 하기]`, V('n', { mimic: true,
  onSummon: (a, s) => { const m = modelOf(s, a); if (!m) return; a.atk = Math.max(a.atk, Math.min(T.n.mimicCap, m.atk)); a.hp = a.max = Math.max(a.hp, Math.min(T.n.mimicCap, m.hp)); E.float(a, '따라 하기', gold); practice(s, a); } }));
ally('dgr_n_kid', '꼬마 기사 지망생', '중립', 2, 2, 2, '급함', `쓰러지면 본보기를 따라 한 ${T.n.copyBase}/${T.n.copyBase} 흉내쟁이 소환 [따라 하기]`, V('n', { mimic: true,
  onDeath: (a, s) => { const m = modelOf(s, a); if (!m) return; const c = copyOf(s, m, T.n.copyBase, T.n.copyBase); if (c) practice(s, c); } }));
ally('dgr_n_shadow', '그림자 연습생', '검사', 3, 2, 3, '평범함', '등장: 본보기와 같은 성격이 되고 +1/+1 [따라 하기]', V('n', { mimic: true,
  onSummon: (a, s) => { const m = modelOf(s, a); if (!m) return; a.per = m.per; E.buff(a, 1, 1); practice(s, a); } }));
ally('dgr_n_echo', '메아리 종자', '기사', 4, 3, 3, '평범함', '등장: 본보기의 등장 효과를 한 번 더 발동 (없거나 [따라 하기] 카드면 이 동료 +1/+1) [따라 하기]', V('n', { mimic: true,
  onSummon: (a, s) => { const m = modelOf(s, a); if (!m) return; const f = !DEFS[m.id].mimic && DEFS[m.id].onSummon; if (f) f(m, s, null); else E.buff(a, 1, 1); practice(s, a); } }));
const COPY_PERS = ['급함', '도전', '차분함', '꼼꼼함'];
ally('dgr_n_brother', '형님의 그림자', '기사', 5, 4, 5, '급함', '등장: 내 다른 동료 전체가 이번 턴 본보기의 성격(급함·도전·차분함·꼼꼼함)을 얻는다 [따라 하기]', V('n', { mimic: true,
  onSummon: (a, s) => { const m = modelOf(s, a); if (!m) return; const ps = [m.per, ...(m.pers || [])].filter((p) => COPY_PERS.includes(p));
    if (ps.length) mine(s, (o) => o !== a).forEach((o) => E.tmpPers(o, ps.slice())); practice(s, a); } }));
scroll('dgr_n_watch', '어깨너머 배우기', 1, '카드 1장, 연습 +1', null, (c) => { E.draw(c.s, 1); practice(c.s, null); }, V('n', { ai: (s) => s.hand.length <= 8 }));
const copyScroll = (c) => { const m = modelOf(c.s, null); if (!m) return; const up = PR.get(c.s) >= T.n.bonusAt;
  const a = copyOf(c.s, m, up ? Math.min(T.n.copyCap, m.atk) : T.n.copyBase, up ? Math.min(T.n.copyCap, m.max) : T.n.copyBase); if (a) practice(c.s, a); };
scroll('dgr_n_copy', '똑같이!', 3, `본보기를 따라 한 흉내쟁이 소환: 성격이 같고 ${T.n.copyBase}/${T.n.copyBase} (연습 ${T.n.bonusAt} 이상이면 본보기 숫자, 최대 ${T.n.copyCap}/${T.n.copyCap}) [따라 하기]`, null, copyScroll, V('n', {
  ai: (s) => !!modelOf(s, null) && s.field.length < E.tune('field_slots') }));
const graduate = (c) => { const n = PR.spend(c.s, Math.min(PR.get(c.s), T.n.graduateCap)); if (n) mine(c.s, hasty).forEach((o) => E.buff(o, n, 0)); };
scroll('dgr_n_graduate', '형님처럼!', 4, `연습을 최대 ${T.n.graduateCap} 써서 내 급함 동료 전체 +쓴 만큼/+0`, null, graduate, V('n', {
  ai: (s) => PR.get(s) >= 2 && mine(s, hasty).length >= 2 }));
const NORMAL = {
  passive: `급함 동료의 첫 공격 +1 피해. [따라 하기]를 할 때마다 연습 +1 (최대 ${T.n.cap}). 연습 ${T.n.bonusAt} 이상이면 따라 한 동료 +1/+1`,
  P: { strike: (a) => (a.used === 0 && hasty(a) ? 1 : 0),
    mimic: (s, a) => { PR.add(s, 1); if (a && PR.get(s) >= T.n.bonusAt) E.buff(a, 1, 1); } },
  rule: '급함 동료 6장 이상, 동료 최대 18장',
  focus: (d) => (d.deck === 'gareth.n' ? 5 : d.deck ? -99 : d.per === '급함' ? 2 : 0),
  want: (d) => (d.deck === 'gareth.n' && isAlly(d) ? ({ dgr_n_rival: 3, dgr_n_mimic: 3 }[d.id] || 2) : 0),
};

/** Combo overrides merged over src/duel/champions.js (keys a, b, g, n). */
export const COMBOS = { a: ALPHA, b: BETA, g: GAMMA, n: NORMAL };
