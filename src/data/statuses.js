// Status effects shared by skills, scroll cards, companions and equipment.
// kind: 'debuff' goes on enemies (some can land on the player), 'buff' on the player.
// Numbers here are the provisional rules from design/game-brief.md (Combat rules).

/** @type {Record<string, {name:string, kind:'buff'|'debuff', desc:string}>} */
export const STATUSES = {
  bleed:      { name: '출혈', kind: 'debuff', desc: '카드를 쓰거나 행동할 때마다 스택만큼 피해. 턴 종료 시 1 감소.' },
  stun:       { name: '기절', kind: 'debuff', desc: '스택 수만큼 다음 행동이 무효.' },
  erosion:    { name: '침식', kind: 'debuff', desc: '턴 시작 시 최대 체력이 스택만큼, 정신력이 스택×2만큼 감소. 아발론의 오염.' },
  burn:       { name: '화상', kind: 'debuff', desc: '턴 시작 시 스택만큼 피해. 턴 종료 시 1 감소.' },
  weak:       { name: '약화', kind: 'debuff', desc: '주는 피해 25% 감소. 턴 종료 시 1 감소.' },
  vulnerable: { name: '취약', kind: 'debuff', desc: '받는 피해 25% 증가. 턴 종료 시 1 감소.' },
  fear:       { name: '공포', kind: 'debuff', desc: '적: 행동할 때 스택×15% 확률로 실패. 턴 종료 시 1 감소.' },
  strength:   { name: '힘',   kind: 'buff',   desc: '공격 피해 +스택. 전투 동안 유지.' },
  guard:      { name: '방어막', kind: 'buff', desc: '받는 피해를 먼저 흡수. 다음 내 턴 시작 시 사라짐.' },
  focus:      { name: '집중', kind: 'buff',   desc: '다음 공격 1회 피해 2배.' },
  regen:      { name: '재생', kind: 'buff',   desc: '턴 시작 시 스택만큼 체력 회복. 턴 종료 시 1 감소.' },
  calm:       { name: '평정', kind: 'buff',   desc: '정신력 감소를 스택 수만큼 무효.' },
  haste:      { name: '가속', kind: 'buff',   desc: '다음 카드 스택 수만큼 의지 비용 −1 (카드 1장당 1 소모).' },
  sunlight:   { name: '일광', kind: 'buff',   desc: '가웨인 전용. 태양의 은총. 일부 스킬의 위력이 스택에 비례.' },
};

/** Rules shared by every battle (provisional, see game brief). */
export const BATTLE_RULES = {
  deckSkill: 15,
  deckScroll: 15,
  startHandSkill: 3,
  startHandScroll: 3,
  drawPerTurnSkill: 1,
  drawPerTurnScroll: 1,
  handLimitPerKind: 5,
  willStart: 1,
  willGrowth: 1,
  willMax: 6,
  sanityMax: 100,
  sanityShaken: 50,      // 미만이면 동요: 카드 위력 −1
  shakenPowerPenalty: 1,
  panicRecoverTo: 30,    // 공황 1턴 뒤 회복값
  emptyDeckSanityLoss: 10,
  soulMax: 100,
  soulPerCard: 8,        // 카드 1장 사용 시 혼향 충전
  soulPerHit: 5,         // 피격 시 혼향 충전
  killSanity: 5,         // 적을 쓰러뜨리면 정신력 회복
  weakMult: 0.75,        // 약화: 주는 피해 배율
  vulnerableMult: 1.25,  // 취약: 받는 피해 배율
  fearFailPerStack: 0.15,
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
