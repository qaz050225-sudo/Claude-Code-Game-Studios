# 결투 전용 덱 카드 — 개요

덱마다 전용 동료 6장과 스크롤 3장이 있고, 콤보 패시브가 그 덱의 고유 메커니즘(카운터 쌓기 → 임계값 → 소비·보상)을 돌린다.
아서 α는 사용자가 직접 설계했다(`duel-adventurer.md`). 나머지 39덱은 이 작업에서 만들었다(2026-12-12).

## 규칙
- 카드 필드: `set: 'v2'`, `cls`(챔피언 직업), `deck: '<챔피언>.<콤보>'`. 아이디는 `d<챔피언 2글자>_<콤보>_<이름>`이다.
- **덱에 잠기지 않는다.** 같은 직업 챔피언이면 어느 덱에든 넣을 수 있다(`loadout.cardPool`). 보상은 그 챔피언의 콤보 패시브와 함께 쓸 때 가장 크다.
- 기본 덱(`defaultDeck`)은 자기 덱의 전용 카드를 먼저 고르고, 다른 덱의 전용 카드는 빼 둔다.
- 코드: `src/duel/decks/<챔피언>.js`. 각 파일은 `COMBOS`를 내보내고, `champions.js`가 이것을 콤보 위에 덮어쓴다.

## 챔피언별 문서
| 챔피언 | 문서 |
|---|---|
| 아서 (β·γ·일반·기본) | duel-deck-protagonist.md |
| 멀린 | duel-deck-merlin.md |
| 로웨나 | duel-deck-rowena.md |
| 랜슬롯 | duel-deck-lancelot.md |
| 틸다 | duel-deck-tilda.md |
| 가웨인 | duel-deck-gawain.md |
| 가레스 | duel-deck-gareth.md |
| 갤러해드 | duel-deck-galahad.md |
| 바스 | duel-deck-bas.md |
| 모드레드 | duel-deck-mordred.md |

## [가정]
- "그 챔피언과 같이 쓰면 좋은 정도"는 직업 단위로 열어 두는 것으로 해석했다(전 챔피언에게 열면 카드 풀이 351장 늘어난다).
- 카운터는 아직 챔피언 위에 뜨는 숫자로만 보인다. 상시 HUD 표시는 다음 작업으로 남긴다.
