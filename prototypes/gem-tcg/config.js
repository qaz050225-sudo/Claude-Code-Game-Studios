// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-27
// 모든 조절값. 게임은 tune.<이름>으로 매번 읽으므로 개발자 모드에서 바꾸면 바로 적용된다.
globalThis.CONFIG = {
  seed: 1,
  start_hand: { value: 5, min: 1, max: 10, step: 1, label: '시작 손패' },
  hand_max: { value: 10, min: 5, max: 12, step: 1, label: '패 최대' },
  field_max: { value: 5, min: 1, max: 5, step: 1, label: '필드 유닛 최대' },
  point_max: { value: 15, min: 10, max: 30, step: 1, label: '포인트 최대' },
  right_cost: { value: 10, min: 1, max: 15, step: 1, label: '공격권에 드는 포인트' },
  evo_front: { value: 4, min: 1, max: 15, step: 1, label: '앞 영웅이 진화하는 라운드 수' },
  evo_back: { value: 6, min: 1, max: 15, step: 1, label: '뒤 영웅이 진화하는 라운드 수' },
  swap_cost: { value: 1, min: 0, max: 5, step: 1, label: '영웅 교체에 드는 정신' },
  early_rounds: { value: 6, min: 0, max: 15, step: 1, label: '대비가 통하는 마지막 라운드' },
  mind_max: { value: 10, min: 1, max: 15, step: 1, label: '정신 최대' },
  deck_size: { value: 40, min: 15, max: 60, step: 1, label: '덱 장수' },
  copies: { value: 3, min: 1, max: 5, step: 1, label: '같은 카드 최대' },
  anim_windup: { value: 0.15, min: 0.02, max: 0.6, step: 0.01, label: '연출: 준비(초)' },
  anim_dash: { value: 0.12, min: 0.02, max: 0.6, step: 0.01, label: '연출: 돌진(초)' },
  anim_hit: { value: 0.06, min: 0, max: 0.4, step: 0.01, label: '연출: 충돌 정지(초)' },
  anim_recoil: { value: 0.2, min: 0.02, max: 0.6, step: 0.01, label: '연출: 반동(초)' },
  anim_return: { value: 0.25, min: 0.02, max: 0.8, step: 0.01, label: '연출: 복귀(초)' },
  squash_along: { value: 0.75, min: 0.4, max: 1, step: 0.01, label: '찌그러짐: 진행 방향' },
  squash_across: { value: 1.2, min: 1, max: 1.6, step: 0.01, label: '찌그러짐: 수직 방향' },
  shake: { value: 1, min: 0, max: 3, step: 0.1, label: '화면 흔들림' },
  fx: { value: 1, min: 0.2, max: 1.5, step: 0.1, label: '이펙트 양' },
  arrive: { value: 1.7, min: 0, max: 5, step: 0.1, label: '연출: 전장 풍경 보여 주기(초)' },
  speed: { value: 1, min: 0.25, max: 5, step: 0.25, label: '연출 속도' },
  volume: { value: 0.5, min: 0, max: 1, step: 0.05, label: '효과음 크기' },
  music: { value: 0.45, min: 0, max: 1, step: 0.05, label: '음악 크기' },
  music_in: { value: 1.5, min: 0.1, max: 8, step: 0.1, label: '음악: 커지는 시간(초)' },
  music_fade: { value: 5, min: 0.5, max: 15, step: 0.5, label: '음악: 끝날 때 작아지는 시간(초)' },
  music_gap: { value: 3, min: 0, max: 15, step: 0.5, label: '음악: 다음 곡까지 쉬는 시간(초)' },
  music_switch: { value: 1.6, min: 0.1, max: 6, step: 0.1, label: '음악: 로비와 전투를 오갈 때(초)' },
};
globalThis.tune = new Proxy({}, { get: (_, k) => CONFIG[k] && (CONFIG[k].value ?? CONFIG[k]), set: (_, k, v) => { CONFIG[k].value = v; return true; } });
