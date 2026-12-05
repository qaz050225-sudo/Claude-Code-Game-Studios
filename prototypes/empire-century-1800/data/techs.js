// PROTOTYPE - NOT FOR PRODUCTION
// Question: 휴대폰 화면에서 촘촘한 세계지도와 프로빈스 운영, 전선 전쟁을 끊김 없이 실시간으로 즐길 수 있을까?
// Date: 2026-12-05
// 테크 트리. year: 그 기술이 어울리는 해 (그보다 이르면 연구 일수가 크게 늘어난다).
// cat: mil 군사 · eco 경제 · soc 사회 · ind 산업. req: 먼저 필요한 기술.
// fx: tax 세금 · man 병력 · cbt 전투력 · res 연구 · grow 인구 증가 · move 행군 · sea 해상 · mor 사기
//     sup 보급 · trade 무역 · col 무주지 편입 · dev 개발 비용 감소 · era 병사 모습(1 강선총 시대, 2 근대)
window.TECHS = [
  // 군사
  { id: 'skirmish', cat: 'mil', name: '산병 전술', year: 1795, req: [], fx: { cbt: 0.05 }, desc: '흩어져 사격하는 경보병으로 전열의 틈을 찌른다.' },
  { id: 'corps', cat: 'mil', name: '군단 체제', year: 1805, req: ['skirmish'], fx: { cbt: 0.06, move: 0.1 }, desc: '스스로 싸울 수 있는 군단이 따로 행군하여 한데 모인다.' },
  { id: 'staff', cat: 'mil', name: '참모 본부', year: 1815, req: ['corps'], fx: { cbt: 0.05, mor: 0.05 }, desc: '전쟁을 계획하는 장교단이 군을 움직인다.' },
  { id: 'percussion', cat: 'mil', name: '뇌관식 소총', year: 1825, req: ['skirmish'], fx: { cbt: 0.07 }, desc: '비가 와도 불발이 적은 뇌관이 부싯돌을 대신한다.' },
  { id: 'rifle', cat: 'mil', name: '강선 머스킷', year: 1849, req: ['percussion'], fx: { cbt: 0.1, era: 1 }, desc: '총열의 강선이 사거리와 명중률을 끌어올린다.' },
  { id: 'breech', cat: 'mil', name: '후장식 소총', year: 1860, req: ['rifle'], fx: { cbt: 0.1 }, desc: '엎드린 채로도 장전하는 총이 전장을 바꾼다.' },
  { id: 'railmob', cat: 'mil', name: '철도 동원', year: 1862, req: ['staff', 'railway'], fx: { move: 0.4, man: 0.05 }, desc: '시간표에 따라 군단이 기차로 국경에 닿는다.' },
  { id: 'artillery', cat: 'mil', name: '후장식 강철포', year: 1870, req: ['breech', 'bessemer'], fx: { cbt: 0.1 }, desc: '강철 포신의 대포가 먼 곳의 진지를 부순다.' },
  { id: 'mg', cat: 'mil', name: '기관총', year: 1885, req: ['artillery'], fx: { cbt: 0.12, era: 2 }, desc: '한 정의 총이 한 중대의 불을 뿜는다.' },
  { id: 'smokeless', cat: 'mil', name: '무연 화약', year: 1890, req: ['mg', 'chem'], fx: { cbt: 0.08 }, desc: '연기 없는 화약으로 사수는 몸을 숨긴다.' },
  { id: 'trench', cat: 'mil', name: '참호전 교리', year: 1910, req: ['smokeless'], fx: { cbt: 0.06, mor: 0.1 }, desc: '땅을 파고 버티는 법을 군 전체가 익힌다.' },
  { id: 'tank', cat: 'mil', name: '전차', year: 1916, req: ['trench', 'combustion'], fx: { cbt: 0.15 }, desc: '강철 상자가 철조망과 참호를 넘는다.' },
  // 경제
  { id: 'bank', cat: 'eco', name: '근대 은행', year: 1800, req: [], fx: { tax: 0.06 }, desc: '국채와 어음이 국고를 넉넉하게 한다.' },
  { id: 'canal', cat: 'eco', name: '운하 건설', year: 1805, req: ['bank'], fx: { trade: 0.15, dev: 0.1 }, desc: '물길이 곡물과 석탄을 싸게 실어 나른다.' },
  { id: 'customs', cat: 'eco', name: '관세 동맹', year: 1834, req: ['canal'], fx: { trade: 0.2, tax: 0.05 }, desc: '안쪽의 관문을 걷어내고 바깥에만 세금을 매긴다.' },
  { id: 'steamship', cat: 'eco', name: '증기선', year: 1815, req: ['steam'], fx: { sea: 0.5, trade: 0.1 }, desc: '바람을 기다리지 않는 배가 바다를 건넌다.' },
  { id: 'telegraph', cat: 'eco', name: '전신', year: 1844, req: ['steamship'], fx: { res: 0.08, mor: 0.03 }, desc: '전선 너머로 소식이 순식간에 닿는다.' },
  { id: 'joint', cat: 'eco', name: '주식회사', year: 1856, req: ['customs'], fx: { tax: 0.08, dev: 0.15 }, desc: '많은 이의 돈을 모아 큰 사업을 일으킨다.' },
  { id: 'refrig', cat: 'eco', name: '냉장 운송', year: 1880, req: ['joint', 'telegraph'], fx: { trade: 0.2, grow: 0.002 }, desc: '고기와 과일이 대양을 건너 상하지 않는다.' },
  { id: 'assembly', cat: 'eco', name: '조립 라인', year: 1913, req: ['refrig', 'electric'], fx: { tax: 0.12, dev: 0.15 }, desc: '움직이는 작업대가 공장의 속도를 바꾼다.' },
  // 사회
  { id: 'vaccine', cat: 'soc', name: '종두법', year: 1798, req: [], fx: { grow: 0.002 }, desc: '우두를 놓아 천연두를 막는다.' },
  { id: 'school', cat: 'soc', name: '국민 교육', year: 1810, req: ['vaccine'], fx: { res: 0.1 }, desc: '읽고 쓰는 백성이 나라의 힘이 된다.' },
  { id: 'police', cat: 'soc', name: '근대 경찰', year: 1829, req: ['school'], fx: { tax: 0.04, mor: 0.03 }, desc: '제복 입은 경관이 거리의 질서를 지킨다.' },
  { id: 'constitution', cat: 'soc', name: '입헌주의', year: 1830, req: ['school'], fx: { res: 0.05, tax: 0.03 }, desc: '법이 군주 위에 서야 한다는 생각이 퍼진다.' },
  { id: 'hygiene', cat: 'soc', name: '위생 개혁', year: 1850, req: ['police'], fx: { grow: 0.003 }, desc: '하수도와 깨끗한 물이 콜레라를 몰아낸다.' },
  { id: 'germ', cat: 'soc', name: '세균 이론', year: 1870, req: ['hygiene', 'chem'], fx: { grow: 0.003, mor: 0.03 }, desc: '보이지 않는 생물이 병을 옮긴다는 것을 알게 된다.' },
  { id: 'suffrage', cat: 'soc', name: '보통 선거', year: 1880, req: ['constitution'], fx: { tax: 0.05, man: 0.05 }, desc: '더 많은 이가 표를 던지고 나라를 제 것으로 여긴다.' },
  { id: 'welfare', cat: 'soc', name: '사회 보험', year: 1889, req: ['suffrage', 'germ'], fx: { grow: 0.002, man: 0.05, tax: 0.03 }, desc: '병과 늙음에 대비한 보험이 노동자를 붙든다.' },
  // 산업
  { id: 'steam', cat: 'ind', name: '증기 기관 개량', year: 1800, req: [], fx: { tax: 0.04, dev: 0.05 }, desc: '와트의 기관이 탄광과 방적 공장을 돌린다.' },
  { id: 'railway', cat: 'ind', name: '철도', year: 1830, req: ['steam'], fx: { move: 0.3, tax: 0.06, trade: 0.1 }, desc: '증기 기관차가 땅 위를 달린다.' },
  { id: 'bessemer', cat: 'ind', name: '베세머 제강법', year: 1856, req: ['railway'], fx: { tax: 0.06, cbt: 0.03 }, desc: '값싼 강철이 다리와 철로와 대포가 된다.' },
  { id: 'chem', cat: 'ind', name: '화학 공업', year: 1860, req: ['bessemer'], fx: { tax: 0.05, grow: 0.001 }, desc: '염료와 비료와 폭약이 실험실에서 쏟아진다.' },
  { id: 'electric', cat: 'ind', name: '전기', year: 1880, req: ['chem', 'telegraph'], fx: { tax: 0.08, res: 0.08 }, desc: '발전기와 전등이 밤을 밝힌다.' },
  { id: 'combustion', cat: 'ind', name: '내연 기관', year: 1890, req: ['electric'], fx: { move: 0.2, tax: 0.05 }, desc: '석유를 태우는 기관이 자동차를 움직인다.' },
  { id: 'aviation', cat: 'ind', name: '비행기', year: 1912, req: ['combustion'], fx: { cbt: 0.06, res: 0.05 }, desc: '사람이 하늘을 날아 적진을 내려다본다.' },
  { id: 'colonial', cat: 'ind', name: '원양 탐험', year: 1800, req: [], fx: { col: 0.5, sea: 0.1 }, desc: '측량선과 탐험대가 지도의 빈칸을 메운다.' },
];
