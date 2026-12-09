// PROTOTYPE - NOT FOR PRODUCTION
// Question: 챔피언 체력이 목숨이고 동료 성격·키워드로 싸우는 결투가 매 턴 고민을 만드는가?
// Date: 2026-12-09
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html). Rule numbers come from design/gdd/duel.md.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  arthur_combo: { value: 0, min: 0, max: 4, step: 1 },     // 아서가 장착한 조합 (0 기본 · 1 α · 2 β · 3 γ · 4 일반) — 결투 중엔 고르지 않는다
  foe_hp: { value: 25, min: 10, max: 40, step: 1 },        // 터퀸 경 체력 (기사 25)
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
  anim_speed: { value: 1, min: 0.5, max: 2, step: 0.1 },   // 연출 속도 배율 (뽑기·소환·공격·마법)
  ai_delay: { value: 0.7, min: 0.1, max: 2, step: 0.1 },    // 적 행동 사이 간격 (초)
  auto_end_delay: { value: 0.9, min: 0.3, max: 3, step: 0.1 }, // 할 행동이 없을 때 턴이 저절로 끝나기까지 (초)
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },
};
