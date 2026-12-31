// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-31
// 상대 AI. 가능한 행동을 복사본에 적용해 보고 점수가 가장 높은 것을 고른다.
{
const HW = globalThis.HW ??= [1.6, 2.4], E = Engine, KW = { 치명: e => e.atk * .7, 무자비: e => 1 + e.atk * .25, 회피: e => 1 + e.hp * .15, 저항: () => .7 };
const extra = e => Object.keys(e.kw).reduce((v, k) => v + (KW[k]?.(e) || 0), 0);
/** 유닛 하나의 값. 라운드마다 되풀이되는 능력은 더 쳐준다 */
const unitVal = e => .8 + e.atk * 1.1 + e.hp * .85 + extra(e) + (E.abil(e).some(a => a.on === 'sunrise' || a.on === 'sunset' || a.on === 'learn') ? 1.6 : 0);
/** 영웅 하나의 값. 둘 다 쓰러지면 지므로 체력을 무겁게 본다. 능력은 제자리에 있을 때만 값이 있다 */
const grown = (s, e) => { const g = E.prog(s, e); return g.n / g.of; };
const heroVal = (s, e, last) => 8 + Math.min(e.hp, 24) * (last ? HW[1] : HW[0]) + e.atk * .4 + extra(e) * .4 + (e.kw['치명'] && !e.evolved && DEFS[e.id].cond.k === 'hit' ? 3 : 0) + (E.awake(e) ? e.evolved ? 6 : 3.2 : 0) + (e.evolved ? 3 : grown(s, e) * 3);
const side = (s, p) => {
  const P = s.P[p], H = P.heroes.filter(h => !h.dead); let v = Math.min(P.hand.length, 9) * 1.4 + P.mind * .05 + Math.min(P.point, tune.right_cost) * .75 + Math.max(0, P.point - tune.right_cost) * .4;
  for (const e of P.field) v += unitVal(e);
  for (const h of H) v += heroVal(s, h, H.length === 1);
  for (const c of P.hand) v -= c.dc * .6;
  return v;
};
/** p가 때릴 수 있는 만큼. now: 이번 라운드에 남은 공격, 아니면 다음 라운드에 줄에 선 모두 */
const force = (s, p, now) => E.line(s, p).reduce((v, e) => v + (now ? E.swings(s, e) : e.kw['치명'] ? 2 : 1) * e.atk, 0);
/** 공격권의 값. 때릴 힘이 클수록, 노릴 영웅이 드러나 있을수록 크다 */
const reach = (s, p) => {
  const P = s.P[p], open = E.prey(s, p).filter(e => e.kind === 'hero'); let v = 0;
  for (const [on, now, k] of [[P.right, true, .55], [P.next, false, .6]]) if (on) { const f = force(s, p, now), low = Math.min(...open.map(h => h.hp), 99); v += (now ? 0 : 7) + f * k + Math.min(f, 14) * (open.length ? .25 : 0) + (f >= low ? 8 : 0); }
  return v;
};
const score = (s, p) => s.winner !== null ? (s.winner === p ? 1e4 : -1e4) : side(s, p) - side(s, 1 - p) + reach(s, p) - reach(s, 1 - p);
/** 복사본에 행동을 적용한 뒤의 점수 */
const trySim = (s, p, a) => { const c = E.clone(s); c.seed = (c.seed ^ 0x5bd1e995) | 0; try { E.act(c, p, a); } catch { return null; } return score(c, p); };
const cardActions = (s, p, c) => {
  const P = s.P[p], T = E.targets(s, p, c), ts = T && T.length ? T : [undefined], reps = DEFS[c.id].type === 'unit' && !E.room(s, p) ? P.field.map(u => u.uid) : [undefined];
  return ts.flatMap(target => reps.map(replace => ({ type: 'play', uid: c.uid, target, replace })));
};
/** p의 다음 행동을 고른다. level: 0 쉬움, 1 보통, 2 어려움 */
globalThis.aiAct = (s, p, level = 2) => {
  let n = 0; const noise = () => level === 2 ? 0 : (Math.sin((s.uid * 91 + s.round * 17 + n++ * 53) * 12.9898) * 43758.5453 % 1) * (level === 0 ? 7 : 2.2);
  if (s.phase === 'mulligan') return { type: 'mulligan', uids: s.P[p].hand.filter(c => DEFS[c.id].cost >= 5).map(c => c.uid) };
  const P = s.P[p];
  if (E.canFree(s, p)) { const cs = P.hand.map(c => E.cost(s, p, c)); if (cs.includes(P.mind + 1) && (s.round >= 2 || cs.filter(c => c === 1).length > 1)) return { type: 'free' }; } // 정신 1이 더 있어야 낼 수 있는 카드가 있을 때 받는다
  let best = { type: 'pass' }, bv = score(s, p) + .15;
  const consider = (a, bonus = 0) => { const v = trySim(s, p, a); if (v === null) return; const w = v + bonus + noise(); if (w > bv) { bv = w; best = a; } };
  /* 공격. 남은 힘을 모으면 쓰러뜨릴 수 있는 영웅은 함께 노린다. 때리는 일은 차례를 쓰지 않으니 먼저 살핀다 */
  const can = E.attackers(s, p);
  if (can.length) { const f = force(s, p, true); for (const t of E.prey(s, p)) { const kill = t.kind === 'hero' && !t.kw['회피'] && f >= t.hp ? 9 : 0; for (const a of can) consider({ type: 'attack', a: a.uid, t: t.uid }, .8 + kill); } }
  if (E.canRight(s, p)) consider({ type: 'right' }, P.right ? 0 : .5);
  const seen = new Set();
  for (const c of P.hand) { if (!E.playable(s, p, c)) continue; const k = c.id + '/' + c.dc; if (seen.has(k)) continue; seen.add(k); for (const a of cardActions(s, p, c)) consider(a, .5); } // 정신은 다음 라운드로 넘어가지 않으니 쓰는 쪽을 조금 선호
  for (const m of E.heroMoves(s, p)) consider({ type: 'hero', uid: m.uid }, -.6 - m.cost * .5);
  /* 정신을 포인트로 바꾸기. 이번 라운드에 공격권까지 닿으면 바로 바꾸고, 아니면 할 일이 없을 때 남은 정신을 바꾼다 */
  if (E.canTrade(s, p)) {
    const need = tune.right_cost - P.point; if (!P.next && need > 0 && need * tune.trade_mind <= P.mind) { const c = E.clone(s); for (let i = 0; i < need; i++) E.act(c, p, { type: 'trade' }); if (E.canRight(c, p)) { E.act(c, p, { type: 'right' }); if (score(c, p) - .05 * P.mind + noise() > bv) best = { type: 'trade' }; } }
    if (best.type === 'pass') return { type: 'trade' };
  }
  return best;
};
/** AI끼리 한 판. {winner, rounds, evo} */
globalThis.aiMatch = (decks, seed, level = 2) => {
  const s = E.create({ decks, seed }); s.quiet = true; let n = 0; const evo = {}, log = { hit: [0, 0], first: null, front: 0, turns: 0 };
  while (s.winner === null && n++ < 1500) {
    const p = s.phase === 'mulligan' ? (s.mull[0] ? 1 : 0) : s.turn, a = aiAct(s, p, level), r = s.round; E.act(s, p, a);
    if (a.type === 'right') { log.hit[p]++; log.first ??= [p, r + 1]; } if (s.round !== r && r) for (const q of [0, 1]) { log.turns++; if (E.lead(s, q)) log.front++; }
  }
  s.P.forEach((P, p) => P.heroes.forEach(h => { if (h.evolved) evo[p + h.id] = h.evoRound; }));
  return { winner: s.winner, first: s.first, rounds: s.round, evo, steps: n, state: s, log };
};
}
