// Dedicated deck cards for 멀린 (design/gdd/duel-deck-merlin.md): per combo 6 allies + 3 scrolls,
// and the combo overrides that drive each deck's mechanic. Each deck keeps a side counter on the
// side object (s.meClap 갈채 · s.meBeat 박자 · s.meStar 별빛 · s.meSign 별자리) that its passive
// fills and its cards build up and spend. The cards are not deck-locked: any 마법사 champion may
// take them, they just shine with the matching 멀린 combo.
import { E, DEFS, ally, scroll } from '../cards.js';

/** Tuning knobs (design/gdd/duel-deck-merlin.md "공식·튜닝값"). */
export const TUNE = {
  clapMax: 6,        // α 갈채 상한
  usherCap: 3,       // α 안내원: 갈채로 오르는 공격력 상한
  bowDrawAt: 3,      // α 커튼콜: 이만큼 이상 소모하면 카드 1장
  encoreEnhAt: 3,    // α 앵콜 요청: 갈채 이만큼을 소모해 혼향으로
  beatAt: 3,         // β 박자가 이 값에 닿으면 다음 스크롤 2번 발동
  maestroAt: 3,      // β 마도 지휘자: 한 턴 스크롤 이만큼 이상이면 다음 스크롤 2번 발동
  choirPer: 3,       // β 합창단: 이번 판 스크롤 이만큼마다 +1/+1
  choirCap: 4,       // β 합창단 상한
  arpCap: 5,         // β 아르페지오 타수 상한
  finaleCap: 3,      // β 피날레: 먼저 쓴 스크롤로 오르는 피해 상한
  starMax: 6,        // γ 별빛 상한
  starTwice: 3,      // γ 별빛 이만큼 이상이면 혼자인 동료 2번 공격
  signAt: 3,         // 일반 별자리 완성 문턱
  showerCap: 2,      // 일반 유성우: 별자리로 오르는 피해 상한
};

const gold = '#e3c26b';
const V = (k) => ({ set: 'v2', cls: '마법사', deck: `merlin.${k}` });
const has = (d, kw) => (d.kws || []).includes(kw);
const isAlly = (d) => d.kind === 'ally';
const cnt = (s, key) => s[key] || 0;
/** Adds n to a side counter (clamped to 0..max) and shows it over the champion. */
function addCnt(s, key, n, label, max = 99) {
  const v = Math.max(0, Math.min(max, cnt(s, key) + n));
  if (v === cnt(s, key)) return;
  s[key] = v; E.float(s.champ, `${label} ${v}`, gold);
}
/** Empties a side counter and returns what it held. */
function takeAll(s, key, label) {
  const v = cnt(s, key); s[key] = 0;
  if (v) E.float(s.champ, `${label} -${v}`, gold);
  return v;
}
/** n damage to a random living enemy (ally or champion), `times` times. */
function randomHits(s, n, times) {
  for (let i = 0; i < times; i++) {
    const pool = [...E.foeAllies(s).filter((o) => o.hp > 0), s.other.champ];
    E.hit(pool[Math.floor(E.rng() * pool.length)], n);
  }
}
const scrollsIn = (s, c) => s.hand.filter((h) => h !== c && DEFS[h.id].kind === 'scroll' && E.canPlay(s, h)).length;
const lastSkill = (s) => (s.skillsUsed || []).filter((id) => DEFS[id] && DEFS[id].kind === 'skill').pop();
/** Turns a stat bonus on and off with a condition (champions.js toggle). */
function toggle(a, key, on, at, hp) {
  if (on && !a[key]) { a[key] = true; a.atk += at; a.hp += hp; a.max += hp; }
  else if (!on && a[key]) { a[key] = false; a.atk -= at; a.max -= hp; a.hp = Math.min(a.hp, a.max); }
}
/** Default-deck focus: this deck's cards first, other dedicated decks out. */
const focusOf = (k, rest) => (d) => (d.deck === `merlin.${k}` ? 6 : d.deck ? -99 : rest(d) - (d.tgt === 'myHandAlly' ? 2 : 0));

// =============================================================================================
// α 무대 의상 — 불굴 덱 → "갈채": 최대 의지를 올려 불굴에 닿고, 그 뒤 램프는 갈채로 바뀐다.
// 갈채는 안내원이 들고 있으면 공격력, 대배우·커튼콜·앵콜 요청이 쓰면 폭발.
// =============================================================================================
const clap = (s, n) => addCnt(s, 'meClap', n, '갈채', TUNE.clapMax);
/** 최대 의지 +n; 불굴이면 대신 갈채 +g. */
const rampOr = (s, n, g) => (E.unyield(s) ? clap(s, g) : E.maxUp(s, n));
const A = V('a');
ally('dme_a_usher', '극장 안내원', '마법사', 1, 1, 2, '평범함', `불굴: 갈채 하나마다 공격력 +1 (최대 +${TUNE.usherCap})`, { ...A, kws: ['불굴'],
  bonusAtk: (a, s) => (E.unyield(s) ? Math.min(TUNE.usherCap, cnt(s, 'meClap')) : 0) });
ally('dme_a_stagehand', '무대 일꾼', '마법사', 2, 1, 3, '꼼꼼함', '소환 시 최대 의지 +1. 불굴이면 대신 갈채 +1', { ...A, kws: ['불굴'],
  onSummon: (a, s) => rampOr(s, 1, 1) });
ally('dme_a_light', '조명 기사', '마법사', 3, 2, 4, '차분함', '불굴: 내 턴 시작에 갈채 +1', { ...A, kws: ['불굴'],
  startTurn: (a, s) => { if (E.unyield(s)) clap(s, 1); } });
// "챔피언 스킬을 쓸 때마다": no card hook for skills, so it watches the side's skill log after every action
ally('dme_a_director', '무대 감독', '마법사', 4, 3, 4, '평범함', '내가 챔피언 스킬을 쓸 때마다 갈채 +1', { ...A,
  onSummon: (a, s) => { a.seenSk = (s.skillsUsed || []).length; },
  check: (a, s) => { const n = (s.skillsUsed || []).length; if (a.seenSk === undefined) a.seenSk = n; if (n > a.seenSk) { clap(s, n - a.seenSk); a.seenSk = n; } } });
ally('dme_a_star', '무대의 대배우', '마법사', 7, 6, 6, '차분함', '소환 시 갈채를 모두 소모해 하나마다 +1/+1', { ...A,
  onSummon: (a, s) => { const v = takeAll(s, 'meClap', '갈채'); if (v) E.buff(a, v, v); } });
ally('dme_a_finale', '피날레 마술사', '마법사', 9, 7, 7, '평범함', '소환 시 적 동료 전체 2 피해. 불굴이면 갈채 수만큼 적 챔피언 피해 (소모하지 않음)', { ...A, kws: ['불굴'],
  onSummon: (a, s) => { E.foeAllies(s).forEach((t) => E.hitAlly(t, 2)); if (E.unyield(s)) E.hitChamp(s.other, cnt(s, 'meClap')); } });
scroll('dme_a_rehearse', '리허설', 2, '최대 의지 +1. 불굴이면 대신 갈채 +2', null, (c) => rampOr(c.s, 1, 2), { ...A, kws: ['불굴'],
  ai: (s) => s.maxWill < 10 || cnt(s, 'meClap') < TUNE.clapMax });
scroll('dme_a_bow', '커튼콜', 3, `갈채를 모두 소모해 그 수만큼 적 챔피언 피해. ${TUNE.bowDrawAt} 이상 소모하면 카드 1장`, null, (c) => {
  const v = takeAll(c.s, 'meClap', '갈채'); E.hitChamp(c.s.other, v); if (v >= TUNE.bowDrawAt) E.draw(c.s, 1); }, { ...A,
  ai: (s) => cnt(s, 'meClap') >= 4 || (cnt(s, 'meClap') >= 1 && s.other.champ.hp <= cnt(s, 'meClap')) });
scroll('dme_a_encore', '앵콜 요청', 4, `이번 판에 마지막으로 쓴 챔피언 스킬을 패로. 갈채가 ${TUNE.encoreEnhAt} 이상이면 갈채 ${TUNE.encoreEnhAt}을 소모해 혼향으로`, null, (c) => {
  const id = lastSkill(c.s); if (!id) return;
  const enh = cnt(c.s, 'meClap') >= TUNE.encoreEnhAt; if (enh) addCnt(c.s, 'meClap', -TUNE.encoreEnhAt, '갈채', TUNE.clapMax);
  E.addHand(c.s, id, enh); }, { ...A, ai: (s) => !!lastSkill(s) && s.hand.length < E.tune('hand_limit') - 1 });

// =============================================================================================
// β 지휘봉 — 스크롤 덱 → "박자": 스크롤 하나가 박자 하나, 박자 4에 다음 스크롤이 2번 발동.
// 한 턴 안의 스크롤 순서(2번째·3번째)가 동료와 스크롤의 효과를 바꾼다.
// =============================================================================================
const B = V('b');
const echoOn = (s, a) => { s.echo = true; E.float(a || s.champ, '다음 스크롤 2번', gold); };
ally('dme_b_metro', '메트로놈 인형', '마법사', 1, 0, 3, '낯가림', '소환 시 다음 스크롤 비용 -1', { ...B,
  onSummon: (a, s) => { s.scrollDisc = Math.max(s.scrollDisc || 0, 1); } });
ally('dme_b_page', '악보 넘김이', '마법사', 2, 1, 3, '차분함', '내가 한 턴에 2번째 스크롤을 쓰면 카드 1장', { ...B, kws: ['스크롤'],
  onScroll: (a, s) => { if (s.scrollsTurn === 2) E.draw(s, 1); } });
ally('dme_b_drum', '북 치는 고수', '마법사', 3, 2, 3, '평범함', '내가 스크롤을 쓸 때마다 이번 턴 +1/+0', { ...B,
  onScroll: (a) => E.tmpBuff(a, 1) });
ally('dme_b_choir', '마도 합창단', '마법사', 4, 3, 4, '평범함', `소환 시 이번 판에 쓴 스크롤 ${TUNE.choirPer}장마다 +1/+1 (최대 +${TUNE.choirCap})`, { ...B,
  onSummon: (a, s) => { const n = Math.min(TUNE.choirCap, Math.floor((s.scrollsGame || 0) / TUNE.choirPer)); if (n) E.buff(a, n, n); } });
ally('dme_b_maestro', '마도 지휘자', '마법사', 5, 3, 5, '차분함', `내 턴 끝에 이번 턴 스크롤을 ${TUNE.maestroAt}장 이상 썼으면 다음 스크롤이 2번 발동`, { ...B, kws: ['스크롤'],
  endTurn: (a, s) => { if ((s.scrollsTurn || 0) >= TUNE.maestroAt) echoOn(s, a); } });
ally('dme_b_band', '악단장', '마법사', 7, 5, 6, '평범함', '소환 시 이번 판에 쓴 스크롤 중 무작위 2장을 손패에', { ...B,
  onSummon: (a, s) => { const g = (s.scrollGrave || []).slice(); for (let i = 0; i < 2 && g.length; i++) E.addHand(s, g.splice(Math.floor(E.rng() * g.length), 1)[0]); } });
scroll('dme_b_stacc', '스타카토', 1, '적 하나에 1 피해. 이번 턴 3번째 이후 스크롤이면 카드 1장', 'enemyAny', (c) => {
  E.hit(c.t, 1); if ((c.s.scrollsTurn || 0) >= 2) E.draw(c.s, 1); }, { ...B, dmg: 1, kws: ['스크롤'] });
scroll('dme_b_arp', '아르페지오', 2, `무작위 적에게 1 피해를 (이번 턴 먼저 쓴 스크롤 수 + 1)번 (최대 ${TUNE.arpCap}번)`, null, (c) => {
  randomHits(c.s, 1, Math.min(TUNE.arpCap, (c.s.scrollsTurn || 0) + 1)); }, { ...B, kws: ['스크롤'],
  ai: (s, c) => (s.scrollsTurn || 0) >= 1 || scrollsIn(s, c) === 0 });
scroll('dme_b_finale', '피날레', 5, `적 동료 전체 1 피해, 이번 턴 먼저 쓴 스크롤 하나마다 1 더 (최대 +${TUNE.finaleCap})`, null, (c) => {
  const n = 1 + Math.min(TUNE.finaleCap, c.s.scrollsTurn || 0); E.foeAllies(c.s).forEach((t) => E.hitAlly(t, n)); }, { ...B, kws: ['스크롤'],
  ai: (s, c) => s.other.field.length > 0 && ((s.scrollsTurn || 0) >= 2 || s.other.field.length >= 3 || scrollsIn(s, c) === 0) });

// =============================================================================================
// γ 별사슬 — 신사 덱 → "별빛": 혼자 서 있는 턴마다 별빛이 쌓이고, 3에 혼자인 동료가 2번 공격.
// 프리마돈나는 별빛을 공격력으로 쓰고, 막을 내리며는 별빛을 모두 태워 피해로 바꾼다.
// =============================================================================================
const star = (s, n) => addCnt(s, 'meStar', n, '별빛', TUNE.starMax);
const G = V('g');
ally('dme_g_fan', '열성 팬', '마법사', 2, 1, 2, '평범함', '신사: 소환 시 카드 1장', { ...G, kws: ['신사'],
  onSummon: (a, s) => { if (E.alone(a)) E.draw(s, 1); } });
ally('dme_g_actor', '무명 배우', '마법사', 3, 1, 3, '평범함', '신사: 내 턴이 끝날 때 +1/+1', { ...G, kws: ['신사'],
  endTurn: (a) => { if (E.alone(a)) E.buff(a, 1, 1); } });
ally('dme_g_under', '대역 배우', '마법사', 4, 2, 3, '차분함', '쓰러지면 덱에서 신사 동료 하나를 찾아 소환', { ...G, kws: ['신사'],
  onDeath: (a, s) => { const i = s.deck.findIndex((x) => isAlly(DEFS[x.id]) && has(DEFS[x.id], '신사')); if (i < 0) return; const [x] = s.deck.splice(i, 1); E.summon(s, x.id); } });
ally('dme_g_mono', '독백 배우', '마법사', 4, 3, 4, '평범함', '신사: 받는 피해 -1', { ...G, kws: ['신사'],
  armor: (t) => (E.alone(t) ? 1 : 0) });
ally('dme_g_dancer', '별의 무희', '마법사', 5, 4, 4, '평범함', '소환 시 별빛 +2', { ...G, kws: ['신사'],
  onSummon: (a, s) => star(s, 2) });
ally('dme_g_diva', '프리마돈나', '마법사', 7, 5, 6, '차분함', '신사: 별빛 하나마다 공격력 +1', { ...G, kws: ['신사'],
  bonusAtk: (a, s) => (E.alone(a) ? cnt(s, 'meStar') : 0) });
scroll('dme_g_spot', '스포트라이트', 1, '내 필드 동료가 하나뿐이면 별빛 +1, 그 동료 이번 턴 +2/+0', null, (c) => {
  if (c.s.field.length !== 1) return; star(c.s, 1); E.tmpBuff(c.s.field[0], 2); }, { ...G, kws: ['신사'], ai: (s) => s.field.length === 1 });
scroll('dme_g_exit', '퇴장', 2, '내 동료 하나를 손패로 되돌린다. 내 필드 동료가 하나만 남으면 별빛 +1', 'myAlly', (c) => {
  E.bounce(c.t); if (c.s.field.length === 1) star(c.s, 1); }, { ...G, kws: ['신사'], pick: (o, s) => s.field.length >= 2,
  ai: (s) => s.field.length === 2, aiPick: (s, st, pool) => pool.slice().sort((p, q) => E.atkOf(p) + p.hp - E.atkOf(q) - q.hp)[0] });
scroll('dme_g_bow', '막을 내리며', 5, '별빛을 모두 소모해 하나마다 무작위 적에게 2 피해', null, (c) => randomHits(c.s, 2, takeAll(c.s, 'meStar', '별빛')),
  { ...G, ai: (s) => cnt(s, 'meStar') >= 4 || (cnt(s, 'meStar') >= 2 && s.field.length !== 1) });

// =============================================================================================
// 일반 조합 — 차분함 입문 덱 → "별자리": 차분함 동료가 적 챔피언을 칠 때마다 별 하나,
// 별 셋이 모이면 별자리 완성 (카드 1장, 차분함 동료 전체 +1/+0).
// =============================================================================================
const sign = (s, n) => addCnt(s, 'meSign', n, '별자리', 9);
const N = V('n');
ally('dme_n_boy', '별지기 소년', '마법사', 1, 1, 2, '차분함', '적 필드가 비었으면 공격력 +1', { ...N,
  bonusAtk: (a, s) => (E.foeAllies(s).length ? 0 : 1) });
ally('dme_n_scope', '망원경 조수', '마법사', 2, 2, 2, '차분함', '소환 시 별자리가 1 이상이면 카드 1장', { ...N,
  onSummon: (a, s) => { if (cnt(s, 'meSign') >= 1) E.draw(s, 1); } });
ally('dme_n_astro', '점성술사', '마법사', 3, 2, 4, '차분함', '내 턴 시작에 별자리 +1', { ...N,
  startTurn: (a, s) => sign(s, 1) });
ally('dme_n_comet', '혜성 사냥꾼', '마법사', 4, 4, 3, '차분함', '적 챔피언을 치면 적 동료 하나 1 피해', { ...N,
  onChamp: (a, s) => { const t = E.killableFoe(s, 1) || E.bestFoeAlly(s); if (t) E.hitAlly(t, 1); } });
ally('dme_n_meteor', '별똥별 마법사', '마법사', 5, 4, 5, '차분함', '소환 시 별자리를 모두 소모해 하나마다 무작위 적에게 2 피해', { ...N,
  onSummon: (a, s) => randomHits(s, 2, takeAll(s, 'meSign', '별자리')) });
ally('dme_n_observ', '천문대장', '마법사', 7, 5, 7, '차분함', '내 다른 차분함 동료 공격력 +1', { ...N,
  aura: (a, o) => (o !== a && o.per === '차분함' ? 1 : 0) });
scroll('dme_n_map', '별 지도', 1, '카드 1장, 별자리 +1', null, (c) => { E.draw(c.s, 1); sign(c.s, 1); }, { ...N,
  ai: (s) => s.hand.length < E.tune('hand_limit') - 2 });
// E.attack (not strikeChamp) so the hit counts as an attack: the passive's +1 and 별자리 apply
scroll('dme_n_guide', '길잡이 별', 2, '차분함 동료 하나가 적 챔피언을 바로 친다 (필드 조건 무시)', 'myAlly', (c) => E.attack(c.t, c.s.other.champ), { ...N, kws: ['차분함'],
  pick: (o) => o.per === '차분함' && o.used === 0 && !o.frozen && E.atkOf(o) > 0,
  aiPick: (s, st, pool) => pool.slice().sort((p, q) => E.atkOf(q) - E.atkOf(p))[0] });
scroll('dme_n_shower', '유성우', 4, `적 동료 전체 1 피해, 별자리 하나마다 1 더 (최대 +${TUNE.showerCap})`, null, (c) => {
  const n = 1 + Math.min(TUNE.showerCap, cnt(c.s, 'meSign')); E.foeAllies(c.s).forEach((t) => E.hitAlly(t, n)); }, { ...N,
  ai: (s) => s.other.field.length >= 2 });

// =============================================================================================
// combo overrides
// =============================================================================================
const mine = (s) => E.allies(s);
/** Combo overrides merged over src/duel/champions.js (keys a, b, g, n; 'base' for the champion). */
export const COMBOS = {
  a: {
    hp: 22,
    passive: `불굴이면 챔피언 스킬 비용 -2. 불굴인 내 턴 시작마다 갈채 +1 (최대 ${TUNE.clapMax})`,
    P: { cost: (d, v, s) => (d.kind === 'skill' && E.unyield(s) ? v - 2 : v), turnStart: (s) => { if (E.unyield(s)) clap(s, 1); } },
    focus: focusOf('a', (d) => (has(d, '불굴') ? 3 : d.cost >= 7 ? 1 : 0)),
    want: (d) => ({ dme_a_stagehand: 3, dme_a_usher: 2, dme_a_light: 2, dme_a_director: 2, dme_a_star: 2, dme_a_finale: 2 })[d.id] || 0,
  },
  b: {
    passive: `한 턴의 2번째 스크롤부터 비용 -1. 스크롤을 쓸 때마다 박자 +1, 박자 ${TUNE.beatAt}가 되면 0으로 돌리고 다음 스크롤이 2번 발동`,
    P: {
      cost: (d, v, s) => (d.kind === 'scroll' && (s.scrollsTurn || 0) >= 1 ? v - 1 : v),
      played: (s, d) => {
        if (d.kind !== 'scroll') return;
        if (cnt(s, 'meBeat') + 1 >= TUNE.beatAt && !s.echo) { s.meBeat = 0; echoOn(s); return; }
        addCnt(s, 'meBeat', 1, '박자', TUNE.beatAt);
      },
    },
    focus: focusOf('b', (d) => (d.kind === 'scroll' ? 2 + (d.dmg ? 1 : 0) + (d.cost <= 2 ? 0.5 : 0) : 0)),
    want: (d) => ({ dme_b_metro: 2, dme_b_page: 2, dme_b_drum: 2, dme_b_choir: 1, dme_b_maestro: 2, dme_b_band: 1 })[d.id] || 0,
  },
  g: {
    hp: 17, // central balance 2026-12-12: .59 at 18
    passive: `내 필드 동료가 하나뿐이면 그 동료 +2/+1, 신사 동료 비용 -1. 내 턴 끝에 동료가 하나뿐이면 별빛 +1 (최대 ${TUNE.starMax}). 별빛 ${TUNE.starTwice} 이상이면 혼자인 동료가 한 턴에 2번 공격`,
    P: {
      check: (s) => mine(s).forEach((o) => toggle(o, 'mgOn', s.field.length === 1, 2, 1)),
      cost: (d, v) => (isAlly(d) && has(d, '신사') ? v - 1 : v),
      turnEnd: (s) => { if (s.field.length === 1) star(s, 1); },
      attacks: (a, s) => (E.alone(a) && cnt(s, 'meStar') >= TUNE.starTwice ? 2 : 1),
    },
    focus: focusOf('g', (d) => (has(d, '신사') ? 4 : 0)),
    want: (d) => ({ dme_g_fan: 3, dme_g_actor: 3, dme_g_under: 2, dme_g_mono: 2, dme_g_dancer: 2, dme_g_diva: 2 })[d.id] || 0,
  },
  n: {
    passive: `차분함 동료가 적 챔피언을 치면 +1 피해 (턴당 1), 칠 때마다 별자리 +1. 별자리 ${TUNE.signAt}이 되면 0으로 돌리고 카드 1장, 내 차분함 동료 전체 +1/+0`,
    P: {
      strike: (a, t, s) => (t.champ && a.per === '차분함' && !s.flagT.mn ? (s.flagT.mn = 1) : 0),
      champHit: (a, s) => { if (a.per === '차분함') sign(s, 1); },
      check: (s) => {
        while (cnt(s, 'meSign') >= TUNE.signAt) {
          s.meSign -= TUNE.signAt; E.float(s.champ, '별자리 완성', gold); E.log(`${s.name}: 별자리 완성`);
          E.draw(s, 1); mine(s).filter((o) => o.per === '차분함').forEach((o) => E.buff(o, 1, 0));
        }
      },
    },
    focus: focusOf('n', (d) => (d.per === '차분함' ? 2 : 0)),
    want: (d) => ({ dme_n_boy: 3, dme_n_scope: 3, dme_n_astro: 3, dme_n_comet: 3, dme_n_meteor: 2, dme_n_observ: 2 })[d.id] || 0,
  },
};
