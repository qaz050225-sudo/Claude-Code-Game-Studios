// Status effects shared by skills, scroll cards, companions, equipment and enemies.
// The rules are in design/game-brief.md (Combat rules · 버프와 디버프).
//
// Three plain statuses stay as counters on unit.statuses:
//   guard (방어막), stun (기절), erosion (침식: Avalon's field effect).
// Debuffs and buffs stack, run on turns and can land on anyone, hero or enemy:
//   DEBUFFS — at most `debuffSlots` kinds at once (a new kind pushes out the oldest).
//             Stacks last `debuffTurns` own turns, refreshed by every new stack.
//             At max stacks the debuff manifests (발현): its stacks and every other
//             debuff's are wiped, and the manifestation holds `manifestTurns` turns,
//             during which no debuff can be applied.
//   BUFFS   — last `buffTurns` own turns, refreshed by every new stack, no manifestation;
//             reaching max stacks gives an extra bonus.
// Modifier keys: atk (dealt damage ×), taken (received damage ×), hit (hit chance +),
// maxHp (max HP ×). All are fractions: -0.03 is 3% less.

/** @type {Record<string, {name:string, kind:'buff'|'debuff'|'plain', desc:string}>} */
export const STATUSES = {
  guard:       { name: '방어막', kind: 'plain', desc: '받는 피해를 먼저 흡수. 다음 내 턴 시작 시 사라짐.' },
  stun:        { name: '기절', kind: 'plain', desc: '스택 수만큼 다음 행동이 무효.' },
  erosion:     { name: '침식', kind: 'plain', desc: '아발론의 오염. 턴 시작 시 최대 체력이 스택×10, 정신력이 스택×2만큼 감소.' },
  disillusion: { name: '환멸', kind: 'debuff', desc: '1스택당 최대 체력 3% 감소, 최대 3스택. 발현: 3턴 동안 최대 체력 50% 감소.' },
  regret:      { name: '후회', kind: 'debuff', desc: '1스택당 공격력 2% 감소, 최대 5스택. 발현: 3턴 동안 공격력 20% 감소.' },
  despair:     { name: '절망', kind: 'debuff', desc: '1스택당 명중률 3% 감소, 최대 5스택. 발현: 3턴 동안 받는 피해 15% 증가.' },
  fear:        { name: '공포', kind: 'debuff', desc: '스택만으로는 효과 없음, 최대 10스택. 5스택: 5턴 동안 공격력 5%·명중률 10% 감소. 그 사이 10스택: 3턴 동안 공격력 15%·최대 체력 25% 감소.' },
  joy:         { name: '환희', kind: 'buff', desc: '1스택당 공격력 1% 증가, 최대 5스택. 5스택이면 3% 더.' },
  scent:       { name: '향기', kind: 'buff', desc: '1스택당 받는 피해 2.5% 감소, 최대 2스택. 2스택이면 2.5% 더.' },
  eclipse:     { name: '월식', kind: 'buff', desc: '1스택당 체력 20 회복, 최대 3스택. 3스택이 되면 자신의 디버프를 모두 지우고 체력 100 회복.' },
  rise:        { name: '차오름', kind: 'buff', desc: '1스택당 체력 20 회복, 최대 체력 20 증가, 최대 10스택. 10스택이 되면 체력 100 회복, 최대 체력 100 증가, 공격력 5% 증가.' },
};

/**
 * Debuff numbers. per: modifiers for each stack; manifest: modifiers while manifested.
 * fear is special: at `early.at` stacks it shows its early manifestation for `early.turns`
 * without wiping its own stacks, and only fear may be stacked during it; reaching max
 * turns it into the full manifestation.
 */
export const DEBUFFS = {
  disillusion: { max: 3, per: { maxHp: -0.03 }, manifest: { maxHp: -0.5 } },
  regret: { max: 5, per: { atk: -0.02 }, manifest: { atk: -0.2 } },
  despair: { max: 5, per: { hit: -0.03 }, manifest: { taken: 0.15 } },
  fear: { max: 10, per: {}, early: { at: 5, turns: 5, mods: { atk: -0.05, hit: -0.1 } }, manifest: { atk: -0.15, maxHp: -0.25 } },
};

/**
 * Buff numbers. per: modifiers per stack; full: extra modifiers at max stacks;
 * onStack: what each new stack does at once; onFull: what reaching max does at once
 * (consume: the buff is used up).
 */
export const BUFFS = {
  joy: { max: 5, per: { atk: 0.01 }, full: { atk: 0.03 } },
  scent: { max: 2, per: { taken: -0.025 }, full: { taken: -0.025 } },
  eclipse: { max: 3, per: {}, onStack: { heal: 20 }, onFull: { cleanse: true, heal: 100, consume: true } },
  rise: { max: 10, per: {}, onStack: { heal: 20, maxHp: 20 }, onFull: { heal: 100, maxHp: 100 }, full: { atk: 0.05 } },
};

/** Rules shared by every battle (provisional, see game brief). */
export const BATTLE_RULES = {
  deckSkill: 20,
  deckScroll: 20,
  startHandSkill: 3,
  startHandScroll: 3,
  drawPerTurnSkill: 1,
  drawPerTurnScroll: 1,
  handLimitPerKind: 5,
  willStart: 1,
  willGrowth: 1,
  willMax: 6,
  sanityMax: 100,
  sanityShaken: 50,      // 미만이면 동요: 카드 위력 −shakenPowerPenalty
  shakenPowerPenalty: 10,
  sanityDazed: 70,       // 이하이면 다음 턴 공격력 −30% (멍함)
  dazedAtk: -0.3,
  sanityBreak: 30,       // 이하이면 다음 턴부터 무작위 디버프 발현
  panicRecoverTo: 30,    // 공황 1턴 뒤 회복값
  emptyDeckSanityLoss: 10,
  soulMax: 100,
  soulPerCard: 8,        // 카드 1장 사용 시 혼향 충전
  soulPerHit: 5,         // 피격 시 혼향 충전
  killSanity: 5,         // 적을 쓰러뜨리면 정신력 회복
  erosionHp: 10,         // 침식 1스택당 턴 시작 최대 체력 감소
  debuffSlots: 2,
  debuffTurns: 3,
  manifestTurns: 3,
  buffTurns: 5,
  minHit: 0.1,           // 명중률 하한
  enemySanityMax: 50,    // 사람인 적의 정신력
  enemyBreakAt: 0.7,     // 이 비율 이하로 떨어지면 다음 턴 기절
  enemyBrokenTaken: 0.1, // 기절한 동안 받는 피해 증가
  allyMax: 2,            // 필드에 함께 설 수 있는 동료 수
  allyTurns: 5,          // 동료가 머무는 턴 (행동 횟수)
  allyFinalMult: 1.5,    // 마지막 턴 강화 스킬의 수치 배율
  allyFinalStacks: 1,    // 마지막 턴 강화 스킬의 상태 이상 추가 스택
  allyTargetChance: 0.3, // 적의 공격이 동료에게 향할 확률 (도발 중이면 항상)
};

/** Equipment slots in display order. */
export const SLOTS = [
  { id: 'head', name: '머리' },
  { id: 'necklace', name: '목걸이' },
  { id: 'top', name: '윗옷' },
  { id: 'bottom', name: '바지' },
  { id: 'ring', name: '반지' },
  { id: 'shoes', name: '신발' },
  { id: 'gloves', name: '장갑' },
  { id: 'weapon', name: '무기' },
];

/** Stat names used by characters and equipment. */
export const STATS = {
  hp: '체력', atk: '공격력', def: '방어', sanityRes: '정신력 저항(%)', soul: '혼향 충전(%)',
};
