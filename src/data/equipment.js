// 10 equipment sets, one per character, each with a piece for all 8 slots
// (머리, 목걸이, 윗옷, 바지, 반지, 신발, 장갑, 무기) = 80 items.
//
// Set bonuses are counted per set, and only on its own character:
//   3 pieces: a stat bonus
//   5 pieces: a synergy effect AND 2 of the character's skills change into new versions
//   8 pieces: the 혼향 ultimate changes too (optional: 5 is enough for the synergy)
// Any slot counts, so a player can mix 5 set pieces with 3 others.
import { SLOTS } from './statuses.js';

const dmg = (v, extra = {}) => ({ t: 'dmg', v, ...extra });
const st = (s, v, target = 'enemy') => ({ t: 'status', s, v, target });
const self = (s, v) => st(s, v, 'self');

/** Base stats of a set piece by slot (provisional). */
export const SLOT_BASE = {
  head: { def: 1, sanityRes: 5 },
  necklace: { sanityRes: 10, soul: 5 },
  top: { hp: 15, def: 1 },
  bottom: { hp: 12 },
  ring: { atk: 1, soul: 10 },
  shoes: { hp: 6, soul: 5 },
  gloves: { atk: 2, soul: 5 },
  weapon: { atk: 4 },
};

/** Pieces needed for each bonus tier. */
export const SET_TIERS = [3, 5, 8];

const RAW_SETS = [
  {
    id: 'set_dusk', owner: 'protagonist', name: '황혼 단속복',
    pieces: ['단속모', '인식표 목걸이', '황혼 제복 상의', '제복 바지', '서약 반지', '순찰 군화', '가죽 장갑', '단속봉'],
    bonus3: { stats: { hp: 20 }, text: '체력 +20' },
    bonus5: { text: '정신력 50 미만일 때 모든 공격 피해 +3. "무섭지 않다면 거짓말이다. 그래도."',
      skills: {
        pro_baton: { id: 'pro_baton_s', name: '단속봉 연타', cost: 1, type: 'attack', effects: [dmg(4, { hits: 2 })] },
        pro_enforce: { id: 'pro_enforce_s', name: '최후 집행', cost: 3, type: 'attack', effects: [dmg(16, { if: 'sanityBelow50', bonus: 10 })] },
      } },
    bonus8: { text: '혼향 필살기 강화', ultimate: { id: 'pro_ult_s', name: '가장 깊은 곳 · 개방', cost: 0, type: 'attack', effects: [dmg(30, { target: 'all' }), { t: 'cleanse' }, { t: 'sanity', v: 50 }] } },
  },
  {
    id: 'set_stage', owner: 'merlin', name: '별 없는 무대',
    pieces: ['무대 베일', '별사슬 목걸이', '연미 코트', '검은 무대 바지', '계약의 반지', '굽 높은 부츠', '비단 장갑', '지휘봉 지팡이'],
    bonus3: { stats: { soul: 15 }, text: '혼향 충전 +15%' },
    bonus5: { text: '스크롤 카드를 쓸 때마다 혼향 +10.',
      skills: {
        mer_whip: { id: 'mer_whip_s', name: '유성 채찍', cost: 1, type: 'attack', effects: [dmg(7, { if: 'scrollThisTurn', bonus: 6 })] },
        mer_chant: { id: 'mer_chant_s', name: '대합창', cost: 2, type: 'attack', effects: [dmg(8, { target: 'all' })] },
      } },
    bonus8: { text: '혼향 필살기 강화', ultimate: { id: 'mer_ult_s', name: '커튼콜', cost: 0, type: 'attack', effects: [dmg(16, { target: 'all', scale: { scrollsUsed: true, per: 3 } }), { t: 'draw', kind: 'scroll', v: 2 }] } },
  },
  {
    id: 'set_pillar', owner: 'lancelot', name: '무너지지 않는 기둥',
    pieces: ['철모', '쇠고리 목걸이', '누빈 갑옷', '철판 바지', '주먹 반지', '강철 장화', '너클 건틀릿', '기둥 너클'],
    bonus3: { stats: { def: 2 }, text: '방어 +2' },
    bonus5: { text: '방어막이 남아 있으면 공격 피해 +4.',
      skills: {
        lan_punch: { id: 'lan_punch_s', name: '철권', cost: 1, type: 'attack', effects: [dmg(10)] },
        lan_pillar: { id: 'lan_pillar_s', name: '대들보', cost: 2, type: 'defense', effects: [self('guard', 14), self('strength', 2)] },
      } },
    bonus8: { text: '혼향 필살기 강화', ultimate: { id: 'lan_ult_s', name: '천붕', cost: 0, type: 'attack', effects: [dmg(40, { pierce: true }), dmg(10, { target: 'all' })] } },
  },
  {
    id: 'set_noon', owner: 'gawain', name: '정오의 성의',
    pieces: ['태양관', '성공회 묵주', '흰 성의', '사제 바지', '일륜 반지', '순례자 신발', '기도 장갑', '갈라틴'],
    bonus3: { stats: { hp: 15 }, text: '체력 +15' },
    bonus5: { text: '전투 시작 시 일광 3. 지하에서도 품고 내려간 빛.',
      skills: {
        gaw_slash: { id: 'gaw_slash_s', name: '대낮 베기', cost: 1, type: 'attack', effects: [dmg(7), self('sunlight', 2)] },
        gaw_sunblade: { id: 'gaw_sunblade_s', name: '작열검', cost: 2, type: 'attack', effects: [dmg(6, { scale: { status: 'sunlight', per: 3, on: 'self' } })] },
      } },
    bonus8: { text: '혼향 필살기 강화', ultimate: { id: 'gaw_ult_s', name: '지하의 태양', cost: 0, type: 'support', effects: [self('sunlight', 15), st('burn', 8, 'all'), { t: 'heal', v: 20 }] } },
  },
  {
    id: 'set_squire', owner: 'gareth', name: '수다쟁이 견습 기사',
    pieces: ['깃털 모자', '존경의 휘장', '견습 기사복', '줄무늬 바지', '형님의 반지', '가벼운 장화', '낡은 장갑', '연습용 장검'],
    bonus3: { stats: { atk: 2 }, text: '공격력 +2' },
    bonus5: { text: '0비용 카드를 쓸 때마다 무작위 적에게 공포 1.',
      skills: {
        gar_talk: { id: 'gar_talk_s', name: '끝없는 수다', cost: 0, type: 'support', effects: [st('fear', 1, 'all')] },
        gar_copy: { id: 'gar_copy_s', name: '랜슬롯 님처럼!', cost: 1, type: 'attack', effects: [dmg(10)] },
      } },
    bonus8: { text: '혼향 필살기 강화', ultimate: { id: 'gar_ult_s', name: '밤샘 연설', cost: 0, type: 'support', effects: [st('stun', 2, 'all'), st('fear', 4, 'all'), self('strength', 2)] } },
  },
  {
    id: 'set_pilgrim', owner: 'galahad', name: '성배 순례',
    pieces: ['은빛 투구', '잔 모양 펜던트', '순례자 갑옷', '은사 바지', '맹세의 반지', '은 장화', '순백 건틀릿', '순례의 창'],
    bonus3: { stats: { sanityRes: 15 }, text: '정신력 저항 +15%' },
    bonus5: { text: '턴 시작 시 자신의 침식 1 해제, 체력 2 회복.',
      skills: {
        gal_purify: { id: 'gal_purify_s', name: '성결', cost: 1, type: 'support', effects: [{ t: 'cleanse' }, { t: 'heal', v: 6 }, { t: 'sanity', v: 10 }] },
        gal_spear: { id: 'gal_spear_s', name: '성창', cost: 1, type: 'attack', effects: [dmg(9), st('vulnerable', 1)] },
      } },
    bonus8: { text: '혼향 필살기 강화', ultimate: { id: 'gal_ult_s', name: '성배의 응답', cost: 0, type: 'support', effects: [{ t: 'healFull' }, { t: 'sanity', v: 100 }, self('regen', 5)] } },
  },
  {
    id: 'set_shadow', owner: 'mordred', name: '그림자 장막',
    pieces: ['그림자 두건', '가시 목걸이', '그림자 망토', '검은 바지', '독사 반지', '소음 신발', '철사 장갑', '그림자 석궁'],
    bonus3: { stats: { atk: 2 }, text: '공격력 +2' },
    bonus5: { text: '출혈 중인 적에게 주는 피해 +3.',
      skills: {
        mor_wire: { id: 'mor_wire_s', name: '목줄 철사', cost: 1, type: 'attack', effects: [dmg(5), st('bleed', 4)] },
        mor_snipe: { id: 'mor_snipe_s', name: '관통 저격', cost: 2, type: 'attack', effects: [dmg(12, { pierce: true, if: 'targetBleeding', bonus: 6 })] },
      } },
    bonus8: { text: '혼향 필살기 강화', ultimate: { id: 'mor_ult_s', name: '새벽이 오지 않는 밤', cost: 0, type: 'support', effects: [st('bleed', 12, 'all'), st('vulnerable', 3, 'all'), st('fear', 2, 'all')] } },
  },
  {
    id: 'set_prototype', owner: 'rowena', name: '카이어웬트 시제품',
    pieces: ['보안경', '압력계 목걸이', '기술자 작업복', '공구 바지', '점화 반지', '증기 부츠', '절연 장갑', '마도 철포'],
    bonus3: { stats: { hp: 10, def: 1 }, text: '체력 +10, 방어 +1' },
    bonus5: { text: '설치한 포탑 지속 +1턴, 포탑 피해 +2.',
      skills: {
        row_turret: { id: 'row_turret_s', name: '2호 포탑 "나모"', cost: 2, type: 'support', effects: [{ t: 'turret', turns: 4, each: [dmg(6)] }] },
        row_rivet: { id: 'row_rivet_s', name: '리벳 난사', cost: 1, type: 'attack', effects: [dmg(4, { hits: 3 })] },
      } },
    bonus8: { text: '혼향 필살기 강화', ultimate: { id: 'row_ult_s', name: '완성형 철마', cost: 0, type: 'attack', effects: [dmg(30, { target: 'all' }), { t: 'turret', turns: 3, each: [dmg(8, { target: 'all' })] }] } },
  },
  {
    id: 'set_chain', owner: 'tilda', name: '풀린 쇠사슬',
    pieces: ['낡은 두건', '끊어진 족쇄 목걸이', '탐색자 가죽옷', '해진 바지', '첫 동전 반지', '감개 신발', '사슬 감은 장갑', '사슬 낫'],
    bonus3: { stats: { hp: 20 }, text: '체력 +20' },
    bonus5: { text: '체력 50% 이하일 때 힘 +3.',
      skills: {
        til_scythe: { id: 'til_scythe_s', name: '피의 사슬 낫', cost: 1, type: 'attack', effects: [dmg(8), st('bleed', 2)] },
        til_break: { id: 'til_break_s', name: '모두 끊어낸다', cost: 0, type: 'support', effects: [{ t: 'selfDmg', v: 4 }, { t: 'will', v: 3 }] },
      } },
    bonus8: { text: '혼향 필살기 강화', ultimate: { id: 'til_ult_s', name: '해방의 낫', cost: 0, type: 'attack', effects: [dmg(30, { target: 'all' }), { t: 'heal', v: 25 }] } },
  },
  {
    id: 'set_audit', owner: 'bas', name: '카사르 감찰복',
    pieces: ['감찰관 모자', '탑 문장 목걸이', '감찰관 정장', '정장 바지', '인장 반지', '광택 구두', '흰 장갑', '지팡이 총'],
    bonus3: { stats: { sanityRes: 10, def: 1 }, text: '정신력 저항 +10%, 방어 +1' },
    bonus5: { text: '디버프를 걸 때마다 정신력 3 회복.',
      skills: {
        bas_audit: { id: 'bas_audit_s', name: '정밀 감찰', cost: 1, type: 'support', effects: [st('vulnerable', 3), st('weak', 1)] },
        bas_cane: { id: 'bas_cane_s', name: '즉결 처분', cost: 2, type: 'attack', effects: [dmg(9, { scale: { debuffKinds: true, per: 3 } })] },
      } },
    bonus8: { text: '혼향 필살기 강화', ultimate: { id: 'bas_ult_s', name: '최종 판결', cost: 0, type: 'attack', effects: [dmg(10, { scale: { debuffKinds: true, per: 10 } }), st('stun', 1)] } },
  },
];

/** The 10 sets, each with its 8 generated items. */
export const SETS = RAW_SETS.map((s) => ({
  ...s,
  items: SLOTS.map((slot, i) => ({
    id: `${s.id}_${slot.id}`,
    name: s.pieces[i],
    slot: slot.id,
    set: s.id,
    owner: s.owner,
    stats: { ...SLOT_BASE[slot.id] },
  })),
}));

/** All 80 items. */
export const ITEMS = SETS.flatMap((s) => s.items);

/**
 * Works out which set bonuses are active for a character's equipped items.
 * Only pieces of the character's own set count.
 * @param {string} characterId
 * @param {string[]} equippedItemIds item ids in any slots
 * @returns {{set:object|null, count:number, tiers:number[], stats:object, skillOverrides:Record<string, object>, ultimate:object|null}}
 */
export function activeSetBonus(characterId, equippedItemIds) {
  const set = SETS.find((s) => s.owner === characterId) || null;
  const empty = { set, count: 0, tiers: [], stats: {}, skillOverrides: {}, ultimate: null };
  if (!set) return empty;
  const count = new Set(equippedItemIds.filter((id) => id.startsWith(`${set.id}_`))).size;
  const tiers = SET_TIERS.filter((n) => count >= n);
  return {
    set,
    count,
    tiers,
    stats: tiers.includes(3) ? { ...set.bonus3.stats } : {},
    skillOverrides: tiers.includes(5) ? { ...set.bonus5.skills } : {},
    ultimate: tiers.includes(8) ? set.bonus8.ultimate : null,
  };
}
