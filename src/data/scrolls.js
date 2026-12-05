// The 100 scroll cards: magic that has nothing to do with the fielded character.
// Players build their 15-card scroll deck freely from these.
//   attack 25 · heal 15 · debuff 15 · buff 15 · utility 15 · companion 15 = 100
// Companion (동료) cards call a supporting character for a moment: an effect now,
// and some stay beside you for a few turns (동행).
// Rarity: 1 일반 · 2 희귀 · 3 영웅 · 4 전설. Values are provisional.

const dmg = (v, extra = {}) => ({ t: 'dmg', v, ...extra });
const all = (v, extra = {}) => dmg(v, { target: 'all', ...extra });
const st = (s, v, target = 'enemy') => ({ t: 'status', s, v, target });
const self = (s, v) => st(s, v, 'self');
const heal = (v) => ({ t: 'heal', v });
const san = (v) => ({ t: 'sanity', v });
const draw = (kind, v) => ({ t: 'draw', kind, v });
const will = (v) => ({ t: 'will', v });
const soul = (v) => ({ t: 'soul', v });
const comp = (turns, each) => ({ t: 'companion', turns, each });
const mind = (v, target = 'enemy') => ({ t: 'mind', v, target });

// [name, cost, rarity, effects, flavor]
const ATTACK = [
  ['불씨', 1, 1, [dmg(50)], '꺼지지 않는 불꽃의 가장 작은 조각.'],
  ['녹슨 못', 1, 1, [dmg(30, { hits: 2 })], '공장 바닥에 굴러다니던 것.'],
  ['굴뚝 연기', 1, 1, [all(30)], '한 치 앞도 보이지 않는 날.'],
  ['쇳물', 2, 1, [dmg(80)], '붉게 흐르는 왕국의 심장.'],
  ['번개 선로', 2, 1, [dmg(40, { target: 'random', hits: 3 })], '마법 철도의 남은 전류.'],
  ['가로등 섬광', 1, 1, [dmg(40), st('regret', 1)], '치익 — 해가 지면 켜진다.'],
  ['칼바람', 1, 1, [dmg(30), st('disillusion', 1)], '골목은 칼을 품는다.'],
  ['증기 폭발', 2, 2, [all(60)], '압력계 바늘이 끝까지 넘어갔다.'],
  ['강철 창', 2, 2, [dmg(100)], '마법을 불어넣은 강철.'],
  ['붉은 시장', 2, 2, [dmg(60), st('disillusion', 2)], '시장은 피 냄새를 풍긴다.'],
  ['공장의 비명', 3, 2, [all(80)], '밤낮없이 울리는 쇠소리.'],
  ['철마의 숨결', 3, 2, [dmg(160)], '대지를 가로지르는 마력.'],
  ['기적 소리', 1, 2, [dmg(40), st('fear', 2), mind(10)], '멀리서 울리는 기적.'],
  ['화약고', 3, 2, [all(50), st('disillusion', 1, 'all')], '누가 성냥을 그었다.'],
  ['피의 계산서', 0, 2, [{ t: 'selfDmg', v: 30 }, dmg(80)], '대가는 언제나 먼저 치른다.'],
  ['수은 화살', 2, 2, [dmg(70, { pierce: true })], '막아도 스며든다.'],
  ['무너진 담장', 3, 3, [dmg(120), st('despair', 2)], '들판 끝의 무너진 담장.'],
  ['검은 비', 3, 3, [all(60), st('disillusion', 1, 'all')], '굴뚝 아래로 내리는 비.'],
  ['마력 철로', 4, 3, [dmg(220)], '왕국의 이름을 대륙 끝까지.'],
  ['겨울 굴뚝', 2, 3, [dmg(50, { hits: 3 })], '수천 개의 굴뚝이 하늘을 찌른다.'],
  ['처형인의 종', 4, 3, [dmg(100, { scale: { debuffKinds: true, per: 80 } })], '종이 울릴 때마다 죄가 하나씩.'],
  ['용광로 심장', 4, 3, [all(100), st('disillusion', 2, 'all')], '공방의 심장은 쉬지 않는다.'],
  ['혁명의 불꽃', 5, 4, [all(180)], '어제의 불가능은 오늘의 일상.'],
  ['척결 칙령', 5, 4, [dmg(350)], '국왕 조지 1세의 이름으로.'],
  ['포식의 기억', 4, 4, [dmg(150), heal(80)], '30년 전의 전쟁이 남긴 것.'],
];

const HEAL = [
  ['붕대', 1, 1, [heal(60)], '단속팀 사물함에 늘 모자란 것.'],
  ['식은 커피', 0, 1, [san(8)], '서류 더미 옆의 식어 버린 커피.'],
  ['따뜻한 동전', 1, 1, [heal(40), san(5)], '처음으로 제 손으로 번 돈.'],
  ['약초 연고', 1, 1, [{ t: 'cleanse', s: 'disillusion' }, self('eclipse', 1)], '시장 약재상의 비법.'],
  ['진통제', 2, 1, [heal(100)], '아픔은 내일로 미룬다.'],
  ['야간 진료소', 2, 2, [heal(80), self('rise', 2)], '불이 꺼지지 않는 진료소.'],
  ['성공회 성수', 2, 2, [self('eclipse', 2), { t: 'cleanse' }], '신의 가호가 함께하길.'],
  ['묵직한 위로', 1, 2, [san(15)], '말없이 어깨를 두드리는 손.'],
  ['숨 고르기', 1, 2, [heal(50), self('scent', 1)], '숨을 한 번 고르고.'],
  ['응급 수혈', 3, 2, [heal(160)], '호송반이 늦지 않았다.'],
  ['오늘 밤을 버틴 자', 3, 3, [heal(120), san(15)], '내일 아침을 맞을 수 있게.'],
  ['재생의 증기', 2, 3, [self('rise', 5)], '따뜻한 증기가 상처를 감싼다.'],
  ['살 수 있는 도시', 4, 3, [heal(200), self('rise', 2)], '안전하진 않아도, 살 수는 있다.'],
  ['내일 아침', 5, 4, [{ t: 'healFull' }], '오늘 밤을 버틴 사람에게만 온다.'],
  ['해방의 날', 4, 4, [heal(150), san(40), self('eclipse', 3)], '쇠사슬 없이 걷는 길.'],
];

const DEBUFF = [
  ['쇠사슬', 1, 1, [st('regret', 2), mind(10)], '호송칸의 쇠사슬 소리.'],
  ['녹물', 1, 1, [st('despair', 2)], '강철도 결국 녹는다.'],
  ['깨진 유리', 1, 1, [st('disillusion', 2)], '창살 달린 창문의 파편.'],
  ['연기 장막', 1, 1, [st('regret', 1, 'all')], '공장 연기가 자욱한 날.'],
  ['공포의 소문', 1, 1, [st('fear', 3), mind(15)], '단속원이 제일 먼저 죽는다던데.'],
  ['기절 가스', 2, 2, [st('stun', 1)], '카이어웬트의 실패작.'],
  ['침식 표본', 2, 2, [st('disillusion', 2), mind(10)], '병 속에서 아직 꿈틀거린다.'],
  ['녹슨 족쇄', 2, 2, [st('regret', 2), st('despair', 2)], '누군가 끊고 버린 것.'],
  ['화염병', 2, 2, [st('regret', 3), mind(10)], '시장 뒷골목의 인기 상품.'],
  ['골목의 칼', 2, 2, [st('disillusion', 1, 'all')], '어둠 속 어딘가에서.'],
  ['검은 연기', 3, 3, [st('regret', 2, 'all'), st('despair', 1, 'all')], '숨 쉬는 것조차 고통이다.'],
  ['아발론의 속삭임', 3, 3, [st('fear', 5, 'all'), mind(15, 'all')], '저 아래에서 무언가 부른다.'],
  ['사슬 감옥', 4, 3, [st('stun', 2)], '움직일수록 조여 온다.'],
  ['포모르의 입김', 4, 4, [st('disillusion', 3, 'all')], '어쩌면 이미 우리 곁에.'],
  ['18년의 벽', 4, 4, [st('stun', 1, 'all'), st('despair', 2, 'all')], '제3관문은 18년째 열리지 않았다.'],
];

const BUFF = [
  ['각오', 1, 1, [self('joy', 2)], '그래도 그러려고 온 거다.'],
  ['철판', 1, 1, [self('guard', 60)], '외투 안에 덧댄 철판.'],
  ['집중', 1, 1, [self('joy', 3)], '한마디도 허투루 하지 않는다.'],
  ['단속원 배지', 1, 1, [self('guard', 40), self('scent', 1)], '황혼 제1단속팀.'],
  ['가속 태엽', 0, 1, [self('joy', 1), draw('skill', 1)], '감아 두면 언젠가 쓸모가 있다.'],
  ['강철 외투', 2, 2, [self('guard', 120)], '자동 수레에 치여도 멀쩡하다는 광고.'],
  ['분노', 2, 2, [self('joy', 5)], '나모 씨의 뜨인 눈.'],
  ['투지', 1, 2, [self('joy', 4), { t: 'selfDmg', v: 30 }], '아파도 앞으로.'],
  ['마력 회로', 2, 2, [will(1), { t: 'willNext', v: 2 }], '설계도대로라면 빨라질 것이다.'],
  ['무쇠 의지', 2, 2, [self('scent', 2), self('guard', 50)], '죽는 건 싫습니다.'],
  ['하이에나의 각오', 3, 3, [self('joy', 3), self('guard', 80)], '물러서지 않는 한, 무시당하지 않는다.'],
  ['기사의 서약', 3, 3, [self('guard', 100), self('rise', 3)], '그대에게 신의 가호가.'],
  ['정오의 태양', 3, 3, [self('joy', 5)], '해가 가장 높이 뜬 순간.'],
  ['원탁의 맹세', 4, 4, [self('joy', 5), self('guard', 150)], '이게 원탁이에요. 이제 당신도요.'],
  ['선도', 4, 4, [will(2), self('joy', 4)], '가장 먼저 어둠 아래로.'],
];

const UTILITY = [
  ['쪽지', 0, 1, [draw('scroll', 1)], '구겨진 쪽지 한 장.'],
  ['수첩', 1, 1, [draw('skill', 1), draw('scroll', 1)], '단속 수첩의 빼곡한 메모.'],
  ['기송관', 1, 1, [draw('skill', 2)], '퉁 — 통이 떨어졌다.'],
  ['예비 탄창', 0, 1, [will(1)], '하나쯤은 더 있다.'],
  ['잔돈', 0, 1, [san(3), draw('scroll', 1)], '주머니 속 묵직한 동전 몇 닢.'],
  ['정보상', 2, 2, [draw('scroll', 3)], '이 도시의 모든 소문을 판다.'],
  ['비상 계획', 2, 2, [draw('skill', 2), draw('scroll', 1)], '흩어지는 건 싫지만.'],
  ['위험수당', 1, 2, [will(2)], '목숨값이다.'],
  ['새벽 교대', 1, 2, [soul(20)], '해가 뜰 무렵의 고요.'],
  ['혼향 공명', 2, 3, [soul(40)], '누군가의 혼향이 울린다.'],
  ['지하 지도', 2, 3, [draw('skill', 3)], '제2관문까지만 그려진 지도.'],
  ['철야 근무', 3, 3, [will(3), san(-10)], '몇 년을 못 쉰 사람의 얼굴.'],
  ['도시의 맥박', 2, 3, [draw('skill', 1), draw('scroll', 1), will(1)], '오늘도 이 도시에는 사람이 산다.'],
  ['원탁 소집', 3, 4, [draw('skill', 2), draw('scroll', 2), soul(20)], '자, 멤버를 소개해야겠죠.'],
  ['성배의 조각', 4, 4, [soul(100)], '어떤 소원이든 들어준다는 잔의 파편.'],
];

const COMPANION = [
  ['나모', 2, 3, [comp(3, [dmg(40), san(3)])], '「잘 보시고, 제 뒤만 조금 봐 주세요.」'],
  ['나 조원', 2, 2, [dmg(50), comp(2, [self('guard', 40)])], '「동료가 뭐야, 친구라고 해야지.」'],
  ['가 팀장', 3, 3, [st('regret', 2), mind(10), comp(3, [draw('scroll', 1)])], '「……설명은 네가 해.」'],
  ['차장', 1, 1, [draw('skill', 1), san(5)], '「몸조심하십쇼.」'],
  ['호송반', 2, 1, [st('regret', 1), comp(2, [dmg(30)])], '패거리는 호송반에 넘긴다.'],
  ['카이어웬트 정비공', 2, 2, [self('guard', 60), comp(3, [self('guard', 30)])], '「그 장비, 저희 손을 거쳤죠.」'],
  ['카얼리온 선도대원', 2, 2, [dmg(70), comp(2, [dmg(30)])], '「남들이 망설일 때 우리는 나아간다.」'],
  ['카사르 서기관', 1, 2, [st('despair', 1), draw('scroll', 1)], '향수를 조금 더 뿌린 장부.'],
  ['시장 약재상', 1, 1, [heal(50), comp(2, [heal(30)])], '「이거 바르면 금방 낫수.」'],
  ['골목 꼬마 정보원', 0, 1, [draw('skill', 1), draw('scroll', 1)], '「동전 한 닢이면 다 알려 줄게.」'],
  ['탐색자 길잡이', 2, 2, [comp(3, [soul(10)])], '「제2관문까지는 내가 안내하지.」'],
  ['성공회 수녀', 2, 2, [{ t: 'cleanse' }, comp(3, [heal(30), san(3)])], '「신의 빛이 닿지 않는 곳에도.」'],
  ['술집 주인', 1, 1, [san(12)], '「오늘 밤은 한 잔 하고 가.」'],
  ['기송관 배달부', 1, 1, [draw('scroll', 1), will(1)], '「신고 통 왔습니다!」'],
  ['사람을 닮은 포모르', 3, 4, [all(80), comp(3, [st('disillusion', 1, 'all'), san(-3)])], '…어쩌면 이미 우리 곁에 있을지도.'],
];

const CATEGORY = {
  attack: '공격', heal: '회복', debuff: '디버프', buff: '버프', utility: '보조', companion: '동료',
};

/** Rarity labels. */
export const RARITY = { 1: '일반', 2: '희귀', 3: '영웅', 4: '전설' };
export { CATEGORY };

const groups = [
  ['attack', ATTACK], ['heal', HEAL], ['debuff', DEBUFF], ['buff', BUFF], ['utility', UTILITY], ['companion', COMPANION],
];

/** @type {{id:string, name:string, cost:number, rarity:number, category:string, effects:object[], flavor:string}[]} */
export const SCROLLS = groups.flatMap(([category, rows]) =>
  rows.map(([name, cost, rarity, effects, flavor], i) => ({
    id: `${category}_${String(i + 1).padStart(2, '0')}`,
    name, cost, rarity, category, effects, flavor,
  })));

/** Looks a scroll card up by id. */
export function getScroll(id) {
  return SCROLLS.find((c) => c.id === id);
}
