// Duel cards beyond the prototype: the rest of design/gdd/duel-allies.md (every tribe, the
// 신사·악당 cards, the 기사단 fusions) and design/gdd/duel-scrolls.md (neutral and class scrolls).
// Numbers are the design docs'. Hooks reach the rules through E (filled by core.js).
import { E, DEFS, ally, scroll } from './cards.js';

const pick = (arr, s) => arr[Math.floor(E.rng() * arr.length)];
const randomFoes = (s) => [...E.foeAllies(s), s.other.champ];
const hitRandom = (s, n, times) => { for (let i = 0; i < times; i++) { const t = pick(randomFoes(s)); if (t) E.hit(t, n); } };
/** A 신사 stat bonus that comes and goes with being alone on the field. */
const gentleStat = (at, hp) => (a) => {
  const on = E.alone(a);
  if (on && !a.gOn) { a.gOn = true; a.atk += at; a.hp += hp; a.max += hp; E.float(a, `신사 +${at}/+${hp}`, '#e3c26b'); }
  else if (!on && a.gOn) { a.gOn = false; a.atk -= at; a.max -= hp; a.hp = Math.min(a.hp, a.max); }
};
const buffMine = (s, at, hp, f = () => true) => E.allies(s).filter(f).forEach((o) => E.buff(o, at, hp));

// ---- 중립 ----
ally('bran', '하역꾼 브란', '중립', 4, 4, 5, '평범함', '');
ally('barin', '떠돌이 용병 바린', '중립', 6, 5, 6, '도전', '');
ally('alfred', '외투 신사 알프레드', '중립', 3, 2, 4, '차분함', '신사: +2/+2', { kws: ['신사'], check: gentleStat(2, 2) });
// filled the personalities some combos ask for (duel-allies.md 보강)
ally('hob', '시계 수리공 호브', '중립', 2, 1, 3, '꼼꼼함', '');
ally('marg', '뜨개질 할멈 마르그', '중립', 4, 2, 6, '꼼꼼함', '내 턴 끝: 내 챔피언 체력 +1', { endTurn: (a, s) => E.healChamp(s, 1) });
// ---- 용사 ----
ally('orin', '전설을 쫓는 오린', '용사', 4, 3, 5, '꼼꼼함', '');
ally('braga', '거인 사냥꾼 브라가', '용사', 6, 6, 6, '급함', '등장: 공격력 5 이상인 적 동료 하나를 쓰러뜨림', {
  onSummon: (a, s) => { const t = E.foeAllies(s).filter((o) => E.atkOf(o) >= 5).sort((p, q) => E.atkOf(q) - E.atkOf(p))[0]; if (t) { t.hp = 0; E.float(t, '처치', '#d66'); } } });
ally('grim', '쓰러지지 않는 그림', '용사', 7, 5, 7, '평범함', '처음 쓰러지면 1/1로 되살아남', { onDeath: (a, s) => E.summon(s, 'grim1') });
ally('grim1', '쓰러지지 않는 그림', '용사', 0, 1, 1, '평범함', '', { token: true, figOf: 'grim' });
ally('kael', '외로운 용사 카엘', '용사', 5, 4, 5, '도전', '신사: +3/+0', { kws: ['신사'], bonusAtk: (a) => (E.alone(a) ? 3 : 0) });
ally('morgan', '타락한 용사 모르간', '용사', 6, 5, 5, '평범함', '악당 6장: 도전이 된다 · 10장: +4/+4', { kws: ['악당'],
  villain: [[6, (a) => { a.per = '도전'; }], [10, (a) => { a.atk += 4; a.hp += 4; a.max += 4; }]] });
// ---- 기계 · 기술자 ----
ally('grinder', '폐기 분쇄기', '기계', 5, 4, 5, '평범함', '악당 4장: +1/+1 · 8장: +3/+3', { kws: ['악당'], shape: 'hammer',
  villain: [[4, (a) => { a.atk += 1; a.hp += 1; a.max += 1; }], [8, (a) => { a.atk += 3; a.hp += 3; a.max += 3; }]] });
ally('edmund', '노신사 기관장 에드먼드', '기술자', 4, 2, 5, '차분함', '신사: 내 턴 시작에 카드 1장', { kws: ['신사'], startTurn: (a, s) => { if (E.alone(a)) E.draw(s, 1); } });
// shortcut: 그릭스 악당 5장 "융합 소재로 셈" has no recipe to fuse into yet; only the 8장 stat step works
ally('griks', '해체업자 그릭스', '기술자', 3, 2, 3, '꼼꼼함', '악당 5장: 융합 소재(⚙)로 셈 · 8장: +2/+2', { kws: ['악당'],
  villain: [[5, (a) => { a.fuseAs = 'owen'; }], [8, (a) => { a.atk += 2; a.hp += 2; a.max += 2; }]] });
// ---- 검사 ----
ally('idris', '이드리스 (은퇴한 결투사)', '검사', 4, 3, 4, '도전', '광폭: 공격력 +2', { kws: ['광폭'], bonusAtk: (a, s) => (E.rage(s) ? 2 : 0) });
ally('caleb', '피의 서약 칼렙', '검사', 6, 6, 5, '급함', '광폭: 등장 시 적 동료 전체에 1 피해', { kws: ['광폭'],
  onSummon: (a, s) => { if (E.rage(s)) E.foeAllies(s).forEach((t) => E.hitAlly(t, 1)); } });
ally('leonard', '은검의 신사 레너드', '검사', 4, 3, 4, '평범함', '신사: 한 턴에 2번 공격', { kws: ['신사'], attacks: (a) => (E.alone(a) ? 2 : 1) });
// ---- 기사 ----
ally('ibrain', '맹세의 기사단장 이브레인', '기사', 7, 5, 8, '낯가림', '내 다른 동료가 받는 피해 -1', { guard: 1 });
// ---- 마법사 ----
ally('niko', '견습 마법사 니코', '마법사', 1, 1, 1, '차분함', '불굴: 공격력 +3', { kws: ['불굴'], bonusAtk: (a, s) => (E.unyield(s) ? 3 : 0) });
// shortcut: 마야 "보고 뽑거나 버림" decides by itself: a card that costs more than 6 is thrown away
ally('maya', '촛불 점술가 마야', '마법사', 2, 1, 3, '평범함', '등장: 덱 맨 위 카드를 보고 뽑거나 버림', {
  onSummon: (a, s) => { const c = s.deck[s.deck.length - 1]; if (!c) return; if (DEFS[c.id].cost > 6) { s.deck.pop(); E.log(`${s.name}: ${DEFS[c.id].name} 버림`); } else E.draw(s, 1); } });
ally('orfen', '별 읽는 학자 오르펜', '마법사', 3, 2, 3, '차분함', '내가 스크롤을 쓸 때마다 공격력 +1', { onScroll: (a) => { a.atk += 1; E.float(a, '+1공', '#e3c26b'); } });
ally('teo', '번개 연구가 테오', '마법사', 3, 3, 2, '급함', '불굴: 한 턴에 2번 공격', { kws: ['불굴'], attacks: (a, s) => (E.unyield(s) ? 2 : 1) });
ally('seira', '룬 각인사 세이라', '마법사', 4, 3, 4, '차분함', '불굴: 등장 시 적 동료 하나에게 3 피해', { kws: ['불굴'],
  onSummon: (a, s) => { if (!E.unyield(s)) return; const t = E.killableFoe(s, 3) || E.bestFoeAlly(s); if (t) E.hitAlly(t, 3); } });
ally('ils', '서리 마녀 일스', '마법사', 5, 4, 5, '차분함', '이 동료가 공격한 적 동료는 다음 턴에 공격 못 함', { onHitAlly: (a, t) => { t.frozen = true; E.float(t, '얼음', '#9cf'); } });
ally('arca', '대마도사의 그림자 아르카', '마법사', 8, 7, 7, '차분함', '불굴: 등장 시 적 동료 전체에 3 피해', { kws: ['불굴'],
  onSummon: (a, s) => { if (E.unyield(s)) E.foeAllies(s).forEach((t) => E.hitAlly(t, 3)); } });
ally('terence', '은둔 마법사 테렌스', '마법사', 3, 1, 4, '친근함', '신사: 내 스크롤 비용 -1', { kws: ['신사'], costMod: (a, d) => (d.kind === 'scroll' && E.alone(a) ? 1 : 0) });
ally('vail', '금서 수집가 바일', '마법사', 4, 3, 3, '차분함', '악당 4장: 내가 스크롤을 쓰면 적 하나 1 피해 · 8장: 카드 2장', { kws: ['악당'],
  villain: [[4, () => {}], [8, (a, s) => E.draw(s, 2)]],
  onScroll: (a, s) => { if (a.vt.has(4)) { const t = E.killableFoe(s, 1) || E.bestFoeAlly(s) || s.other.champ; E.hit(t, 1); } } });
ally('quill', '필경사 퀼', '마법사', 2, 1, 3, '꼼꼼함', '내가 스크롤을 쓸 때마다 체력 +1', { onScroll: (a) => { a.hp += 1; a.max += 1; E.float(a, '+1체', '#8d8'); } });
ally('ormo', '연금술사 오르모', '마법사', 5, 3, 6, '꼼꼼함', '불굴: 등장 시 공격력 +3', { kws: ['불굴'], onSummon: (a, s) => { if (E.unyield(s)) a.atk += 3; } });
// ---- 도적 ----
ally('fin', '소매치기 핀', '도적', 1, 1, 1, '급함', '가속: 등장 시 카드 1장 뽑기', { kws: ['가속'], onSummon: (a, s) => { if (E.accel(s)) E.draw(s, 1); } });
ally('liz', '골목 정보원 리즈', '도적', 2, 2, 1, '친근함', '');
ally('miko', '자물쇠 따개 미코', '도적', 2, 2, 2, '평범함', '가속: 등장 시 적 동료 하나 공격력 -2', { kws: ['가속'],
  onSummon: (a, s) => { if (!E.accel(s)) return; const t = E.bestFoeAlly(s); if (t) { t.atk = Math.max(0, t.atk - 2); E.float(t, '-2공', '#c9a'); } } });
ally('sanya', '독침 사냐', '도적', 3, 1, 2, '급함', '이 동료에게 맞은 적 동료는 쓰러짐', { onHitAlly: (a, t) => { t.hp = 0; E.float(t, '독', '#a8d'); } });
ally('del', '그림자 걸음 델', '도적', 3, 3, 2, '친근함', '가속: 소환된 턴에도 적 동료 공격 가능', { kws: ['가속'], onSummon: (a, s) => { if (E.accel(s)) a.haste = true; } });
ally('zaira', '밤의 칼날 자이라', '도적', 4, 4, 3, '급함', '적 챔피언을 치면 카드 1장 뽑기', { onChamp: (a, s) => E.draw(s, 1) });
ally('rex', '도둑 길드 두목 렉스', '도적', 5, 5, 4, '친근함', '내 다른 도적 동료 공격력 +1', { aura: (a, o) => (o !== a && o.tribe === '도적' ? 1 : 0) });
ally('leo', '괴도 신사 레오', '도적', 3, 3, 2, '급함', '신사: 친근함이 된다', { kws: ['신사'],
  check: (a) => { const on = E.alone(a); if (on && a.per !== '친근함') { a.perG = a.per; a.per = '친근함'; } else if (!on && a.perG) { a.per = a.perG; a.perG = null; } } });
ally('viper', '청부업자 바이퍼', '도적', 4, 4, 2, '친근함', '악당 3장: +1/+0 · 6장: 동료를 치면 처치', { kws: ['악당'],
  villain: [[3, (a) => { a.atk += 1; }], [6, () => {}]], onHitAlly: (a, t) => { if (a.vt.has(6)) { t.hp = 0; E.float(t, '처치', '#d66'); } } });
// ---- 격투가 ----
ally('jim', '길거리 싸움꾼 짐', '격투가', 1, 2, 1, '평범함', '광폭: 한 턴에 2번 공격', { kws: ['광폭'], attacks: (a, s) => (E.rage(s) ? 2 : 1) });
ally('mina', '권투장 신인 미나', '격투가', 2, 2, 2, '도전', '');
ally('tur', '광산 레슬러 투르', '격투가', 3, 3, 4, '평범함', '광폭: 공격력 +2', { kws: ['광폭'], bonusAtk: (a, s) => (E.rage(s) ? 2 : 0) });
ally('en', '고행 수도자 엔', '격투가', 3, 2, 4, '꼼꼼함', '');
ally('bruno', '쇠주먹 브루노', '격투가', 4, 4, 4, '급함', '광폭: 한 턴에 2번 공격', { kws: ['광폭'], attacks: (a, s) => (E.rage(s) ? 2 : 1) });
ally('rom', '분노한 투사 롬', '격투가', 5, 3, 6, '평범함', '광폭: 공격력 +4', { kws: ['광폭'], bonusAtk: (a, s) => (E.rage(s) ? 4 : 0) });
ally('gor', '지하 투기장의 왕 고르', '격투가', 7, 6, 6, '도전', '광폭: 등장 시 적 챔피언에게 3 피해', { kws: ['광폭'], onSummon: (a, s) => { if (E.rage(s)) E.hitChamp(s.other, 3); } });
ally('han', '무도가 신사 한', '격투가', 3, 3, 3, '도전', '신사: 받는 피해 -1', { kws: ['신사'], armor: (a) => (E.alone(a) ? 1 : 0) });
ally('garo', '지하 투기장 주인 가로', '격투가', 5, 4, 6, '꼼꼼함', '악당 5장: 도전이 된다 · 8장: +3/+0', { kws: ['악당'],
  villain: [[5, (a) => { a.per = '도전'; }], [8, (a) => { a.atk += 3; }]] });
ally('pell', '투기장 심판 펠', '격투가', 2, 2, 2, '친근함', '');
ally('ruby', '응원단장 루비', '격투가', 3, 2, 3, '친근함', '등장: 내 다른 동료 하나 +1/+1', { onSummon: (a, s) => { const o = E.allies(s).find((x) => x !== a); if (o) E.buff(o, 1, 1); } });
// ---- 사제 ----
ally('noa', '노아 (견습 수사)', '사제', 1, 1, 2, '평범함', '등장: 내 챔피언 체력 +2', { onSummon: (a, s) => E.healChamp(s, 2) });
ally('ona', '오나 (약초꾼)', '사제', 2, 1, 3, '친근함', '내 턴 끝: 다친 동료 하나 체력 +1', { endTurn: (a, s) => { const t = E.allies(s).find((o) => o.hp < o.max); if (t) E.healAlly(t, 1); } });
ally('marta', '순례자 마르타', '사제', 2, 2, 2, '평범함', '향기: 등장 시 카드 1장 뽑기', { kws: ['향기'], onSummon: (a, s) => { if (E.scent(s)) E.draw(s, 1); } });
ally('odo', '고해 신부 오도', '사제', 3, 2, 3, '꼼꼼함', '');
ally('agnes', '종지기 수녀 아그네스', '사제', 3, 1, 5, '낯가림', '향기: 체력 +2', { kws: ['향기'], onSummon: (a, s) => { if (E.scent(s)) { a.hp += 2; a.max += 2; } } });
ally('bern', '치유사 베른', '사제', 4, 2, 4, '차분함', '등장: 내 동료 전체 체력 +2', { onSummon: (a, s) => buffMine(s, 0, 2, (o) => o !== a) });
ally('celes', '성가대장 셀레스', '사제', 6, 4, 6, '평범함', '향기: 등장 시 내 손패의 동료 하나를 바로 소환', { kws: ['향기'],
  onSummon: (a, s) => { if (!E.scent(s)) return; const i = s.hand.findIndex((c) => DEFS[c.id].kind === 'ally'); if (i >= 0) { const [c] = s.hand.splice(i, 1); E.summon(s, c.id); } } });
ally('elliot', '홀로 기도하는 수사 엘리엇', '사제', 2, 1, 4, '낯가림', '신사: 내 턴 끝에 챔피언 체력 +2', { kws: ['신사'], endTurn: (a, s) => { if (E.alone(a)) E.healChamp(s, 2); } });
ally('veil', '이단 심문관 베일', '사제', 4, 3, 4, '평범함', '악당 4장: 내 챔피언 체력 +3 · 8장: 적 동료 전체 2 피해', { kws: ['악당'],
  villain: [[4, (a, s) => E.healChamp(s, 3)], [8, (a, s) => E.foeAllies(s).forEach((t) => E.hitAlly(t, 2))]] });

ally('hild', '묵언 수녀 힐드', '사제', 4, 2, 5, '꼼꼼함', '등장: 내 챔피언 체력 +3', { onSummon: (a, s) => E.healChamp(s, 3) });
ally('cain', '파문당한 사제 카인', '사제', 3, 3, 3, '평범함', '악당 3장: +1/+1 · 6장: 내 챔피언 체력 +4', { kws: ['악당'],
  villain: [[3, (a) => { a.atk += 1; a.hp += 1; a.max += 1; }], [6, (a, s) => E.healChamp(s, 4)]] });
// ---- 토큰 (스킬·스크롤이 부르는 동료) ----
ally('pilgrim', '순례자', '사제', 0, 0, 3, '낯가림', '', { token: true });
ally('pilgrim2', '순례자', '사제', 0, 1, 4, '낯가림', '', { token: true, figOf: 'pilgrim' });
ally('wall5', '성벽', '중립', 0, 0, 5, '낯가림', '', { token: true });
ally('wall3', '성벽', '중립', 0, 0, 3, '낯가림', '', { token: true, figOf: 'wall5' });
ally('shieldman', '방패병', '중립', 0, 0, 3, '낯가림', '', { token: true });
ally('shieldman2', '방패병', '중립', 0, 1, 4, '낯가림', '', { token: true, figOf: 'shieldman' });
ally('noonpage', '정오의 시종', '기사', 0, 1, 4, '낯가림', '', { token: true });
ally('protogolem', '시제품 골렘', '마법사', 0, 2, 3, '꼼꼼함', '', { token: true, shape: 'golem' });
ally('protogolem2', '시제품 골렘', '마법사', 0, 3, 4, '꼼꼼함', '', { token: true, shape: 'golem', figOf: 'protogolem' });

// ---- 기사단 융합 (가레스 γ 조합일 때만, champions.js가 켠다) ----
ally('f_peter', '서임받은 피터', '기사', 0, 4, 4, '급함', '등장: 적 동료 하나 2 피해', { fused: true,
  onSummon: (a, s) => { const t = E.killableFoe(s, 2) || E.bestFoeAlly(s); if (t) E.hitAlly(t, 2); } });
ally('f_gate', '무너지지 않는 성문', '기사', 0, 3, 10, '낯가림', '내 챔피언이 받는 피해 -1', { fused: true, champGuard: 1 });
ally('f_flag', '깃발의 결투사', '검사', 0, 6, 6, '도전', '등장: 내 다른 동료 +1/+0', { fused: true, onSummon: (a, s) => buffMine(s, 1, 0, (o) => o !== a) });
/** Fusions that only work with 가레스's γ combo. */
export const KNIGHT_FUSIONS = { 'luka+peter': 'f_peter', 'derek+loren': 'f_gate', 'born+os': 'f_flag' };
for (const id of ['peter', 'luka', 'loren', 'derek', 'os', 'born']) DEFS[id].knightFuse = true;

// ---- 스크롤: 중립 ----
scroll('painkiller', '진통제', 2, '내 챔피언 체력 +4', null, (c) => E.healChamp(c.s, 4), { heal: true, ai: (s) => s.champ.hp <= s.champ.max - 4 });
scroll('tube', '기송관', 2, '내 동료 하나를 손패로 되돌리고 비용 -1', 'myAlly', (c) => { const h = E.bounce(c.t); if (h) h.disc = 1; },
  { pick: (o) => !DEFS[o.id].token && !DEFS[o.id].fused });
// ---- 스크롤: 모험가 ----
scroll('redesign', '설계 변경', 1, '내 동료 하나가 이번 턴 융합 소재(⚙)로 셈', 'myAlly', (c) => { c.t.fuseAs = 'owen'; E.float(c.t, '⚙', '#e3c26b'); }, { kws: ['융합'] });
scroll('powder', '화약고', 4, '내 동료 하나를 처치하고, 그 공격력의 2배만큼 적 동료 전체에 피해', 'myAlly', (c) => {
  const n = E.atkOf(c.t) * 2; c.t.hp = 0; E.foeAllies(c.s).forEach((t) => E.hitAlly(t, n)); });
// ---- 스크롤: 기사 ----
scroll('knightoath', '기사의 맹세', 3, '내 챔피언 체력 +3, 이번 판 최대 의지 +1', null, (c) => { E.healChamp(c.s, 3); E.maxUp(c.s, 1); }, { heal: true });
scroll('noonbell', '정오의 종', 2, '불굴이면 카드 3장, 아니면 1장', null, (c) => E.draw(c.s, E.unyield(c.s) ? 3 : 1), { kws: ['불굴'] });
scroll('rampart', '성벽', 5, '0/5 성벽(중립·낯가림) 1개와 0/3 성벽 1개 소환', null, (c) => { E.summon(c.s, 'wall5'); E.summon(c.s, 'wall3'); });
// ---- 스크롤: 마법사 ----
scroll('rail', '번개 선로', 2, '무작위 적에게 1 피해 3번', null, (c) => hitRandom(c.s, 1, 3));
scroll('lamp', '가로등 섬광', 1, '적 동료 하나 2 피해. 이번 턴 2번째 스크롤이면 3 피해', 'enemyAlly', (c) => E.hit(c.t, (c.s.scrollsTurn || 0) >= 1 ? 3 : 2), { dmg: 2, kws: ['스크롤'] });
scroll('steam', '증기 폭발', 4, '적 동료 전체 2 피해', null, (c) => E.foeAllies(c.s).forEach((t) => E.hitAlly(t, 2)), { ai: (s) => s.other.field.length >= 2 });
scroll('well', '마력 우물', 3, '최대 의지 +1', null, (c) => E.maxUp(c.s, 1), { ai: (s) => s.maxWill < 10 });
scroll('blackrain', '검은 비', 7, '적 동료 전체 4 피해. 불굴이면 적 챔피언 3 피해', null, (c) => {
  E.foeAllies(c.s).forEach((t) => E.hitAlly(t, 4)); if (E.unyield(c.s)) E.hitChamp(c.s.other, 3); }, { kws: ['불굴'] });
scroll('focus', '집중', 1, '다음 스크롤 비용 -2', null, (c) => { c.s.scrollDisc = 2; }, { ai: (s) => s.hand.some((h) => DEFS[h.id].kind === 'scroll' && h.id !== 'focus') });
scroll('soliloquy', '독백', 2, '내 필드 동료가 하나뿐이면 그 동료 +3/+3', null, (c) => { if (c.s.field.length === 1) E.buff(c.s.field[0], 3, 3); },
  { kws: ['신사'], ai: (s) => s.field.length === 1 });
scroll('history', '역사 기록', 2, '이번 판 버려진 스크롤 1장을 패로', null, (c) => { const g = (c.s.scrollGrave || []).filter((id) => id !== 'history'); if (g.length) E.addHand(c.s, g[g.length - 1]); },
  { ai: (s) => (s.scrollGrave || []).some((id) => id !== 'history') });
// ---- 스크롤: 도적 ----
scroll('gust', '칼바람', 0, '적 동료 하나 1 피해', 'enemyAlly', (c) => E.hit(c.t, 1), { dmg: 1 });
scroll('pickpocket', '소매치기', 1, '적 손패 무작위 1장 비용 +1, 카드 1장', null, (c) => { const h = pick(c.s.other.hand); if (h) h.disc -= 1; E.draw(c.s, 1); });
scroll('broker', '정보상', 1, '가속이면 카드 2장, 아니면 1장', null, (c) => E.draw(c.s, E.accel(c.s) ? 2 : 1), { kws: ['가속'] });
scroll('poisonoil', '독 바르기', 1, '내 동료 하나: 동료를 치면 그 동료 처치 (1번)', 'myAlly', (c) => { c.t.venom = true; E.float(c.t, '독', '#a8d'); });
scroll('smokescreen', '연막', 2, '내 동료 전체 이번 턴 친근함', null, (c) => E.allies(c.s).forEach((o) => E.tmpPer(o, '친근함')), { kws: ['친근함'], ai: (s) => s.field.length >= 2 });
scroll('alley', '뒷골목', 2, '친근함 동료 하나가 적 챔피언을 바로 친다 (필드 조건 무시)', 'myAlly', (c) => E.strikeChamp(c.t),
  { pick: (o) => o.per === '친근함' && o.used === 0 && !o.frozen });
scroll('contract', '청부', 3, '적 동료 하나 처치. 그 동료 체력 4 이상이면 비용 +2', 'enemyAlly', (c) => {
  if (c.t.hp >= 4) c.s.will -= 2; c.t.hp = 0; E.float(c.t, '처치', '#d66'); }, { pick: (o, s) => o.hp < 4 || s.will >= 5, dmg: 99 });
scroll('ledger', '피 묻은 장부', 2, '이번 판 제거된 동료 5장마다 카드 1장', null, (c) => E.draw(c.s, Math.floor(E.state().removed / 5)), { kws: ['악당'], ai: () => E.state().removed >= 5 });
// ---- 스크롤: 격투가 ----
scroll('fury', '분노', 0, '내 챔피언 2 피해, 이번 턴 의지 +1', null, (c) => { E.hitChamp(c.s, 2); c.s.will += 1; }, { kws: ['광폭'], ai: (s) => s.champ.hp > 8 });
scroll('grit', '투지', 1, '광폭이면 내 동료 하나 +3/+0, 아니면 +1/+0', 'myAlly', (c) => E.buff(c.t, E.rage(c.s) ? 3 : 1, 0), { kws: ['광폭'] });
scroll('flurry', '연타', 2, '내 동료 하나 이번 턴 도전', 'myAlly', (c) => { c.t.atkTurn = 2; E.float(c.t, '도전', '#e3c26b'); });
scroll('wrap', '붕대 감기', 2, '내 챔피언 체력 +3. 광폭이면 카드 1장', null, (c) => { E.healChamp(c.s, 3); if (E.rage(c.s)) E.draw(c.s, 1); }, { heal: true, kws: ['광폭'] });
scroll('faceoff', '정면 승부', 2, '내 동료 하나와 적 동료 하나가 서로 친다. 내 동료가 살면 +1/+1', 'myAlly', (c) => {
  const t = E.bestFoeAlly(c.s); if (!t) return; const a = c.t; E.hitAlly(t, E.atkOf(a)); E.hitAlly(a, E.atkOf(t)); if (a.hp > 0) E.buff(a, 1, 1); },
  { ai: (s) => s.other.field.length > 0 });
scroll('roar', '함성', 3, '내 동료 전체 +1/+0. 광폭이면 +2/+0', null, (c) => buffMine(c.s, E.rage(c.s) ? 2 : 1, 0), { kws: ['광폭'], ai: (s) => s.field.length >= 2 });
scroll('cage', '투기장 철창', 4, '모든 동료 2 피해', null, (c) => { [...E.allies(c.s), ...E.foeAllies(c.s)].forEach((t) => E.hitAlly(t, 2)); },
  { ai: (s) => s.other.field.length > s.field.length });
scroll('lastblow', '마지막 한 방', 5, '광폭이면 적 챔피언 6 피해, 아니면 3', null, (c) => E.hitChamp(c.s.other, E.rage(c.s) ? 6 : 3), { kws: ['광폭'] });
// ---- 스크롤: 사제 ----
scroll('prayer', '기도', 1, '내 챔피언 체력 +3', null, (c) => E.healChamp(c.s, 3), { heal: true, ai: (s) => s.champ.hp <= s.champ.max - 3 });
scroll('bless', '축복', 1, '내 동료 하나 +1/+2', 'myAlly', (c) => E.buff(c.t, 1, 2));
scroll('calm', '고요', 2, '향기면 카드 2장, 내 챔피언 체력 +2', null, (c) => { if (E.scent(c.s)) E.draw(c.s, 2); E.healChamp(c.s, 2); }, { heal: true, kws: ['향기'] });
scroll('holywater', '성수', 2, '내 동료 전체 체력 +2', null, (c) => E.allies(c.s).forEach((o) => E.healAlly(o, 2)), { heal: true, ai: (s) => s.field.filter((o) => o.hp < o.max).length >= 2 });
scroll('penance', '참회', 2, '적 동료 하나 이번 턴과 다음 턴 공격력 0', 'enemyAlly', (c) => E.weaken(c.t, 99, 2));
scroll('guide', '선도', 3, '내 동료 하나 꼼꼼함이 되고 +1/+1', 'myAlly', (c) => { c.t.per = '꼼꼼함'; E.buff(c.t, 1, 1); }, { kws: ['꼼꼼함'] });
scroll('procession', '순례 행렬', 4, '0/3 순례자(사제·낯가림) 2명, 내 챔피언 체력 +2', null, (c) => { E.summon(c.s, 'pilgrim'); E.summon(c.s, 'pilgrim'); E.healChamp(c.s, 2); }, { heal: true });
scroll('bell', '부활의 종', 6, '이번 판 쓰러진 내 동료 중 비용이 가장 높은 하나를 되살림', null, (c) => {
  const g = c.s.grave.filter((id) => !DEFS[id].token && !DEFS[id].fused).sort((p, q) => DEFS[q].cost - DEFS[p].cost)[0];
  if (g) { c.s.grave.splice(c.s.grave.indexOf(g), 1); E.summon(c.s, g); } }, { ai: (s) => s.grave.some((id) => DEFS[id].cost >= 4) });

// ---- 스크롤: 클래스마다 어그로 덱용 뽑기 (duel-scrolls.md "어그로 뽑기") ----
// 모두 1비용 · 카드 1장, 클래스 조건을 채우면 2장. aggroDraw: 어그로 조합의 기본 덱이 먼저 챙긴다.
const drawIf = (id, name, text, cond, kws) => scroll(id, name, 1, text, null, (c) => E.draw(c.s, cond(c.s) ? 2 : 1),
  { kws, aggroDraw: true, ai: (s) => cond(s) || s.hand.length <= 2 });
drawIf('radio', '출동 무전', '카드 1장. 내 필드에 급함 동료가 있으면 2장', (s) => s.field.some((a) => a.per === '급함' || a.haste || (s.P.haste && s.P.haste(a, s))), ['급함']);
drawIf('shorthand', '속기', '카드 1장. 이번 턴 이미 스크롤을 냈으면 2장', (s) => (s.scrollsTurn || 0) >= 1, ['스크롤']);
drawIf('cheer', '승리 세리머니', '카드 1장. 이번 턴 적 동료를 쓰러뜨렸으면 2장', (s) => (s.killsTurn || 0) >= 1, []);
drawIf('herald', '전령의 깃발', '카드 1장. 내 필드 동료가 적보다 많으면 2장', (s) => s.field.length > s.other.field.length, []);
drawIf('grace', '감사 기도', '카드 1장. 이번 턴 내 챔피언이 회복했으면 2장', (s) => (s.healedTurn || 0) > 0, []);
drawIf('combo', '연계', '카드 1장. 이번 턴 이것 말고 카드를 2장 이상 냈으면 2장', (s) => (s.cardsTurn || 0) >= 3, []);

// ---- 스크롤의 클래스 (duel-scrolls.md: 클래스 스크롤은 그 클래스 챔피언만) ----
const CLS = {
  모험가: ['furnace', 'redesign', 'cog', 'pipe', 'scrap', 'rebuild', 'powder', 'map', 'radio'],
  기사: ['shields', 'rank', 'knightoath', 'noonbell', 'horn', 'gauntlet', 'banner', 'rampart', 'herald'],
  마법사: ['rail', 'lamp', 'steam', 'well', 'blackrain', 'focus', 'soliloquy', 'history', 'shorthand'],
  도적: ['gust', 'pickpocket', 'broker', 'poisonoil', 'smokescreen', 'alley', 'contract', 'ledger', 'combo'],
  격투가: ['fury', 'grit', 'flurry', 'wrap', 'faceoff', 'roar', 'cage', 'lastblow', 'cheer'],
  사제: ['prayer', 'bless', 'calm', 'holywater', 'penance', 'guide', 'procession', 'bell', 'grace'],
};
for (const [cls, ids] of Object.entries(CLS)) for (const id of ids) DEFS[id].cls = cls;
for (const d of Object.values(DEFS)) if (d.kind === 'scroll' && !d.cls) d.cls = '중립';
for (const id of ['bandage', 'painkiller']) DEFS[id].heal = true;
