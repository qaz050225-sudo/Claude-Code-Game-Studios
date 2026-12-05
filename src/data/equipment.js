// 10 character sets, one per character, each with a piece for all 8 slots
// (머리, 목걸이, 윗옷, 바지, 반지, 신발, 장갑, 무기) = 80 items, worn only by their owner.
//
// One set, two combinations. Head, top and ring belong to both:
//   A 방어구 조합: 머리 · 윗옷 · 반지 · 바지 · 신발 → synergy A and 2 skills change
//   B 무장 조합:   머리 · 무기 · 장갑 · 윗옷 · 반지 → synergy B and 2 other skills change
// Any 3 pieces: a stat bonus. All 8 pieces: both combinations, and the 혼향 ultimate changes.
// Synergies are battle passives (see firePassive in battle/engine.js).
import { SLOTS } from './statuses.js';

const dmg = (v, extra = {}) => ({ t: 'dmg', v, ...extra });
const st = (s, v, target = 'enemy') => ({ t: 'status', s, v, target });
const self = (s, v) => st(s, v, 'self');
const on = (when, effects, label) => ({ t: 'on', when, effects, label });
const bonus = (v, cond) => ({ t: 'dmgBonus', v, if: cond });
const mind = (v, target = 'enemy') => ({ t: 'mind', v, target });

/** Base stats of a set piece by slot (provisional). */
export const SLOT_BASE = {
  head: { def: 10, sanityRes: 5 },
  necklace: { sanityRes: 10, soul: 5 },
  top: { hp: 150, def: 10 },
  bottom: { hp: 120 },
  ring: { atk: 10, soul: 10 },
  shoes: { hp: 60, soul: 5 },
  gloves: { atk: 20, soul: 5 },
  weapon: { atk: 40 },
};

/** The two combinations of a set: which slots each needs. */
export const COMBOS = {
  A: { name: '방어구 조합', slots: ['head', 'top', 'ring', 'bottom', 'shoes'] },
  B: { name: '무장 조합', slots: ['head', 'weapon', 'gloves', 'top', 'ring'] },
};

/** Pieces for the stat bonus and for the ultimate. */
export const SET_TIERS = [3, 8];

const RAW_SETS = [
  {
    id: 'set_dusk', owner: 'protagonist', name: '황혼 단속복',
    pieces: ['단속모', '인식표 목걸이', '황혼 제복 상의', '제복 바지', '서약 반지', '순찰 군화', '가죽 장갑', '단속봉'],
    bonus3: { stats: { hp: 200 }, text: '체력 +200' },
    bonus5: { text: '정신력 50 미만일 때 모든 공격 피해 +30. "무섭지 않다면 거짓말이다. 그래도."',
      skills: {
        pro_baton: { id: 'pro_baton_s', name: '단속봉 연타', cost: 1, type: 'attack', effects: [dmg(40, { hits: 2 })] },
        pro_enforce: { id: 'pro_enforce_s', name: '최후 집행', cost: 3, type: 'attack', effects: [dmg(160, { if: 'sanityBelow50', bonus: 100 })] },
      } },
    bonus8: { text: '혼향 필살기 강화', ultimate: { id: 'pro_ult_s', name: '가장 깊은 곳 · 개방', cost: 0, type: 'attack', effects: [dmg(300, { target: 'all' }), { t: 'cleanse' }, { t: 'sanity', v: 50 }] } },
  },
  {
    id: 'set_stage', owner: 'merlin', name: '별 없는 무대',
    pieces: ['무대 베일', '별사슬 목걸이', '연미 코트', '검은 무대 바지', '계약의 반지', '굽 높은 부츠', '비단 장갑', '지휘봉 지팡이'],
    bonus3: { stats: { soul: 15 }, text: '혼향 충전 +15%' },
    bonus5: { text: '스크롤 카드를 쓸 때마다 혼향 +10.',
      skills: {
        mer_whip: { id: 'mer_whip_s', name: '유성 채찍', cost: 1, type: 'attack', effects: [dmg(70, { if: 'scrollThisTurn', bonus: 60 })] },
        mer_chant: { id: 'mer_chant_s', name: '대합창', cost: 2, type: 'attack', effects: [dmg(80, { target: 'all' })] },
      } },
    bonus8: { text: '혼향 필살기 강화', ultimate: { id: 'mer_ult_s', name: '커튼콜', cost: 0, type: 'attack', effects: [dmg(160, { target: 'all', scale: { scrollsUsed: true, per: 30 } }), { t: 'draw', kind: 'scroll', v: 2 }] } },
  },
  {
    id: 'set_pillar', owner: 'lancelot', name: '무너지지 않는 기둥',
    pieces: ['철모', '쇠고리 목걸이', '누빈 갑옷', '철판 바지', '주먹 반지', '강철 장화', '너클 건틀릿', '기둥 너클'],
    bonus3: { stats: { def: 20 }, text: '방어 +20' },
    bonus5: { text: '방어막이 남아 있으면 공격 피해 +40.',
      skills: {
        lan_punch: { id: 'lan_punch_s', name: '철권', cost: 1, type: 'attack', effects: [dmg(100)] },
        lan_pillar: { id: 'lan_pillar_s', name: '대들보', cost: 2, type: 'defense', effects: [self('guard', 140), self('joy', 3)] },
      } },
    bonus8: { text: '혼향 필살기 강화', ultimate: { id: 'lan_ult_s', name: '천붕', cost: 0, type: 'attack', effects: [dmg(400, { pierce: true }), dmg(100, { target: 'all' })] } },
  },
  {
    id: 'set_noon', owner: 'gawain', name: '정오의 성의',
    pieces: ['태양관', '성공회 묵주', '흰 성의', '사제 바지', '일륜 반지', '순례자 신발', '기도 장갑', '갈라틴'],
    bonus3: { stats: { hp: 150 }, text: '체력 +150' },
    bonus5: { text: '전투 시작 시 차오름 3. 지하에서도 품고 내려간 빛.',
      skills: {
        gaw_slash: { id: 'gaw_slash_s', name: '대낮 베기', cost: 1, type: 'attack', effects: [dmg(70), self('rise', 2)] },
        gaw_sunblade: { id: 'gaw_sunblade_s', name: '작열검', cost: 2, type: 'attack', effects: [dmg(60, { scale: { status: 'rise', per: 30, on: 'self' } })] },
      } },
    bonus8: { text: '혼향 필살기 강화', ultimate: { id: 'gaw_ult_s', name: '지하의 태양', cost: 0, type: 'support', effects: [self('rise', 10), st('disillusion', 3, 'all'), { t: 'heal', v: 200 }] } },
  },
  {
    id: 'set_squire', owner: 'gareth', name: '수다쟁이 견습 기사',
    pieces: ['깃털 모자', '존경의 휘장', '견습 기사복', '줄무늬 바지', '형님의 반지', '가벼운 장화', '낡은 장갑', '연습용 장검'],
    bonus3: { stats: { atk: 20 }, text: '공격력 +20' },
    bonus5: { text: '0비용 카드를 쓸 때마다 무작위 적에게 공포 2.',
      skills: {
        gar_talk: { id: 'gar_talk_s', name: '끝없는 수다', cost: 0, type: 'support', effects: [st('fear', 2, 'all'), mind(10, 'all')] },
        gar_copy: { id: 'gar_copy_s', name: '랜슬롯 님처럼!', cost: 1, type: 'attack', effects: [dmg(100)] },
      } },
    bonus8: { text: '혼향 필살기 강화', ultimate: { id: 'gar_ult_s', name: '밤샘 연설', cost: 0, type: 'support', effects: [st('stun', 2, 'all'), st('fear', 5, 'all'), self('joy', 3)] } },
  },
  {
    id: 'set_pilgrim', owner: 'galahad', name: '성배 순례',
    pieces: ['은빛 투구', '잔 모양 펜던트', '순례자 갑옷', '은사 바지', '맹세의 반지', '은 장화', '순백 건틀릿', '순례의 창'],
    bonus3: { stats: { sanityRes: 15 }, text: '정신력 저항 +15%' },
    bonus5: { text: '턴 시작 시 자신의 침식 해제, 체력 20 회복.',
      skills: {
        gal_purify: { id: 'gal_purify_s', name: '성결', cost: 1, type: 'support', effects: [{ t: 'cleanse' }, { t: 'heal', v: 60 }, { t: 'sanity', v: 10 }] },
        gal_spear: { id: 'gal_spear_s', name: '성창', cost: 1, type: 'attack', effects: [dmg(90), st('despair', 1)] },
      } },
    bonus8: { text: '혼향 필살기 강화', ultimate: { id: 'gal_ult_s', name: '성배의 응답', cost: 0, type: 'support', effects: [{ t: 'healFull' }, { t: 'sanity', v: 100 }, self('rise', 5)] } },
  },
  {
    id: 'set_shadow', owner: 'mordred', name: '그림자 장막',
    pieces: ['그림자 두건', '가시 목걸이', '그림자 망토', '검은 바지', '독사 반지', '소음 신발', '철사 장갑', '그림자 석궁'],
    bonus3: { stats: { atk: 20 }, text: '공격력 +20' },
    bonus5: { text: '디버프가 걸린 적에게 주는 피해 +30.',
      skills: {
        mor_wire: { id: 'mor_wire_s', name: '목줄 철사', cost: 1, type: 'attack', effects: [dmg(50), st('disillusion', 2)] },
        mor_snipe: { id: 'mor_snipe_s', name: '관통 저격', cost: 2, type: 'attack', effects: [dmg(120, { pierce: true, if: 'targetDebuffed', bonus: 60 })] },
      } },
    bonus8: { text: '혼향 필살기 강화', ultimate: { id: 'mor_ult_s', name: '새벽이 오지 않는 밤', cost: 0, type: 'support', effects: [st('disillusion', 3, 'all'), st('stun', 1, 'all')] } },
  },
  {
    id: 'set_prototype', owner: 'rowena', name: '카이어웬트 시제품',
    pieces: ['보안경', '압력계 목걸이', '기술자 작업복', '공구 바지', '점화 반지', '증기 부츠', '절연 장갑', '마도 철포'],
    bonus3: { stats: { hp: 100, def: 10 }, text: '체력 +100, 방어 +10' },
    bonus5: { text: '설치한 포탑 지속 +1턴, 포탑 피해 +20.',
      skills: {
        row_turret: { id: 'row_turret_s', name: '2호 포탑 "나모"', cost: 2, type: 'support', effects: [{ t: 'turret', turns: 4, each: [dmg(60)] }] },
        row_rivet: { id: 'row_rivet_s', name: '리벳 난사', cost: 1, type: 'attack', effects: [dmg(40, { hits: 3 })] },
      } },
    bonus8: { text: '혼향 필살기 강화', ultimate: { id: 'row_ult_s', name: '완성형 철마', cost: 0, type: 'attack', effects: [dmg(300, { target: 'all' }), { t: 'turret', turns: 3, each: [dmg(80, { target: 'all' })] }] } },
  },
  {
    id: 'set_chain', owner: 'tilda', name: '풀린 쇠사슬',
    pieces: ['낡은 두건', '끊어진 족쇄 목걸이', '탐색자 가죽옷', '해진 바지', '첫 동전 반지', '감개 신발', '사슬 감은 장갑', '사슬 낫'],
    bonus3: { stats: { hp: 200 }, text: '체력 +200' },
    bonus5: { text: '체력 50% 이하일 때 모든 공격 피해 +30.',
      skills: {
        til_scythe: { id: 'til_scythe_s', name: '피의 사슬 낫', cost: 1, type: 'attack', effects: [dmg(80), st('disillusion', 1)] },
        til_break: { id: 'til_break_s', name: '모두 끊어낸다', cost: 0, type: 'support', effects: [{ t: 'selfDmg', v: 40 }, { t: 'will', v: 3 }] },
      } },
    bonus8: { text: '혼향 필살기 강화', ultimate: { id: 'til_ult_s', name: '해방의 낫', cost: 0, type: 'attack', effects: [dmg(300, { target: 'all' }), { t: 'heal', v: 250 }] } },
  },
  {
    id: 'set_audit', owner: 'bas', name: '카사르 감찰복',
    pieces: ['감찰관 모자', '탑 문장 목걸이', '감찰관 정장', '정장 바지', '인장 반지', '광택 구두', '흰 장갑', '지팡이 총'],
    bonus3: { stats: { sanityRes: 10, def: 10 }, text: '정신력 저항 +10%, 방어 +10' },
    bonus5: { text: '디버프를 걸 때마다 정신력 3 회복.',
      skills: {
        bas_audit: { id: 'bas_audit_s', name: '정밀 감찰', cost: 1, type: 'support', effects: [st('despair', 3), st('regret', 1), mind(10)] },
        bas_cane: { id: 'bas_cane_s', name: '즉결 처분', cost: 2, type: 'attack', effects: [dmg(90, { scale: { debuffKinds: true, per: 30 } })] },
      } },
    bonus8: { text: '혼향 필살기 강화', ultimate: { id: 'bas_ult_s', name: '최종 판결', cost: 0, type: 'attack', effects: [dmg(180, { scale: { debuffKinds: true, per: 100 } }), st('stun', 1)] } },
  },
];

/** Synergy A of each set, as battle passives (the text is bonus5.text). */
const PASSIVES_A = {
  set_dusk: [bonus(30, 'sanityBelow50')],
  set_stage: [on('scroll', [{ t: 'soul', v: 10 }], '별 없는 무대')],
  set_pillar: [bonus(40, 'guardUp')],
  set_noon: [on('battleStart', [self('rise', 3)], '정오')],
  set_squire: [on('cost0', [st('fear', 2, 'random')], '수다')],
  set_pilgrim: [on('turnStart', [{ t: 'cleanse', s: 'erosion' }, { t: 'heal', v: 20 }], '성배')],
  set_shadow: [bonus(30, 'targetDebuffed')],
  set_prototype: [{ t: 'turret', turns: 1, v: 20 }],
  set_chain: [bonus(30, 'hpBelow50')],
  set_audit: [on('debuff', [{ t: 'sanity', v: 3 }], '감찰')],
};

/** Synergy B of each set: a different passive and two different skills. */
const COMBO_B = {
  set_dusk: { text: '적을 쓰러뜨리면 의지 +1, 방어막 40.', passives: [on('kill', [{ t: 'will', v: 1 }, self('guard', 40)], '집행')],
    skills: {
      pro_warn: { id: 'pro_warn_b', name: '최후 경고', cost: 1, type: 'defense', effects: [st('regret', 2), st('despair', 1), mind(15), self('guard', 40)] },
      pro_subdue: { id: 'pro_subdue_b', name: '완전 제압', cost: 2, type: 'attack', effects: [dmg(90), st('stun', 1)] },
    } },
  set_stage: { text: '턴 시작 시 스크롤 1장을 더 뽑고 정신력 2를 잃어요.', passives: [on('turnStart', [{ t: 'draw', kind: 'scroll', v: 1 }, { t: 'sanity', v: -2 }], '무대 조명')],
    skills: {
      mer_mirage: { id: 'mer_mirage_b', name: '거울 극장', cost: 1, type: 'defense', effects: [self('guard', 70), { t: 'draw', kind: 'scroll', v: 1 }] },
      mer_command: { id: 'mer_command_b', name: '군주의 지휘', cost: 3, type: 'support', effects: [self('joy', 4), { t: 'draw', kind: 'scroll', v: 2 }, { t: 'will', v: 1 }] },
    } },
  set_pillar: { text: '모든 공격 피해 +20.', passives: [bonus(20)],
    skills: {
      lan_smash: { id: 'lan_smash_b', name: '산 부수기', cost: 2, type: 'attack', effects: [dmg(150, { pierce: true })] },
      lan_break: { id: 'lan_break_b', name: '무너뜨리기 · 진', cost: 3, type: 'attack', effects: [dmg(220), st('despair', 2)] },
    } },
  set_noon: { text: '턴 시작 시 차오름 1, 체력 10 회복.', passives: [on('turnStart', [self('rise', 1), { t: 'heal', v: 10 }], '한낮')],
    skills: {
      gaw_pray: { id: 'gaw_pray_b', name: '정오의 기도', cost: 1, type: 'support', effects: [{ t: 'heal', v: 60 }, self('rise', 2)] },
      gaw_grace: { id: 'gaw_grace_b', name: '태양의 가호', cost: 3, type: 'defense', effects: [self('guard', 140), self('rise', 3)] },
    } },
  set_squire: { text: '전투 시작 시 환희 2.', passives: [on('battleStart', [self('joy', 2)], '견습 기사')],
    skills: {
      gar_cutin: { id: 'gar_cutin_b', name: '끼어들기 · 연타', cost: 1, type: 'attack', effects: [dmg(30, { hits: 2 }), st('regret', 1)] },
      gar_barrage: { id: 'gar_barrage_b', name: '질문 폭격', cost: 2, type: 'support', effects: [st('fear', 4, 'all'), st('regret', 1, 'all'), mind(10, 'all')] },
    } },
  set_pilgrim: { text: '적을 쓰러뜨리면 체력 60 회복.', passives: [on('kill', [{ t: 'heal', v: 60 }], '순례')],
    skills: {
      gal_call: { id: 'gal_call_b', name: '성배의 노래', cost: 2, type: 'support', effects: [{ t: 'heal', v: 120 }, { t: 'sanity', v: 5 }] },
      gal_charge: { id: 'gal_charge_b', name: '성창 돌진', cost: 3, type: 'attack', effects: [dmg(160), { t: 'heal', v: 60 }] },
    } },
  set_shadow: { text: '적을 쓰러뜨리면 환희 2.', passives: [on('kill', [self('joy', 2)], '그림자')],
    skills: {
      mor_trap: { id: 'mor_trap_b', name: '가시 덫', cost: 2, type: 'support', effects: [st('disillusion', 2), st('regret', 2)] },
      mor_execute: { id: 'mor_execute_b', name: '그림자 처형', cost: 3, type: 'attack', effects: [dmg(80, { if: 'targetManifest', bonus: 160 })] },
    } },
  set_prototype: { text: '스크롤을 쓸 때마다 방어막 30.', passives: [on('scroll', [self('guard', 30)], '시제품')],
    skills: {
      row_steam: { id: 'row_steam_b', name: '고압 증기 방패', cost: 1, type: 'defense', effects: [self('guard', 90)] },
      row_cannon: { id: 'row_cannon_b', name: '마도 철포 · 개량', cost: 3, type: 'attack', effects: [dmg(120, { target: 'all' }), st('disillusion', 2, 'all')] },
    } },
  set_chain: { text: '턴 시작 시 체력 20을 잃고 의지 +1.', passives: [on('turnStart', [{ t: 'selfDmg', v: 20 }, { t: 'will', v: 1 }], '사슬')],
    skills: {
      til_lead: { id: 'til_lead_b', name: '선두 돌파', cost: 2, type: 'attack', effects: [dmg(110), { t: 'willNext', v: 1 }] },
      til_spin: { id: 'til_spin_b', name: '사슬 폭풍', cost: 2, type: 'attack', effects: [dmg(70, { target: 'all' }), st('disillusion', 2, 'all')] },
    } },
  set_audit: { text: '디버프가 걸린 적에게 주는 피해 +30.', passives: [bonus(30, 'targetDebuffed')],
    skills: {
      bas_order: { id: 'bas_order_b', name: '긴급 명령서', cost: 1, type: 'support', effects: [st('regret', 2), st('despair', 1), { t: 'draw', kind: 'scroll', v: 1 }] },
      bas_perfume: { id: 'bas_perfume_b', name: '탑의 향수 · 원액', cost: 3, type: 'support', effects: [st('fear', 4, 'all'), st('regret', 2, 'all'), mind(20, 'all'), { t: 'sanity', v: 20 }] },
    } },
};

/** The 10 sets, each with its 8 generated items and its two combinations. */
export const SETS = RAW_SETS.map((s) => ({
  ...s,
  combos: {
    A: { ...COMBOS.A, text: s.bonus5.text.split('"')[0].trim(), passives: PASSIVES_A[s.id] || [], skills: s.bonus5.skills },
    B: { ...COMBOS.B, ...COMBO_B[s.id] },
  },
  items: SLOTS.map((slot, i) => ({
    id: `${s.id}_${slot.id}`,
    name: s.pieces[i],
    slot: slot.id,
    set: s.id,
    owner: s.owner,
    stats: { ...SLOT_BASE[slot.id] },
  })),
}));

/** All 80 set items. */
export const ITEMS = SETS.flatMap((s) => s.items);

/**
 * Which set bonuses are on for a character's equipped items. Only its own set counts.
 * @param {string} characterId
 * @param {Record<string,string>|string[]} equippedItems slot → item id, or a list of ids
 * @returns {{set:object|null, count:number, combos:string[], tiers:number[], stats:object, skillOverrides:Record<string, object>, passives:object[], ultimate:object|null}}
 */
export function activeSetBonus(characterId, equippedItems) {
  const set = SETS.find((s) => s.owner === characterId) || null;
  const empty = { set, count: 0, combos: [], tiers: [], stats: {}, skillOverrides: {}, passives: [], ultimate: null };
  if (!set) return empty;
  const ids = Array.isArray(equippedItems) ? equippedItems : Object.values(equippedItems || {});
  const slots = new Set(ids.filter((id) => id.startsWith(`${set.id}_`)).map((id) => id.slice(set.id.length + 1)));
  const count = slots.size;
  const combos = Object.keys(COMBOS).filter((k) => COMBOS[k].slots.every((sl) => slots.has(sl)));
  const tiers = SET_TIERS.filter((n) => count >= n);
  const skillOverrides = {};
  const passives = [];
  for (const k of combos) { Object.assign(skillOverrides, set.combos[k].skills); passives.push(...set.combos[k].passives); }
  return {
    set, count, combos, tiers,
    stats: tiers.includes(3) ? { ...set.bonus3.stats } : {},
    skillOverrides, passives,
    ultimate: tiers.includes(8) ? set.bonus8.ultimate : null,
  };
}
