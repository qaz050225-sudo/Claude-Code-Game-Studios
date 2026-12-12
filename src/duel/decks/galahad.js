// Dedicated deck cards for 갤러해드 (design/gdd/duel-deck-galahad.md): per combo 6 allies + 3 scrolls,
// and the combo overrides that drive each deck's engine.
//   α 이슬: 회복하면 이슬 (향기면 2배) → 이슬 3 이상이면 내 동료 피해 -1, 카드가 이슬을 써서 통제·뽑기
//   β 빛:   회복할 때마다 빛 → 빛 3에서 터져 적 챔피언과 적 동료를 친다 (상처 입은 채 시작)
//   γ 성배: 비용 5 이상 카드를 낼 때마다 성배 → 성배 3이면 '성배의 기사'를 패에 (한 번)
//   일반 환대: 친근함 동료를 소환할 때마다 환대 → 3·4·6 문턱마다 효과가 늘고 6이면 모든 동료가 친근함
// The cards are cls 사제, so any 사제 champion may use them; their text works on its own and the
// counters (이슬·빛·성배·환대) live on the side object (s.glDew, s.glLight, s.glGrail, s.glHosp).
import { E, DEFS, ally, scroll } from '../cards.js';

/** Tuning knobs (design/gdd/duel-deck-galahad.md 공식·튜닝값). Texts below are built from these. */
export const GL = {
  dewMax: 8, dewArmorAt: 3, endHeal: 2, endHealScent: 3, // α
  lightBurst: 3, burstChamp: 5, burstAlly: 1, woundStart: 4, // β
  grailCost: 5, grailNeed: 3, // γ
  hospAtk: 3, hospHeal: 4, hospAll: 6, // 일반
};

const V = (k) => ({ set: 'v2', cls: '사제', deck: `galahad.${k}` });
const isAlly = (d) => d.kind === 'ally';
const has = (d, kw) => (d.kws || []).includes(kw);
const mine = (s, f = () => true) => E.allies(s).filter(f);
const friendly = (s) => mine(s, (o) => o.per === '친근함');
const byAtk = (arr) => arr.slice().sort((p, q) => E.atkOf(q) - E.atkOf(p));
const hurt = (s) => s.champ.hp < s.champ.max;
const gold = '#e3c26b';

/** Adds n to a side counter (capped), shows it; returns the new value. */
function gain(s, key, n, max, label, color) {
  const was = s[key] || 0, v = Math.min(max, was + n);
  s[key] = v;
  if (v !== was) E.float(s.champ, `${label} ${v}`, color);
  return v;
}
/** Spends n of a counter if there is that much; returns whether it did. */
function spend(s, key, n, label, color) {
  if ((s[key] || 0) < n) return false;
  s[key] -= n; E.float(s.champ, `${label} -${n}`, color);
  return true;
}
/** Takes the whole counter; returns how much there was. */
function spendAll(s, key, label, color) {
  const v = s[key] || 0; if (!v) return 0;
  s[key] = 0; E.float(s.champ, `${label} -${v}`, color);
  return v;
}
const DEW = '#9fd3e8', LIGHT = '#ffe08a', GRAIL = '#e3c26b', HOSP = '#f2a7b8';
const addDew = (s, n) => gain(s, 'glDew', n, GL.dewMax, '이슬', DEW);
const addLight = (s, n) => gain(s, 'glLight', n, 99, '빛', LIGHT);
const addHosp = (s, n) => gain(s, 'glHosp', n, GL.hospAll, '환대', HOSP);
/** β: the light bursts (all of it) on the enemy champion and every enemy ally. */
function burst(s) {
  s.glLight = 0; E.float(s.champ, '빛이 터짐', LIGHT); E.log(`${s.name}: 빛이 터짐`);
  E.hitChamp(s.other, GL.burstChamp);
  E.foeAllies(s).slice().forEach((t) => E.hitAlly(t, GL.burstAlly));
}
/** Fires fn once per action in which my champion was healed (watches s.healedTurn from a check hook). */
const healWatch = (fn) => ({
  onSummon: (a, s) => { a.hSeen = s.healedTurn || 0; },
  check: (a, s) => { const h = s.healedTurn || 0; if (h < (a.hSeen || 0)) a.hSeen = 0; if (h > (a.hSeen || 0)) { a.hSeen = h; fn(a, s); } },
});
/** One cost off a card in hand. */
const cheaper = (h, n = 1) => { h.disc = (h.disc || 0) + n; };

// =============================================================================================
// α 순례자 갑옷 — 이슬 (향기 회복 덱)
// =============================================================================================
ally('dgl_a_child', '이슬받이 아이', '사제', 1, 0, 3, '낯가림', '향기: 내 턴 끝에 이슬 +1', { ...V('a'), kws: ['향기'],
  endTurn: (a, s) => { if (E.scent(s)) addDew(s, 1); } });
ally('dgl_a_censer', '향로지기', '사제', 2, 1, 3, '친근함', '향기: 내 턴 시작에 내 챔피언 체력 +2', { ...V('a'), kws: ['향기'],
  startTurn: (a, s) => { if (E.scent(s)) E.healChamp(s, 2); } });
ally('dgl_a_warden', '이슬 방패 수사', '사제', 3, 2, 4, '낯가림', '피해를 받을 때 이슬 1을 써서 막는다', { ...V('a'),
  armor: (a) => (spend(a.side, 'glDew', 1, '이슬', DEW) ? 99 : 0) });
ally('dgl_a_walker', '맨발의 순례자', '사제', 4, 3, 4, '평범함', '등장: 카드 1장. 이슬 2를 써서 1장 더', { ...V('a'),
  onSummon: (a, s) => E.draw(s, spend(s, 'glDew', 2, '이슬', DEW) ? 2 : 1) });
ally('dgl_a_abbess', '침묵의 수녀원장', '사제', 5, 3, 6, '차분함', '등장: 이슬 3을 써서 적 동료 하나 공격력 0 (2턴)', { ...V('a'), tgt: 'enemyAlly',
  onSummon: (a, s, t) => { if (t && spend(s, 'glDew', 3, '이슬', DEW)) E.weaken(t, 99, 2); },
  aiPick: (s, st, pool) => byAtk(pool)[0] });
ally('dgl_a_saint', '새벽 이슬의 성녀', '사제', 7, 4, 7, '평범함', '등장: 이슬을 모두 쓰고 적 동료 전체에 (쓴 이슬 ÷ 2) 피해', { ...V('a'),
  onSummon: (a, s) => { const n = Math.floor(spendAll(s, 'glDew', '이슬', DEW) / 2); if (n) E.foeAllies(s).slice().forEach((t) => E.hitAlly(t, n)); } });

scroll('dgl_a_dew', '새벽 이슬', 1, '내 챔피언 체력 +2, 이슬 +1', null, (c) => { E.healChamp(c.s, 2); addDew(c.s, 1); }, { ...V('a'), heal: true,
  ai: (s) => hurt(s) || (s.glDew || 0) < GL.dewArmorAt });
scroll('dgl_a_vigil', '철야 기도', 2, '이슬 +2. 이슬이 4 이상이면 카드 1장', null, (c) => { if (addDew(c.s, 2) >= 4) E.draw(c.s, 1); }, { ...V('a'),
  ai: (s) => (s.glDew || 0) < GL.dewMax - 1 });
scroll('dgl_a_sanct', '안개 성역', 4, '이슬 4를 써서 적 동료 전체, 아니면 적 동료 하나가 다음 적 턴 공격 불가', null, (c) => {
  const foes = E.foeAllies(c.s); if (!foes.length) return;
  const ts = spend(c.s, 'glDew', 4, '이슬', DEW) ? foes : [byAtk(foes)[0]];
  ts.forEach((t) => { t.frozen = true; E.float(t, '안개', '#9cf'); }); }, { ...V('a'),
  ai: (s) => (s.glDew || 0) >= 4 ? s.other.field.length >= 2 : s.other.field.some((o) => E.atkOf(o) >= 4) });

// =============================================================================================
// β 맹세의 반지 — 빛 (회복 → 피해 덱)
// =============================================================================================
ally('dgl_b_squire', '맹세한 종자', '사제', 1, 1, 2, '급함', '등장: 내 챔피언 체력 +1', { ...V('b'),
  onSummon: (a, s) => E.healChamp(s, 1) });
ally('dgl_b_lamp', '등불 든 수사', '사제', 2, 1, 3, '평범함', '내 턴 끝: 내 챔피언 체력 +1', { ...V('b'),
  endTurn: (a, s) => E.healChamp(s, 1) });
ally('dgl_b_judge', '심판의 사제', '사제', 3, 2, 3, '급함', '이번 내 턴에 내 챔피언이 회복했으면 공격력 +2', { ...V('b'),
  bonusAtk: (a, s) => (E.state().active === s.key && (s.healedTurn || 0) > 0 ? 2 : 0) });
ally('dgl_b_lancer', '빛창 기사', '사제', 4, 3, 4, '차분함', '등장: 이번 턴 내가 회복한 양만큼(최대 5) 적 동료 하나에 피해', { ...V('b'), tgt: 'enemyAlly',
  onSummon: (a, s, t) => { const n = Math.min(5, s.healedTurn || 0); if (t && n) E.hitAlly(t, n); },
  aiPick: (s, st, pool) => { const n = Math.min(5, s.healedTurn || 0); return byAtk(pool.filter((o) => o.hp <= n))[0] || byAtk(pool)[0]; } });
ally('dgl_b_witness', '빛의 증인', '사제', 5, 4, 5, '평범함', '등장: 내 챔피언 체력 +2, 두 번', { ...V('b'),
  onSummon: (a, s) => { E.healChamp(s, 2); E.healChamp(s, 2); } });
ally('dgl_b_paladin', '맹세의 성기사', '사제', 6, 5, 6, '평범함', '내 챔피언이 회복하면 적 챔피언 1 피해 (행동마다 한 번)', { ...V('b'),
  ...healWatch((a, s) => E.hitChamp(s.other, 1)) });

scroll('dgl_b_devote', '헌신', 1, '내 챔피언 체력 +1, 두 번', null, (c) => { E.healChamp(c.s, 1); E.healChamp(c.s, 1); }, { ...V('b'), heal: true,
  ai: (s) => s.champ.hp <= s.champ.max - 2 });
scroll('dgl_b_smite', '정죄의 빛', 2, '적 하나 2 피해. 빛을 모두 써서 1마다 +1 피해', 'enemyAny', (c) => {
  E.hit(c.t, 2 + spendAll(c.s, 'glLight', '빛', LIGHT)); }, { ...V('b'), dmg: 2 });
scroll('dgl_b_share', '성배 나눔', 4, '내 동료 전체 체력 +1, 동료마다 내 챔피언 체력 +1', null, (c) => {
  mine(c.s).forEach((o) => { E.healAlly(o, 1); E.healChamp(c.s, 1); }); }, { ...V('b'), heal: true,
  ai: (s) => s.field.length >= 2 && s.champ.hp <= s.champ.max - 2 });

// =============================================================================================
// γ 잔 모양 펜던트 — 성배 (불굴 성배 덱)
// =============================================================================================
ally('dgl_g_page', '성배 시종', '사제', 1, 1, 3, '낯가림', '불굴: 낯가림이 풀리고 공격력 +3', { ...V('g'), kws: ['불굴'],
  unshy: (a) => E.unyield(a.side), bonusAtk: (a, s) => (E.unyield(s) ? 3 : 0) });
ally('dgl_g_keeper', '성물 관리인', '사제', 2, 0, 4, '낯가림', '내 턴 시작: 손패에서 비용이 가장 높은 비용 5 이상 카드 비용 -1', { ...V('g'),
  startTurn: (a, s) => { const h = s.hand.filter((x) => DEFS[x.id].cost >= 5).sort((p, q) => DEFS[q.id].cost - DEFS[p.id].cost)[0]; if (h) { cheaper(h); E.log(`${DEFS[h.id].name}: 비용 -1`); } } });
ally('dgl_g_seeker', '성배 탐색자', '사제', 3, 1, 4, '낯가림', '등장: 최대 의지 +1. 불굴이면 대신 카드 1장', { ...V('g'), kws: ['불굴'],
  onSummon: (a, s) => { if (E.unyield(s)) E.draw(s, 1); else E.maxUp(s, 1); } });
ally('dgl_g_bishop', '은빛 투구의 주교', '사제', 5, 3, 6, '평범함', '등장: 내 챔피언 체력 +4', { ...V('g'),
  onSummon: (a, s) => E.healChamp(s, 4) });
ally('dgl_g_relic', '성유물 수호기사', '사제', 6, 4, 6, '낯가림', '등장: 적 동료 전체 2 피해. 불굴이면 3', { ...V('g'), kws: ['불굴'],
  onSummon: (a, s) => { const n = E.unyield(s) ? 3 : 2; E.foeAllies(s).slice().forEach((t) => E.hitAlly(t, n)); } });
ally('dgl_g_end', '순례의 끝 기사', '사제', 8, 6, 8, '평범함', '등장: 내 다른 동료 전체 +1/+1. 불굴이면 +2/+2', { ...V('g'), kws: ['불굴'],
  onSummon: (a, s) => { const n = E.unyield(s) ? 2 : 1; mine(s, (o) => o !== a).forEach((o) => E.buff(o, n, n)); } });
// the payoff the γ passive hands out (not in any deck)
ally('dgl_g_knight', '성배의 기사', '사제', 6, 6, 8, '평범함', '등장: 내 챔피언 체력을 최대로, 적 동료 전체 2 피해', { ...V('g'), token: true,
  onSummon: (a, s) => { E.healChamp(s, s.champ.max); E.foeAllies(s).slice().forEach((t) => E.hitAlly(t, 2)); } });

scroll('dgl_g_quest', '성배의 길', 3, '최대 의지 +1, 카드 1장', null, (c) => { E.maxUp(c.s, 1); E.draw(c.s, 1); }, { ...V('g'),
  ai: (s) => !E.unyield(s) || s.hand.length <= 3 });
scroll('dgl_g_chalice', '성배의 잔', 5, '내 챔피언 체력 +6, 내 동료 전체 체력 +2', null, (c) => { E.healChamp(c.s, 6); mine(c.s).forEach((o) => E.healAlly(o, 2)); },
  { ...V('g'), heal: true, ai: (s) => s.champ.hp <= s.champ.max - 5 });
scroll('dgl_g_descent', '성배 강림', 9, '적 동료 전체 4 피해, 내 챔피언 체력 +5', null, (c) => { E.foeAllies(c.s).slice().forEach((t) => E.hitAlly(t, 4)); E.healChamp(c.s, 5); },
  { ...V('g'), heal: true, ai: (s) => s.other.field.length >= 2 || s.champ.hp <= s.champ.max - 8 });

// =============================================================================================
// 일반 조합 — 환대 (친근함 입문 덱)
// =============================================================================================
ally('dgl_n_greeter', '마중 나온 수련생', '사제', 1, 1, 1, '친근함', '등장: 카드 1장. 친근함 동료면 비용 -1', { ...V('n'),
  onSummon: (a, s) => { const n = s.hand.length; E.draw(s, 1); const h = s.hand[s.hand.length - 1];
    if (s.hand.length > n && isAlly(DEFS[h.id]) && DEFS[h.id].per === '친근함') cheaper(h); } });
ally('dgl_n_host', '순례자 숙소 주인', '사제', 2, 1, 3, '친근함', '내 턴 끝: 가장 다친 내 동료 하나 체력 +2', { ...V('n'),
  endTurn: (a, s) => { const t = mine(s, (o) => o.hp < o.max).sort((p, q) => (q.max - q.hp) - (p.max - p.hp))[0]; if (t) E.healAlly(t, 2); } });
ally('dgl_n_minstrel', '환대의 악사', '중립', 3, 2, 3, '친근함', '등장: 내 동료 하나 친근함이 된다', { ...V('n'), tgt: 'myAlly',
  pick: (o) => o.per !== '친근함',
  onSummon: (a, s, t) => { if (t && t !== a) { t.per = '친근함'; E.float(t, '친근함', gold); } },
  aiPick: (s, st, pool) => byAtk(pool)[0] });
ally('dgl_n_cook', '수도원 요리사', '사제', 4, 3, 4, '친근함', '등장: 내 친근함 동료 수(자신 포함)만큼 내 챔피언 체력 +', { ...V('n'),
  onSummon: (a, s) => E.healChamp(s, friendly(s).length) });
ally('dgl_n_knight', '다정한 기사', '사제', 5, 3, 5, '친근함', '내 다른 친근함 동료 공격력 +1', { ...V('n'),
  aura: (a, o) => (o !== a && o.per === '친근함' ? 1 : 0) });
ally('dgl_n_abbot', '환대의 수도원장', '사제', 7, 5, 7, '친근함', '등장: 내 다른 동료 전체 친근함이 되고 +1/+1', { ...V('n'),
  onSummon: (a, s) => mine(s, (o) => o !== a).forEach((o) => { o.per = '친근함'; E.buff(o, 1, 1); }) });

scroll('dgl_n_invite', '초대장', 2, '덱에서 친근함 동료 1장을 패에, 그 카드 비용 -1', null, (c) => {
  const i = c.s.deck.findIndex((x) => isAlly(DEFS[x.id]) && DEFS[x.id].per === '친근함');
  if (i < 0) { E.log(`${c.s.name}: 덱에 친근함 동료가 없음`); return; }
  const [x] = c.s.deck.splice(i, 1); if (c.s.hand.length < E.tune('hand_limit')) { cheaper(x); c.s.hand.push(x); } }, { ...V('n'),
  ai: (s) => s.hand.length <= E.tune('hand_limit') - 2 && s.deck.some((x) => isAlly(DEFS[x.id]) && DEFS[x.id].per === '친근함') });
scroll('dgl_n_feast', '환영 만찬', 3, '내 친근함 동료 전체 +1/+1, 내 챔피언 체력 +2', null, (c) => {
  friendly(c.s).forEach((o) => E.buff(o, 1, 1)); E.healChamp(c.s, 2); }, { ...V('n'), heal: true, ai: (s) => friendly(s).length >= 2 });
const pactN = (s) => 2 * friendly(s).length;
scroll('dgl_n_pact', '우정의 맹세', 4, '적 동료 하나에 (내 친근함 동료 수 × 2) 피해', 'enemyAlly', (c) => E.hitAlly(c.t, pactN(c.s)), { ...V('n'),
  ai: (s) => friendly(s).length >= 2,
  aiPick: (s, st, pool) => byAtk(pool.filter((o) => o.hp <= pactN(s)))[0] || byAtk(pool)[0] });

// =============================================================================================
// Combo overrides
// =============================================================================================
const deckIs = (k) => (d) => d.deck === `galahad.${k}`;
const otherDeck = (k) => (d) => !!d.deck && d.deck !== `galahad.${k}`;
/** Ranks this deck's cards first, other decks' dedicated cards out, then the combo's old preference. */
const focusFor = (k, old) => (d) => (deckIs(k)(d) ? 5 : otherDeck(k)(d) ? -99 : old(d));

/** Overrides merged over src/duel/champions.js GALAHAD.combos. */
export const COMBOS = {
  a: {
    hp: 25,
    passive: `턴 끝 체력 +${GL.endHeal} (향기면 +${GL.endHealScent}), 사제 동료 체력 +1. 회복하면 이슬 +1, 향기면 +2 (최대 ${GL.dewMax}). 이슬 ${GL.dewArmorAt} 이상이면 내 동료가 받는 피해 -1`,
    P: {
      turnEnd: (s) => E.healChamp(s, E.scent(s) ? GL.endHealScent : GL.endHeal),
      summoned: (a) => { if (a.tribe === '사제') { a.hp += 1; a.max += 1; } },
      handHp: (d) => (d.tribe === '사제' ? 1 : 0),
      healed: (s) => { addDew(s, E.scent(s) ? 2 : 1); },
      armor: (t) => ((t.side.glDew || 0) >= GL.dewArmorAt ? 1 : 0),
    },
    focus: focusFor('a', (d) => (has(d, '향기') || d.heal ? 3 : 0)),
    want: (d) => (deckIs('a')(d) ? (d.cost >= 7 ? 2 : 3) : 0),
  },
  b: {
    hp: 25,
    passive: `상처 입은 채 시작 (체력 -${GL.woundStart}). 회복할 때마다 빛 +1; 빛 ${GL.lightBurst}이면 터져 적 챔피언 ${GL.burstChamp} 피해, 적 동료 전체 ${GL.burstAlly} 피해. 회복 스크롤 비용 -1`,
    P: {
      duelStart: (s) => { s.champ.hp = Math.max(1, s.champ.max - GL.woundStart); },
      healed: (s) => { if (addLight(s, 1) >= GL.lightBurst) burst(s); },
      cost: (d, v) => (d.heal ? v - 1 : v),
    },
    rule: '회복 스크롤 비용 -1',
    focus: focusFor('b', (d) => (d.aggroDraw ? 4 : d.heal ? 4 : 0)),
    want: (d) => (deckIs('b')(d) ? 3 : 0),
  },
  g: {
    passive: `불굴이면 최대 체력 +5, 회복량 2배. 비용 ${GL.grailCost} 이상 카드를 낼 때마다 성배 +1; 성배 ${GL.grailNeed}이면 성배의 기사 1장을 패에 (한 번)`,
    P: {
      turnStart: (s) => { if (E.unyield(s) && !s.glMax) { s.glMax = true; s.champ.max += 5; s.champ.hp += 5; } },
      healMul: (s) => (E.unyield(s) ? 2 : 1),
      played: (s, d) => {
        if (s.glKnight || d.cost < GL.grailCost) return;
        if (gain(s, 'glGrail', 1, GL.grailNeed, '성배', GRAIL) >= GL.grailNeed) { s.glKnight = true; E.addHand(s, 'dgl_g_knight'); E.log(`${s.name}: 성배 완성 — 성배의 기사`); }
      },
    },
    focus: focusFor('g', (d) => (has(d, '불굴') || d.heal ? 2 : d.cost <= 2 ? -1 : 0)),
    want: (d) => (deckIs('g')(d) ? (d.cost >= 8 ? 2 : 3) : 0),
  },
  n: {
    hp: 17,
    passive: `친근함 동료를 소환할 때마다 환대 +1. 환대 ${GL.hospAtk}: 친근함 동료 공격력 +1 · ${GL.hospHeal}: 내 턴 끝에 친근함 동료 수만큼 챔피언 체력 + · ${GL.hospAll}: 소환하는 동료가 모두 친근함`,
    P: {
      summoned: (a, s) => {
        if ((s.glHosp || 0) >= GL.hospAll && a.per !== '친근함') { a.per = '친근함'; E.float(a, '친근함', gold); }
        if (a.per === '친근함') addHosp(s, 1);
      },
      atk: (a, s) => ((s.glHosp || 0) >= GL.hospAtk && a.per === '친근함' ? 1 : 0),
      turnEnd: (s) => { if ((s.glHosp || 0) >= GL.hospHeal) E.healChamp(s, friendly(s).length); },
    },
    focus: focusFor('n', (d) => (d.per === '친근함' ? 2 : 0)),
    want: (d) => (deckIs('n')(d) ? (d.cost >= 7 ? 2 : 3) : 0),
  },
};
