// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-31
// 임페라토르와 카이반: 영웅 6명씩, 유닛과 주문 54종씩. 적는 법은 cards.js 맨 위에 있다. 임페라토르는 포인트와 대비, 카이반은 습득과 회피.
{
const { 출현, 일출, 일몰, 습득, 대비, 소환하면, 피해, 회복, 강화, 부여, 제거, 뽑기, 포인트, 할인, 부르기, 되돌리기, 진화즉시, 이어짐, 게임시작, 포인트마다, 큰유닛, 만들기, 덱에넣기, 찾기, 모두찾기, 채우기, 소환, 최대정신, 비용고정, 고정, 돌아가기 } = Words, { 제자리, 함선소환, 함선처치, 정신한계, 공격력달성, 카드사용 } = Conds;

/* ---------- 임페라토르 54: 포인트와 대비 ---------- */
{
const { 유닛, 주문, 영웅 } = cardMaker('west'), U = 유닛('u'), S = 주문('u'), 함선 = (...x) => { U(...x).tag = '함선'; };
함선('u01', '쪽배', 1, 1, 1, 출현(포인트(2)));
함선('u02', '고깃배', 2, 1, 2, 대비(뽑기(1)));
함선('u03', '정찰선', 2, 2, 2, 대비(강화('self', 1, 1)));
함선('u04', '돌격선', 3, 4, 2, '무자비');
함선('u05', '쌍돛 상선', 3, 2, 3, 출현(뽑기(1)));
함선('u06', '포격선', 4, 3, 4, 일출(피해('randEnemyUnit', 1)));
함선('u07', '보급선', 4, 2, 5, 일출(포인트(1)));
함선('u08', '철갑선', 5, 4, 6, '저항');
함선('u09', '잠수정', 5, 5, 5, '회피');
함선('u10', '유령선', 6, 4, 5, 출현(피해('enemyUnits', 2)));
함선('u11', '대형 범선', 7, 6, 6, 출현(포인트(5)));
함선('u12', '여명의 기함', 9, 8, 8, 출현(피해('enemies', 'ships')));
U('u13', '등대지기', 3, 1, 4, 일출(강화('randShip', 1, 1)));
U('u14', '노련한 조타수', 2, 2, 2, 출현(포인트(3)));
S('u15', '돛 올리기', 2, 강화('ships', 1, 1));
S('u16', '철판 덧대기', 2, 강화('allyUnit', 1, 3), 부여('allyUnit', '저항'));
S('u17', '일제 포격', 3, 피해('enemy', 4));
S('u18', '출항 신호', 2, { ...뽑기(1), ship: 2 });
S('u19', '항해 지도', 3, 뽑기(2));
U('u20', '견습 기사', 1, 1, 1, 대비(포인트(2)));
U('u21', '성문 방패수', 2, 2, 2, 대비(강화('self', 0, 2)));
U('u22', '거리의 나팔수', 2, 1, 3, 대비(포인트(3)));
U('u23', '빵집 주인', 2, 1, 4, 출현(회복('heroes', 2)));
U('u24', '깃발 기사', 3, 2, 3, 출현(강화('allyUnits', 1, 0)));
U('u25', '돌진 창기병', 3, 3, 3, 대비(포인트(3)));
U('u26', '백합 기사', 4, 3, 4, '회피');
U('u27', '그리핀 기수', 4, 5, 3, '무자비');
U('u28', '원탁의 기사', 5, 3, 4, 출현(강화('allyUnits', 1, 1)));
U('u29', '성채 대장', 6, 4, 6, 출현(강화('allyUnits', 0, 2)));
U('u30', '용의 기사', 7, 5, 6, 출현(피해('enemyUnits', 2)));
S('u31', '사람들의 행진', 2, 부르기(2));
S('u32', '돌격 나팔', 4, 강화('allyUnits', 1, 1), 포인트(4));
S('u33', '성벽 쌓기', 3, 강화('allyUnits', 0, 2), 뽑기(1));
S('u34', '기사 서임', 2, 강화('allyUnit', 2, 2));
S('u35', '왕의 심판', 4, 제거('strongEnemy'));
S('u36', '대성당의 종', 3, 회복('allies', 3));
U('u37', '대장간 조수', 1, 1, 1, 일출(포인트(1)));
U('u38', '톱니 기술자', 2, 2, 2, 일몰(강화('self', 0, 1)));
U('u39', '증기 일꾼', 3, 1, 4, 일출(강화('self', 1, 0)));
U('u40', '태엽 병정', 3, 2, 3, '치명');
U('u41', '방패 도금사', 3, 2, 3, 출현(강화('allyUnit', 0, 2), 부여('allyUnit', '저항')));
U('u42', '공방 감독', 4, 3, 4, 출현(포인트(4)));
U('u43', '강철 골렘', 6, 5, 8, '저항');
U('u44', '증기 기관차', 7, 7, 6, '무자비');
S('u45', '설계도', 2, 뽑기(1), 할인(1));
S('u46', '룬 새기기', 2, 강화('ally', 1, 1), 부여('ally', '무자비'));
S('u47', '감기는 태엽', 2, 강화('allyUnit', 1, 1), 뽑기(1));
S('u48', '쌍날 연마', 4, 강화('allyUnit', 2, 1), 부여('allyUnit', '치명'));
S('u49', '톱니 폭발', 3, 피해('enemyUnits', 2), 포인트(2));
S('u50', '마법 방벽', 2, 부여('ally', '회피'), 뽑기(1));
S('u51', '신호탄', 1, 피해('enemyUnit', 2), 포인트(1));
S('u52', '흩어지는 산탄', 2, 피해('enemyUnit', 4));
S('u53', '왕관 앞의 저울', 3, 제거('enemyUnit', { atk: 3 }));
S('u54', '바다 밑으로', 5, 제거('enemyUnit'), 뽑기(1));

영웅('navigator', 'u', '폭풍의 항해사', 'back', 2, 12, 함선소환(3), [일출(할인(1))], [일출(할인(2))]);
영웅('gunner', 'u', '함포 사령관', 'front', 3, 13, 함선처치(2), [일몰(피해('randEnemy', 2))], [일몰(피해('randEnemy', 3))]);
영웅('lionking', 'u', '사자왕', 'back', 3, 14, 제자리, [일출(강화('randAllyUnit', 1, 0))], [일출(강화('randAllyUnit', 2, 1))]);
영웅('orator', 'u', '광장의 연설가', 'front', 3, 15, 제자리, [소환하면(포인트(1))], [소환하면(포인트(2))]);
영웅('smith', 'u', '룬 대장장이', 'front', 2, 14, 제자리, [일출(강화('self', 1, 0))], [일출(강화('self', 2, 0))]);
영웅('inventor', 'u', '태엽 발명가', 'back', 2, 12, 제자리, [일출(포인트(1))], [일출(포인트(2))]);
}

/* ---------- 카이반 54: 습득과 회피 ---------- */
{
const { 유닛, 주문, 영웅 } = cardMaker('sand'), U = 유닛('p'), S = 주문('p');
/* 대전 가운데 만들어지는 카드. 덱에는 넣을 수 없다 */
const token = d => { d.token = true; };
token(S('x1', '불씨', 3, 피해('enemy', 3)));
token(U('x2', '불을 다스리는 자', 9, 7, 9, 출현(제거('enemyUnits', { fire: true }))));
token(U('x3', '태양 병사', 3, 3, 2, '치명', '무자비'));
token(S('x4', '불멸 조각', 2, 강화('allyUnits', 1, 0)));
U('p01', '불씨 정령', 1, 1, 1, 출현(만들기('x1', 1)));
U('p02', '뱀 조련사', 2, 1, 4, 습득(강화('randEnemyUnit', -1, 0)));
U('p03', '물병 정령', 3, 3, 3, 일출(회복('heroes', 1)));
U('p04', '불꽃 무희', 3, 2, 3, 습득(피해('enemyUnits', 1)));
U('p05', '떠도는 시인', 3, 2, 4, 습득(회복('heroes', 1)));
U('p06', '모래시계 점술가', 3, 1, 4, 일출(할인(1)));
U('p07', '성화의 수호자', 4, 3, 5, 습득(강화('self', 1, 0)));
U('p08', '정령 부르는 이', 4, 3, 4, 습득(강화('randAllyUnit', 1, 1)));
U('p09', '별 관측사', 5, 2, 6, 일출(포인트(2)));
U('p10', '회오리 정령', 5, 3, 4, 출현(피해('enemyUnits', 2)));
U('p11', '램프의 정령', 6, 5, 6, 출현(포인트(5)));
U('p12', '검은 뿔 마신', 7, 6, 6, 출현(피해('enemyUnit', 5)));
U('p13', '모래 거인', 7, 7, 8, '저항');
S('p14', '정화의 불', 3, 피해('enemy', 4));
S('p15', '불의 고리', 4, 피해('enemyUnits', 3));
S('p16', '별자리 읽기', 2, 뽑기(1), 할인(1));
S('p17', '세 가지 소원', 5, 뽑기(3));
S('p18', '정령의 계약', 3, 포인트(6));
S('p19', '램프 문지르기', 2, 뽑기(1), 포인트(3));
U('p20', '등불 소년', 1, 1, 1, 습득(포인트(1)));
U('p21', '모래 여우', 2, 2, 3, 출현(피해('randEnemyHero', 1)));
U('p22', '석류 정원사', 2, 1, 3, 출현(최대정신(1)));
U('p23', '폐허의 파수꾼', 2, 2, 3, 출현(포인트(2)));
U('p24', '돌아온 병사', 3, 3, 3, 대비(강화('self', 1, 1)));
U('p25', '사막 표범', 3, 4, 2, '무자비');
U('p26', '성을 쌓는 석공', 4, 3, 4, 출현(최대정신(1)));
U('p27', '청동 사자상', 5, 4, 7, '저항');
U('p28', '날개 달린 황소', 6, 6, 6, 출현(포인트(4)));
U('p29', '불새', 7, 6, 5, '회피', 출현(만들기('x4', 1)));
U('p30', '왕관을 되찾은 이', 8, 7, 7, 출현(피해('enemyUnits', 3)));
U('p31', '세 머리 용', 9, 8, 8, 출현(제거('enemyUnit')));
S('p32', '재에서 재로', 1, 제거('allyUnit'), 뽑기(2));
S('p33', '다시 모인 백성', 2, 부르기(2));
S('p34', '왕의 칙령', 5, 강화('allyUnits', 2, 1));
S('p35', '하늘 불기둥', 6, 제거('enemyUnit'), 피해('enemyHeroes', 2));
U('p36', '바람매', 1, 1, 1, '회피');
U('p37', '양탄자 상인', 2, 1, 2, 출현(뽑기(1)));
U('p38', '바람 요정', 2, 2, 2, '회피');
U('p39', '낙타 기병', 3, 3, 3, 출현(포인트(3)));
U('p40', '밤 시장 자객', 3, 2, 2, '무자비', '치명');
U('p41', '전갈 사수', 4, 3, 4, 출현(피해('randEnemyUnit', 2)));
U('p42', '양탄자 기수', 3, 3, 2, '회피');
U('p43', '쌍검 무사', 5, 4, 5, '치명');
U('p44', '왕의 전차', 5, 5, 5, 출현(포인트(4)));
U('p45', '궁정 서기관', 3, 2, 3, 습득(포인트(1)));
U('p46', '수정 풍뎅이', 1, 1, 1, 출현(포인트(2)));
S('p47', '돌아오는 바람', 1, 부여('ally', '회피'));
S('p48', '하늘을 나는 양탄자', 1, 포인트(3));
S('p49', '신기루', 4, 되돌리기('enemyUnit'), 뽑기(1));
S('p50', '푸른 타일 부적', 2, 강화('ally', 0, 2), 부여('ally', '회피'));
S('p51', '모래 한 줌', 1, 피해('enemyUnit', 2), 회복('heroes', 1));
S('p52', '햇볕에 달군 유리', 2, 피해('enemyUnit', 3), 피해('randEnemyHero', 1));
S('p53', '모래에 묻기', 2, 제거('enemyUnit', { hurt: true }), 포인트(1));
S('p54', '사막의 눈', 7, 제거('randEnemyUnit', { times: 2 }), 뽑기(1));

영웅('magus', 'p', '불의 사제', 'back', 2, 14, 카드사용('x1', 4), [게임시작(덱에넣기('x1', 7)), 일출(찾기('x1'))], [진화즉시(덱에넣기('x2', 1), 모두찾기('x1')), 일출(찾기('x2'))]);
영웅('genielord', 'p', '정령의 군주', 'front', 3, 12, 제자리, [습득(강화('randAllyUnit', 1, 1))], [습득(강화('randAllyUnit', 2, 2))]);
영웅('sunking', 'p', '태양의 왕', 'front', 4, 15, 정신한계(10), ['무자비'], ['무자비', 진화즉시({ ...강화('allyUnits', 2, 1), old: true }, 채우기('x3')), 일출(소환('x3', 1))]);
영웅('greatbird', 'p', '불멸의 신조', 'back', 2, 17, 카드사용('x4', 3), [큰유닛(4, 만들기('x4', 1))], [진화즉시(만들기('x4', 3)), 이어짐(비용고정('x4', 0)), 일출(만들기('x4', 1))]);
영웅('windlady', 'p', '바람의 여왕', 'back', 2, 18, 제자리, [일출(부여('randAllyUnit', '회피'))], [일출(부여('randAllyUnit', '회피'), 포인트(1))]);
영웅('duneprince', 'p', '모래언덕의 왕자', 'front', 4, 18, 공격력달성(6), [포인트마다(5, 강화('self', 1, 0))], [이어짐(고정), 일몰(피해('weakEnemy', 'atk'), 돌아가기(4))]);
}

deck('푸른 바다 함대', ['navigator', 'gunner'], 'u01:3 u03:3 u02:1 u05:3 u06:2 u07:3 u08:3 u09:3 u10:3 u11:3 u12:2 u13:2 u14:2 u15:2 u17:3 u18:2');
deck('광장의 깃발', ['lionking', 'orator'], 'u20:3 u21:2 u22:3 u23:1 u14:3 u24:3 u25:3 u26:3 u27:3 u28:3 u29:2 u30:3 u31:3 u32:3 u34:2');
deck('톱니 공방', ['smith', 'inventor'], 'u37:3 u38:3 u39:3 u40:3 u41:2 u42:3 u43:3 u44:2 u45:2 u46:3 u47:2 u48:2 u49:3 u50:3 u35:1 u14:2');
deck('등불의 정령', ['magus', 'genielord'], 'p01:3 p02:3 p03:3 p04:2 p05:3 p07:3 p08:2 p09:2 p10:2 p11:3 p12:2 p18:2 p19:3 p20:2 p45:3 p51:2');
deck('다시 선 왕국', ['sunking', 'greatbird'], 'p20:3 p22:3 p23:3 p24:3 p25:3 p26:3 p27:3 p28:3 p29:2 p30:2 p03:3 p35:2 p39:3 p44:1 p14:3');
deck('바람의 기수', ['windlady', 'duneprince'], 'p36:3 p38:3 p39:3 p25:3 p41:3 p42:3 p44:3 p43:3 p40:3 p48:3 p14:2 p18:2 p46:2 p29:2 p28:2');
// 직접 타격과 제거 주문을 쓰는 덱, 세력마다 하나
deck('붓끝의 심판', ['admiral', 'scholar'], 'a1:3 c11:3 h6:3 b2:3 a3:3 b3:3 b4:3 b5:3 b6:3 c08:3 c15:3 c17:2 c18:1 c13:2 c09:2');
deck('저울과 포성', ['lionking', 'orator'], 'u20:3 u14:3 u22:3 u25:3 u24:3 u27:3 u26:3 u28:3 u30:2 u32:3 u51:2 u52:3 u53:2 u54:2 u17:2');
deck('모래의 눈', ['magus', 'duneprince'], 'p01:2 p23:3 p21:3 p39:3 p04:3 p40:2 p07:2 p43:3 p44:3 p48:3 p51:1 p52:3 p53:3 p14:3 p18:3');
/** 카드 번호와 game-icons 이름. 덱 목록의 작은 그림표에 쓴다. tools/icons.py가 읽어 js/icons.js를 만든다 */
globalThis.CARD_ICONS = {"dawn": "mounted-knight", "u01": "paper-boat", "u02": "boat-fishing", "u03": "sailboat", "u04": "drakkar-dragon", "u05": "shooner-sailboat", "u06": "galley", "u07": "cargo-ship", "u08": "iron-hulled-warship", "u09": "mini-submarine", "u10": "ship-wreck", "u11": "galleon", "u12": "battleship", "u13": "lighthouse", "u14": "ship-wheel", "u15": "sail", "u16": "metal-plate", "u17": "cannon-shot", "u18": "anchor", "u19": "treasure-map", "u20": "visored-helm", "u21": "round-shield", "u22": "trumpet-flag", "u23": "bread", "u24": "vertical-banner", "u25": "spear-hook", "u26": "fleur-de-lys", "u27": "griffin-symbol", "u28": "round-table", "u29": "castle", "u30": "crested-helmet", "u31": "rally-the-troops", "u32": "hunting-horn", "u33": "brick-wall", "u34": "sword-altar", "u35": "gavel", "u36": "ringing-bell", "u37": "anvil-impact", "u38": "gears", "u39": "steam", "u40": "vintage-robot", "u41": "armor-blueprint", "u42": "factory", "u43": "metal-golem-head", "u44": "steam-locomotive", "u45": "archive-research", "u46": "rune-sword", "u47": "coiling-curl", "u48": "sword-smithing", "u49": "cogsplosion", "u50": "bolt-shield", "u51": "firework-rocket", "u52": "cannon-ball", "u53": "scales", "u54": "sinking-ship", "navigator": "compass", "gunner": "cannon", "lionking": "lion", "orator": "public-speaker", "smith": "hammer-drop", "inventor": "clockwork", "p01": "salamander", "p02": "cobra", "p03": "water-flask", "p04": "fire-dash", "p05": "harp", "p06": "sands-of-time", "p07": "fire-shield", "p08": "orb-wand", "p09": "telescope", "p10": "whirlwind", "p11": "magic-lamp", "p12": "devil-mask", "p13": "golem-head", "p14": "burning-embers", "p15": "fire-ring", "p16": "star-swirl", "p17": "star-formation", "p18": "scroll-unfurled", "p19": "lantern-flame", "p20": "candle-light", "p21": "fox", "p22": "fruit-tree", "p23": "guarded-tower", "p24": "guards", "p25": "saber-toothed-cat-head", "p26": "stone-crafting", "p27": "lion", "p28": "charging-bull", "p29": "winged-emblem", "p30": "queen-crown", "p31": "hydra", "p32": "burning-eye", "p33": "three-friends", "p34": "quill", "p35": "flame-tunnel", "p36": "crow-dive", "p37": "rolled-cloth", "p38": "fairy-wings", "p39": "camel", "p40": "curvy-knife", "p41": "scorpion", "p42": "crossed-air-flows", "p43": "crossed-sabres", "p44": "chariot", "p45": "scroll-quill", "p46": "gold-scarab", "p47": "wind-hole", "p48": "wind-slap", "p49": "oasis", "p50": "gem-necklace", "p51": "powder", "p52": "glass-shot", "p53": "quicksand", "p54": "dust-cloud", "magus": "fire-spell-cast", "genielord": "djinn", "sunking": "sun", "greatbird": "eagle-head", "windlady": "feathered-wing", "duneprince": "turban", "x1": "thrown-charcoal", "x2": "fire-wave", "x3": "spartan-helmet", "x4": "feather", "c15": "pine-tree", "c16": "ink-swirl", "c17": "candle-flame", "c18": "large-paint-brush", "c08": "fire-silhouette", "c04": "unicorn", "a3": "horse-head", "war": "warlord-helmet", "b8": "swan-breeze"};
}
