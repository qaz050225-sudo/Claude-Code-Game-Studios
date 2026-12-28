<!-- PROTOTYPE - NOT FOR PRODUCTION -->
# Even after: AI 인수인계서

예전 이름은 "빛돌"이다. 저장 칸 `bitdol-1`, 안드로이드 패키지 `app.bitdol.card`, WebView 주소 `bitdol.invalid`는 바꾸면 기존 저장이 사라지므로 그대로 둔다. 로비에는 게임 이름이나 다른 큰 제목을 두지 않는다. 메뉴 화면은 모두 같은 틀이다. 왼쪽 글 자리에 메뉴, 제목, 할 일이 있고 오른쪽에는 카드만 있다. 바탕은 고른 덱의 색에서 나온 파스텔 색면이다. 배경 그림, 떠다니는 것, 장식 테를 다시 넣지 않는다.

영웅 2명을 키워 상대 보석(체력 20)을 깨는 가로 화면 2.5D 카드 대전 게임이다. 이 문서 하나로 이어서 작업할 수 있게 적었다. 사용자는 한국어로 대화한다.

## 바로 실행
- **게임**: `index.html`을 크롬으로 연다. 설치, 빌드, 인터넷이 필요 없다.
- **테스트**: `node --test tests/engine.test.js tests/themes.test.js`
- **화면 점검**: `node tools/qa/flow.js 1/4`부터 `4/4`(playwright 필요). 저장, 중복 클릭, 자산 누락, 취소, 키보드, 크기 변경을 실제로 누르고, 마지막에는 아무 데나 마구 누른다. 뒤에 이름을 붙이면 그 시험만 한다
- **화면 찍기**: `node tools/qa/shots.js 폴더 1920x1080 all`. 연속 대전 메모리는 `node tools/qa/soak.js 12`, 로딩과 프레임은 `node tools/qa/perf.js`
- **점검 결과**: `QA.md`. 고친 결함, 측정값, 아직 결정하지 않은 것이 있다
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
| `js/plate.js` | 새 카드 틀. 영웅, 유닛, 주문의 뼈대와 명판, 설명판, 능력치 받침을 다각형으로 그린다. `ART`에 그림이 있는 카드만 이 틀을 쓴다 | `Plate` |
| `js/art/a.js` | 새 카드 그림. SVG 다각형 좌표(0 0 1000 1400)를 직접 적는다. `pal` 색, `back` 배경, `shape` 큰 덩어리, `planes` 구조면, `detail`, `light` 강조광, `front` 앞을 가리는 것 | `ART` |
| `js/battle.js` | 엔진이 낸 사건을 받아 전투를 연출하고 입력을 받음 | `Battle` |
| `js/app.js` | 로비, 덱, 카드, 대전, 설정 | `App` |
| `js/arena.js`, `js/music.js`, `js/sound.js`, `js/icons.js`, `js/dev.js` | 전장 6곳, 음악, 효과음, 아이콘 벡터, 개발자 모드 | |
| `android/` | 게임을 담는 안드로이드 앱(WebView) | |
| `tools/art/` | 카드 그림(`icon.py`)을 굽는 Blender 파이썬 스크립트, 묶는 `pack.py` | |
| `tools/arena/` | 전장 6곳의 3D 장면(`src/`)과 굽기, 색 보정, 묶기. 재료는 Poly Haven에서 따로 받는다 | |
| `tools/qa/` | 화면을 누르는 시험, 화면 찍기, 연속 대전, 성능 | |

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
- "바람 요정" 비용은 1보다 낮아지지 않는다(카드 데이터의 `floor`).
- 카드 화면에는 찾기가 늘 펼쳐져 있고, 첫 대전 안내는 처음 켠 사람에게만 저절로 나온다(저장 값 `guide`).
- 세력은 대천경, 임페라토르, 카이반 셋. 세력마다 유닛과 주문 50종. 영웅은 8, 6, 6명.
- 카드 이름이 실제 국가를 떠올리게 하지 않는다.
- 전장은 덱 세력에 맞춰 무작위. 세력마다 두 곳.
- 카드 그림은 **일러스트가 아니라 아이콘 방식**이고 무광 부조로 만든다.
- 필드 카드는 **판 위에 눕힌다**. 화면 쪽으로 세우지 않는다. 내 패와 상대 패는 부채꼴, 덱은 각자 시점에서 판 오른쪽 아래.
- 전투는 게임처럼, 메뉴는 잘 만든 웹사이트처럼 보여야 한다(나중 요청이 최신). 메뉴 색은 칙칙하지도 눈부시지도 않은 파스텔 질감. 두꺼운 금속 테, 글자 외곽선과 그림자와 발광, 과한 이펙트는 쓰지 않는다.
- 음악: 로비는 Boundless Imagination과 The Gathering, 전투는 Hidden Deck과 Strategic Horizons에 내 덱 세력의 곡을 더해 무작위로. 대천경 Mystic Bamboo Grove, Misty Mountain Strategy, Drifting Cherry Blossoms. 임페라토르 Iron Empire, Liberty's March, HMS Victory at Sea. 카이반 Achaemenid Procession. **같은 곡이 잇달아 나오면 안 된다**(`music.js`의 `M.pick`이 섞은 묶음에서 뽑고 직전 곡을 뺀다). 끝에서 작아지고 약 3초 쉰 뒤 다음 곡, 계속 반복.
- 사용자는 친절하고 귀여운 말투를 좋아한다.

## 디자인
기준은 `design.md`. 색, 글꼴, 카드 배치, 움직임 시간이 있다. 화면을 고치기 전에 읽는다.

## 자주 하는 작업
- **수치 조절**: `config.js`의 `value`. 게임 안 설정에서 개발자 모드를 켜면 실시간으로도 바뀐다.
- **카드 추가**: `cards.js`나 `themes.js`에 `U(id, 계열, 이름, 비용, 공격, 체력, 글, {kw, ab})` 또는 `S(...)`. 아이콘은 `icons.js`에 넣고 이름을 연결한다. 그림은 `tools/art/defs.json`과 `icons.json`에 같은 id를 더하고 `python3 tools/art/icon.py 1024 16 폴더 id`로 구운 뒤 `python3 tools/art/pack.py cards 폴더`로 묶는다. 묶을 때는 모든 카드의 그림이 폴더에 있어야 한다. 그림이 없으면 단색 카드로 보인다.
- **메뉴 색**: `app.js`의 `TONE`(카드 계열 여섯 가지, 색 열한 개씩). 바꾸면 flow B01 "색" 시험이 대비 4.5를 잰다. 바탕의 결과 번진 경계는 `view.js`의 `V.wash`가 그린다.
- **카드 벽**: `app.js`의 `wall()`. 투명한 단추가 스크롤되고 `view.js`의 카드가 그 자리를 따라간다. 화면에 보이는 만큼만 카드를 만든다.
- **첫 대전 안내**: 문구와 순서는 `battle.js`의 `lesson()`. 640×360에서 턴 장치에 닿지 않게 한 문구는 38자 안으로 쓴다.
- **카드 자리**: `view.js`의 `V.R`([나, 상대] 순서). 전장 그림 속 판과 고리는 `tools/arena/src/lib.js`의 `BOARD`를 따르므로 둘을 같이 고치고 다시 굽는다. 공격과 수비에 나선 카드는 `battle.js`의 `stand()`가 가운데 띠로 한 걸음 내보낸다. 카드는 `V.lieQ()`로 눕히고, 비스듬히 보여 줄어드는 만큼 `Card.keep()`이 길이를 늘여 화면에서 5:7로 보이게 한다.
- **전장 추가**: `tools/arena/src/`에 장면을 만들고 `bash tools/arena/bake.sh`로 굽는다. `arena.js`의 `LIST`에 이름을 더하고 `assets/arena/`에 `이름.js`, `이름_l.js`, `이름_pano.js`를 둔다.
- **큰 그림**: 가로 1700px가 넘는 PC 화면은 `assets/arena/이름_l.js`(3840폭), 나머지는 `이름.js`를 읽는다. 큰 것이 없으면 작은 것으로 돌아간다(`Arena.best`).
- **그림과 글꼴**: file://에서도 열리도록 base64로 `.js`와 `.css`에 넣었다. `fetch`를 쓰지 않는다.

## 지킬 것
- 새 파일 첫머리에 `PROTOTYPE - NOT FOR PRODUCTION`을 적는다.
- 게임의 무작위는 시드가 있는 rng만 쓴다. `Math.random`은 연출에만.
- `assets/`와 `vendor/`에 파일을 더하면 `assets/provenance.yaml`에 출처와 라이선스를 적는다.
- 고친 뒤에는 직접 실행해서 844×390과 1920×1080 화면을 눈으로 확인한다.

## 지금 상태
- 된 것: 전체 화면, 카드 171장 그림, 전장 6곳, 덱 편집, AI 3단계, 음악, 개발자 모드.
- **확인하지 못한 것**
  - 덱 세기. 기본 덱끼리 AI로 붙이면 승률이 30%에서 66%까지 벌어진다(덱마다 108판). 수치를 고치는 일은 사용자가 정한다.
  - 몇 시간 켜 두었을 때의 메모리. 12판 연속까지만 쟀다.
  - 실제 휴대폰에서의 60FPS와 APK 실행. APK는 서명 검증과, 안에 든 파일을 PC 크롬에서 돌린 것까지만 확인했다.
  - `android/`의 Gradle 설정으로 빌드하기. `build.sh`로는 빌드했다.
- 없는 것: 희귀도, 온라인 대전, 카드 모으기, 나머지 세 세력.

## 라이선스
아이콘 game-icons.net CC BY 3.0(설정 화면의 출처 표시를 지우지 말 것), 글꼴 OFL, three.js MIT, 전장 재료 CC0. 음악은 파일에 Suno 제작 표시가 있어 상업 이용 전에 요금제 조건을 확인해야 한다. 자세한 것은 `assets/provenance.yaml`.
