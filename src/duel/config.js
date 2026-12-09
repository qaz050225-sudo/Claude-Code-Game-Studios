// Duel tuning (design/gdd/duel.md 7. 튜닝 손잡이). Every rule number the duel reads lives here,
// each with value, min, max and step; src/duel/core.js reads them through tune.<name>.
/** @type {Record<string, {value:number, min:number, max:number, step:number}>} */
export const DUEL_TUNE = {
  will_max: { value: 10, min: 5, max: 12, step: 1 },        // 최대 의지 상한
  hand_first: { value: 4, min: 2, max: 7, step: 1 },        // 선공 시작 손패
  hand_second: { value: 5, min: 2, max: 8, step: 1 },       // 후공 시작 손패
  hand_limit: { value: 10, min: 6, max: 12, step: 1 },      // 손패 상한 (넘치면 불탐)
  field_slots: { value: 6, min: 3, max: 8, step: 1 },       // 한쪽 필드 칸 수
  fusion_cost: { value: 1, min: 0, max: 3, step: 1 },       // 융합 비용 (의지)
  honhyang_turn: { value: 5, min: 1, max: 10, step: 1 },    // 혼향을 쓸 수 있는 첫 내 턴
  honhyang_uses: { value: 2, min: 0, max: 4, step: 1 },     // 혼향 횟수
  rage_ratio: { value: 0.5, min: 0.2, max: 0.8, step: 0.05 }, // 광폭: 체력이 최대치의 이 비율 이하
  accel_will: { value: 4, min: 2, max: 7, step: 1 },        // 가속: 최대 의지가 이 값 이하
  unyield_will: { value: 10, min: 6, max: 12, step: 1 },    // 불굴: 최대 의지가 이 값 이상
  sync_count: { value: 3, min: 2, max: 5, step: 1 },        // 동기화: 기계 동료 수
  anim_speed: { value: 1, min: 0.5, max: 2, step: 0.1 },    // 연출 속도 배율
  ai_delay: { value: 0.7, min: 0.1, max: 2, step: 0.1 },    // 적 행동 사이 간격 (초)
  auto_end_delay: { value: 0, min: 0, max: 3, step: 0.1 },  // 할 행동이 없을 때 턴이 끝나기까지 (초)
  deck_size: { value: 40, min: 20, max: 60, step: 1 },      // 일반 카드 수 (챔피언 스킬 5장은 따로)
  deck_allies_max: { value: 20, min: 10, max: 30, step: 1 }, // 덱의 동료 카드 상한
  deck_copies: { value: 3, min: 1, max: 4, step: 1 },       // 같은 카드 최대 장수
  // 적: 스토리·탐색·단속의 적 묶음을 챔피언 하나와 동료 카드로 옮기는 값 (src/duel/foes.js)
  foe_hp_div: { value: 60, min: 10, max: 120, step: 5 },    // 적 체력 합 ÷ 이 값 = 적 챔피언 체력 (AI끼리 30판에서 40은 적이 7할을 이겨 60으로)
  foe_hp_min: { value: 8, min: 4, max: 20, step: 1 },
  foe_hp_max: { value: 36, min: 20, max: 60, step: 1 },
  foe_atk_div: { value: 20, min: 5, max: 50, step: 1 },     // 적 한 번 공격 피해 ÷ 이 값 = 동료 공격력
  foe_unit_hp_div: { value: 60, min: 20, max: 150, step: 5 }, // 적 체력 ÷ 이 값 = 동료 체력
  foe_deck_allies: { value: 16, min: 8, max: 24, step: 1 },  // 적 덱의 동료 장수
};
