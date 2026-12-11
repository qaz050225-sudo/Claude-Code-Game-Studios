// The neutral pool as the user designed it (2026-12-11, design/gdd/duel-neutral.md): 10 allies and
// 15 scrolls every champion may use. They replace the older neutral allies and scrolls in deck pools
// (those definitions stay only because foes and old saves still name them). Names are ours; numbers
// and effects are the user's.
import { E, DEFS, ally, scroll } from './cards.js';

const N = { set: 'v2' };
const kill = (t) => { if (!t) return; t.hp = 0; E.float(t, '제거', '#d66'); };
const byAtk = (list) => list.slice().sort((p, q) => E.atkOf(q) - E.atkOf(p));
/** The always-on keywords 행운의 부적 can give (conditional ones need a card's own effect). */
export const LUCKY_KWS = ['수호', '도박꾼', '반격'];
/** Ally cards in my hand, dearest first (hand effects pick the first). */
const handAllies = (s) => s.hand.filter((c) => DEFS[c.id].kind === 'ally').sort((p, q) => DEFS[q.id].cost - DEFS[p.id].cost);

// ---- 동료 (공격력/체력) ----
ally('n_kid', '골목 꼬마', '중립', 1, 1, 1, '평범함', '', N);
ally('n_runner', '성급한 전령', '중립', 2, 2, 1, '급함', '', N);
ally('n_porter', '부두 짐꾼', '중립', 5, 4, 4, '평범함', '', N);
ally('n_loner', '외톨이 결투사', '중립', 4, 3, 2, '평범함', '신사: 체력 +3', { ...N, kws: ['신사'], gentHp: 3 });
ally('n_thorn', '가시 방패병', '중립', 3, 1, 3, '평범함', '수호 · 반격', { ...N, kws: ['수호', '반격'] });
ally('n_broker', '정보 상인', '중립', 2, 1, 2, '평범함', '소환 시 카드 1장', { ...N, onSummon: (a, s) => E.draw(s, 1) });
// shortcut: "다음 턴에 제거" = at the end of my next turn, so it attacks once before it goes
ally('n_merc', '하루살이 용병', '중립', 1, 3, 1, '평범함', '내 다음 턴이 끝나면 사라진다', { ...N,
  endTurn: (a) => { if (E.state().turnId > a.born) kill(a); } });
// shortcut: the strongest enemy ally is picked for the player (allies have no target step on summon)
ally('n_hunter', '청부 사냥꾼', '중립', 7, 4, 2, '평범함', '소환 시 적 동료 하나 제거 (공격력이 가장 높은 동료)', { ...N,
  onSummon: (a, s) => kill(byAtk(s.other.field)[0]) });
ally('n_legend', '이름 없는 영웅', '중립', 9, 5, 6, '급함', '급함 · 차분함 · 도전 · 꼼꼼함', { ...N, pers: ['급함', '차분함', '도전', '꼼꼼함'] });
ally('n_golem', '버려진 경비 골렘', '중립', 5, 1, 7, '평범함', '내 턴이 끝날 때 체력 -1', { ...N, endTurn: (a) => E.hitAlly(a, 1, true) });

// ---- 스크롤 ----
scroll('n_spark', '불씨 화살', 2, '적 동료 하나 2 피해', 'enemyAlly', (c) => E.hit(c.t, 2), { ...N, dmg: 2 });
scroll('n_note', '쪽지', 1, '카드 1장', null, (c) => E.draw(c.s, 1), N);
scroll('n_execute', '처형 명령', 6, '적 동료 하나 제거', 'enemyAlly', (c) => kill(c.t), { ...N, dmg: 99 });
scroll('n_cheer', '응원', 2, '내 동료 하나 +1/+1', 'myAlly', (c) => E.buff(c.t, 1, 1), N);
scroll('n_horn', '진군 나팔', 5, '이번 턴 내 동료 전체 +1/+0', null, (c) => E.allies(c.s).forEach((o) => { o.tmpAtk += 1; E.float(o, '+1공', '#e3c26b'); }),
  { ...N, ai: (s) => s.field.length >= 3 });
scroll('n_purge', '대청소', 10, '필드의 모든 동료 제거', null, (c) => [...E.allies(c.s), ...E.foeAllies(c.s)].forEach(kill),
  { ...N, ai: (s) => s.other.field.length >= s.field.length + 2 });
// shortcut: two-target cards pick for the player, strongest first (as 사슬 낫 휘두르기 already does)
scroll('n_double', '이중 처형', 8, '적 동료 둘 제거 (공격력이 높은 순)', null, (c) => byAtk(c.s.other.field).slice(0, 2).forEach(kill),
  { ...N, ai: (s) => s.other.field.length >= 2 });
scroll('n_hurry', '재촉', 1, '내 동료 하나 급함이 된다', 'myAlly', (c) => E.addPer(c.t, '급함'), N);
scroll('n_flurry', '연속 공격 지시', 3, '이번 턴 내 동료 하나 도전', 'myAlly', (c) => { c.t.atkTurn = 2; E.float(c.t, '도전', '#e3c26b'); }, N);
scroll('n_hitrun', '치고 빠지기', 4, '적 동료 하나 3 피해, 내 동료 하나 +0/+2 (체력이 가장 낮은 동료)', 'enemyAlly', (c) => {
  E.hit(c.t, 3); const m = E.allies(c.s).slice().sort((p, q) => p.hp - q.hp)[0]; if (m) E.buff(m, 0, 2); }, { ...N, dmg: 3 });
// shortcut: hand effects take my dearest ally in hand (there is no hand-target step yet)
scroll('n_charm', '행운의 부적', 2, '손패의 내 동료 하나에 무작위 키워드 (수호 · 도박꾼 · 반격)', null, (c) => {
  const h = handAllies(c.s)[0]; if (!h) return; h.mod = h.mod || { atk: 0, hp: 0, kws: [] };
  const left = LUCKY_KWS.filter((k) => !h.mod.kws.includes(k) && !(DEFS[h.id].kws || []).includes(k)); if (!left.length) return;
  const k = left[Math.floor(E.rng() * left.length)]; h.mod.kws.push(k); E.log(`${DEFS[h.id].name}: ${k}`); }, { ...N, kws: [...LUCKY_KWS], ai: (s) => handAllies(s).length > 0 });
scroll('n_lunch', '든든한 도시락', 3, '손패의 내 동료 하나 +1/+2', null, (c) => {
  const h = handAllies(c.s)[0]; if (!h) return; h.mod = h.mod || { atk: 0, hp: 0, kws: [] }; h.mod.atk += 1; h.mod.hp += 2; }, { ...N, ai: (s) => handAllies(s).length > 0 });
scroll('n_buckshot', '산탄', 3, '적 동료 둘에게 각각 2 피해 (공격력이 높은 순)', null, (c) => byAtk(c.s.other.field).slice(0, 2).forEach((t) => E.hitAlly(t, 2)),
  { ...N, ai: (s) => s.other.field.length >= 1 });
scroll('n_finish', '확인 사살', 5, '적 동료 하나 4 피해, 쓰러지면 카드 1장', 'enemyAlly', (c) => { E.hit(c.t, 4); if (c.t.hp <= 0) E.draw(c.s, 1); }, { ...N, dmg: 4 });
scroll('n_meddle', '훼방', 4, '적 손패 무작위 1장을 버린다', null, (c) => {
  const h = c.s.other.hand; if (!h.length) return; const [x] = h.splice(Math.floor(E.rng() * h.length), 1); E.log(`${c.s.other.name}: ${DEFS[x.id].name} 버려짐`); },
  { ...N, ai: (s) => s.other.hand.length > 0 });

for (const d of Object.values(DEFS)) if (d.set === 'v2' && d.kind === 'scroll') d.cls = '중립';
