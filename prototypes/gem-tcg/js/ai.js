// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명을 키워 보석을 깨는 카드 대전이 재미있는가?
// Date: 2026-12-27
// 상대 AI. 가능한 행동을 복사본에 적용해 보고 점수가 가장 높은 것을 고른다.
{
const E = Engine;
const entVal = (e) => (e.atk * 1.15 + e.hp * 0.8) * (e.kind === 'hero' ? 0.75 : 1) + (e.kw['치명'] ? e.atk * 0.8 : 0) + (e.kw['수비'] ? 1 : 0) + (e.kw['저항'] ? 0.7 : 0) + (e.kw['무적'] ? 0.3 : 0);
const side = (s, p) => {
  const P = s.P[p]; let v = P.gem * 1.6 - (P.gem < 8 ? (8 - P.gem) * 1.5 : 0) + Math.min(P.hand.length, 9) * 1.4 + P.mind * 0.05;
  for (const e of P.field) v += 0.8 + entVal(e);
  for (const h of P.heroes) if (!h.dead) v += 9 + entVal(h) + (h.evolved ? 6 : 7 * Math.min(1, h.cnt / tune[DEFS[h.id].need])) + (E.awake(h) ? h.evolved ? 9 : 5 : 0) /* 능력이 켜지는 자리에 있는 값 */;
  for (const c of P.hand) v += (c.a + c.h) * 0.5 - c.dc * 0.6 + (c.zero ? 1 : 0);
  return v;
};
/** p가 다음에 공격할 때 칸마다 얻는 것. 맞은편이 비면 보석, 서 있으면 주고받는 셈. 이번 라운드에 바로 칠 수 있으면 더 크게 본다 */
const reach = (s, p) => {
  const soon = s.token === p && !s.attacked, k = soon ? 0.95 : s.token === p ? 0.45 : 0.6; let v = 0;
  for (const e of E.line(s, p)) {
    if (e.atk <= 0) continue; const now = !soon || e.kind === 'hero' || e.born !== s.round || e.kw['기습'], n = e.atk * (e.kw['치명'] ? 2 : 1), x = E.at(s, 1 - p, e.lane), w = now ? k : 0.45;
    if (!x) { const G = s.P[1 - p].gem; v += w * (n * 1.6 + (n >= G ? 40 : 0)); continue; }
    const kill = n >= x.hp ? entVal(x) + (x.kind === 'hero' ? 9 : 1) : n * 0.5, lose = x.atk >= e.hp ? entVal(e) + (e.kind === 'hero' ? 9 : 1) : x.atk * 0.5; v += w * Math.max(0, kill - lose * 0.8) * 0.7;
  }
  return v;
};
const score = (s, p) => s.winner !== null ? (s.winner === p ? 1e4 : -1e4) : side(s, p) - side(s, 1 - p) + reach(s, p) - reach(s, 1 - p);
/** 복사본에 행동을 적용하고, 대응 단계가 남으면 서로 넘긴 것으로 보고 점수를 낸다 */
const trySim = (s, p, a) => {
  const c = E.clone(s); c.seed = (c.seed ^ 0x5bd1e995) | 0;
  try { E.act(c, p, a); } catch { return null; }
  for (let i = 0; i < 4 && c.phase === 'response' && c.winner === null; i++) E.act(c, c.turn, { type: 'respond' });
  if (c.phase === 'choice' && c.winner === null) { const t = [...c.P[1 - c.turn].field].sort((x, y) => entVal(y) - entVal(x))[0]; E.act(c, c.turn, { type: 'choose', target: t.uid }); }
  return score(c, p);
};
/** 되풀이를 가려내기 위한 판의 모습. uid는 빼고 보이는 것만 담는다 */
const look = s => JSON.stringify(s.P.map((P, p) => [P.gem, P.mind, P.deck.length, P.hand.map(c => c.id + E.cost(s, p, c) + '/' + c.a + '/' + c.h).sort(), E.ents(s, p).map(e => e.id + e.atk + '/' + e.hp + (e.evolved || '')).sort()]));
/** 공짜로 내고 나서 판이 그대로면 헛수고다. 이것을 고르면 같은 행동을 끝없이 되풀이한다 */
const idles = (s, p, c, a) => { if (E.cost(s, p, c)) return false; const t = E.clone(s); try { E.act(t, p, a); } catch { return false; } return look(t) === look(s); };
const cardActions = (s, p, c) => {
  const out = [], P = s.P[p];
  for (const mode of E.modes(s, p, c)) {
    if (s.phase === 'response' && mode !== 'spell') continue;
    const T = E.targets(s, p, c, mode), ts = T && T.length ? T : T && mode !== 'summon' ? [] : [undefined];
    const full = mode === 'summon' && !E.room(s, p), reps = full ? P.field.map(u => u.uid) : [undefined], lanes = mode === 'summon' && !full ? E.freeLanes(s, p) : [undefined];
    for (const target of ts) for (const replace of reps) for (const lane of lanes) out.push({ type: 'play', uid: c.uid, mode, target, replace, lane });
  }
  return out;
};
const attackPlan = (s, p) => {
  const as = E.attackers(s, p); if (!as.length) return null;
  let best = { v: -Infinity, list: [] };
  const test = as => { const v = trySim(s, p, { type: 'attack', list: as.map(a => ({ a: a.uid })) }); if (v !== null && v > best.v) best = { v, list: as.map(a => ({ a: a.uid })) }; return v ?? -Infinity; };
  test(as); let list = [], cur = -Infinity; // 하나씩 더해 가며 이득이 있을 때만 붙인다
  for (const a of [...as].sort((x, y) => y.atk - x.atk)) { const v = test([...list, a]); if (v > cur) { cur = v; list.push(a); } }
  return best;
};
/** p의 다음 행동을 고른다. level: 0 쉬움, 1 보통, 2 어려움 */
globalThis.aiAct = (s, p, level = 2) => {
  const noise = () => level === 2 ? 0 : (Math.sin((s.uid * 91 + s.round * 17 + n++ * 53) * 12.9898) * 43758.5453 % 1) * (level === 0 ? 7 : 2.2); let n = 0;
  if (s.phase === 'mulligan') return { type: 'mulligan', uids: s.P[p].hand.filter(c => DEFS[c.id].cost >= 5).map(c => c.uid) };
  if (s.phase === 'choice') return { type: 'choose', target: [...s.P[1 - p].field].sort((x, y) => entVal(y) - entVal(x))[0].uid };
  const P = s.P[p];
  if (s.phase === 'main' && E.canFree(s, p)) { // 정신 1이 더 있어야 낼 수 있는 카드가 있을 때 받는다
    const cs = P.hand.map(c => E.cost(s, p, c)); if (cs.includes(P.mind + 1) && (s.round >= 2 || cs.filter(c => c === 1).length > 1)) return { type: 'free' };
  }
  let best = null, bv = -Infinity;
  const consider = (a, bonus = 0) => { const v = trySim(s, p, a); if (v === null) return; const w = v + bonus + noise(); if (w > bv) { bv = w; best = a; } };
  /** 영웅을 옮기는 일은 차례를 쓰지 않는다. 옮길 만한 값이 있을 때만 옮긴다 */
  const heroes = cost => { for (const m of E.heroMoves(s, p)) consider({ type: 'hero', uid: m.uid, lane: m.lane }, -cost - m.cost * 0.5); };
  if (s.phase === 'response') {
    consider({ type: 'respond' }, 0.4);
    let gs = [], gv = trySim(s, p, { type: 'respond' });
    for (const g of E.guards(s, p)) { let b = null; for (const x of s.atk.list) { const l = [...gs, { g: g.uid, a: x.a }], v = trySim(s, p, { type: 'respond', guards: l }); if (v !== null && v > gv + 0.01) { gv = v; b = l; } } if (b) gs = b; }
    if (gs.length) consider({ type: 'respond', guards: gs }, 0.2);
    for (const c of P.hand) if (E.playable(s, p, c)) for (const a of cardActions(s, p, c)) consider({ type: 'respond', guards: gs, uid: a.uid, target: a.target }, -0.8);
    heroes(0.3);
    return best || { type: 'respond' };
  }
  const now = score(s, p); bv = now + 0.15; best = { type: 'pass' };
  const seen = new Set();
  for (const c of P.hand) {
    if (!E.playable(s, p, c)) continue; const k = c.id + c.a + '/' + c.h + '/' + E.cost(s, p, c); if (seen.has(k)) continue; seen.add(k);
    for (const a of cardActions(s, p, c)) if (!idles(s, p, c, a)) consider(a, 0.5); // 정신은 다음 라운드로 넘어가지 않으니 쓰는 쪽을 조금 선호
  }
  heroes(1.2);
  const at = attackPlan(s, p); if (at && at.list.length && at.v + noise() > bv) return { type: 'attack', list: at.list };
  return best;
};
/** AI끼리 한 판. {winner, rounds, evo} */
globalThis.aiMatch = (decks, seed, level = 2) => {
  const s = E.create({ decks, seed }); s.quiet = true; let n = 0; const evo = {};
  while (s.winner === null && n++ < 1500) { const p = s.phase === 'mulligan' ? (s.mull[0] ? 1 : 0) : s.turn; E.act(s, p, aiAct(s, p, level)); }
  s.P.forEach((P, p) => P.heroes.forEach(h => { if (h.evolved) evo[p + h.id] = h.evoRound; }));
  return { winner: s.winner, first: s.first, rounds: s.round, evo, steps: n, state: s };
};
}
