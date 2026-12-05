// PROTOTYPE - NOT FOR PRODUCTION
// Question: 휴대폰 화면에서 촘촘한 세계지도와 프로빈스 운영, 전선 전쟁을 끊김 없이 실시간으로 즐길 수 있을까?
// Date: 2026-12-05
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },

  // ---- 시간 ----
  speed_1: { value: 1, min: 0.25, max: 5, step: 0.25 },      // 속도 1단계: 초당 일수
  speed_2: { value: 3, min: 1, max: 10, step: 0.5 },         // 속도 2단계
  speed_3: { value: 8, min: 2, max: 20, step: 1 },           // 속도 3단계
  speed_4: { value: 20, min: 5, max: 60, step: 1 },          // 속도 4단계
  speed_5: { value: 50, min: 10, max: 150, step: 5 },        // 속도 5단계
  end_year: { value: 1920, min: 1810, max: 2000, step: 1 },  // 점수 결산 해

  // ---- 경제 (금화/월) ----
  tax_per_million: { value: 1.6, min: 0.2, max: 5, step: 0.1 },   // 인구 100만 명당 월 세금 (효율 1, 개발도 5 기준)
  dev_tax_bonus: { value: 0.12, min: 0, max: 0.4, step: 0.01 },   // 개발도 1당 세금 배율 증가
  dev_cost: { value: 12, min: 2, max: 60, step: 1 },              // 개발 투자 비용 (× 현재 개발도)
  dev_max: { value: 10, min: 5, max: 20, step: 1 },               // 개발도 상한
  trade_income: { value: 0.8, min: 0, max: 4, step: 0.1 },        // 무역 협정 하나의 월 수입 (양쪽 경제 규모로 보정)
  coast_trade: { value: 0.04, min: 0, max: 0.3, step: 0.01 },     // 해안 프로빈스 하나의 월 무역 수입
  pop_growth: { value: 0.006, min: 0, max: 0.03, step: 0.001 },   // 연 인구 증가율 (평시)
  start_gold_months: { value: 6, min: 0, max: 24, step: 1 },      // 시작 국고 = 월 수입 × 이 값

  // ---- 병력 ----
  conscript_peace: { value: 0.025, min: 0.005, max: 0.1, step: 0.005 },  // 징병제 평시: 남성 인구 대비 병력
  conscript_war: { value: 0.06, min: 0.01, max: 0.2, step: 0.005 },      // 징병제 전시
  volunteer_peace: { value: 0.01, min: 0.002, max: 0.05, step: 0.001 },  // 모병제 평시
  volunteer_war: { value: 0.02, min: 0.005, max: 0.1, step: 0.001 },     // 모병제 전시
  volunteer_cost: { value: 1.15, min: 0.5, max: 2, step: 0.05 },         // 모병제 병사 1인 유지비 배율
  upkeep_per_10k: { value: 1.1, min: 0.1, max: 5, step: 0.05 },          // 병사 1만 명 월 유지비 (3단계 기준)
  upkeep_mult_1: { value: 0.4, min: 0.1, max: 1, step: 0.05 },           // 유지비 1단계 배율
  upkeep_mult_2: { value: 0.7, min: 0.1, max: 1.5, step: 0.05 },
  upkeep_mult_3: { value: 1.0, min: 0.5, max: 2, step: 0.05 },
  upkeep_mult_4: { value: 1.4, min: 0.5, max: 3, step: 0.05 },
  upkeep_mult_5: { value: 1.9, min: 0.5, max: 4, step: 0.05 },
  morale_cap_1: { value: 0.35, min: 0.1, max: 1, step: 0.05 },           // 유지비 단계별 사기·보급 상한
  morale_cap_2: { value: 0.55, min: 0.1, max: 1, step: 0.05 },
  morale_cap_3: { value: 0.75, min: 0.1, max: 1.2, step: 0.05 },
  morale_cap_4: { value: 0.9, min: 0.1, max: 1.3, step: 0.05 },
  morale_cap_5: { value: 1.05, min: 0.1, max: 1.5, step: 0.05 },
  mobilize_rate: { value: 0.12, min: 0.02, max: 0.5, step: 0.01 },       // 월 동원: 목표 병력까지 남은 차이의 비율
  demobilize_rate: { value: 0.15, min: 0.02, max: 0.5, step: 0.01 },
  army_size: { value: 60000, min: 10000, max: 200000, step: 5000 },      // 군단 하나가 맡는 병력
  max_armies: { value: 10, min: 1, max: 30, step: 1 },                   // 한 나라의 최대 군단 수

  // ---- 전투와 이동 ----
  march_px_day: { value: 1.6, min: 0.3, max: 6, step: 0.1 },      // 행군 속도 (지도 픽셀/일, 9px = 위도 1도)
  sea_px_day: { value: 2.0, min: 0.3, max: 8, step: 0.1 },        // 해상 수송 속도
  embark_days: { value: 10, min: 0, max: 60, step: 1 },           // 승선·하선에 드는 일수
  battle_damage: { value: 0.025, min: 0.002, max: 0.1, step: 0.001 }, // 하루 피해 = 적 전력 × 이 값
  morale_damage: { value: 2.2, min: 0.2, max: 8, step: 0.1 },     // 병력 손실 비율 대비 사기 손실 배율
  retreat_morale: { value: 0.18, min: 0.02, max: 0.5, step: 0.01 }, // 이 사기 아래로 떨어지면 후퇴
  defender_bonus: { value: 1.15, min: 1, max: 2, step: 0.05 },    // 자국 영토에서 싸우는 쪽 전력 배율
  siege_days: { value: 25, min: 3, max: 120, step: 1 },           // 점령 기본 일수
  siege_days_dev: { value: 4, min: 0, max: 20, step: 1 },         // 개발도 1당 추가 일수
  capital_siege_days: { value: 40, min: 0, max: 200, step: 5 },   // 수도 추가 일수
  colonize_days: { value: 45, min: 5, max: 200, step: 5 },        // 무주지 편입 일수
  colonize_attrition: { value: 0.003, min: 0, max: 0.02, step: 0.001 }, // 무주지 편입 중 하루 병력 손실
  enemy_attrition: { value: 0.0012, min: 0, max: 0.01, step: 0.0002 },  // 적지에서 보급이 낮을 때 하루 병력 손실
  morale_regen: { value: 0.012, min: 0.001, max: 0.05, step: 0.001 },   // 하루 사기 회복 (자국)

  // ---- 외교·전쟁 ----
  truce_years: { value: 5, min: 0, max: 20, step: 1 },
  war_stability_cost: { value: 8, min: 0, max: 40, step: 1 },     // 선전포고 안정도 손실
  war_relation_cost: { value: 25, min: 0, max: 100, step: 1 },     // 선전포고 시 이웃 관계 악화
  peace_province_cost: { value: 4, min: 1, max: 20, step: 0.5 },   // 강화에서 개발도 1당 필요한 전쟁 점수
  reparation_cost: { value: 2, min: 0.5, max: 10, step: 0.5 },     // 강화 배상금: 상대 월 수입 1개월당 필요한 전쟁 점수
  ai_war_interval: { value: 6, min: 1, max: 36, step: 1 },          // AI가 전쟁을 고민하는 주기 (월)

  // ---- 난이도: 플레이어 혜택 (세금, 병력, 전투, 연구 배율) ----
  easy_bonus: { value: 0.4, min: 0, max: 1.5, step: 0.05 },
  normal_bonus: { value: 0.15, min: 0, max: 1, step: 0.05 },
  hard_bonus: { value: 0, min: 0, max: 1, step: 0.05 },

  // ---- 기술 ----
  tech_days: { value: 700, min: 100, max: 3000, step: 50 },       // 제 시대 기술 하나의 기본 연구 일수
  tech_anachronism: { value: 6, min: 1, max: 30, step: 0.5 },     // 시대보다 몇 해 이르면 비용이 (1 + (차이/이 값)²) 배

  // ---- 사건 ----
  random_event_months: { value: 30, min: 3, max: 200, step: 1 },  // 나라별 무작위 사건의 평균 간격 (월)

  // ---- 점수 가중치 ----
  score_land: { value: 1, min: 0, max: 10, step: 0.1 },       // 영토 (개발도 합)
  score_pop: { value: 2, min: 0, max: 10, step: 0.1 },        // 인구 (100만 명)
  score_army: { value: 3, min: 0, max: 10, step: 0.1 },       // 군사력 (병사 1만 × 질)
  score_prestige: { value: 1.5, min: 0, max: 10, step: 0.1 }, // 위상
};
