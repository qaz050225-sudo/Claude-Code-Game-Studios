// The ten duel champions (design/gdd/duel-champions.md): base HP, passive and five skills, and
// the α / β / γ set combos plus the 일반 조합 from general gear. A combo changes the HP, the
// passive (P hooks the rules call), two skills (one for 일반) and the deck rule.
// Skills reach the rules through E (filled by src/duel/core.js); numbers are the doc's.
import { E, DEFS, skill } from './cards.js';
import { KNIGHT_FUSIONS } from './cards-more.js';
import { DECK_COMBOS } from './decks/index.js';

// ---- helpers ------------------------------------------------------------------------------
const mine = (s, f = () => true) => E.allies(s).filter(f);
const theirs = (s) => E.foeAllies(s);
const buffAll = (s, at, hp, f) => mine(s, f).forEach((o) => E.buff(o, at, hp));
const hitAllFoes = (s, n) => theirs(s).forEach((t) => E.hitAlly(t, n));
const randomHits = (s, n, times) => { for (let i = 0; i < times; i++) { const pool = [...theirs(s), s.other.champ]; E.hit(pool[Math.floor(E.rng() * pool.length)], n); } };
const bestTwo = (s) => theirs(s).slice().sort((p, q) => E.atkOf(q) - E.atkOf(p)).slice(0, 2);
const kill = (t) => { t.hp = 0; E.float(t, '처치', '#d66'); };
const autoFoe = (s, n) => E.killableFoe(s, n) || E.bestFoeAlly(s) || s.other.champ;
const has = (d, kw) => (d.kws || []).includes(kw);
/** Turns a stat bonus on and off with a condition (kept on the ally under key). */
function toggle(a, key, on, at, hp) {
  if (on && !a[key]) { a[key] = true; a.atk += at; a.hp += hp; a.max += hp; }
  else if (!on && a[key]) { a[key] = false; a.atk -= at; a.max -= hp; a.hp = Math.min(a.hp, a.max); }
}
/** 가웨인: when an enemy ally strikes one of my 낯가림 allies, that ally takes n back. */
const thorns = (n) => ({ guarded: (a, t) => { if (t.per === '낯가림') { E.hitAlly(a, n); } } });
const tribeHp = (tribe) => ({ summoned: (a) => { if (a.tribe === tribe) { a.hp += 1; a.max += 1; } }, handHp: (d) => (d.tribe === tribe ? 1 : 0) });
const perHp = (per) => ({ summoned: (a) => { if (a.per === per) { a.hp += 1; a.max += 1; } }, handHp: (d) => (d.per === per ? 1 : 0) });
const firstHit = (f) => ({ strike: (a, t, s) => (a.used === 0 && f(a, t, s) ? 1 : 0) });
const lastSkill = (s, not) => (s.skillsUsed || []).filter((id) => id !== not && DEFS[id] && DEFS[id].kind === 'skill').pop();
// skill(id, name, cost, text, tgt, play, enhanced) — enhanced is {cost?, text, tgt?, play}
const sk = (id, name, cost, text, tgt, play, e, x = {}) => { skill(id, name, cost, text, tgt, play, e); Object.assign(DEFS[id], x); };

// ---- deck-rule checks: (ids of the 40 normal cards) → problem text or null -------------------
const count = (ids, f) => ids.filter((id) => f(DEFS[id])).length;
const isAlly = (d) => d.kind === 'ally';
const atLeast = (n, label, f) => (ids) => (count(ids, (d) => isAlly(d) && f(d)) >= n ? null : `${label} 동료 ${n}장 이상`);
const perAtLeast = (per, n) => atLeast(n, per, (d) => d.per === per);
const alliesMax = (n) => (ids) => (count(ids, isAlly) <= n ? null : `동료 최대 ${n}장`);
/** A count cap the default deck builder also respects: at most n cards matching f. */
const capRule = (n, label, f) => ({ cap: { n, f }, check: (ids) => (count(ids, f) <= n ? null : label) });
const both = (...fs) => (ids) => fs.map((f) => f(ids)).find(Boolean) || null;

// =============================================================================================
// 아서 — 모험가 (skills s_* live in cards.js from the prototype)
// =============================================================================================
const ARTHUR = {
  id: 'protagonist', name: '아서', cls: '모험가', tribes: ['중립', '용사', '기계', '기술자'],
  hp: 22, passive: '동료를 소환하면 그 동료 +0/+1', P: { summoned: (a) => E.buff(a, 0, 1) }, // 사용자 설계 (2026-12-11)
  skills: ['a_cheer', 'a_scout', 'a_volley', 'a_bandage', 'a_breath'], // 사용자 설계 (2026-12-11); the combos' swaps still name the old skills, so they change nothing until the combos are redesigned
  combos: {
    // 사용자 설계 (2026-12-11, design/gdd/duel-adventurer.md): 스킬 3종, 1·2번 두 장씩 + 3번 한 장 = 덱 45장
    a: { name: 'α 단속복', sub: '모험가 덱', hp: 22, passive: '내 필드에 모험가 동료가 3장 이상이면 내 동료 전체 +2/+2',
      P: { check: (s) => { const on = mine(s, (o) => DEFS[o.id].cls === '모험가').length >= 3; mine(s).forEach((o) => toggle(o, 'adv3', on, 2, 2)); } },
      skills: ['aa_rush', 'aa_rush', 'aa_supply', 'aa_supply', 'aa_camp'], swap: {}, rule: `동료 최대 ${22}장`, alliesMax: 22,
      focus: (d) => (d.cls === '모험가' && d.set === 'v2' && !d.deck ? (d.wave === 2 ? 4 : 3) : 0), want: (d) => (isAlly(d) && d.wave === 2 ? 2 : 0) }, // the α cards first, then the rest of the user's 모험가 set
    b: { name: 'β 순찰 무장', sub: '동기화 덱', hp: 20, passive: '동기화 동안 내 기계 동료 공격력 +1',
      P: { atk: (a, s) => (E.isMech(a) && E.sync(s) ? 1 : 0) },
      swap: { s_order: 's_cog', s_tag: 's_salvage' }, rule: '기계 동료 12장 이상, 용사 없음',
      check: both(atLeast(12, '기계', (d) => d.tribe === '기계'), (ids) => (count(ids, (d) => d.tribe === '용사') ? '용사 동료를 넣을 수 없음' : null)),
      focus: (d) => (d.tribe === '기계' ? 3 : d.tribe === '용사' ? -99 : 0) },
    g: { name: 'γ 황혼의 단속관', sub: '어그로 덱', hp: 21, passive: '가속이 최대 의지 6까지 켜지고, 가속 동안 내 동료가 모두 급함',
      P: { accelWill: 6, haste: (a, s) => E.accel(s) },
      swap: { s_oath: 's_charge', s_patrol: 's_chase' }, rule: '동료 최대 22장, 비용 6 이상 동료 금지', alliesMax: 22,
      check: (ids) => (count(ids, (d) => isAlly(d) && d.cost >= 6) ? '비용 6 이상 동료 금지' : null), focus: (d) => (d.aggroDraw ? 4 : !isAlly(d) ? (d.dmg ? 2 : 0) : d.cost <= 2 ? 2 : d.cost >= 6 ? -99 : 0) },
    n: { name: '일반 조합', sub: '급함 입문 덱', hp: 17, passive: '급함 동료 체력 +1', P: perHp('급함'),
      swap: { s_oath: 's_aid' }, rule: '급함 동료 6장 이상, 동료 최대 13장', alliesMax: 13, check: perAtLeast('급함', 6), focus: (d) => (d.per === '급함' ? 2 : 0) },
  },
};

// =============================================================================================
// 멀린 — 마법사
// =============================================================================================
sk('m_star', '별빛 화살', 1, '2 피해', 'enemyAny', (c) => E.hit(c.t, 2), { text: '3 피해, 카드 1장', play: (c) => { E.hit(c.t, 3); E.draw(c.s, 1); } }, { dmg: 2 });
sk('m_veil', '장막', 2, '내 동료 하나가 다음에 받는 피해 0', 'myAlly', (c) => { c.t.shield = true; E.float(c.t, '장막', '#e3c26b'); },
  { text: '내 동료 전체가 다음에 받는 피해 0', tgt: null, play: (c) => mine(c.s).forEach((o) => { o.shield = true; }) });
sk('m_pact', '계약', 1, '카드 2장 뽑고 내 챔피언 1 피해', null, (c) => { E.draw(c.s, 2); E.hitChamp(c.s, 1); }, { text: '카드 3장', play: (c) => E.draw(c.s, 3) });
sk('m_scene', '무대 전환', 3, '적 동료 하나를 적 손패로 되돌림', 'enemyAlly', (c) => E.bounce(c.t),
  { cost: 2, text: '적 동료 둘을 적 손패로 되돌림', tgt: null, play: (c) => bestTwo(c.s).forEach((t) => E.bounce(t)) });
sk('m_night', '별 없는 밤', 6, '적 동료 전체 3 피해', null, (c) => hitAllFoes(c.s, 3),
  { text: '적 동료 전체 4 피해, 적 챔피언 2 피해', play: (c) => { hitAllFoes(c.s, 4); E.hitChamp(c.s.other, 2); } }, { ai: (s) => s.other.field.length >= 2 });
sk('m_long', '긴 공연', 3, '최대 의지 +1', null, (c) => E.maxUp(c.s, 1), { text: '최대 의지 +2', play: (c) => E.maxUp(c.s, 2) }, { kws: ['불굴'] });
sk('m_encore', '앙코르', 5, '이번 판에 쓴 챔피언 스킬 하나를 패로', null, (c) => { const id = lastSkill(c.s, 'm_encore'); if (id) E.addHand(c.s, id); },
  { cost: 3, text: '이번 판에 쓴 챔피언 스킬 하나를 패로', play: (c) => { const id = lastSkill(c.s, 'm_encore'); if (id) E.addHand(c.s, id); } }, { ai: (s) => !!lastSkill(s, 'm_encore') });
sk('m_conduct', '지휘', 2, '이번 턴 다음 스크롤이 2번 발동', null, (c) => { c.s.echo = true; }, { cost: 1, text: '이번 턴 다음 스크롤이 2번 발동', play: (c) => { c.s.echo = true; } },
  { kws: ['스크롤'], ai: (s) => s.hand.some((h) => DEFS[h.id].kind === 'scroll') });
const chain = (cap) => (c) => E.hit(c.t, Math.min(cap, c.s.scrollsGame || 0));
sk('m_starchain', '별사슬', 4, '이번 판에 쓴 스크롤 수만큼 적 하나에 피해 (최대 8)', 'enemyAny', chain(8), { text: '이번 판에 쓴 스크롤 수만큼 적 하나에 피해 (최대 12)', play: chain(12) }, { kws: ['스크롤'] });
sk('m_solo', '독무대', 2, '내 동료 하나만 남기고 나머지를 손패로, 남은 동료에게 되돌린 수만큼 +1/+1', 'myAlly', (c) => {
  const rest = mine(c.s, (o) => o !== c.t); rest.forEach((o) => E.bounce(o)); if (rest.length) E.buff(c.t, rest.length, rest.length); },
  { cost: 1, text: '내 동료 하나만 남기고 나머지를 손패로, 남은 동료에게 되돌린 수만큼 +1/+1', play: (c) => { const rest = mine(c.s, (o) => o !== c.t); rest.forEach((o) => E.bounce(o)); if (rest.length) E.buff(c.t, rest.length, rest.length); } },
  { kws: ['신사'] });
const cast = (c) => { const i = c.s.deck.findIndex((x) => has(DEFS[x.id], '신사') && isAlly(DEFS[x.id])); if (i < 0) return; const [x] = c.s.deck.splice(i, 1); E.summon(c.s, x.id); };
sk('m_cast', '주연 발탁', 3, '덱에서 신사 동료 하나를 찾아 소환', null, cast, { cost: 2, text: '덱에서 신사 동료 하나를 찾아 소환', play: cast }, { kws: ['신사'] });
sk('m_little', '잔별', 3, '적 동료 전체 1 피해', null, (c) => hitAllFoes(c.s, 1), { text: '적 동료 전체 2 피해', play: (c) => hitAllFoes(c.s, 2) }, { ai: (s) => s.other.field.length >= 2 });
const MERLIN = {
  id: 'merlin', name: '멀린', cls: '마법사', tribes: ['중립', '마법사'],
  hp: 20, passive: '박수갈채: 스크롤을 쓰면 내 마법사 동료 하나 이번 턴 공격력 +1',
  P: { played: (s, d) => { if (d.kind !== 'scroll') return; const a = mine(s, (o) => o.tribe === '마법사')[0]; if (a) { a.tmpAtk += 1; E.float(a, '+1공', '#e3c26b'); } } },
  skills: ['m_star', 'm_veil', 'm_pact', 'm_scene', 'm_night'],
  combos: {
    a: { name: 'α 무대 의상', sub: '불굴 덱', hp: 20, passive: '불굴이면 챔피언 스킬 비용 -2',
      P: { cost: (d, v, s) => (d.kind === 'skill' && E.unyield(s) ? v - 2 : v) }, swap: { m_veil: 'm_long', m_pact: 'm_encore' },
      rule: '비용 7 이상 카드는 같은 카드 4장까지, 동료 최대 15장', alliesMax: 15, copies: (d) => (d.cost >= 7 ? 4 : 0), focus: (d) => (has(d, '불굴') ? 3 : d.cost >= 7 ? 1 : 0) },
    b: { name: 'β 지휘봉', sub: '스크롤 덱', hp: 20, passive: '한 턴의 2번째 스크롤부터 비용 -1',
      P: { cost: (d, v, s) => (d.kind === 'scroll' && (s.scrollsTurn || 0) >= 1 ? v - 1 : v) }, swap: { m_scene: 'm_conduct', m_night: 'm_starchain' },
      rule: '동료 최대 10장', alliesMax: 10, focus: (d) => (d.kind === 'scroll' ? 2 : 0) },
    g: { name: 'γ 별사슬', sub: '신사 덱', hp: 18, passive: '내 필드 동료가 하나뿐이면 그 동료 +2/+1',
      P: { check: (s) => mine(s).forEach((o) => toggle(o, 'mgOn', s.field.length === 1, 2, 1)), cost: (d, v) => (isAlly(d) && has(d, '신사') ? v - 1 : v) },
      swap: { m_veil: 'm_solo', m_pact: 'm_cast' }, rule: '신사 동료 비용 -1, 동료 최대 17장', alliesMax: 17, focus: (d) => (has(d, '신사') ? 4 : 0) },
    n: { name: '일반 조합', sub: '차분함 입문 덱', hp: 20, passive: '차분함 동료가 적 챔피언을 치면 +1 피해 (턴당 1)',
      P: { strike: (a, t, s) => (t.champ && a.per === '차분함' && !s.flagT.mn ? (s.flagT.mn = 1) : 0) },
      swap: { m_night: 'm_little' }, rule: '차분함 동료 6장 이상', check: perAtLeast('차분함', 6), focus: (d) => (d.per === '차분함' ? 2 : 0) },
  },
};

// =============================================================================================
// 로웨나 — 마법사
// =============================================================================================
const rp = (s) => (s.P.skillPlus ? s.P.skillPlus(s) : 0); // β: 가속 동안 챔피언 스킬 피해 +1
sk('r_cannon', '마도 철포 사격', 2, '3 피해', 'enemyAny', (c) => E.hit(c.t, 3 + rp(c.s)),
  { text: '4 피해, 다른 적 동료 하나 1 피해', play: (c) => { E.hit(c.t, 4 + rp(c.s)); const o = theirs(c.s).find((x) => x !== c.t); if (o) E.hitAlly(o, 1 + rp(c.s)); } }, { dmg: 3 });
sk('r_press', '압력 조절', 1, '내 동료 하나 +0/+3', 'myAlly', (c) => E.buff(c.t, 0, 3), { text: '내 동료 하나 +1/+4', play: (c) => E.buff(c.t, 1, 4) });
sk('r_ignite', '점화', 1, '적 동료 하나 1 피해, 이번 턴 공격 불가', 'enemyAlly', (c) => { E.hit(c.t, 1 + rp(c.s)); c.t.frozen = true; },
  { text: '적 동료 하나 2 피해, 공격 불가', play: (c) => { E.hit(c.t, 2 + rp(c.s)); c.t.frozen = true; } }, { dmg: 1 });
sk('r_proto', '시제품 투입', 3, '2/3 시제품 골렘(마법사·꼼꼼함) 소환', null, (c) => E.summon(c.s, 'protogolem'), { text: '3/4 시제품 골렘 소환', play: (c) => E.summon(c.s, 'protogolem2') });
sk('r_over', '과부하', 5, '내 동료 전체 +2/+0, 턴 끝에 각자 1 피해', null, (c) => mine(c.s).forEach((o) => { o.tmpAtk += 2; o.burn = 1; }),
  { text: '내 동료 전체 이번 턴 +2/+0', play: (c) => mine(c.s).forEach((o) => { o.tmpAtk += 2; }) }, { ai: (s) => s.field.length >= 2 });
const tuneUp = (n) => (c) => E.buff(c.t, n, n);
sk('r_tune', '정밀 조정', 2, '꼼꼼함 동료 하나에 턴 2번이 지난 효과 (+2/+2)', 'myAlly', tuneUp(2), { text: '턴 3번이 지난 효과 (+3/+3)', play: tuneUp(3) },
  { pick: (o) => o.per === '꼼꼼함', kws: ['꼼꼼함'] });
const blue = (c) => E.tutor(c.s, (d) => isAlly(d) && d.per === '꼼꼼함', 1);
sk('r_blue', '설계도', 1, '덱에서 꼼꼼함 동료 1장을 패에', null, blue, { cost: 0, text: '덱에서 꼼꼼함 동료 1장을 패에', play: blue });
sk('r_vent', '증기 분사', 0, '적 동료 하나 1 피해, 가속이면 적 챔피언에게도 1', 'enemyAlly', (c) => { E.hit(c.t, 1 + rp(c.s)); if (E.accel(c.s)) E.hitChamp(c.s.other, 1 + rp(c.s)); },
  { text: '적 동료 하나 2 피해, 가속이면 적 챔피언에게도 2', play: (c) => { E.hit(c.t, 2 + rp(c.s)); if (E.accel(c.s)) E.hitChamp(c.s.other, 2 + rp(c.s)); } }, { dmg: 1, kws: ['가속'] });
sk('r_rapid', '속사', 2, '무작위 적에게 1 피해 3번', null, (c) => randomHits(c.s, 1 + rp(c.s), 3), { text: '무작위 적에게 1 피해 4번', play: (c) => randomHits(c.s, 1 + rp(c.s), 4) });
const bombard = (c) => { hitAllFoes(c.s, 5); E.hitChamp(c.s.other, 5); };
sk('r_bombard', '카이어웬트 포격', 8, '적 전체 5 피해', null, bombard, { cost: 6, text: '적 전체 5 피해', play: bombard }, { kws: ['불굴'] });
sk('r_build', '압력 축적', 2, '다음 내 턴 의지 +2', null, (c) => { c.s.willNext = (c.s.willNext || 0) + 2; }, { text: '다음 내 턴 의지 +3', play: (c) => { c.s.willNext = (c.s.willNext || 0) + 3; } });
sk('r_oil', '기름칠', 2, '내 동료 하나 +1/+1', 'myAlly', (c) => E.buff(c.t, 1, 1), { text: '내 동료 하나 +2/+2', play: (c) => E.buff(c.t, 2, 2) });
const ROWENA = {
  id: 'rowena', name: '로웨나', cls: '마법사', tribes: ['중립', '마법사'],
  hp: 18, passive: '현장 기록: 차분함 동료가 적 챔피언을 치면 카드 1장 (턴당 1)',
  P: { champHit: (a, s) => { if (a.per === '차분함' && !s.flagT.rw) { s.flagT.rw = 1; E.draw(s, 1); } } },
  skills: ['r_cannon', 'r_press', 'r_ignite', 'r_proto', 'r_over'],
  combos: {
    a: { name: 'α 작업복', sub: '꼼꼼함 성장 덱', hp: 19, passive: '꼼꼼함 동료 체력 +1', P: perHp('꼼꼼함'),
      swap: { r_over: 'r_tune', r_ignite: 'r_blue' }, rule: '꼼꼼함 동료 6장 이상, 동료 최대 16장', alliesMax: 16, check: perAtLeast('꼼꼼함', 6), focus: (d) => (d.per === '꼼꼼함' ? 3 : 0) }, // shortcut: 기존 중립 동료가 빠져 문턱을 낮춤 (사용자 재설계 전까지)
    b: { name: 'β 증기 부츠', sub: '가속 덱', hp: 21, passive: '가속이 최대 의지 6까지 켜지고, 가속 동안 챔피언 스킬 피해 +1', P: { accelWill: 6, skillPlus: (s) => (E.accel(s) ? 1 : 0) },
      swap: { r_press: 'r_vent', r_proto: 'r_rapid' }, rule: '비용 4 이상 카드 8장까지', ...capRule(8, '비용 4 이상 카드 8장까지', (d) => d.cost >= 4), focus: (d) => (d.aggroDraw ? 4 : !isAlly(d) ? (d.dmg ? 2 : 0) : d.cost <= 2 ? 2 : d.cost >= 4 ? -2 : 0) },
    g: { name: 'γ 압력계', sub: '불굴 대포 덱', hp: 19, passive: '불굴이면 내 턴 시작에 적 챔피언 1 피해',
      P: { turnStart: (s) => { if (E.unyield(s)) E.hitChamp(s.other, 1); } },
      swap: { r_cannon: 'r_bombard', r_press: 'r_build' }, rule: '동료 최대 12장', alliesMax: 12, focus: (d) => (has(d, '불굴') ? 3 : d.kind === 'scroll' ? 1 : 0) },
    n: { name: '일반 조합', sub: '꼼꼼함 입문 덱', hp: 17, passive: '꼼꼼함 동료가 처음 공격력이 오를 때 체력도 +1',
      P: { careful: (a) => { if (!a.rwFirst) { a.rwFirst = true; E.buff(a, 0, 1); } } },
      swap: { r_over: 'r_oil' }, rule: '꼼꼼함 동료 6장 이상, 동료 최대 17장', alliesMax: 17, check: perAtLeast('꼼꼼함', 6), focus: (d) => (d.per === '꼼꼼함' ? 2 : 0) },
  },
};

// =============================================================================================
// 랜슬롯 — 격투가
// =============================================================================================
sk('l_knuckle', '기둥 너클', 1, '적 동료 하나 2 피해, 광폭이면 3', 'enemyAlly', (c) => E.hit(c.t, E.rage(c.s) ? 3 : 2),
  { text: '적 동료 하나 3 피해, 광폭이면 5', play: (c) => E.hit(c.t, E.rage(c.s) ? 5 : 3) }, { dmg: 2, kws: ['광폭'] });
sk('l_hold', '버티기', 2, '내 챔피언 체력 +4', null, (c) => E.healChamp(c.s, 4), { text: '내 챔피언 체력 +6, 카드 1장', play: (c) => { E.healChamp(c.s, 6); E.draw(c.s, 1); } },
  { ai: (s) => s.champ.hp <= s.champ.max - 4 });
sk('l_train', '자기 단련', 1, '내 챔피언 2 피해, 카드 2장', null, (c) => { E.hitChamp(c.s, 2); E.draw(c.s, 2); }, { text: '내 챔피언 2 피해, 카드 3장', play: (c) => { E.hitChamp(c.s, 2); E.draw(c.s, 3); } },
  { ai: (s) => s.champ.hp > 6 });
const stand = (c) => { c.s.capT = true; E.float(c.s.champ, '버팀', '#e3c26b'); };
sk('l_stand', '무너지지 않는다', 3, '다음 적 턴에 내 챔피언이 받는 피해는 공격마다 최대 1', null, stand, { cost: 2, text: '다음 적 턴에 내 챔피언이 받는 피해는 공격마다 최대 1', play: stand },
  { ai: (s) => s.other.field.length >= 2 });
sk('l_barrage', '난타', 4, '내 동료 전체 이번 턴 도전', null, (c) => mine(c.s).forEach((o) => { o.atkTurn = 2; }),
  { text: '내 동료 전체 이번 턴 도전, +1/+0', play: (c) => mine(c.s).forEach((o) => { o.atkTurn = 2; o.tmpAtk += 1; }) }, { ai: (s) => s.field.length >= 2 });
sk('l_resolve', '각오', 0, '내 챔피언 4 피해, 이번 턴 의지 +2', null, (c) => { E.hitChamp(c.s, 4); c.s.will += 2; },
  { text: '내 챔피언 4 피해, 이번 턴 의지 +3', play: (c) => { E.hitChamp(c.s, 4); c.s.will += 3; } }, { kws: ['광폭'], ai: (s) => s.champ.hp > 10 });
const counter = (per) => (c) => E.hit(c.t, Math.floor((c.s.lost || 0) / per));
sk('l_counter', '역습', 3, '이번 판에 잃은 체력 3마다 적 하나에 1 피해', 'enemyAny', counter(3), { text: '이번 판에 잃은 체력 2마다 적 하나에 1 피해', play: counter(2) },
  { ai: (s) => (s.lost || 0) >= 6 });
const flurry = (c) => { c.t.atkTurn = 3; E.float(c.t, '3번 공격', '#e3c26b'); };
sk('l_flurry', '연타 지시', 2, '동료 하나 이번 턴 공격 3번', 'myAlly', flurry, { cost: 1, text: '동료 하나 이번 턴 공격 3번', play: flurry });
sk('l_rush', '돌진', 1, '동료 하나 이번 턴 급함 +1/+0', 'myAlly', (c) => { c.t.haste = true; c.t.tmpAtk += 1; }, { text: '동료 하나 이번 턴 급함 +2/+0', play: (c) => { c.t.haste = true; c.t.tmpAtk += 2; } });
const stomp = (n) => (c) => { E.hit(c.t, n); const m = mine(c.s).sort((p, q) => q.hp - p.hp)[0]; if (m) E.hitAlly(m, 1); };
sk('l_stomp', '짓밟기', 3, '적 동료 하나 4 피해, 내 동료 하나 1 피해', 'enemyAlly', stomp(4), { text: '적 동료 하나 6 피해, 내 동료 하나 1 피해', play: stomp(6) }, { dmg: 4 });
const arena = (n) => (c) => [...mine(c.s), ...theirs(c.s)].forEach((t) => E.hitAlly(t, n));
sk('l_arena', '투기장', 5, '모든 동료 2 피해', null, arena(2), { text: '모든 동료 3 피해', play: arena(3) }, { kws: ['악당'], ai: (s) => s.other.field.length > s.field.length });
sk('l_together', '같이 버틴다', 3, '내 동료 전체 +0/+2', null, (c) => buffAll(c.s, 0, 2), { text: '내 동료 전체 +1/+2', play: (c) => buffAll(c.s, 1, 2) }, { ai: (s) => s.field.length >= 2 });
const LANCELOT = {
  id: 'lancelot', name: '랜슬롯', cls: '격투가', tribes: ['중립', '격투가'],
  hp: 25, passive: '기둥: 광폭이 체력 60% 이하에서 켜지고, 격투가 동료 체력 +1', P: { rageRatio: 0.6, ...tribeHp('격투가') },
  focus: (d) => (d.tribe === '격투가' ? 1 : 0),
  skills: ['l_knuckle', 'l_hold', 'l_train', 'l_stand', 'l_barrage'],
  combos: {
    a: { name: 'α 누빈 갑옷', sub: '광폭 탱크 덱', hp: 30, passive: '광폭 동안 내 동료 +1/+1',
      P: { check: (s) => mine(s).forEach((o) => toggle(o, 'lrOn', E.rage(s), 1, 1)) },
      swap: { l_hold: 'l_resolve', l_barrage: 'l_counter' }, rule: '격투가 동료 10장 이상', check: atLeast(10, '격투가', (d) => d.tribe === '격투가'),
      focus: (d) => (d.tribe === '격투가' ? 3 : has(d, '광폭') ? 2 : 0) },
    b: { name: 'β 강철 장화', sub: '도전 어그로 덱', hp: 25, passive: '도전 동료의 첫 공격 +1 피해', P: firstHit((a) => a.per === '도전'),
      swap: { l_hold: 'l_flurry', l_stand: 'l_rush' }, rule: '동료 최대 20장', alliesMax: 20, focus: (d) => (d.aggroDraw ? 4 : d.per === '도전' ? 3 : 0) },
    g: { name: 'γ 쇠고리', sub: '악당 덱', hp: 27, passive: '동료가 제거될 때마다(양쪽) 내 챔피언 체력 +1 (턴당 3)',
      P: { removed: (s) => { if ((s.flagT.lr || 0) < 3) { s.flagT.lr = (s.flagT.lr || 0) + 1; E.healChamp(s, 1); } }, cost: (d, v) => (isAlly(d) && has(d, '악당') ? v - 1 : v) },
      swap: { l_train: 'l_stomp', l_barrage: 'l_arena' }, rule: '악당 동료 비용 -1', focus: (d) => (has(d, '악당') ? 4 : 0) },
    n: { name: '일반 조합', sub: '평범함 입문 덱', hp: 25, passive: '평범함 동료 체력 +1', P: perHp('평범함'),
      swap: { l_barrage: 'l_together' }, rule: '평범함 동료 6장 이상', check: perAtLeast('평범함', 6), focus: (d) => (d.per === '평범함' ? 2 : 0) },
  },
};

// =============================================================================================
// 틸다 — 격투가
// =============================================================================================
const scythe = (n) => (c) => bestTwo(c.s).forEach((t) => E.hitAlly(t, n));
sk('ti_scythe', '사슬 낫 휘두르기', 2, '적 동료 둘에게 2 피해', null, scythe(2), { text: '적 동료 둘에게 3 피해', play: scythe(3) }, { ai: (s) => s.other.field.length >= 1 });
sk('ti_reel', '감개 당기기', 1, '적 동료 하나 공격력 -2 (그 동료의 다음 턴까지)', 'enemyAlly', (c) => E.weaken(c.t, 2, 1),
  { text: '적 동료 하나 공격력 -2 (2턴)', play: (c) => E.weaken(c.t, 2, 2) });
sk('ti_coin', '첫 동전', 0, '이번 턴 다음 카드 비용 -1', null, (c) => { c.s.nextDisc = 1; }, { text: '이번 턴 다음 카드 비용 -2', play: (c) => { c.s.nextDisc = 2; } },
  { ai: (s) => s.hand.length >= 2 });
sk('ti_free', '풀려난 손', 2, '내 동료 하나 이번 턴 도전', 'myAlly', (c) => { c.t.atkTurn = 2; }, { text: '내 동료 하나 도전이 된다', play: (c) => { c.t.per = '도전'; E.float(c.t, '도전', '#e3c26b'); } });
const escape = (c) => { E.bounce(c.t); E.draw(c.s, 1); };
sk('ti_escape', '탈출', 3, '내 동료 하나를 손패로, 카드 1장', 'myAlly', escape, { cost: 1, text: '내 동료 하나를 손패로, 카드 1장', play: escape },
  { pick: (o) => !DEFS[o.id].token && !DEFS[o.id].fused, ai: () => false });
sk('ti_hide', '숨바꼭질', 1, '내 동료 하나 이번 턴 친근함', 'myAlly', (c) => E.tmpPer(c.t, '친근함'), { text: '내 동료 하나 친근함이 된다', play: (c) => { c.t.per = '친근함'; } }, { kws: ['친근함'] });
const back = (c) => E.strikeChamp(c.t);
const friendlyReady = (o) => o.per === '친근함' && o.used === 0 && !o.frozen;
sk('ti_back', '뒤통수', 2, '내 친근함 동료 하나가 적 챔피언을 바로 친다', 'myAlly', back, { cost: 1, text: '내 친근함 동료 하나가 적 챔피언을 바로 친다', play: back }, { pick: friendlyReady });
const quick = (c) => E.draw(c.s, E.accel(c.s) ? 3 : 2);
sk('ti_quick', '빠른 손', 1, '카드 2장, 가속이면 3장', null, quick, { cost: 0, text: '카드 2장, 가속이면 3장', play: quick }, { kws: ['가속'] });
const whip = (n) => (c) => { for (let i = 0; i < n; i++) if (!c.t.champ && c.t.hp <= 0) break; else E.hit(c.t, 1); };
sk('ti_whip', '쇠사슬 채찍', 1, '1 피해 2번', 'enemyAny', whip(2), { text: '1 피해 3번', play: whip(3) }, { dmg: 2 });
sk('ti_endure', '버티는 자', 2, '향기면 내 동료 하나 +2/+2', 'myAlly', (c) => { if (E.scent(c.s)) E.buff(c.t, 2, 2); }, { text: '향기면 내 동료 하나 +3/+3', play: (c) => { if (E.scent(c.s)) E.buff(c.t, 3, 3); } },
  { kws: ['향기'] });
const tCounter = (c) => E.hit(c.t, theirs(c.s).length);
sk('ti_counter', '반격 사슬', 3, '적 동료 수만큼 적 하나에 피해', 'enemyAny', tCounter, { cost: 2, text: '적 동료 수만큼 적 하나에 피해', play: tCounter });
const again = (c) => { c.t.atkTurn = (c.t.per === '도전' ? 2 : 1) + 1; E.float(c.t, '1번 더', '#e3c26b'); };
sk('ti_again', '다시 한 번', 2, '내 동료 하나 이번 턴 공격 1번 더', 'myAlly', again, { cost: 1, text: '내 동료 하나 이번 턴 공격 1번 더', play: again });
const TILDA = {
  id: 'tilda', name: '틸다', cls: '격투가', tribes: ['중립', '격투가'],
  hp: 27, passive: '풀린 사슬: 도전 동료가 2번째로 공격할 때 +2 피해', P: { strike: (a) => (a.per === '도전' && a.used === 1 ? 2 : 0) },
  focus: (d) => (d.per === '도전' ? 2 : 0),
  skills: ['ti_scythe', 'ti_reel', 'ti_coin', 'ti_free', 'ti_escape'],
  combos: {
    a: { name: 'α 탐색자 가죽옷', sub: '친근함 기습 덱', hp: 23, passive: '친근함 동료 공격력 +1', P: { atk: (a) => (a.per === '친근함' ? 1 : 0) },
      swap: { ti_escape: 'ti_hide', ti_reel: 'ti_back' }, rule: '친근함 동료 6장 이상', check: perAtLeast('친근함', 6), focus: (d) => (d.per === '친근함' ? 3 : 0) }, // shortcut: 기존 중립 동료가 빠져 문턱을 낮춤 (사용자 재설계 전까지)
    b: { name: 'β 감개 신발', sub: '가속 덱', hp: 25, passive: '가속이 최대 의지 6까지 켜지고, 가속 동안 내 턴 첫 동료 비용 -1',
      P: { accelWill: 6, cost: (d, v, s) => (isAlly(d) && E.accel(s) && !(s.alliesTurn || 0) ? v - 1 : v) },
      swap: { ti_free: 'ti_quick', ti_escape: 'ti_whip' }, rule: '비용 6 이상 동료 금지',
      check: (ids) => (count(ids, (d) => isAlly(d) && d.cost >= 6) ? '비용 6 이상 동료 금지' : null), focus: (d) => (d.aggroDraw ? 4 : !isAlly(d) ? (d.dmg ? 2 : 0) : d.cost <= 2 ? 2 : isAlly(d) && d.cost >= 6 ? -99 : 0) },
    g: { name: 'γ 끊어진 족쇄', sub: '향기 덱', hp: 29, passive: '향기면 내 동료가 공격할 때 +2 피해', P: { strike: (a, t, s) => (E.scent(s) ? 2 : 0) },
      swap: { ti_coin: 'ti_endure', ti_escape: 'ti_counter' }, rule: '동료 최대 20장', alliesMax: 20, focus: (d) => (has(d, '향기') ? 3 : d.kind === 'scroll' ? 1 : 0) },
    // shortcut: "처음 소환된 턴 체력 +1" is kept after that turn
    n: { name: '일반 조합', sub: '도전 입문 덱', hp: 25, passive: '도전 동료가 처음 소환된 턴 체력 +1', P: perHp('도전'),
      swap: { ti_escape: 'ti_again' }, rule: '도전 동료 6장 이상, 동료 최대 18장', alliesMax: 18, check: perAtLeast('도전', 6), focus: (d) => (d.per === '도전' ? 2 : 0) },
  },
};

// =============================================================================================
// 가웨인 — 기사
// =============================================================================================
const galatine = (n) => (c) => E.hit(c.t, n);
sk('g_galatine', '갈라틴', 2, '적 동료 하나 3 피해', 'enemyAlly', galatine(3), { cost: 1, text: '적 동료 하나 4 피해', play: galatine(4) }, { dmg: 3 });
sk('g_galatine0', '갈라틴', 0, '적 동료 하나 3 피해', 'enemyAlly', galatine(3), { text: '적 동료 하나 4 피해', play: galatine(4) }, { dmg: 3, token: true });
sk('g_sun', '태양 아래', 2, '내 동료 하나 +0/+3, 낯가림이 된다', 'myAlly', (c) => { E.buff(c.t, 0, 3); c.t.per = '낯가림'; },
  { text: '내 동료 하나 +1/+4, 낯가림이 된다', play: (c) => { E.buff(c.t, 1, 4); c.t.per = '낯가림'; } });
sk('g_cover', '대신 맞겠습니다', 1, '다음 적 턴에 내 챔피언이 받을 피해를 내 동료 하나가 받는다', 'myAlly', (c) => { c.s.cover = c.t; E.float(c.t, '대신', '#e3c26b'); },
  { text: '다음 적 턴에 내 챔피언 대신 받는다, 받는 피해 절반', play: (c) => { c.s.cover = c.t; c.s.coverHalf = true; } }, { ai: (s) => s.field.some((o) => o.hp >= 5) });
sk('g_noon', '정오 기도', 3, '내 챔피언 체력 +3, 내 동료 전체 체력 +1', null, (c) => { E.healChamp(c.s, 3); buffAll(c.s, 0, 1); },
  { text: '내 챔피언 체력 +5, 내 동료 전체 체력 +2', play: (c) => { E.healChamp(c.s, 5); buffAll(c.s, 0, 2); } });
sk('g_robe', '성의 펼치기', 5, '1/4 정오의 시종(기사·낯가림) 2명', null, (c) => { E.summon(c.s, 'noonpage'); E.summon(c.s, 'noonpage'); },
  { text: '1/4 정오의 시종 3명', play: (c) => { for (let i = 0; i < 3; i++) E.summon(c.s, 'noonpage'); } });
const reflect = (cap) => (c) => E.hit(autoFoe(c.s, Math.min(cap, c.t.hp)), Math.min(cap, c.t.hp));
sk('g_reflect', '빛의 반사', 2, '내 낯가림 동료 하나의 체력만큼 적 하나에 피해 (최대 5)', 'myAlly', reflect(5), { text: '최대 7', play: reflect(7) }, { pick: (o) => o.per === '낯가림' });
sk('g_phalanx', '방진', 3, '내 낯가림 동료 전체 +0/+2', null, (c) => buffAll(c.s, 0, 2, (o) => o.per === '낯가림'),
  { text: '내 낯가림 동료 전체 +1/+3', play: (c) => buffAll(c.s, 1, 3, (o) => o.per === '낯가림') }, { ai: (s) => s.field.some((o) => o.per === '낯가림') });
sk('g_wait', '정오를 기다리며', 2, '최대 의지 +1', null, (c) => E.maxUp(c.s, 1), { text: '최대 의지 +2', play: (c) => E.maxUp(c.s, 2) }, { kws: ['불굴'] });
const sunblade = (c) => { hitAllFoes(c.s, 4); if (E.unyield(c.s)) E.hitChamp(c.s.other, 4); };
sk('g_sunblade', '태양검', 7, '적 동료 전체 4 피해, 불굴이면 적 챔피언 4 피해', null, sunblade, { cost: 6, text: '적 동료 전체 4 피해, 불굴이면 적 챔피언 4 피해', play: sunblade }, { kws: ['불굴'] });
const challenge = (safe) => (c) => { const t = E.bestFoeAlly(c.s); if (!t) return; const at = E.atkOf(t); E.hitAlly(t, E.atkOf(c.t)); if (!safe) E.hitAlly(c.t, at); };
sk('g_challenge', '결투 신청', 2, '내 신사 동료 하나와 적 동료 하나가 서로 친다', 'myAlly', challenge(false), { text: '내 신사 동료는 피해를 받지 않음', play: challenge(true) },
  { pick: (o) => has(DEFS[o.id], '신사'), ai: (s) => s.other.field.length > 0 });
sk('g_courtesy', '예의', 1, '적 동료 하나 이번 턴 공격 불가', 'enemyAlly', (c) => { c.t.frozen = true; }, { text: '적 동료 하나 다음 턴까지 공격 불가', play: (c) => { c.t.frozen = true; c.t.frozenT = 1; } });
sk('g_shield', '방패 들기', 2, '0/3 방패병(중립·낯가림) 1명', null, (c) => E.summon(c.s, 'shieldman'), { text: '1/4 방패병 1명', play: (c) => E.summon(c.s, 'shieldman2') });
const GAWAIN = {
  id: 'gawain', name: '가웨인', cls: '기사', tribes: ['중립', '기사', '검사'],
  hp: 27, passive: '수호: 낯가림 동료 체력 +1, 낯가림 동료를 친 적 동료는 2 피해', P: { ...perHp('낯가림'), ...thorns(2) },
  focus: (d) => (d.per === '낯가림' ? 1 : 0),
  skills: ['g_galatine', 'g_sun', 'g_cover', 'g_noon', 'g_robe'],
  combos: {
    a: { name: 'α 흰 성의', sub: '도발 벽 덱', hp: 30, passive: '낯가림 동료가 받는 피해 -1, 낯가림 동료를 친 적 동료는 2 피해', P: { armor: (t) => (t.per === '낯가림' ? 1 : 0), ...thorns(2) },
      swap: { g_galatine: 'g_reflect', g_noon: 'g_phalanx' }, rule: '낯가림 동료 8장 이상, 동료 최대 17장', alliesMax: 17, check: perAtLeast('낯가림', 8), focus: (d) => (d.per === '낯가림' ? 3 : 0) },
    b: { name: 'β 일륜', sub: '불굴 덱', hp: 22, passive: '불굴이면 내 턴 시작에 0비용 갈라틴 1장을 패에',
      P: { turnStart: (s) => { if (E.unyield(s)) E.addHand(s, 'g_galatine0'); } },
      swap: { g_cover: 'g_wait', g_robe: 'g_sunblade' }, rule: '비용 1 동료 4장까지, 동료 최대 15장', alliesMax: 15, ...capRule(4, '비용 1 동료 4장까지', (d) => isAlly(d) && d.cost === 1), focus: (d) => (has(d, '불굴') ? 3 : isAlly(d) && d.cost === 1 ? -1 : 0) },
    g: { name: 'γ 성공회 묵주', sub: '신사 덱', hp: 30, passive: '신사 동료 +2/+1, 신사 동료가 쓰러지면 내 챔피언 체력 +3',
      P: { summoned: (a) => { if (has(DEFS[a.id], '신사')) E.buff(a, 2, 1); }, removed: (s, a) => { if (a.side === s && has(DEFS[a.id], '신사')) E.healChamp(s, 3); } },
      swap: { g_noon: 'g_challenge', g_sun: 'g_courtesy' }, rule: '동료 최대 20장', alliesMax: 20, focus: (d) => (has(d, '신사') ? 4 : 0) },
    n: { name: '일반 조합', sub: '낯가림 입문 덱', hp: 25, passive: '내 턴 끝에 낯가림 동료 하나 체력 +1, 낯가림 동료를 친 적 동료는 2 피해',
      P: { turnEnd: (s) => { const a = mine(s, (o) => o.per === '낯가림')[0]; if (a) E.buff(a, 0, 1); }, ...thorns(2) },
      swap: { g_robe: 'g_shield' }, rule: '낯가림 동료 6장 이상', check: perAtLeast('낯가림', 6), focus: (d) => (d.per === '낯가림' ? 2 : 0) },
  },
};

// =============================================================================================
// 가레스 — 기사
// =============================================================================================
sk('ga_sword', '연습용 장검', 1, '2 피해', 'enemyAny', (c) => E.hit(c.t, 2), { text: '3 피해', play: (c) => E.hit(c.t, 3) }, { dmg: 2 });
const copy = (c) => { const id = lastSkill(c.s, 'ga_copy'); if (id) E.playAuto(c.s, id, false); };
sk('ga_copy', '형님 따라 하기', 2, '이번 판에 마지막으로 쓴 내 챔피언 스킬을 한 번 더 쓴다', null, copy, { cost: 1, text: '이번 판에 마지막으로 쓴 내 챔피언 스킬을 한 번 더 쓴다', play: copy },
  { ai: (s) => !!lastSkill(s, 'ga_copy') });
sk('ga_chat', '수다', 1, '카드 1장. 적의 다음 카드 비용 +1', null, (c) => { E.draw(c.s, 1); c.s.other.tax = 1; }, { text: '카드 2장. 적의 다음 카드 비용 +1', play: (c) => { E.draw(c.s, 2); c.s.other.tax = 1; } });
sk('ga_charge', '견습 돌격', 3, '2/1 견습 기사(검사·급함) 2명', null, (c) => { E.summon(c.s, 'squire_t'); E.summon(c.s, 'squire_t'); },
  { text: '3/1 견습 기사 2명', play: (c) => { E.summon(c.s, 'squire_t2'); E.summon(c.s, 'squire_t2'); } });
const salute = (n, sw) => (c) => mine(c.s).forEach((o) => E.buff(o, n, o.tribe === '검사' ? sw : 0));
sk('ga_salute', '존경의 경례', 2, '내 동료 전체 +1/+0, 검사는 +1/+1', null, salute(1, 1), { text: '내 동료 전체 +2/+0, 검사는 +2/+1', play: salute(2, 1) }, { ai: (s) => s.field.length >= 2 });
sk('ga_forward', '앞으로!', 1, '내 동료 하나 급함, +1/+0', 'myAlly', (c) => { c.t.per = '급함'; E.buff(c.t, 1, 0); }, { text: '내 동료 하나 급함, +2/+0', play: (c) => { c.t.per = '급함'; E.buff(c.t, 2, 0); } });
sk('ga_flail', '마구 휘두르기', 2, '무작위 적에게 1 피해 3번', null, (c) => randomHits(c.s, 1, 3), { text: '무작위 적에게 1 피해 4번', play: (c) => randomHits(c.s, 1, 4) });
sk('ga_notyet', '아직 안 끝났어', 0, '내 챔피언 3 피해, 카드 1장', null, (c) => { E.hitChamp(c.s, 3); E.draw(c.s, 1); }, { text: '내 챔피언 3 피해, 카드 2장', play: (c) => { E.hitChamp(c.s, 3); E.draw(c.s, 2); } },
  { kws: ['광폭'], ai: (s) => s.champ.hp > 8 });
sk('ga_rally', '분발', 3, '광폭이면 내 동료 전체 +2/+2', null, (c) => { if (E.rage(c.s)) buffAll(c.s, 2, 2); }, { text: '내 동료 전체 +2/+2', play: (c) => buffAll(c.s, 2, 2) },
  { kws: ['광폭'], ai: (s) => E.rage(s) && s.field.length >= 2 });
const drill = (n) => (c) => E.tutor(c.s, (d) => d.knightFuse, n);
sk('ga_drill', '합동 훈련', 2, '덱에서 기사단 융합 소재 1장을 패에', null, drill(1), { text: '덱에서 기사단 융합 소재 2장을 패에', play: drill(2) }, { kws: ['융합'] });
const spar = (n) => (c) => { mine(c.s).slice(0, 2).forEach((o) => E.buff(o, n, n)); c.s.fuseBonus = (c.s.fuseBonus || 0) + n; };
sk('ga_spar', '대련', 1, '내 동료 둘 각각 +1/+1, 이번 턴 융합 동료 +1/+1', null, spar(1), { text: '내 동료 둘 각각 +2/+2, 이번 턴 융합 동료 +2/+2', play: spar(2) }, { kws: ['융합'] });
sk('ga_come', '덤벼!', 1, '내 급함 동료 하나 +1/+0', 'myAlly', (c) => E.buff(c.t, 1, 0), { text: '내 급함 동료 하나 +2/+0', play: (c) => E.buff(c.t, 2, 0) }, { pick: (o) => o.per === '급함' });
const GARETH = {
  id: 'gareth', name: '가레스', cls: '기사', tribes: ['중립', '기사', '검사'],
  hp: 25, passive: '나도 할 수 있어: 급함 동료가 소환될 때 공격력 +1', P: { summoned: (a) => { if (a.per === '급함') a.atk += 1; } },
  skills: ['ga_sword', 'ga_copy', 'ga_chat', 'ga_charge', 'ga_salute'],
  combos: {
    a: { name: 'α 견습 기사복', sub: '급함 어그로 덱', hp: 16, passive: '급함 동료는 소환된 턴에도 적 챔피언을 칠 수 있다',
      P: { bornChamp: (a) => a.per === '급함' }, swap: { ga_chat: 'ga_forward', ga_copy: 'ga_flail' }, rule: '동료 최대 16장, 비용 4 이하 동료만', alliesMax: 16,
      check: (ids) => (count(ids, (d) => isAlly(d) && d.cost > 4) ? '비용 4 이하 동료만' : null), focus: (d) => (d.aggroDraw ? 4 : isAlly(d) && d.cost > 4 ? -99 : d.per === '급함' ? 3 : 0) },
    b: { name: 'β 형님의 반지', sub: '광폭 덱', hp: 28, passive: '광폭이면 내 검사 동료가 도전', P: { attacks: (a, s) => (E.rage(s) && a.tribe === '검사' ? 2 : 1) },
      swap: { ga_charge: 'ga_notyet', ga_salute: 'ga_rally' }, rule: '검사 동료 10장 이상', check: atLeast(10, '검사', (d) => d.tribe === '검사'),
      focus: (d) => (d.tribe === '검사' ? 3 : has(d, '광폭') ? 2 : 0) },
    g: { name: 'γ 존경의 휘장', sub: '융합 덱', hp: 25, passive: '기사·검사 동료도 융합 소재가 된다 (기사단 융합)', P: { fusions: KNIGHT_FUSIONS },
      swap: { ga_chat: 'ga_drill', ga_sword: 'ga_spar' }, rule: '기사단 융합 소재 6장 이상', check: atLeast(6, '기사단 융합 소재', (d) => d.knightFuse),
      focus: (d) => (d.knightFuse ? 4 : 0) },
    n: { name: '일반 조합', sub: '급함 입문 덱', hp: 22, passive: '급함 동료의 첫 공격 +1 피해', P: firstHit((a) => a.per === '급함'),
      swap: { ga_copy: 'ga_come' }, rule: '급함 동료 6장 이상, 동료 최대 18장', alliesMax: 18, check: perAtLeast('급함', 6), focus: (d) => (d.per === '급함' ? 2 : 0) },
  },
};

// =============================================================================================
// 갤러해드 — 사제
// =============================================================================================
sk('gl_spear', '순례의 창', 2, '2 피해, 내 챔피언 체력 +2', 'enemyAny', (c) => { E.hit(c.t, 2); E.healChamp(c.s, 2); },
  { text: '3 피해, 내 챔피언 체력 +3', play: (c) => { E.hit(c.t, 3); E.healChamp(c.s, 3); } }, { dmg: 2 });
sk('gl_grail', '성배의 빛', 1, '내 동료 하나 체력 +3', 'myAlly', (c) => E.healAlly(c.t, 3), { text: '내 동료 전체 체력 +2', tgt: null, play: (c) => mine(c.s).forEach((o) => E.healAlly(o, 2)) },
  { pick: (o) => o.hp < o.max });
sk('gl_oath', '맹세', 2, '적 동료 하나 공격력 0 (그 동료의 다음 턴까지)', 'enemyAlly', (c) => E.weaken(c.t, 99, 1), { text: '적 동료 하나 공격력 0 (2턴)', play: (c) => E.weaken(c.t, 99, 2) });
sk('gl_proc', '은빛 행렬', 3, '0/3 순례자(사제·낯가림) 2명', null, (c) => { E.summon(c.s, 'pilgrim'); E.summon(c.s, 'pilgrim'); },
  { text: '1/4 순례자 2명', play: (c) => { E.summon(c.s, 'pilgrim2'); E.summon(c.s, 'pilgrim2'); } });
sk('gl_care', '개의치 않소', 0, '직전 적 턴에 받은 피해 중 2 회복', null, (c) => E.healChamp(c.s, Math.min(2, c.s.lostPrev || 0)),
  { text: '직전 적 턴에 받은 피해 중 4 회복, 카드 1장', play: (c) => { E.healChamp(c.s, Math.min(4, c.s.lostPrev || 0)); E.draw(c.s, 1); } }, { ai: (s) => (s.lostPrev || 0) >= 2 });
const quiet = (c) => { if (E.scent(c.s)) E.draw(c.s, 2); };
sk('gl_quiet', '조용한 순례', 1, '향기면 카드 2장', null, quiet, { cost: 0, text: '향기면 카드 2장', play: quiet }, { kws: ['향기'], ai: (s) => E.scent(s) });
sk('gl_heart', '넓은 마음', 3, '적 동료 수만큼 내 챔피언 체력 +2', null, (c) => E.healChamp(c.s, 2 * theirs(c.s).length),
  { text: '적 동료 수만큼 내 챔피언 체력 +3', play: (c) => E.healChamp(c.s, 3 * theirs(c.s).length) }, { ai: (s) => s.other.field.length >= 2 });
sk('gl_cup', '잔을 들어', 2, '내 챔피언 체력 +3', null, (c) => E.healChamp(c.s, 3), { text: '내 챔피언 체력 +5', play: (c) => E.healChamp(c.s, 5) }, { ai: (s) => s.champ.hp < s.champ.max });
const lance = (c) => E.hit(c.t, c.s.healedTurn || 0);
sk('gl_lance', '빛의 창', 4, '이번 턴 내가 회복한 양만큼 적 하나에 피해', 'enemyAny', lance, { cost: 3, text: '이번 턴 내가 회복한 양만큼 적 하나에 피해', play: lance }, { ai: (s) => (s.healedTurn || 0) >= 3 });
sk('gl_seek', '성배를 찾아', 2, '최대 의지 +1', null, (c) => E.maxUp(c.s, 1), { text: '최대 의지 +2', play: (c) => E.maxUp(c.s, 2) }, { kws: ['불굴'] });
const dark = (c) => { E.healChamp(c.s, c.s.champ.max); hitAllFoes(c.s, 2); };
sk('gl_dark', '어둠 끝까지', 8, '내 챔피언 체력을 최대로, 적 동료 전체 2 피해', null, dark, { cost: 6, text: '내 챔피언 체력을 최대로, 적 동료 전체 2 피해', play: dark });
const friend = (c) => E.tutor(c.s, (d) => isAlly(d) && d.per === '친근함', 1);
sk('gl_friend', '반가운 얼굴', 2, '덱에서 친근함 동료 1장을 패에', null, friend, { cost: 1, text: '덱에서 친근함 동료 1장을 패에', play: friend });
const GALAHAD = {
  id: 'galahad', name: '갤러해드', cls: '사제', tribes: ['중립', '사제'],
  hp: 23, passive: '그냥 넘어가오: 사제 동료 체력 +1, 향기면 내 턴 끝에 챔피언 체력 +1', P: { ...tribeHp('사제'), turnEnd: (s) => { if (E.scent(s)) E.healChamp(s, 1); } },
  focus: (d) => (d.tribe === '사제' ? 1 : 0),
  skills: ['gl_spear', 'gl_grail', 'gl_oath', 'gl_proc', 'gl_care'],
  combos: {
    a: { name: 'α 순례자 갑옷', sub: '향기 회복 덱', hp: 24, passive: '턴 끝 체력 +2 (향기면 +4), 사제 동료 체력 +1',
      P: { turnEnd: (s) => { E.healChamp(s, E.scent(s) ? 4 : 2); }, summoned: (a) => { if (a.tribe === '사제') { a.hp += 1; a.max += 1; } }, handHp: (d) => (d.tribe === '사제' ? 1 : 0) },
      swap: { gl_proc: 'gl_quiet', gl_oath: 'gl_heart' }, rule: '동료 최대 20장', alliesMax: 20, focus: (d) => (has(d, '향기') || d.heal ? 3 : 0) },
    b: { name: 'β 맹세의 반지', sub: '회복 → 피해 덱', hp: 23, passive: '내 챔피언이 회복할 때마다 적 챔피언 3 피해 (턴당 3)',
      P: { healed: (s) => { if ((s.flagT.gh || 0) < 3) { s.flagT.gh = (s.flagT.gh || 0) + 1; E.hitChamp(s.other, 3); } }, cost: (d, v) => (d.heal ? v - 1 : v) },
      swap: { gl_grail: 'gl_cup', gl_proc: 'gl_lance' }, rule: '회복 스크롤 비용 -1', focus: (d) => (d.aggroDraw ? 4 : d.heal ? 4 : 0) },
    g: { name: 'γ 잔 모양 펜던트', sub: '불굴 성배 덱', hp: 26, passive: '불굴이면 최대 체력 +5, 회복량 2배',
      P: { turnStart: (s) => { if (E.unyield(s) && !s.glMax) { s.glMax = true; s.champ.max += 5; s.champ.hp += 5; } }, healMul: (s) => (E.unyield(s) ? 2 : 1) },
      swap: { gl_oath: 'gl_seek', gl_care: 'gl_dark' }, rule: '비용 1~2 카드 10장까지', ...capRule(10, '비용 1~2 카드 10장까지', (d) => d.cost >= 1 && d.cost <= 2), focus: (d) => (has(d, '불굴') || d.heal ? 2 : d.cost <= 2 ? -1 : 0) },
    n: { name: '일반 조합', sub: '친근함 입문 덱', hp: 20, passive: '친근함 동료가 있으면 내 턴 끝에 챔피언 체력 +1',
      P: { turnEnd: (s) => { if (mine(s, (o) => o.per === '친근함').length) E.healChamp(s, 1); } },
      swap: { gl_proc: 'gl_friend' }, rule: '친근함 동료 3장 이상', check: perAtLeast('친근함', 3), focus: (d) => (d.per === '친근함' ? 2 : 0) }, // shortcut: 기존 중립 동료가 빠져 문턱을 낮춤 (사용자 재설계 전까지)
  },
};

// =============================================================================================
// 바스 — 사제
// =============================================================================================
const gun = (n) => (c) => E.hit(c.t, n);
sk('b_gun', '지팡이 총', 2, '3 피해', 'enemyAny', gun(3), { text: '4 피해', play: gun(4) }, { dmg: 3 });
sk('b_gun0', '지팡이 총', 0, '3 피해', 'enemyAny', gun(3), { text: '4 피해', play: gun(4) }, { dmg: 3, token: true });
const peek = (all) => (c) => { const h = c.s.other.hand; if (h.length) E.log(`감찰: ${(all ? h : [h[Math.floor(E.rng() * h.length)]]).map((x) => DEFS[x.id].name).join(', ')}`); if (!all) E.draw(c.s, 1); };
sk('b_record', '감찰 기록', 1, '적 손패 1장을 보고 카드 1장', null, peek(false), { text: '적 손패 전부 보기', play: peek(true) });
sk('b_seal', '인장', 2, '적 동료 하나 다음 적 턴 공격 불가', 'enemyAlly', (c) => { c.t.frozen = true; E.float(c.t, '인장', '#9cf'); },
  { text: '적 동료 둘 다음 적 턴 공격 불가', tgt: null, play: (c) => bestTwo(c.s).forEach((t) => { t.frozen = true; }) });
sk('b_order', '탑의 명령', 3, '내 동료 하나 꼼꼼함이 되고 +1/+1', 'myAlly', (c) => { c.t.per = '꼼꼼함'; E.buff(c.t, 1, 1); }, { text: '꼼꼼함이 되고 +2/+2', play: (c) => { c.t.per = '꼼꼼함'; E.buff(c.t, 2, 2); } });
const verdict = (c) => { const t = E.bestFoeAlly(c.s); if (t) kill(t); };
sk('b_verdict', '판결', 5, '공격력이 가장 높은 적 동료 하나 처치', null, verdict, { cost: 4, text: '공격력이 가장 높은 적 동료 하나 처치', play: verdict }, { ai: (s) => s.other.field.some((o) => E.atkOf(o) >= 4) });
const reject = (c) => { c.s.other.nullNext = true; E.log(`${c.s.name}: 반려 — 적의 다음 스크롤 무효`); };
sk('b_reject', '반려', 3, '적이 다음에 쓰는 스크롤을 무효로', null, reject, { cost: 2, text: '적이 다음에 쓰는 스크롤을 무효로', play: reject });
const report = (n) => (c) => { c.t.atk = Math.max(0, c.t.atk - n); E.float(c.t, `-${n}공`, '#c9a'); };
sk('b_report', '조서', 2, '적 동료 하나 공격력 -2 영구', 'enemyAlly', report(2), { text: '적 동료 하나 공격력 -3 영구', play: report(3) });
const dispose = (n) => (c) => { kill(c.t); E.draw(c.s, n); };
sk('b_dispose', '처분', 2, '내 동료 하나를 처치하고 카드 2장', 'myAlly', dispose(2), { text: '내 동료 하나를 처치하고 카드 3장', play: dispose(3) }, { kws: ['악당'], ai: (s) => s.field.some((o) => DEFS[o.id].token) });
const example = (n) => (c) => { E.hit(c.t, n); if (c.t.hp <= 0) hitAllFoes(c.s, 1); };
sk('b_example', '본보기', 3, '적 동료 하나 3 피해, 제거되면 적 동료 전체 1 피해', 'enemyAlly', example(3), { text: '적 동료 하나 4 피해, 제거되면 적 동료 전체 1 피해', play: example(4) }, { dmg: 3 });
const promote = (c) => { c.t.per = '도전'; E.float(c.t, '도전', '#e3c26b'); };
sk('b_promote', '승진 심사', 2, '공격력 4 이상인 꼼꼼함 동료 하나 도전', 'myAlly', promote, { cost: 1, text: '공격력 4 이상인 꼼꼼함 동료 하나 도전', play: promote },
  { pick: (o) => o.per === '꼼꼼함' && E.atkOf(o) >= 4 });
sk('b_review', '근무 평가', 1, '꼼꼼함 동료 전체 +1/+0', null, (c) => buffAll(c.s, 1, 0, (o) => o.per === '꼼꼼함'), { text: '꼼꼼함 동료 전체 +1/+1', play: (c) => buffAll(c.s, 1, 1, (o) => o.per === '꼼꼼함') },
  { ai: (s) => s.field.some((o) => o.per === '꼼꼼함') });
sk('b_warn', '경고장', 2, '적 동료 하나 공격력 -1 영구', 'enemyAlly', report(1), { text: '적 동료 하나 공격력 -2 영구', play: report(2) });
const BAS = {
  id: 'bas', name: '바스', cls: '사제', tribes: ['중립', '사제'],
  hp: 23, passive: '감찰: 꼼꼼함 동료 체력 +1, 꼼꼼함 동료가 처음 공격하면 내 챔피언 체력 +1',
  P: { ...perHp('꼼꼼함'), strike: (a, t, s) => { if (a.per === '꼼꼼함' && !a.bsFirst) { a.bsFirst = true; E.healChamp(s, 1); } return 0; } },
  focus: (d) => (d.per === '꼼꼼함' ? 2 : 0),
  skills: ['b_gun', 'b_record', 'b_seal', 'b_order', 'b_verdict'],
  combos: {
    a: { name: 'α 감찰관 정장', sub: '스크롤 통제 덱', hp: 23, passive: '적이 스크롤을 쓰면 카드 1장 (턴당 1)',
      P: { foeScroll: (s) => { if (!s.flagT.bs) { s.flagT.bs = 1; E.draw(s, 1); } } },
      swap: { b_order: 'b_reject', b_gun: 'b_report' }, rule: '동료 최대 12장', alliesMax: 12, focus: (d) => (d.kind === 'scroll' ? 2 : 0) },
    b: { name: 'β 인장 반지', sub: '악당 덱', hp: 20, passive: '동료가 5장 제거될 때마다(양쪽) 0비용 지팡이 총 1장을 패에',
      P: { removed: (s) => { if (E.state().removed % 5 === 0) E.addHand(s, 'b_gun0'); } },
      swap: { b_record: 'b_dispose', b_seal: 'b_example' }, rule: '악당 동료 6장 이상', check: atLeast(6, '악당', (d) => has(d, '악당')), focus: (d) => (has(d, '악당') ? 4 : 0) }, // shortcut: 기존 중립 동료가 빠져 문턱을 낮춤 (사용자 재설계 전까지)
    g: { name: 'γ 탑 문장', sub: '꼼꼼함 성장 덱', hp: 24, passive: '꼼꼼함 동료는 체력도 턴마다 +1', P: { careful: (a) => E.buff(a, 0, 1) },
      swap: { b_verdict: 'b_promote', b_record: 'b_review' }, rule: '꼼꼼함 동료 6장 이상', check: perAtLeast('꼼꼼함', 6), focus: (d) => (d.per === '꼼꼼함' ? 3 : 0) }, // shortcut: 기존 중립 동료가 빠져 문턱을 낮춤 (사용자 재설계 전까지)
    n: { name: '일반 조합', sub: '꼼꼼함 입문 덱', hp: 20, passive: '꼼꼼함 동료 공격력이 4가 되면 카드 1장 (한 번)',
      P: { careful: (a, s) => { if (!s.bsOnce && a.atk >= 4) { s.bsOnce = true; E.draw(s, 1); } } },
      swap: { b_verdict: 'b_warn' }, rule: '꼼꼼함 동료 6장 이상', check: perAtLeast('꼼꼼함', 6), focus: (d) => (d.per === '꼼꼼함' ? 2 : 0) },
  },
};

// =============================================================================================
// 모드레드 — 도적
// =============================================================================================
sk('mo_bow', '그림자 석궁', 1, '2 피해', 'enemyAny', (c) => E.hit(c.t, 2), { text: '3 피해', play: (c) => E.hit(c.t, 3) }, { dmg: 2 });
sk('mo_viper', '독사', 2, '적 동료 하나에 독: 적 턴 끝마다 1 피해', 'enemyAlly', (c) => { c.t.poison = 1; E.float(c.t, '독', '#a8d'); }, { text: '적 턴 끝마다 2 피해', play: (c) => { c.t.poison = 2; } });
sk('mo_noise', '소음', 1, '내 동료 하나 이번 턴 친근함', 'myAlly', (c) => E.tmpPer(c.t, '친근함'), { text: '내 동료 하나 친근함이 된다', play: (c) => { c.t.per = '친근함'; } }, { ai: () => false });
const cloak = (c) => { c.s.champShield = true; E.float(c.s.champ, '망토', '#e3c26b'); };
sk('mo_cloak', '그림자 망토', 2, '내 챔피언이 다음에 받는 피해 0', null, cloak, { cost: 1, text: '내 챔피언이 다음에 받는 피해 0', play: cloak }, { ai: (s) => !s.champShield && s.other.field.length > 0 });
sk('mo_dagger', '단도 투척', 0, '1 피해, 가속이면 카드 1장', 'enemyAny', (c) => { E.hit(c.t, 1); if (E.accel(c.s)) E.draw(c.s, 1); },
  { text: '2 피해, 가속이면 카드 1장', play: (c) => { E.hit(c.t, 2); if (E.accel(c.s)) E.draw(c.s, 1); } }, { dmg: 1, kws: ['가속'] });
const ambush = (c) => { const i = c.s.deck.findIndex((x) => isAlly(DEFS[x.id]) && DEFS[x.id].per === '친근함'); if (i < 0) return; const [x] = c.s.deck.splice(i, 1); E.summon(c.s, x.id); };
sk('mo_ambush', '매복', 2, '덱에서 친근함 동료 하나를 찾아 소환', null, ambush, { cost: 1, text: '덱에서 친근함 동료 하나를 찾아 소환', play: ambush });
sk('mo_quiet', '조용히', 1, '내 친근함 동료 하나 +2/+0', 'myAlly', (c) => E.buff(c.t, 2, 0), { text: '내 친근함 동료 하나 +3/+0', play: (c) => E.buff(c.t, 3, 0) }, { pick: (o) => o.per === '친근함' });
sk('mo_first', '선수', 0, '이번 턴 의지 +1, 가속일 때만', null, (c) => { if (E.accel(c.s)) c.s.will += 1; }, { text: '이번 턴 의지 +2, 가속일 때만', play: (c) => { if (E.accel(c.s)) c.s.will += 2; } },
  { kws: ['가속'], ai: (s) => E.accel(s) });
const volley = (n) => (c) => { for (let i = 0; i < n; i++) if (!c.t.champ && c.t.hp <= 0) break; else E.hit(c.t, 2); };
sk('mo_volley', '연사', 2, '2 피해 2번', 'enemyAny', volley(2), { text: '2 피해 3번', play: volley(3) }, { dmg: 4 });
const trap = (n) => (c) => { c.t.trap = n; E.float(c.t, '덫', '#c9a'); };
sk('mo_trap', '철사 덫', 1, '적 동료 하나가 다음에 공격하면 그 동료 3 피해', 'enemyAlly', trap(3), { text: '5 피해', play: trap(5) });
sk('mo_thorns', '가시 울타리', 3, '적 동료 전체 1 피해', null, (c) => hitAllFoes(c.s, 1), { text: '적 동료 전체 2 피해', play: (c) => hitAllFoes(c.s, 2) }, { kws: ['악당'], ai: (s) => s.other.field.length >= 2 });
const hide = (c) => E.tmpPer(c.t, '친근함');
sk('mo_hide', '숨기', 1, '내 동료 하나 이번 턴 친근함', 'myAlly', hide, { cost: 0, text: '내 동료 하나 이번 턴 친근함', play: hide }, { ai: () => false });
const MORDRED = {
  id: 'mordred', name: '모드레드', cls: '도적', tribes: ['중립', '도적', '검사'],
  hp: 24, passive: '그림자: 가속이 최대 의지 6 이하까지 켜진다', P: { accelWill: 6 },
  skills: ['mo_bow', 'mo_viper', 'mo_noise', 'mo_cloak', 'mo_dagger'],
  combos: {
    a: { name: 'α 그림자 망토', sub: '친근함 은신 덱', hp: 19, passive: '친근함 동료가 챔피언을 치면 +1 피해',
      P: { strike: (a, t) => (t.champ && a.per === '친근함' ? 1 : 0) },
      swap: { mo_viper: 'mo_ambush', mo_cloak: 'mo_quiet' }, rule: '친근함 동료 8장 이상, 동료 최대 17장', alliesMax: 17, check: perAtLeast('친근함', 8), focus: (d) => (d.per === '친근함' ? 3 : 0) },
    b: { name: 'β 독사 반지', sub: '가속 덱', hp: 21, passive: '가속이 최대 의지 6까지 켜지고, 가속 동안 내 동료 첫 공격 +1 피해', P: { accelWill: 6, ...firstHit((a, t, s) => E.accel(s)) },
      swap: { mo_noise: 'mo_first', mo_cloak: 'mo_volley' }, rule: '비용 4 이상 카드 10장까지', ...capRule(10, '비용 4 이상 카드 10장까지', (d) => d.cost >= 4), focus: (d) => (d.aggroDraw ? 4 : !isAlly(d) ? (d.dmg ? 2 : 0) : d.cost <= 2 ? 2 : d.cost >= 4 ? -1 : 0) },
    g: { name: 'γ 가시 목걸이', sub: '악당 덱', hp: 18, passive: '적 동료가 제거될 때마다 적 챔피언 1 피해',
      P: { removed: (s, a) => { if (a.side !== s) E.hitChamp(s.other, 1); }, cost: (d, v) => (isAlly(d) && has(d, '악당') ? v - 1 : v) },
      swap: { mo_dagger: 'mo_trap', mo_noise: 'mo_thorns' }, rule: '악당 동료 비용 -1, 동료 최대 17장', alliesMax: 17, focus: (d) => (has(d, '악당') ? 4 : 0) },
    n: { name: '일반 조합', sub: '친근함 입문 덱', hp: 20, passive: '친근함 동료 첫 공격 +1 피해', P: firstHit((a) => a.per === '친근함'),
      swap: { mo_viper: 'mo_hide' }, rule: '친근함 동료 6장 이상, 동료 최대 18장', alliesMax: 18, check: perAtLeast('친근함', 6), focus: (d) => (d.per === '친근함' ? 2 : 0) },
  },
};

/** Every champion by character id. */
export const CHAMPS = Object.fromEntries([ARTHUR, MERLIN, ROWENA, LANCELOT, TILDA, GAWAIN, GARETH, GALAHAD, BAS, MORDRED].map((c) => [c.id, c]));
// each deck's dedicated cards and mechanic (src/duel/decks/*.js) override the combo fields they name
for (const [id, over] of Object.entries(DECK_COMBOS)) for (const [k, o] of Object.entries(over)) {
  if (k === 'base') Object.assign(CHAMPS[id], o); else Object.assign(CHAMPS[id].combos[k], o);
}
/** Each class's aggro combo (duel-scrolls.md "어그로 뽑기"): its default deck fills allies to the cap and takes the class draw scroll. */
export const AGGRO_COMBOS = [['protagonist', 'g'], ['rowena', 'b'], ['lancelot', 'b'], ['tilda', 'b'], ['gareth', 'a'], ['galahad', 'b'], ['mordred', 'b']];
for (const [c, k] of AGGRO_COMBOS) CHAMPS[c].combos[k].aggro = true;
/** Combo keys in the order the screens show them. */
export const COMBO_KEYS = ['a', 'b', 'g', 'n'];
