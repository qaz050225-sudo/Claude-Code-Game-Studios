// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명을 키워 보석을 깨는 카드 대전이 재미있는가?
// Date: 2026-12-27
// 전투 화면. 룰 엔진이 남긴 사건 목록(s.ev)을 순서대로 연출하고, 손가락 조작을 엔진 행동으로 바꾼다.
{
const B = globalThis.Battle = { on: false, busy: false, peek: false, both: false, auto: false }, E = Engine, V = View, A = App, { $, el, btn } = App;
const V3 = (...a) => new THREE.Vector3(...a), FACE = V.faceQ, FOE = '#ff6a50', ME = '#7cc0ff', PICK = '#ffdf9e', GOOD = '#9be08d';
let s, level, decks, U, H, piles, gen = 0, plan = [], guards = [], arrows = [], sel = null, drag = null, castFrom = null, marks = null, past = [];
Object.defineProperty(B, 'state', { get: () => s });
const who = () => B.both && s.phase !== 'mulligan' ? s.turn : 0;                       // 지금 손가락으로 움직이는 쪽
const mine = () => B.on && !B.busy && s.winner === null && s.phase !== 'mulligan' && !B.auto && (s.turn === 0 || B.both);
const nat = id => DEFS[id].nat, wait = t => V.wait(t), ent = u => U.get(u);

/* ---------- 자리 ---------- */
const R = V.R, slotPos = V.slotAt, heroPos = V.heroAt, sizeOf = u => R.size[u.p], FLAT = V.lieQ;
const seatOf = u => u.kind === 'hero' ? heroPos(u.p, u.i) : slotPos(u.p, u.i);
/** 공격이나 수비에 나서서 가운데로 한 걸음 나온 카드 */
const ahead = new Set(), home = u => { const q = seatOf(u); if (ahead.has(u.uid)) q.z += (u.p ? 1 : -1) * R.step; return q; };
const stand = (uid, on, snap) => { const u = ent(uid); if (ahead.has(uid) === on) return; on ? ahead.add(uid) : ahead.delete(uid); if (!u) return; if (!u.away) u.c.place(home(u), FLAT(), sizeOf(u), snap); for (const a of arrows) if (a.from === uid || a.to === uid) a.set(spot(a.from), spot(a.to)); };
const freeSlot = p => [2, 1, 3, 0, 4].find(i => ![...U.values()].some(u => u.p === p && u.kind === 'unit' && u.i === i)) ?? 2;
const posOf = t => t < 0 ? V.gems[-1 - t].position.clone() : ent(t)?.c.root.position.clone() ?? V3();
const spot = t => t > 0 && ent(t) ? home(ent(t)) : posOf(t); // 움직이는 중이어도 가서 설 자리를 준다
const info = e => ({ atk: e.atk, hp: Math.max(0, e.hp), max: e.max, kw: e.kw instanceof Array ? e.kw : Object.keys(e.kw), evolved: e.evolved, dead: e.dead, cnt: e.cnt, field: true });
const addEnt = (e, i) => { const u = { uid: e.uid, id: e.id, p: e.p, kind: e.kind, i, e: info(e), c: V.addCard(e.id, info(e)) }; u.c.ent = u; U.set(e.uid, u); u.c.place(home(u), FLAT(), sizeOf(u), true); return u; };
const refresh = (e) => { const u = ent(e.uid); if (!u) return; u.e = info(e); u.c.set(u.e); };
/** 손패 크기(픽셀) */
const handH = p => innerHeight * (p ? .17 : .275), zoomH = () => Math.min(innerHeight * .8, Math.max(236, innerHeight * .46));
let hover = null;
/** 부채꼴로 편다. 상대 패는 위에서 거꾸로 펼쳐지고 뒷면만 보인다. 눈여겨보는 카드는 크게 세우고 이웃이 비켜 준다. */
const fan = (p, snap) => {
  const L = H[p], n = L.length, ch = handH(p), cw = ch / 1.4, W = Math.min(innerWidth - 2 * Math.max(R.left, R.right), ch * 8), rad = ch * (p ? 5.2 : Math.max(15, n * 2.7)), dep = V.depth() - 2.4, st = n < 2 ? 0 : Math.min(cw * (p ? .7 : 1.02) / rad, 2 * Math.asin(Math.min(.95, (W - cw) / 2 / rad)) / (n - 1)), up = p ? -1 : 1, vis = Math.min(1, Math.round(st * rad / cw * 20) / 20), cx = R.mid, big = L.findIndex(h => hot(h)),
    e = (n - 1) / 2 * st, rise = p ? 0 : Math.min(ch * .1, rad * (1 - Math.cos(e)) + cw / 2 * Math.sin(e)); // 양 끝 카드의 수치가 화면 밖으로 나가지 않게 올린다
  L.forEach((h, i) => {
    const a = (i - (n - 1) / 2) * st, is = i === big, x = cx + Math.sin(a) * rad, drop = rad * (1 - Math.cos(a)); let y = p ? ch * .02 - drop : innerHeight - ch * .47 + drop - rise, k = ch, ang = -a * up, d = dep - i * .05, px = x; h.fx = x;
    if (big >= 0 && !is) px += Math.sign(i - big) * cw * .34 / Math.max(1, Math.abs(i - big) * .8);
    if (is) { k = zoomH(); y = p ? k / 2 + 8 : innerHeight - k / 2 - 8; ang = 0; d = dep - 1.6; px = Math.max(k * .38, Math.min(innerWidth - k * .38, x)); if (h === hover && drag?.touch) y = Math.max(k / 2 + 6, Math.min(y, drag.y - k / 2 - 40)); }
    if (drag?.h === h && drag.lift) { px = drag.x; y = drag.y - (drag.touch ? ch * .5 : 0); k = ch * 1.12; ang = drag.sway || 0; d = dep - 1.6; }
    if (marks && !p) { const cols = Math.min(5, n), r = i / cols | 0, inRow = Math.min(cols, n - r * cols), rows = Math.ceil(n / cols), mh = Math.min(innerHeight * (rows > 1 ? .39 : .62), (innerWidth - 40) / inRow * 1.28); px = innerWidth / 2 + (i % cols - (inRow - 1) / 2) * mh / 1.4 * 1.08; y = innerHeight * (rows > 1 ? .42 : .445) + (r - (rows - 1) / 2) * mh * 1.05 + (marks.has(h.uid) ? mh * .035 : 0); k = mh; ang = 0; d = dep - 3; }
    if (h.id) h.c.set({ full: !!marks || k > ch * 1.4, hand: i === n - 1 || (drag?.h === h && drag.lift) ? 1 : vis });
    h.c.place(V.screen(px / innerWidth * 2 - 1, 1 - y / innerHeight * 2, d), FACE(ang + (p && !h.id ? Math.PI : 0)), k / 1.4 / V.px(d), snap);
  });
};
const hot = h => (sel === h && !asking) || hover === h || (drag?.h === h && !drag.moved && !drag.peek);
/** 확대된 카드에 가리지 않게, 부채꼴의 제자리를 기준으로 손가락 밑의 카드를 찾는다 */
const handAt = (x, y) => { for (const p of [0, 1]) { const L = H[p].filter(h => h.id); if (!L.length || (p ? y > handH(1) * .62 : y < innerHeight - handH(0) * 1.02)) continue; const w = handH(p) / 2.8; let r = null; for (const h of L) if (x > h.fx - w && x < h.fx + w) r = h; if (r) return r; } return null; };
const show = p => p === 0 || B.peek || B.both;
const addCard = (p, c, from) => { const id = show(p) ? c.id : null, k = V.addCard(id, id ? { cost: E.cost(s, p, c), atk: (DEFS[c.id].atk ?? 0) + c.a, hp: (DEFS[c.id].hp ?? 0) + c.h, max: (DEFS[c.id].hp ?? 0) + c.h, kw: [...DEFS[c.id].kw, ...(c.kw || [])] } : {}), h = { uid: c.uid, id, p, c: k, d: c }; k.hand = h; k.body.castShadow = false; k.k = 9; H[p].push(h); if (from) { k.root.position.copy(from); k.root.quaternion.copy(V.lieQ()); if (id) k.root.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), Math.PI)); k.root.scale.setScalar(R.deck); } return h; };
const dropHand = uid => { for (const L of H) { const i = L.findIndex(h => h.uid === uid); if (i >= 0) return L.splice(i, 1)[0]; } return null; };

/* ---------- 상태와 화면 맞추기 ---------- */
const sync = (snap) => {
  if (!s) return; const live = [...s.P[0].heroes, ...s.P[1].heroes, ...s.P[0].field, ...s.P[1].field], ids = new Set(live.map(e => e.uid));
  for (const [k, u] of U) if (!ids.has(k)) { V.removeCard(u.c); U.delete(k); }
  for (const e of live) { const u = ent(e.uid) || addEnt(e, e.kind === 'hero' ? s.P[e.p].heroes.indexOf(e) : freeSlot(e.p)); refresh(e); u.c.busy = 0; u.c.place(home(u), FLAT(), sizeOf(u), snap); }
  for (const p of [0, 1]) {
    const hs = s.P[p].hand; for (const h of [...H[p]]) if (!hs.some(c => c.uid === h.uid) || (show(p) !== !!h.id)) { H[p].splice(H[p].indexOf(h), 1); V.removeCard(h.c); }
    for (const c of hs) { const h = H[p].find(h => h.uid === c.uid) || addCard(p, c, snap ? null : V.decks[p].tip()); h.d = c; if (h.id) h.c.set({ cost: E.cost(s, p, c), atk: (DEFS[c.id].atk ?? 0) + c.a, hp: (DEFS[c.id].hp ?? 0) + c.h, max: (DEFS[c.id].hp ?? 0) + c.h, kw: [...DEFS[c.id].kw, ...(c.kw || [])] }); }
    H[p].sort((a, b) => hs.findIndex(c => c.uid === a.uid) - hs.findIndex(c => c.uid === b.uid)); V.decks[p].set(s.P[p].deck.length); tagGem(p, s.P[p].gem); fan(p, snap);
  }
  hud();
};

/* ---------- 숫자와 글 ---------- */
let tags = {}; const tagGem = (p, n) => { tags['g' + p].textContent = Math.max(0, n); tags['g' + p].classList.toggle('long', n > 99); tags['g' + p].setAttribute('aria-label', `${p ? '상대' : '내'} 보석 체력 ${Math.max(0, n)}`); V.gems[p].userData.life = Math.min(1, Math.max(0, n) / tune.gem_hp); };
const place = (n, q, cx = .5) => { n.style.transform = `translate(${q.x}px, ${q.y}px) translate(${-cx * 100}%, -50%)`; };
const tagsAt = () => { for (const p of [0, 1]) { const G = V.project(V.gems[p].localToWorld(V3(0, .12, .1))); place(tags['g' + p], G); const d = V.decks[p]; tags['d' + p].textContent = d.n; place(tags['d' + p], V.project(V3(d.root.position.x, d.h(), d.root.position.z))); } seatLights(); const D = $('#dial'); D.style.left = R.dial[0] + 'px'; D.style.top = R.dial[1] + 'px'; D.style.setProperty('--d', R.dialW / 100 + 'px'); $('#caption').style.left = R.mid + 'px'; $('#caption').style.top = R.top + 'px'; const mid = V.project(V3(0, 0, R.cz)); $('#tip').style.top = mid.y + 'px'; $('#tip').style.left = R.mid + 'px'; const c = $('#corner'); c.classList.remove('left'); const g = c.getBoundingClientRect(), r = $('#round').getBoundingClientRect(); c.classList.toggle('left', g.height > 0 && r.top < g.bottom + 4 && r.right > g.left - 4); /* 세로가 짧은 휴대폰에서는 톱니를 왼쪽 위로 비킨다 */ };
/** 단추 둘레에 박힌 작은 정신 보석 열 개. 위가 상대, 아래가 나. 가운데는 숫자 자리라 비워 둔다 */
const pips = (n, max, up) => { let out = ''; for (let i = 0; i < tune.mind_max; i++) { const m = tune.mind_max - 1, h = (m - 1) / 2, a = (90 - Math.sign(i - m / 2) * (24 + (Math.abs(i - m / 2) - .5) * 46 / Math.max(1, h))) * Math.PI / 180, k = up ? -1 : 1, x = 60 + Math.cos(a) * 51.5, y = 60 + k * Math.sin(a) * 51.5, r = i < n ? 4.1 : 3.2; out += `<path d="M${x.toFixed(1)} ${(y - r * 1.15).toFixed(1)}l${r} ${r * .575}v${r * 1.15}l${-r} ${r * .575}l${-r} ${-r * .575}v${-r * 1.15}z" class="${i < n ? 'on' : i < max ? 'mt' : ''}"/>`; } return `<g class="${up ? 'foe' : 'me'}">${out}</g>`; };
const num = (p, t, cls = '') => { const n = el('b', { className: cls }, t), q = V.project(V3(p.x, p.y + .25, p.z)); n.style.opacity = 0; $('#nums').append(n); const dx = Math.random() * 24 - 12; V.tween(.95, k => { const y = k < .25 ? -30 * V.ease.out(k * 4) : -30 - 16 * (k - .25), z = k < .12 ? .6 + k * 5 : 1.2 - Math.min(.2, (k - .12) * 1.5); n.style.transform = `translate(${q.x + dx}px, ${q.y + y}px) translate(-50%, -50%) scale(${z})`; n.style.opacity = k > .7 ? (1 - k) / .3 : 1; }, V.ease.lin).then(() => n.remove()); };
/** 놓인 카드 밑의 그림자와, 유닛 카드를 끌 때 놓을 수 있는 칸 */
const seatLights = () => { const L = []; for (const u of U.values()) { const r = u.c.root.position, q = seatOf(u), dz = r.z - q.z; if (Math.abs(r.x - q.x) + Math.max(0, Math.abs(dz) - R.step) < .5) L.push([u.p, u.kind, u.i, r.y, dz]); } const h = drag?.h && drag.moved && drag.lift ? drag.h : null; let open = null; if (h && mine() && !asking && h.p === who() && DEFS[h.d.id].type === 'unit' && E.playable(s, h.p, h.d) && s.P[h.p].field.length < tune.field_max) open = { p: h.p, at: freeSlot(h.p), free: [...Array(R.slots).keys()].filter(i => ![...U.values()].some(u => u.p === h.p && u.kind === 'unit' && u.i === i)) }; V.seats(L, open); };
const caption = t => { const c = $('#caption'); if (t) c.textContent = t; c.classList.toggle('on', !!t); };
/** 화면을 가로지르는 겹종이 띠. 세력 색 종이가 먼저 지나가고 글이 적힌 종이가 뒤따른다. */
const banner = async (t, sub, dur = 1, cls = '') => {
  const b = $('#banner'); b.className = cls; const a = el('i'), c = el('i'), h = el('b', {}, t), p = sub ? el('span', {}, sub) : null; b.replaceChildren(a, c, el('div', {}, h, p)); b.style.opacity = 1; const cut = (k, o = 0) => { const q = Math.max(0, Math.min(1, (k - o) / (1 - o))); return `inset(0 ${100 - 100 * q}% 0 0)`; };
  await V.tween(.44, k => { a.style.clipPath = cut(k); c.style.clipPath = cut(k, .16); h.style.transform = `translateX(${(1 - k) * -5}%)`; h.style.opacity = Math.max(0, k * 2 - 1); if (p) p.style.opacity = Math.max(0, k * 2.6 - 1.6); }); await wait(dur);
  await V.tween(.26, k => { a.style.clipPath = `inset(0 0 0 ${100 * k}%)`; c.style.clipPath = `inset(0 0 0 ${100 * Math.min(1, k * 1.15)}%)`; h.style.opacity = 1 - k * 2; if (p) p.style.opacity = 1 - k * 2; }, V.ease.in); b.style.opacity = 0; };
/** 턴 장치의 생김새. 상태마다 색뿐 아니라 윤곽이 다르다: 내 차례 육각 보석, 공격 위로 솟은 화살촉, 수비 방패, 고르기 여덟모, 상대 차례 원과 쐐기, 처리 중 도는 고리 */
const FACES = (() => {
  const P = (d, c) => `<path class="${c}" d="${d}"/>`, hx = r => [...Array(6)].map((_, i) => [50 + Math.sin(i / 3 * Math.PI) * r * .98, 50 - Math.cos(i / 3 * Math.PI) * r]), D = q => 'M' + q.map(a => a.map(x => x.toFixed(1)).join(' ')).join('L') + 'Z', o = hx(47), t = hx(34);
  const gem = P(D(hx(49.5)), 'rim') + o.map((a, i) => P(D([a, o[(i + 1) % 6], t[(i + 1) % 6], t[i]]), 'k' + i)).join('') + P(D(t), 'top') + P(D([t[5], t[0], t[1], [50, 50]]), 'glint');
  const plate = (d, e) => P(d, 'rim') + P(e, 'top');
  return { go: gem, strike: plate('M50 0L99 38L88 99H12L1 38Z', 'M50 6L93 39.5L83.5 93.5H16.5L7 39.5Z') + P('M50 6L93 39.5L50 34L7 39.5Z', 'glint'), guard: plate('M50 1Q72 11 96 10V50Q92 82 50 99Q8 82 4 50V10Q28 11 50 1Z', 'M50 7Q72 16.5 90.5 16V50Q87 77 50 92.5Q13 77 9.5 50V16Q28 16.5 50 7Z') + P('M50 7Q72 16.5 90.5 16V50Q87 77 50 92.5Z', 'glint'), ask: plate('M30 2H70L98 30V70L70 98H30L2 70V30Z', 'M32 8H68L92 32V68L68 92H32L8 68V32Z'), wait: '<ellipse class="top" cx="50" cy="50" rx="48" ry="48"/>' + P('M36 11H64L50 25Z', 'mark'), busy: '<ellipse class="top" cx="50" cy="50" rx="48" ry="48"/><ellipse class="ring" cx="50" cy="50" rx="41" ry="41" pathLength="100"/>' };
})();
const hud = () => {
  if (!s) return; const P = s.P[0], F = s.P[1], prep = s.round <= tune.prep_rounds, r = $('#round'); r.className = prep || s.token < 0 ? '' : s.token === 0 ? 'mine' : 'foe';
  r.replaceChildren(...prep ? [el('small', {}, '준비'), el('b', {}, `${Math.max(1, s.round)}/${tune.prep_rounds}`)] : [el('b', {}, s.round), el('small', {}, s.token === 0 ? (s.attacked ? '공격 끝' : '내 공격') : '상대 공격')]); const D = $('#dial'); D.classList.toggle('atk-me', !prep && s.token === 0 && !s.attacked); D.classList.toggle('atk-foe', !prep && s.token === 1 && !s.attacked);
  $('#foe-mind').textContent = F.mind; $('#foe-mind').setAttribute('aria-label', `상대 정신 ${F.mind}/${F.max}`); $('#my-mind').textContent = P.mind; $('#my-mind').setAttribute('aria-label', `내 정신 ${P.mind}/${P.max}`); const ps = pips(F.mind, F.max, true) + pips(P.mind, P.max); if (D._p !== ps) $('#pips').innerHTML = D._p = ps;
  const f = $('#free'), q = who(), my = mine(); f.textContent = '정신 +1'; f.hidden = !(my && s.phase === 'main' && E.canFree(s, q)) || !!asking;
  const m = $('#main'); let label, look;
  if (s.phase === 'mulligan') { m.disabled = !marks; label = marks ? marks.size ? `${marks.size}장 교체` : '이대로 시작' : '진행 중'; look = marks ? 'go' : 'busy'; }
  else if (asking) { m.disabled = !!asking.must; label = asking.must ? '고르세요' : '취소'; look = 'ask'; }
  else if (s.winner !== null) { m.disabled = true; label = '끝'; look = 'busy'; }
  else if (!my) { m.disabled = true; const foe = s.turn === 1 && !B.both; label = B.auto ? '자동 대전' : foe ? '상대 차례' : '진행 중'; look = foe && !B.auto ? 'wait' : 'busy'; }
  else if (s.phase === 'response') { m.disabled = false; label = guards.length ? `수비 ${guards.length}` : s.atk.guards.length ? '이대로 진행' : E.guards(s, who()).length ? '막지 않기' : '대응 안\u00a0함'; look = 'guard'; }
  else { m.disabled = false; label = plan.length ? `공격 ${plan.length}` : s.passes ? '라운드 끝' : '넘기기'; look = plan.length ? 'strike' : 'go'; }
  m.className = look; m.lastElementChild.textContent = label; if (m._l !== look) { m._l = look; $('#face').innerHTML = FACES[look]; }
  lights(); guide();
};
B.hud = () => hud();
/* ---------- 첫 대전 안내: 판 한가운데 빈 띠에 지금 할 일 하나만 적는다. 아무것도 막지 않는다 ---------- */
let did = {}, seen = new Set(), telling = null;
const lesson = () => {
  if (!mine() || asking || s.phase !== 'main' || s.turn) return null; const P = s.P[0], can = P.hand.some(c => E.playable(s, 0, c)), prep = E.isPrep(s), free = E.canFree(s, 0) && !did.free;
  if (plan.length) return ['plan', '다른 유닛을 더 골라도 돼요. 다 골랐으면 공격을 누르세요'];
  if (!prep && E.attackers(s, 0).length) return s.P[1].heroes.some(h => h.dead) ? ['gem', '영웅이 쓰러졌어요. 이제 유닛을 보석으로 끌어 깨면 이겨요'] : ['attack', '유닛을 적에게 끌어 공격하세요. 적 영웅이 쓰러지면 보석을 칠 수 있어요'];
  if (can && !(did.play > 1)) return ['play', '밝은 카드를 판으로 끌어 내세요. 왼쪽 위 숫자만큼 정신을 써요'];
  if (free && !can && P.hand.some(c => E.cost(s, 0, c) === P.mind + 1)) return ['free', '오른쪽 아래 단추로 정신을 1 더 받으면 낼 수 있는 카드가 있어요'];
  if (!can && !did.pass) return ['pass', s.passes ? '상대가 넘겼어요. 낼 카드가 없으면 라운드 끝을 누르세요' : '낼 카드가 없으면 넘기세요. 둘 다 이어서 넘기면 라운드가 끝나요'];
  if (prep && s.round > 1 && !seen.has('prep')) return ['prep', `${tune.prep_rounds}라운드까지는 병력을 모아요. 기습 유닛만 먼저 공격할 수 있어요`];
  if (prep && s.round > 2 && !seen.has('hero')) return ['hero', '내 영웅을 눌러 보세요. 더 강해지는 조건이 적혀 있어요'];
  return null;
};
const guide = () => {
  const on = A.save.guide && !B.auto && !B.both && s?.winner === null; $('#skip').hidden = !on; telling = on ? lesson() : null; const n = $('#tip'); if (telling) n.textContent = telling[1]; n.classList.toggle('on', !!telling && !drag?.moved);
};
/** 내가 한 행동을 세어 다 익힌 안내는 접는다. 한 번 공격해 보면 안내가 끝난다 */
const learn = a => { did[a.type] = (did[a.type] || 0) + 1; if (telling) seen.add(telling[0]); if (a.type === 'attack' && A.save.guide) { A.save.guide = false; A.store(); } };
/** 지금 쓸 수 있는 카드와 유닛에 테두리를 켠다 */
const lights = () => {
  const my = mine(), q = who();
  for (const p of [0, 1]) for (const h of H[p]) { const ok = my && p === q && !asking && E.playable(s, p, h.d); h.c.light(marks?.has(h.uid) ? FOE : ok ? PICK : null); h.c.u.uDim.value = p === 0 && my && !ok && !asking && !marks && !hot(h) ? .5 : 0; }
  const can = !my || asking ? [] : s.phase === 'response' ? E.guards(s, q) : E.attackers(s, q);
  for (const u of U.values()) { u.c.u.uDim.value = marks ? .8 : 0; u.c.light(asking ? (asking.ids.includes(u.uid) ? asking.color : null) : can.some(e => e.uid === u.uid) ? (s.phase === 'response' ? ME : PICK) : null); }
  for (const p of [0, 1]) V.gems[p].userData.hot = !!asking?.ids.includes(E.gemOf(p)) || drag?.act === 'attack' && p !== who() && !!E.find(s, drag.u.uid) && E.attackTargets(s, who(), E.find(s, drag.u.uid)).includes(E.gemOf(p));
};

/* ---------- 연출 ---------- */
const impact = (pos, n, how = 'a', heavy) => { V.shake(.018 + Math.min(.05, n * .007)); V.ring(pos, Relief.MAT[how].fx[1], 1.5 + Math.min(1.6, n * .16)); V.burst(pos, 6 + Math.min(16, n * 2), '#8d8477', 2.4 + n * .12, .8); V.motes(pos, how, 10 + Math.min(22, n * 2), { pow: 3, up: 1.6, life: .6 }); if (heavy) V.slash(pos, .5 + Math.random(), how, 1.7); };
const jolt = async (u, dir = V3(0, 0, .12)) => { const c = u.c, p0 = home(u); c.busy++; await V.tween(.3, k => { const w = Math.sin(k * Math.PI * 3) * (1 - k); if (!u.away) c.root.position.set(p0.x + dir.x * w, p0.y, p0.z + dir.z * w); c.u.uFlash.value = .32 * (1 - k); }, V.ease.lin); c.u.uFlash.value = 0; c.busy--; };
/** 가이드 순서: 준비, 돌진, 충돌 정지, 반동, 복귀 */
const lunge = async (u, tp, onHit) => {
  const c = u.c, r = c.root, p0 = r.position.clone(), d = tp.clone().sub(p0).setY(0), L = d.length() || 1; d.normalize(); const y0 = p0.y, stop = p0.clone().addScaledVector(d, Math.max(.2, L - 1.3)).setY(y0 + .55), back = p0.clone().addScaledVector(d, -.38).setY(y0 + .8), g = c.d; g.uDir.value.set(d.x, -d.z); c.busy++; u.away = true; r.quaternion.copy(FLAT()); const q0 = r.quaternion.clone(), tilt = new THREE.Quaternion().setFromAxisAngle(V3(d.z, 0, -d.x), -.32).multiply(q0);
  await V.tween(tune.anim_windup, k => { r.position.lerpVectors(p0, back, k); r.quaternion.slerpQuaternions(q0, tilt, k); g.uAlong.value = 1 - .08 * k; }); Sound.play('dash');
  await V.tween(tune.anim_dash, k => { r.position.lerpVectors(back, stop, k); g.uAlong.value = .92 + .26 * k; g.uAcross.value = 1 - .08 * k; }, V.ease.in);
  onHit(); g.uAlong.value = tune.squash_along; g.uAcross.value = tune.squash_across; g.uBend.value = .16; await wait(tune.anim_hit);
  const rec = stop.clone().addScaledVector(d, -.7).setY(y0 + .72); await V.tween(tune.anim_recoil, k => { r.position.lerpVectors(stop, rec, k); const w = Math.cos(k * Math.PI * 2.5) * (1 - k); g.uAlong.value = 1 + (tune.squash_along - 1) * w; g.uAcross.value = 1 + (tune.squash_across - 1) * w; g.uBend.value = .16 * w; r.quaternion.slerpQuaternions(tilt, q0, k); });
  await V.tween(tune.anim_return, k => r.position.lerpVectors(rec, p0, k), V.ease.io); g.uAlong.value = g.uAcross.value = 1; g.uBend.value = 0; u.away = false; c.busy--; V.dust(home(u), .5);
};
const clearArrows = brk => { for (const a of arrows) brk && a.guard ? a.shatter() : a.remove(); arrows = []; };
const addArrow = (a, b, color, x = {}) => { const r = V.arrow(color); r.set(spot(a), spot(b)); Object.assign(r, x, { from: a, to: b }); arrows.push(r); return r; };
const popCard = async (p, c, spell) => { // 낸 카드를 가운데에서 한 번 크게 보여 준다
  const h = dropHand(c.uid); let k = h?.c; const from = k ? k.root.position.clone() : V.decks[p].tip(); if (!k || !h.id) { if (k) V.removeCard(k); k = V.addCard(c.id, { cost: undefined }); k.root.position.copy(from); k.root.quaternion.copy(V.camQ()); k.root.scale.setScalar(1); } k.light(null); k.u.uDim.value = 0; k.body.castShadow = false; fan(p);
  const D = V.depth() - 4, sc = innerHeight * .6 / 1.4 / V.px(D); k.k = 14; k.set({ full: true }); if (p || spell) { k.place(V.screen(R.mid / innerWidth * 2 - 1, .1, D), V.camQ(), sc); await wait(p ? .85 : .32); } return k; };
const HIT = {
  /** 피해 하나를 보여 준다. 주문이면 날아가는 궤적부터 */
  async dmg(e, quick) {
    const u = ent(e.uid); if (!u) return; const p = u.away ? u.c.root.position.clone() : home(u), how = castFrom?.nat ?? (e.from ? nat(ent(e.from)?.id || u.id) : 'a');
    if (!quick) { if (e.src === 'spell' && castFrom) await fly(castFrom, p); else if (e.from && ent(e.from) && e.from !== e.uid) { Sound.play('dash'); await V.streak(posOf(e.from), p, how, { dur: .26, arc: .7, w: .1 }); } }
    refresh(e.e); num(p, `-${e.n}`); impact(p, e.n, how); Sound.play('hit'); await jolt(u);
  },
  async gem(e) { const g = V.gems[e.p], p = g.position.clone(); tagGem(e.p, e.hp); g.userData.pulse = 1; num(p, `-${e.n}`); Sound.play('gem'); V.shake(.03 + e.n * .005); V.burst(p, 10 + e.n * 2, g.userData.c, 3.4, .9); V.spark(p, { kind: 3, color: [g.userData.c, '#ffffff'], n: 20 + e.n * 3, pow: 3, life: .9, size: .2 }); V.ring(V3(p.x, .1, p.z), g.userData.c, 2.4); await wait(.35); },
  async block(e) { const u = ent(e.uid); if (!u) return; num(home(u), '막음', 'info'); Sound.play('arrow'); await V.dome(home(u), nat(u.id)); },
  async heal(e) { const u = ent(e.uid); if (!u) return; refresh(e.e); num(home(u), `+${e.n}`, 'good'); Sound.play('buff'); V.spark(home(u), { kind: 4, color: ['#b9f0a8', '#e9ffd9'], n: 16, r: .6, pow: .3, up: 1.7, grav: 0, life: 1, size: .2 }); await wait(.3); },
  async buff(e) { const u = ent(e.uid); if (!u) return; refresh(e.e); const t = (e.a ? `공격 ${e.a > 0 ? '+' : ''}${e.a}` : '') + (e.a && e.h ? ' ' : '') + (e.h ? `체력 ${e.h > 0 ? '+' : ''}${e.h}` : ''), good = e.a >= 0 && e.h >= 0, k = castFrom?.nat ?? nat(u.id); if (t) num(home(u), t, good ? 'good' : 'info'); Sound.play(good ? 'buff' : 'no'); if (good) { V.motes(home(u), k, 22, { r: .6, pow: .5, up: 2.2, grav: .2, life: .9, swirl: 1.1 }); V.ring(home(u), Relief.MAT[k].fx[0], 1.5); } else V.spark(home(u), { kind: 0, color: '#8fa3c4', n: 14, r: .5, pow: .4, up: -.4, life: .7, size: .3 }); const c = u.c; c.busy++; await V.tween(.32, q => { c.root.position.copy(home(u)); c.root.position.y += Math.sin(q * Math.PI) * (good ? .34 : .08); }); c.busy--; },
  async kw(e) { const u = ent(e.e.uid); if (!u) return; refresh(e.e); num(home(u), e.k, 'info'); Sound.play('buff'); if (e.k === '무적' || e.k === '수비') await V.dome(home(u), nat(u.id)); else { V.motes(home(u), nat(u.id), 18); await wait(.3); } },
  async handBuff(e) { const h = H[e.p].find(h => h.uid === e.uid); if (h) { V.motes(h.c.root.position, h.id ? nat(h.id) : 'c', 10, { pow: 1, size: .16 }); Sound.play('buff'); } await wait(.2); },
  async hand(e) {
    const p = e.p; if (H[p].some(h => h.uid === e.c.uid)) return; Sound.play('card'); if (e.how === 'draw') V.decks[p].set(V.decks[p].n - 1); const made = e.how !== 'draw', at = made ? V3(0, 1.2, p ? -2 : 2) : V.decks[p].tip(), h = addCard(p, e.c, at); if (made) { V.motes(at, e.c.id ? nat(e.c.id) : 'c', 20, { r: .4 }); }
    fan(p); const to = h.c.to.p.clone(); h.c.busy++; const r = h.c.root, q0 = r.quaternion.clone(), s0 = R.deck; await V.tween(.34, k => { r.position.lerpVectors(at, to, k); r.position.y += Math.sin(k * Math.PI) * .9; r.quaternion.slerpQuaternions(q0, h.c.to.q, Math.min(1, k * 1.15)); r.scale.setScalar(s0 + (h.c.to.s - s0) * k); }, V.ease.io); h.c.busy--; },
  async stat(e) { refresh(e.e); },
};
/** 주문별 궤적. 카드마다 정해 둔 것이 없으면 세력 꼬리로 날아간다. */
const fly = async (c, p) => {
  Sound.play('dash'); if (['b6', 'c13'].includes(c.id)) return void V.bolt(V3(p.x + .3, 5.5, p.z - .6), p, c.nat);
  if (c.id === 'b10') return V.streak(V3(p.x + 2.6, 5.5, p.z - 3.4), p, 'b', { dur: .32, arc: 0, w: .2 });
  if (c.id === 'b9') return V.streak(V3(c.p ? -2 : 2, .6, c.p ? -4 : 4), p, 'a', { dur: .34, arc: 2.2, w: .11 });
  if (c.id === 'f4') { V.slash(p, Math.random() * 3, 'f', 1.5); return V.streak(c.at, p, 'f', { dur: .24, w: .1 }); }
  return V.streak(c.at, p, c.nat, { dur: .32, w: .15 });
};
const melt = (c, id, dur = .5) => { c.busy++; c.light(null); c.body.castShadow = false; V.motes(c.root.position, nat(id), 26, { r: .5, pow: 1.4, up: 1.8 }); return V.tween(dur, k => { c.u.uDis.value = k * 1.05; c.body.visible = k < .25; }, V.ease.lin).then(() => V.removeCard(c)); };
const evolve = async e => {
  const u = ent(e.uid); if (!u) return; const c = u.c, r = c.root, p0 = home(u), k = nat(u.id), up = V.screen(R.mid / innerWidth * 2 - 1, .16, V.depth() - 5.5), q0 = FLAT(), q1 = V.camQ(), CARD = sizeOf(u), s1 = innerHeight * .62 / 1.4 / V.px(V.depth() - 5.5); c.busy++; c.light(null); V.dim(1); Sound.play('evolve'); V.seal(home(u), k, 2.6, .9); c.body.castShadow = false; c.sharp(innerHeight * .62 / 1.4); c.set({ field: false, full: true });
  await V.tween(.5, t => { r.position.lerpVectors(p0, up, t); r.quaternion.slerpQuaternions(q0, q1, t); r.scale.setScalar(CARD + (s1 - CARD) * t); }, V.ease.io);
  V.seal(V3(0, .1, 0), k, 5, 1.6); for (let i = 0; i < 4; i++) wait(i * .16).then(() => V.motes(V3(0, .3, 0), k, 46, { r: 2.4, pow: .6, up: 4.6, grav: 0, life: 1.6, swirl: 2.4, size: .26 })); await V.tween(.5, t => { r.position.y = up.y + Math.sin(t * 9) * .02; c.u.uFlash.value = .45 * t; }, V.ease.in);
  refresh(e.e); c.set({ field: false, full: true }); V.motes(up, k, 46, { pow: 4.6, up: 2.2, life: 1.2 }); V.spark(up, { kind: 3, color: ['#fff3cf', '#ffd98a'], n: 18, pow: 4.6, life: .8, size: .22 }); V.shake(.035); V.tween(.5, t => c.u.uFlash.value = .45 * (1 - t)); await banner(DEFS[u.id].name + ' 진화', DEFS[u.id].evo.text, 1.35, 'evo');
  V.dim(0); await V.tween(.34, t => { r.position.lerpVectors(up, p0, t); r.quaternion.slerpQuaternions(q1, q0, t); r.scale.setScalar(s1 + (CARD - s1) * t); }, V.ease.in); c.set({ field: true, full: false }); c.body.castShadow = true; c.busy--; V.dust(home(u), 1.4); V.ring(p0, '#ffdf9a', 3); V.shake(.05); Sound.play('hit'); await wait(.15);
};
const PLAY = {
  async start(e) { await banner(e.first === 0 ? '내가 먼저' : '상대가 먼저', '1라운드부터 6라운드까지는 준비 라운드', .9); },
  async round(e) { castFrom = null; clearArrows(); V.dusk(!e.prep); hud(); Sound.play('round'); await banner(`${e.round}라운드`, e.prep ? (e.round === 1 ? '유닛을 모으세요' : `준비 라운드 ${e.round}/${tune.prep_rounds}`) : e.token === 0 ? '내가 공격할 차례' : '상대가 공격할 차례', e.prep ? .4 : .7, e.prep ? '' : e.token === 0 ? 'mine' : 'foe'); },
  async burn(e) { Sound.play('die'); const c = V.addCard(e.c.id, {}); c.place(V.screen(R.mid / innerWidth * 2 - 1, .1, V.depth() - 4), V.camQ(), 1.3, true); num(c.root.position, '패가 가득 참', 'info'); await wait(.4); await melt(c, e.c.id); },
  async play(e) { hud(); const c = await popCard(e.p, e.c, e.mode === 'spell'); shown = { c, id: e.c.id, uid: e.c.uid, p: e.p, target: e.target }; },
  async cast(e) {
    let c = shown?.uid === e.c.uid ? shown.c : stack.get(e.c.uid); stack.delete(e.c.uid); shown = null; if (!c) { c = V.addCard(e.c.id, {}); c.place(V.screen(0, .1, V.depth() - 4), V.camQ(), 1.5, true); } const n = nat(e.c.id), at = V3(0, .3, e.p ? -.4 : .4); Sound.play('spell');
    castFrom = { id: e.c.id, nat: n, p: e.p, at }; V.seal(at, n, e.know ? 4.4 : 3.2, 1); if (e.know) num(at, '지식', 'info'); V.motes(at, n, 34, { r: 1.2, pow: .8, up: 2.6, swirl: 1.6 }); if (e.target > 0 && ent(e.target)?.p === e.p) wait(.12).then(() => ent(e.target) && V.seal(home(ent(e.target)), n, 2.6, .8)); await melt(c, e.c.id, .42);
  },
  async stack(e) { const c = await popCard(e.p, e.c, true); const q = V.project(slotPos(0, R.slots - 1)), D = V.depth() - 3; c.place(V.screen(Math.min(q.x, R.dial[0] - R.dialW * .56 - innerHeight * .13) / innerWidth * 2 - 1, 1 - q.y / innerHeight * 2, D), V.camQ(), innerHeight * .34 / 1.4 / V.px(D)); /* 가장 늦게 차는 다섯째 자리 위 */ stack.set(e.c.uid, c); if (e.target) addArrow(e.target, e.target, ME).remove(); await wait(.25); },
  async summon(e) {
    let c = shown?.c; const i = replaced ?? freeSlot(e.p); replaced = null; const u = { uid: e.uid, id: e.e.id, p: e.p, kind: 'unit', i, e: info(e.e) }; if (!c) c = V.addCard(e.e.id, u.e); shown = null; u.c = c; c.hand = null; c.ent = u; U.set(e.uid, u); c.set({ ...u.e, cost: undefined, full: false }); const p = home(u), r = c.root, a = r.position.clone(), q = r.quaternion.clone(), s0 = r.scale.x, CARD = sizeOf(u), top = V3(p.x, 2.1, p.z); c.busy++; c.body.castShadow = true;
    await V.tween(.2, k => { r.position.lerpVectors(a, top, k); r.quaternion.slerpQuaternions(q, FLAT(), k); r.scale.setScalar(s0 + (CARD + .14 - s0) * k); }); await V.tween(.13, k => { r.position.lerpVectors(top, p, k); r.scale.setScalar(CARD + .14 - .14 * k); }, V.ease.in); c.busy--; c.k = 12; c.place(p, FLAT(), CARD, true);
    const w = DEFS[e.e.id].cost; Sound.play('play'); V.dust(home(u), .9 + w * .07); V.motes(home(u), nat(e.e.id), 14 + w * 3, { pow: 2.6 + w * .15, r: .5 }); V.seal(home(u), nat(e.e.id), 2.3 + w * .08, .7); V.shake(.01 + w * .004); await wait(.16);
  },
  async equip(e) { const c = shown?.c, u = ent(e.uid); shown = null; if (!c || !u) return; c.place(home(u).setY(.7), FLAT(), sizeOf(u) * .88); await wait(.26); V.seal(home(u), nat(e.c.id), 2.8, .7); await melt(c, e.c.id, .3); },
  async trigger(e) { const u = ent(e.uid); if (!u) return; castFrom = null; V.ring(home(u), Relief.MAT[nat(u.id)].fx[0], 1.7, .5); V.motes(home(u), nat(u.id), 12, { r: .5, pow: .8 }); await wait(.14); },
  async cover(e) { const u = ent(e.uid); if (!u) return; num(home(u), '보석 대신 받음', 'info'); V.dome(V.gems[e.p].position, 'a'); await V.streak(V.gems[e.p].position, home(u), 'a', { dur: .22 }); },
  async evolve(e) { await evolve(e); },
  /** 유닛이 바람을 타고 주인의 패 쪽으로 떠오른다. 이어서 오는 hand 사건이 패에 카드를 넣는다. */
  async recall(e) { const u = ent(e.uid); if (!u) return; U.delete(e.uid); const c = u.c, r = c.root, a = r.position.clone(), b = V3(0, 1.2, u.p ? -2 : 2); c.busy++; c.light(null); c.body.castShadow = false; Sound.play('dash'); V.motes(a, nat(u.id), 30, { r: .6, pow: .7, up: 2.4, swirl: 2.2 }); num(a, '패로', 'info'); await V.tween(.36, k => { r.position.lerpVectors(a, b, k); r.position.y += Math.sin(k * Math.PI) * 1.1; c.u.uDis.value = Math.max(0, k - .45) * 1.9; }, V.ease.io); c.busy--; V.removeCard(c); },
  async mind(e) { hud(); const at = V.groundAt(R.dial[0], R.dial[1] + (e.p ? -1 : 1) * innerHeight * .16); num(at, `정신 +${e.n}`, 'good'); Sound.play('buff'); V.spark(at, { kind: 4, color: ['#9fe3ff', '#f2fbff'], n: 14, r: .4, pow: .5, up: 1.6, grav: 0, life: .8, size: .18 }); await wait(.25); },
  async die(e) { const u = ent(e.uid); if (!u) return; Sound.play('die'); const p = home(u); if (u.kind === 'hero') { u.e.dead = true; refresh(e.e); V.burst(p, 26, Relief.MAT[nat(u.id)].metal, 3, 1.1); V.dust(p, 1.3); num(p, '쓰러짐', 'info'); V.shake(.04); await wait(.4); return; } replacedMark(u); U.delete(e.uid); V.burst(p, 10, Relief.MAT[nat(u.id)].enamel, 2.6, 1); await melt(u.c, u.id, .42); },
  async declare(e) { plan = []; clearArrows(); for (const k of [...ahead]) if (!e.list.some(x => x.a === k)) stand(k, false); for (const x of e.list) { stand(x.a, true); addArrow(x.a, x.t, FOE); Sound.play('arrow'); await wait(.12); } await wait(.2); },
  async guard(e) { guards = []; stand(e.g, true); if (!arrows.some(a => a.guard && a.from === e.g)) addArrow(e.g, e.a, ME, { guard: true }); Sound.play('arrow'); await wait(.2); },
  async fizzle(e) { arrows = arrows.filter(a => a.from !== e.uid || (a.remove(), false)); stand(e.uid, false); },
  async win(e) {
    if (e.why === 'gem') { const g = V.gems[1 - e.p], p = g.position.clone(); g.visible = false; V.shake(.09); Sound.play('gem'); V.burst(p, 90, g.userData.c, 5, 1.7); V.spark(p, { kind: 3, color: [g.userData.c, '#ffffff'], n: 120, pow: 5, up: 3.4, life: 1.8, size: .26 }); V.ring(p, g.userData.c, 6, .8); await wait(1); }
    Sound.play(e.p === 0 ? 'win' : 'lose'); V.dim(1); await wait(.3); result(e);
  },
};
let shown = null, replaced = null; const stack = new Map(); const replacedMark = u => { if (shown && u.p === shown.p && shown.rep === undefined && DEFS[shown.id].type === 'unit') { shown.rep = 1; replaced = u.i; } };
const TOGETHER = new Set(['dmg', 'buff', 'heal', 'kw', 'handBuff', 'block', 'hand', 'stat', 'gem']);
const clash = async (ev, list) => {
  const guard = ev.t === 'guardHit', as = (guard ? [ev.g] : ev.as).map(ent).filter(Boolean), t = guard ? ev.a : ev.tg, tp = posOf(t); castFrom = null; const hits = list.filter(e => ['dmg', 'block', 'gem', 'cover'].includes(e.t)), rest = list.filter(e => !hits.includes(e)); let done = Promise.resolve(), hit = false;
  if (guard) clearArrows1(ev.g, true);
  const boom = () => { if (hit) return; hit = true; if (!guard) for (const a of as) clearArrows1(a.uid); const mid = tp.clone(); V.dust(mid, 1.3); if (ev.crit) { Sound.play('hit'); V.slash(mid, .4, 'a', 2); wait(.13).then(() => V.slash(mid, 2, 'a', 2)); } done = Promise.all(hits.map((e, i) => wait(i * .06).then(() => e.t === 'cover' ? PLAY.cover(e) : HIT[e.t](e, true)))); };
  await Promise.all(as.map((a, i) => wait(i * .05).then(() => lunge(a, tp, boom)))); await done; await play(rest);
};
const clearArrows1 = (from, brk) => { arrows = arrows.filter(a => { if (a.from !== from) return true; brk ? a.shatter() : a.remove(); return false; }); };
const play = async evs => {
  const g = gen; for (let i = 0; i < evs.length; i++) {
    if (g !== gen) return; const e = evs[i];
    if (e.t === 'clash' || e.t === 'guardHit') { let j = i + 1; while (j < evs.length && evs[j].t !== 'clashEnd') j++; await clash(e, evs.slice(i + 1, j)); i = j; continue; }
    if (TOGETHER.has(e.t)) { let j = i; while (j + 1 < evs.length && evs[j + 1].t === e.t) j++; const seen = {}; await Promise.all(evs.slice(i, j + 1).map((x, k) => { const u = x.uid ?? x.p, d = Math.max(k * .07, seen[u] ?? 0); seen[u] = d + (e.t === 'dmg' ? .22 : .16); return wait(d).then(() => HIT[x.t](x)); })); i = j; continue; }
    await PLAY[e.t]?.(e);
  }
};

/* ---------- 진행 ---------- */
const apply = async (p, a) => {
  if (!B.on) return; const before = E.clone(s); before.quiet = false;
  try { E.act(s, p, a); } catch (e) { Sound.play('no'); caption(e.message); wait(1.2).then(() => caption('')); hud(); return false; }
  if (p === 0) learn(a); past.push(before); if (past.length > 40) past.shift(); await flow(); return true;
};
B.apply = apply;
const flow = async () => {
  const g = gen; B.busy = true; sel = null; plan = []; caption(''); hud();
  for (;;) {
    const evs = s.ev.splice(0); for (const e of evs) if (e.t === undefined) throw new Error('이름 없는 사건'); await play(evs); if (g !== gen) return; castFrom = null; if (s.phase !== 'response' && s.winner === null) { clearArrows(); ahead.clear(); } guards = []; sync();
    if (s.winner !== null) return; const ai = B.auto || (s.turn === 1 && !B.both); if (!ai) break;
    hud(); await wait(s.phase === 'response' ? .35 : .5); if (g !== gen) return; const a = aiAct(s, s.turn, level); past.push(Object.assign(E.clone(s), { quiet: false })); if (past.length > 40) past.shift(); E.act(s, s.turn, a); if (a.type === 'pass' && s.phase === 'main') { caption('상대가 넘겼어요'); wait(.9).then(() => g === gen && !asking && caption('')); }
  }
  B.busy = false; hud();
  if (s.phase === 'choice') { const t = await ask(s.P[1 - who()].field.map(e => e.uid), '제거할 적 유닛을 고르세요', { must: true, from: s.P[who()].heroes.find(h => h.id === 'admiral')?.uid }); if (t && g === gen) await apply(who(), { type: 'choose', target: t }); }
  else if (s.phase === 'response') caption(s.atk.guards.length ? '상대가 주문으로 대응했어요. 더 막거나 이대로 진행하세요' : E.guards(s, who()).length ? '파란 빛의 유닛을 공격자에게 끌어 막으세요' : '주문으로 대응할 수 있어요');
};
B.step = flow;
PLAY.smite = async e => { const u = ent(e.uid); if (!u) return; Sound.play('spell'); V.seal(home(u), 'b', 3, .8); V.bolt(home(u).add(V3(.3, 5.5, -.6)), home(u), 'b'); V.shake(.05); await wait(.3); };
PLAY.free = async () => { Sound.play('buff'); V.spark(V.gems[s.turn === 0 ? 0 : 1].position, { kind: 0, color: ['#9ff0dc', '#ffffff'], n: 18, pow: 1.4, life: .7 }); hud(); };

/* ---------- 고르기 ---------- */
let asking = null;
/** 대상 하나를 고르게 한다. 취소하면 null */
const ask = (ids, text, o = {}) => new Promise(ok => { asking = { ids, color: o.color || (o.good ? GOOD : FOE), must: o.must, from: o.from, ok: v => { asking.arrow?.remove(); asking = null; caption(''); hud(); ok(v); } }; caption(text); hud(); });
B.leave = () => { if (hover) { hover = null; for (const p of [0, 1]) fan(p); lights(); } };
B.cancel = () => { if (asking && !asking.must) asking.ok(null); else if (drag) { drag.arrow?.remove(); drag = null; H && fan(0); } };
/** 카드를 낸다. 끌어다 놓은 곳(drop)에서 알 수 있는 것은 묻지 않는다. */
const useCard = async (h, drop) => {
  const p = h.p, c = h.d, d = DEFS[c.id], no = t => { Sound.play('no'); caption(t); wait(1.3).then(() => !asking && caption('')); sel = null; fan(p); hud(); };
  if (!mine() || p !== who()) return no('지금은 낼 수 없어요'); if (E.cost(s, p, c) > s.P[p].mind) return no('정신이 부족해요'); if (!E.playable(s, p, c)) return no(s.phase === 'response' ? '대응할 때는 주문만 쓸 수 있어요' : '고를 대상이 없어요');
  sel = h; fan(p); let modes = E.modes(s, p, c), mode = modes[0], F = s.P[p].field, a = { type: 'play', uid: c.uid }; const stop = () => { sel = null; fan(p); hud(); };
  if (modes.length > 1) { mode = await new Promise(ok => A.sheet(d.name, '', el('p', {}, '어떻게 낼까요?'), btn('소환하기', () => { ok('summon'); A.closeSheet(); }), btn('장착하기', () => { ok('equip'); A.closeSheet(); }), btn('취소', () => { A.closeSheet(); ok(null); }, '.dark')), A.onSheet(() => ok(null))); if (!mode) return stop(); } a.mode = mode;
  if (mode === 'summon' && F.length >= tune.field_max) { a.replace = drop && F.some(u => u.uid === drop) ? drop : await ask(F.map(u => u.uid), '필드가 가득 찼어요. 제거할 유닛을 고르세요', { from: h }); if (!a.replace) return stop(); }
  const T = E.targets(s, p, c, mode)?.filter(t => t !== a.replace); if (T?.length) { const good = mode === 'equip' || d.target?.startsWith('ally'); a.target = mode !== 'summon' && T.includes(drop) ? drop : await ask(T, `${d.name}: ${good ? '아군' : '적'} 하나를 고르세요`, { good, from: h }); if (!a.target) return stop(); }
  if (mode === 'summon' && E.isPrep(s) && d.kw.includes('기습')) { a.attack = await ask(E.attackTargets(s, p, { kw: { 기습: 1 } }), '기습할 대상을 고르세요. 취소하면 소환만 해요', { from: h }) ?? undefined; }
  if (s.phase === 'response') a = { type: 'respond', uid: c.uid, target: a.target, guards: guards.map(g => ({ ...g })) }; if (drag) drag = null; await apply(p, a);
};
const setPlan = (a, t) => { plan = plan.filter(x => x.a !== a); clearArrows1(a); stand(a, !!t); if (t) { plan.push({ a, t }); addArrow(a, t, FOE); Sound.play('arrow'); } hud(); };
const setGuard = (g, a) => { guards = guards.filter(x => x.g !== g); clearArrows1(g); stand(g, !!a); if (a) { guards.push({ g, a }); addArrow(g, a, ME, { guard: true }); Sound.play('arrow'); } hud(); };
const press = async () => {
  if (asking) { if (!asking.must) asking.ok(null); return; } if (s.phase === 'mulligan' && marks) { const uids = [...marks]; marks = null; V.veil(0, -9.4); caption(''); layout(); B.busy = true; E.act(s, 0, { type: 'mulligan', uids }); if (uids.length) Sound.play('card'); if (!s.mull[1]) E.act(s, 1, aiAct(s, 1, level)); const ev = s.ev.splice(0), post = E.clone(s); /* 1라운드에 뽑은 카드는 사건으로 보여 준다 */ const drawn = new Set(ev.filter(e => e.t === 'hand').map(e => e.c.uid)); for (const p of [0, 1]) { const keep = s.P[p].hand.filter(c => !drawn.has(c.uid)); for (const h of [...H[p]]) if (!keep.some(c => c.uid === h.uid)) { dropHand(h.uid); V.removeCard(h.c); } for (const c of keep) if (!H[p].some(h => h.uid === c.uid)) addCard(p, c, V.decks[p].tip()); fan(p); } await wait(.45); s.ev = ev; await flow(); return; }
  if (!mine()) return; Sound.play('tap'); const p = who(); if (s.phase === 'response') return apply(p, { type: 'respond', guards: guards.map(g => ({ ...g })) }); return apply(p, plan.length ? { type: 'attack', list: plan.map(x => ({ ...x })) } : { type: 'pass' });
};

/* ---------- 손가락 ---------- */
const pick = e => { if (!asking) { const m = marks ? V.hit(e.clientX, e.clientY, H[0].map(h => h.c.mesh))?.userData.card.hand : handAt(e.clientX, e.clientY) || (hover && V.hit(e.clientX, e.clientY, [hover.c.mesh]) ? hover : null); if (m) return { h: m }; } const q = V.hit(e.clientX, e.clientY, [...U.values()].map(u => u.c.mesh)); if (q) return { u: q.userData.card.ent }; for (const p of [0, 1]) if (Math.hypot(e.clientX - R.gem[p][0], e.clientY - R.gem[p][1]) < Math.max(34, R.gem[p][2] * 1.6)) return { g: E.gemOf(p) }; return {}; };
const idOf = t => t.u?.uid ?? t.g ?? null;
B.down = e => {
  if (!B.on || !R.gem) return; const t = pick(e); drag = { ...t, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), touch: e.pointerType === 'touch' }; hover = null;
  if (asking) { drag.ask = true; aimAt(e); return; } if (t.h && !marks && !B.busy) { fan(t.h.p); lights(); }
};
const aimAt = e => { if (!asking) return; const f = asking.from, a = f?.c ? f.c.root.position : f ? posOf(f) : null; if (!a) return; asking.arrow ??= V.arrow(asking.color); asking.arrow.set(a, V.ground(e.clientX, e.clientY)); };
B.move = e => {
  if (asking) { aimAt(e); return; } if (marks) return;
  if (!drag) { if (e.pointerType !== 'mouse' || !s) return; const h = handAt(e.clientX, e.clientY); if (h !== hover) { hover = h; for (const p of [0, 1]) fan(p); if (h) Sound.play('card'); lights(); } return; }
  // 손가락을 댄 채 옆으로 훑으면 이웃 카드를 차례로 본다
  if (drag.h && drag.touch && !drag.moved && Math.abs(e.clientY - drag.y0) < innerHeight * .075) { drag.x = e.clientX; drag.y = e.clientY; const h = handAt(e.clientX, innerHeight - 4); if (h && h !== drag.h && h.p === drag.h.p) { drag.h = h; drag.slid = true; Sound.play('card'); fan(h.p); lights(); } return; }
  const far = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0); drag.sway = Math.max(-.14, Math.min(.14, (drag.x - e.clientX) * .012 + (drag.sway || 0) * .7)); drag.x = e.clientX; drag.y = e.clientY; if (far > 10 && !drag.moved) { drag.moved = true; $('#tip').classList.remove('on'); if (drag.h) fan(drag.h.p); } if (!drag.moved) return;
  if (drag.h) { const h = drag.h, d = DEFS[h.d.id], aim = d.type === 'spell' && d.target && (drag.y0 - e.clientY) * (h.p ? -1 : 1) > 40 && mine() && E.playable(s, h.p, h.d); drag.lift = !aim; if (aim) { drag.arrow ??= V.arrow(d.target.startsWith('ally') ? GOOD : FOE); drag.arrow.set(h.c.root.position, V.ground(e.clientX, e.clientY)); const T = E.targets(s, h.p, h.d, 'spell'); for (const u of U.values()) u.c.light(T.includes(u.uid) ? (d.target.startsWith('ally') ? GOOD : FOE) : null); } else { drag.arrow?.remove(); drag.arrow = null; } fan(h.p); return; }
  if (drag.u && mine()) { const p = who(), g = s.phase === 'response', L = g ? E.guards(s, p) : E.attackers(s, p), me = L.find(x => x.uid === drag.u.uid); if (!me) return; drag.act = g ? 'guard' : 'attack'; drag.arrow ??= V.arrow(g ? ME : FOE); drag.arrow.set(posOf(me.uid), V.ground(e.clientX, e.clientY)); const T = g ? s.atk.list.map(x => x.a) : E.attackTargets(s, p, me); for (const u of U.values()) u.c.light(T.includes(u.uid) ? (g ? ME : FOE) : null); for (const q of [0, 1]) V.gems[q].userData.hot = !g && T.includes(E.gemOf(q)); }
};
B.up = e => {
  const d = drag; drag = null; if (!d || !B.on) return; if (s) guide(); d.arrow?.remove(); if (d.act) V.gems.forEach(g => g.userData.hot = false); const t = pick(e);
  if (asking) { const id = idOf(t); if (asking.ids.includes(id)) asking.ok(id); else if (!asking.must && !t.u && !t.g && d.moved !== true) asking.ok(null); else Sound.play('no'); return; }
  if (marks) { const h = d.h; if (h?.p === 0) { marks.has(h.uid) ? marks.delete(h.uid) : marks.add(h.uid); Sound.play('card'); fan(0); hud(); } return; }
  if (d.h) {
    const h = d.h; if (d.moved) { const away = (d.y0 - e.clientY) * (h.p ? -1 : 1) > Math.max(56, innerHeight * .13); if (away) { const T = s && mine() && DEFS[h.d.id].type === 'spell' && DEFS[h.d.id].target, q = { ...e, clientX: e.clientX, clientY: e.clientY }, m = V.hit(q.clientX, q.clientY, [...U.values()].map(u => u.c.mesh)), id = m?.userData.card.ent.uid; if (T && !E.targets(s, h.p, h.d, 'spell').includes(id)) { sel = null; fan(h.p); hud(); return; } useCard(h, id); return; } fan(h.p); hud(); return; }
    if (d.slid) { fan(h.p); lights(); return; } fan(h.p); const can = mine() && h.p === who() && E.playable(s, h.p, h.d); A.detail(h.d.id, { live: { cost: E.cost(s, h.p, h.d), atk: (DEFS[h.d.id].atk ?? 0) + h.d.a, hp: (DEFS[h.d.id].hp ?? 0) + h.d.h, max: (DEFS[h.d.id].hp ?? 0) + h.d.h }, acts: can ? [['내기', () => { A.closeDetail(); useCard(h); }]] : [] }); return;
  }
  if (d.act) { const id = idOf(t), p = who(); if (d.act === 'guard') setGuard(d.u.uid, s.atk?.list.some(x => x.a === id) ? id : null); else { const me = E.find(s, d.u.uid); setPlan(d.u.uid, me && id !== null && E.attackTargets(s, p, me).includes(id) ? id : null); if (me && id === E.gemOf(1 - p) && !E.gemOpen(s, p, me)) { Sound.play('no'); caption('상대 영웅이 쓰러져야 보석을 공격할 수 있어요'); wait(1.8).then(() => !asking && caption('')); } } return; }
  if (d.u && !d.moved) {
    const u = d.u, p = who(), acts = []; if (mine()) { if (s.phase === 'main' && E.attackers(s, p).some(x => x.uid === u.uid)) acts.push(plan.some(x => x.a === u.uid) ? ['공격 취소', () => { A.closeDetail(); setPlan(u.uid, null); }] : ['공격', async () => { A.closeDetail(); const r = await ask(E.attackTargets(s, p, E.find(s, u.uid)), '공격할 대상을 고르세요', { from: u.uid }); if (r !== null) setPlan(u.uid, r); }]); if (s.phase === 'response' && E.guards(s, p).some(x => x.uid === u.uid)) acts.push(['막기', async () => { A.closeDetail(); const r = await ask(s.atk.list.map(x => x.a), '막을 공격자를 고르세요', { from: u.uid, color: ME }); if (r !== null) setGuard(u.uid, r); }]); }
    A.detail(u.id, { live: u.e, acts });
  }
};

/* ---------- 시작과 끝 ---------- */
/** 대전 장소의 풍경을 먼저 보여 주고, 그동안 탁자 그림을 읽는다 */
const arrive = async id => {
  const n = $('#arrive'), a = Arena.LIST[id]; let img = null; try { img = await Arena.load(id + '_pano'); } catch {}
  n.replaceChildren(...(img ? [Object.assign(img.cloneNode(), { alt: '' })] : []), el('div', {}, el('h2', {}, a.name))); n.classList.add('on');
  await Promise.all([V.setArena(id).catch(() => {}), new Promise(k => setTimeout(k, tune.arrive * 1000 / tune.speed))]);
};
const layout = () => { $('#tags').style.visibility = marks ? 'hidden' : ''; $('#hud').classList.toggle('mull', !!marks); };
B.relayout = () => { layout(); V.fit(); if (s) { for (const u of U.values()) u.c.place(home(u), FLAT(), sizeOf(u), true); for (const p of [0, 1]) fan(p, true); tagsAt(); } };
const clear = () => { gen++; clearArrows(); ahead.clear(); asking?.arrow?.remove(); asking = null; for (const u of U?.values() || []) V.removeCard(u.c); for (const L of H || []) for (const h of L) V.removeCard(h.c); for (const c of [...V.cards]) if (c.root.parent === V.battle) V.removeCard(c); stack.clear(); shown = replaced = castFrom = sel = drag = marks = hover = null; plan = []; guards = []; U = new Map(); H = [[], []]; $('#nums').replaceChildren(); $('#banner').style.opacity = 0; caption(''); V.gems.forEach(g => { g.visible = true; g.userData.hot = false; }); V.dim(0); if (s?.phase === 'mulligan') V.veil(0); };
B.start = async (a, b, lv, seed = Math.random() * 1e9 | 0) => {
  clear(); past = []; did = {}; seen = new Set(); decks = [a, b]; level = lv; B.on = true; B.busy = true; B.place = B.arena && Arena.LIST[B.arena] ? B.arena : Arena.pick(DEFS[a.heroes[0]].theme, seed); A.closeSheet(); const g0 = gen; await arrive(B.place); if (g0 !== gen) return; layout(); A.layout(); V.setStage('battle'); $('#hud').hidden = false; $('#hud').classList.remove('over'); setTimeout(() => $('#arrive').classList.remove('on'), 60);
  $('#tags').replaceChildren(...['g0', 'g1', 'd0', 'd1'].map(k => tags[k] = el('span', { className: k[0] === 'd' ? 'deck' : k === 'g1' ? 'foe' : '' }))); $('#main').onclick = press; $('#free').onclick = () => { if (mine()) apply(who(), { type: 'free' }); }; $('#skip').onclick = () => { Sound.play('tap'); A.save.guide = false; A.store(); if (marks) caption('바꿀 카드를 누르세요'); hud(); }; V.ontick = tagsAt; V.dusk(false);
  s = E.create({ decks, seed }); const g = gen; sync(true); tagsAt(); for (const p of [0, 1]) for (const h of H[p]) { h.c.root.position.copy(V.decks[p].tip()); h.c.root.quaternion.copy(V.lieQ()); h.c.root.scale.setScalar(R.deck); }
  if (!$('#token').firstChild) $('#token').append(A.ic('u-swords')); if (B.auto) { E.act(s, 0, aiAct(s, 0, level)); E.act(s, 1, aiAct(s, 1, level)); return flow(); }
  await wait(.35); if (g !== gen) return; marks = new Set(); V.veil(.86, -9.4); layout(); fan(0); caption(A.save.guide ? '비용이 큰 카드를 눌러 바꿔 보세요' : '바꿀 카드를 누르세요'); B.busy = false; hud();
};
/** 상태를 통째로 바꿔 끼운다. 되돌리기와 상태 불러오기에 쓴다. */
B.load = async x => { clear(); layout(); s = JSON.parse(JSON.stringify(x)); s.ev = []; V.veil(s.phase === 'mulligan' ? .86 : 0, -9.4); s.quiet = false; V.dusk(s.round > tune.prep_rounds); A.closeSheet(); $('#hud').classList.remove('over'); sync(true); tagsAt(); if (s.phase === 'mulligan') { marks = new Set(); B.busy = false; fan(0); hud(); return; } if (s.atk) { for (const q of s.atk.list) { stand(q.a, true, true); addArrow(q.a, q.t, FOE); } for (const q of s.atk.guards) stand(q.g, true, true), addArrow(q.g, q.a, ME, { guard: true }); } await flow(); };
B.undo = () => { let x; do x = past.pop(); while (x && past.length && x.turn !== 0); if (x) B.load(x); };
B.refresh = () => { if (B.on) { sync(); if (!B.busy) flow(); } };
/** 개발자 모드 조작: 상태를 직접 바꾼 뒤 그 결과를 재생한다 */
B.dev = async fn => { if (!B.on || B.busy || marks) return false; past.push(Object.assign(E.clone(s), { quiet: false })); fn(s); await flow(); return true; };
B.surrender = () => { if (s?.winner === null) { gen++; E.dev.win(s, 1); s.ev = []; clearArrows(); V.dim(1); result({ p: 1, why: 'give' }); } };
B.stop = () => { clear(); B.on = false; s = null; V.ontick = null; $('#hud').hidden = true; A.closeSheet(); A.go('lobby'); };
/** 승패: 색종이를 동심원으로 파낸 구멍이 바깥부터 열리고 그 안에 글이 놓인다 */
const result = e => {
  const why = { gem: e.p === 0 ? '상대의 보석을 깼어요' : '내 보석이 깨졌어요', deck: e.p === 0 ? '상대가 덱을 다 뽑았어요' : '덱을 다 뽑았어요', give: '항복했어요', dev: '개발자 모드로 끝냈어요' }[e.why], won = e.p === 0, m = Relief.MAT[nat(decks[0].heroes[0])];
  A.closeDetail(true); V.veil(0); B.busy = true; hover = null; hud(); $('#hud').classList.add('over'); A.sheet(won ? '승리' : '패배', won ? 'result win' : 'result lose', el('p', {}, s.round > 0 ? `${why}. ${s.round}라운드` : `${why}.`), el('div.after', {}, btn('다시 하기', () => { A.closeSheet(); B.start(...decks, level); }), btn('로비로', () => { A.closeSheet(); B.stop(); }, '.dark')));
  const n = $('#sheet'); n.style.setProperty('--c', m.enamel); n.style.setProperty('--d', m.deep); const blob = (r, w, o) => { const q = []; for (let i = 0; i < 240; i++) { const t = i / 240 * Math.PI * 2, k = r + w * Math.sin(t * 9 + o) + w * 1.3 * Math.sin(t * 3 + o * 2); q.push(`${(Math.cos(t) * k * 1.12).toFixed(1)} ${(Math.sin(t) * k * .72).toFixed(1)}`); } return `M-900-600H900V600H-900ZM${q.join('L')}Z`; };
  const d = document.createElement('div'); d.className = 'holes'; d.innerHTML = [296, 352, 410].map((r, n) => [r, 2 - n]).map(([r, i]) => `<svg viewBox="-500 -290 1000 580" preserveAspectRatio="xMidYMid slice" style="--i:${i}"><path fill-rule="evenodd" d="${blob(r, 7, i * 1.7)}"/></svg>`).join(''); n.prepend(d);
};
}
