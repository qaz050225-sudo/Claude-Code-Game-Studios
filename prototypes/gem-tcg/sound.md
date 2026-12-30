<!-- PROTOTYPE - NOT FOR PRODUCTION / Question: 영웅 2명을 키워 보석을 깨는 카드 대전이 재미있는가? / Date: 2026-12-30 -->
# 효과음

소리는 `js/sfx.js`에 구워 둔 57종, 139개 파일(변형 포함)이고 `js/sound.js`가 이름으로 튼다. 음악은 건드리지 않았다.
**만든 쪽은 소리를 듣지 못한다.** 크기, 길이, 음역, 잘림, 휴대폰 스피커에서 남는 정도를 수치로만 확인했다. 좋고 나쁨은 사람이 들어 보고 정해야 한다.

## 재료
두꺼운 종이 카드, 옻칠한 나무 판, 황동 단추와 원반, 두꺼운 유리 보석. 실제로 나는 소리는 녹음을, 마법과 신호음은 합성을 바탕으로 했다.
녹음은 FSD50K의 CC0 자료 58개이고 목록은 `assets/sfx-credits.md`에 있다. 원본은 넣지 않았다.

## 이름과 쓰임
| 묶음 | 이름 |
|---|---|
| 단추 | `ui_tap` 누름, `ui_next` 다음, `ui_pass` 넘기기, `commit` 공격과 수비 확정, `my_turn` 내 차례, `denied` 할 수 없음 |
| 카드 | `card_touch` 고름, `card_draw` 옴, `card_out` 나감, `hand_gather` 손패 모음, `reveal` 상대 주문이 드러남, `settle` 가운데 섬, `stack_lay` 대응이 쌓임, `fade_out` 주문이 흩어짐, `burn` 불탐, `recall` 패로 되돌림 |
| 판 | `place_s` `place_m` `place_l` 비용 1~3, 4~6, 7 이상. `equip` 장착, `aim` 공격선, `dash` 돌진 |
| 싸움 | `hit_s` `hit_m` `hit_l` 피해 1~2, 3~5, 6 이상. `crit` 치명, `guard` 막음, `gem_hit` 보석이 맞음, `gem_break` 보석이 깨짐, `unit_die` 유닛 제거, `hero_fall` 영웅이 쓰러짐 |
| 변화 | `buff_up` `buff_down` 능력치, `heal` 회복, `ward` 보호, `mind` 정신, `trigger` 능력 발동, `evolve_east` `evolve_west` `evolve_sand` 세력별 진화 |
| 흐름 | `round` 상대 공격권인 라운드, `round_war` 내 공격권인 라운드, `win`, `lose` |
| 주문 | `sp_`로 시작하는 12묶음. 카드 61장의 짝은 `js/sound.js`의 `SPELL`. 비용 5 이상이면 `heavy`가 겹친다 |

## 트는 규칙
- 같은 소리는 0.05초 안에 다시 내지 않는다. 한꺼번에 10개까지이고, 넘치면 작은 소리부터 물러난다.
- 0.12초 안에 여럿이 맞으면 가장 큰 타격만 온전히 내고 나머지는 8dB 낮춘다. 보석이 깨지거나 진화할 때는 다른 효과음을 6dB 낮춘다.
- 변형은 바로 앞에 낸 것을 피한다. 음이 있는 소리는 음높이를 흔들지 않는다.
- 때리는 주문은 날아가 닿을 때, 나머지 주문은 카드가 풀릴 때 소리가 난다. 진화는 소리의 정점(1초)이 카드가 바뀌는 순간과 겹친다.
- 대전이 바뀌면 아직 울리지 않은 소리를 거둔다. 화면이 가려지면 쉬고 돌아오면 다시 켠다.
- 파일이 다 풀리기 전이거나 풀리지 않으면 짧은 합성음이 대신 난다.

## 다시 만들기
`tools/sound/build.py`가 설계도다. 첫머리에 적은 순서로 sfx-skill(MIT)을 돌리고 `tools/sound/pack.py`로 묶는다.
확인: `node --test tests/sound.test.js`(이름이 빠지지 않았는지), `node tools/qa/flow.js 1/1 S-0`(브라우저에서 실제로 소리가 나가는지, 찢어지지 않는지).
