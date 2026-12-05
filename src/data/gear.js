// General equipment: 6 classes × 8 slots × 5 tiers = 240 items. Anyone of the item's class can
// wear it; other classes cannot. Tiers 1~5 scale the slot's base stats, and each class leans
// toward its own stat. Dropped by battles and the draw. Values are provisional.
import { CLASSES } from './characters.js';
import { SLOTS } from './statuses.js';

/** Stat multiplier per tier (index = tier - 1). */
export const TIER_MULT = [0.5, 0.75, 1, 1.25, 1.6];
export const TIER_NAME = ['낡음', '보통', '좋음', '정예', '명품'];

/** Base stats of a general piece by slot, before tier and class. */
const BASE = {
  head: { def: 10, hp: 60 },
  necklace: { sanityRes: 6, soul: 4 },
  top: { hp: 140, def: 10 },
  bottom: { hp: 100 },
  ring: { atk: 10, soul: 6 },
  shoes: { hp: 60, def: 10 },
  gloves: { atk: 10, hp: 40 },
  weapon: { atk: 30 },
};

/** Extra stats each class gets on every piece, per tier. */
const LEAN = {
  knight: { def: 4, hp: 20 },
  mage: { soul: 3 },
  rogue: { atk: 4 },
  brawler: { hp: 40, atk: 2 },
  adventurer: { hp: 10, soul: 1, atk: 2 },
  priest: { sanityRes: 3, hp: 10 },
};

/** Names: per class, 5 tier words and one noun per slot. */
const NAMES = {
  knight: { tiers: ['녹슨', '철제', '강철', '기사단', '은빛'],
    head: '투구', necklace: '기사 휘장', top: '판금 갑옷', bottom: '다리 갑옷', ring: '인장 반지', shoes: '철 장화', gloves: '건틀릿', weapon: '장검' },
  mage: { tiers: ['낡은', '견습생의', '증기', '마도', '별빛'],
    head: '두건', necklace: '부적', top: '로브', bottom: '천 바지', ring: '마력 반지', shoes: '천 신발', gloves: '비단 장갑', weapon: '지팡이' },
  rogue: { tiers: ['헤진', '골목의', '그림자', '밤까마귀', '칼날'],
    head: '복면', necklace: '이빨 목걸이', top: '가죽 조끼', bottom: '가죽 바지', ring: '독 반지', shoes: '소리 없는 신', gloves: '손가락 장갑', weapon: '단검' },
  brawler: { tiers: ['닳은', '거리의', '투기장', '무쇠', '불굴의'],
    head: '머리띠', necklace: '염주', top: '도복', bottom: '띠 바지', ring: '철 가락지', shoes: '감발', gloves: '붕대 손싸개', weapon: '너클' },
  adventurer: { tiers: ['여행자의', '탐색자의', '정찰대', '길잡이', '지도 없는'],
    head: '모자', necklace: '나침반 목걸이', top: '외투', bottom: '여행 바지', ring: '행운 반지', shoes: '장화', gloves: '가죽 장갑', weapon: '검' },
  priest: { tiers: ['수련자의', '성당의', '순례자의', '성광', '성배'],
    head: '사제관', necklace: '묵주', top: '제의', bottom: '법의 바지', ring: '축복 반지', shoes: '샌들', gloves: '성갑', weapon: '메이스' },
};

function statsFor(cls, slot, tier) {
  const m = TIER_MULT[tier - 1];
  const out = {};
  for (const [k, v] of Object.entries(BASE[slot])) out[k] = Math.max(1, Math.round(v * m));
  for (const [k, v] of Object.entries(LEAN[cls])) {
    const add = Math.round(v * tier);
    if (add) out[k] = (out[k] || 0) + add;
  }
  return out;
}

/** All 240 general items. */
export const GEAR = Object.keys(CLASSES).flatMap((cls) => SLOTS.flatMap((slot) => [1, 2, 3, 4, 5].map((tier) => ({
  id: `g_${cls}_${slot.id}_${tier}`,
  name: `${NAMES[cls].tiers[tier - 1]} ${NAMES[cls][slot.id]}`,
  slot: slot.id,
  tier,
  classes: [cls],
  stats: statsFor(cls, slot.id, tier),
}))));

/** Looks a general item up by id. */
export function getGear(id) {
  return GEAR.find((g) => g.id === id);
}
