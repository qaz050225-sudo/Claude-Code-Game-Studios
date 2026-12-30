// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명을 키워 보석을 깨는 카드 대전이 재미있는가?
// Date: 2026-12-27
// 임페라토르 테마와 카이반 테마: 영웅 6명씩, 유닛과 주문 54종씩. 임페라토르는 함선, 집결, 생산. 카이반은 정령과 습득, 부흥, 순풍. 카드 문구는 효과 데이터에서 만들어 서로 어긋나지 않는다.
{
const D = DEFS;
const on = (w, ...ops) => ({ on: w, do: ops }), rise = (n, ...ops) => ({ on: 'revive', n, do: ops }), make = n => ({ op: 'make', n }), forge = k => ({ op: 'forge', k }), team = (t, a, h, to = 'tribe') => ({ op: 'buff', to, a, h, trait: t }), seek = (t, n) => ({ op: 'seek', trait: t, n });
const dmg = (to, n) => ({ op: 'dmg', to, n }), buff = (to, a, h) => ({ op: 'buff', to, a, h }), heal = (to, n) => ({ op: 'heal', to, n }), draw = n => ({ op: 'draw', n });
const give = (to, k) => ({ op: 'kw', to, k }), kill = to => ({ op: 'destroy', to }), cheap = n => ({ op: 'cheapCard', n }), mind = n => ({ op: 'mind', n }), spawn = (times = 1) => ({ op: 'spawn', times }), recall = (n = 0, to = 'target') => ({ op: 'recall', to, n }), again = { op: 'copySelf' };

/* ---------- 문구 만들기 ---------- */
const WHEN = { appear: '출현', will: '의지', attack: '공격', learn: '습득', sunrise: '일출', sunset: '일몰', prep: '대비', resolve: '결심', rally: '집결', drift: '순풍' };
const PICK = { ally: '아군 하나', allyUnit: '아군 유닛 하나', enemy: '적 유닛 또는 영웅 하나', enemyUnit: '적 유닛 하나' };
const TO = { self: '이 유닛', enemyUnits: '모든 적 유닛', enemyHeroes: '모든 적 영웅', enemies: '모든 적 유닛과 영웅', heroes: '모든 아군 영웅', allies: '모든 아군', allyUnits: '모든 아군 유닛', randEnemy: '무작위 적 유닛 또는 영웅', randEnemyUnit: '무작위 적 유닛 하나', randEnemyHero: '무작위 적 영웅', randAllyUnit: '무작위 아군 유닛 하나', strongEnemy: '공격력이 가장 높은 적 유닛 하나', beside: '그 양옆 유닛' };
/** 조건이 붙은 대상 앞에 적는 말 */
const IF = w => w ? [w.hp !== undefined && `체력이 ${w.hp} 이하인 `, w.atk !== undefined && `공격력이 ${w.atk} 이상인 `, w.hurt && '체력이 깎인 '].filter(Boolean).join('') : '';
const josa = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 0xAC00) % 28 ? a : b), sg = (n, plus) => (n < 0 ? '-' : n > 0 || plus ? '+' : '-') + Math.abs(n);
const say = (o, d) => {
  const to = o.to === 'target' ? PICK[d.target] : { tribe: `모든 아군 ${o.trait}`, otherTribe: `다른 모든 아군 ${o.trait}`, randTribe: `무작위 아군 ${o.trait} 하나` }[o.to] || TO[o.to];
  switch (o.op) {
    case 'dmg': return o.fleet ? `${to}에게, 이번 게임에 내가 소환한 다른 함선의 수만큼 피해 (최대 ${o.fleet})` : `${to}에게 피해 ${o.n}${o.per ? `. 내 ${o.per}마다 피해 +1` : ''}`;
    case 'heal': return `${to}의 체력을 ${o.n} 회복`;
    case 'buff': { const down = o.a < 0 || o.h < 0; return `${to}에게 ${sg(o.a, !down)}/${sg(o.h, !down)}`; }
    case 'draw': return `카드 ${o.n}장 뽑기`;
    case 'kw': return `${to}에게 ${o.k}`;
    case 'destroy': return `${IF(o.if)}${o.times > 1 ? to.replace('하나', '둘') + '을' : josa(to, '을', '를')} 제거`;
    case 'cheapCard': return `패의 무작위 ${o.trait || '카드'} 비용 -${o.n}`;
    case 'make': return `생산 ${o.n}번`;
    case 'forge': return `내 생산품에 ${o.k}`;
    case 'seek': return `덱에서 ${o.trait} 1장을 뽑고 비용 -${o.n}`;
    case 'mind': return `정신 +${o.n}`;
    case 'spawn': return `비용이 1인 무작위 ${THEMES[d.theme]} 유닛을 ${o.times > 1 ? `${o.times}번 ` : ''}소환`;
    case 'recall': return d.target === 'enemyUnit' && o.to === 'target' ? `${josa(to, '을', '를')} 상대 패로 되돌리기` : `${josa(o.to === 'self' ? '이 유닛' : to, '을', '를')} 패로 ${o.n ? `되돌리고 비용 -${o.n}` : '되돌리기'}`;
    case 'copySelf': return '이 카드의 복사본을 패에 만들기';
  }
};
const write = d => [d.kw.join(', '), ...d.ab.map(a => (a.on === 'cast' ? '' : a.on === 'revive' ? `부흥 ${a.n}: ` : `${WHEN[a.on]}: `) + a.do.reduce((r, o, i) => { const q = a.do[i - 1]; if (o.op === 'kw' && q && q.to === o.to && (q.op === 'buff' || q.op === 'kw')) r[r.length - 1] += `, ${o.k}`; else r.push(say(o, d)); return r; }, []).join('. ')), d.floor && `이 카드 비용은 최소 ${d.floor}`].filter(Boolean).join('. ');

let theme = 'west', nat = 'u';
const add = (d, icon) => { d.text ??= write(d); D[d.id] = d; ICONS_FOR[d.id] = icon; };
const ICONS_FOR = globalThis.CARD_ICONS = { dawn: 'mounted-knight' }; // 카드 id -> game-icons 이름. tools/icons.py가 읽어 js/icons.js를 만든다
/** 유닛: id, 이름, 비용, 공격력, 체력, 아이콘, {kw, ab, trait, target, floor(비용이 내려갈 수 있는 끝)} */
const U = (id, name, cost, atk, hp, icon, x = {}) => add({ id, nat, theme, type: 'unit', name, cost, atk, hp, kw: [], ab: [], ...x }, icon);
const S = (id, name, cost, icon, target, ...ops) => add({ id, nat, theme, type: 'spell', name, cost, target, kw: [], ab: [{ on: 'cast', do: ops }] }, icon);
const hero = (id, name, atk, hp, icon, x) => { const d = { id, nat, theme, type: 'hero', name, atk, hp, kw: [], ab: [], need: 'evo_' + id, ...x }; add(d, icon); HEROES[id] = d; };
const W = (kw, ...ab) => ({ kw, ab }), A = (...ab) => ({ ab }), T = (target, ...ops) => ({ target, ab: [on('appear', ...ops)] }), X = (trait, x = {}) => ({ trait, ...x });

/* ---------- 임페라토르 54 ---------- */
// 함선 19: 함선끼리 서로 키우고, 많이 띄울수록 기함과 포격이 세진다
const SHIP = '함선', V = x => X(SHIP, x);
U('u01', '쪽배', 1, 1, 1, 'paper-boat', V(A(on('appear', { ...cheap(1), trait: SHIP }))));
U('u02', '고깃배', 2, 1, 3, 'boat-fishing', V(A(on('will', draw(1)))));
U('u03', '정찰선', 2, 2, 2, 'sailboat', V(A(on('prep', buff('self', 1, 1)))));
U('u04', '돌격선', 3, 3, 2, 'drakkar-dragon', V(W(['기습'])));
U('u05', '쌍돛 상선', 3, 2, 3, 'caravel', V(A(on('appear', draw(1)))));
U('u06', '포격선', 4, 3, 4, 'galley', V(A(on('attack', dmg('randEnemyUnit', 2)))));
U('u07', '보급선', 4, 2, 5, 'cargo-ship', V(A(on('sunrise', team(SHIP, 1, 0, 'otherTribe')))));
U('u08', '철갑선', 5, 3, 5, 'iron-hulled-warship', V(W(['수비', '저항'])));
U('u09', '잠수정', 5, 4, 3, 'mini-submarine', V(W(['치명'])));
U('u10', '유령선', 6, 5, 5, 'ship-wreck', V(A(on('will', dmg('enemyUnits', 2)))));
U('u11', '대형 범선', 7, 6, 6, 'galleon', V(A(on('resolve', team(SHIP, 1, 1)))));
U('u12', '여명의 기함', 9, 8, 8, 'battleship', V(W(['저항'], on('appear', { ...dmg('enemies', 0), fleet: 4 }))));
U('u13', '등대지기', 3, 1, 4, 'lighthouse', W(['수비'], on('sunrise', team(SHIP, 1, 1, 'randTribe'))));
U('u14', '노련한 조타수', 2, 2, 2, 'ship-wheel', A(on('appear', team(SHIP, 1, 0))));
S('u15', '돛 올리기', 2, 'sail', null, team(SHIP, 1, 2));
S('u16', '철판 덧대기', 2, 'metal-plate', 'allyUnit', buff('target', 0, 3), give('target', '저항'));
S('u17', '일제 포격', 3, 'cannon-shot', 'enemy', { ...dmg('target', 2), per: SHIP });
S('u18', '출항 신호', 2, 'anchor', null, seek(SHIP, 2));
S('u19', '항해 지도', 3, 'treasure-map', null, draw(2));
// 집결 17: 유닛이 충분히 모이면(rally_at) 모두가 강해진다
U('u20', '견습 기사', 1, 1, 2, 'visored-helm', A(on('rally', buff('self', 1, 0))));
U('u21', '성문 방패수', 2, 1, 3, 'round-shield', W(['수비'], on('rally', buff('self', 1, 0))));
U('u22', '거리의 나팔수', 2, 2, 2, 'trumpet-flag', A(on('rally', draw(1))));
U('u23', '빵집 주인', 2, 1, 3, 'bread', A(on('rally', heal('heroes', 2))));
U('u24', '깃발 기사', 3, 2, 2, 'knight-banner', A(on('rally', buff('allyUnits', 1, 0))));
U('u25', '돌진 창기병', 3, 3, 2, 'spear-hook', W(['기습']));
U('u26', '백합 기사', 4, 3, 3, 'fleur-de-lys', W(['회복'], on('rally', buff('self', 1, 0))));
U('u27', '그리핀 기수', 4, 3, 2, 'griffin-symbol', W(['기습'], on('will', spawn())));
U('u28', '원탁의 기사', 5, 3, 4, 'round-table', A(on('rally', buff('allyUnits', 1, 0))));
U('u29', '성채 대장', 6, 4, 6, 'castle', W(['수비'], on('rally', buff('allyUnits', 0, 2))));
U('u30', '용의 기사', 7, 5, 6, 'crested-helmet', A(on('rally', dmg('enemyUnits', 2))));
S('u31', '사람들의 행진', 3, 'rally-the-troops', null, spawn(2));
S('u32', '돌격 나팔', 4, 'hunting-horn', null, buff('allyUnits', 1, 1));
S('u33', '성벽 쌓기', 3, 'brick-wall', null, buff('allyUnits', 0, 2), draw(1));
S('u34', '기사 서임', 2, 'sword-altar', 'allyUnit', buff('target', 1, 1), give('target', '수비'));
S('u35', '왕의 심판', 4, 'gavel', null, kill('strongEnemy'));
S('u36', '대성당의 종', 3, 'ringing-bell', null, heal('allies', 3), draw(1));
// 생산 14: 생산품 하나를 계속 키워 영웅에게 입힌다
U('u37', '대장간 조수', 1, 1, 1, 'anvil-impact', A(on('appear', make(1))));
U('u38', '톱니 기술자', 2, 1, 2, 'gears', A(on('appear', make(1))));
U('u39', '증기 일꾼', 3, 2, 3, 'steam', A(on('sunrise', make(1))));
U('u40', '태엽 병정', 3, 2, 3, 'vintage-robot', A(on('will', make(1))));
U('u41', '방패 도금사', 3, 2, 2, 'armor-blueprint', A(on('appear', make(1), forge('수비'))));
U('u42', '공방 감독', 4, 2, 4, 'factory', A(on('appear', make(2))));
U('u43', '강철 골렘', 6, 4, 5, 'metal-golem-head', W(['저항'], on('sunset', make(1))));
U('u44', '증기 기관차', 7, 6, 6, 'steam-locomotive', A(on('resolve', make(3))));
S('u45', '설계도', 2, 'archive-research', null, make(2));
S('u46', '룬 새기기', 2, 'rune-sword', null, make(1), forge('저항'));
S('u47', '감기는 태엽', 2, 'coiling-curl', null, make(1), forge('회복'));
S('u48', '쌍날 연마', 4, 'sword-smithing', null, make(1), forge('치명'));
S('u49', '톱니 폭발', 3, 'cogsplosion', null, dmg('enemyUnits', 2), make(1));
S('u50', '마법 방벽', 2, 'bolt-shield', 'ally', give('target', '무적'), make(1));
// 상대 유닛을 직접 노리는 주문 4
S('u51', '신호탄', 1, 'firework-rocket', 'enemyUnit', dmg('target', 1), buff('randAllyUnit', 1, 0));
S('u52', '흩어지는 산탄', 2, 'cannon-ball', 'enemyUnit', dmg('target', 2), dmg('beside', 1));
S('u53', '왕관 앞의 저울', 3, 'scales', 'enemyUnit', { ...kill('target'), if: { atk: 4 } });
S('u54', '바다 밑으로', 5, 'sinking-ship', 'enemyUnit', kill('target'));
add({ id: 'prod', nat, theme, type: 'unit', token: true, fixed: true, name: '생산품', cost: 2, atk: 1, hp: 1, kw: ['장착'], ab: [], text: '장착. 생산할 때마다 +1/+1. 비용은 언제나 2. 붙은 키워드도 함께 장착된다' }, 'gear-hammer');
hero('navigator', '폭풍의 항해사', 2, 16, 'compass', { ab: [{ on: 'aSummon', trait: SHIP, once: true, do: [buff('it', 1, 1)] }], count: { on: 'aSummon', trait: SHIP }, text: '라운드마다 처음 소환한 함선에게 +1/+1', cond: '함선 {n}번 소환', back: { text: '일출: 패의 무작위 함선 비용 -1', ab: [on('sunrise', { ...cheap(1), trait: SHIP })] }, evo: { a: 2, h: 2, ab: [{ on: 'aSummon', trait: SHIP, do: [cheap(1), dmg('randEnemy', 2)] }], text: '함선을 소환할 때마다 패의 무작위 카드 비용 -1. 무작위 적 유닛 또는 영웅에게 피해 2' } });
hero('gunner', '함포 사령관', 3, 16, 'cannon', { ab: [{ on: 'aAttack', trait: SHIP, once: true, do: [buff('it', 1, 0)] }], count: { on: 'aAttack', trait: SHIP }, text: '라운드마다 처음 공격한 함선에게 +1/+0', cond: '함선이 {n}번 공격', back: { text: '라운드마다 처음 함선이 공격하면 무작위 적 유닛 하나에게 피해 1', ab: [{ on: 'aAttack', trait: SHIP, once: true, do: [dmg('randEnemyUnit', 1)] }] }, evo: { a: 2, h: 3, ab: [{ on: 'aAttack', trait: SHIP, do: [dmg('enemies', 1)] }], text: '함선이 공격할 때마다 모든 적 유닛과 영웅에게 피해 1' } });
hero('lionking', '사자왕', 3, 16, 'lion', { ab: [on('sunrise', buff('randAllyUnit', 1, 0))], count: { on: 'aSummon' }, text: '일출: 무작위 아군 유닛 하나에게 +1/+0', cond: '유닛 {n}번 소환', back: { text: '집결에 필요한 유닛이 하나 줄어든다' }, evo: { a: 2, h: 2, twice: 'rally', text: '아군 유닛의 집결이 한 번 더 발동한다' } });
hero('orator', '광장의 연설가', 2, 15, 'public-speaker', { ab: [{ on: 'aRally', once: true, do: [draw(1)] }], count: { on: 'aRally' }, text: '라운드마다 처음 집결이 발동하면 카드 1장 뽑기', cond: '집결 {n}번 발동', back: { text: '라운드마다 처음 집결이 발동하면 무작위 아군 유닛 하나에게 +1/+1', ab: [{ on: 'aRally', once: true, do: [buff('randAllyUnit', 1, 1)] }] }, evo: { a: 1, h: 3, ab: [on('sunrise', spawn())], text: '일출: 비용이 1인 무작위 임페라토르 유닛을 소환' } });
hero('smith', '룬 대장장이', 2, 17, 'hammer-drop', { ab: [{ on: 'aEquip', do: [buff('it', 0, 1)] }], count: { on: 'aEquip' }, text: '장착할 때마다 그 아군에게 +0/+1', cond: '{n}번 장착', back: { text: '라운드마다 처음 장착하면 그 아군에게 +1/+0. 정신 +1', ab: [{ on: 'aEquip', once: true, do: [buff('it', 1, 0), mind(1)] }] }, evo: { a: 2, h: 3, ab: [{ on: 'aEquip', do: [buff('it', 1, 0), draw(1)] }], text: '장착할 때마다 그 아군에게 +1/+0. 카드 1장 뽑기' } });
hero('inventor', '태엽 발명가', 2, 16, 'clockwork', { ab: [on('sunrise', make(1))], count: { on: 'aMake' }, text: '일출: 생산 1번', cond: '생산 {n}번', back: { text: '라운드마다 처음 생산하면 무작위 아군 유닛 하나에게 +1/+1', ab: [{ on: 'aMake', once: true, do: [buff('randAllyUnit', 1, 1)] }] }, evo: { a: 1, h: 2, ab: [{ on: 'aMake', do: [{ op: 'grow' }] }], text: '생산할 때마다 내 생산품에 +1/+1을 한 번 더' } });

/* ---------- 카이반 54 ---------- */
theme = 'sand'; nat = 'p';
// 정령과 습득 19: 주문을 쓰고 정령을 부른다
const GENIE = '정령', J = x => X(GENIE, x);
U('p01', '불씨 정령', 1, 1, 1, 'salamander', J(A(on('appear', dmg('randEnemy', 1)))));
U('p02', '뱀 조련사', 2, 1, 3, 'cobra', A(on('learn', buff('randEnemyUnit', -1, 0))));
U('p03', '물병 정령', 3, 3, 4, 'water-flask', J(A(on('sunrise', team(GENIE, 1, 1, 'randTribe')))));
U('p04', '불꽃 무희', 3, 3, 4, 'fire-dash', A(on('learn', dmg('enemyUnits', 1))));
U('p05', '떠도는 시인', 3, 2, 3, 'harp', A(on('learn', heal('heroes', 1))));
U('p06', '모래시계 점술가', 3, 1, 4, 'sands-of-time', A(on('sunrise', cheap(1))));
U('p07', '성화의 수호자', 4, 3, 6, 'fire-shield', W(['수비'], on('learn', buff('self', 1, 0))));
U('p08', '정령 부르는 이', 4, 3, 5, 'wizard-staff', A(on('learn', team(GENIE, 1, 1, 'randTribe'))));
U('p09', '별 관측사', 5, 2, 5, 'telescope', A(on('sunrise', draw(1))));
U('p10', '회오리 정령', 5, 4, 4, 'whirlwind', J(A(on('appear', dmg('enemyUnits', 2)))));
U('p11', '램프의 정령', 6, 5, 5, 'magic-lamp', J(A(on('appear', mind(3)))));
U('p12', '검은 뿔 마신', 7, 6, 6, 'devil-mask', J(T('enemyUnit', dmg('target', 4))));
U('p13', '모래 거인', 7, 6, 7, 'golem-head', J(A(on('resolve', dmg('enemyUnits', 2)))));
S('p14', '정화의 불', 3, 'burning-embers', 'enemy', dmg('target', 5));
S('p15', '불의 고리', 4, 'fire-ring', null, dmg('enemyUnits', 3));
S('p16', '별자리 읽기', 2, 'star-swirl', null, draw(1), cheap(1));
S('p17', '세 가지 소원', 5, 'star-formation', null, draw(3));
S('p18', '정령의 계약', 3, 'scroll-unfurled', null, team(GENIE, 2, 2));
S('p19', '램프 문지르기', 2, 'lantern-flame', null, seek(GENIE, 2));
// 부흥 16: 쓰러진 만큼 다시 일어선다
U('p20', '등불 소년', 1, 1, 1, 'candle-light', A(on('will', mind(1))));
U('p21', '모래 여우', 2, 2, 2, 'fox', A(on('will', dmg('randEnemyHero', 1))));
U('p22', '석류 정원사', 2, 1, 3, 'cherry', A(on('will', heal('heroes', 2))));
U('p23', '폐허의 파수꾼', 2, 2, 2, 'guarded-tower', A(rise(2, buff('self', 2, 1))));
U('p24', '돌아온 병사', 3, 3, 3, 'guards', A(rise(3, buff('self', 1, 2), give('self', '수비'))));
U('p25', '사막 표범', 3, 4, 1, 'saber-toothed-cat-head', W(['기습']));
U('p26', '성을 쌓는 석공', 4, 4, 4, 'stone-crafting', A(rise(3, buff('allyUnits', 1, 1))));
U('p27', '청동 사자상', 5, 4, 5, 'tiger-head', W(['저항'], on('will', dmg('randEnemyUnit', 3))));
U('p28', '날개 달린 황소', 6, 4, 7, 'bull', W(['수비'], rise(4, dmg('enemyUnits', 3))));
U('p29', '불새', 7, 5, 5, 'winged-emblem', A(on('will', again)));
U('p30', '왕관을 되찾은 이', 8, 7, 7, 'queen-crown', A(rise(5, dmg('enemies', 3))));
U('p31', '세 머리 용', 9, 8, 7, 'hydra', T('enemyUnit', kill('target')));
S('p32', '재에서 재로', 1, 'burning-eye', 'allyUnit', kill('target'), draw(1), mind(1));
S('p33', '다시 모인 백성', 2, 'three-friends', null, spawn(2));
S('p34', '왕의 칙령', 5, 'quill', null, buff('allyUnits', 2, 1));
S('p35', '하늘 불기둥', 6, 'flame-tunnel', 'enemyUnit', kill('target'), dmg('enemyHeroes', 2));
// 순풍과 공격 15: 치고 빠졌다가 더 싸게 돌아온다
U('p36', '바람매', 1, 2, 2, 'hawk-emblem', A(on('drift', dmg('randEnemy', 2))));
U('p37', '양탄자 상인', 2, 2, 3, 'rolled-cloth', A(on('drift', draw(1))));
U('p38', '바람 요정', 2, 3, 3, 'fairy-wings', { ...T('allyUnit', recall(2)), floor: 1 });
U('p39', '낙타 기병', 3, 4, 5, 'camel', A(on('attack', dmg('randEnemyHero', 1))));
U('p40', '밤 시장 자객', 3, 2, 1, 'curvy-knife', W(['기습', '치명']));
U('p41', '전갈 사수', 4, 4, 5, 'scorpion', A(on('attack', dmg('randEnemyUnit', 2))));
U('p42', '양탄자 기수', 3, 5, 4, 'red-carpet', A(on('drift', dmg('randEnemy', 4)), on('sunset', recall(0, 'self'))));
U('p43', '쌍검 무사', 5, 5, 5, 'crossed-sabres', W(['치명']));
U('p44', '왕의 전차', 5, 5, 6, 'chariot', A(on('attack', buff('allyUnits', 1, 0))));
U('p45', '궁정 서기관', 3, 2, 3, 'scroll-quill', A(on('prep', cheap(2)), on('drift', cheap(2))));
U('p46', '수정 풍뎅이', 1, 0, 2, 'gold-scarab', W(['장착', '저항']));
S('p47', '돌아오는 바람', 1, 'wind-hole', 'allyUnit', recall(3));
S('p48', '하늘을 나는 양탄자', 1, 'wind-slap', 'allyUnit', recall(1), draw(1));
S('p49', '신기루', 4, 'oasis', 'enemyUnit', recall());
S('p50', '푸른 타일 부적', 2, 'gem-necklace', 'ally', buff('target', 0, 2), give('target', '무적'));
// 상대 유닛을 직접 노리는 주문 4
S('p51', '모래 한 줌', 1, 'powder', 'enemyUnit', dmg('target', 1), heal('heroes', 1));
S('p52', '햇볕에 달군 유리', 2, 'glass-shot', 'enemyUnit', dmg('target', 2), dmg('randEnemyHero', 1));
S('p53', '모래에 묻기', 2, 'quicksand', 'enemyUnit', { ...kill('target'), if: { hurt: true } });
S('p54', '사막의 눈', 7, 'dust-cloud', null, { ...kill('randEnemyUnit'), times: 2 });
hero('magus', '불의 사제', 3, 17, 'fire-ray', { ab: [{ on: 'learn', once: true, do: [dmg('randEnemy', 1)] }], count: { on: 'aLearn' }, text: '라운드마다 처음 주문을 쓰면 무작위 적 유닛 또는 영웅에게 피해 1', cond: '아군 유닛의 습득 {n}번 발동', back: { text: '라운드마다 처음 주문을 쓰면 무작위 아군 유닛 하나에게 +1/+1', ab: [{ on: 'learn', once: true, do: [buff('randAllyUnit', 1, 1)] }] }, evo: { a: 1, h: 2, twice: 'learn', text: '아군 유닛의 습득이 한 번 더 발동한다' } });
hero('genielord', '정령의 군주', 2, 18, 'djinn', { ab: [{ on: 'sunrise', maxHand: 4, do: [draw(1)] }], count: { on: 'aSummon', trait: GENIE }, text: '일출: 패가 4장 이하이면 카드 1장 뽑기', cond: '정령 {n}번 소환', back: { text: '라운드마다 처음 정령을 소환하면 무작위 적 유닛 하나에게 피해 2', ab: [{ on: 'aSummon', trait: GENIE, once: true, do: [dmg('randEnemyUnit', 2)] }] }, evo: { a: 1, h: 2, ab: [{ on: 'aSummon', trait: GENIE, do: [buff('it', 2, 2)] }], text: '정령을 소환할 때마다 그 유닛에게 +2/+2' } });
hero('sunking', '태양의 왕', 3, 16, 'sun', { ab: [{ on: 'aDie', once: true, do: [buff('self', 1, 0)] }], count: { on: 'aRevive' }, text: '라운드마다 처음 아군 유닛이 제거되면 이 영웅에게 +1/+0', cond: '부흥 {n}번 발동', back: { text: '라운드마다 처음 아군 유닛이 제거되면 무작위 아군 유닛 하나에게 +1/+0', ab: [{ on: 'aDie', once: true, do: [buff('randAllyUnit', 1, 0)] }] }, evo: { a: 1, h: 4, twice: 'revive', text: '부흥이 한 번 더 발동한다' } });
hero('greatbird', '불멸의 신조', 2, 17, 'eagle-head', { kw: ['회복'], count: { on: 'aDie' }, text: '회복', cond: '아군 유닛 {n}번 제거', back: { text: '라운드마다 처음 아군 유닛이 제거되면 모든 아군 영웅의 체력을 1 회복', ab: [{ on: 'aDie', once: true, do: [heal('heroes', 1)] }] }, evo: { a: 2, h: 2, ab: [{ on: 'aDie', once: true, do: [{ op: 'copyIt' }] }], text: '회복. 라운드마다 처음 제거된 아군 유닛의 복사본을 패에 만든다', now: '회복. 라운드마다 처음 제거된 아군 유닛의 복사본을 패에 만든다' } });
hero('windlady', '바람의 여왕', 2, 18, 'feathered-wing', { ab: [{ on: 'aRecall', do: [{ op: 'cheapIt', n: 1 }] }], count: { on: 'aRecall' }, text: '아군 유닛을 패로 되돌릴 때마다 그 카드 비용 -1', cond: '아군 유닛을 패로 {n}번 되돌리기', back: { text: '라운드마다 처음 아군 유닛을 패로 되돌리면 정신 +1', ab: [{ on: 'aRecall', once: true, do: [mind(1)] }] }, evo: { a: 2, h: 2, twice: 'drift', ab: [{ on: 'aRecall', do: [dmg('randEnemy', 2)] }], text: '순풍이 한 번 더 발동한다. 아군 유닛을 패로 되돌릴 때마다 무작위 적 유닛 또는 영웅에게 피해 2' } });
hero('duneprince', '모래언덕의 왕자', 3, 17, 'saddle', { ab: [on('attack', dmg('randEnemyHero', 1))], count: { on: 'aAttack' }, text: '공격: 무작위 적 영웅에게 피해 1', cond: '아군이 총 {n}번 공격', back: { text: '라운드마다 처음 공격한 아군에게 +1/+0', ab: [{ on: 'aAttack', once: true, do: [buff('it', 1, 0)] }] }, evo: { a: 1, h: 2, ab: [{ on: 'aAttack', do: [buff('it', 1, 0)] }], text: '아군이 공격할 때마다 그 아군에게 +1/+0' } });

Object.assign(KEYWORDS, {
  함선: '임페라토르 고유 특징. 함선끼리 서로 강하게 만들고, 많이 소환할수록 기함과 포격이 세진다.',
  집결: `임페라토르 고유 키워드. 유닛을 소환해 내 필드에 유닛이 ${tune.rally_at}마리 이상 모이면 발동한다. 유닛마다 라운드에 1번.`,
  생산: '임페라토르 고유 효과. 패에 1/1 생산품을 만든다. 이미 있으면 +1/+1. 키워드는 최대 3개까지 붙는다.',
  정령: '카이반 고유 특징. 소환과 주문으로 서로 강하게 만든다.',
  부흥: '카이반 고유 키워드. 이번 게임에 내 유닛이 적힌 수만큼 제거됐다면, 소환할 때 발동한다.',
  순풍: '카이반 고유 키워드. 필드에서 패로 되돌아갈 때 발동한다. 제거가 아니라서 의지는 발동하지 않는다.',
});
const deck = (name, heroes, str) => STARTERS.push({ name, heroes, cards: Object.fromEntries(str.split(' ').map(x => { const [i, n] = x.split(':'); return [i, +n]; })) });
deck('푸른 바다 함대', ['navigator', 'gunner'], 'u01:3 u03:3 u04:3 u05:3 u06:3 u07:3 u08:3 u10:2 u11:2 u12:2 u13:2 u14:2 u15:3 u17:3 u18:3');
deck('광장의 깃발', ['lionking', 'orator'], 'u20:3 u21:3 u22:3 u23:2 u24:3 u26:3 u27:3 u28:3 u29:2 u30:2 u31:3 u32:3 u34:2 u35:3 u25:2');
deck('톱니 공방', ['smith', 'inventor'], 'u37:3 u38:3 u39:3 u40:3 u41:3 u42:3 u43:2 u44:2 u45:3 u46:2 u47:2 u48:3 u49:3 u50:2 u35:3');
deck('등불의 정령', ['magus', 'genielord'], 'p01:3 p02:2 p03:3 p04:3 p05:2 p07:3 p08:3 p10:3 p11:2 p12:2 p13:2 p14:3 p15:3 p16:2 p18:2 p19:2');
deck('다시 선 왕국', ['sunking', 'greatbird'], 'p20:3 p21:3 p22:3 p23:3 p24:3 p25:3 p26:3 p27:2 p28:3 p29:1 p30:2 p32:2 p33:3 p34:2 p35:2 p14:2');
deck('바람의 기수', ['windlady', 'duneprince'], 'p36:3 p37:3 p38:3 p39:3 p25:2 p41:3 p42:3 p44:3 p43:3 p12:2 p47:3 p48:3 p34:2 p14:2 p35:2');
// 직접 타격과 제거 주문을 쓰는 덱, 지역마다 하나
deck('붓끝의 심판', ['taoist', 'admiral'], 'a1:3 c02:3 c04:3 b2:3 a5:3 b3:3 a4:3 b4:3 c07:3 c09:3 c15:3 c16:2 c17:3 c18:2');
deck('저울과 포성', ['lionking', 'orator'], 'u20:3 u21:3 u03:3 u22:3 u24:3 u23:2 u27:3 u26:3 u28:3 u29:2 u30:3 u51:2 u52:3 u53:2 u54:2');
deck('모래의 눈', ['magus', 'duneprince'], 'p36:3 p02:2 p03:3 p04:3 p39:3 p07:3 p08:3 p41:3 p43:3 p44:2 p12:2 p51:3 p52:3 p53:2 p54:2');
Object.assign(globalThis.CARD_ICONS, { c15: 'pine-tree', c16: 'ink-swirl', c17: 'candle-flame', c18: 'large-paint-brush', u24: 'vertical-banner', u05: 'shooner-sailboat', c08: 'fire-silhouette', p36: 'crow-dive', p27: 'lion', c04: 'unicorn', a3: 'horse-head', p28: 'charging-bull', p08: 'orb-wand', war: 'warlord-helmet', magus: 'fire-spell-cast', duneprince: 'turban', p22: 'fruit-tree', b8: 'swan-breeze', p42: 'crossed-air-flows' }); // 겹치거나 뜻이 안 맞던 도안을 바꾼 것
}
