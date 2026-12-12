// 모험가 class cards and 아서's skills as the user designed them (2026-12-11,
// design/gdd/duel-adventurer.md): 11 allies, 7 scrolls, 5 skills. Numbers and effects are the
// user's; names and the 혼향 versions are ours. Allies are tribe 중립 with cls 모험가, so only a
// 모험가 champion may take them (src/duel/loadout.js cardPool).
import { E, DEFS, ally, scroll, skill } from './cards.js';

const V = { set: 'v2', cls: '모험가' };
const kill = (t) => { if (!t) return; t.hp = 0; E.float(t, '제거', '#d66'); };
const gold = '#e3c26b';
/** One cost off a card in hand (its disc), shown on the card face. */
const cheaper = (h) => { h.disc = (h.disc || 0) + 1; };

// ---- 동료 (공격력/체력) ----
ally('v_rookie', '풋내기 모험가', '중립', 1, 1, 1, '급함', '', V);
// shortcut: "다음 턴에 제거" = at the end of my next turn (same as 하루살이 용병)
ally('v_scout', '길잡이 정찰병', '중립', 2, 2, 1, '차분함', '내 다음 턴이 끝나면 사라진다', { ...V,
  endTurn: (a) => { if (E.state().turnId > a.born) kill(a); } });
ally('v_ward', '부적 두른 견습생', '중립', 2, 1, 2, '평범함', '스크롤 피해를 받지 않는다', { ...V, noScroll: true });
ally('v_guard', '의뢰인 호위병', '중립', 4, 2, 4, '평범함', '손패에 있을 때 내 챔피언이 피해를 입으면 비용 -1', { ...V,
  inHand: { champHit: (h) => cheaper(h) } });
ally('v_twin', '쌍검 사냥꾼', '중립', 3, 3, 3, '도전', '', V);
// 가속 and 향기 are the existing conditions: the effect works only while the condition holds
ally('v_vet', '노련한 생존가', '중립', 4, 4, 3, '평범함', '가속: 피해를 받은 적 없을 때 쓰러질 피해를 받으면 체력 1로 버틴다', { ...V, kws: ['가속'],
  endure: (a) => E.accel(a.side) });
ally('v_herb', '약초꾼 할멈', '중립', 5, 2, 5, '평범함', '향기: 손패에 있을 때 내 필드의 동료가 제거되면 비용 -1', { ...V, kws: ['향기'],
  inHand: { allyDied: (h, s) => { if (E.scent(s)) cheaper(h); } } });
ally('v_elder', '길드 선배', '중립', 6, 3, 3, '평범함', '제거되면 손패의 내 동료 전체 +1/+1', { ...V,
  onDeath: (a, s) => s.hand.filter((h) => DEFS[h.id].kind === 'ally').forEach((h) => E.buffAny(h, 1, 1)) });
ally('v_giant', '말없는 거인', '중립', 6, 0, 8, '평범함', '신사: 피해를 받을 때마다 +3/+0', { ...V, kws: ['신사'],
  onHurt: (a) => { if (E.alone(a)) E.buff(a, 3, 0); } });
ally('v_mapper', '지도 수집가', '중립', 9, 9, 7, '꼼꼼함', '공격력 12에 닿으면 덱에 없는 스크롤 2장을 손패에 (한 번)', { ...V,
  check: (a, s) => {
    if (a.mapped || E.atkOf(a) < 12) return;
    a.mapped = true; E.float(a, '스크롤 2장', gold);
    const pool = Object.values(DEFS).filter((d) => d.kind === 'scroll' && d.set === 'v2' && (d.cls === '중립' || d.cls === '모험가') && !s.deckIds.includes(d.id));
    for (let i = 0; i < 2 && pool.length; i++) E.addHand(s, pool.splice(Math.floor(E.rng() * pool.length), 1)[0].id);
  } });
ally('v_innkeep', '여관 주인', '중립', 8, 5, 5, '친근함', '', V);

// ---- 스크롤 ----
scroll('v_recall', '귀환 신호', 1, '내 동료 하나를 손패로 되돌린다', 'myAlly', (c) => E.bounce(c.t), { ...V,
  ai: (s) => s.field.some((o) => o.hp < o.max - 1), aiPick: (s, st, pool) => pool.slice().sort((p, q) => (q.max - q.hp) - (p.max - p.hp))[0] });
scroll('v_sling', '돌팔매', 1, '적 동료 둘에게 각각 1 피해', 'enemyAlly', (c) => c.ts.forEach((t) => E.hitAlly(t, 1)), { ...V, dmg: 1, tgts: ['enemyAlly', 'enemyAlly'] });
scroll('v_bait', '미끼 작전', 1, '내 동료 하나를 제거하고 카드 2장', 'myAlly', (c) => { kill(c.t); E.draw(c.s, 2); }, { ...V,
  ai: (s) => s.hand.length <= 3, aiPick: (s, st, pool) => pool.slice().sort((p, q) => E.atkOf(p) - E.atkOf(q))[0] });
scroll('v_contract', '헐값 계약서', 2, '손패의 내 동료 하나 비용 -1', 'myHandAlly', (c) => { cheaper(c.t); E.log(`${DEFS[c.t.id].name}: 비용 -1`); }, V);
scroll('v_trap', '덫 놓기', 2, '적 동료 하나 1 피해, 내 손패가 5장 이상이면 3 피해', 'enemyAlly', (c) => E.hitAlly(c.t, c.s.hand.length >= 5 ? 3 : 1), { ...V, dmg: 1 });
scroll('v_stun', '기절 가루', 3, '적 동료 하나 다음 적 턴 공격 불가', 'enemyAlly', (c) => { c.t.frozen = true; E.float(c.t, '기절', '#9cf'); }, { ...V,
  aiPick: (s, st, pool) => pool.slice().sort((p, q) => E.atkOf(q) - E.atkOf(p))[0], ai: (s) => s.other.field.some((o) => E.atkOf(o) >= 3) });
scroll('v_pickpocket', '소매치기', 4, '적 손패에서 비용이 가장 높은 스크롤 하나를 버린다', null, (c) => {
  const h = c.s.other.hand, sc = h.filter((x) => DEFS[x.id].kind === 'scroll').sort((p, q) => DEFS[q.id].cost - DEFS[p.id].cost)[0];
  if (!sc) { E.log(`${c.s.other.name}: 버릴 스크롤이 없음`); return; }
  h.splice(h.indexOf(sc), 1); E.log(`${c.s.other.name}: ${DEFS[sc.id].name} 버려짐`); }, { ...V, ai: (s) => s.other.hand.length >= 3 });

// ---- 아서 스킬 (혼향은 우리 설계) ----
const sk = (id, name, cost, text, tgt, play, e, x = {}) => { skill(id, name, cost, text, tgt, play, e); Object.assign(DEFS[id], x); };
sk('a_cheer', '어깨 두드리기', 0, '필드나 손패의 내 동료 하나 +2/+0', 'myAllyOrHand', (c) => E.buffAny(c.t, 2, 0),
  { text: '필드나 손패의 내 동료 하나 +3/+1', play: (c) => E.buffAny(c.t, 3, 1) });
sk('a_scout', '정찰', 0, '카드 1장, 적 동료 하나 1 피해', 'enemyAlly', (c) => { E.draw(c.s, 1); if (c.t) E.hitAlly(c.t, 1); },
  { text: '카드 1장, 적 동료 하나 2 피해', play: (c) => { E.draw(c.s, 1); if (c.t) E.hitAlly(c.t, 2); } }, { dmg: 1, optTgt: true });
sk('a_volley', '연속 투척', 1, '적 동료 둘에게 각각 2 피해', 'enemyAlly', (c) => c.ts.forEach((t) => E.hitAlly(t, 2)),
  { text: '적 동료 둘에게 각각 3 피해', play: (c) => c.ts.forEach((t) => E.hitAlly(t, 3)) }, { dmg: 2, tgts: ['enemyAlly', 'enemyAlly'], eTgts: ['enemyAlly', 'enemyAlly'] });
const fullHeal = (t) => E.healAlly(t, t.max - t.hp);
sk('a_bandage', '붕대 감기', 1, '내 동료 하나 체력을 모두 회복', 'myAlly', (c) => fullHeal(c.t),
  { text: '내 동료 하나 체력을 모두 회복하고 +0/+2', play: (c) => { fullHeal(c.t); E.buff(c.t, 0, 2); } },
  { pick: (o) => o.hp < o.max, aiPick: (s, st, pool) => pool.slice().sort((p, q) => (q.max - q.hp) - (p.max - p.hp))[0] });
// The will refund goes up to the turn's maximum, never past it
const breath = (c) => { const v = Math.min(4, c.s.maxWill - c.s.will); c.s.will += v; E.float(c.s.champ, `의지 +${v}`, gold); };
sk('a_breath', '숨 고르기', 2, '내 의지 4 회복 (최대 의지를 넘지 않음)', null, breath,
  { cost: 1, text: '내 의지 4 회복 (최대 의지를 넘지 않음)', play: breath },
  { ai: (s, c) => s.maxWill - (s.will - (c.enh ? 1 : 2)) >= 4 && s.hand.some((h) => h !== c && DEFS[h.id].cost >= 3) });

// ---- 2차 모험가 카드 (사용자 설계, 2026-12-11) ----
const V2 = { ...V, wave: 2 }; // the cards made with 아서 α (its default deck takes them first)
ally('v_brawler', '거리의 싸움꾼', '중립', 4, 4, 3, '평범함', '공격력을 받을 때마다 +0/+1', { ...V2, onAtkBuff: (a) => E.buff(a, 0, 1) });
ally('v_bard', '떠돌이 음유시인', '중립', 6, 3, 3, '평범함', '소환 시 내 동료 전체 +2/+0', { ...V2, onSummon: (a, s) => E.allies(s).forEach((o) => E.buff(o, 2, 0)) });
ally('v_eager', '조급한 탐험가', '중립', 3, 2, 4, '급함', '급함을 받으면 성격이 도전으로 바뀐다', { ...V2, hasteTo: '도전' });
ally('v_blade', '방랑 검객', '중립', 6, 3, 7, '도전', '', V2);
ally('v_medic', '야전 의무병', '중립', 5, 2, 7, '평범함', '소환 시 내 동료 하나 +1/+3', { ...V2, tgt: 'myAlly',
  onSummon: (a, s, t) => { if (t && t !== a) E.buff(t, 1, 3); } });
ally('v_glutton', '대식가 용병', '중립', 5, 5, 5, '평범함', '회복받을 때마다 +1/+0', { ...V2, onHeal: (a) => E.buff(a, 1, 0) });

scroll('v_whet', '숫돌', 4, '이번 턴 내 동료 하나 +3/+0', 'myAlly', (c) => E.tmpBuff(c.t, 3), V2);
scroll('v_shields', '방패 들어', 4, '내 다음 턴까지 내 동료 하나 +0/+3, 내 동료가 3 이상이면 대신 무적', 'myAlly', (c) => {
  if (c.s.field.length >= 3) { c.t.invuln = true; E.float(c.t, '무적', gold); } else E.tmpHp(c.t, 3); }, { ...V2,
  ai: (s) => s.other.field.length > 0, aiPick: (s, st, pool) => pool.slice().sort((p, q) => E.atkOf(q) - E.atkOf(p))[0] });
scroll('v_feast', '승전 잔치', 6, '내 동료 전체 +2/+0', null, (c) => E.allies(c.s).forEach((o) => E.buff(o, 2, 0)), { ...V2, ai: (s) => s.field.length >= 3 });
scroll('v_legacy', '뒤를 부탁해', 5, '내 동료 하나를 제거하고, 다른 내 동료 하나가 그 공격력과 체력만큼 오른다', 'myAlly', (c) => {
  const [gone, heir] = c.ts; if (!heir) return;
  const aura = gone.adv3 ? 2 : 0; // α's +2/+2 stays with the passive, so it is not handed on twice
  const at = Math.max(0, E.atkOf(gone) - aura), hp = Math.max(0, gone.hp - aura); kill(gone); E.buff(heir, at, hp); }, { ...V2,
  tgts: ['myAlly', 'myAlly'], pick: (o, s) => s.field.length >= 2, ai: (s) => s.field.length >= 3,
  aiPick: (s, st, pool, c, i) => (i === 0 ? pool.slice().sort((p, q) => (p.used ? -1 : 0) - (q.used ? -1 : 0) || E.atkOf(p) + p.hp - E.atkOf(q) - q.hp)[0] : null) });

// ---- 아서 α 스킬 (혼향은 우리 설계) ----
sk('aa_rush', '출발 신호', 2, '이번 턴 내 동료 셋에게 급함 · 차분함', 'myAlly', (c) => c.ts.forEach((t) => E.tmpPers(t, ['급함', '차분함'])),
  { cost: 1, text: '이번 턴 내 동료 셋에게 급함 · 차분함', play: (c) => c.ts.forEach((t) => E.tmpPers(t, ['급함', '차분함'])) },
  { tgts: ['myAlly', 'myAlly', 'myAlly'], eTgts: ['myAlly', 'myAlly', 'myAlly'], ai: (s) => s.field.some((o) => o.born === E.state().turnId),
    aiPick: (s, st, pool) => pool.slice().sort((p, q) => (q.born === E.state().turnId) - (p.born === E.state().turnId) || E.atkOf(q) - E.atkOf(p))[0] });
/** One random card from my deck that matches f, into my hand. */
const fetchOne = (s, f) => { const idx = s.deck.map((x, i) => (f(DEFS[x.id]) ? i : -1)).filter((i) => i >= 0); if (!idx.length) return;
  const [x] = s.deck.splice(idx[Math.floor(E.rng() * idx.length)], 1); if (s.hand.length < E.tune('hand_limit')) s.hand.push(x); };
const supply = (c) => { fetchOne(c.s, (d) => d.kind === 'ally' && d.cls === '모험가'); fetchOne(c.s, (d) => d.kind === 'scroll'); };
sk('aa_supply', '보급 요청', 2, '덱에서 무작위 모험가 동료 1장과 스크롤 1장을 손패에', null, supply,
  { cost: 1, text: '덱에서 무작위 모험가 동료 1장과 스크롤 1장을 손패에', play: supply }, { ai: (s) => s.hand.length <= E.tune('hand_limit') - 3 });
const camp = (c) => E.allies(c.s).forEach((o) => E.healAlly(o, o.max - o.hp));
sk('aa_camp', '야영', 3, '내 동료 전체 체력을 모두 회복', null, camp, { cost: 2, text: '내 동료 전체 체력을 모두 회복', play: camp },
  { ai: (s) => E.allies(s).reduce((n, o) => n + o.max - o.hp, 0) >= 4 });
