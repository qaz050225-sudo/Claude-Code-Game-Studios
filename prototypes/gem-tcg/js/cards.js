// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-31
// 카드와 영웅 데이터. 효과는 카드마다 한 문장, 글은 데이터에서 만들어 서로 어긋나지 않는다.
//   유닛('c05', '산골 약초꾼', 3, 2, 4, 출현(회복('ally', 3)))   번호, 이름, 비용, 공격력, 체력, 그다음은 키워드나 효과
//   주문('c11', '빛살 한 줄기', 1, 피해('enemy', 2))             번호, 이름, 비용, 효과
// 대상: ally allyUnit enemy enemyUnit(내가 고른다) / self allyUnits allies heroes enemyUnits enemyHeroes enemies / randAllyUnit randEnemy randEnemyUnit randEnemyHero strongEnemy
{
const D = globalThis.DEFS = {}, HEROES = globalThis.HEROES = {};
/** 테마 3개. 덱 하나에는 한 테마의 카드만 넣는다. nat은 카드 재질(색과 무늬)만 정한다. */
globalThis.THEMES = { east: '대천경', west: '임페라토르', sand: '카이반' };
/** 키워드 설명: 카드 상세에서 그대로 보여 준다. */
globalThis.KEYWORDS = {
  출현: '필드에 소환됐을 때 발동한다.', 일출: '라운드가 시작될 때 발동한다.', 일몰: '라운드가 끝날 때 발동한다.', 습득: '필드에 있을 때 내가 주문을 쓰면 발동한다.',
  대비: `1~${tune.early_rounds}라운드에 소환하면 발동한다.`, 지식: '이번 라운드에 다른 주문을 이미 2번 이상 썼으면 발동한다.',
  치명: '공격권이 있는 라운드에 두 번 공격할 수 있다. 같은 대상도, 다른 대상도 된다.', 저항: '주문으로 피해를 받지 않는다.',
  무자비: '공격할 때 반격을 받지 않는다.', 회피: '처음 받는 피해 한 번을 무효로 한다. 공격, 반격, 주문, 효과를 가리지 않는다.',
  앞: '이 영웅의 능력은 유닛 줄에 나와 있을 때만 켜진다.', 뒤: '이 영웅의 능력은 뒤의 영웅 자리에 있을 때만 켜진다.',
  포인트: `최대 ${tune.point_max}까지 모인다. ${tune.right_cost}을 쓰면 다음 라운드에 공격권이 생긴다. 정신 ${tune.trade_mind}를 포인트 1로 바꿀 수도 있다.`,
  함선: '카드 위에 함선이라고 적힌 유닛. 함선을 돕는 영웅과 카드가 따로 있다.',
};
/* ---------- 효과를 적는 말 ---------- */
const at = on => (...x) => ({ on, do: x });
const W = globalThis.Words = {
  출현: at('appear'), 일출: at('sunrise'), 일몰: at('sunset'), 습득: at('learn'), 대비: at('prep'),
  /** 영웅만: 내가 유닛을 소환하면 */ 소환하면: at('aSummon'), /** 진화하는 순간, 이어지는 효과, 게임이 시작될 때 */ 진화즉시: at('evolve'), 이어짐: at('static'), 게임시작: at('start'),
  /** 포인트를 n 얻을 때마다 / 비용이 min 이상인 유닛을 소환하면 */ 포인트마다: (n, ...x) => ({ on: 'every', n, do: x }), 큰유닛: (min, ...x) => ({ on: 'aSummon', min, do: x }),
  피해: (to, n, times = 1) => ({ op: 'dmg', to, n, times }), 회복: (to, n) => ({ op: 'heal', to, n }), 강화: (to, a, h) => ({ op: 'buff', to, a, h }), 부여: (to, k) => ({ op: 'kw', to, k }),
  뽑기: n => ({ op: 'draw', n }), 포인트: n => ({ op: 'point', n }), 할인: n => ({ op: 'cheap', n }), 부르기: n => ({ op: 'spawn', n }), 되돌리기: to => ({ op: 'recall', to }),
  /** 정해진 카드 */ 만들기: (id, n) => ({ op: 'make', id, n }), 덱에넣기: (id, n) => ({ op: 'seed', id, n }), 찾기: id => ({ op: 'fetch', id }), 모두찾기: id => ({ op: 'all', id }), 채우기: id => ({ op: 'fill', id }), 소환: (id, n) => ({ op: 'spawn', id, n }),
  최대정신: n => ({ op: 'max', n }), 주문할인: n => ({ op: 'cost', n }), 비용고정: (id, set) => ({ op: 'cost', id, set }), 고정: { op: 'lock' }, 돌아가기: a => ({ op: 'revert', a }),
  /** 제거. 조건 hp: 체력이 그 이하, atk: 공격력이 그 이상, hurt: 체력이 깎여 있음 */ 제거: (to, x) => ({ op: 'destroy', to, ...x }),
  /** 지식일 때만 더해지는 효과 */ 지식: o => ({ ...o, know: true }),
};
const WHEN = { appear: '출현: ', sunrise: '일출: ', sunset: '일몰: ', learn: '습득: ', prep: '대비: ', aSummon: '유닛을 소환하면 ', cast: '', evolve: '진화 즉시: ', static: '', start: '게임 시작: ' };
const when = a => a.on === 'every' ? `포인트를 ${a.n} 얻을 때마다 ` : a.min ? `비용이 ${a.min} 이상인 유닛을 소환하면 ` : WHEN[a.on];
const PICK = { ally: '아군 하나', allyUnit: '아군 유닛 하나', enemy: '적 유닛 또는 영웅 하나', enemyUnit: '적 유닛 하나' };
const TO = { it: '그 유닛', others: '다른 아군 영웅', ships: '모든 아군 함선 유닛', randShip: '무작위 아군 함선 유닛 하나', weakEnemy: '체력이 가장 낮은 적 유닛 또는 영웅', allyUnits: '모든 아군 유닛', allies: '모든 아군', heroes: '모든 아군 영웅', enemyUnits: '모든 적 유닛', enemyHeroes: '모든 적 영웅', enemies: '모든 적 유닛과 영웅', randAllyUnit: '무작위 아군 유닛 하나', randEnemy: '무작위 적 유닛 또는 영웅', randEnemyUnit: '무작위 적 유닛 하나', randEnemyHero: '무작위 적 영웅', strongEnemy: '공격력이 가장 높은 적 유닛' };
const IF = o => o.hp !== undefined ? `체력이 ${o.hp} 이하인 ` : o.atk !== undefined ? `공격력이 ${o.atk} 이상인 ` : o.hurt ? '체력이 깎인 ' : '';
const josa = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 0xAC00) % 28 ? a : b), sg = n => (n < 0 ? '-' : '+') + Math.abs(n), many = n => n > 1 ? `${n}번` : '';
const say = (o, d) => {
  const to = o.to === 'target' ? PICK[d.target] : o.to === 'self' ? d.type === 'hero' ? '이 영웅' : '이 유닛' : TO[o.to];
  switch (o.op) {
    case 'dmg': if (o.n === 'atk') return `${to}에게 이 영웅의 공격력만큼 피해`; if (o.n === 'ships') return `${to}에게 내 함선 유닛의 수만큼 피해`; return `${to}에게 피해 ${o.n}${o.times > 1 ? `씩 ${many(o.times)}` : ''}`;
    case 'heal': return `${to}의 체력을 ${o.n} 회복`;
    case 'buff': return `${o.old ? '이미 있던 ' : ''}${to}에게 ${sg(o.a)}/${o.a < 0 && !o.h ? '-0' : sg(o.h)}`;
    case 'kw': return `${to}에게 ${o.k}`;
    case 'draw': return `카드 ${o.n}장 뽑기` + (o.ship ? `. 함선 유닛이면 비용 -${o.ship}` : '');
    case 'point': return `포인트 +${o.n}`;
    case 'cheap': return `패의 무작위 카드 비용 -${o.n}`;
    case 'make': return `${D[o.id].name} ${o.n}장을 패에 만들기`;
    case 'seed': return `내 덱에 ${D[o.id].name} ${o.n}장 넣기`;
    case 'fetch': return `패에 ${josa(D[o.id].name, '이', '가')} 없으면 덱에서 1장 가져오기`;
    case 'all': return `덱에 있는 ${josa(D[o.id].name, '을', '를')} 모두 패로 가져오기`;
    case 'fill': return `빈 유닛 칸을 모두 ${josa(D[o.id].name, '으로', '로')} 채우기`;
    case 'max': return `최대 정신 +${o.n}`;
    case 'cost': return o.id ? `${D[o.id].name}의 비용이 ${o.set}이 된다` : `내 모든 주문 카드의 비용 -${o.n}`;
    case 'lock': return '공격력이 고정된다';
    case 'revert': return `공격력이 ${o.a}로 돌아가고 진화 전으로 돌아간다`;
    case 'spawn': if (o.id) return `${D[o.id].name} ${o.n}명 소환`; return `비용이 1인 무작위 ${THEMES[d.theme]} 유닛 ${o.n}명 소환`;
    case 'recall': return `${josa(to, '을', '를')} 상대 패로 되돌리기`;
    case 'destroy': if (o.fire) return '영웅을 제외한 모든 적 유닛을 불태워 제거'; return o.times > 1 ? '무작위 적 유닛 둘을 제거' : `${IF(o)}${josa(to, '을', '를')} 제거`;
  }
};
/** 카드 글. 같은 대상을 이어서 강화하면 한 문장으로 잇는다 */
const write = (d, x = d) => [x.kw.join(', '), ...x.ab.map(a => when(a) + a.do.reduce((r, o, i) => { const q = a.do[i - 1]; if (o.op === 'kw' && q && q.to === o.to && !o.know) r[r.length - 1] += `, ${o.k}`; else r.push((o.know ? '지식: ' : '') + say(o, d)); return r; }, []).join('. '))].filter(Boolean).join('. ');
/** 고르는 대상('enemy' 같은 말)은 카드의 target에 한 번만 적고, 효과에서는 'target'으로 가리킨다 */
const aim = (d, ab) => ab.map(a => ({ ...a, do: a.do.map(o => PICK[o.to] ? (d.target = o.to, { ...o, to: 'target' }) : o) }));
const put = d => { d.ab = aim(d, d.ab); d.text = write(d); return D[d.id] = d; };
const split = x => ({ kw: x.filter(v => typeof v === 'string'), ab: x.filter(v => v.on) });
/** 세력과 재질을 정하고 카드를 적는 함수를 돌려준다 */
globalThis.cardMaker = theme => ({
  유닛: nat => (id, name, cost, atk, hp, ...x) => put({ id, nat, theme, type: 'unit', name, cost, atk, hp, target: null, ...split(x) }),
  주문: nat => (id, name, cost, ...x) => { const d = put({ id, nat, theme, type: 'spell', name, cost, target: null, kw: [], ab: [{ on: 'cast', do: x }] }); d.know = x.some(o => o.know); return d; },
  /** 영웅. side: 능력이 켜지는 자리. cond: 진화 조건, now: 처음 능력, evo: 진화한 뒤의 능력(처음 능력을 대신한다). 진화할 때 오르는 능력치는 모두 같다 */
  영웅: (id, nat, name, side, atk, hp, cond, now, evo) => { const d = put({ id, nat, theme, type: 'hero', name, side, atk, hp, target: null, cond, ...split(now) }), e = split(evo); d.evo = { get a() { return tune.evo_atk; }, get h() { return tune.evo_hp; }, kw: e.kw, ab: e.ab }; d.evo.text = write(d, d.evo); HEROES[id] = d; },
});
/** 진화 조건을 적는 말. k: 세는 일, n: 몇 번 */
const C = globalThis.Conds = { 제자리: { k: 'stay' }, 타격: n => ({ k: 'hit', n }), 영웅회복: n => ({ k: 'heal', n }), 주문사용: n => ({ k: 'spell', n }), 포인트모으기: n => ({ k: 'point', n }), 함선소환: n => ({ k: 'ship', n }), 함선처치: n => ({ k: 'shipkill', n }), 정신한계: n => ({ k: 'max', n }), 공격력달성: n => ({ k: 'atk', n }), 카드사용: (id, n) => ({ k: 'use', id, n }) };
/** 진화 조건 한 줄. short는 판 위에 잠깐 띄우는 짧은 말 */
const COND = {
  stay: [d => `${d.side === 'back' ? '뒤' : '앞'}에서 ${tune['evo_' + d.side]}라운드 보내기`, d => `${d.side === 'back' ? '뒤' : '앞'}에서 보낸 라운드`], hit: [(d, n) => `적을 ${n}번 타격하기`, () => '적 타격'],
  heal: [(d, n) => `아군 영웅의 체력을 모두 합쳐 ${n} 회복하기`, () => '영웅 회복'], spell: [(d, n) => `주문 ${n}번 사용하기`, () => '주문 사용'], point: [(d, n) => `포인트 ${n} 채우기`, () => '포인트'],
  ship: [(d, n) => `함선 유닛 ${n}장 소환하기`, () => '함선 소환'], shipkill: [(d, n) => `함선 유닛으로 적 ${n}명 처치하기`, () => '함선으로 처치'], max: [(d, n) => `최대 정신 ${n} 달성하기`, () => '최대 정신'],
  atk: [(d, n) => `이 영웅의 공격력 ${n} 달성하기`, () => '공격력'], use: [(d, n) => `${D[d.cond.id].name} ${n}번 사용하기`, d => `${D[d.cond.id].name} 사용`],
};
globalThis.condText = d => COND[d.cond.k][0](d, d.cond.n);
globalThis.condShort = d => COND[d.cond.k][1](d);
/** 덱에 넣을 수 있는 카드. token은 대전 가운데 만들어지는 카드라 넣을 수 없다 */
globalThis.POOL = () => Object.values(D).filter(d => d.type !== 'hero' && !d.token);
/** 이 카드가 만들어 내는 카드들 */
globalThis.madeBy = id => { const d = D[id]; return [...new Set([...d.ab, ...(d.evo?.ab || [])].flatMap(a => a.do).map(o => o.id).filter(Boolean))]; };

const { 출현, 일출, 일몰, 습득, 대비, 지식, 소환하면, 피해, 회복, 강화, 부여, 제거, 뽑기, 포인트, 이어짐, 주문할인 } = W, { 제자리, 타격, 영웅회복, 주문사용, 포인트모으기 } = C, { 유닛, 주문, 영웅 } = cardMaker('east');

/* ---------- 대천경 54: 강화와 주문 ---------- */
let U = 유닛('c'), S = 주문('c');
U('c01', '견습 술사', 1, 1, 3, 습득(강화('self', 1, 0)));
U('c02', '성문지기', 2, 2, 4, 출현(포인트(1)));
U('c03', '그림자 칼날', 2, 4, 1, '무자비');
U('c04', '구름갈기', 3, 4, 4);
U('c05', '산골 약초꾼', 3, 2, 3, 출현(회복('ally', 3)));
U('c06', '밤안개 도적', 4, 4, 3, '회피');
U('c07', '바위 거북', 4, 2, 5, 일몰(회복('heroes', 1)));
U('c08', '불깃 사도', 5, 4, 5, 출현(피해('randEnemyUnit', 3)));
U('c09', '천둥뿔', 6, 4, 6, '치명');
U('c10', '폭풍을 삼킨 용', 8, 7, 8, 출현(피해('enemyUnits', 2)));
S('c11', '빛살 한 줄기', 1, 피해('enemy', 2));
S('c12', '포개진 방패', 2, 강화('ally', 0, 2), 부여('ally', '회피'));
S('c13', '하늘의 심판', 5, 제거('enemyUnit'));
S('c14', '깊은 명상', 3, 뽑기(2));
S('c15', '솔잎 바늘', 1, 피해('enemyUnit', 2), 포인트(1));
S('c18', '마지막 한 획', 6, 제거('enemyUnit'), 뽑기(1));
U = 유닛('a'); S = 주문('a');
S('c17', '꺼지는 촛불', 3, 제거('enemyUnit', { hp: 4 }));
U('a1', '새벽 수련생', 1, 1, 1, 출현(포인트(2)));
U('a2', '창술 교관', 2, 2, 2, 출현(강화('ally', 1, 1)));
U('a3', '붉은갈기 기병', 3, 3, 3, 출현(포인트(3)));
U('a4', '철벽 방패병', 3, 2, 5, '저항');
U('a5', '떠오르는 검객', 4, 3, 4, '치명');
U('a6', '불씨 연금술사', 5, 3, 5, 일출(강화('randAllyUnit', 1, 1)));
U('a7', '무쇠 거인', 6, 6, 7);
S('a8', '기합', 2, 부여('ally', '치명'));
S('a9', '화염 숨결', 2, 강화('ally', 2, 0), 포인트(3));
S('a10', '진군 깃발', 3, 강화('allyUnits', 1, 0), 포인트(4));
S('a11', '무너지지 않는 벽', 4, 강화('allyUnit', 2, 4), 부여('allyUnit', '저항'));
U = 유닛('b'); S = 주문('b');
S('c16', '먹물 한 방울', 2, 피해('enemyUnit', 2), 지식(뽑기(1)));
U('b1', '별빛 민병', 1, 1, 1, 대비(강화('self', 1, 1)));
U('b2', '밤샘 필사생', 2, 2, 4, 습득(피해('randEnemy', 1)));
U('b3', '잠행 조사관', 3, 2, 3, 출현(뽑기(1)));
U('b4', '이끼 투구 문지기', 4, 4, 6, '저항');
U('b5', '별지기', 4, 3, 5, 일출(포인트(1)));
S('b6', '먹물 번개', 2, 피해('enemy', 3), 지식(뽑기(1)));
S('b7', '펼친 책장', 1, 뽑기(1), 지식(포인트(2)));
S('b8', '맞바람', 1, 강화('enemy', -2, 0));
S('b9', '불화살 세례', 3, 피해('enemyUnits', 2), 지식(피해('enemyHeroes', 2)));
S('b10', '별똥별 무리', 3, 피해('randEnemy', 2, 3));
S('b11', '굳은 맹세', 2, 회복('ally', 3), 포인트(2));
U = 유닛('f'); S = 주문('f');
U('h1', '꽃잎 요정', 1, 2, 3);
U('h2', '등불 여우', 1, 1, 1, 출현(피해('randEnemy', 1)));
U('h3', '종이새 전령', 1, 1, 2, 출현(포인트(1)));
U('h4', '가시 검객', 2, 3, 2, '무자비');
U('h5', '달맞이 토끼', 2, 1, 4, 일몰(강화('self', 1, 0)));
U('h6', '연못 쌍둥이', 2, 2, 2, 출현(포인트(3)));
U('h7', '덩굴 무사', 3, 2, 4, 일출(강화('self', 1, 1)));
U('h8', '서리꽃', 3, 3, 4, 출현(강화('randEnemyUnit', -2, 0)));
S('f1', '꽃잎 부르기', 1, 포인트(3));
S('f2', '봄 잔치', 3, 뽑기(1), 포인트(4));
S('f3', '만개', 2, 강화('allyUnits', 1, 1));
S('f4', '흩날리는 칼날', 2, 피해('enemyUnit', 4));
U('f5', '정원지기', 3, 2, 4, 일몰(포인트(1)));
U('f6', '천년 고목', 4, 2, 7, 일출(회복('heroes', 1)));

영웅('guardian', 'a', '수호신', 'front', 2, 21, 영웅회복(6), [일몰(회복('self', 1), 회복('others', 1))], [일몰(회복('self', 1), 회복('others', 3), 포인트(2))]);
영웅('dawn', 'a', '여명의 기수', 'back', 2, 13, 제자리, [일출(강화('randAllyUnit', 1, 1))], [일출(강화('randAllyUnit', 2, 1))]);
영웅('war', 'a', '무신', 'front', 4, 17, 타격(4), ['무자비'], ['무자비', '치명']);
영웅('scholar', 'b', '학자 군주', 'back', 3, 17, 주문사용(5), [습득(포인트(1))], [습득(포인트(1)), 이어짐(주문할인(1))]);
영웅('admiral', 'b', '불굴의 명장', 'front', 2, 17, 포인트모으기(10), [일출(강화('self', 0, 1))], [일출(강화('self', 1, 1))]);
영웅('taoist', 'b', '떠돌이 술사', 'front', 3, 19, 제자리, [습득(피해('randEnemy', 1))], [습득(피해('randEnemy', 2))]);
영웅('hana', 'f', '꽃바람 무희', 'back', 2, 13, 제자리, [소환하면(강화('it', 0, 1))], [소환하면(강화('it', 1, 2))]);
영웅('haru', 'f', '하루살이 공주', 'front', 3, 15, 제자리, [일출(포인트(1))], [일출(포인트(2))]);

/** 기본 덱. 대천경 넷과 다섯 번째 덱은 여기, 나머지 세력은 themes.js. 카드 번호 뒤 숫자는 장수. */
globalThis.STARTERS = [];
globalThis.deck = (name, heroes, str) => STARTERS.push({ name, heroes, cards: Object.fromEntries(str.split(' ').map(x => { const [i, n] = x.split(':'); return [i, +n]; })) });
globalThis.deckCount = d => Object.values(d.cards).reduce((a, b) => a + b, 0);
deck('천하무쌍', ['war', 'dawn'], 'a1:3 a2:3 a3:3 a5:3 a6:3 a7:2 a8:3 a9:3 a10:3 a11:3 c03:3 c04:3 c06:3 c09:2');
deck('먹과 번개', ['scholar', 'taoist'], 'a1:3 c01:3 c11:3 c15:3 b7:3 a3:3 h6:3 b2:3 b6:2 b3:2 b5:3 b10:2 c10:2 a10:3 b4:2');
deck('꽃 피는 날', ['hana', 'haru'], 'h1:3 h2:1 h3:3 f1:3 h4:3 h6:3 f3:3 f4:3 h7:3 h8:3 f2:3 f5:2 f6:1 c08:3 a10:3');
deck('굳건한 성문', ['guardian', 'dawn'], 'a1:3 a2:3 a3:3 a4:2 c02:3 c04:3 c05:3 c07:3 a6:3 a7:3 a10:3 a11:2 b11:3 c13:2 a5:1');
}
