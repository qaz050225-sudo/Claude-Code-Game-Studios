// PROTOTYPE - NOT FOR PRODUCTION
// Question: 휴대폰 화면에서 촘촘한 세계지도와 프로빈스 운영, 전선 전쟁을 끊김 없이 실시간으로 즐길 수 있을까?
// Date: 2026-12-05
// 사건. 역사 사건(date)과 가상 사건(mtth: 평균 몇 달에 한 번)이 섞여 있다.
//  who: 받는 나라 id 또는 목록, 'ALL'. cond(g, n): 받을 조건. date: [해, 달] 그날 이후 한 번.
//  opts: 1~4개. t: 지도자 말투의 선택지 · hist: 실제 역사의 선택 (현실 난이도 AI는 이것을 고른다)
//  ai: 성향별 끌림 {agg 호전, bld 내정, stb 안정, dip 외교} · fx(g, n, ctx): 결과 · tip: 결과 요약
//  g.chain(id, 나라들, ctx): 다른 나라에 이어지는 사건을 띄운다 (플레이어 나라라면 플레이어가 휘말린다).
// box: [경도1, 위도1, 경도2, 위도2] 영역.
(function () {
const B = {
  louisiana: [[-104, 29, -89.2, 49.5]], mexico: [[-118, 14, -86, 42]], gcol: [[-82, -5, -59, 13]], peru: [[-82, -19, -67, -1.5]],
  arg: [[-70, -56, -53, -21.5]], chile: [[-76, -56, -68.5, -17.5]], brazil: [[-75, -34, -34, 5.5]], greece: [[19.5, 35, 26.5, 39.8]],
  egypt: [[24, 21, 36, 32]], serbia: [[18.8, 42.2, 23, 45.2]], romania: [[22, 43.6, 30, 48.3]], bulgaria: [[22.3, 41.2, 29, 44.3]],
  haiti: [[-74.6, 17.5, -71.6, 20.2]], csa: [[-107, 24, -75.5, 36.6]], florida: [[-88, 24, -79, 31.1]], ireland: [[-11, 51.3, -5.3, 55.5]],
  singapore: [[101, -1, 105, 3]], algeria: [[-2, 32, 9, 37.5]], alaska: [[-170, 51, -129, 72]], cuba: [[-85, 17, -64, 24]],
  philippines: [[116, 4, 127, 21]], korea: [[124, 33, 131, 43.2]], taiwan: [[119.5, 21.8, 122.2, 25.4]], manchuria_s: [[120, 38.5, 123.5, 41.5]],
};
const BIG = ['FRA', 'GBR', 'AUS', 'PRU', 'RUS', 'OTT', 'ESP'];
const EUROPE = ['FRA', 'GBR', 'ESP', 'POR', 'AUS', 'PRU', 'RUS', 'OTT', 'SWE', 'DEN', 'NED', 'SUI', 'BAV', 'SAX', 'HAN', 'WUR', 'BAD', 'HES', 'SAR', 'CIS', 'TUS', 'PAP', 'NAP'];
const GERMANS = ['BAV', 'SAX', 'HAN', 'WUR', 'BAD', 'HES'];
const ITALIANS = ['CIS', 'TUS', 'PAP', 'NAP'];

const E = [
  // ===================== 첫 사건 (모든 나라) =====================
  { id: 'dawn', title: '새로운 세기의 여명', who: 'ALL', date: [1800, 2],
    text: (g, n) => `1800년, 새 세기가 밝았습니다. 대신들이 어전에 모여 ${g.nm(n)}의 앞날을 여쭙니다. 국고를 채울지, 군기를 다잡을지, 이웃과 손을 잡을지 정하셔야 합니다.`,
    opts: [
      { t: '나라의 근본은 곳간이로다. 세금을 바로 거두어 국고를 채우라.', ai: { bld: 3, stb: 2 }, tip: '금화 + 월 수입 4개월분', fx: (g, n) => g.gold(n, g.income(n) * 4) },
      { t: '칼을 녹슬게 두지 않으리라. 전군을 사열하고 군기를 세우라!', ai: { agg: 3 }, tip: '전군 사기 최대 · 위상 +5', fx: (g, n) => { g.moraleAll(n, 1); g.prestige(n, 5); } },
      { t: '이웃과의 우의가 곧 방패로다. 사절단을 사방에 보내라.', ai: { dip: 3, stb: 1 }, tip: '모든 이웃과 관계 +20', fx: (g, n) => g.neighbors(n).forEach(m => g.rel(n, m, 20)) },
    ] },

  // ===================== 나폴레옹 시대 =====================
  { id: 'alps', title: '알프스를 넘을 것인가', who: 'FRA', date: [1800, 4], cond: (g) => g.exists('AUS') && !g.atWar('FRA', 'AUS'),
    text: () => '제1통령의 막사. 오스트리아군이 이탈리아 북부에 버티고 있습니다. 대군을 이끌고 눈 덮인 알프스를 넘는다면 적의 허를 찌를 수 있을 것입니다.',
    opts: [
      { t: '불가능이란 프랑스어가 아니다! 알프스를 넘어 오스트리아를 쳐라!', hist: true, ai: { agg: 4, stb: 1 }, tip: '오스트리아에 선전포고 · 위상 +10', fx: (g, n) => { g.prestige(n, 10); g.war(n, 'AUS', '알프스 원정'); } },
      { t: '프랑스는 지쳤도다. 빈에 화친의 서한을 보내라.', ai: { bld: 3, dip: 3, stb: 2 }, tip: '오스트리아와 관계 +40 · 위상 −10', fx: (g, n) => { g.rel(n, 'AUS', 40); g.prestige(n, -10); } },
    ] },
  { id: 'ildefonso', title: '산일데폰소 밀약', who: 'ESP', date: [1800, 10], cond: (g) => g.exists('FRA') && g.ownsIn('ESP', B.louisiana),
    text: () => '프랑스 공화국의 밀사가 마드리드에 왔습니다. 루이지애나를 넘겨주면 이탈리아의 왕관 하나를 왕가에 약속하겠다고 합니다.',
    opts: [
      { t: '저 황무지가 무슨 소용이랴. 루이지애나를 프랑스에 넘기노라.', hist: true, ai: { dip: 3, stb: 2 }, tip: '루이지애나를 프랑스에 넘김 · 프랑스와 관계 +40 · 위상 +5', fx: (g, n) => { g.transfer(n, 'FRA', B.louisiana); g.rel(n, 'FRA', 40); g.prestige(n, 5); } },
      { t: '에스파냐의 땅은 한 치도 내줄 수 없도다!', ai: { agg: 2, stb: 2, bld: 1 }, tip: '프랑스와 관계 −40', fx: (g, n) => g.rel(n, 'FRA', -40) },
    ] },
  { id: 'union1801', title: '연합법', who: 'GBR', date: [1801, 1],
    text: () => '아일랜드 의회가 스스로를 해산하고 그레이트브리튼과 하나가 되는 법안이 올라왔습니다. 가톨릭 해방 약속 없이는 아일랜드의 민심이 들끓을 것입니다.',
    opts: [
      { t: '두 왕국을 하나로 묶으라. 연합왕국을 선포하노라!', hist: true, ai: { stb: 3, agg: 1 }, tip: '위상 +8 · 안정도 −5', fx: (g, n) => { g.prestige(n, 8); g.stab(n, -5); } },
      { t: '가톨릭 해방을 함께 약속하여 민심을 얻으라.', ai: { dip: 3, bld: 2 }, tip: '안정도 +8 · 금화 −20', fx: (g, n) => { g.stab(n, 8); g.gold(n, -20); } },
    ] },
  { id: 'paul', title: '미하일롭스키 궁의 밤', who: 'RUS', date: [1801, 3],
    text: () => '차르 파벨 1세의 변덕에 지친 근위 장교들이 궁으로 몰려들었다는 급보입니다. 황태자 알렉산드르가 결단을 기다립니다.',
    opts: [
      { t: '하늘의 뜻이로다. 짐 알렉산드르가 제위를 잇노라.', hist: true, ai: { stb: 2, dip: 2, agg: 1 }, tip: '안정도 +10 · 영국과 관계 +30', fx: (g, n) => { g.stab(n, 10); g.rel(n, 'GBR', 30); } },
      { t: '반역자들을 모조리 잡아들이라!', ai: { agg: 3 }, tip: '안정도 −10 · 위상 +5', fx: (g, n) => { g.stab(n, -10); g.prestige(n, 5); } },
    ] },
  { id: 'amiens', title: '아미앵 화약', who: 'GBR', date: [1802, 3], cond: (g) => g.atWar('GBR', 'FRA'),
    text: () => '10년 가까운 전쟁에 국채가 산더미입니다. 프랑스가 아미앵에서 강화를 맺자고 제의해 왔습니다.',
    opts: [
      { t: '잠시 숨을 고르자. 프랑스와 강화를 맺노라.', hist: true, ai: { bld: 3, dip: 3, stb: 2 }, tip: '프랑스와 백지 강화', fx: (g, n) => g.peace(n, 'FRA') },
      { t: '저 코르시카 사내를 믿을 수 없도다. 싸움을 계속하라!', ai: { agg: 3 }, tip: '위상 +5', fx: (g, n) => g.prestige(n, 5) },
    ] },
  { id: 'haiti', title: '생도맹그의 봉기', who: 'FRA', date: [1802, 1], cond: (g) => g.ownsIn('FRA', B.haiti),
    text: () => '투생 루베르튀르가 생도맹그의 헌법을 스스로 반포했습니다. 노예였던 이들이 총을 들고 섬을 다스리고 있습니다.',
    opts: [
      { t: '르클레르의 원정군을 보내 섬을 되찾으라!', hist: true, ai: { agg: 3, stb: 1 }, tip: '아이티가 독립하고 프랑스와 전쟁', fx: (g, n) => { g.release('HAI', n, B.haiti); g.war(n, 'HAI', '생도맹그 원정'); } },
      { t: '그들의 자유를 인정하고 교역의 길을 열라.', ai: { dip: 3, bld: 2 }, tip: '아이티가 평화롭게 독립 · 위상 −5 · 금화 +20', fx: (g, n) => { g.release('HAI', n, B.haiti); g.rel(n, 'HAI', 50); g.trade(n, 'HAI', true); g.prestige(n, -5); g.gold(n, 20); } },
    ] },
  { id: 'louisiana_sale', title: '루이지애나를 팔 것인가', who: 'FRA', date: [1803, 4], cond: (g) => g.ownsIn('FRA', B.louisiana) && g.exists('USA'),
    text: () => '대서양 건너 루이지애나는 지키기엔 너무 멉니다. 미국 공사가 뉴올리언스를 사고 싶다고 하자, 재무장관은 차라리 전부를 팔자고 아룁니다.',
    opts: [
      { t: '전쟁에는 돈이 필요하다. 미국에 통째로 팔겠노라.', hist: true, ai: { dip: 3, bld: 2, agg: 1 }, tip: '미국에 매각 제안 (미국이 받으면 금화 +150)', fx: (g, n) => g.chain('louisiana_buy', ['USA'], { from: n }) },
      { t: '신대륙의 프랑스 제국을 포기하지 않으리라.', ai: { agg: 2, stb: 2 }, tip: '위상 +5', fx: (g, n) => g.prestige(n, 5) },
    ] },
  { id: 'louisiana_buy', title: '루이지애나 매입 제안', chained: true,
    text: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '이/가')} 미시시피 서쪽의 광대한 루이지애나를 금화 150에 넘기겠다고 합니다. 나라가 두 배로 커질 것입니다.`,
    opts: [
      { t: '이런 행운이 또 있으랴! 당장 사들이라.', hist: true, ai: { bld: 3, agg: 2, dip: 2 }, tip: '금화 −150 · 루이지애나 획득', fx: (g, n, c) => { g.gold(n, -150); g.gold(c.from, 150); g.transfer(c.from, n, B.louisiana); g.rel(n, c.from, 30); } },
      { t: '헌법에 땅을 사라는 말은 없도다. 사양하노라.', ai: { stb: 3 }, tip: '아무 일도 없음', fx: () => {} },
    ] },
  { id: 'emperor', title: '황제의 관', who: 'FRA', date: [1804, 12], cond: (g) => g.exists('FRA'),
    text: () => '노트르담 대성당에 교황이 와 있습니다. 원로원은 제1통령에게 세습 황제의 관을 바치기로 의결했습니다.',
    opts: [
      { t: '관은 짐이 스스로 쓰노라. 프랑스 제국을 선포하라!', hist: true, ai: { agg: 4, stb: 1 }, tip: '위상 +20 · 안정도 +5 · 의회가 힘을 잃음', fx: (g, n) => { g.prestige(n, 20); g.stab(n, 5); g.parl(n, false); g.rename(n, '프랑스 제국'); } },
      { t: '공화국은 한 사람의 것이 아니로다. 관을 물리라.', ai: { dip: 3, bld: 2, stb: 2 }, tip: '안정도 +10 · 위상 +5', fx: (g, n) => { g.stab(n, 10); g.prestige(n, 5); } },
    ] },
  { id: 'hre_end', title: '신성 로마 제국의 황혼', who: 'AUS', date: [1806, 8],
    text: () => '라인 동맹이 생겨나며 독일 제후들이 하나둘 등을 돌렸습니다. 천 년 묵은 신성 로마 제국의 관을 어찌하시겠습니까.',
    opts: [
      { t: '이름뿐인 제국이로다. 관을 내려놓고 오스트리아 황제로 남으리라.', hist: true, ai: { stb: 3, bld: 2 }, tip: '안정도 +5 · 위상 −5', fx: (g, n) => { g.stab(n, 5); g.prestige(n, -5); } },
      { t: '독일의 제후들이여, 다시 빈의 깃발 아래 모이라!', ai: { agg: 3, dip: 2 }, tip: '독일 소국들과 관계 +25 · 프랑스와 관계 −30', fx: (g, n) => { GERMANS.forEach(m => g.rel(n, m, 25)); g.rel(n, 'FRA', -30); } },
    ] },
  { id: 'blockade', title: '대륙 봉쇄령', who: 'FRA', date: [1806, 11], cond: (g) => g.exists('GBR') && g.relation('FRA', 'GBR') < 20,
    text: () => '바다에서는 영국을 이길 수 없습니다. 대륙의 모든 항구를 영국 상선에 닫아 저 장사꾼의 나라를 굶겨야 한다는 진언이 올라왔습니다.',
    opts: [
      { t: '유럽의 모든 항구를 영국에 닫노라! 동맹국들도 따르게 하라.', hist: true, ai: { agg: 4, stb: 1 }, tip: '영국과 무역 단절 · 유럽 각국이 동참할지 정한다', fx: (g, n) => { g.trade(n, 'GBR', false); g.rel(n, 'GBR', -30); g.chain('blockade_join', EUROPE.filter(m => m !== n && m !== 'GBR'), { from: n }); } },
      { t: '장사꾼과는 장사로 겨루리라. 봉쇄는 거두라.', ai: { bld: 3, dip: 3 }, tip: '금화 +30', fx: (g, n) => g.gold(n, 30) },
    ] },
  { id: 'blockade_join', title: '봉쇄에 동참하라는 압박', chained: true,
    text: (g, n, c) => `${g.nm(c.from)}의 사절이 영국 상선에 항구를 닫으라고 요구합니다. 따르지 않으면 적으로 여기겠다는 뜻이 분명합니다.`,
    opts: [
      { t: '거스를 수 없는 바람이로다. 영국과의 통상을 끊으라.', hist: true, ai: { stb: 3, agg: 1 }, tip: (g, n, c) => `영국과 무역 단절 · ${g.nm(c.from)} 관계 +25 · 영국 관계 −25`, fx: (g, n, c) => { g.trade(n, 'GBR', false); g.rel(n, c.from, 25); g.rel(n, 'GBR', -25); } },
      { t: '우리 항구는 우리가 정하노라. 요구를 물리치라!', ai: { agg: 2, dip: 1, bld: 2 }, tip: (g, n, c) => `${g.nm(c.from)} 관계 −40 · 영국 관계 +30`, fx: (g, n, c) => { g.rel(n, c.from, -40); g.rel(n, 'GBR', 30); } },
    ] },
  { id: 'tilsit', title: '니멘 강의 뗏목', who: 'RUS', date: [1807, 6], cond: (g) => g.atWar('RUS', 'FRA'),
    text: () => '프리틀란트에서 패한 뒤, 니멘 강 한가운데 띄운 뗏목에서 프랑스 황제가 회담을 청해 왔습니다.',
    opts: [
      { t: '유럽을 둘로 나누어 다스리자. 프랑스와 손을 잡노라.', hist: true, ai: { dip: 3, stb: 2 }, tip: '프랑스와 강화 · 관계 +40', fx: (g, n) => { g.peace(n, 'FRA'); g.rel(n, 'FRA', 40); } },
      { t: '러시아의 겨울이 저들을 삼키리라. 결코 무릎 꿇지 않는다!', ai: { agg: 3, stb: 1 }, tip: '전군 사기 회복 · 위상 +5', fx: (g, n) => { g.moraleAll(n, 1); g.prestige(n, 5); } },
    ] },
  { id: 'bayonne', title: '바욘의 퇴위', who: 'ESP', date: [1808, 5], cond: (g) => g.exists('FRA') && g.relation('ESP', 'FRA') > -30,
    text: () => '프랑스 황제가 국왕 부자를 바욘으로 불러 왕관을 내놓게 했습니다. 마드리드 시민들이 5월 2일 맨손으로 프랑스군에 달려들었습니다.',
    opts: [
      { t: '에스파냐는 결코 굴하지 않으리라! 온 백성이 일어나 싸우라!', hist: true, ai: { agg: 3, stb: 2 }, tip: '프랑스에 선전포고 · 징병 전시 수준', fx: (g, n) => { g.war(n, 'FRA', '반도 전쟁'); g.stab(n, 5); } },
      { t: '피를 흘려 무엇하랴. 새 왕을 받아들이노라.', ai: { dip: 2, bld: 2 }, tip: '프랑스와 관계 +40 · 안정도 −20 · 위상 −15', fx: (g, n) => { g.rel(n, 'FRA', 40); g.stab(n, -20); g.prestige(n, -15); } },
    ] },
  { id: 'muhammad_ali', title: '카이로의 알바니아 사령관', who: 'OTT', date: [1805, 6], cond: (g) => g.ownsIn('OTT', B.egypt),
    text: () => '카이로의 울라마와 시민들이 알바니아 출신 장군 무함마드 알리를 이집트 총독으로 추대했습니다. 그는 술탄의 신하를 자처하지만 자기 군대를 기르고 있습니다.',
    opts: [
      { t: '술탄의 칙령으로 그를 총독에 봉하라. 충성만 하면 되노라.', hist: true, ai: { stb: 2, dip: 2 }, tip: '이집트가 사실상 독립 (이집트 생성) · 관계 +30', fx: (g, n) => { g.release('EGY', n, B.egypt); g.rel(n, 'EGY', 30); } },
      { t: '건방진 자로다. 군대를 보내 끌어내리라!', ai: { agg: 3 }, tip: '이집트 독립과 함께 전쟁', fx: (g, n) => { g.release('EGY', n, B.egypt); g.war(n, 'EGY', '이집트 평정'); } },
      { t: '돈으로 달래라. 공물을 깎아 주고 충성을 사라.', ai: { bld: 2, dip: 2 }, tip: '금화 −40 · 안정도 +5', fx: (g, n) => { g.gold(n, -40); g.stab(n, 5); } },
    ] },
  { id: 'russia1812', title: '러시아 원정', who: 'FRA', date: [1812, 6], cond: (g) => g.exists('RUS') && !g.atWar('FRA', 'RUS') && g.relation('FRA', 'RUS') < 40,
    text: () => '러시아가 대륙 봉쇄를 깨고 영국 배를 받아들이고 있습니다. 60만 대군이 니멘 강변에 모였습니다.',
    opts: [
      { t: '한 번의 전투로 차르를 굴복시키리라. 니멘 강을 건너라!', hist: true, ai: { agg: 4 }, tip: '러시아에 선전포고', fx: (g, n) => g.war(n, 'RUS', '러시아 원정') },
      { t: '눈 덮인 초원은 무덤이 될 것이다. 원정을 거두라.', ai: { stb: 3, bld: 2, dip: 2 }, tip: '안정도 +5', fx: (g, n) => g.stab(n, 5) },
    ] },
  { id: 'war1812', title: '강제 징발과 서부의 꿈', who: 'USA', date: [1812, 6], cond: (g) => g.exists('GBR') && !g.atWar('USA', 'GBR'),
    text: () => '영국 해군이 미국 선원을 강제로 끌고 가고, 서부의 원주민을 부추긴다는 분노가 들끓습니다. 매파 의원들이 캐나다를 치자고 외칩니다.',
    opts: [
      { t: '자유로운 바다와 선원의 권리를 위하여, 영국에 선전포고하라!', hist: true, ai: { agg: 4, stb: 1 }, tip: '영국에 선전포고', fx: (g, n) => g.war(n, 'GBR', '1812년 전쟁') },
      { t: '전쟁은 공화국을 망칠 것이다. 협상으로 풀라.', ai: { bld: 3, dip: 3, stb: 2 }, tip: '영국과 관계 +20 · 안정도 −5', fx: (g, n) => { g.rel(n, 'GBR', 20); g.stab(n, -5); } },
    ] },
  { id: 'vienna', title: '빈 회의', who: BIG, date: [1815, 2], cond: (g, n) => n !== 'FRA' || g.relationMax('FRA') < 50,
    text: (g, n) => `빈에서 열강의 대표들이 춤추고 흥정합니다. 혁명과 전쟁으로 뒤흔들린 유럽의 질서를 새로 짜야 합니다. ${g.nm(n)}의 대표는 무엇을 내세워야 하겠습니까.`,
    opts: [
      { t: '세력 균형이야말로 평화의 열쇠로다. 열강과 두루 손을 잡으라.', hist: true, ai: { dip: 4, stb: 2 }, tip: '열강과 관계 +20 · 위상 +5', fx: (g, n) => { BIG.forEach(m => m !== n && g.rel(n, m, 20)); g.prestige(n, 5); } },
      { t: '피 흘린 만큼 받아 내리라. 보상을 강하게 요구하라!', ai: { agg: 3 }, tip: '위상 +12 · 열강과 관계 −15', fx: (g, n) => { g.prestige(n, 12); BIG.forEach(m => m !== n && g.rel(n, m, -15)); } },
      { t: '왕좌와 제단을 지키는 신성한 동맹을 맺으라.', ai: { stb: 4 }, tip: '러시아·오스트리아·프로이센과 동맹', fx: (g, n) => ['RUS', 'AUS', 'PRU'].forEach(m => m !== n && g.ally(n, m)) },
    ] },

  // ===================== 아메리카의 독립 =====================
  { id: 'hidalgo', title: '돌로레스의 외침', who: 'ESP', date: [1810, 9], cond: (g) => g.ownsIn('ESP', B.mexico),
    text: () => '누에바에스파냐의 시골 신부 이달고가 종을 울리며 외쳤습니다. "과달루페의 성모 만세! 나쁜 정부를 타도하라!" 수만의 농민이 그를 따릅니다.',
    opts: [
      { t: '반역자들을 진압하라! 누에바에스파냐는 왕의 땅이로다!', hist: true, ai: { agg: 3, stb: 2 }, tip: '멕시코 독립 · 멕시코와 전쟁', fx: (g, n) => { g.release('MEX', n, B.mexico); g.war(n, 'MEX', '멕시코 독립 전쟁'); } },
      { t: '자치를 허하여 피를 아끼라.', ai: { dip: 3, bld: 2 }, tip: '멕시코가 평화롭게 독립 · 위상 −10 · 관계 +40', fx: (g, n) => { g.release('MEX', n, B.mexico); g.rel(n, 'MEX', 40); g.prestige(n, -10); } },
    ] },
  { id: 'bolivar', title: '해방자 볼리바르', who: 'ESP', date: [1813, 6], cond: (g) => g.ownsIn('ESP', B.gcol),
    text: () => '시몬 볼리바르가 "죽음을 무릅쓴 전쟁"을 선언하고 베네수엘라와 누에바그라나다에서 왕당군을 몰아내고 있습니다.',
    opts: [
      { t: '모리요 장군의 원정군을 보내라! 반란을 뿌리 뽑으리라!', hist: true, ai: { agg: 3, stb: 2 }, tip: '그란콜롬비아 독립 · 전쟁', fx: (g, n) => { g.release('GCO', n, B.gcol); g.war(n, 'GCO', '남미 독립 전쟁'); } },
      { t: '바다 건너의 땅을 언제까지 붙들 수 있으랴. 놓아주라.', ai: { dip: 3, bld: 3 }, tip: '그란콜롬비아 평화 독립 · 위상 −10', fx: (g, n) => { g.release('GCO', n, B.gcol); g.prestige(n, -10); g.rel(n, 'GCO', 30); } },
    ] },
  { id: 'plata', title: '5월 혁명의 불씨', who: 'ESP', date: [1816, 7], cond: (g) => g.ownsIn('ESP', B.arg),
    text: () => '투쿠만에 모인 대표들이 리오데라플라타 연합주의 독립을 선언했습니다. 산마르틴이 안데스를 넘을 준비를 합니다.',
    opts: [
      { t: '왕의 군대로 부에노스아이레스를 되찾으라!', hist: true, ai: { agg: 3, stb: 2 }, tip: '리오데라플라타·칠레 독립 · 전쟁', fx: (g, n) => { g.release('ARG', n, B.arg); g.release('CHL', n, B.chile); g.war(n, 'ARG', '라플라타 독립 전쟁'); } },
      { t: '남쪽 끝의 땅에 더는 피를 쏟지 않으리라.', ai: { dip: 3, bld: 3 }, tip: '리오데라플라타·칠레 평화 독립', fx: (g, n) => { g.release('ARG', n, B.arg); g.release('CHL', n, B.chile); g.prestige(n, -10); } },
    ] },
  { id: 'peru', title: '리마의 마지막 부왕', who: 'ESP', date: [1821, 7], cond: (g) => g.ownsIn('ESP', B.peru),
    text: () => '산마르틴이 리마에 입성해 페루의 독립을 선포했습니다. 부왕은 고원으로 물러났습니다.',
    opts: [
      { t: '페루는 제국의 심장이로다. 끝까지 싸우라!', hist: true, ai: { agg: 3, stb: 2 }, tip: '페루 독립 · 전쟁', fx: (g, n) => { g.release('PEU', n, B.peru); g.war(n, 'PEU', '페루 독립 전쟁'); } },
      { t: '운명을 받아들이노라. 페루를 놓아주라.', ai: { dip: 3, bld: 3 }, tip: '페루 평화 독립', fx: (g, n) => { g.release('PEU', n, B.peru); g.rel(n, 'PEU', 30); } },
    ] },
  { id: 'ipiranga', title: '이피랑가의 외침', who: 'POR', date: [1822, 9], cond: (g) => g.ownsIn('POR', B.brazil),
    text: () => '리스본 의회가 브라질을 다시 식민지로 되돌리려 하자, 섭정 왕자 페드루가 칼을 뽑아 들었습니다. "독립이 아니면 죽음을!"',
    opts: [
      { t: '아들이라 해도 반역은 반역이로다. 함대를 보내라!', ai: { agg: 3 }, tip: '브라질 독립 · 전쟁', fx: (g, n) => { g.release('BRA', n, B.brazil); g.war(n, 'BRA', '브라질 독립 전쟁'); } },
      { t: '브라가사 왕가가 두 나라를 다스리면 되리라. 독립을 인정하노라.', hist: true, ai: { dip: 3, stb: 2, bld: 2 }, tip: '브라질 평화 독립 · 금화 +40 (배상)', fx: (g, n) => { g.release('BRA', n, B.brazil); g.gold(n, 40); g.rel(n, 'BRA', 50); } },
    ] },
  { id: 'monroe', title: '먼로 독트린', who: 'USA', date: [1823, 12],
    text: () => '유럽의 신성 동맹이 신대륙의 혁명을 짓밟으려 한다는 소문이 돕니다. 대통령은 의회 연설에서 미국의 원칙을 밝히려 합니다.',
    opts: [
      { t: '아메리카는 아메리카인의 것이로다. 유럽은 손을 떼라!', hist: true, ai: { agg: 2, stb: 2, dip: 1 }, tip: '위상 +12 · 유럽 열강과 관계 −10', fx: (g, n) => { g.prestige(n, 12); BIG.forEach(m => g.rel(n, m, -10)); } },
      { t: '구대륙과 다툴 때가 아니로다. 침묵하라.', ai: { bld: 3 }, tip: '안정도 +5', fx: (g, n) => g.stab(n, 5) },
    ] },

  // ===================== 1820~1840 =====================
  { id: 'greek', title: '그리스 독립 전쟁', who: 'OTT', date: [1821, 3], cond: (g) => g.ownsIn('OTT', B.greece),
    text: () => '모레아의 주교가 십자가 깃발을 들어 올렸습니다. 그리스인들이 오스만의 지배에 맞서 봉기했습니다.',
    opts: [
      { t: '이집트군까지 불러 반란을 짓밟으라!', hist: true, ai: { agg: 3, stb: 2 }, tip: '그리스 독립 · 전쟁 · 열강이 그리스 편에 설지 정한다', fx: (g, n) => { g.release('GRE', n, B.greece); g.war(n, 'GRE', '그리스 독립 전쟁'); g.chain('philhellene', ['GBR', 'FRA', 'RUS'], { from: n }); } },
      { t: '자치를 허하고 공물을 받으면 그만이로다.', ai: { dip: 3, bld: 2 }, tip: '그리스 평화 독립 · 위상 −10', fx: (g, n) => { g.release('GRE', n, B.greece); g.prestige(n, -10); } },
    ] },
  { id: 'philhellene', title: '그리스를 도울 것인가', chained: true, cond: (g, n, c) => g.atWar(c.from, 'GRE'),
    text: (g, n, c) => `${g.nm(c.from)}의 군대가 그리스의 마을들을 불태운다는 소식에 유럽의 여론이 들끓습니다. 바이런 경 같은 지원자들도 바다를 건넜습니다.`,
    opts: [
      { t: '고대 문명의 후예를 저버릴 수 없도다. 그리스 편에 서라!', hist: true, ai: { agg: 3, dip: 2 }, tip: (g, n, c) => `${g.nm(c.from)}에 선전포고 · 위상 +8`, fx: (g, n, c) => { g.joinWar(n, 'GRE', c.from); g.prestige(n, 8); } },
      { t: '남의 나라 일에 끼어들 까닭이 없도다.', ai: { stb: 3, bld: 2 }, tip: '아무 일도 없음', fx: () => {} },
    ] },
  { id: 'decembrist', title: '원로원 광장의 12월', who: 'RUS', date: [1825, 12],
    text: () => '새 차르가 즉위하는 날, 개혁을 꿈꾸는 장교들이 군대를 이끌고 원로원 광장에 섰습니다. "헌법을!"이라는 함성이 울립니다.',
    opts: [
      { t: '대포를 쏘라. 반역은 용서하지 않노라!', hist: true, ai: { agg: 2, stb: 3 }, tip: '안정도 +5 · 연구 속도 −10% (10년)', fx: (g, n) => { g.stab(n, 5); g.bonus(n, 'res', -0.1, 120); } },
      { t: '그들의 말에도 일리가 있도다. 헌법을 약속하노라.', ai: { dip: 3, bld: 2 }, tip: '의회 설립 · 안정도 −10', fx: (g, n) => { g.parl(n, true); g.stab(n, -10); } },
    ] },
  { id: 'july1830', title: '영광의 3일', who: 'FRA', date: [1830, 7],
    text: () => '국왕이 언론을 묶고 의회를 해산하는 칙령을 내리자, 파리 시민들이 바리케이드를 쌓았습니다. 삼색기가 다시 휘날립니다.',
    opts: [
      { t: '시민의 왕을 세우고 헌장을 지키겠노라.', hist: true, ai: { dip: 3, bld: 2, stb: 1 }, tip: '의회 설립 · 안정도 +5', fx: (g, n) => { g.parl(n, true); g.stab(n, 5); } },
      { t: '군대를 풀어 폭도를 쓸어버리라!', ai: { agg: 3, stb: 1 }, tip: '안정도 −15 · 위상 +5', fx: (g, n) => { g.stab(n, -15); g.prestige(n, 5); } },
    ] },
  { id: 'algiers', title: '파리채 사건', who: 'FRA', date: [1830, 5], cond: (g) => g.exists('ALG') && !g.atWar('FRA', 'ALG'),
    text: () => '알제의 태수가 프랑스 영사를 파리채로 때렸다는 모욕이 3년째 풀리지 않았습니다. 해군은 알제를 칠 준비를 마쳤습니다.',
    opts: [
      { t: '프랑스의 명예를 더럽힌 대가를 치르게 하라! 알제로 출항하라!', hist: true, ai: { agg: 4, stb: 1 }, tip: '알제에 선전포고', fx: (g, n) => g.war(n, 'ALG', '알제 원정') },
      { t: '사과를 받아내는 것으로 족하다.', ai: { dip: 3, bld: 2 }, tip: '위상 −3 · 알제와 관계 +20', fx: (g, n) => { g.prestige(n, -3); g.rel(n, 'ALG', 20); } },
    ] },
  { id: 'reform1832', title: '선거법 개정안', who: 'GBR', date: [1832, 3],
    text: () => '맨체스터와 버밍엄 같은 공업 도시에는 의원이 한 명도 없는데, 사람 하나 살지 않는 "부패 선거구"는 의원을 둘이나 뽑습니다. 개정안이 상원에 올라왔습니다.',
    opts: [
      { t: '새 시대의 도시들에 목소리를 주라. 개정안을 통과시키라.', hist: true, ai: { dip: 3, bld: 3 }, tip: '안정도 +8 · 연구 +5% (영구)', fx: (g, n) => { g.stab(n, 8); g.bonus(n, 'res', 0.05, 9999); } },
      { t: '옛 질서를 흔들 수 없도다. 부결하라.', ai: { stb: 3, agg: 1 }, tip: '안정도 −10', fx: (g, n) => g.stab(n, -10) },
    ] },
  { id: 'opium_ban', title: '아편을 불태우라', who: 'CHN', date: [1839, 3], cond: (g) => g.exists('GBR'),
    text: () => '광저우에 흘러든 아편이 백성을 병들게 하고 은이 나라 밖으로 빠져나갑니다. 흠차대신 임칙서가 영국 상인의 아편을 몰수하겠다고 상주했습니다.',
    opts: [
      { t: '오랑캐의 독을 바다에 쏟아 버리라! 아편을 금하노라!', hist: true, ai: { agg: 2, stb: 3 }, tip: '안정도 +10 · 영국과 관계 −50 · 영국이 전쟁을 정한다', fx: (g, n) => { g.stab(n, 10); g.rel(n, 'GBR', -50); g.trade(n, 'GBR', false); g.chain('opium_war', ['GBR'], { from: n }); } },
      { t: '세금을 매겨 거래를 다스리면 되리라.', ai: { bld: 3, dip: 2 }, tip: '금화 +40 · 안정도 −15', fx: (g, n) => { g.gold(n, 40); g.stab(n, -15); } },
    ] },
  { id: 'opium_war', title: '광저우의 몰수', chained: true,
    text: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '이/가')} 우리 상인들의 아편 2만 상자를 몰수해 바다에 쏟았습니다. 상인들은 배상과 함대 파견을 요구합니다.`,
    opts: [
      { t: '자유 무역을 막는 자는 대포로 깨우치리라. 함대를 보내라!', hist: true, ai: { agg: 4, dip: 1 }, tip: (g, n, c) => `${g.nm(c.from)}에 선전포고`, fx: (g, n, c) => g.war(n, c.from, '아편 전쟁') },
      { t: '독을 파는 장사를 위해 싸울 수는 없도다.', ai: { stb: 2, bld: 2 }, tip: '위상 −5 · 안정도 +5', fx: (g, n) => { g.prestige(n, -5); g.stab(n, 5); } },
    ] },
  { id: 'singapore', title: '해협의 작은 섬', who: 'GBR', date: [1819, 2],
    text: () => '래플스 경이 말라카 해협 끝의 작은 섬에 무역 기지를 세우자고 청합니다. 네덜란드는 못마땅해할 것입니다.',
    opts: [
      { t: '해협을 쥐는 자가 동방의 바다를 쥐노라. 기지를 세우라.', hist: true, ai: { dip: 2, bld: 3, agg: 2 }, tip: '싱가푸라 일대 획득 · 네덜란드와 관계 −15', fx: (g, n) => { g.claimUnowned(n, B.singapore); g.rel(n, 'NED', -15); } },
      { t: '네덜란드와 다툴 일이 아니로다.', ai: { stb: 3 }, tip: '네덜란드와 관계 +15', fx: (g, n) => g.rel(n, 'NED', 15) },
    ] },

  // ===================== 1840~1870 =====================
  { id: 'famine', title: '감자 마름병', who: 'GBR', date: [1845, 9], cond: (g) => g.ownsIn('GBR', B.ireland),
    text: () => '아일랜드의 감자밭이 검게 썩어 갑니다. 굶주린 이들이 길에 쓰러지는데, 항구에서는 곡물이 잉글랜드로 실려 나갑니다.',
    opts: [
      { t: '곡물법을 폐지하고 구호 식량을 보내라.', ai: { dip: 3, bld: 3, stb: 2 }, tip: '금화 −80 · 아일랜드 인구 −8% · 안정도 +5', fx: (g, n) => { g.gold(n, -80); g.popMul(n, 0.92, B.ireland); g.stab(n, 5); } },
      { t: '시장이 알아서 하리라. 정부가 나설 일이 아니로다.', hist: true, ai: { agg: 1, stb: 2 }, tip: '아일랜드 인구 −25% · 안정도 −10', fx: (g, n) => { g.popMul(n, 0.75, B.ireland); g.stab(n, -10); } },
    ] },
  { id: 'mexwar', title: '리오그란데의 총성', who: 'USA', date: [1846, 4], cond: (g) => g.exists('MEX') && !g.atWar('USA', 'MEX'),
    text: () => '텍사스 병합을 두고 멕시코와 국경이 맞섰습니다. 테일러 장군의 부대가 리오그란데 강가에서 총격을 받았다는 보고입니다.',
    opts: [
      { t: '미국 땅에서 미국인의 피가 흘렀도다! 멕시코에 선전포고하라!', hist: true, ai: { agg: 4 }, tip: '멕시코에 선전포고', fx: (g, n) => g.war(n, 'MEX', '멕시코-미국 전쟁') },
      { t: '돈을 주고 사들이자. 협상단을 보내라.', ai: { dip: 3, bld: 2 }, tip: '금화 −60 · 멕시코와 관계 +20', fx: (g, n) => { g.gold(n, -60); g.rel(n, 'MEX', 20); } },
    ] },
  { id: 'rev1848', title: '민중의 봄', who: ['FRA', 'AUS', 'PRU', 'BAV', 'SAX', 'WUR', 'BAD', 'HES', 'HAN', 'SAR', 'NAP', 'TUS', 'PAP', 'DEN'], date: [1848, 3],
    text: (g, n) => `파리에서 시작된 혁명의 불길이 유럽을 휩쓸고 있습니다. ${g.nm(n)}의 수도에도 학생과 노동자들이 바리케이드를 쌓고 헌법과 자유를 외칩니다.`,
    opts: [
      { t: '시대의 흐름이로다. 헌법을 내리고 의회를 열겠노라.', hist: true, ai: { dip: 3, bld: 3 }, tip: '의회 설립 · 안정도 −5 · 연구 +10% (20년)', fx: (g, n) => { g.parl(n, true); g.stab(n, -5); g.bonus(n, 'res', 0.1, 240); } },
      { t: '근위대를 풀어 거리를 쓸어버리라!', ai: { agg: 3, stb: 3 }, tip: '안정도 −15 · 위상 +5', fx: (g, n) => { g.stab(n, -15); g.prestige(n, 5); } },
      { t: '장관들을 물러나게 하고 시간을 벌라.', ai: { stb: 2, dip: 1 }, tip: '안정도 −8', fx: (g, n) => g.stab(n, -8) },
    ] },
  { id: 'taiping', title: '천왕의 나라', who: 'CHN', date: [1851, 1],
    text: () => '스스로 예수의 동생이라 칭하는 홍수전이 광시에서 태평천국을 세웠습니다. 수십만이 그를 따라 북으로 진군합니다.',
    opts: [
      { t: '향신들에게 의용군을 일으키게 하여 끝까지 토벌하라.', hist: true, ai: { stb: 3, agg: 2 }, tip: '안정도 −20 · 인구 −5% · 금화 −60', fx: (g, n) => { g.stab(n, -20); g.popMul(n, 0.95); g.gold(n, -60); } },
      { t: '서양 군대의 힘을 빌려 빨리 끝내라.', ai: { dip: 3, bld: 2 }, tip: '안정도 −10 · 위상 −10 · 영국·프랑스와 관계 +20', fx: (g, n) => { g.stab(n, -10); g.prestige(n, -10); g.rel(n, 'GBR', 20); g.rel(n, 'FRA', 20); } },
    ] },
  { id: 'crimea', title: '성지의 열쇠', who: 'RUS', date: [1853, 7], cond: (g) => g.exists('OTT') && !g.atWar('RUS', 'OTT'),
    text: () => '베들레헴 성당의 열쇠를 두고 정교회와 가톨릭이 다투고 있습니다. 술탄이 정교도 보호를 거절하자, 장군들은 도나우 공국으로 진군하자고 합니다.',
    opts: [
      { t: '유럽의 병자를 이번에 끝장내리라! 도나우를 건너라!', hist: true, ai: { agg: 4 }, tip: '오스만에 선전포고 · 영국과 프랑스가 개입을 정한다', fx: (g, n) => { g.war(n, 'OTT', '크림 전쟁'); g.chain('crimea_join', ['GBR', 'FRA', 'SAR'], { from: n }); } },
      { t: '서방 열강이 지켜보고 있도다. 물러서라.', ai: { stb: 3, dip: 3 }, tip: '위상 −8 · 영국·프랑스와 관계 +15', fx: (g, n) => { g.prestige(n, -8); g.rel(n, 'GBR', 15); g.rel(n, 'FRA', 15); } },
    ] },
  { id: 'crimea_join', title: '오스만을 도울 것인가', chained: true, cond: (g, n, c) => g.atWar(c.from, 'OTT'),
    text: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '이/가')} 오스만 제국을 침공했습니다. 이대로 두면 해협이 저들의 손에 들어갈 것입니다.`,
    opts: [
      { t: '해협을 러시아에 넘길 수 없도다. 오스만 편에 서라!', hist: true, ai: { agg: 3, dip: 2, stb: 1 }, tip: (g, n, c) => `${g.nm(c.from)}에 선전포고`, fx: (g, n, c) => g.joinWar(n, 'OTT', c.from) },
      { t: '우리와는 상관없는 싸움이로다.', ai: { bld: 3, stb: 2 }, tip: '아무 일도 없음', fx: () => {} },
    ] },
  { id: 'perry', title: '흑선을 보낼 것인가', who: 'USA', date: [1852, 11], cond: (g) => g.exists('JAP'),
    text: () => '태평양의 포경선과 증기선에는 석탄과 물을 얻을 항구가 필요합니다. 페리 제독이 함대를 이끌고 문을 굳게 닫은 일본으로 가겠다고 합니다.',
    opts: [
      { t: '페리 제독을 보내라. 일본의 문을 열게 하리라.', hist: true, ai: { agg: 3, dip: 3, bld: 2 }, tip: '일본이 개국할지 정한다', fx: (g, n) => g.chain('kurofune', ['JAP'], { from: n }) },
      { t: '먼 나라의 일에 함대를 쓸 까닭이 없도다.', ai: { stb: 3 }, tip: '아무 일도 없음', fx: () => {} },
    ] },
  { id: 'kurofune', title: '흑선 내항', chained: true,
    text: (g, n, c) => `연기를 뿜는 검은 배 네 척이 에도 만에 나타났습니다. ${g.nm(c.from)}의 제독이 대포를 겨눈 채 나라의 문을 열라는 국서를 내밀었습니다.`,
    opts: [
      { t: '저 대포를 당할 수 없도다. 항구를 열고 조약을 맺으라.', hist: true, ai: { dip: 3, bld: 3, stb: 1 }, tip: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '과/와')} 무역 · 안정도 −10 · 연구 +15% (30년)`, fx: (g, n, c) => { g.trade(n, c.from, true); g.stab(n, -10); g.bonus(n, 'res', 0.15, 360); } },
      { t: '오랑캐를 물리치라! 해안의 포대에 불을 붙이라!', ai: { agg: 3, stb: 2 }, tip: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '이/가')} 선전포고할 수 있음 · 위상 +5`, fx: (g, n, c) => { g.prestige(n, 5); g.rel(n, c.from, -50); g.chain('gunboat', [c.from], { from: n }); } },
    ] },
  { id: 'gunboat', title: '포함 외교', chained: true,
    text: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '이/가')} 우리 함대에 포격을 가하고 국서를 찢었습니다.`,
    opts: [
      { t: '모욕에는 포탄으로 답하리라. 선전포고하라!', hist: true, ai: { agg: 4, dip: 1 }, tip: (g, n, c) => `${g.nm(c.from)}에 선전포고`, fx: (g, n, c) => g.war(n, c.from, '개항 전쟁') },
      { t: '때를 기다리라.', ai: { stb: 3, bld: 2 }, tip: '위상 −5', fx: (g, n) => g.prestige(n, -5) },
    ] },
  { id: 'sepoy', title: '세포이 항쟁', who: 'GBR', date: [1857, 5], cond: (g) => g.ownedCount('GBR', [[68, 6, 92, 31]]) > 5,
    text: () => '소와 돼지의 기름을 바른 탄약포 소문에 메러트의 세포이들이 들고일어났습니다. 델리가 반란군의 손에 넘어갔다는 급보입니다.',
    opts: [
      { t: '본국 군대를 보내 무자비하게 진압하라.', hist: true, ai: { agg: 3, stb: 3 }, tip: '안정도 −10 · 금화 −60 · 위상 +5', fx: (g, n) => { g.stab(n, -10); g.gold(n, -60); g.prestige(n, 5); } },
      { t: '동인도 회사를 해체하고 인도를 왕실이 직접 다스리라. 관용을 베풀라.', ai: { dip: 3, bld: 3 }, tip: '안정도 −3 · 금화 −30', fx: (g, n) => { g.stab(n, -3); g.gold(n, -30); } },
    ] },
  { id: 'italy', title: '이탈리아 통일', who: 'SAR', date: [1859, 4], cond: (g) => g.exists('SAR') && ITALIANS.some(m => g.exists(m)),
    text: () => '카보우르 백작이 아룁니다. "지금이야말로 이탈리아를 하나로 만들 때입니다." 가리발디의 붉은 셔츠단도 남쪽에서 출정을 기다립니다.',
    opts: [
      { t: '이탈리아여, 하나가 되라! 반도의 나라들에 통일을 요구하라!', hist: true, ai: { agg: 3, dip: 2, stb: 1 }, tip: '이탈리아 왕국 선포 · 반도의 나라들이 합칠지 정한다', fx: (g, n) => { g.rename(n, '이탈리아', '#7fb08a'); g.prestige(n, 15); g.chain('join_italy', ITALIANS, { from: n }); } },
      { t: '서두를 일이 아니로다. 피에몬테부터 살찌우라.', ai: { bld: 3, stb: 2 }, tip: '금화 +40', fx: (g, n) => g.gold(n, 40) },
    ] },
  { id: 'join_italy', title: '통일의 부름', chained: true,
    text: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '이/가')} 반도의 모든 나라가 하나의 왕국으로 합치자고 요구합니다. 거리에는 "비바 이탈리아!"를 외치는 군중이 넘칩니다.`,
    opts: [
      { t: '거스를 수 없는 민족의 뜻이로다. 왕국에 합치겠노라.', hist: true, ai: { dip: 3, bld: 2 }, tip: (g, n, c) => `${g.nm(c.from)}에 합병됨`, fx: (g, n, c) => g.annex(c.from, n) },
      { t: '이 나라의 주권은 결코 넘길 수 없도다!', ai: { agg: 3, stb: 3 }, tip: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '과/와')} 전쟁`, fx: (g, n, c) => g.war(c.from, n, '통일 전쟁') },
    ] },
  { id: 'civilwar', title: '섬터 요새', who: 'USA', date: [1861, 4], cond: (g) => g.ownsIn('USA', B.csa),
    text: () => '노예제를 둘러싼 갈등 끝에 남부의 주들이 연방을 탈퇴했습니다. 찰스턴 항구의 섬터 요새에 포탄이 떨어지고 있습니다.',
    opts: [
      { t: '연방은 결코 나뉠 수 없도다! 의용군을 소집하라!', hist: true, ai: { agg: 3, stb: 3 }, tip: '남부 연합 탈퇴 · 내전', fx: (g, n) => { g.release('CSA', n, B.csa); g.war(n, 'CSA', '남북 전쟁'); g.law(n, 'conscription'); } },
      { t: '형제끼리 피를 흘릴 수는 없도다. 떠나게 두라.', ai: { dip: 2, bld: 2 }, tip: '남부 연합 평화 분리 · 위상 −20 · 안정도 −10', fx: (g, n) => { g.release('CSA', n, B.csa); g.prestige(n, -20); g.stab(n, -10); } },
      { t: '남부의 요구를 들어주고 타협하라.', ai: { stb: 2 }, tip: '안정도 −25', fx: (g, n) => g.stab(n, -25) },
    ] },
  { id: 'serfdom', title: '농노 해방', who: 'RUS', date: [1861, 2],
    text: () => '크림 전쟁의 패배는 러시아의 낡은 몸을 드러냈습니다. 차르는 2천만 농노에게 자유를 줄지 고민합니다. 귀족들의 반발이 거셀 것입니다.',
    opts: [
      { t: '아래로부터 무너지기 전에 위로부터 해방하리라.', hist: true, ai: { bld: 3, dip: 3, stb: 1 }, tip: '세금 +10% · 병력 +10% (영구) · 안정도 −5', fx: (g, n) => { g.bonus(n, 'tax', 0.1, 9999); g.bonus(n, 'man', 0.1, 9999); g.stab(n, -5); } },
      { t: '옛 질서가 제국을 지탱하노라. 그대로 두라.', ai: { stb: 3, agg: 1 }, tip: '안정도 +5 · 연구 −10% (20년)', fx: (g, n) => { g.stab(n, 5); g.bonus(n, 'res', -0.1, 240); } },
    ] },
  { id: 'iron', title: '철과 피', who: 'PRU', date: [1862, 9],
    text: () => '의회가 군 개혁 예산을 거부하자, 새 수상 비스마르크가 연단에 섰습니다. "시대의 큰 문제는 연설과 다수결이 아니라 철과 피로 결정됩니다."',
    opts: [
      { t: '의회를 무시하고 군 개혁을 밀어붙이라.', hist: true, ai: { agg: 4, stb: 1 }, tip: '전투력 +10% (영구) · 안정도 −5', fx: (g, n) => { g.bonus(n, 'cbt', 0.1, 9999); g.stab(n, -5); } },
      { t: '의회와 타협하여 나라를 하나로 모으라.', ai: { dip: 3, bld: 3 }, tip: '안정도 +10', fx: (g, n) => g.stab(n, 10) },
    ] },
  { id: 'austro_prussian', title: '독일의 주도권', who: 'PRU', date: [1866, 6], cond: (g) => g.exists('AUS') && !g.atWar('PRU', 'AUS'),
    text: () => '슐레스비히-홀슈타인의 처리를 두고 오스트리아와의 갈등이 폭발 직전입니다. 몰트케 장군은 철도로 군대를 7주 안에 빈 앞까지 보낼 수 있다고 합니다.',
    opts: [
      { t: '독일에 두 주인은 필요 없도다. 오스트리아에 선전포고하라!', hist: true, ai: { agg: 4 }, tip: '오스트리아에 선전포고', fx: (g, n) => g.war(n, 'AUS', '보오 전쟁') },
      { t: '오스트리아와 독일을 함께 이끌자고 제안하라.', ai: { dip: 3, stb: 2 }, tip: '오스트리아와 관계 +30', fx: (g, n) => g.rel(n, 'AUS', 30) },
    ] },
  { id: 'ausgleich', title: '대타협', who: 'AUS', date: [1867, 2],
    text: () => '쾨니히그레츠의 패배 이후 헝가리 귀족들이 자치를 요구합니다. 두 개의 정부, 하나의 군주를 두는 이중 제국을 만들자는 안이 올라왔습니다.',
    opts: [
      { t: '헝가리와 손을 잡아 제국을 지키리라.', hist: true, ai: { dip: 3, stb: 3, bld: 2 }, tip: '오스트리아-헝가리로 개칭 · 안정도 +15 · 의회 설립', fx: (g, n) => { g.rename(n, '오스트리아-헝가리'); g.stab(n, 15); g.parl(n, true); } },
      { t: '제국은 하나여야 하노라. 헝가리의 요구를 물리치라!', ai: { agg: 3 }, tip: '안정도 −20', fx: (g, n) => g.stab(n, -20) },
    ] },
  { id: 'meiji', title: '왕정복고', who: 'JAP', date: [1868, 1],
    text: () => '사쓰마와 조슈의 무사들이 교토의 궁을 차지하고 쇼군의 시대가 끝났음을 선언했습니다. 젊은 천황의 이름으로 나라를 새로 짜려 합니다.',
    opts: [
      { t: '지식을 세계에서 구하라. 서양의 제도를 모조리 배우리라.', hist: true, ai: { bld: 4, dip: 2, agg: 2 }, tip: '연구 +50% (25년) · 세금 +10% (영구) · 안정도 −10', fx: (g, n) => { g.bonus(n, 'res', 0.5, 300); g.bonus(n, 'tax', 0.1, 9999); g.stab(n, -10); g.law(n, 'conscription'); } },
      { t: '막부와 타협하여 옛 질서 위에 새 것을 얹으라.', ai: { stb: 3 }, tip: '안정도 +5 · 연구 +15% (25년)', fx: (g, n) => { g.stab(n, 5); g.bonus(n, 'res', 0.15, 300); } },
    ] },
  { id: 'ems', title: '엠스 전보', who: 'PRU', date: [1870, 7], cond: (g) => g.exists('FRA') && !g.atWar('PRU', 'FRA'),
    text: () => '에스파냐 왕위 문제로 프랑스 대사가 국왕을 찾아왔습니다. 비스마르크가 국왕의 전보를 다듬어 신문에 실으면 프랑스가 먼저 칼을 뽑을 것이라고 귀띔합니다.',
    opts: [
      { t: '전보를 다듬어 내보내라. 갈리아의 수탉이 먼저 울게 하라.', hist: true, ai: { agg: 4, dip: 1 }, tip: '프랑스와 전쟁 (방어 전쟁처럼 독일 소국들이 편을 든다)', fx: (g, n) => { g.war('FRA', n, '보불 전쟁'); GERMANS.forEach(m => g.exists(m) && g.joinWar(m, n, 'FRA')); } },
      { t: '지금은 그 때가 아니로다.', ai: { stb: 3, bld: 2 }, tip: '아무 일도 없음', fx: () => {} },
    ] },
  { id: 'reich', title: '거울의 방', who: 'PRU', date: [1871, 1], cond: (g) => g.exists('PRU') && (GERMANS.some(m => g.exists(m)) || g.prestigeOf('PRU') > 60),
    text: () => '독일의 제후들이 모인 자리에서 프로이센 국왕을 독일 황제로 추대하자는 목소리가 높습니다.',
    opts: [
      { t: '독일 제국을 선포하노라! 남은 독일 나라들은 제국에 들어오라!', hist: true, ai: { agg: 3, dip: 3, stb: 1 }, tip: '독일 제국으로 개칭 · 위상 +20 · 독일 소국들이 합칠지 정한다', fx: (g, n) => { g.rename(n, '독일 제국', '#8a96a2'); g.prestige(n, 20); g.chain('join_reich', GERMANS, { from: n }); } },
      { t: '프로이센으로 족하노라.', ai: { stb: 3 }, tip: '안정도 +5', fx: (g, n) => g.stab(n, 5) },
    ] },
  { id: 'join_reich', title: '제국에 들어오라', chained: true,
    text: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '이/가')} 우리에게 새 독일 제국의 일원이 되라고 요구합니다.`,
    opts: [
      { t: '하나의 독일을 위하여, 제국에 합류하노라.', hist: true, ai: { dip: 3, bld: 2, stb: 1 }, tip: (g, n, c) => `${g.nm(c.from)}에 합병됨`, fx: (g, n, c) => g.annex(c.from, n) },
      { t: '이 땅의 왕관은 우리 것이로다! 거절하라!', ai: { agg: 3, stb: 2 }, tip: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '과/와')} 전쟁`, fx: (g, n, c) => g.war(c.from, n, '독일 통일 전쟁') },
    ] },

  // ===================== 1870~1920 =====================
  { id: 'unyo', title: '운요호 사건', who: 'JAP', date: [1875, 9], cond: (g) => g.exists('KOR'),
    text: () => '군함 운요호가 강화도 앞바다에서 조선의 포대와 포격을 주고받았습니다. 정부 안에서는 이를 빌미로 조선의 문을 열자는 목소리가 큽니다.',
    opts: [
      { t: '함대를 보내 조선에 조약을 요구하라.', hist: true, ai: { agg: 3, dip: 2, bld: 1 }, tip: '조선이 조약을 받을지 정한다', fx: (g, n) => g.chain('ganghwa', ['KOR'], { from: n }) },
      { t: '이웃과 다툴 때가 아니로다. 사과를 받고 끝내라.', ai: { stb: 3, bld: 2 }, tip: '조선과 관계 +20', fx: (g, n) => g.rel(n, 'KOR', 20) },
    ] },
  { id: 'ganghwa', title: '강화도 조약', chained: true,
    text: (g, n, c) => `${g.nm(c.from)}의 군함이 강화도 앞바다에 늘어섰습니다. 사신은 항구 세 곳을 열고 통상하자는 조약문을 내밀었습니다.`,
    opts: [
      { t: '대세를 거스를 수 없도다. 조약을 맺고 문을 열라.', hist: true, ai: { dip: 3, bld: 2 }, tip: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '과/와')} 무역 · 안정도 −8 · 연구 +15% (20년)`, fx: (g, n, c) => { g.trade(n, c.from, true); g.stab(n, -8); g.bonus(n, 'res', 0.15, 240); } },
      { t: '양이와 왜이를 막아 종묘사직을 지키리라!', ai: { agg: 2, stb: 3 }, tip: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '과/와')} 관계 −40 · 안정도 +5`, fx: (g, n, c) => { g.rel(n, c.from, -40); g.stab(n, 5); } },
    ] },
  { id: 'berlin1884', title: '아프리카 분할 회의', who: BIG, date: [1884, 11],
    text: () => '베를린에 열강이 모여 아프리카 지도를 펼쳤습니다. 해안에 깃발을 꽂고 실효 지배를 하는 나라가 그 땅의 주인이 된다는 원칙이 정해지려 합니다.',
    opts: [
      { t: '아프리카로! 깃발을 꽂을 탐험대와 군대를 보내라!', hist: true, ai: { agg: 3, bld: 2, dip: 2 }, tip: '무주지 편입 속도 3배 (20년) · 위상 +5', fx: (g, n) => { g.bonus(n, 'col', 2, 240); g.prestige(n, 5); } },
      { t: '남의 대륙을 나누는 일에 끼고 싶지 않도다.', ai: { stb: 3 }, tip: '안정도 +5', fx: (g, n) => g.stab(n, 5) },
    ] },
  { id: 'donghak', title: '동학 농민 운동', who: 'KOR', date: [1894, 2],
    text: () => '고부 군수의 수탈에 분노한 농민들이 전봉준을 앞세워 들고일어났습니다. "보국안민, 제폭구민!" 농민군이 전주성을 점령했습니다.',
    opts: [
      { t: '청나라에 원군을 청하여 난을 진압하라.', hist: true, ai: { stb: 3, dip: 1 }, tip: '청과 관계 +20 · 일본이 이 일에 끼어들지 정한다', fx: (g, n) => { g.rel(n, 'CHN', 20); g.stab(n, -5); if (g.exists('JAP')) g.chain('sino_japanese', ['JAP'], { from: n }); } },
      { t: '농민들의 폐정 개혁안을 받아들이라.', ai: { bld: 3, dip: 3 }, tip: '안정도 +10 · 금화 −30 · 연구 +10% (10년)', fx: (g, n) => { g.stab(n, 10); g.gold(n, -30); g.bonus(n, 'res', 0.1, 120); } },
      { t: '관군을 보내 스스로 진압하라.', ai: { agg: 3 }, tip: '안정도 −10', fx: (g, n) => g.stab(n, -10) },
    ] },
  { id: 'sino_japanese', title: '청일 전쟁', chained: true, cond: (g) => g.exists('CHN'),
    text: (g, n, c) => `${g.nm(c.from)}에 청나라 군대가 상륙했습니다. 대본영은 이를 빌미로 청과 결판을 내자고 합니다.`,
    opts: [
      { t: '한반도에서 청의 그림자를 걷어내리라! 선전포고하라!', hist: true, ai: { agg: 4 }, tip: '청에 선전포고', fx: (g, n) => g.war(n, 'CHN', '청일 전쟁') },
      { t: '공사관 경비로 족하노라.', ai: { stb: 3, bld: 2 }, tip: '아무 일도 없음', fx: () => {} },
    ] },
  { id: 'maine', title: '메인호 폭발', who: 'USA', date: [1898, 2], cond: (g) => g.ownsIn('ESP', B.cuba) && !g.atWar('USA', 'ESP'),
    text: () => '아바나 항에 정박한 군함 메인호가 폭발해 260명이 숨졌습니다. 신문들은 에스파냐의 소행이라고 외칩니다. "메인호를 기억하라!"',
    opts: [
      { t: '메인호를 기억하라! 에스파냐에 선전포고하라!', hist: true, ai: { agg: 4, dip: 1 }, tip: '에스파냐에 선전포고', fx: (g, n) => g.war(n, 'ESP', '미국-에스파냐 전쟁') },
      { t: '진상을 먼저 가리라.', ai: { stb: 3, bld: 2 }, tip: '안정도 −5', fx: (g, n) => g.stab(n, -5) },
    ] },
  { id: 'boxer', title: '부청멸양', who: 'CHN', date: [1900, 6],
    text: () => '"청을 돕고 서양을 멸하자"는 의화단이 베이징의 공사관 구역을 에워쌌습니다. 서태후는 그들을 의병이라 부르려 합니다.',
    opts: [
      { t: '의화단과 함께 열강에 선전포고하노라!', hist: true, ai: { agg: 3, stb: 1 }, tip: '열강이 연합군을 보낼지 정한다 · 안정도 +5', fx: (g, n) => { g.stab(n, 5); g.chain('eight_nations', ['GBR', 'FRA', 'RUS', 'JAP', 'USA', 'AUS', 'PRU', 'SAR'], { from: n }); } },
      { t: '의화단을 해산시키고 공사관을 지키라.', ai: { dip: 3, bld: 2 }, tip: '안정도 −15 · 열강과 관계 +15', fx: (g, n) => { g.stab(n, -15); ['GBR', 'FRA', 'RUS', 'JAP', 'USA'].forEach(m => g.rel(n, m, 15)); } },
    ] },
  { id: 'eight_nations', title: '베이징의 공사관', chained: true, cond: (g, n, c) => g.exists(c.from),
    text: (g, n, c) => `${g.nm(c.from)}의 수도에서 우리 외교관들이 포위되었습니다. 열강이 연합군을 꾸리고 있습니다.`,
    opts: [
      { t: '연합군에 합류하라! 공사관을 구하라!', hist: true, ai: { agg: 3, dip: 2 }, tip: (g, n, c) => `${g.nm(c.from)}에 선전포고`, fx: (g, n, c) => g.war(n, c.from, '의화단 진압') },
      { t: '우리 국민만 빼내라.', ai: { stb: 3, bld: 2 }, tip: '금화 −10', fx: (g, n) => g.gold(n, -10) },
    ] },
  { id: 'russojap', title: '여순항의 기습', who: 'JAP', date: [1904, 2], cond: (g) => g.exists('RUS') && !g.atWar('JAP', 'RUS') && g.relation('JAP', 'RUS') < 30,
    text: () => '만주와 한반도를 두고 러시아와의 협상이 결렬되었습니다. 해군은 여순항의 러시아 함대를 기습할 준비를 마쳤습니다.',
    opts: [
      { t: '황국의 흥망이 이 한 판에 달렸도다! 공격하라!', hist: true, ai: { agg: 4 }, tip: '러시아에 선전포고', fx: (g, n) => g.war(n, 'RUS', '러일 전쟁') },
      { t: '북방의 곰과 싸우기엔 아직 이르다.', ai: { stb: 3, bld: 2 }, tip: '러시아와 관계 +15', fx: (g, n) => g.rel(n, 'RUS', 15) },
    ] },
  { id: 'bloody_sunday', title: '피의 일요일', who: 'RUS', date: [1905, 1],
    text: () => '가퐁 신부가 이끈 노동자들이 차르의 초상을 들고 겨울 궁전으로 향하다 총격을 받았습니다. 파업이 온 나라로 번집니다.',
    opts: [
      { t: '10월 선언을 내려 두마를 열겠노라.', hist: true, ai: { dip: 3, bld: 2, stb: 1 }, tip: '의회 설립 · 안정도 −5', fx: (g, n) => { g.parl(n, true); g.stab(n, -5); } },
      { t: '카자크 기병을 풀라. 질서를 되찾으라!', ai: { agg: 3, stb: 2 }, tip: '안정도 −20', fx: (g, n) => g.stab(n, -20) },
    ] },
  { id: 'annex_korea', title: '병합 조약', who: 'JAP', date: [1910, 8], cond: (g) => g.exists('KOR') && g.prestigeOf('JAP') > g.prestigeOf('KOR') + 30,
    text: () => '통감부는 조선을 완전히 병합할 때가 왔다고 보고합니다. 열강은 대체로 눈을 감을 것이라는 관측입니다.',
    opts: [
      { t: '조선에 병합 조약을 내밀라.', hist: true, ai: { agg: 4, dip: 1 }, tip: '조선이 조약을 받을지 정한다', fx: (g, n) => g.chain('annex_korea_k', ['KOR'], { from: n }) },
      { t: '보호국으로 두는 것으로 족하노라.', ai: { stb: 3, bld: 2 }, tip: '조선과 관계 +10', fx: (g, n) => g.rel(n, 'KOR', 10) },
    ] },
  { id: 'annex_korea_k', title: '나라의 운명', chained: true,
    text: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '이/가')} 나라를 통째로 넘기라는 조약을 내밀었습니다. 궁궐 밖에는 군대가 늘어서 있습니다.`,
    opts: [
      { t: '결단코 이 나라를 내어줄 수 없도다! 온 백성이 일어나 싸우라!', ai: { agg: 3, stb: 3, dip: 1, bld: 1 }, tip: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '과/와')} 전쟁 · 안정도 +10`, fx: (g, n, c) => { g.stab(n, 10); g.war(c.from, n, '병합 저지'); } },
      { t: '백성의 피를 더 흘릴 수 없도다. 조약을 받아들이노라.', hist: true, ai: {}, tip: (g, n, c) => `${g.nm(c.from)}에 합병됨`, fx: (g, n, c) => g.annex(c.from, n) },
    ] },
  { id: 'xinhai', title: '우창 봉기', who: 'CHN', date: [1911, 10],
    text: () => '우창의 신군이 봉기하자 남쪽의 성들이 차례로 청 조정에서 떨어져 나갔습니다. 쑨원은 공화국을 세우자고 외칩니다.',
    opts: [
      { t: '황제는 물러나고 공화국이 서리라.', hist: true, ai: { dip: 3, bld: 3 }, tip: '중화민국으로 개칭 · 의회 설립 · 안정도 −15 · 연구 +20% (20년)', fx: (g, n) => { g.rename(n, '중화민국', '#e6c88a'); g.parl(n, true); g.stab(n, -15); g.bonus(n, 'res', 0.2, 240); } },
      { t: '북양군을 보내 반란을 진압하라!', ai: { agg: 3, stb: 2 }, tip: '안정도 −25', fx: (g, n) => g.stab(n, -25) },
    ] },
  { id: 'sarajevo', title: '사라예보의 총성', who: 'AUS', date: [1914, 7], cond: (g) => g.exists('SRB') || g.exists('RUS'),
    text: () => '황위 계승자 프란츠 페르디난트 대공 부부가 사라예보에서 세르비아 청년의 총에 맞아 숨졌습니다. 베를린은 무조건 지지하겠다는 "백지수표"를 보냈습니다.',
    opts: [
      { t: '세르비아에 최후통첩을 보내라! 받아들이지 않으면 전쟁이다!', hist: true, ai: { agg: 4, stb: 1 }, tip: '세르비아(없으면 러시아)에 선전포고 · 러시아가 개입을 정한다', fx: (g, n) => { const t = g.exists('SRB') ? 'SRB' : 'RUS'; g.war(n, t, '대전쟁'); if (t === 'SRB') g.chain('slav', ['RUS'], { from: n }); } },
      { t: '범인을 벌하는 것으로 족하다. 전쟁만은 피하라.', ai: { dip: 3, bld: 3, stb: 2 }, tip: '위상 −10 · 안정도 +5', fx: (g, n) => { g.prestige(n, -10); g.stab(n, 5); } },
    ] },
  { id: 'slav', title: '슬라브 형제를 도울 것인가', chained: true, cond: (g, n, c) => g.exists(c.from),
    text: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '이/가')} 세르비아에 선전포고했습니다. 총동원령을 내리면 독일도 움직일 것입니다.`,
    opts: [
      { t: '슬라브 형제를 버릴 수 없도다. 총동원령을 내리라!', hist: true, ai: { agg: 3, dip: 2, stb: 1 }, tip: (g, n, c) => `${g.nm(c.from)}에 선전포고 · 독일과 프랑스가 따를지 정한다`, fx: (g, n, c) => { g.war(n, c.from, '대전쟁'); g.chain('alliance_duty', ['PRU'], { from: n, target: c.from }); g.chain('alliance_duty_fr', ['FRA'], { from: n }); } },
      { t: '지금 큰 전쟁에 뛰어들 수는 없도다.', ai: { stb: 3, bld: 2 }, tip: '위상 −15', fx: (g, n) => g.prestige(n, -15) },
    ] },
  { id: 'alliance_duty', title: '동맹의 의무', chained: true, cond: (g, n, c) => g.exists(c.from),
    text: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '이/가')} 총동원령을 내렸습니다. 참모본부의 계획은 프랑스를 먼저 치는 것입니다.`,
    opts: [
      { t: '크리스마스 전에는 끝나리라! 동쪽과 서쪽에 선전포고하라!', hist: true, ai: { agg: 4, stb: 1 }, tip: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '과/와')} 프랑스에 선전포고`, fx: (g, n, c) => { g.war(n, c.from, '대전쟁'); if (g.exists('FRA')) g.war(n, 'FRA', '대전쟁'); if (g.exists('GBR')) g.chain('belgium', ['GBR'], { from: n }); } },
      { t: '오스트리아의 모험에 휘말리지 않으리라.', ai: { dip: 3, bld: 3 }, tip: '위상 −10', fx: (g, n) => g.prestige(n, -10) },
    ] },
  { id: 'alliance_duty_fr', title: '복수의 시간', chained: true, cond: (g, n, c) => g.exists(c.from),
    text: (g, n, c) => `동맹국 ${g.nm(c.from)}${g.j(c.from, '이/가')} 전쟁에 뛰어들었습니다. 알자스-로렌을 되찾을 기회일지도 모릅니다.`,
    opts: [
      { t: '동맹을 지키노라. 총동원하라!', hist: true, ai: { agg: 3, dip: 2, stb: 1 }, tip: '독일 제국(프로이센)에 선전포고', fx: (g, n) => { if (g.exists('PRU')) g.war(n, 'PRU', '대전쟁'); } },
      { t: '아직은 지켜보리라.', ai: { bld: 3 }, tip: '아무 일도 없음', fx: () => {} },
    ] },
  { id: 'belgium', title: '종잇조각 한 장', chained: true, cond: (g, n, c) => g.exists(c.from),
    text: (g, n, c) => `${g.nm(c.from)}의 군대가 중립국을 짓밟고 서쪽으로 진군합니다. 그들은 중립 조약을 "종잇조각"이라 불렀습니다.`,
    opts: [
      { t: '대영제국은 약속을 지키노라. 선전포고하라!', hist: true, ai: { agg: 2, dip: 3, stb: 2 }, tip: (g, n, c) => `${g.nm(c.from)}에 선전포고`, fx: (g, n, c) => g.war(n, c.from, '대전쟁') },
      { t: '대륙의 싸움에서 비켜서리라.', ai: { bld: 3 }, tip: '위상 −15', fx: (g, n) => g.prestige(n, -15) },
    ] },
  { id: 'russia1917', title: '빵과 평화', who: 'RUS', date: [1917, 3],
    text: () => '페트로그라드의 빵 배급 줄이 폭동이 되었고, 병사들은 진압 대신 시위대에 합류했습니다. 차르의 퇴위를 요구하는 목소리가 궁을 에워쌉니다.',
    opts: [
      { t: '제위를 내려놓으리라. 임시 정부가 전쟁을 이어 가라.', hist: true, ai: { dip: 3, stb: 2 }, tip: '의회 설립 · 안정도 −25', fx: (g, n) => { g.parl(n, true); g.stab(n, -25); } },
      { t: '모든 전쟁을 끝내고 평화를 사라!', ai: { bld: 3, dip: 2 }, tip: '모든 전쟁 백지 강화 · 위상 −20', fx: (g, n) => { g.peaceAll(n); g.prestige(n, -20); } },
      { t: '근위대로 수도를 진압하라!', ai: { agg: 3 }, tip: '안정도 −40', fx: (g, n) => g.stab(n, -40) },
    ] },
  { id: 'zimmermann', title: '치머만 전보', who: 'USA', date: [1917, 4], cond: (g) => g.exists('PRU') && !g.atWar('USA', 'PRU'),
    text: () => '독일 외무장관이 멕시코에 보낸 암호 전보가 해독되었습니다. 미국을 공격하면 잃은 땅을 되찾게 해주겠다는 내용입니다. 무제한 잠수함전도 다시 시작되었습니다.',
    opts: [
      { t: '세계를 민주주의에 안전한 곳으로! 독일에 선전포고하라!', hist: true, ai: { agg: 3, dip: 3 }, tip: '독일 제국(프로이센)에 선전포고', fx: (g, n) => g.war(n, 'PRU', '대전쟁') },
      { t: '유럽의 전쟁에 우리 아들들을 보낼 수 없도다.', ai: { bld: 3, stb: 2 }, tip: '안정도 +5', fx: (g, n) => g.stab(n, 5) },
    ] },
  { id: 'flu', title: '스페인 독감', who: 'ALL', date: [1918, 10],
    text: (g, n) => `참호에서 퍼진 독감이 ${g.nm(n)}에도 닿았습니다. 젊고 건강한 이들마저 며칠 만에 쓰러집니다.`,
    opts: [
      { t: '학교와 극장을 닫고 마스크를 쓰게 하라.', ai: { bld: 3, stb: 3, dip: 2 }, tip: '인구 −1% · 금화 −월 수입 2개월분', fx: (g, n) => { g.popMul(n, 0.99); g.gold(n, -g.income(n) * 2); } },
      { t: '전쟁이 먼저로다. 공장을 멈출 수 없노라.', hist: true, ai: { agg: 3 }, tip: '인구 −3%', fx: (g, n) => g.popMul(n, 0.97) },
    ] },

  // ===================== 가상 사건 (무작위) =====================
  { id: 'harvest', title: '풍년가', who: 'ALL', mtth: 1,
    text: (g, n) => `${g.nm(n)}의 들판에 황금빛 물결이 일렁입니다. 곳간마다 곡식이 넘쳐 백성들이 풍년가를 부릅니다.`,
    opts: [
      { t: '하늘이 내린 복이로다. 세금을 조금 더 걷어 국고를 채우라.', ai: { bld: 2, agg: 2 }, tip: '금화 + 월 수입 3개월분 · 안정도 −2', fx: (g, n) => { g.gold(n, g.income(n) * 3); g.stab(n, -2); } },
      { t: '백성의 기쁨이 짐의 기쁨이로다. 세금을 덜어 주라.', ai: { dip: 2, stb: 3 }, tip: '안정도 +8 · 인구 +0.5%', fx: (g, n) => { g.stab(n, 8); g.popMul(n, 1.005); } },
    ] },
  { id: 'drought', title: '가뭄과 메뚜기 떼', who: 'ALL', mtth: 1,
    text: (g, n) => `${g.nm(n)}의 여러 고을에 비가 오지 않고, 하늘을 뒤덮은 메뚜기 떼가 남은 이삭마저 갉아 먹었습니다.`,
    opts: [
      { t: '나라의 곳간을 열어 굶주린 백성을 먹이라.', ai: { bld: 3, dip: 2, stb: 2 }, tip: '금화 − 월 수입 3개월분 · 안정도 +3', fx: (g, n) => { g.gold(n, -g.income(n) * 3); g.stab(n, 3); } },
      { t: '하늘의 뜻이니 어찌하랴. 견디게 하라.', ai: { agg: 2 }, tip: '인구 −1% · 안정도 −8', fx: (g, n) => { g.popMul(n, 0.99); g.stab(n, -8); } },
    ] },
  { id: 'border', title: '국경 분쟁', who: 'ALL', mtth: 1, cond: (g, n) => g.neighbors(n).length > 0,
    pick: (g, n) => ({ other: g.pickNeighbor(n) }),
    text: (g, n, c) => `${g.nm(c.other)}${g.j(c.other, '과/와')}의 국경에서 양국 순찰대가 충돌했습니다. 몇 명이 다치고 마을 하나가 불탔습니다. 장군들은 이번 기회에 국경을 바로잡자고 합니다.`,
    opts: [
      { t: '감히 짐의 땅을 넘보는가! 선전포고하라!', ai: { agg: 5 }, tip: (g, n, c) => `${g.nm(c.other)}에 선전포고`, fx: (g, n, c) => g.war(n, c.other, '국경 분쟁') },
      { t: '사신을 보내 국경을 다시 긋자고 하라.', ai: { dip: 4, stb: 2 }, tip: (g, n, c) => `${g.nm(c.other)}${g.j(c.other, '과/와')} 관계 +15`, fx: (g, n, c) => g.rel(n, c.other, 15) },
      { t: '국경에 요새를 쌓고 지켜보라.', ai: { stb: 3, bld: 2 }, tip: '금화 −10 · 위상 +2', fx: (g, n) => { g.gold(n, -10); g.prestige(n, 2); } },
    ] },
  { id: 'marriage', title: '왕실 혼인', who: 'ALL', mtth: 1,
    pick: (g, n) => ({ other: g.pickPartner(n) }),
    cond: (g, n) => !!g.pickPartner(n),
    text: (g, n, c) => `${g.nm(c.other)}의 왕실에서 혼인을 통해 두 나라를 잇자는 서신이 왔습니다. 사절은 동맹까지 바라는 눈치입니다.`,
    opts: [
      { t: '두 왕가를 맺고 동맹을 제안하라.', ai: { dip: 5, stb: 2 }, tip: (g, n, c) => `${g.nm(c.other)}에 동맹을 청한다`, fx: (g, n, c) => { g.rel(n, c.other, 25); g.chain('alliance_offer', [c.other], { from: n }); } },
      { t: '혼인은 받되 동맹은 아직 이르다.', ai: { stb: 3, bld: 2 }, tip: (g, n, c) => `${g.nm(c.other)}${g.j(c.other, '과/와')} 관계 +25`, fx: (g, n, c) => g.rel(n, c.other, 25) },
      { t: '정중히 거절하라.', ai: { agg: 2 }, tip: (g, n, c) => `${g.nm(c.other)}${g.j(c.other, '과/와')} 관계 −10`, fx: (g, n, c) => g.rel(n, c.other, -10) },
    ] },
  { id: 'alliance_offer', title: '동맹 제안', chained: true, cond: (g, n, c) => g.exists(c.from) && !g.allied(n, c.from) && !g.atWar(n, c.from),
    text: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '이/가')} 서로를 지키는 동맹을 맺자고 제안합니다. 한쪽이 공격받으면 다른 쪽이 함께 싸우게 됩니다.`,
    opts: [
      { t: '든든한 벗이 생겼도다. 동맹을 맺노라.', ai: { dip: 4, stb: 2, agg: 1 }, tip: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '과/와')} 동맹`, fx: (g, n, c) => g.ally(n, c.from) },
      { t: '남의 전쟁에 끌려갈 수는 없도다.', ai: { bld: 3, agg: 2 }, tip: (g, n, c) => `${g.nm(c.from)}${g.j(c.from, '과/와')} 관계 −10`, fx: (g, n, c) => g.rel(n, c.from, -10) },
    ] },
  { id: 'trade_mission', title: '무역 사절단', who: 'ALL', mtth: 1,
    pick: (g, n) => ({ other: g.pickTradePartner(n) }), cond: (g, n) => !!g.pickTradePartner(n),
    text: (g, n, c) => `${g.nm(c.other)}의 상인 조합이 통상 조약을 맺자며 견본품을 가득 싣고 왔습니다.`,
    opts: [
      { t: '교역은 나라를 살찌운다. 조약을 맺으라.', ai: { dip: 4, bld: 4 }, tip: (g, n, c) => `${g.nm(c.other)}${g.j(c.other, '과/와')} 무역 협정`, fx: (g, n, c) => { g.trade(n, c.other, true); g.rel(n, c.other, 10); } },
      { t: '우리 장인들을 지켜야 하노라. 관세를 높이라.', ai: { agg: 2, stb: 2 }, tip: '금화 +15 · 관계 −10', fx: (g, n, c) => { g.gold(n, 15); g.rel(n, c.other, -10); } },
    ] },
  { id: 'inventor', title: '발명가의 청원', who: 'ALL', mtth: 1,
    text: () => '한 발명가가 놀라운 기계의 설계도를 들고 와 후원을 청합니다. 조정의 학자들은 반신반의합니다.',
    opts: [
      { t: '새로운 것을 두려워하지 말라. 넉넉히 후원하라.', ai: { bld: 4, dip: 2 }, tip: '금화 −20 · 현재 연구 +25%', fx: (g, n) => { g.gold(n, -20); g.techBoost(n, 0.25); } },
      { t: '헛된 꿈이로다. 돌려보내라.', ai: { agg: 2, stb: 2 }, tip: '아무 일도 없음', fx: () => {} },
    ] },
  { id: 'nobles', title: '귀족들의 불만', who: 'ALL', mtth: 1.5,
    text: (g, n) => `${g.nm(n)}의 대귀족들이 세금과 군역이 무겁다며 회의에 나오지 않고 있습니다. 몇몇은 사병을 모으고 있다는 소문입니다.`,
    opts: [
      { t: '특권을 조금 나누어 주어 달래라.', ai: { dip: 3, stb: 3 }, tip: '세금 −5% (5년) · 안정도 +8', fx: (g, n) => { g.bonus(n, 'tax', -0.05, 60); g.stab(n, 8); } },
      { t: '왕권에 맞서는 자는 역적이로다! 우두머리를 잡아들이라!', ai: { agg: 4 }, tip: '안정도 −5 · 위상 +5', fx: (g, n) => { g.stab(n, -5); g.prestige(n, 5); } },
    ] },
  { id: 'gold_rush', title: '금맥 발견', who: 'ALL', mtth: 4,
    text: () => '깊은 산골짜기에서 금맥이 발견되었다는 소식에 사람들이 곡괭이를 들고 몰려듭니다.',
    opts: [
      { t: '나라가 광산을 차지하라.', ai: { bld: 3, agg: 2, stb: 2 }, tip: '금화 +60', fx: (g, n) => g.gold(n, 60) },
      { t: '누구든 캐게 하고 세금을 걷으라.', ai: { dip: 3, bld: 2 }, tip: '금화 +25 · 인구 +1%', fx: (g, n) => { g.gold(n, 25); g.popMul(n, 1.01); } },
    ] },
  { id: 'general', title: '이름난 장군', who: 'ALL', mtth: 2,
    text: () => '젊은 장교 하나가 병사들 사이에서 영웅처럼 떠받들어지고 있습니다. 그를 장군으로 높이면 군의 사기가 오르겠지만, 야심가일지도 모릅니다.',
    opts: [
      { t: '재능 있는 자를 써야 하노라. 장군으로 삼으라.', ai: { agg: 4, bld: 1 }, tip: '전투력 +8% (10년) · 안정도 −3', fx: (g, n) => { g.bonus(n, 'cbt', 0.08, 120); g.stab(n, -3); } },
      { t: '야심가는 멀리 두라. 먼 변경으로 보내라.', ai: { stb: 4 }, tip: '안정도 +3', fx: (g, n) => g.stab(n, 3) },
    ] },
  { id: 'ideas', title: '새로운 사상', who: 'ALL', mtth: 2, cond: (g, n) => g.year() > 1815,
    text: (g, n) => `${g.nm(n)}의 커피하우스와 대학에서 자유와 헌법, 민족을 말하는 팸플릿이 돌고 있습니다.`,
    opts: [
      { t: '말할 자유를 허하라. 의회를 열어 백성의 뜻을 들으리라.', ai: { dip: 4, bld: 2 }, tip: '의회 설립 · 연구 +5% (영구)', fx: (g, n) => { g.parl(n, true); g.bonus(n, 'res', 0.05, 9999); } },
      { t: '검열관을 늘려 불온한 글을 막으라.', ai: { stb: 4, agg: 2 }, tip: '안정도 +5 · 연구 −5% (10년)', fx: (g, n) => { g.stab(n, 5); g.bonus(n, 'res', -0.05, 120); } },
    ] },
  { id: 'spy', title: '간첩 적발', who: 'ALL', mtth: 2,
    pick: (g, n) => ({ other: g.pickRival(n) }), cond: (g, n) => !!g.pickRival(n),
    text: (g, n, c) => `수도의 경찰이 ${g.nm(c.other)}의 간첩을 붙잡았습니다. 그의 품에서 요새 설계도가 나왔습니다.`,
    opts: [
      { t: '공개 처형하고 대사를 추방하라!', ai: { agg: 4, stb: 1 }, tip: (g, n, c) => `${g.nm(c.other)}${g.j(c.other, '과/와')} 관계 −30 · 위상 +3`, fx: (g, n, c) => { g.rel(n, c.other, -30); g.prestige(n, 3); } },
      { t: '조용히 돌려보내고 빚으로 남겨 두라.', ai: { dip: 4, bld: 2 }, tip: (g, n, c) => `${g.nm(c.other)}${g.j(c.other, '과/와')} 관계 +10`, fx: (g, n, c) => g.rel(n, c.other, 10) },
    ] },
  { id: 'debt', title: '국고가 바닥났습니다', who: 'ALL', mtth: 0.3, cond: (g, n) => g.goldOf(n) < 0,
    text: () => '재무대신이 얼굴이 하얗게 질려 아룁니다. 국고가 비어 군대의 급료를 줄 수 없습니다.',
    opts: [
      { t: '외국 은행에서 돈을 빌리라.', ai: { dip: 3, bld: 2 }, tip: '금화 + 월 수입 6개월분 · 세금 −10% (5년)', fx: (g, n) => { g.gold(n, g.income(n) * 6); g.bonus(n, 'tax', -0.1, 60); } },
      { t: '군 유지비를 최저로 낮추라.', ai: { stb: 3, bld: 3 }, tip: '군 유지비 1단계', fx: (g, n) => g.upkeep(n, 1) },
      { t: '특별세를 거두라!', ai: { agg: 3 }, tip: '금화 + 월 수입 4개월분 · 안정도 −15', fx: (g, n) => { g.gold(n, g.income(n) * 4); g.stab(n, -15); } },
    ] },
  { id: 'unrest', title: '민란', who: 'ALL', mtth: 0.5, cond: (g, n) => g.stabOf(n) < 25,
    text: (g, n) => `불안이 쌓인 ${g.nm(n)}의 지방에서 농민과 직공들이 관청을 습격했습니다.`,
    opts: [
      { t: '군대를 보내 진압하라.', ai: { agg: 3, stb: 2 }, tip: '병력 −5% · 안정도 +10', fx: (g, n) => { g.armyLoss(n, 0.05); g.stab(n, 10); } },
      { t: '요구를 들어주고 세금을 깎으라.', ai: { dip: 3, bld: 3 }, tip: '금화 − 월 수입 2개월분 · 안정도 +15', fx: (g, n) => { g.gold(n, -g.income(n) * 2); g.stab(n, 15); } },
    ] },
  { id: 'migrants', title: '이민의 물결', who: 'ALL', mtth: 3, cond: (g, n) => g.year() > 1830,
    text: () => '굶주림과 박해를 피해 바다를 건너온 이들이 항구마다 내립니다. 일손은 반갑지만 낯선 이들을 꺼리는 목소리도 있습니다.',
    opts: [
      { t: '자유의 땅에 온 것을 환영하노라.', ai: { dip: 3, bld: 4 }, tip: '인구 +2% · 안정도 −3', fx: (g, n) => { g.popMul(n, 1.02); g.stab(n, -3); } },
      { t: '문을 닫으라.', ai: { stb: 3, agg: 2 }, tip: '안정도 +3', fx: (g, n) => g.stab(n, 3) },
    ] },
  { id: 'university', title: '대학 설립', who: 'ALL', mtth: 2.5,
    text: () => '학자들이 수도에 새 대학을 세우자고 청원합니다. 의학과 공학, 법학을 가르칠 것이라 합니다.',
    opts: [
      { t: '배움이 나라의 미래로다. 대학을 세우라.', ai: { bld: 4, dip: 3 }, tip: '금화 −40 · 연구 +8% (영구)', fx: (g, n) => { g.gold(n, -40); g.bonus(n, 'res', 0.08, 9999); } },
      { t: '그 돈이면 대포를 사겠노라.', ai: { agg: 4 }, tip: '전투력 +3% (10년)', fx: (g, n) => g.bonus(n, 'cbt', 0.03, 120) },
    ] },
  { id: 'army_reform', title: '군제 개혁안', who: 'ALL', mtth: 2.5,
    text: () => '젊은 장교들이 외국 군대를 본뜬 개혁안을 올렸습니다. 늙은 장군들은 전통을 내세워 반대합니다.',
    opts: [
      { t: '개혁하라! 새 시대의 군대를 만들리라.', ai: { agg: 4, bld: 2 }, tip: '금화 −30 · 전투력 +5% (영구)', fx: (g, n) => { g.gold(n, -30); g.bonus(n, 'cbt', 0.05, 9999); } },
      { t: '전통을 버릴 수 없도다.', ai: { stb: 4 }, tip: '안정도 +3', fx: (g, n) => g.stab(n, 3) },
    ] },
];

window.EVENTS = { list: E, boxes: B };
})();
