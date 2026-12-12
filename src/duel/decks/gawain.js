// Dedicated deck cards for 가웨인 (design/gdd/duel-deck-gawain.md): per combo 6 allies + 3 scrolls,
// and the combo overrides that drive each deck's mechanic.
//  α 흰 성의   — 인내 (s.gwVow): 낯가림 벽이 맞을수록 쌓이고, 문턱(4·5)에서 효과가 켜지며, 스크롤·동료가 소모한다.
//  β 일륜      — 햇살 (s.gwSun): 턴마다·불굴 카드마다 쌓여 4마다 최대 의지 +1, 불굴에 닿으면 적 챔피언 피해로 바뀐다.
//  γ 성공회 묵주 — 묵주 (s.gwBead): 동료가 혼자인 채 턴을 끝내면 쌓이고, 3부터 혼자인 동료가 도전, 카드가 소모한다.
//  일반       — 방패 돌격: 낯가림 벽이 체력 8에 닿으면 내 턴 동안 낯가림이 풀리고 공격한다.
// Cards are not deck-locked: any 기사 champion may take them (loadout.cardPool).
import { E, DEFS, ally, scroll } from '../cards.js';

/** Tuning for the four engines (기획: design/gdd/duel-deck-gawain.md 공식·튜닝값). */
export const GW_TUNE = {
  thorns: 2,        // α·일반: 낯가림 동료를 친 적 동료가 받는 피해
  nThorns: 1,       // 일반: 낯가림 동료를 친 적 동료가 받는 피해
  gentAtk: 1,       // γ: 신사 동료 공격력 보너스
  thornsHigh: 3,    // α: 인내가 vowHigh 이상일 때의 반사 피해
  vowHigh: 6,       // α: 인내 문턱 (반사 3, 참회의 수사)
  vowMirror: 4,     // α: 거울 기사 문턱
  rayCost: 3,       // α: 흰 빛이 소모하는 인내
  verdictCap: 10,   // α: 심판의 성의 최대 피해
  paladinCap: 8,    // α: 백의의 성기사 최대 타수
  sunStep: 5,       // β: 햇살 이만큼마다 최대 의지 +1
  sunBurn: 3,       // β: 불굴일 때 햇살 sunStep마다 적 챔피언 피해
  beadDuel: 4,      // γ: 묵주 이 이상이면 혼자인 동료가 도전
  beadCap: 5,       // γ: 묵주 기도 최대 버프
  chargeHp: 9,      // 일반: 방패 돌격 체력 문턱
  chargeAtk: 1,     // 일반: 방패 돌격 공격력 보너스
};
const T = GW_TUNE;
const gold = '#e3c26b';
const isAlly = (d) => d.kind === 'ally';
const has = (d, kw) => (d.kws || []).includes(kw);
const mine = (s, f = () => true) => E.allies(s).filter(f);
const shyOf = (s) => mine(s, (o) => o.per === '낯가림');
const V = (k, x = {}) => ({ set: 'v2', cls: '기사', deck: `gawain.${k}`, ...x });

/** Adds n (may be negative) to a side's counter and shows it over the champion. */
function bump(s, key, n, label) {
  s[key] = Math.max(0, (s[key] || 0) + n);
  if (n) E.float(s.champ, `${label} ${s[key]}`, gold);
  return s[key];
}
/** Takes the whole counter (returns how much was there). */
function spendAll(s, key, label) { const v = s[key] || 0; if (v) bump(s, key, -v, label); return v; }

// =============================================================================================
// α 흰 성의 — 인내
// =============================================================================================
const vow = (s, n) => bump(s, 'gwVow', n, '인내');
const vowOf = (s) => s.gwVow || 0;
ally('dga_a_novice', '흰 성의 견습생', '중립', 1, 0, 3, '낯가림', '피해를 받을 때마다 인내 +1', V('a', { onHurt: (a) => vow(a.side, 1) }));
ally('dga_a_bearer', '성의 방패수', '기사', 2, 1, 4, '낯가림', '등장: 인내 +1', V('a', { onSummon: (a, s) => vow(s, 1) }));
ally('dga_a_monk', '참회의 수사', '중립', 3, 2, 3, '차분함', `내 턴 끝: 인내 ${T.vowHigh} 이상이면 적 챔피언 2 피해`, V('a', {
  endTurn: (a, s) => { if (vowOf(s) >= T.vowHigh) E.hitChamp(s.other, 2); } }));
ally('dga_a_mirror', '거울 방패 기사', '기사', 4, 2, 6, '낯가림', `내 턴 끝: 인내 ${T.vowMirror} 이상이면 적 동료 전체 1 피해`, V('a', {
  endTurn: (a, s) => { if (vowOf(s) >= T.vowMirror) E.foeAllies(s).slice().forEach((t) => E.hitAlly(t, 1)); } }));
ally('dga_a_vestal', '흰 성의 기사', '기사', 5, 3, 7, '낯가림', '등장: 내 다른 낯가림 동료 전체 +0/+2, 인내 +1', V('a', {
  onSummon: (a, s) => { shyOf(s).forEach((o) => { if (o !== a) E.buff(o, 0, 2); }); vow(s, 1); } }));
const paladin = (a, s) => {
  const n = Math.min(T.paladinCap, spendAll(s, 'gwVow', '인내'));
  for (let i = 0; i < n; i++) { const pool = [...E.foeAllies(s).filter((o) => o.hp > 0), s.other.champ]; E.hit(pool[Math.floor(E.rng() * pool.length)], 1); }
};
ally('dga_a_paladin', '백의의 성기사', '기사', 7, 5, 7, '평범함', `등장: 인내를 모두 소모해 그 수만큼 무작위 적에게 1 피해 (최대 ${T.paladinCap}번)`, V('a', { onSummon: paladin }));

scroll('dga_a_prayer', '인내의 기도', 1, '내 낯가림 동료 하나 +0/+2, 인내 +1', 'myAlly', (c) => { E.buff(c.t, 0, 2); vow(c.s, 1); }, V('a', {
  pick: (o) => o.per === '낯가림', aiPick: (s, st, pool) => pool.slice().sort((p, q) => p.hp - q.hp)[0] }));
const ray = (c) => { if (vowOf(c.s) >= T.rayCost) { vow(c.s, -T.rayCost); E.hit(c.t, 5); } else E.hit(c.t, 2); };
scroll('dga_a_ray', '흰 빛', 2, `적 동료 하나 2 피해. 인내 ${T.rayCost} 이상이면 인내 ${T.rayCost}을 소모해 대신 5 피해`, 'enemyAlly', ray, V('a', {
  dmg: 2, aiPick: (s, st, pool) => { const n = vowOf(s) >= T.rayCost ? 5 : 2; return pool.filter((o) => o.hp <= n).sort((p, q) => E.atkOf(q) - E.atkOf(p))[0] || pool.slice().sort((p, q) => E.atkOf(q) - E.atkOf(p))[0]; } }));
scroll('dga_a_verdict', '심판의 성의', 5, `인내를 모두 소모해 그 수만큼 적 챔피언 피해 (최대 ${T.verdictCap})`, null, (c) => {
  E.hitChamp(c.s.other, Math.min(T.verdictCap, spendAll(c.s, 'gwVow', '인내'))); }, V('a', {
  ai: (s) => vowOf(s) >= 6 || (vowOf(s) >= 2 && s.other.champ.hp <= vowOf(s)) }));

// =============================================================================================
// β 일륜 — 햇살
// =============================================================================================
const sun = (s, n) => bump(s, 'gwSun', n, '햇살');
const sunOf = (s) => s.gwSun || 0;
/** β passive: every sunStep of 햇살 becomes +1 max will, or sunBurn to the enemy champion once 불굴. */
function sunTurn(s) {
  while (sunOf(s) >= T.sunStep) {
    s.gwSun -= T.sunStep;
    if (E.unyield(s)) { E.float(s.champ, '정오', gold); E.hitChamp(s.other, T.sunBurn); } else { E.maxUp(s, 1); E.float(s.champ, '최대 의지 +1', gold); }
  }
}
ally('dga_b_dawn', '새벽 종자', '기사', 2, 2, 2, '차분함', '등장: 햇살 +1', V('b', { onSummon: (a, s) => sun(s, 1) }));
ally('dga_b_dial', '해시계지기', '중립', 3, 1, 5, '낯가림', '내 턴 끝: 햇살 +1', V('b', { endTurn: (a, s) => sun(s, 1) }));
ally('dga_b_noon', '정오의 검사', '검사', 4, 3, 4, '급함', '불굴: 공격력 +2', V('b', { kws: ['불굴'], bonusAtk: (a, s) => (E.unyield(s) ? 2 : 0) }));
ally('dga_b_sunknight', '태양 기사', '기사', 5, 4, 6, '평범함', '불굴: 한 턴에 2번 공격', V('b', { kws: ['불굴'], attacks: (a, s) => (E.unyield(s) ? 2 : 1) }));
ally('dga_b_warden', '일륜의 파수꾼', '기사', 6, 3, 8, '낯가림', '내 턴 끝: 햇살 +1. 불굴이면 대신 적 챔피언 2 피해', V('b', { kws: ['불굴'],
  endTurn: (a, s) => { if (E.unyield(s)) E.hitChamp(s.other, 2); else sun(s, 1); } }));
ally('dga_b_avatar', '정오의 화신', '기사', 8, 6, 7, '평범함', '불굴: 등장 시 적 동료 전체 3 피해', V('b', { kws: ['불굴'],
  onSummon: (a, s) => { if (E.unyield(s)) E.foeAllies(s).slice().forEach((t) => E.hitAlly(t, 3)); } }));

scroll('dga_b_matins', '아침 기도', 1, '햇살 +2', null, (c) => sun(c.s, 2), V('b'));
const bell = (c) => { const n = spendAll(c.s, 'gwSun', '햇살'); E.hit(c.t, n * 2); };
scroll('dga_b_bell', '한낮의 종', 3, '햇살을 모두 소모해 적 하나에 소모한 수 ×2 피해', 'enemyAny', bell, V('b', {
  ai: (s) => sunOf(s) >= 2, aiPick: (s, st, pool) => { const n = sunOf(s) * 2; return pool.filter((o) => !o.champ && o.hp <= n).sort((p, q) => E.atkOf(q) - E.atkOf(p))[0] || s.other.champ; } }));
scroll('dga_b_sunset', '해넘이 일격', 4, '적 동료 하나 5 피해. 불굴이면 적 챔피언도 3 피해', 'enemyAlly', (c) => {
  E.hit(c.t, 5); if (E.unyield(c.s)) E.hitChamp(c.s.other, 3); }, V('b', { kws: ['불굴'], dmg: 5 }));

// =============================================================================================
// γ 성공회 묵주 — 묵주
// =============================================================================================
const bead = (s, n) => bump(s, 'gwBead', n, '묵주');
const beadOf = (s) => s.gwBead || 0;
ally('dga_g_step', '자리 비키는 종자', '중립', 1, 1, 2, '친근함', '내 턴 끝: 내 다른 동료가 있으면 손패로 돌아가고 묵주 +1', V('g', {
  endTurn: (a, s) => { if (s.field.length > 1 && s.field.includes(a)) { E.bounce(a); bead(s, 1); } } }));
ally('dga_g_rosary', '묵주 든 수련기사', '기사', 2, 1, 3, '평범함', '신사: 내 턴 끝에 묵주 +1', V('g', { kws: ['신사'],
  endTurn: (a, s) => { if (E.alone(a)) bead(s, 1); } }));
ally('dga_g_pilgrim', '고독한 순례자', '검사', 3, 2, 4, '평범함', '신사: 공격력 + 묵주 (최대 +3)', V('g', { kws: ['신사'],
  bonusAtk: (a, s) => (E.alone(a) ? Math.min(3, beadOf(s)) : 0) }));
ally('dga_g_duelist', '맹세의 결투자', '검사', 4, 3, 4, '급함', '신사: 적 동료를 쓰러뜨리면 묵주 +1, +0/+2', V('g', { kws: ['신사'],
  onKill: (a) => { if (E.alone(a)) { bead(a.side, 1); E.buff(a, 0, 2); } } }));
ally('dga_g_grail', '성배를 찾는 기사', '기사', 6, 3, 5, '평범함', '신사: 등장 시 묵주 2를 소모해 적 동료 전체 3 피해', V('g', { kws: ['신사'],
  onSummon: (a, s) => { if (E.alone(a) && beadOf(s) >= 2) { bead(s, -2); E.foeAllies(s).slice().forEach((t) => E.hitAlly(t, 3)); } } }));
ally('dga_g_master', '묵주의 기사단장', '기사', 8, 5, 7, '평범함', '신사: 받는 피해 - 묵주 (최대 3)', V('g', { kws: ['신사'],
  armor: (t) => (E.alone(t) ? Math.min(3, beadOf(t.side)) : 0) }));

scroll('dga_g_confess', '고해', 1, '묵주 +1. 내 동료가 하나뿐이면 카드 1장', null, (c) => { bead(c.s, 1); if (c.s.field.length === 1) E.draw(c.s, 1); }, V('g', {
  ai: (s) => s.hand.length < E.tune('hand_limit') - 1 }));
const alone = (c) => { mine(c.s, (o) => o !== c.t).forEach((o) => E.bounce(o)); E.buff(c.t, 1, 1); };
scroll('dga_g_alone', '홀로 서기', 2, '내 동료 하나만 남기고 나머지를 손패로 되돌린다 (토큰은 사라짐). 남은 동료 +1/+1', 'myAlly', alone, V('g', {
  ai: (s) => s.field.length >= 2 && s.field.length <= 3 && s.field.some((o) => has(DEFS[o.id], '신사')),
  aiPick: (s, st, pool) => pool.slice().sort((p, q) => has(DEFS[q.id], '신사') - has(DEFS[p.id], '신사') || E.atkOf(q) + q.hp - E.atkOf(p) - p.hp)[0] }));
scroll('dga_g_prayer', '묵주 기도', 4, `묵주를 모두 소모해 내 동료 하나 +묵주/+묵주 (최대 +${T.beadCap})`, 'myAlly', (c) => {
  const n = Math.min(T.beadCap, spendAll(c.s, 'gwBead', '묵주')); E.buff(c.t, n, n); }, V('g', { ai: (s) => beadOf(s) >= 3 && s.field.length > 0 }));

// =============================================================================================
// 일반 — 방패 돌격
// =============================================================================================
const charged = (a) => a.gwCharge === E.state().turnId;
/** 방패 돌격: this turn the wall drops 낯가림 (it can attack) and gains chargeAtk attack. */
function charge(a) {
  if (charged(a) || a.per !== '낯가림') return;
  a.gwCharge = E.state().turnId; E.tmpPer(a, '평범함'); E.tmpBuff(a, T.chargeAtk); E.float(a, '방패 돌격', gold);
  if (DEFS[a.id].onCharge) DEFS[a.id].onCharge(a, a.side);
}
const tallShy = (s, but) => shyOf(s).filter((o) => o !== but).sort((p, q) => q.hp - p.hp)[0];
ally('dga_n_squire', '방패 견습생', '중립', 1, 0, 3, '낯가림', '등장: 체력이 가장 높은 내 다른 낯가림 동료 +0/+2', V('n', {
  onSummon: (a, s) => { const t = tallShy(s, a); if (t) E.buff(t, 0, 2); } }));
ally('dga_n_banner', '깃발 방패병', '기사', 2, 1, 4, '낯가림', '방패 돌격한 내 동료 공격력 +1', V('n', { aura: (a, o) => (charged(o) ? 1 : 0) }));
ally('dga_n_wall', '성벽 기사', '기사', 3, 1, 5, '낯가림', '내 턴 끝: 체력 +1', V('n', { endTurn: (a) => E.buff(a, 0, 1) }));
ally('dga_n_captain', '방패 돌격대장', '기사', 4, 3, 4, '평범함', '등장: 내 낯가림 동료 하나 +0/+2', V('n', { tgt: 'myAlly',
  pick: (o) => o.per === '낯가림', onSummon: (a, s, t) => { if (t && t !== a) E.buff(t, 0, 2); },
  aiPick: (s, st, pool) => pool.filter((o) => o.hp < T.chargeHp).sort((p, q) => q.hp - p.hp)[0] || pool[0] }));
ally('dga_n_bulwark', '철벽 수호자', '기사', 5, 1, 7, '낯가림', '방패 돌격하면 적 동료 하나 2 피해', V('n', {
  onCharge: (a, s) => { const t = E.killableFoe(s, 2) || E.bestFoeAlly(s); if (t) E.hitAlly(t, 2); } }));
ally('dga_n_fortress', '움직이는 성채', '기사', 7, 2, 9, '낯가림', '방패 돌격하면 한 턴에 2번 공격', V('n', { attacks: (a) => (charged(a) ? 2 : 1) }));

scroll('dga_n_temper', '방패 다지기', 1, `내 낯가림 동료 하나 +0/+2. 체력 ${T.chargeHp} 이상이 되면 이번 턴 방패 돌격`, 'myAlly', (c) => {
  E.buff(c.t, 0, 2); if (c.t.hp >= T.chargeHp) charge(c.t); }, V('n', { pick: (o) => o.per === '낯가림',
  aiPick: (s, st, pool) => pool.filter((o) => o.hp < T.chargeHp).sort((p, q) => q.hp - p.hp)[0] || pool[0] }));
scroll('dga_n_signal', '돌격 신호', 2, '내 낯가림 동료 하나 이번 턴 방패 돌격 (체력과 상관없이)', 'myAlly', (c) => charge(c.t), V('n', {
  pick: (o) => o.per === '낯가림' && !charged(o), ai: (s) => s.other.field.length > 0 && shyOf(s).some((o) => o.born !== E.state().turnId && !charged(o)),
  aiPick: (s, st, pool) => pool.filter((o) => o.born !== E.state().turnId).sort((p, q) => E.atkOf(q) + q.hp - E.atkOf(p) - p.hp)[0] || pool[0] }));
scroll('dga_n_push', '성벽 밀어내기', 4, `내 낯가림 동료 전체 +0/+2, 그중 체력 ${T.chargeHp} 이상인 동료는 이번 턴 방패 돌격`, null, (c) => {
  const walls = shyOf(c.s); walls.forEach((o) => E.buff(o, 0, 2)); walls.forEach((o) => { if (o.hp >= T.chargeHp) charge(o); }); }, V('n', {
  ai: (s) => shyOf(s).length >= 2 }));

// =============================================================================================
// Combo overrides
// =============================================================================================
const ownDeck = (k, d) => d.deck === `gawain.${k}`;
/** Other decks' dedicated cards stay out of this default deck (a player may still add them). */
const focusFor = (k, old) => (d) => (ownDeck(k, d) ? 5 : d.deck ? -99 : old(d));
const wantFor = (k, n) => (d) => (ownDeck(k, d) ? n[d.id.split('_').pop()] || 3 : 0);
const thornsTo = (a, n) => { E.hitAlly(a, n); };

export const COMBOS = {
  a: {
    hp: 26,
    passive: `낯가림 동료가 받는 피해 -1. 낯가림 동료가 적 동료에게 맞으면 인내 +1, 그 적 동료는 ${T.thorns} 피해 (인내 ${T.vowHigh} 이상이면 ${T.thornsHigh})`,
    P: {
      armor: (t) => (t.per === '낯가림' ? 1 : 0),
      guarded: (a, t, s) => { if (t.per !== '낯가림') return; vow(s, 1); thornsTo(a, vowOf(s) >= T.vowHigh ? T.thornsHigh : T.thorns); },
    },
    focus: focusFor('a', (d) => (d.per === '낯가림' ? 3 : 0)),
    want: wantFor('a', { novice: 2, bearer: 3, monk: 2, mirror: 3, vestal: 2, paladin: 2 }),
  },
  b: {
    hp: 16,
    passive: `내 턴 시작에 햇살 +1, 불굴 카드를 쓰면 햇살 +1. 햇살 ${T.sunStep}마다 최대 의지 +1 (불굴이면 대신 적 챔피언 ${T.sunBurn} 피해). 불굴이면 내 턴 시작에 0비용 갈라틴 1장을 패에`,
    P: {
      turnStart: (s) => { sun(s, 1); sunTurn(s); if (E.unyield(s)) E.addHand(s, 'g_galatine0'); },
      played: (s, d) => { if (has(d, '불굴')) sun(s, 1); },
      check: (s) => sunTurn(s),
    },
    focus: focusFor('b', (d) => (has(d, '불굴') ? 3 : isAlly(d) && d.cost === 1 ? -1 : 0)),
    want: wantFor('b', { dawn: 2, dial: 2, noon: 3, sunknight: 2, warden: 2, avatar: 2 }),
  },
  g: {
    hp: 20,
    passive: `신사 동료 +${T.gentAtk}/+1. 내 턴 끝에 내 동료가 하나뿐이면 묵주 +1, 묵주 ${T.beadDuel} 이상이면 혼자인 내 동료는 도전. 신사 동료가 쓰러지면 내 챔피언 체력 +3`,
    P: {
      summoned: (a) => { if (has(DEFS[a.id], '신사')) E.buff(a, T.gentAtk, 1); },
      removed: (s, a) => { if (a.side === s && has(DEFS[a.id], '신사')) E.healChamp(s, 3); },
      turnEnd: (s) => { if (s.field.length === 1) bead(s, 1); },
      attacks: (a, s) => (beadOf(s) >= T.beadDuel && E.alone(a) ? 2 : 1),
    },
    rule: '동료 최대 16장', alliesMax: 16,
    focus: focusFor('g', (d) => (has(d, '신사') ? 4 : 0)),
    want: wantFor('g', { step: 2, rosary: 2, pilgrim: 3, duelist: 3, grail: 2, master: 2 }),
  },
  n: {
    hp: 18,
    passive: `내 턴 끝에 체력이 가장 높은 낯가림 동료 +0/+1. 낯가림 동료를 친 적 동료는 ${T.nThorns} 피해. 내 턴 시작에 체력 ${T.chargeHp} 이상인 낯가림 동료는 방패 돌격 (이번 턴 낯가림이 풀리고 공격력 +${T.chargeAtk})`,
    P: {
      turnStart: (s) => { shyOf(s).filter((o) => o.hp >= T.chargeHp).forEach(charge); },
      // a charged wall is 평범함 until the turn ends, so it still counts as a wall here
      turnEnd: (s) => { const a = mine(s, (o) => o.per === '낯가림' || charged(o)).sort((p, q) => q.hp - p.hp)[0]; if (a) E.buff(a, 0, 1); },
      guarded: (a, t) => { if (t.per === '낯가림') thornsTo(a, T.nThorns); },
    },
    focus: focusFor('n', (d) => (d.per === '낯가림' ? 2 : 0)),
    want: wantFor('n', { squire: 2, banner: 3, wall: 3, captain: 3, bulwark: 3, fortress: 2 }),
  },
};
