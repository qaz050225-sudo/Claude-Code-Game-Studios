// Dedicated deck cards for 로웨나 (design/gdd/duel-deck-rowena.md): per combo 6 allies + 3 scrolls,
// and the combo overrides that drive each deck's engine. Each deck keeps a counter on the side:
//   α 정밀 공정  s.rwPrec  정밀도 — 꼼꼼함 growth builds it, 완성품(공격력 5) pays out, cards spend it
//   β 증기 압력  s.rwPress 압력   — cheap cards build it, 분출 at the threshold hits every enemy
//   γ 포탄 장전  s.rwShell 포탄   — scrolls load it, 불굴 fires the whole rack every turn start
//   일반 재조립  s.rwPart  부품   — my allies dying leave parts, 5 parts assemble a 시제품 골렘
// The cards read and write the counters on their own, so they work in any 마법사 deck; only the
// combo passive turns the counter into its automatic payoff.
import { E, DEFS, ally, scroll } from '../cards.js';

/** Tuning knobs (design/gdd/duel-deck-rowena.md 공식·튜닝값). */
export const ROWENA_TUNE = {
  a: { precMax: 9, doneAt: 5, doneHp: 1, donePrec: 1, foremanCost: 4, masterPer: 3 },
  b: { accelWill: 6, cheap: 2, ventAt: 7, ventDmg: 1 },
  g: { shellMax: 8, shellDmg: 1, cannonPlus: 1, champTick: 1 },
  n: { partsPerGolem: 5, partAlly: 1, partCareful: 2, golem: 'protogolem' },
};
const T = ROWENA_TUNE;
const GOLD = '#e3c26b', STEAM = '#9cf', FIRE = '#e98a4a', PART = '#b9a07a';

// ---- helpers ------------------------------------------------------------------------------
const V = (k, x = {}) => ({ set: 'v2', cls: '마법사', deck: `rowena.${k}`, ...x });
const mine = (s, f = () => true) => E.allies(s).filter(f);
const careful = (o) => o.per === '꼼꼼함' || (o.pers || []).includes('꼼꼼함') || (o.tpers || []).includes('꼼꼼함');
const has = (d, kw) => (d.kws || []).includes(kw);
const isAlly = (d) => d.kind === 'ally';
const LABEL = { rwPrec: ['정밀도', GOLD], rwPress: ['압력', STEAM], rwShell: ['포탄', FIRE], rwPart: ['부품', PART] };
/** Adds n to a side counter (capped), shows it over my champion and returns the new value. */
function gain(s, key, n, max = 99) {
  const was = s[key] || 0, v = Math.min(max, was + n);
  s[key] = v;
  if (v !== was) E.float(s.champ, `${LABEL[key][0]} ${v}`, LABEL[key][1]);
  return v;
}
/** Spends n from a side counter if it has that much; returns whether it did. */
function spend(s, key, n) {
  if ((s[key] || 0) < n) return false;
  s[key] -= n; E.float(s.champ, `${LABEL[key][0]} ${s[key]}`, LABEL[key][1]);
  return true;
}
/** Empties a side counter and returns what it held. */
function drain(s, key) { const v = s[key] || 0; if (v) { s[key] = 0; E.float(s.champ, `${LABEL[key][0]} 0`, LABEL[key][1]); } return v; }
const randomFoe = (s) => { const pool = [...E.foeAllies(s).filter((o) => o.hp > 0), s.other.champ]; return pool[Math.floor(E.rng() * pool.length)]; };
const aiPickLowest = (s, st, pool) => pool.slice().sort((p, q) => E.atkOf(p) + p.hp - E.atkOf(q) - q.hp)[0];

// =============================================================================================
// α 작업복 — 정밀 공정 (꼼꼼함 성장 → 정밀도 → 완성품)
// =============================================================================================
const prec = (s, n) => gain(s, 'rwPrec', n, T.a.precMax);
/** 완성품: a 꼼꼼함 ally at attack 5 or more, once — +0/+1 and 정밀도 +1 (the α passive). */
function complete(a, s) {
  if (a.rwDone || !careful(a) || E.atkOf(a) < T.a.doneAt) return;
  a.rwDone = true; E.float(a, '완성품', GOLD); E.buff(a, 0, T.a.doneHp); prec(s, T.a.donePrec);
}
ally('dro_a_rivet', '리벳 견습공', '중립', 1, 1, 1, '꼼꼼함', '등장: 정밀도 +1', V('a', { onSummon: (a, s) => prec(s, 1) }));
ally('dro_a_gauge', '게이지 검수원', '중립', 2, 1, 2, '꼼꼼함', '등장: 내 다른 꼼꼼함 동료 하나 +1/+0', V('a', {
  tgt: 'myAlly', pick: (o) => careful(o), onSummon: (a, s, t) => { if (t && t !== a) E.buff(t, 1, 0); } }));
ally('dro_a_lathe', '선반공 하몬', '중립', 3, 2, 3, '꼼꼼함', '공격력이 5에 닿으면 카드 1장 (한 번)', V('a', {
  check: (a, s) => { if (!a.rwLathe && E.atkOf(a) >= T.a.doneAt) { a.rwLathe = true; E.draw(s, 1); } } }));
ally('dro_a_foreman', '공방장 브리짓', '중립', 4, 2, 5, '꼼꼼함', '내 턴 끝: 정밀도 4를 쓸 수 있으면 써서 내 꼼꼼함 동료 전체 +1/+0', V('a', {
  endTurn: (a, s) => { if (spend(s, 'rwPrec', T.a.foremanCost)) mine(s, careful).forEach((o) => E.buff(o, 1, 0)); } }));
ally('dro_a_golem', '정밀 골렘', '마법사', 5, 3, 4, '꼼꼼함', '공격력 5 이상이면 한 턴에 2번 공격', V('a', {
  shape: 'golem', attacks: (a) => (E.atkOf(a) >= T.a.doneAt ? 2 : 1) }));
ally('dro_a_master', '마스터 기술자 오브', '중립', 7, 4, 7, '꼼꼼함', '등장: 정밀도를 모두 쓰고, 3마다 내 꼼꼼함 동료 전체 +1/+1', V('a', {
  onSummon: (a, s) => { const n = Math.floor(drain(s, 'rwPrec') / T.a.masterPer); if (n) mine(s, careful).forEach((o) => E.buff(o, n, n)); } }));

scroll('dro_a_tune', '미세 조정', 1, '내 꼼꼼함 동료 하나 +1/+0, 정밀도 +1', 'myAlly', (c) => { E.buff(c.t, 1, 0); prec(c.s, 1); }, V('a', {
  pick: (o) => careful(o), kws: ['꼼꼼함'] }));
scroll('dro_a_spec', '사양서', 2, '카드 1장. 정밀도 3을 쓸 수 있으면 써서 1장 더', null, (c) => { E.draw(c.s, 1); if (spend(c.s, 'rwPrec', 3)) E.draw(c.s, 1); }, V('a', {
  ai: (s) => s.hand.length <= E.tune('hand_limit') - 3 }));
scroll('dro_a_ship', '출하 시험', 4, '공격력 5 이상인 내 동료 하나가 그 공격력만큼 적 동료 하나에게 피해', 'myAlly', (c) => {
  const [m, t] = c.ts; if (m && t) E.hitAlly(t, E.atkOf(m)); }, V('a', {
  tgts: ['myAlly', 'enemyAlly'], pick: (o, s) => o.side !== s || E.atkOf(o) >= T.a.doneAt,
  ai: (s) => s.other.field.length > 0 && s.field.some((o) => E.atkOf(o) >= T.a.doneAt),
  aiPick: (s, st, pool, c, i) => {
    if (i === 0) return pool.slice().sort((p, q) => E.atkOf(q) - E.atkOf(p))[0];
    const n = Math.max(...s.field.map((o) => E.atkOf(o)));
    return pool.filter((o) => o.hp <= n).sort((p, q) => E.atkOf(q) - E.atkOf(p))[0] || pool.slice().sort((p, q) => E.atkOf(q) - E.atkOf(p))[0];
  } }));

// =============================================================================================
// β 증기 부츠 — 증기 압력 (싼 카드 → 압력 → 분출)
// =============================================================================================
/** 분출: every enemy (allies and champion) takes 1, and my 분출-minded allies answer it. */
function vent(s) {
  E.float(s.champ, '분출!', STEAM);
  E.foeAllies(s).slice().forEach((o) => E.hitAlly(o, T.b.ventDmg));
  E.hitChamp(s.other, T.b.ventDmg);
  mine(s, (o) => DEFS[o.id].rwVent).forEach((o) => DEFS[o.id].rwVent(o, s));
}
/** Adds pressure; with the β passive (P.rwVentAt) it vents at the threshold and keeps the rest. */
function press(s, n) {
  gain(s, 'rwPress', n);
  const at = s.P && s.P.rwVentAt;
  while (at && s.rwPress >= at) { s.rwPress -= at; vent(s); }
}
ally('dro_b_stoker', '화부 소년 틱', '중립', 1, 1, 1, '급함', '등장: 압력 +1', V('b', { onSummon: (a, s) => press(s, 1) }));
ally('dro_b_valve', '안전밸브 정비공', '중립', 2, 2, 1, '급함', '분출할 때마다 +1/+1', V('b', { rwVent: (a) => E.buff(a, 1, 1) }));
ally('dro_b_piston', '피스톤 돌격병', '중립', 2, 2, 1, '급함', '가속: 공격력 +1. 압력 2 이상이면 공격력 +1 더', V('b', {
  kws: ['가속'], bonusAtk: (a, s) => (E.accel(s) ? 1 : 0) + ((s.rwPress || 0) >= 2 ? 1 : 0) }));
ally('dro_b_courier', '증기 배달부', '중립', 2, 1, 1, '차분함', '등장: 압력 2 이상이면 카드 1장', V('b', {
  onSummon: (a, s) => { if ((s.rwPress || 0) >= 2) E.draw(s, 1); } }));
ally('dro_b_boiler', '휴대 보일러병', '마법사', 3, 2, 4, '평범함', '내 턴 시작: 압력 +1', V('b', { startTurn: (a, s) => press(s, 1) }));
ally('dro_b_runaway', '폭주 기관차', '마법사', 4, 3, 3, '급함', '등장: 압력을 모두 비우고, 비운 1마다 무작위 적에게 1 피해', V('b', {
  onSummon: (a, s) => { const n = drain(s, 'rwPress'); for (let i = 0; i < n; i++) E.hit(randomFoe(s), 1); } }));

scroll('dro_b_hiss', '증기 쉭', 1, '적 하나 1 피해, 압력 +1', 'enemyAny', (c) => { E.hit(c.t, 1); press(c.s, 1); }, V('b', { dmg: 1 }));
scroll('dro_b_overheat', '과열', 1, '압력 2 이상이면 압력을 모두 비우고 분출 (적 전체 1 피해), 아니면 압력 +2', null, (c) => {
  if ((c.s.rwPress || 0) >= 2) { drain(c.s, 'rwPress'); vent(c.s); } else press(c.s, 2); }, V('b'));
scroll('dro_b_release', '배출', 2, '압력을 모두 비우고, 비운 만큼 적 챔피언 피해', null, (c) => E.hitChamp(c.s.other, drain(c.s, 'rwPress')), V('b', {
  ai: (s) => (s.rwPress || 0) >= 2 }));

// =============================================================================================
// γ 압력계 — 포탄 장전 (스크롤 → 포탄 → 불굴에 일제 발사)
// =============================================================================================
const load = (s, n) => gain(s, 'rwShell', n, T.g.shellMax);
/** Fires every loaded shell: 1 damage each (+1 per 불굴 거포 on my field) to a random enemy. */
function fire(s) {
  const n = drain(s, 'rwShell'); if (!n) return;
  const per = T.g.shellDmg + (E.unyield(s) ? mine(s, (o) => o.id === 'dro_g_cannon').length * T.g.cannonPlus : 0);
  E.float(s.champ, `포격 ${n}발`, FIRE);
  for (let i = 0; i < n; i++) E.hit(randomFoe(s), per);
}
ally('dro_g_loader', '장전수 핀', '중립', 2, 1, 3, '차분함', '등장: 포탄 +1', V('g', { onSummon: (a, s) => load(s, 1) }));
ally('dro_g_gunner', '포수 로잘린', '중립', 3, 2, 3, '평범함', '포탄 3 이상이면 공격력 +2', V('g', { bonusAtk: (a, s) => ((s.rwShell || 0) >= 3 ? 2 : 0) }));
ally('dro_g_stoker', '보일러 화부', '중립', 4, 2, 4, '낯가림', '등장: 최대 의지 +1', V('g', { kws: ['불굴'], onSummon: (a, s) => E.maxUp(s, 1) }));
ally('dro_g_mortar', '박격포 골렘', '마법사', 5, 1, 6, '낯가림', '내 턴 끝: 포탄 하나를 쓸 수 있으면 써서 적 챔피언 2 피해', V('g', {
  shape: 'golem', endTurn: (a, s) => { if (spend(s, 'rwShell', 1)) E.hitChamp(s.other, 2); } }));
ally('dro_g_engineer', '포병 기술자 아이다', '중립', 6, 4, 5, '차분함', '등장: 포탄 +2. 불굴이면 포탄을 모두 쏜다', V('g', {
  kws: ['불굴'], onSummon: (a, s) => { load(s, 2); if (E.unyield(s)) fire(s); } }));
ally('dro_g_cannon', '거포 노부인', '마법사', 8, 6, 8, '평범함', '불굴: 포탄 1발 피해 +1', V('g', { kws: ['불굴'], shape: 'golem' }));

scroll('dro_g_cast', '포탄 주조', 1, '포탄 +1, 카드 1장', null, (c) => { load(c.s, 1); E.draw(c.s, 1); }, V('g', {
  ai: (s) => s.hand.length <= E.tune('hand_limit') - 2 }));
scroll('dro_g_salvo', '일제 사격', 3, '포탄을 모두 쏜다 (1발당 무작위 적 1 피해)', null, (c) => fire(c.s), V('g', {
  ai: (s) => (s.rwShell || 0) >= 3 }));
scroll('dro_g_surge', '압력 상승', 3, '최대 의지 +1, 포탄 +1', null, (c) => { E.maxUp(c.s, 1); load(c.s, 1); }, V('g', {
  kws: ['불굴'], ai: (s) => s.maxWill < E.tune('will_max') }));

// =============================================================================================
// 일반 조합 — 폐품 재조립 (쓰러짐 → 부품 → 시제품 골렘)
// =============================================================================================
const part = (s, n) => gain(s, 'rwPart', n);
const isGolem = (o) => o.id === 'protogolem' || DEFS[o.id].figOf === 'protogolem';
/** Assembles 시제품 골렘 while 5 parts and a free slot are there (the 일반 passive). */
function assemble(s) {
  while ((s.rwPart || 0) >= T.n.partsPerGolem && E.allies(s).length < E.tune('field_slots')) {
    spend(s, 'rwPart', T.n.partsPerGolem); E.summon(s, T.n.golem);
  }
}
ally('dro_n_scav', '고물 줍는 아이', '중립', 1, 1, 1, '꼼꼼함', '쓰러지면 부품 +1', V('n', { onDeath: (a, s) => part(s, 1) }));
ally('dro_n_tinker', '땜장이 루', '중립', 2, 1, 3, '꼼꼼함', '내 시제품 골렘 공격력 +1', V('n', { aura: (a, o) => (isGolem(o) ? 1 : 0) }));
ally('dro_n_junk', '폐품 수거꾼', '중립', 3, 2, 2, '꼼꼼함', '내 다른 동료가 쓰러질 때마다 +1/+0', V('n', {
  check: (a, s) => { const n = s.grave.length; if (a.rwGrave === undefined) a.rwGrave = n; if (n > a.rwGrave) { E.buff(a, n - a.rwGrave, 0); a.rwGrave = n; } } }));
ally('dro_n_assembler', '조립 기사 베른', '중립', 4, 2, 4, '꼼꼼함', '등장: 부품 2를 쓸 수 있으면 써서 시제품 골렘 소환, 아니면 +1/+1', V('n', {
  onSummon: (a, s) => { if (spend(s, 'rwPart', 2)) E.summon(s, T.n.golem); else E.buff(a, 1, 1); } }));
ally('dro_n_recycler', '재활용 용광로', '마법사', 5, 1, 6, '낯가림', '내 턴 끝: 부품 +1', V('n', { shape: 'furnace', endTurn: (a, s) => part(s, 1) }));
ally('dro_n_titan', '고철 거인', '마법사', 7, 4, 5, '꼼꼼함', '등장: 부품을 모두 쓰고, 1마다 +1/+1', V('n', {
  shape: 'golem', onSummon: (a, s) => { const n = drain(s, 'rwPart'); if (n) E.buff(a, n, n); } }));

scroll('dro_n_strip', '분해', 1, '내 동료 하나를 제거하고 부품 +2, 카드 1장', 'myAlly', (c) => { c.t.hp = 0; E.float(c.t, '분해', PART); part(c.s, 2); E.draw(c.s, 1); }, V('n', {
  ai: (s) => s.field.some((o) => E.atkOf(o) + o.hp <= 3), aiPick: aiPickLowest }));
scroll('dro_n_blueprint', '조립 도면', 2, '덱에서 꼼꼼함 동료 1장을 패에, 부품 +1', null, (c) => { E.tutor(c.s, (d) => isAlly(d) && d.per === '꼼꼼함', 1); part(c.s, 1); }, V('n', {
  kws: ['꼼꼼함'], ai: (s) => s.hand.length <= E.tune('hand_limit') - 2 }));
scroll('dro_n_overhaul', '전면 개조', 3, '내 시제품 골렘 전체 +2/+2. 골렘이 없으면 부품 +3', null, (c) => {
  const g = mine(c.s, isGolem); if (g.length) g.forEach((o) => E.buff(o, 2, 2)); else part(c.s, 3); }, V('n'));

// =============================================================================================
// combo overrides
// =============================================================================================
const deckOf = (k) => (d) => (d.deck === `rowena.${k}` ? 5 : d.deck ? -99 : null);
/** focus: my deck's cards first, other champions' deck cards out, then the combo's old lean. */
const focusFor = (k, rest) => (d) => { const v = deckOf(k)(d); return v === null ? rest(d) : v; };

/** Combo overrides merged over src/duel/champions.js (keys a, b, g, n; 'base' for the champion). */
export const COMBOS = {
  a: {
    passive: '꼼꼼함 동료가 턴 끝에 자랄 때마다 정밀도 +1 (최대 9). 꼼꼼함 동료가 공격력 5에 닿으면 완성품: +0/+1, 정밀도 +1',
    P: {
      careful: (a, s) => prec(s, 1),
      check: (s) => mine(s).forEach((a) => complete(a, s)),
    },
    focus: focusFor('a', (d) => (d.per === '꼼꼼함' ? 3 : 0)),
    want: (d) => (d.deck === 'rowena.a' ? (d.cost <= 3 ? 3 : 2) : isAlly(d) ? 1 : 0),
  },
  b: {
    hp: 15,
    passive: `가속이 최대 의지 6까지 켜지고, 가속 동안 챔피언 스킬 피해 +1. 비용 2 이하 카드를 낼 때마다 압력 +1, 압력 ${T.b.ventAt}에 분출: 압력 -${T.b.ventAt}, 적 전체 ${T.b.ventDmg} 피해`,
    P: {
      accelWill: T.b.accelWill, rwVentAt: T.b.ventAt, skillPlus: (s) => (E.accel(s) ? 1 : 0),
      played: (s, d) => { if (d.cost <= T.b.cheap) press(s, 1); },
    },
    focus: focusFor('b', (d) => (d.aggroDraw ? 4 : !isAlly(d) ? (d.dmg ? 2 : 0) : d.cost <= 2 ? 2 : d.cost >= 4 ? -2 : 0)),
    want: (d) => (d.deck === 'rowena.b' ? (d.cost <= 2 ? 3 : 2) : 0),
  },
  g: {
    hp: 21, // central balance 2026-12-12: .41 at 19
    passive: '스크롤을 낼 때마다 포탄 +1 (최대 8). 불굴이면 내 턴 시작에 적 챔피언 1 피해 후 포탄을 모두 쏜다 (1발당 무작위 적 1 피해)',
    P: {
      played: (s, d) => { if (d.kind === 'scroll') load(s, 1); },
      turnStart: (s) => { if (E.unyield(s)) { E.hitChamp(s.other, T.g.champTick); fire(s); } },
    },
    focus: focusFor('g', (d) => (has(d, '불굴') ? 3 : d.kind === 'scroll' ? 1 : 0)),
    want: (d) => (d.deck === 'rowena.g' ? (!isAlly(d) ? 3 : d.id === 'dro_g_cannon' || d.id === 'dro_g_gunner' ? 1 : 2) : 0),
  },
  n: {
    passive: '내 동료가 쓰러지면 부품 +1 (꼼꼼함이면 +2). 부품 5가 모이면 써서 2/3 시제품 골렘(꼼꼼함)을 소환',
    P: {
      removed: (s, a) => { if (a.side === s) part(s, careful(a) ? T.n.partCareful : T.n.partAlly); },
      check: (s) => assemble(s),
    },
    focus: focusFor('n', (d) => (d.per === '꼼꼼함' ? 2 : 0)),
    want: (d) => (d.deck === 'rowena.n' ? (d.cost <= 3 ? 3 : 2) : 0),
  },
};
