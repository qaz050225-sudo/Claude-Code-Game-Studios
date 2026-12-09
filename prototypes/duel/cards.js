// PROTOTYPE - NOT FOR PRODUCTION
// Question: 챔피언 체력이 목숨이고 동료 성격·키워드로 싸우는 결투가 매 턴 고민을 만드는가?
// Date: 2026-12-09
// Card data from design/gdd/duel-allies.md, duel-scrolls.md, duel-champions.md (아서).
// Hooks call the engine through E (set in index.html). Every number is the design doc's.
'use strict';
const DEFS = {};
// ally: id, name, tribe, cost, atk, hp, personality, text, extra hooks
function ally(id, name, tribe, cost, atk, hp, per, text, x = {}) {
  DEFS[id] = { id, name, kind: 'ally', tribe, cost, atk, hp, per, text, kws: x.kws || [], ...x };
}
function scroll(id, name, cost, text, tgt, play, x = {}) {
  DEFS[id] = { id, name, kind: 'scroll', cost, text, tgt, play, kws: x.kws || [], ...x };
}
// skill: base and 혼향 version
function skill(id, name, cost, text, tgt, play, e) {
  DEFS[id] = { id, name, kind: 'skill', cost, text, tgt, play, kws: e.kws || [],
    eCost: e.cost ?? cost, eText: e.text, eTgt: e.tgt ?? tgt, ePlay: e.play };
}

// ---- 중립 ----
ally('pip', '신문팔이 핍', '중립', 1, 1, 1, '급함', '가속: 공격력 +1', { kws: ['가속'], bonusAtk: (a, s) => E.accel(s) ? 1 : 0 });
ally('tibi', '티비', '중립', 1, 1, 2, '평범함', '등장: 적 동료 하나 공격력 -1', { onSummon: (a, s) => { const t = E.bestFoeAlly(s); if (t) { t.atk = Math.max(0, t.atk - 1); E.float(t, '-1공', '#c9a'); } } });
ally('pia', '피아', '중립', 2, 2, 1, '급함', '등장: 카드 1장 뽑기', { onSummon: (a, s) => E.draw(s, 1) });
ally('elin', '엘린', '중립', 2, 0, 4, '낯가림', '내 턴 끝: 내 챔피언 체력 +1', { endTurn: (a, s) => E.healChamp(s, 1) });
ally('ibi', '이비', '중립', 2, 1, 3, '차분함', '가속: 등장 시 카드 1장 뽑기', { kws: ['가속'], onSummon: (a, s) => { if (E.accel(s)) E.draw(s, 1); } });
ally('kadel', '카델', '중립', 3, 3, 2, '급함', '등장: 적 동료 하나에게 1 피해', { onSummon: (a, s) => { const t = E.killableFoe(s, 1) || E.bestFoeAlly(s); if (t) E.hitAlly(t, 1); } });
ally('seren', '세렌', '중립', 3, 2, 3, '친근함', '내 다른 동료 공격력 +1', { aura: (a, o) => (o !== a ? 1 : 0) });
ally('mora', '선술집 주인 모라', '중립', 3, 2, 4, '평범함', '향기: 등장 시 내 챔피언 체력 +3', { kws: ['향기'], onSummon: (a, s) => { if (E.scent(s)) E.healChamp(s, 3); } });
ally('chrome', '골목 대장 크롬', '중립', 3, 2, 3, '급함', '악당 4장: +2/+0 · 7장: 도전이 된다', { kws: ['악당'],
  villain: [[4, (a) => { a.atk += 2; }], [7, (a) => { a.per = '도전'; }]] });
// ---- 기계 ----
ally('rat', '태엽 쥐', '기계', 1, 1, 1, '급함', '', { shape: 'rat' });
ally('spider', '수리 거미', '기계', 2, 1, 2, '평범함', '내 턴 끝: 다른 기계 동료 하나 체력 +1', { shape: 'spider',
  endTurn: (a, s) => { const t = E.allies(s).find((o) => o !== a && E.isMech(o) && o.hp < o.max); if (t) E.healAlly(t, 1); } });
ally('xbow', '자동 석궁대', '기계', 2, 2, 2, '차분함', '동기화: 내 턴 끝에 적 동료 하나에게 1 피해', { shape: 'xbow', kws: ['동기화'],
  endTurn: (a, s) => { if (E.sync(s)) { const t = E.killableFoe(s, 1) || E.bestFoeAlly(s); if (t) E.hitAlly(t, 1); } } });
ally('guardgolem', '증기 경비 골렘', '기계', 3, 1, 5, '낯가림', '동기화: 체력 +3 (처음 한 번)', { shape: 'golem', kws: ['동기화'],
  check: (a, s) => { if (!a.synced && E.sync(s)) { a.synced = true; a.hp += 3; a.max += 3; E.float(a, '+3체', '#8d8'); } } });
ally('hound', '강철 사냥개', '기계', 3, 3, 2, '급함', '동기화: 공격력 +2', { shape: 'hound', kws: ['동기화'], bonusAtk: (a, s) => E.sync(s) ? 2 : 0 });
ally('hammer', '압력 해머', '기계', 4, 4, 3, '꼼꼼함', '동기화: 한 턴에 2번 공격', { shape: 'hammer', kws: ['동기화'], attacks: (a, s) => E.sync(s) ? 2 : 1 });
ally('boiler', '보일러 기갑', '기계', 7, 6, 8, '평범함', '동기화: 등장 시 적 동료 전체에 2 피해', { shape: 'mech', kws: ['동기화'],
  onSummon: (a, s) => { if (E.sync(s)) E.foeAllies(s).forEach((t) => E.hitAlly(t, 2)); } });
ally('butler', '집사 자동인형', '기계', 3, 2, 4, '꼼꼼함', '신사: 기계 셋으로 셈 (동기화)', { shape: 'butler', kws: ['신사'] });
ally('scraprat', '고철 쥐', '기계', 1, 1, 1, '급함', '', { shape: 'scraprat', token: true });
// ---- 기술자 ----
ally('colin', '콜린 (화약 장인)', '기술자', 2, 2, 1, '급함', '쓰러지면 적 동료 전체에 1 피해', { onDeath: (a, s) => E.foeAllies(s).forEach((t) => E.hitAlly(t, 1)) });
ally('doan', '도안 (폐광 광부)', '기술자', 2, 1, 4, '낯가림', '', { fuse: true });
ally('mira', '설계사 미라', '기술자', 2, 1, 2, '차분함', '등장: 카드 1장 뽑기. 내 기계 동료가 있으면 1장 더', { onSummon: (a, s) => E.draw(s, E.allies(s).some(E.isMech) ? 2 : 1) });
ally('owen', '오웬 (대장장이)', '기술자', 3, 2, 4, '꼼꼼함', '', { fuse: true });
ally('ross', '로스 (기관사)', '기술자', 3, 2, 3, '평범함', '등장: 태엽 쥐 1장을 소환', { onSummon: (a, s) => E.summon(s, 'rat') });
ally('tess', '테스 (시계공)', '기술자', 4, 2, 4, '꼼꼼함', '내 기계 동료 공격력 +1', { aura: (a, o) => (E.isMech(o) ? 1 : 0) });
ally('greta', '용접공 그레타', '기술자', 4, 3, 4, '평범함', '내 턴 끝: 기계 동료 하나 체력 +2', { fuse: true,
  endTurn: (a, s) => { const t = E.allies(s).find((o) => E.isMech(o) && o.hp < o.max); if (t) E.healAlly(t, 2); } });
// ---- 용사 ----
ally('tobi', '꼬마 용사 토비', '용사', 1, 1, 2, '평범함', '', { fuse: true });
ally('lea', '빛바랜 깃발의 레아', '용사', 3, 3, 3, '급함', '', { fuse: true });
ally('hanna', '방패 든 한나', '용사', 3, 2, 5, '낯가림', '');
ally('evan', '에반 (녹슨 방랑 기사)', '용사', 5, 4, 6, '도전', '', { fuse: true });
// ---- 융합 전용 ----
ally('f_evan', '벼려진 방랑 기사 에반', '용사', 0, 7, 8, '도전', '융합 전용', { fused: true });
ally('f_mine', '갱도의 수호자', '기술자', 0, 3, 9, '낯가림', '융합 전용', { fused: true });
ally('f_lea', '강철 깃발의 레아', '용사', 0, 5, 5, '급함', '등장: 내 기계 동료 공격력 +1', { fused: true,
  onSummon: (a, s) => E.allies(s).filter(E.isMech).forEach((o) => { o.atk += 1; }) });
ally('f_golem', '용광로 골렘', '기계', 0, 6, 6, '평범함', '기계로 셈 (동기화)', { fused: true, shape: 'furnace' });
ally('f_oath', '쌍깃발의 맹세', '용사', 0, 6, 7, '도전', '등장: 내 다른 동료 +1/+1', { fused: true,
  onSummon: (a, s) => E.allies(s).forEach((o) => { if (o !== a) { o.atk += 1; o.hp += 1; o.max += 1; } }) });
ally('f_tobi', '어린 영웅 토비', '용사', 0, 4, 4, '도전', '쓰러지면 꼬마 용사 토비를 패에 넣음', { fused: true, onDeath: (a, s) => E.addHand(s, 'tobi') });
const FUSIONS = { 'evan+owen': 'f_evan', 'doan+tobi': 'f_mine', 'greta+lea': 'f_lea', 'greta+owen': 'f_golem', 'evan+lea': 'f_oath', 'lea+tobi': 'f_tobi' };
// ---- 토큰 ----
ally('patrol', '순찰병', '중립', 0, 1, 1, '평범함', '', { token: true });
ally('patrol2', '순찰병', '중립', 0, 2, 2, '평범함', '', { token: true, figOf: 'patrol' });
ally('squire_t', '견습 기사', '검사', 0, 2, 1, '급함', '', { token: true });
ally('squire_t2', '견습 기사', '검사', 0, 3, 1, '급함', '', { token: true, figOf: 'squire_t' });

// ---- 적: 기사 · 검사 ----
ally('peter', '종자 피터', '기사', 1, 1, 2, '평범함', '향기: 공격력 +1', { kws: ['향기'], bonusAtk: (a, s) => E.scent(s) ? 1 : 0 });
ally('loren', '성문 수비병 로렌', '기사', 2, 1, 4, '낯가림', '');
ally('eller', '은빛 창기병 엘러', '기사', 3, 3, 3, '차분함', '');
ally('os', '기사단 깃발수 오스', '기사', 3, 2, 3, '평범함', '등장: 내 낯가림 동료 체력 +1', { onSummon: (a, s) => E.allies(s).forEach((o) => { if (o.per === '낯가림') { o.hp += 1; o.max += 1; } }) });
ally('derek', '방패벽 기사 데릭', '기사', 4, 2, 7, '낯가림', '향기: 등장 시 체력 +2', { kws: ['향기'], onSummon: (a, s) => { if (E.scent(s)) { a.hp += 2; a.max += 2; } } });
ally('bartol', '노장 기사 바르톨', '기사', 5, 4, 6, '꼼꼼함', '향기: 한 턴에 2번 공격', { kws: ['향기'], attacks: (a, s) => E.scent(s) ? 2 : 1 });
ally('percy', '마지막 기사 퍼시', '기사', 4, 2, 6, '낯가림', '신사: 낯가림이 풀리고 공격력 +3', { kws: ['신사'],
  bonusAtk: (a, s) => E.alone(a) ? 3 : 0, unshy: (a) => E.alone(a) });
ally('glen', '파문 기사 글렌', '기사', 5, 4, 5, '급함', '악당 5장: 낯가림이 된다 · 9장: +3/+3', { kws: ['악당'],
  villain: [[5, (a) => { a.per = '낯가림'; }], [9, (a) => { a.atk += 3; a.hp += 3; a.max += 3; }]] });
ally('luka', '견습 검사 루카', '검사', 1, 2, 1, '급함', '');
ally('hain', '검술 교관 하인', '검사', 2, 1, 3, '꼼꼼함', '');
ally('sela', '쌍검 무희 셀라', '검사', 3, 2, 2, '도전', '');
ally('nora', '부러진 칼의 노라', '검사', 3, 3, 3, '평범함', '광폭: 한 턴에 2번 공격', { kws: ['광폭'], attacks: (a, s) => E.rage(s) ? 2 : 1 });
ally('born', '결투장 챔피언 보른', '검사', 5, 4, 5, '급함', '적 동료를 쓰러뜨리면 공격력 +1', { onKill: (a) => { a.atk += 1; } });
ally('baros', '칼잡이 바로스', '검사', 4, 3, 3, '급함', '악당 5장: +2/+1 · 9장: 적 동료 전체 1 피해', { kws: ['악당'],
  villain: [[5, (a) => { a.atk += 2; a.hp += 1; a.max += 1; }], [9, (a, s) => E.foeAllies(s).forEach((t) => E.hitAlly(t, 1))]] });

// ---- 스크롤: 중립 ----
scroll('ember', '불씨', 1, '적 동료 하나 2 피해', 'enemyAlly', (c) => E.hit(c.t, 2));
scroll('nail', '녹슨 못', 1, '적 동료나 적 챔피언 하나에 1 피해 2번', 'enemyAny', (c) => { E.hit(c.t, 1); E.hit(c.t, 1); });
scroll('molten', '쇳물', 3, '적 동료 하나 4 피해', 'enemyAlly', (c) => E.hit(c.t, 4));
scroll('smoke', '굴뚝 연기', 2, '적 동료 전체 1 피해', null, (c) => E.foeAllies(c.s).forEach((t) => E.hitAlly(t, 1)));
scroll('bandage', '붕대', 1, '내 동료 하나 체력 +3, 또는 내 챔피언 체력 +2', 'myAny', (c) => (c.t.champ ? E.healChamp(c.s, 2) : E.healAlly(c.t, 3)));
scroll('note', '쪽지', 1, '카드 1장 뽑기', null, (c) => E.draw(c.s, 1));
scroll('memo', '수첩', 2, '카드 2장 뽑기', null, (c) => E.draw(c.s, 2));
scroll('coin', '잔돈', 0, '이번 턴 의지 +1', null, (c) => { c.s.will += 1; });
scroll('resolve', '각오', 1, '내 동료 하나 이번 턴 +2/+0', 'myAlly', (c) => { c.t.tmpAtk += 2; });
scroll('plate', '철판', 1, '내 동료 하나 +0/+2, 내 다음 턴까지 도발', 'myAlly', (c) => { c.t.hp += 2; c.t.max += 2; c.t.taunt = true; });
scroll('chain', '쇠사슬', 2, '적 동료 하나 다음 적 턴 공격 불가', 'enemyAlly', (c) => { c.t.frozen = true; E.float(c.t, '묶임', '#9cf'); });
scroll('hazard', '위험수당', 3, '향기면 카드 3장, 아니면 1장', null, (c) => E.draw(c.s, E.scent(c.s) ? 3 : 1), { kws: ['향기'] });
// ---- 스크롤: 모험가 ----
scroll('furnace', '용광로', 2, '이번 턴 융합에 의지가 들지 않고, 융합 동료 +1/+1', null, (c) => { c.s.fuseFree = true; c.s.fuseBonus = 1; }, { kws: ['융합'] });
scroll('cog', '톱니바퀴', 1, '내 기계 동료 하나 +1/+1. 동기화면 카드 1장', 'myMech', (c) => { E.buff(c.t, 1, 1); if (E.sync(c.s)) E.draw(c.s, 1); }, { kws: ['동기화'] });
scroll('pipe', '증기 배관', 2, '동기화면 내 기계 동료 전체 +1/+1', null, (c) => { if (E.sync(c.s)) E.allies(c.s).filter(E.isMech).forEach((o) => E.buff(o, 1, 1)); }, { kws: ['동기화'] });
scroll('scrap', '고철 더미', 3, '1/1 고철 쥐(기계·급함) 3마리 소환', null, (c) => { for (let i = 0; i < 3; i++) E.summon(c.s, 'scraprat'); });
scroll('rebuild', '재조립', 3, '이번 판 쓰러진 내 기계 동료 하나를 원래 숫자로 되살림', null, (c) => E.revive(c.s, (d) => E.defIsMech(d), false));
scroll('map', '모험의 지도', 2, '덱에서 용사 동료 1장을 패에', null, (c) => E.tutor(c.s, (d) => d.tribe === '용사', 1));
// ---- 스크롤: 기사 (적) ----
scroll('shields', '방패 세우기', 1, '내 낯가림 동료 전체 +0/+2', null, (c) => E.allies(c.s).filter((o) => o.per === '낯가림').forEach((o) => E.buff(o, 0, 2)));
scroll('rank', '대열 정비', 2, '내 동료 하나 낯가림이 되고 +0/+3', 'myAlly', (c) => { c.t.per = '낯가림'; E.buff(c.t, 0, 3); });
scroll('horn', '돌격 나팔', 3, '내 검사 동료 전체 이번 턴 급함 +1/+0', null, (c) => E.allies(c.s).filter((o) => o.tribe === '검사').forEach((o) => { o.haste = true; o.tmpAtk += 1; }));
scroll('banner', '깃발 아래', 4, '내 동료 전체 +1/+1', null, (c) => E.allies(c.s).forEach((o) => E.buff(o, 1, 1)));
scroll('gauntlet', '결투의 장갑', 2, '내 가장 센 동료와 적 동료 하나가 서로 친다', null, (c) => E.duelPair(c.s));

// ---- 아서 스킬 (기본과 조합) ----
skill('s_strike', '단속봉 타격', 1, '적 동료나 적 챔피언 하나에게 2 피해', 'enemyAny', (c) => E.hit(c.t, 2),
  { text: '단속봉 연타: 2 피해 2번', play: (c) => { E.hit(c.t, 2); E.hit(c.t, 2); } });
skill('s_order', '단속 명령', 2, '내 동료 하나 이번 턴 +2/+0, 급함', 'myAlly', (c) => { c.t.tmpAtk += 2; c.t.haste = true; },
  { text: '내 동료 하나 이번 턴 +3/+1, 급함', play: (c) => { c.t.tmpAtk += 3; E.buff(c.t, 0, 1); c.t.haste = true; } });
skill('s_tag', '인식표 확인', 1, '카드 1장 뽑기. 동료면 비용 -1', null, (c) => E.draw(c.s, 1, true),
  { text: '카드 2장 뽑기. 동료면 비용 -1', play: (c) => E.draw(c.s, 2, true) });
skill('s_patrol', '황혼 순찰', 3, '1/1 순찰병 2명 소환', null, (c) => { E.summon(c.s, 'patrol'); E.summon(c.s, 'patrol'); },
  { text: '2/2 순찰병 3명 소환', play: (c) => { for (let i = 0; i < 3; i++) E.summon(c.s, 'patrol2'); } });
skill('s_oath', '서약', 4, '내 챔피언 체력 +5, 내 동료 전체 +0/+2', null, (c) => { E.healChamp(c.s, 5); E.allies(c.s).forEach((o) => E.buff(o, 0, 2)); },
  { text: '내 챔피언 체력 +8, 내 동료 전체 +1/+2', play: (c) => { E.healChamp(c.s, 8); E.allies(c.s).forEach((o) => E.buff(o, 1, 2)); } });
skill('s_signal', '용광로 신호', 2, '덱에서 융합 소재 1장을 패에', null, (c) => E.tutor(c.s, (d) => d.fuse, 1),
  { cost: 1, text: '덱에서 융합 소재 2장을 패에', play: (c) => E.tutor(c.s, (d) => d.fuse, 2), kws: ['융합'] });
skill('s_temper', '벼림', 3, '내 융합 동료 하나 +3/+3', 'myFused', (c) => E.buff(c.t, 3, 3),
  { text: '내 융합 동료 하나 +4/+4, 도전', play: (c) => { E.buff(c.t, 4, 4); c.t.per = '도전'; }, kws: ['융합'] });
skill('s_cog', '톱니 조율', 1, '기계 동료 하나 +1/+1, 동기화면 기계 전체', 'myMech', (c) => (E.sync(c.s) ? E.allies(c.s).filter(E.isMech).forEach((o) => E.buff(o, 1, 1)) : E.buff(c.t, 1, 1)),
  { text: '기계 동료 하나 +2/+2, 동기화면 기계 전체', play: (c) => (E.sync(c.s) ? E.allies(c.s).filter(E.isMech).forEach((o) => E.buff(o, 2, 2)) : E.buff(c.t, 2, 2)), kws: ['동기화'] });
skill('s_salvage', '부품 수거', 2, '이번 판 쓰러진 내 기계 동료 하나를 1/1로 되살림', null, (c) => E.revive(c.s, (d) => E.defIsMech(d), true),
  { text: '이번 판 쓰러진 내 기계 동료 하나를 원래 숫자로', play: (c) => E.revive(c.s, (d) => E.defIsMech(d), false) });
skill('s_chase', '추격', 1, '적 동료 하나 1 피해, 쓰러뜨리면 카드 1장', 'enemyAlly', (c) => { E.hit(c.t, 1); if (c.t.hp <= 0) E.draw(c.s, 1); },
  { text: '적 동료 하나 2 피해, 쓰러뜨리면 카드 1장', play: (c) => { E.hit(c.t, 2); if (c.t.hp <= 0) E.draw(c.s, 1); } });
skill('s_charge', '돌격 신호', 2, '내 동료 전체 +1/+0, 가속이면 +2/+0', null, (c) => E.allies(c.s).forEach((o) => E.buff(o, E.accel(c.s) ? 2 : 1, 0)),
  { cost: 1, text: '(비용 1) 내 동료 전체 +1/+0, 가속이면 +2/+0', play: (c) => E.allies(c.s).forEach((o) => E.buff(o, E.accel(c.s) ? 2 : 1, 0)), kws: ['가속'] });
skill('s_aid', '응급 처치', 2, '내 챔피언 체력 +3', null, (c) => E.healChamp(c.s, 3),
  { text: '내 챔피언 체력 +5', play: (c) => E.healChamp(c.s, 5) });
DEFS.s_charge.kws = ['가속'];
// ---- 터퀸 경 스킬 ----
skill('t_spear', '창 찌르기', 2, '적 동료나 챔피언 하나에게 3 피해', 'enemyAny', (c) => E.hit(c.t, 3),
  { cost: 1, text: '(비용 1) 4 피해', play: (c) => E.hit(c.t, 4) });
skill('t_writ', '명령서', 1, '내 동료 하나 +1/+1, 이번 턴 급함', 'myAlly', (c) => { E.buff(c.t, 1, 1); c.t.haste = true; },
  { text: '내 동료 하나 +2/+2, 이번 턴 급함', play: (c) => { E.buff(c.t, 2, 2); c.t.haste = true; } });
skill('t_march', '진군 나팔', 3, '2/1 견습 기사(검사·급함) 2명', null, (c) => { E.summon(c.s, 'squire_t'); E.summon(c.s, 'squire_t'); },
  { text: '3/1 견습 기사 2명', play: (c) => { E.summon(c.s, 'squire_t2'); E.summon(c.s, 'squire_t2'); } });
skill('t_mail', '갑주', 2, '내 챔피언 체력 +4', null, (c) => E.healChamp(c.s, 4),
  { text: '내 챔피언 체력 +6, 카드 1장', play: (c) => { E.healChamp(c.s, 6); E.draw(c.s, 1); } });
skill('t_assault', '총공격', 5, '내 동료 전체 이번 턴 +2/+0', null, (c) => E.allies(c.s).forEach((o) => { o.tmpAtk += 2; }),
  { text: '내 동료 전체 이번 턴 +3/+0, +0/+1', play: (c) => E.allies(c.s).forEach((o) => { o.tmpAtk += 3; E.buff(o, 0, 1); }) });

// ---- 덱: [id, 장수] ----
const NEUTRAL_SCROLLS = [['ember', 3], ['nail', 2], ['molten', 2], ['bandage', 2], ['note', 2], ['memo', 1], ['coin', 1], ['resolve', 2], ['smoke', 1], ['chain', 1]];
const DECKS = {
  base: { allies: [['pip', 2], ['tibi', 2], ['pia', 2], ['kadel', 2], ['seren', 1], ['elin', 1], ['tobi', 2], ['lea', 2], ['owen', 2], ['doan', 1], ['greta', 1], ['evan', 1], ['chrome', 1]],
    scrolls: [...NEUTRAL_SCROLLS, ['furnace', 2], ['map', 1]] },
  a: { allies: [['tibi', 2], ['pia', 2], ['kadel', 2], ['elin', 1], ['tobi', 3], ['lea', 3], ['owen', 3], ['doan', 2], ['greta', 2]],
    scrolls: [...NEUTRAL_SCROLLS, ['furnace', 2], ['map', 1]] },
  b: { allies: [['rat', 3], ['spider', 2], ['xbow', 2], ['guardgolem', 2], ['hound', 2], ['hammer', 2], ['boiler', 1], ['butler', 1], ['ross', 2], ['tess', 2], ['mira', 1]],
    scrolls: [['cog', 3], ['pipe', 2], ['scrap', 2], ['rebuild', 1], ['ember', 3], ['molten', 2], ['note', 2], ['memo', 1], ['bandage', 2], ['coin', 1], ['smoke', 1]] },
  g: { allies: [['pip', 3], ['rat', 3], ['tibi', 2], ['pia', 3], ['kadel', 3], ['colin', 2], ['lea', 2], ['hound', 2], ['chrome', 2], ['ibi', 1]],
    scrolls: [['ember', 3], ['nail', 3], ['resolve', 3], ['coin', 2], ['note', 2], ['molten', 2], ['smoke', 2]] },
  foe: { allies: [['peter', 2], ['loren', 2], ['luka', 2], ['hain', 2], ['eller', 2], ['os', 1], ['sela', 2], ['nora', 1], ['derek', 1], ['born', 1], ['bartol', 1], ['percy', 1], ['glen', 1], ['baros', 1]],
    scrolls: [['shields', 2], ['rank', 2], ['horn', 2], ['banner', 2], ['gauntlet', 2], ['ember', 3], ['molten', 2], ['bandage', 2], ['note', 2], ['chain', 1]] },
};
// 아서의 조합 (duel-champions.md)
const COMBOS = [
  { key: 'base', name: '기본', sub: '조합 없음', hp: 22, passive: '잔향 나눔: 융합하면 융합 동료 +1/+1',
    skills: ['s_strike', 's_order', 's_tag', 's_patrol', 's_oath'], deck: 'base', rule: '동료 최대 20장' },
  { key: 'a', name: 'α 단속복', sub: '융합 덱', hp: 24, passive: '융합에 의지가 들지 않고, 융합하면 카드 1장',
    skills: ['s_strike', 's_order', 's_tag', 's_signal', 's_temper'], deck: 'a', rule: '융합 소재 동료 비용 -1 (최소 1)' },
  { key: 'b', name: 'β 순찰 무장', sub: '동기화 덱', hp: 20, passive: '동기화 동안 내 기계 동료 공격력 +1',
    skills: ['s_strike', 's_cog', 's_salvage', 's_patrol', 's_oath'], deck: 'b', rule: '기계 동료 12장 이상, 용사 없음' },
  { key: 'g', name: 'γ 황혼의 단속관', sub: '어그로 덱', hp: 18, passive: '가속 동안 내 동료가 모두 급함',
    skills: ['s_strike', 's_order', 's_tag', 's_chase', 's_charge'], deck: 'g', rule: '동료 최대 25장, 비용 5 이상 동료 금지' },
  { key: 'n', name: '일반 조합', sub: '급함 입문 덱 (약함)', hp: 22, passive: '급함 동료 체력 +1',
    skills: ['s_strike', 's_order', 's_tag', 's_patrol', 's_aid'], deck: 'base', rule: '급함 동료 6장 이상' },
];
const FOE = { name: '터퀸 경', cls: '기사', passive: '명령서: 내 턴 시작에 내 동료 하나 +1/+0',
  skills: ['t_spear', 't_writ', 't_march', 't_mail', 't_assault'], deck: 'foe' };
const PERSONALITY = {
  급함: '소환된 턴에도 적 동료를 칠 수 있다', 차분함: '소환된 턴에 적 챔피언만 칠 수 있다 (적 필드가 비었을 때)',
  낯가림: '공격 못 함. 도발: 적은 이 동료부터 쳐야 한다', 도전: '한 턴에 2번 공격', 꼼꼼함: '내 턴이 끝날 때마다 공격력 +1',
  친근함: '적 동료에게 공격받지 않는다', 평범함: '효과 없음',
};
const KEYWORDS = {
  광폭: '내 챔피언 체력이 절반 이하', 가속: '내 최대 의지가 4 이하', 불굴: '내 최대 의지가 10', 향기: '내 동료가 적보다 적다',
  동기화: '내 기계 동료 3 이상', 융합: '필드의 소재 둘을 합친다', 신사: '내 필드에 이 동료 혼자', 악당: '제거된 동료 수가 문턱에 닿음',
};
