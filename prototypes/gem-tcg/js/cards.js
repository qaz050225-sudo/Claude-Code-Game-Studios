// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명을 키워 보석을 깨는 카드 대전이 재미있는가?
// Date: 2026-12-27
// 카드와 영웅 데이터. 영웅의 text와 ab는 유닛 줄 앞에서, back은 뒤에서 켜진다. ab: [{on: 발동 시점, do: [효과]}]. 효과의 kn은 지식 발동 시 더해지는 값, know:true는 지식일 때만.
{
const D = globalThis.DEFS = {}, HEROES = globalThis.HEROES = {};
/** 테마 3개. 덱 하나에는 한 테마의 카드만 넣는다. nat은 카드 재질(색과 무늬)만 정한다. */
globalThis.THEMES = { east: '대천경', west: '임페라토르', sand: '카이반' };
/** 키워드 설명: 카드 상세에서 그대로 보여 준다. */
globalThis.KEYWORDS = {
  기습: '소환한 라운드에도 공격할 수 있다. 기습이 없는 유닛은 다음 라운드부터 공격한다.',
  출현: '필드에 소환됐을 때 발동한다.', 의지: '제거됐을 때 발동한다.', 공격: '공격했을 때 발동한다.', 앞: '이 영웅이 유닛 줄에 나와 있을 때 켜지는 능력이다. 진화한 능력도 앞에서 켜진다.', 뒤: '이 영웅이 뒤에서 기다릴 때 켜지는 능력이다.',
  습득: '필드에 있을 때 내가 주문을 쓰면 발동한다.', 수비: '상대가 공격할 때 공격자 하나를 지정해 먼저 타격한다. 라운드마다 1번, 반격은 받지 않는다.',
  치명: '두 번 타격한다. 반격은 한 번만 받는다.', 회복: '라운드가 시작될 때 체력을 모두 회복한다.',
  무적: '이번 라운드에 피해를 받지 않는다. 제거 효과는 통한다.', 저항: '주문으로 피해를 받지 않는다.',
  대비: '1~6라운드에 소환하면 발동한다.', 결심: '7라운드부터 소환하면 발동한다.',
  장착: '소환하는 대신 아군 하나에게 능력치와 키워드를 더한다.', 일출: '라운드가 시작될 때 발동한다.', 일몰: '라운드가 끝날 때 발동한다.',
  각성: '공격력이 적힌 수만큼 올랐을 때 발동한다.', 지식: '이번 라운드에 다른 주문을 이미 2번 이상 썼으면 발동한다.',
  하나: '대천경의 작은 꽃 유닛들이 가진 특징이다.', 하루: '무작위 하나 유닛 1장을 패에 만들고 비용을 0으로 만든다.',
};
const U = (id, nat, name, cost, atk, hp, text, x = {}) => D[id] = { id, nat, type: 'unit', name, cost, atk, hp, text, kw: [], ab: [], ...x };
const S = (id, nat, name, cost, text, target, ops, x = {}) => D[id] = { id, nat, type: 'spell', name, cost, text, target, kw: [], ab: [{ on: 'cast', do: ops }], ...x };
const on = (w, ...ops) => ({ on: w, do: ops });
const dmg = (to, n, x) => ({ op: 'dmg', to, n, ...x }), buff = (to, a, h, x) => ({ op: 'buff', to, a, h, ...x });
const heal = (to, n) => ({ op: 'heal', to, n }), draw = (n, x) => ({ op: 'draw', n, ...x }), haru = n => ({ op: 'haru', n });
const give = (to, k, x) => ({ op: 'kw', to, k, ...x });

// 대천경 54종. 재질별로: 초록 14
U('c01', 'c', '견습 술사', 1, 1, 1, '습득: 이 유닛에게 +1/+0', { ab: [on('learn', buff('self', 1, 0))] });
U('c02', 'c', '성문지기', 2, 1, 3, '수비', { kw: ['수비'] });
U('c03', 'c', '그림자 칼날', 2, 2, 1, '기습', { kw: ['기습'] });
U('c04', 'c', '구름갈기', 3, 3, 4, '');
U('c05', 'c', '산골 약초꾼', 3, 2, 3, '출현: 아군 하나의 체력을 3 회복', { target: 'ally', ab: [on('appear', heal('target', 3))] });
U('c06', 'c', '밤안개 도적', 4, 3, 2, '기습. 의지: 카드 1장 뽑기', { kw: ['기습'], ab: [on('will', draw(1))] });
U('c07', 'c', '바위 거북', 4, 2, 5, '수비, 회복', { kw: ['수비', '회복'] });
U('c08', 'c', '불깃 사도', 5, 4, 4, '의지: 모든 적 유닛에게 피해 2', { ab: [on('will', dmg('enemyUnits', 2))] });
U('c09', 'c', '천둥뿔', 6, 4, 6, '치명', { kw: ['치명'] });
U('c10', 'c', '폭풍을 삼킨 용', 8, 7, 7, '저항. 출현: 모든 적 유닛에게 피해 2', { kw: ['저항'], ab: [on('appear', dmg('enemyUnits', 2))] });
S('c11', 'c', '빛살 한 줄기', 1, '적 유닛 또는 영웅 하나에게 피해 2', 'enemy', [dmg('target', 2)]);
S('c12', 'c', '포개진 방패', 2, '아군 하나에게 무적', 'ally', [give('target', '무적')]);
S('c13', 'c', '하늘의 심판', 5, '적 유닛 하나를 제거', 'enemyUnit', [{ op: 'destroy', to: 'target' }]);
S('c14', 'c', '깊은 명상', 3, '카드 2장 뽑기', null, [draw(2)]);
// 상대 유닛을 직접 노리는 주문 4
S('c15', 'c', '솔잎 바늘', 1, '적 유닛 하나에게 피해 1과 -1/-0', 'enemyUnit', [dmg('target', 1), buff('target', -1, 0)]);
S('c16', 'b', '먹물 한 방울', 2, '적 유닛 하나에게 피해 2. 지식: 카드 1장 뽑기', 'enemyUnit', [dmg('target', 2), draw(1, { know: true })], { know: true });
S('c17', 'a', '꺼지는 촛불', 3, '체력이 3 이하인 적 유닛 하나를 제거', 'enemyUnit', [{ op: 'destroy', to: 'target', if: { hp: 3 } }]);
S('c18', 'c', '마지막 한 획', 6, '적 유닛 하나를 제거. 카드 1장 뽑기', 'enemyUnit', [{ op: 'destroy', to: 'target' }, draw(1)]);
// 빨강 11: 각성
U('a1', 'a', '새벽 수련생', 1, 1, 2, '각성 2: 이 유닛에게 +1/+1', { ab: [{ ...on('awaken', buff('self', 1, 1)), n: 2 }] });
U('a2', 'a', '창술 교관', 2, 1, 3, '출현: 아군 하나에게 +1/+0', { target: 'ally', ab: [on('appear', buff('target', 1, 0))] });
U('a3', 'a', '붉은갈기 기병', 3, 2, 2, '기습. 공격: 이 유닛에게 +1/+0', { kw: ['기습'], ab: [on('attack', buff('self', 1, 0))] });
U('a4', 'a', '철벽 방패병', 3, 2, 3, '수비. 각성 2: 카드 1장 뽑기', { kw: ['수비'], ab: [{ ...on('awaken', draw(1)), n: 2 }] });
U('a5', 'a', '떠오르는 검객', 4, 3, 4, '각성 3: 치명을 얻는다', { ab: [{ ...on('awaken', give('self', '치명')), n: 3 }] });
U('a6', 'a', '불씨 연금술사', 5, 3, 5, '일출: 무작위 아군 유닛 하나에게 +1/+1', { ab: [on('sunrise', buff('randAllyUnit', 1, 1))] });
U('a7', 'a', '무쇠 거인', 6, 5, 6, '각성 4: 모든 적 유닛에게 피해 3', { ab: [{ ...on('awaken', dmg('enemyUnits', 3)), n: 4 }] });
S('a8', 'a', '기합', 1, '아군 하나에게 +1/+0', 'ally', [buff('target', 1, 0)]);
S('a9', 'a', '화염 숨결', 2, '아군 하나에게 +2/+0', 'ally', [buff('target', 2, 0)]);
S('a10', 'a', '진군 깃발', 3, '모든 아군에게 +1/+0', null, [buff('allies', 1, 0)]);
S('a11', 'a', '무너지지 않는 벽', 4, '아군 유닛 하나에게 +2/+4와 수비', 'allyUnit', [buff('target', 2, 4), give('target', '수비')]);
// 파랑 11: 지식
U('b1', 'b', '별빛 민병', 1, 1, 1, '대비: 이 유닛에게 +1/+1', { ab: [on('prep', buff('self', 1, 1))] });
U('b2', 'b', '밤샘 필사생', 2, 2, 3, '습득: 무작위 적 유닛 또는 영웅에게 피해 1', { ab: [on('learn', dmg('randEnemy', 1))] });
U('b3', 'b', '잠행 조사관', 3, 3, 3, '출현: 카드 1장 뽑기', { ab: [on('appear', draw(1))] });
U('b4', 'b', '이끼 투구 문지기', 4, 4, 5, '수비, 저항', { kw: ['수비', '저항'] });
U('b5', 'b', '별지기', 4, 3, 6, '일출: 패의 무작위 주문 비용 -1', { ab: [on('sunrise', { op: 'cheapSpell', n: 1 })] });
S('b6', 'b', '먹물 번개', 2, '적 유닛 또는 영웅 하나에게 피해 3. 지식: 피해 +2', 'enemy', [dmg('target', 3, { kn: 2 })], { know: true });
S('b7', 'b', '펼친 책장', 1, '카드 1장 뽑기. 지식: 1장 더 뽑기', null, [draw(1, { kn: 1 })], { know: true });
S('b8', 'b', '맞바람', 1, '적 유닛 또는 영웅 하나에게 -2/-0', 'enemy', [buff('target', -2, 0)]);
S('b9', 'b', '불화살 세례', 3, '모든 적 유닛에게 피해 2. 지식: 모든 적 영웅에게도 피해 2', null, [dmg('enemyUnits', 2), dmg('enemyHeroes', 2, { know: true })], { know: true });
S('b10', 'b', '별똥별 무리', 3, '무작위 적 유닛 또는 영웅에게 피해 2를 4번. 지식: 2번 더', null, [dmg('randEnemy', 2, { times: 4, kt: 2 })], { know: true });
S('b11', 'b', '굳은 맹세', 2, '아군 하나에게 +0/+3. 지식: 무적', 'ally', [buff('target', 0, 3), give('target', '무적', { know: true })], { know: true });
// 분홍 14: 하나 8 + 하루
const H = { trait: '하나' };
U('h1', 'f', '꽃잎 요정', 1, 2, 2, '', H);
U('h2', 'f', '등불 여우', 1, 2, 1, '의지: 무작위 적 유닛 또는 영웅에게 피해 1', { ...H, ab: [on('will', dmg('randEnemy', 1))] });
U('h3', 'f', '종이새 전령', 1, 1, 3, '출현: 모든 아군 영웅의 체력을 1 회복', { ...H, ab: [on('appear', heal('heroes', 1))] });
U('h4', 'f', '가시 검객', 2, 3, 3, '결심: 이 유닛에게 +1/+0', { ...H, ab: [on('resolve', buff('self', 1, 0))] });
U('h5', 'f', '달맞이 토끼', 2, 2, 4, '일몰: 이 유닛에게 +1/+0', { ...H, ab: [on('sunset', buff('self', 1, 0))] });
U('h6', 'f', '연못 쌍둥이', 2, 2, 3, '출현: 다른 아군 하나 유닛 모두에게 +1/+0', { ...H, ab: [on('appear', buff('otherHana', 1, 0))] });
U('h7', 'f', '덩굴 무사', 3, 3, 4, '공격: 이 유닛에게 +1/+1', { ...H, ab: [on('attack', buff('self', 1, 1))] });
U('h8', 'f', '서리꽃', 3, 3, 5, '출현: 무작위 적 유닛 하나에게 -2/-0', { ...H, ab: [on('appear', buff('randEnemyUnit', -2, 0))] });
S('f1', 'f', '꽃잎 부르기', 1, '하루를 1번 발동', null, [haru(1)], { haru: true });
S('f2', 'f', '봄 잔치', 3, '하루를 2번 발동', null, [haru(2)], { haru: true });
S('f3', 'f', '만개', 2, '모든 아군 하나 유닛에게 +2/+2', null, [buff('hana', 2, 2)]);
S('f4', 'f', '흩날리는 칼날', 2, '적 유닛 하나에게 피해 2. 내 하나 유닛마다 피해 +1', 'enemyUnit', [dmg('target', 2, { perHana: 1 })]);
U('f5', 'f', '정원지기', 3, 2, 4, '출현: 하루를 1번 발동', { haru: true, ab: [on('appear', haru(1))] });
U('f6', 'f', '천년 고목', 4, 3, 7, '수비. 일출: 하루를 1번 발동', { haru: true, kw: ['수비'], ab: [on('sunrise', haru(1))] });

// 영웅 8명. need: 진화 조건값 이름, evo: 진화 후 변화량. evo.now: 진화한 뒤 실제로 이어지는 효과. 없으면 처음 효과에 evo.text가 더해진다(Status.text)
const hero = (id, nat, name, atk, hp, x) => HEROES[id] = D[id] = { id, nat, type: 'hero', name, atk, hp, kw: [], ab: [], ...x };
hero('guardian', 'a', '수호신', 2, 22, { kw: ['회복'], need: 'evo_guardian', text: '회복', cond: '각성 {n}', back: { text: '일몰: 모든 아군 유닛의 체력을 1 회복', ab: [on('sunset', heal('allyUnits', 1))] }, evo: { a: 0, h: 3, text: '회복. 다음 라운드부터 내 보석이 받는 피해를 대신 받는다', now: '회복. 다음 라운드부터 내 보석이 받는 피해를 대신 받는다' } });
hero('dawn', 'a', '여명의 기수', 2, 15, { need: 'evo_dawn', text: '일출: 무작위 아군 유닛 하나에게 +1/+1', cond: '이 영웅이 유닛의 능력치를 {n}번 증가', back: { text: '라운드마다 처음 소환한 유닛에게 +1/+0', ab: [{ on: 'aSummon', once: true, do: [buff('it', 1, 0)] }] }, evo: { a: 3, h: 2, text: '일출: 무작위 아군 유닛 둘에게 각각 +2/+2, +1/+1', now: '일출: 무작위 아군 유닛 둘에게 각각 +2/+2, +1/+1' } });
hero('war', 'a', '무신', 4, 16, { need: 'evo_war', text: '라운드마다 처음 공격력이 오를 때 +1 더 오른다', cond: '각성 {n}', back: { text: '일출: 이 영웅에게 +1/+0', ab: [on('sunrise', buff('self', 1, 0))] }, evo: { a: 1, h: 2, text: '공격: 모든 적 유닛에게 공격력의 절반만큼 피해. 내 필드에 유닛이 없으면 공격할 때 반격을 받지 않는다' } });
hero('scholar', 'b', '학자 군주', 2, 16, { need: 'evo_scholar', text: '라운드마다 두 번째 주문을 쓰면 카드 1장 뽑기', cond: '지식 {n}번 발동', back: { text: '라운드마다 처음 주문을 쓰면 카드 1장 뽑기', ab: [{ on: 'learn', once: true, do: [draw(1)] }] }, evo: { a: 1, h: 2, text: '주문을 쓰면 복사본을 패에 넣고 비용을 1 줄인다. 복사본은 다시 복사되지 않는다' } });
hero('admiral', 'b', '불굴의 명장', 3, 18, { kw: ['수비'], need: 'evo_admiral', text: '수비', cond: '적이 준 피해를 {n}번 버티기, 또는 {r}라운드가 끝나기', back: { text: '라운드마다 처음 수비한 아군에게 +1/+1', ab: [{ on: 'aGuard', once: true, do: [buff('it', 1, 1)] }] }, evo: { a: 2, h: 3, text: '수비. 진화할 때: 적 유닛 하나를 선택해 제거. 없으면 무작위 적 영웅 하나에게 피해 10', now: '수비' } });
hero('taoist', 'b', '떠돌이 술사', 2, 18, { need: 'evo_taoist', text: '라운드마다 첫 피해 주문의 피해 +1', cond: '주문으로 피해 총 {n} 주기', back: { text: '라운드마다 처음 주문을 쓰면 무작위 적 유닛 하나에게 피해 2', ab: [{ on: 'learn', once: true, do: [dmg('randEnemyUnit', 2)] }] }, evo: { a: 1, h: 2, text: '주문을 쓸 때마다 무작위 적 보석 또는 영웅에게 피해 1' } });
hero('hana', 'f', '꽃바람 무희', 2, 15, { need: 'evo_hana', text: '일출: 패의 무작위 하나 유닛에게 +1/+0', cond: '하나 유닛 {n}번 소환', back: { text: '라운드마다 처음 하나 유닛을 소환하면 그 유닛에게 +0/+2', ab: [{ on: 'aSummon', trait: '하나', once: true, do: [buff('it', 0, 2)] }] }, evo: { a: 2, h: 2, text: '진화할 때 필드의 모든 아군 하나 유닛에게 +2/+0. 하나 유닛을 소환할 때마다 그 유닛에게 +2/+0', now: '일출: 패의 무작위 하나 유닛에게 +1/+0. 하나 유닛을 소환할 때마다 그 유닛에게 +2/+0' } });
hero('haru', 'f', '하루살이 공주', 2, 16, { need: 'evo_haru', text: '하루를 발동할 때마다 이 영웅에게 +0/+1', cond: '하루 {n}번 발동', back: { text: '하루를 발동할 때마다 무작위 아군 하나 유닛에게 +1/+0' }, evo: { a: 1, h: 0, text: '하루가 적힌 카드의 비용 -1. 하나 유닛을 낼 때 소환과 장착 중 선택한다' } });
globalThis.condText = d => d.cond.replace('{n}', tune[d.need]).replace('{r}', tune.evo_admiral_round);
for (const d of Object.values(D)) d.theme = 'east';
globalThis.POOL = () => Object.values(D).filter(d => d.type !== 'hero');

/** 대천경 기본 덱 4개. 새 직접 타격 주문을 쓰는 덱 3개는 themes.js 맨 끝에 있다. 나머지 테마의 덱은 themes.js. 카드 id 뒤 숫자는 장수. */
const deck = (name, heroes, str) => ({ name, heroes, cards: Object.fromEntries(str.split(' ').map(x => { const [i, n] = x.split(':'); return [i, +n]; })) });
globalThis.STARTERS = [
  deck('천하무쌍', ['war', 'dawn'], 'a1:3 a2:3 a3:3 a4:3 a5:3 a6:2 a7:2 a8:3 a9:3 a10:3 a11:2 c02:2 c03:3 c06:3 c09:2'),
  deck('먹과 번개', ['scholar', 'taoist'], 'b1:2 b2:3 b3:3 b4:3 b5:3 b6:3 b7:3 b9:3 b10:3 b11:2 c11:3 c02:3 c09:3 c13:3'),
  deck('꽃 피는 날', ['hana', 'haru'], 'h3:3 h4:3 h5:2 h7:3 h8:3 f1:3 f2:3 f3:2 f4:3 f5:3 f6:3 c09:3 c13:3 c07:3'),
  deck('굳건한 성문', ['guardian', 'admiral'], 'a1:3 a2:3 a4:3 a5:2 a6:2 a7:2 a8:3 a9:2 a10:3 a11:2 c02:3 c04:3 c05:3 c07:1 c12:2 c14:3'),
];
globalThis.deckCount = d => Object.values(d.cards).reduce((a, b) => a + b, 0);
}
