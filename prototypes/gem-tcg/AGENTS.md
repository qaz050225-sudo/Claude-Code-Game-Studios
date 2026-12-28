<!-- PROTOTYPE - NOT FOR PRODUCTION -->
# 빛돌: AI 인수인계서

영웅 2명을 키워 상대 보석(체력 20)을 깨는 가로 화면 2.5D 카드 대전 게임이다. 이 문서 하나로 이어서 작업할 수 있게 적었다. 사용자는 한국어로 대화한다.

## 바로 실행
- **게임**: `index.html`을 크롬으로 연다. 설치, 빌드, 인터넷이 필요 없다.
- **테스트**: `node --test tests/engine.test.js tests/themes.test.js`
- **덱끼리 AI 대전 승률**: `node tests/sim.js 20`
- **APK**: `bash android/build.sh`(우분투, 필요한 패키지는 파일 첫머리) 또는 Android Studio에서 `android/` 폴더를 연다.
- `index.html?render=cheap`은 그림자와 고해상도를 끈 가벼운 모드다. 자동 점검에 쓴다.

## 기술
빌드 없는 순수 JavaScript와 three.js 0.186.1(`vendor/`). 모듈이 아니라 `<script>`를 순서대로 읽고 `globalThis`로 공유한다. 순서는 `index.html` 끝에 있다. 필요한 브라우저: WebGL2와 CSS `mask`(크롬 120 이상).

| 파일 | 맡은 일 | 전역 이름 |
|---|---|---|
| `config.js` | 모든 조절값. 코드에서는 `tune.이름`으로 읽는다 | `CONFIG`, `tune` |
| `js/cards.js` | 키워드, 공용 카드, 대천경, 기본 덱 | `DEFS`, `HEROES`, `KEYWORDS`, `STARTERS` |
| `js/themes.js` | 임페라토르, 카이반, 나머지 대천경 카드와 아이콘 지정 | |
| `js/engine.js` | 규칙. 화면을 전혀 모른다 | `Engine` |
| `js/ai.js` | 상대 AI | `aiAct`, `aiMatch` |
| `js/view.js` | 3D 장면, 카메라, 판 위 자리(`V.R`), 이펙트 | `View` |
| `js/relief.js` | 카드 앞면 그리기, 그림 읽기 | `Relief` |
| `js/battle.js` | 엔진이 낸 사건을 받아 전투를 연출하고 입력을 받음 | `Battle` |
| `js/app.js` | 로비, 덱, 카드, 대전, 설정 | `App` |
| `js/arena.js`, `js/music.js`, `js/sound.js`, `js/icons.js`, `js/dev.js` | 전장 6곳, 음악, 효과음, 아이콘 벡터, 개발자 모드 | |
| `android/` | 게임을 담는 안드로이드 앱(WebView) | |
| `tools/art/` | 카드 그림과 메뉴 배경을 굽는 Blender 파이썬 스크립트 | |

흐름: 사람이나 AI가 `Engine.act(state, player, action)`을 부른다. 엔진이 상태를 바꾸고 사건을 `state.ev`에 쌓는다. `battle.js`가 사건을 차례로 연출한다. 화면 쪽에서 피해를 계산하지 않는다.

콘솔 확인용: `game.state`, `game.scene`, `game.press('버튼 글자')`, `Battle.auto = true`(내 차례도 AI가 진행).

## 사용자가 확정한 것 (바꾸려면 먼저 물어볼 것)
원래 기획서는 `docs/`에 있다(저장소에는 없음). 아래가 기획서와 다르면 **아래가 최신**이다.
- 필드 유닛은 최대 **5장**. 꽉 차면 기존 유닛 하나를 제거하고 소환하며, 그 유닛의 의지가 발동한다.
- 화면은 **가로**. 엔진은 Unity가 아니라 Three.js.
- 수비는 준비 라운드의 기습도 막는다. 라운드마다 1번.
- 기습은 7라운드부터는 공격해도 제거되지 않는다.
- 무신 각성 조건은 8. 꽃바람 무희의 +2/+0은 소환된 유닛이 받는다.
- 덱을 다 뽑으면 그대로 패배.
- 세력은 대천경, 임페라토르, 카이반 셋. 세력마다 유닛과 주문 50종. 영웅은 8, 6, 6명.
- 카드 이름이 실제 국가를 떠올리게 하지 않는다.
- 전장은 덱 세력에 맞춰 무작위. 세력마다 두 곳.
- 카드 그림은 **일러스트가 아니라 아이콘 방식**이고 무광 부조로 만든다.
- 필드 카드는 **판 위에 눕힌다**. 화면 쪽으로 세우지 않는다. 내 패와 상대 패는 부채꼴, 덱은 각자 시점에서 판 오른쪽 아래.
- 웹사이트가 아니라 게임처럼 보여야 한다. 두꺼운 금속 테, 글자 외곽선과 그림자와 발광, 과한 이펙트는 쓰지 않는다.
- 음악: 로비는 Boundless Imagination과 The Gathering, 전투는 Hidden Deck과 Strategic Horizons. 끝에서 작아지고 약 3초 쉰 뒤 다음 곡, 계속 반복.
- 사용자는 친절하고 귀여운 말투를 좋아한다.

## 디자인
기준은 `design.md`. 색, 글꼴, 카드 배치, 움직임 시간이 있다. 화면을 고치기 전에 읽는다.

## 자주 하는 작업
- **수치 조절**: `config.js`의 `value`. 게임 안 설정에서 개발자 모드를 켜면 실시간으로도 바뀐다.
- **카드 추가**: `cards.js`나 `themes.js`에 `U(id, 계열, 이름, 비용, 공격, 체력, 글, {kw, ab})` 또는 `S(...)`. 아이콘은 `icons.js`에 넣고 이름을 연결한다. 그림은 `tools/art/`로 구워 `assets/cards/id.js`와 묶음 `m_*.js`에 넣는다. 그림이 없으면 단색 카드로 보인다.
- **카드 자리**: `view.js`의 `V.R`. 카드는 `V.lieQ()`로 눕히고, 비스듬히 보여 줄어드는 만큼 `Card.keep()`이 길이를 늘여 화면에서 5:7로 보이게 한다.
- **전장 추가**: `arena.js`의 `LIST`와 `assets/arena/`의 그림 두 장.
- **그림과 글꼴**: file://에서도 열리도록 base64로 `.js`와 `.css`에 넣었다. `fetch`를 쓰지 않는다.

## 지킬 것
- 새 파일 첫머리에 `PROTOTYPE - NOT FOR PRODUCTION`을 적는다.
- 게임의 무작위는 시드가 있는 rng만 쓴다. `Math.random`은 연출에만.
- `assets/`와 `vendor/`에 파일을 더하면 `assets/provenance.yaml`에 출처와 라이선스를 적는다.
- 고친 뒤에는 직접 실행해서 844×390과 1920×1080 화면을 눈으로 확인한다.

## 지금 상태
- 된 것: 전체 화면, 카드 171장 그림, 전장 6곳, 덱 편집, AI 3단계, 음악, 개발자 모드.
- **확인하지 못한 것**
  - 필드를 5장으로 늘린 뒤의 밸런스와 테마별 승률.
  - 마지막 테스트 실행은 engine 17개 중 16개, themes 18개 중 16개 통과. 실패한 3개는 테스트를 고쳤지만 다시 돌리지 않았다. 가장 먼저 돌려 볼 것.
  - 실제 휴대폰에서의 60FPS와 APK 실행. APK는 서명 검증과, 안에 든 파일을 PC 크롬에서 돌린 것까지만 확인했다.
  - `android/`의 Gradle 설정으로 빌드하기. `build.sh`로는 빌드했다.
- 없는 것: 희귀도, 온라인 대전, 카드 모으기, 나머지 세 세력.

## 라이선스
아이콘 game-icons.net CC BY 3.0(설정 화면의 출처 표시를 지우지 말 것), 글꼴 OFL, three.js MIT, 전장 재료 CC0. 음악은 파일에 Suno 제작 표시가 있어 상업 이용 전에 요금제 조건을 확인해야 한다. 자세한 것은 `assets/provenance.yaml`.
