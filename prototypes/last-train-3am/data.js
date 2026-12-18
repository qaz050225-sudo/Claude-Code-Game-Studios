// PROTOTYPE - NOT FOR PRODUCTION
// Question: 주사위 풀 배정 + 승객 시너지 + 정신력 왜곡만으로 20역 한 구간이 끝까지 재미있는가?
// Date: 2026-12-18
// The game's content: protagonists, passengers, synergies, items, enemies, events, station names.
// Numbers that tune the whole game (scaling, odds, limits) live in config.js; the per-thing
// numbers here are each thing's own (a passenger's die, an enemy's base health).

window.DATA = {};

// ---- Rarity ------------------------------------------------------------------------------
DATA.RARITY = {
  common: { name: '일반', color: '#9aa4bd' },
  rare:   { name: '희귀', color: '#4ea8ff' },
  epic:   { name: '서사', color: '#b48cff' },
  legend: { name: '전설', color: '#ffc94d' },
  curse:  { name: '저주', color: '#e0445a' },
};
DATA.RARITY_ORDER = ['common', 'rare', 'epic', 'legend', 'curse'];

// ---- Synergies (the protagonist counts) ----------------------------------------------------
DATA.SYNERGIES = [
  { id: '퇴마사', color: '#7fe3c4', tiers: [
    { n: 2, text: '괴이 계열 적에게 주는 피해 +1' },
    { n: 3, text: '모든 주사위 최솟값 +1' } ] },
  { id: '야근족', color: '#8fb7ff', tiers: [
    { n: 2, text: '전투 턴 제한 +1' },
    { n: 3, text: '마지막 턴에 모든 주사위 +2' } ] },
  { id: '도박꾼', color: '#ffb35c', tiers: [
    { n: 2, text: '1이 나온 주사위는 한 번 다시 굴림' },
    { n: 3, text: '6 이상이 나온 주사위는 한 번 더 행동' } ] },
  { id: '계약자', color: '#ff6b7f', tiers: [
    { n: 2, text: '가진 저주 아이템 하나당 공격 +1' },
    { n: 3, text: '첫 번째 저주의 단점이 꺼짐' } ] },
  { id: '몽유병자', color: '#c4a1ff', tiers: [
    { n: 2, text: '정신력이 낮을수록 방어 +1 / +2' },
    { n: 3, text: '매 턴 처음 받는 피해를 정신력으로 받음' } ] },
];

// ---- Protagonists (first build: 2 of the 5) ------------------------------------------------
// fig: the parts drawPerson() builds a silhouette from (head, body, prop), so no two share an outline.
DATA.HEROES = [
  { id: 'seoyun', name: '한서윤', title: '퇴근하던 퇴마사', hp: 42, san: 30, die: [1, 6],
    tags: ['퇴마사', '야근족'],
    passive: { id: 'afterwork', name: '퇴근 후 퇴마', text: '괴이 계열 적에게 주는 피해 +1. 전투가 끝날 때마다 정신력 +2.' },
    fig: { head: 'bob', body: 'coat', prop: 'talisman' } },
  { id: 'dohyun', name: '강도현', title: '빚진 도박꾼', hp: 36, san: 34, die: [1, 6],
    tags: ['도박꾼', '계약자'],
    passive: { id: 'allin', name: '판을 키운다', text: '주인공 주사위의 범위가 1~8로 넓어진다. 최댓값이 나오면 그 주사위의 효과 2배.' },
    fig: { head: 'messy', body: 'jacket', prop: 'cards' } },
];

// ---- Passengers: weaker, narrower dice than a protagonist -------------------------------------
DATA.PASSENGERS = [
  { id: 'kimdaeri', name: '김대리', title: '졸린 회사원', rarity: 'common', tags: ['야근족'], die: [1, 3],
    text: '넥타이를 반쯤 푼 채 손잡이에 매달려 졸고 있다.', fig: { head: 'short', body: 'suit', prop: 'briefcase' } },
  { id: 'alba', name: '편의점 알바생', title: '야간 근무 4년차', rarity: 'common', tags: ['야근족'], die: [1, 3],
    text: '유니폼 위에 패딩을 걸쳤다. 폐기 삼각김밥을 나눠 준다.', fig: { head: 'cap', body: 'apron', prop: 'bag' } },
  { id: 'granddaughter', name: '무당집 손녀', title: '방울 소리를 듣는 아이', rarity: 'common', tags: ['퇴마사'], die: [1, 3],
    text: '교복 차림. 가방에 작은 방울이 달려 있다.', fig: { head: 'pigtail', body: 'uniform', prop: 'bell' } },
  { id: 'racing', name: '경마신문 아저씨', title: '오늘은 될 것 같은 사람', rarity: 'common', tags: ['도박꾼'], die: [1, 3],
    text: '빨간 펜으로 신문에 동그라미를 친다.', fig: { head: 'bald', body: 'vest', prop: 'newspaper' } },
  { id: 'seminarian', name: '신학생', title: '묵주를 쥔 청년', rarity: 'rare', tags: ['퇴마사'], die: [1, 4],
    text: '창밖을 보며 입술로 무언가를 센다.', fig: { head: 'neat', body: 'cassock', prop: 'rosary' } },
  { id: 'pajama', name: '잠옷 차림 소녀', title: '어디서 탔는지 모름', rarity: 'rare', tags: ['몽유병자'], die: [1, 4],
    text: '맨발이다. 눈을 감은 채로 대답한다.', fig: { head: 'longhair', body: 'nightgown', prop: 'pillow' } },
  { id: 'secretary', name: '사채업자 비서', title: '계약서를 든 여자', rarity: 'rare', tags: ['계약자', '도박꾼'], die: [1, 4],
    text: '서류 가방에서 도장을 꺼냈다 다시 넣는다.', fig: { head: 'bun', body: 'blazer', prop: 'folder' } },
  { id: 'guard', name: '야간 경비원', title: '30년째 같은 노선', rarity: 'epic', tags: ['야근족', '몽유병자'], die: [2, 4],
    text: '손전등을 켰다 껐다 한다. 이 역들을 다 안다고 한다.', fig: { head: 'peaked', body: 'uniformcoat', prop: 'flashlight' } },
  { id: 'oldexorcist', name: '은퇴한 무녀 할머니', title: '굿은 끊었다던', rarity: 'epic', tags: ['퇴마사', '계약자'], die: [2, 4],
    text: '보자기 꾸러미를 꼭 안고 있다. 눈이 날카롭다.', fig: { head: 'scarf', body: 'hanbok', prop: 'bundle' } },
  { id: 'ghostdriver', name: '첫차 기관사의 유령', title: '아직 퇴근 못 한', rarity: 'legend', tags: ['몽유병자', '퇴마사'], die: [2, 5],
    text: '반투명한 제복. 손목시계는 4시 59분에 멈춰 있다.', fig: { head: 'driver', body: 'longcoat', prop: 'watch' } },
  { id: 'dealer', name: '카지노 딜러', title: '셔플을 멈추지 않는', rarity: 'legend', tags: ['도박꾼', '야근족'], die: [2, 5],
    text: '나비넥타이. 손가락 사이로 칩이 굴러다닌다.', fig: { head: 'slick', body: 'waistcoat', prop: 'chips' } },
  { id: 'faceless', name: '얼굴 없는 승객', title: '계속 옆자리에 있었다', rarity: 'curse', tags: ['계약자', '몽유병자'], die: [3, 6],
    curse: { id: 'faceless', text: '전투가 시작될 때마다 정신력 -4' },
    text: '얼굴이 있어야 할 자리가 매끈하다. 그래도 웃고 있는 것 같다.', fig: { head: 'blank', body: 'hoodie', prop: 'none' } },
  { id: 'bride', name: '피 젖은 신부', title: '식장을 찾는 중', rarity: 'curse', tags: ['계약자', '도박꾼'], die: [3, 5],
    curse: { id: 'bride', text: '이 승객의 주사위로 공격하면 주인공 생명력 -1' },
    text: '드레스 끝이 젖어 있다. 반지를 낀 손이 차갑다.', fig: { head: 'veil', body: 'dress', prop: 'bouquet' } },
];

// ---- Items ------------------------------------------------------------------------------------
DATA.ITEMS = [
  { id: 'flashlight', name: '형광 손전등', rarity: 'common', text: '전투 첫 턴에 방어 +4' },
  { id: 'coffee', name: '식은 캔커피', rarity: 'common', text: '전투에서 이기면 정신력 +3' },
  { id: 'umbrella', name: '접이식 우산', rarity: 'common', text: '방어에 쓴 주사위 +1' },
  { id: 'tag', name: '분실물 꼬리표', rarity: 'common', text: '전투 후 승차권을 얻을 확률 +25%' },
  { id: 'crosskey', name: '은 십자 열쇠고리', rarity: 'rare', text: '괴이 계열 적에게 주는 피해 +2' },
  { id: 'timetable', name: '막차 시간표', rarity: 'rare', text: '전투 턴 제한 +1' },
  { id: 'lottery', name: '구겨진 복권', rarity: 'rare', text: '주사위가 그 주사위의 최댓값이면 공격 +3' },
  { id: 'pocketwatch', name: '기관사의 회중시계', rarity: 'epic', text: '매 턴 가장 낮은 주사위 하나를 한 번 다시 굴림' },
  { id: 'sealedticket', name: '봉인된 승차권', rarity: 'epic', text: '환승할 때 50% 확률로 승차권을 돌려받음' },
  { id: 'nametag', name: '피 묻은 명찰', rarity: 'epic', text: '적을 쓰러뜨릴 때마다 생명력 +3' },
  { id: 'firstlight', name: '첫차의 빛', rarity: 'legend', text: '모든 주사위 최댓값 +1' },
  { id: 'crane', name: '종이학 천 마리', rarity: 'legend', text: '쓰러질 피해를 한 번 버티고 생명력 1로 남음' },
  { id: 'mask', name: '웃는 가면', rarity: 'curse', text: '모든 주사위 +2', curse: '매 턴 시작에 정신력 -1' },
  { id: 'contract', name: '검은 계약서', rarity: 'curse', text: '적을 쓰러뜨릴 때마다 최대 생명력 +2', curse: '휴게역 회복량이 절반' },
  { id: 'doll', name: '울지 않는 인형', rarity: 'curse', text: '방어가 다음 턴까지 남음', curse: '전투가 시작될 때 정신력 -3' },
];

// ---- Enemies (4 kinds, one elite) and the boss ------------------------------------------------
// intents: each a move the enemy cycles or picks from; atk: [min, max] for its die.
DATA.ENEMIES = {
  moth: { name: '형광등 나방', kind: '괴이', hp: 9, elite: false,
    moves: [ { type: 'atk', die: [1, 4], name: '날갯가루' }, { type: 'multi', die: [1, 2], times: 2, name: '깜빡임' } ] },
  hanger: { name: '손잡이에 매달린 것', kind: '괴이', hp: 14, elite: false,
    moves: [ { type: 'atk', die: [3, 6], name: '늘어나는 팔' }, { type: 'block', die: [4, 6], name: '흔들흔들' } ] },
  billboard: { name: '속삭이는 광고판', kind: '사물', hp: 12, elite: false,
    moves: [ { type: 'san', die: [2, 4], name: '네가 원하는 것' }, { type: 'buff', amount: 1, name: '광고 송출' }, { type: 'atk', die: [1, 3], name: '깨진 화면' } ] },
  gate: { name: '개찰구 수문장', kind: '괴이', hp: 30, elite: true,
    moves: [ { type: 'atk', die: [4, 8], name: '통과 거부' }, { type: 'block', die: [6, 9], name: '차단봉' }, { type: 'multi', die: [2, 4], times: 2, name: '삑, 삑' } ] },
  conductor: { name: '검은 차장', kind: '괴이', hp: 58, elite: true, boss: true,
    moves: [ { type: 'atk', die: [5, 9], name: '검표' }, { type: 'san', die: [4, 7], name: '정신 검열' },
             { type: 'multi', die: [2, 4], times: 3, name: '막차 출발' }, { type: 'fortify', die: [8, 12], amount: 1, name: '시간표 개정' } ] },
};

// ---- Station names ----------------------------------------------------------------------------
DATA.STATIONS = ['자정', '그믐', '망각', '무연', '회색시장', '유실물센터', '검은강', '공회전', '새벽교', '미명',
  '적막', '이면', '반지하', '귀로', '흑요', '백야', '사경', '무한환승', '종점앞', '불면', '역류', '침묵',
  '안개숲', '폐선', '희미', '명멸', '잔향'];

// ---- Events -----------------------------------------------------------------------------------
// effects: hp (pct of max when pct:true), san, maxHp, ticket, item ('random'|'rare'|'curse'),
// passenger ('random'|'rare'), luck (transfer positive chance), fight ('normal'|'elite'),
// chance {p, a:[...], b:[...]}, ifTag {tag, a:[...], b:[...]}. boss: stations the boss moves
// (negative = sooner). Every real choice moves the boss.
DATA.EVENTS = {
  depart: { title: '출발', sign: '자정', text: '새벽 3시. 안내 방송이 끊긴 지 오래다. 문이 닫히고, 객차의 형광등이 한 번 깜빡인다.\n\n"이번 열차는 막차입니다. 종착역까지, 내리지 마십시오."',
    choices: [ { label: '자리에 앉는다', fx: [] } ] },
  boarding: { title: '졸고 있는 승객', text: '건너편 좌석의 누군가가 고개를 꾸벅인다. 이 열차에서 깨어 있는 사람은 드물다. 깨우면 같이 가 줄지도 모른다.',
    choices: [
      { label: '흔들어 깨운다', fx: [{ passenger: 'starter' }], boss: -1 },
      { label: '가방을 살짝 뒤진다', fx: [{ ticket: 1 }, { san: -3 }], boss: -1 },
      { label: '모른 척 지나간다', fx: [{ san: 3 }], boss: 1 } ] },
  vending: { title: '자판기의 불빛', text: '승강장 끝, 꺼진 줄 알았던 자판기에 불이 들어온다. 버튼 하나만 붉게 빛난다.',
    choices: [
      { label: '동전을 넣는다', fx: [{ hp: 25, pct: true }], boss: 1 },
      { label: '발로 찬다', fx: [{ chance: { p: 0.5, a: [{ item: 'random' }], b: [{ hp: -6 }] } }], boss: -1 },
      { label: '붉은 버튼을 누른다', fx: [{ item: 'curse' }], boss: -2 } ] },
  broadcast: { title: '안내 방송', text: '스피커에서 지직거리는 목소리. "...환승하실 승객께서는... 따뜻한 쪽으로..." 나머지는 잡음에 묻힌다.',
    choices: [
      { label: '끝까지 귀 기울인다', fx: [{ san: -4 }, { luck: 0.2 }], boss: -1 },
      { label: '이어폰을 꽂는다', fx: [{ san: 6 }], boss: 1 } ] },
  shadow: { title: '선로 위의 그림자', text: '창밖, 열차와 같은 속도로 달리는 그림자가 있다. 다음 역에서 그것이 먼저 문 앞에 서 있다.',
    choices: [
      { label: '먼저 덮친다', fx: [{ fight: 'normal' }, { item: 'rare' }], boss: -2 },
      { label: '기도한다', fx: [{ ifTag: { tag: '퇴마사', a: [{ san: 10 }], b: [{ san: 3 }] } }], boss: 1 } ] },
  lostbox: { title: '분실물 보관함', text: '잠기지 않은 보관함. 안에는 누군가 두고 내린 물건들이 이름표를 단 채 쌓여 있다.',
    choices: [
      { label: '아무거나 꺼낸다', fx: [{ chance: { p: 0.75, a: [{ item: 'random' }], b: [{ item: 'curse' }] } }], boss: -1 },
      { label: '승차권만 챙긴다', fx: [{ ticket: 1 }], boss: 1 } ] },
  mirror: { title: '창에 비친 나', text: '터널 속 어둠 때문에 창이 거울이 된다. 비친 내가 나보다 반 박자 늦게 움직인다.',
    choices: [
      { label: '똑바로 마주본다', fx: [{ maxHp: 6 }, { san: -8 }], boss: -1 },
      { label: '눈을 감는다', fx: [{ san: 5 }], boss: 1 } ] },
  broker: { title: '검은 정장의 남자', text: '"좋은 조건이 있습니다." 남자가 계약서를 내민다. 서명란 옆에 붉은 지문이 이미 찍혀 있다.',
    choices: [
      { label: '서명한다', fx: [{ item: 'curse' }, { hp: 15, pct: true }], boss: -2 },
      { label: '거절한다', fx: [{ san: -3 }], boss: -1, note: '그가 차장에게 무언가를 보고한다' } ] },
  phone: { title: '울리는 휴대폰', text: '빈 좌석 위에서 휴대폰이 울린다. 발신자 표시는 "나".',
    choices: [
      { label: '받는다', fx: [{ chance: { p: 0.5, a: [{ passenger: 'random' }], b: [{ san: -10 }] } }], boss: -1 },
      { label: '전원을 끈다', fx: [{ san: 2 }], boss: 1 } ] },
  graffiti: { title: '노선도 낙서', text: '노선도 위에 누군가 매직으로 새 노선을 그려 놓았다. 끝에 "여기로 가면 살아" 라고 적혀 있다.',
    choices: [
      { label: '따라 외운다', fx: [{ luck: 0.15 }, { san: -2 }], boss: -1 },
      { label: '지워 버린다', fx: [{ san: 4 }], boss: 2 } ] },
  sleeper: { title: '종점까지 자는 사람', text: '구석 자리의 사람이 잠꼬대를 한다. 듣다 보니 다음 역 이름들을 정확히 읊고 있다.',
    choices: [
      { label: '말을 건다', fx: [{ passenger: 'random' }], boss: -1 },
      { label: '잠꼬대를 받아 적는다', fx: [{ luck: 0.1 }, { ticket: 1 }], boss: 1 } ] },
  dice: { title: '주사위 노름판', text: '연결 통로에 쪼그려 앉은 사람들이 주사위를 던진다. "한 판? 지면 피 조금, 이기면 좋은 거."',
    choices: [
      { label: '한 판 한다', fx: [{ ifTag: { tag: '도박꾼', a: [{ chance: { p: 0.7, a: [{ item: 'rare' }], b: [{ hp: -8 }] } }], b: [{ chance: { p: 0.45, a: [{ item: 'rare' }], b: [{ hp: -8 }] } }] } }], boss: -1 },
      { label: '구경만 한다', fx: [{ san: 3 }], boss: 1 } ] },
};
// Rest stops and the interchange are events too, built by the game (they read config values).

// ---- Transfer dungeons (thin stand-in: two kinds) ---------------------------------------------
DATA.DUNGEONS = {
  fight: { name: '전투 노선', text: '불 꺼진 지선. 이 노선의 괴이들은 굶주려 있다. 대신 그들이 삼킨 것들이 남아 있다.' },
  choice: { name: '선택 노선', text: '역마다 문이 오래 열려 있는 지선. 기다리는 사람이 많다.' },
};
DATA.DUNGEON_EVENTS_GOOD = [
  { title: '따뜻한 객차', text: '이 칸만 난방이 된다. 누군가 귤을 까 두었다.',
    choices: [ { label: '쉬어 간다', fx: [{ hp: 30, pct: true }, { san: 8 }], boss: 1 },
               { label: '귤을 챙겨 바로 간다', fx: [{ item: 'rare' }], boss: -1 } ] },
  { title: '흰 장갑의 역무원', text: '"손님, 승차권 확인하겠습니다." 그런데 표를 돌려주며 한 장을 더 얹어 준다.',
    choices: [ { label: '고맙다고 한다', fx: [{ ticket: 1 }, { san: 5 }], boss: 1 },
               { label: '다음 역을 묻는다', fx: [{ luck: 0.15 }, { item: 'random' }], boss: -1 } ] },
];
DATA.DUNGEON_EVENTS_BAD = [
  { title: '닫히지 않는 문', text: '문이 열린 채로 달린다. 바람 소리 사이로 누가 이름을 부른다.',
    choices: [ { label: '문을 붙잡는다', fx: [{ hp: -6 }, { item: 'random' }], boss: -1 },
               { label: '귀를 막는다', fx: [{ san: -7 }], boss: 1 } ] },
  { title: '거꾸로 도는 시계', text: '객차의 시계들이 일제히 거꾸로 간다. 이상하게 피곤해진다.',
    choices: [ { label: '시계를 부순다', fx: [{ fight: 'normal' }], boss: -1 },
               { label: '잠깐 존다', fx: [{ san: -5 }, { hp: 15, pct: true }], boss: 2 } ] },
];
