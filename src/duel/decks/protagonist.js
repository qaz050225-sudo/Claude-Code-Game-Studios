// Dedicated deck cards for 아서 (protagonist, design/gdd/duel-deck-protagonist.md): per combo 6 allies
// + 3 scrolls, and the combo overrides that drive each deck's mechanic. α (key a) is the user's own
// design and is not touched here. Each deck runs a counter kept on the side object:
//   β 증기 압력 (s.arSteam) — build steam, hold it at 4+ for 과열 or spend it for bursts.
//   γ 추적 → 황혼 (s.arTrack) — champion hits leave marks; once 가속 ends they turn into attack.
//   일반 바통 릴레이 (s.arBaton) — allies that strike on the turn they arrive pass the baton.
// The counters are plain numbers any 모험가 deck can fill and spend; only the combo passive adds
// the thresholds, so the cards work elsewhere but shine with their combo.
import { E, DEFS, ally, scroll } from '../cards.js';

const gold = '#e3c26b';
const mine = (s, f = () => true) => E.allies(s).filter(f);
const isAlly = (d) => d.kind === 'ally';
const V = (k) => ({ set: 'v2', cls: '모험가', deck: `protagonist.${k}` });
const now = () => E.state().turnId;

/** Tuning (design/gdd/duel-deck-protagonist.md 공식·튜닝값). */
export const AR_TUNE = {
  steamMax: 8, steamHot: 4, overdriveCost: 6, // β
  trackMax: 5, trackPerAtk: 4, // γ: 가속이 아니면 추적 4마다 공격력 +1
  batonDraw: 3, batonMax: 9, // 일반: 바통 3이면 카드 1장 (패시브), 패시브가 없으면 9까지 쌓임
};

// ---- counters ---------------------------------------------------------------------------------
/** Adds n to a side counter (capped), shows it over the champion; returns the new value. */
function addTo(s, key, n, max, label, color) {
  const v = Math.max(0, Math.min(max, (s[key] || 0) + n)); s[key] = v;
  E.float(s.champ, `${label} ${v}`, color); return v;
}
/** Spends n of a counter if there is that much; true when spent. */
function spend(s, key, n, label, color) {
  if ((s[key] || 0) < n) return false;
  s[key] -= n; E.float(s.champ, `${label} ${s[key]}`, color); return true;
}
/** Spends the whole counter; returns how much was spent. */
function spendAll(s, key, label, color) { const v = s[key] || 0; if (v) { s[key] = 0; E.float(s.champ, `${label} 0`, color); } return v; }

const STEAM = '#9cc8e0', TRACK = '#c9a0e0', BATON = '#e0b060';
const steam = (s) => s.arSteam || 0;
const gainSteam = (s, n) => addTo(s, 'arSteam', n, AR_TUNE.steamMax, '증기', STEAM);
const track = (s) => s.arTrack || 0;
const gainTrack = (s, n) => addTo(s, 'arTrack', n, AR_TUNE.trackMax, '추적', TRACK);
const baton = (s) => s.arBaton || 0;
/** Adds baton; with the 일반 passive (P.arRelay) every 3 turns into a card. Hand cards with onBaton answer each gain. */
function gainBaton(s, n) {
  for (let i = 0; i < n; i++) {
    const v = addTo(s, 'arBaton', 1, AR_TUNE.batonMax, '바통', BATON);
    for (const h of s.hand.slice()) if (DEFS[h.id].onBaton) DEFS[h.id].onBaton(h, s);
    if (s.P.arRelay && v >= AR_TUNE.batonDraw) { s.arBaton = 0; E.float(s.champ, '바통 → 카드 1장', BATON); E.draw(s, 1); }
  }
}

// =============================================================================================
// β 순찰 무장 — 증기 압력 (동기화 덱의 씨앗을 자원 엔진으로)
// =============================================================================================
const VB = V('b');
ally('dar_b_kettle', '주전자 쥐', '기계', 1, 1, 1, '급함', '등장: 증기 +1', { ...VB, shape: 'rat',
  onSummon: (a, s) => gainSteam(s, 1) });
ally('dar_b_stoker', '화부 견습생', '기술자', 2, 1, 3, '꼼꼼함', '내 턴 끝: 증기 +1', { ...VB,
  endTurn: (a, s) => gainSteam(s, 1) });
ally('dar_b_piston', '피스톤 권투기', '기계', 3, 3, 3, '평범함', '공격할 때 증기 1을 써서 +2 피해', { ...VB, shape: 'hammer',
  strike: (a) => (spend(a.side, 'arSteam', 1, '증기', STEAM) ? 2 : 0) });
ally('dar_b_gauge', '압력계 골렘', '기계', 4, 2, 6, '낯가림', '증기 4 이상: 공격할 수 있고 공격력 +2', { ...VB, shape: 'golem',
  unshy: (a) => steam(a.side) >= AR_TUNE.steamHot, bonusAtk: (a, s) => (steam(s) >= AR_TUNE.steamHot ? 2 : 0) });
ally('dar_b_valve', '안전밸브 기술자', '기술자', 5, 3, 5, '평범함', '등장: 증기를 모두 써서, 쓴 만큼 무작위 적 동료에게 1 피해씩', { ...VB,
  onSummon: (a, s) => { const n = spendAll(s, 'arSteam', '증기', STEAM);
    for (let i = 0; i < n; i++) { const pool = E.foeAllies(s).filter((o) => o.hp > 0); if (!pool.length) break; E.hitAlly(pool[Math.floor(E.rng() * pool.length)], 1); } } });
ally('dar_b_colossus', '증기 거상', '기계', 7, 5, 6, '평범함', '등장: 증기를 모두 써서, 2마다 +1/+1', { ...VB, shape: 'mech',
  onSummon: (a, s) => { const n = Math.floor(spendAll(s, 'arSteam', '증기', STEAM) / 2); if (n) E.buff(a, n, n); } });

scroll('dar_b_vent', '배기 밸브', 1, '증기 +2. 동기화면 카드 1장', null, (c) => { gainSteam(c.s, 2); if (E.sync(c.s)) E.draw(c.s, 1); }, { ...VB, kws: ['동기화'],
  ai: (s) => steam(s) <= AR_TUNE.steamMax - 2 || E.sync(s) });
scroll('dar_b_blast', '증기 분사', 2, '증기를 모두 써서 적 하나에 그만큼 피해 (최대 6)', 'enemyAny', (c) => {
  const n = Math.min(6, spendAll(c.s, 'arSteam', '증기', STEAM)); if (n) E.hit(c.t, n); }, { ...VB,
  ai: (s) => steam(s) >= 3 && (steam(s) >= 6 || E.foeAllies(s).some((o) => o.hp <= steam(s) && E.atkOf(o) >= 3)),
  aiPick: (s) => E.foeAllies(s).filter((o) => o.hp <= Math.min(6, steam(s))).sort((p, q) => E.atkOf(q) - E.atkOf(p))[0] || s.other.champ });
const overdrive = (c) => {
  if (spend(c.s, 'arSteam', AR_TUNE.overdriveCost, '증기', STEAM)) mine(c.s, E.isMech).forEach((o) => { o.atkTurn = 2; E.float(o, '도전', gold); });
  else gainSteam(c.s, 2);
};
scroll('dar_b_overdrive', '과부하', 3, '증기 6을 써서 이번 턴 내 기계 동료 전체 도전. 증기가 모자라면 증기 +2', null, overdrive, { ...VB,
  ai: (s) => (steam(s) >= AR_TUNE.overdriveCost ? mine(s, E.isMech).filter((o) => o.used === 0 && o.born !== now()).length >= 2 : steam(s) <= AR_TUNE.steamMax - 2) });

// =============================================================================================
// γ 황혼의 단속관 — 추적 → 황혼 (어그로 덱이 가속이 끝난 뒤에도 이어지게)
// =============================================================================================
const VG = V('g');
ally('dar_g_cub', '골목 추적견', '중립', 1, 1, 1, '급함', '적 챔피언을 치면 추적 +1', { ...VG,
  onChamp: (a, s) => gainTrack(s, 1) });
ally('dar_g_lookout', '지붕 위 척후', '중립', 2, 2, 1, '차분함', '등장: 추적이 2 이상이면 카드 1장', { ...VG,
  onSummon: (a, s) => { if (track(s) >= 2) E.draw(s, 1); } });
ally('dar_g_lamp', '황혼 등불지기', '기술자', 2, 1, 3, '평범함', '내 턴 끝: 가속이 아니면 추적 +1', { ...VG, kws: ['가속'],
  endTurn: (a, s) => { if (!E.accel(s)) gainTrack(s, 1); } });
ally('dar_g_cutter', '골목 단속반', '용사', 3, 3, 2, '급함', '가속이 아니면 공격력 +2', { ...VG, kws: ['가속'],
  bonusAtk: (a, s) => (E.accel(s) ? 0 : 2) });
ally('dar_g_bounty', '현상금 사냥꾼', '중립', 4, 3, 3, '평범함', '등장: 추적 1을 써서 적 동료 하나 3 피해', { ...VG, tgt: 'enemyAlly', dmg: 3,
  onSummon: (a, s, t) => { if (t && t.side && spend(s, 'arTrack', 1, '추적', TRACK)) E.hitAlly(t, 3); } });
ally('dar_g_warden', '황혼의 감시자', '용사', 5, 4, 5, '평범함', '등장: 추적이 4 이상이면 도전이 된다', { ...VG,
  onSummon: (a, s) => { if (track(s) >= 4) { a.per = '도전'; E.float(a, '도전', gold); } } });

scroll('dar_g_mark', '표식 화살', 1, '적 챔피언 1 피해, 추적 +1', null, (c) => { E.hitChamp(c.s.other, 1); gainTrack(c.s, 1); }, { ...VG, dmg: 1,
  ai: (s) => track(s) < AR_TUNE.trackMax });
scroll('dar_g_corner', '퇴로 차단', 2, '적 동료 하나 2 피해, 추적 3 이상이면 3 피해', 'enemyAlly', (c) => E.hit(c.t, track(c.s) >= 3 ? 3 : 2), { ...VG, dmg: 2,
  aiPick: (s, st, pool) => { const n = track(s) >= 3 ? 3 : 2; return pool.filter((o) => o.hp <= n).sort((p, q) => E.atkOf(q) - E.atkOf(p))[0] || pool.slice().sort((p, q) => E.atkOf(q) - E.atkOf(p))[0]; } });
scroll('dar_g_verdict', '최후 통첩', 5, '추적을 모두 써서 쓴 만큼 적 챔피언 피해', null, (c) => { const n = spendAll(c.s, 'arTrack', '추적', TRACK); if (n) E.hitChamp(c.s.other, n); }, { ...VG,
  ai: (s) => track(s) >= AR_TUNE.trackMax || (track(s) >= 2 && s.other.champ.hp <= track(s)) });

// =============================================================================================
// 일반 조합 — 바통 릴레이 (급함 입문 덱: 나온 턴에 치는 동료가 바통을 넘긴다)
// =============================================================================================
const VN = V('n');
const cheaper = (h) => { h.disc = (h.disc || 0) + 1; };
ally('dar_n_page', '전령 소년', '중립', 1, 1, 1, '급함', '등장: 바통 +1', { ...VN,
  onSummon: (a, s) => gainBaton(s, 1) });
ally('dar_n_starter', '출발선 주자', '중립', 2, 2, 2, '급함', '소환된 턴에 공격하면 +1 피해', { ...VN,
  strike: (a) => (a.born === now() ? 1 : 0) });
ally('dar_n_rider', '릴레이 기수', '용사', 3, 3, 2, '급함', '소환된 턴에 공격하면 손패의 가장 비싼 동료 비용 -1', { ...VN,
  strike: (a) => { if (a.born !== now()) return 0; const h = a.side.hand.filter((x) => isAlly(DEFS[x.id])).sort((p, q) => DEFS[q.id].cost - DEFS[p.id].cost)[0];
    if (h) { cheaper(h); E.log(`${DEFS[h.id].name}: 비용 -1`); } return 0; } });
ally('dar_n_captain', '돌격 대장', '용사', 4, 3, 3, '급함', '내 다른 급함 동료 공격력 +1', { ...VN,
  aura: (a, o) => (o !== a && o.per === '급함' ? 1 : 0) });
ally('dar_n_courier', '파발 기수', '중립', 5, 4, 4, '급함', '등장: 바통을 모두 써서 쓴 만큼 카드', { ...VN,
  onSummon: (a, s) => { const n = spendAll(s, 'arBaton', '바통', BATON); if (n) E.draw(s, n); } });
ally('dar_n_anchor', '마지막 주자', '용사', 7, 6, 5, '급함', '손패에 있을 때 바통이 오를 때마다 비용 -1', { ...VN,
  onBaton: (h) => cheaper(h) });

scroll('dar_n_gun', '출발 총성', 1, '내 동료 하나 이번 턴 급함 +1/+0, 바통 +1', 'myAlly', (c) => { c.t.haste = true; E.tmpBuff(c.t, 1); gainBaton(c.s, 1); }, { ...VN,
  aiPick: (s, st, pool) => pool.filter((o) => o.used === 0).sort((p, q) => E.atkOf(q) - E.atkOf(p))[0] || pool[0] });
scroll('dar_n_handoff', '바통 터치', 2, '내 동료 하나를 손패로 되돌리고 비용 -2', 'myAlly', (c) => { const h = E.bounce(c.t); if (h) { cheaper(h); cheaper(h); } }, { ...VN,
  pick: (o) => !DEFS[o.id].token && !o.fused,
  ai: (s) => s.hand.length < E.tune('hand_limit') - 1 && s.field.some((o) => o.used > 0 && o.per === '급함' && DEFS[o.id].cost <= 4),
  aiPick: (s, st, pool) => pool.filter((o) => o.used > 0 && o.per === '급함').sort((p, q) => DEFS[p.id].cost - DEFS[q.id].cost)[0] });
const tape = (c) => { const n = spendAll(c.s, 'arBaton', '바통', BATON); if (n) E.buff(c.t, n, n); c.t.haste = true; };
scroll('dar_n_tape', '결승 테이프', 3, '바통을 모두 써서 내 동료 하나 +쓴 만큼/+쓴 만큼, 이번 턴 급함', 'myAlly', tape, { ...VN,
  ai: (s) => baton(s) >= 2, aiPick: (s, st, pool) => pool.slice().sort((p, q) => E.atkOf(q) - E.atkOf(p))[0] });

// ---- combo overrides --------------------------------------------------------------------------
const deckOf = (k) => (d) => d.deck === `protagonist.${k}`;
const otherDeck = (d, k) => !!d.deck && d.deck !== `protagonist.${k}`;

/** Combo overrides merged over src/duel/champions.js (keys a, b, g, n; 'base' for the champion). */
export const COMBOS = {
  base: {
    hp: 17, // was 22 (사용자 설계 패시브·스킬은 그대로): measured .70 at 22
    focus: (d) => (d.deck ? -99 : 0), // the base kit's default deck stays as it was, without the decks' cards
  },
  b: {
    passive: `기계 동료를 소환하면 증기 +1 (최대 ${AR_TUNE.steamMax}). 증기 ${AR_TUNE.steamHot} 이상이면 과열: 내 기계 동료 공격력 +1`,
    P: { summoned: (a, s) => { if (E.isMech(a)) gainSteam(s, 1); }, atk: (a, s) => (E.isMech(a) && steam(s) >= AR_TUNE.steamHot ? 1 : 0) },
    focus: (d) => (deckOf('b')(d) ? 5 : otherDeck(d, 'b') ? -99 : d.tribe === '기계' ? 3 : d.tribe === '용사' ? -99 : 0),
    want: (d) => (deckOf('b')(d) && isAlly(d) ? 2 : 0), // 2 each keeps room for 12+ 기계 under the 17-ally curve
  },
  g: {
    hp: 16,
    passive: `내 동료가 적 챔피언을 치면 추적 +1 (최대 ${AR_TUNE.trackMax}). 가속이 아니면 추적 ${AR_TUNE.trackPerAtk}마다 내 동료 공격력 +1`,
    P: { champHit: (a, s) => gainTrack(s, 1),
      atk: (a, s) => (E.accel(s) ? 0 : Math.floor(track(s) / AR_TUNE.trackPerAtk)) },
    focus: (d) => (deckOf('g')(d) ? 5 : otherDeck(d, 'g') ? -99 : d.aggroDraw ? 4 : !isAlly(d) ? (d.dmg ? 2 : 0) : d.cost <= 2 ? 2 : d.cost >= 6 ? -99 : 0),
  },
  n: {
    passive: `급함 동료 체력 +1. 이번 턴 소환한 동료가 공격할 때마다 바통 +1, 바통 ${AR_TUNE.batonDraw}이면 0으로 돌리고 카드 1장`,
    P: { summoned: (a) => { if (a.per === '급함') { a.hp += 1; a.max += 1; } }, handHp: (d) => (d.per === '급함' ? 1 : 0),
      strike: (a, t, s) => { if (a.born === now()) gainBaton(s, 1); return 0; }, arRelay: true },
    focus: (d) => (deckOf('n')(d) ? 5 : otherDeck(d, 'n') ? -99 : d.per === '급함' ? 2 : 0),
    want: (d) => (deckOf('n')(d) && isAlly(d) ? (d.cost === 1 ? 1 : 2) : 0), // 11 dedicated allies fill the 13-ally curve
  },
};
