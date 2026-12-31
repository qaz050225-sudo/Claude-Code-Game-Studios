// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-27
// 전투 화면. 룰 엔진이 남긴 사건 목록(s.ev)을 순서대로 연출하고, 손가락 조작을 엔진 행동으로 바꾼다.
{
const B = globalThis.Battle = { on: false, busy: false, peek: false, both: false, auto: false }, E = Engine, V = View, A = App, S = Status, { $, el, btn } = App;
const V3 = (...a) => new THREE.Vector3(...a), FACE = V.faceQ, FOE = '#f0654a', ME = '#6fb6f2', PICK = '#efdcae', GOOD = '#8fcf7f'; // 색은 뜻 하나씩: 상대 것, 내 것, 쓸 수 있음, 내 편을 돕는 대상. 공격과 수비는 색이 아니라 끝 모양(화살촉, 빗장)으로 가른다
const sideOf = id => (typeof id === 'number' ? ent(id)?.p : who()) ? FOE : ME;
let s, level, decks, U, H, piles, gen = 0, pending = null, swapping = false, skip = null, acting = false, paused = false, rest = false, plan = [], guards = [], arrows = [], sel = null, drag = null, castFrom = null, marks = null, past = [], log = Chronicle.make();
Object.defineProperty(B, 'state', { get: () => s });
const who = () => B.both && s.phase !== 'mulligan' ? s.turn : 0;                       // 지금 손가락으로 움직이는 쪽
const mine = () => B.on && !B.busy && s.winner === null && s.phase !== 'mulligan' && !B.auto && (s.turn === 0 || B.both);
const nat = id => DEFS[id].nat, wait = t => V.wait(t), ent = u => U.get(u);

/* ---------- 자리 ---------- */
const R = V.R, slotPos = V.slotAt, heroPos = V.heroAt, sizeOf = u => R.size[u.p], FLAT = V.lieQ;
/** 유닛과 나와 있는 영웅은 유닛 줄의 칸(lane)에, 뒤에 있는 영웅은 영웅 자리(i)에 눕는다 */
const seatOf = u => u.lane >= 0 ? slotPos(u.p, u.lane) : heroPos(u.p, u.i);
/** 화면에 보이는 대로 따진 맞은편. 비어 있으면 보석 */
const across = uid => { const u = ent(uid); return u ? [...U.values()].find(x => x.p !== u.p && x.lane === u.lane && x.lane >= 0 && !x.e.dead)?.uid ?? E.gemOf(1 - u.p) : null; };
/** 공격이나 수비에 나서서 가운데로 한 걸음 나온 카드 */
const ahead = new Set(), home = u => { const q = seatOf(u); if (ahead.has(u.uid)) { q.z += (u.p ? 1 : -1) * R.step; q.y += R.lift; } return q; };
const stand = (uid, on, snap) => { const u = ent(uid); if (ahead.has(uid) === on) return; on ? ahead.add(uid) : ahead.delete(uid); if (!u) return; if (!u.away) u.c.place(home(u), FLAT(), sizeOf(u), snap); routes(); };
const posOf = t => t < 0 ? V.gems[-1 - t].position.clone() : ent(t)?.c.root.position.clone() ?? V3();
const spot = t => t > 0 && ent(t) ? home(ent(t)) : posOf(t); // 움직이는 중이어도 가서 설 자리를 준다
/** 화살이 나가는 자리(그림의 위쪽)와 내려꽂히는 자리(그림 한가운데 위). 능력치와 이름은 카드 아래쪽에 있어 가리지 않는다 */
const leave = t => { const q = spot(t); q.y += .12; q.z -= R.size[0] * .3; return q; }, land = t => { const q = spot(t); if (t < 0) { q.y += .1; return q; } q.y += .14; q.z -= R.size[0] * .16; return q; };
const routes = () => { for (const a of arrows) { if (!a.guard) a.to = across(a.from) ?? a.to; a.set(leave(a.from), land(a.to), a.guard); } };
/** 판을 떠난 카드. 그 카드에서 나가거나 그 카드를 노리던 선도 함께 거둔다 */
const gone = uid => { U.delete(uid); ahead.delete(uid); for (const x of stack.values()) if (x.target === uid) { x.arrow?.remove(); x.arrow = null; } const L = arrows.filter(a => a.from === uid || (a.guard && a.to === uid)); if (!L.length) return void routes(); /* 맞은편이 사라진 공격은 보석으로 이어진다 */ arrows = arrows.filter(a => !L.includes(a)); for (const a of L) a.from === uid && !a.guard ? a.shatter() : a.remove(); /* 치러 가기 전에 쓰러지면 그 공격선이 끊어진다 */ routes(); };
const info = e => ({ atk: e.atk, hp: Math.max(0, e.hp), max: e.max, kw: e.kw instanceof Array ? e.kw : Object.keys(e.kw), evolved: e.evolved, dead: e.dead, cnt: e.cnt, field: true, ...(e.kind === 'hero' ? { lit: E.awake(e) } : {}) });
const addEnt = (e, i) => { const u = { uid: e.uid, id: e.id, p: e.p, kind: e.kind, i, lane: e.lane, e: info(e), c: V.addCard(e.id, info(e)) }; u.c.ent = u; U.set(e.uid, u); u.c.place(home(u), FLAT(), sizeOf(u), true); return u; };
const refresh = (e) => { const u = ent(e.uid); if (!u) return; u.e = info(e); u.c.set(u.e); };
/** 손패 크기(픽셀) */
const handH = p => innerHeight * (p ? .15 : .272), zoomH = () => Math.min(innerHeight * .8, Math.max(236, innerHeight * .46));
let hover = null;
/** 확대한 손패를 옆으로 비켜 세운다. 고른 공격과 수비, 그 대상, 예상 숫자를 덮지 않는 자리 가운데 제자리에서 가장 가까운 곳 */
const aside = (x, y, k) => {
  const ids = new Set([...plan.flatMap(q => [q.a, q.t]), ...guards.flatMap(q => [q.g, q.a]), ...fore.map(d => d.at)]); if (!ids.size) return x; const w = k / 2.8, top = y - k / 2, L = []; for (const t of ids) { const u = ent(t); if (!u) continue; const q = V.project(home(u)), r = sizeOf(u) * V.px(V.depth()) * .5; if (q.y + r * 1.2 > top) L.push([q.x - r, q.x + r]); } if (!L.length) return x;
  const lo = Math.max(R.left, 0) * .3 + w, hi = R.dial[0] - R.dialW * .56 - w, cost = c => L.reduce((a, [p, q]) => a + Math.max(0, Math.min(q, c + w) - Math.max(p, c - w)), 0) * 6 + Math.abs(c - x); let best = x, b = cost(x); for (let i = 0; i <= 24; i++) { const c = lo + (hi - lo) * i / 24, v = cost(c); if (v < b - 1) { b = v; best = c; } } return best;
};
/** 부채꼴로 편다. 상대 패는 위에서 거꾸로 펼쳐지고 뒷면만 보인다. 눈여겨보는 카드는 크게 세우고 이웃이 비켜 준다. */
const fan = (p, snap) => {
  const L = H[p], n = L.length, ch = handH(p), cw = ch / 1.4, W = Math.min(innerWidth - 2 * Math.max(R.left, R.right), ch * 8), rad = ch * (p ? 5.2 : Math.max(15, n * 2.7)), dep = V.depth() - 4.4, st = n < 2 ? 0 : Math.min(cw * (p ? .7 : 1.02) / rad, 2 * Math.asin(Math.min(.95, (W - cw) / 2 / rad)) / (n - 1)), up = p ? -1 : 1, vis = Math.min(1, Math.round(st * rad / cw * 20) / 20), cx = R.mid, big = L.findIndex(h => hot(h)),
    e = (n - 1) / 2 * st, rise = p ? 0 : Math.min(ch * .1, rad * (1 - Math.cos(e)) + cw / 2 * Math.sin(e)); // 양 끝 카드의 수치가 화면 밖으로 나가지 않게 올린다
  L.forEach((h, i) => {
    const a = (i - (n - 1) / 2) * st, is = i === big, x = cx + Math.sin(a) * rad, drop = rad * (1 - Math.cos(a)); let y = p ? -ch * .06 - drop : innerHeight - ch * .482 + drop - rise, k = ch, ang = -a * up, d = dep - i * .05, px = x; h.fx = x;
    if (big >= 0 && !is) px += Math.sign(i - big) * cw * .34 / Math.max(1, Math.abs(i - big) * .8);
    if (is) { k = zoomH(); y = p ? k / 2 + 8 : innerHeight - k / 2 - 8; ang = 0; d = dep - 1.6; px = Math.max(k * .38, Math.min(innerWidth - k * .38, x)); if (h === hover && drag?.touch) y = Math.max(k / 2 + 6, Math.min(y, drag.y - k / 2 - 40)); }
    if (is && !p && !drag?.lift) px = aside(px, y, k);
    if (drag?.h === h && drag.lift) { px = drag.x; y = drag.y - (drag.touch ? ch * .5 : 0); k = ch * 1.12; ang = drag.sway || 0; d = dep - 1.6; }
    if (marks && !p) { const cols = Math.min(5, n), r = i / cols | 0, inRow = Math.min(cols, n - r * cols), rows = Math.ceil(n / cols), mh = Math.min(innerHeight * (rows > 1 ? .39 : .62), (innerWidth - 40) / inRow * 1.28); px = innerWidth / 2 + (i % cols - (inRow - 1) / 2) * mh / 1.4 * 1.08; y = innerHeight * (rows > 1 ? .42 : .445) + (r - (rows - 1) / 2) * mh * 1.05 + (marks.has(h.uid) ? mh * .035 : 0); k = mh; ang = 0; d = dep - 3.8; }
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
  for (const [k, u] of U) if (!ids.has(k)) { V.removeCard(u.c); gone(k); }
  for (const e of live) { const u = ent(e.uid) || addEnt(e, e.kind === 'hero' ? s.P[e.p].heroes.indexOf(e) : 0); u.lane = e.lane; refresh(e); u.c.set({ mark: S.mark(s, e) }); u.c.busy = 0; u.c.place(home(u), FLAT(), sizeOf(u), snap); }
  for (const p of [0, 1]) {
    const hs = s.P[p].hand; for (const h of [...H[p]]) if (!hs.some(c => c.uid === h.uid) || (show(p) !== !!h.id)) { H[p].splice(H[p].indexOf(h), 1); V.removeCard(h.c); }
    for (const c of hs) { const h = H[p].find(h => h.uid === c.uid) || addCard(p, c, snap ? null : V.decks[p].tip()); h.d = c; if (h.id) h.c.set({ cost: E.cost(s, p, c), atk: (DEFS[c.id].atk ?? 0) + c.a, hp: (DEFS[c.id].hp ?? 0) + c.h, max: (DEFS[c.id].hp ?? 0) + c.h, kw: [...DEFS[c.id].kw, ...(c.kw || [])] }); }
    H[p].sort((a, b) => hs.findIndex(c => c.uid === a.uid) - hs.findIndex(c => c.uid === b.uid)); V.decks[p].set(s.P[p].deck.length); tagGem(p, s.P[p].gem); fan(p, snap);
  }
  hud();
};

/* ---------- 숫자와 글 ---------- */
let tags = {}; const tagGem = (p, n) => { if (!tags['g' + p]) return; tags['g' + p].textContent = Math.max(0, n); tags['g' + p].classList.toggle('long', n > 99); tags['g' + p].setAttribute('aria-label', `${p ? '상대' : '내'} 보석 체력 ${Math.max(0, n)}`); V.gems[p].userData.life = Math.min(1, Math.max(0, n) / tune.gem_hp); };
const place = (n, q, cx = .5) => { n.style.transform = `translate(${q.x}px, ${q.y}px) translate(${-cx * 100}%, -50%)`; };
const tagsAt = () => {
  if (fore.length) foreAt(); for (const p of [0, 1]) { const [x, y, r] = R.gem[p], g = tags['g' + p], w = Math.max(x, g.offsetWidth / 2 + 4), t = y + r * 1.18; place(g, { x: w, y: t }); const d = V.decks[p], q = V.project(V3(d.root.position.x, d.h(), d.root.position.z)); tags['d' + p].firstChild.textContent = d.n; tags['d' + p].setAttribute('aria-label', `${p ? '상대' : '내'} 덱 ${d.n}장`); place(tags['d' + p], q); }
  const n = H[1].length; tags.h1.hidden = !n; if (n) { tags.h1.firstChild.textContent = n; place(tags.h1, { x: R.mid, y: handH(1) * .2 });  } seatLights();
  /* 원반의 한가운데가 기준이다. 글자와 단추는 3D 원반 위의 제자리에 얹힌다 */ const D = $('#dial'), k = R.dialW / 100; D.style.transform = `translate(${R.dial[0]}px, ${R.dial[1]}px)`; D.style.setProperty('--d', k + 'px');
  for (const q of ['#free', '#back']) { const f = $(q); if (f.hidden) continue; const y = R.dial[1] + k * 57; f.style.left = Math.min(R.dial[0], innerWidth - f.offsetWidth / 2 - 6) + 'px'; f.style.top = y + 'px'; const d = tags.d0, u = V.decks[0], v = V.project(V3(u.root.position.x, u.h(), u.root.position.z)); place(d, { x: v.x, y: Math.max(v.y, y + 6 + f.offsetHeight + d.offsetHeight / 2) }); /* 작은 화면에서는 단추 아래로 덱 숫자를 내린다 */ }
  $('#caption').style.left = R.mid + 'px'; $('#caption').style.top = Math.max(R.top, $('#caption').offsetHeight + 4) + 'px'; /* 좁은 화면에서도 글이 위로 잘리지 않는다 */ const mid = V.project(V3(0, 0, R.cz)); $('#tip').style.top = mid.y + 'px'; $('#tip').style.left = R.mid + 'px'; $('#tip').style.maxWidth = 2 * (R.dial[0] - R.dialW / 2 - R.mid) - 12 + 'px';
};
const nums = [], num = (p, t, cls = '', key, amount = 0) => { const old = key && nums.find(o => o.key === key); if (old) { amount += old.amount; t = `-${amount}`; old.n.remove(); nums.splice(nums.indexOf(old), 1); } /* 한 대상이 잇달아 맞으면 한 숫자로 더해 보여 준다 */ const n = el('b', { className: cls }, t); n.dataset.of = key || ''; const q = V.project(V3(p.x, p.y + .25, p.z)); n.style.opacity = 0; $('#nums').append(n); const w = n.offsetWidth * 1.08 + 4, h = n.offsetHeight * 1.1; const hi = q.x > R.dial[0] - R.dialW * .6 ? innerWidth - w / 2 - 6 : R.dial[0] - R.dialW * .55 - w / 2, fit = x => Math.max(w / 2 + 6, Math.min(hi, x)), me = { x: fit(q.x), y: Math.max(q.y, h * .6 + 46), w, h, n, key, amount }; seat: for (const v of [0, 1, 1.6, 2.2]) for (const s of [0, 1, -1, 2, -2, 3, -3]) { const x = q.x + s * w, y = me.y + v * h; if (fit(x) !== x && s) continue; if (!nums.some(o => Math.abs(o.x - fit(x)) < (o.w + w) / 2 && Math.abs(o.y - y) < (o.h + h) / 2)) { me.x = fit(x); me.y = y; break seat; } } nums.push(me); const lift = Math.min(30, innerHeight * .03); /* 마주 선 유닛끼리 붙어 있으므로, 숫자가 건너편 카드까지 떠오르지 않게 한다. */ /* 같은 자리에 잇달아 뜨는 숫자는 옆으로 나란히 선다 */ V.tween(.95, k => { const y = k < .25 ? -lift * V.ease.out(k * 4) : -lift - lift * .5 * (k - .25), z = k < .12 ? .7 + k * 3.4 : 1.1 - Math.min(.1, (k - .12) * 1.5); n.style.transform = `translate(${me.x}px, ${me.y + y}px) translate(-50%, -50%) scale(${z})`; n.style.opacity = k > .7 ? (1 - k) / .3 : 1; }, V.ease.lin).then(() => { n.remove(); const i = nums.indexOf(me); if (i >= 0) nums.splice(i, 1); }); };
/** 손끝이 가리키는 자리. 유닛 줄의 칸 번호, 영웅 자리면 -1, 그 밖이면 null */
const seatAt = (x, y, p) => { const q = V.ground(x, y), h = R.size[0] * .72, i = Math.round(q.x / R.gap + (R.slots - 1) / 2); return Math.abs(q.z - R.hz[p]) < Math.abs(q.z - R.z[p]) ? Math.abs(q.z - R.hz[p]) < h && Math.abs(q.x) < R.gap * 1.6 ? -1 : null : Math.abs(q.z - R.z[p]) < h && i >= 0 && i < R.slots ? i : null; };
/** 고를 수 있는 칸 가운데 손끝에서 가장 가까운 칸 */
/** 손의 유닛을 끌어 영웅 줄을 넘었는가. 못 넘고 놓으면 소환하지 않고 손으로 돌아온다 */
const past0 = (y, p) => { const e = (R.hz[p] + R.z[p]) / 2 + .12 * (p ? -1 : 1), z = V.ground(innerWidth / 2, y).z; return p ? z > e : z < e; };
const laneNear = (x, y, p, L) => { const q = V.ground(x, y); return [...L].sort((a, b) => Math.abs(slotPos(p, a).x - q.x) - Math.abs(slotPos(p, b).x - q.x))[0]; };
/** 놓인 카드 밑의 그림자와, 유닛 카드를 끌 때 놓을 수 있는 칸 */
const seatLights = () => { const L = []; for (const u of U.values()) { const r = u.c.root.position, q = seatOf(u), dz = r.z - q.z; if (Math.abs(r.x - q.x) + Math.max(0, Math.abs(dz) - R.step) < .5) L.push([u.p, u.lane >= 0 ? 'unit' : 'hero', u.lane >= 0 ? u.lane : u.i, r.y, dz]); } const h = drag?.h && drag.moved && drag.lift ? drag.h : null; let open = null; if (h && mine() && !asking && h.p === who() && DEFS[h.d.id].type === 'unit' && E.playable(s, h.p, h.d) && E.room(s, h.p)) { const free = E.freeLanes(s, h.p); open = { p: h.p, at: past0(drag.y, h.p) ? laneNear(drag.x, drag.y, h.p, free) : null, free }; } else if (drag?.seats) open = { p: drag.u.p, at: drag.to, free: drag.seats, back: drag.seats.includes(-1) ? drag.u.i : null }; else if (asking?.lanes) open = { p: who(), at: null, free: asking.lanes }; V.seats(L, open); };
/** 판 위쪽의 알림 한 줄. caption은 지금 할 일처럼 남아 있는 글, note는 잠깐 보이고 남은 글로 돌아가는 까닭 */
let stay = '', guess = '', urgent = false, noteId = 0; const paint = (t, no) => { const c = $('#caption'); if (t) c.textContent = t; c.classList.toggle('on', !!t); c.classList.toggle('no', !!no); };
const caption = t => { stay = t; noteId++; paint(t || guess); };
const note = (t, d = 1.6, no = true) => { if (!t) return; const id = ++noteId; paint(t, no); wait(d).then(() => id === noteId && (noteId++, paint(urgent ? guess : stay || guess))); };
/** 화면을 가로지르는 띠. 카드의 이름 띠와 같은 각진 판 두 장이 차례로 지나간다. */
const banner = async (t, sub, dur = 1, cls = '') => {
  const b = $('#banner'); b.className = cls; const a = el('i'), c = el('i'), h = el('b', {}, t), p = sub ? el('span', {}, sub) : null; b.replaceChildren(a, c, el('div', {}, h, p)); b.style.opacity = 1; const cut = (k, o = 0) => { const q = Math.max(0, Math.min(1, (k - o) / (1 - o))); return `inset(0 ${100 - 100 * q}% 0 0)`; };
  await V.tween(.44, k => { a.style.clipPath = cut(k); c.style.clipPath = cut(k, .16); h.style.transform = `translateX(${(1 - k) * -5}%)`; h.style.opacity = Math.max(0, k * 2 - 1); if (p) p.style.opacity = Math.max(0, k * 2.6 - 1.6); }); await wait(dur);
  await V.tween(.26, k => { a.style.clipPath = `inset(0 0 0 ${100 * k}%)`; c.style.clipPath = `inset(0 0 0 ${100 * Math.min(1, k * 1.15)}%)`; h.style.opacity = 1 - k * 2; if (p) p.style.opacity = 1 - k * 2; }, V.ease.in); b.style.opacity = 0; };
/** 원반 가운데 알의 상태. 색과 함께 그림표와 둘레의 날도 달라져 색을 못 가려도 안다. go: 내가 누를 차례라 테가 밝다 */
const FACES = {
  go: { tone: '#1f5f9f', go: 1, team: '#6fb6f2' }, strike: { tone: '#8a4413', go: 1, team: '#ffb45e', blade: 1, icon: 'u-swords' }, guard: { tone: '#195b60', go: 1, team: '#68d8d2', icon: '수비' },
  next: { tone: '#dcc48c', go: 1, team: '#ffdf9a' }, ask: { tone: '#33475c' }, wait: { tone: '#33191a' }, busy: { tone: '#141e2a', busy: 1 },
};
/** 화면만 아는 것을 모아 상태 문구에 건넨다 */
const view = () => ({ busy: B.busy, auto: B.auto, both: B.both, asking, marks, plan, guards, next: !!pending, foe: acting, swapping, rest });
/** 상대가 한 일을 보여 주는 동안 카드 설명이 기댈 상태: 그 일이 있기 전 */
const before = () => (pending || acting) && past.at(-1)?.s || s;
const hud = () => {
  if (!s) return; const o = view(), t = S.turn(s, o), k = S.button(s, t, o), D = $('#dial'), q = who(), my = mine();
  // 라운드와 공격권은 위에, 지금 누구의 행동인지는 단추 바로 위에 따로 적는다
  const from = t.fight ?? t.token, own = from === null ? '' : from === 0 ? 'mine' : 'foe'; D.className = own && (t.used && t.fight === null ? own + ' used' : own); $('#round b').textContent = S.roundText(t); $('#round small').textContent = S.tokenText(t); $('#step').textContent = k.tab;
  for (const [n, p, name] of [['#my-mind', 0, '내 정신'], ['#foe-mind', 1, '상대 정신']]) { const m = $(n), P = s.P[p], key = `${P.mind}/${P.max}`; if (m._k === key) continue; m._k = key; m.setAttribute('aria-label', `${name} ${key}`); m.querySelector('b').textContent = P.mind; m.querySelector('i').textContent = '/' + P.max; V.dial.mind([0, 1].map(q => [s.P[q].mind, s.P[q].max])); }
  const m = $('#main'); if (k.on && (m.disabled || m.className !== k.look)) litAt = performance.now(); m.disabled = !k.on; m.className = k.look; m.title = k.hint; m.lastElementChild.textContent = k.label; if (m._l !== k.look) { m._l = k.look; const f = FACES[k.look]; V.dial.set({ go: 0, busy: 0, blade: 0, press: 0, ...f }); m.firstElementChild.replaceChildren(...f.icon ? [A.ic(f.icon)] : []); }
  const f = $('#free'), back = my && !asking && plan.length + guards.length > 0; f.hidden = back || !(my && s.phase === 'main' && E.canFree(s, q)) || !!asking; $('#back').hidden = !back; $('#back').textContent = s.phase === 'response' ? '수비 되돌리기' : '공격 되돌리기';
  lights(); guide(); foresee();
};
B.hud = () => hud();
/* ---------- 첫 대전 안내: 판 한가운데 빈 띠에 지금 할 일 하나만 적는다. 아무것도 막지 않는다 ---------- */
let did = {}, seen = new Set(), telling = null;
const lesson = () => {
  if (!mine() || asking || s.phase !== 'main' || s.turn) return null; const P = s.P[0], can = P.hand.some(c => E.playable(s, 0, c)), free = E.canFree(s, 0) && !did.free;
  if (plan.length) return ['plan', '함께 싸울 카드를 더 골라도 돼요. 다 골랐으면 공격을 누르세요'];
  if (!did.hero && !E.lead(s, 0) && E.heroMoves(s, 0).length) return ['hero', '영웅을 유닛 줄의 칸으로 끌어 놓으세요. 영웅은 언제든 나와서 싸울 수 있어요'];
  if (can && !did.play) return ['play', '밝은 카드를 원하는 칸으로 끌어 내세요. 왼쪽 위 숫자만큼 정신을 써요'];
  if (E.attackers(s, 0).length) return ['attack', '싸울 카드를 눌러 고르세요. 맞은편을 치고, 비어 있으면 보석을 쳐요'];
  if (can && did.play < 2) return ['more', '이번 라운드에 나온 유닛은 다음 라운드부터 공격해요. 유닛을 더 모아 보세요'];
  if (free && !can && P.hand.some(c => E.cost(s, 0, c) === P.mind + 1)) return ['free', '오른쪽 아래 단추로 정신을 1 더 받으면 낼 수 있는 카드가 있어요'];
  if (!can && !did.pass) return ['pass', s.passes ? '상대가 넘겼어요. 낼 카드가 없으면 라운드 끝을 누르세요' : '낼 카드가 없으면 넘기세요. 둘 다 이어서 넘기면 라운드가 끝나요'];
  if (s.round > 1 && !seen.has('back')) return ['back', '뒤에 있는 영웅도 뒤 능력으로 도와요. 영웅을 길게 누르면 적혀 있어요'];
  return null;
};
const guide = () => {
  const on = A.save.guide && !B.auto && !B.both && s?.winner === null; $('#skip').hidden = !on; telling = on ? lesson() : null; const n = $('#tip'); if (telling) n.textContent = telling[1]; n.classList.toggle('on', !!telling && !drag?.moved);
};
/** 내가 한 행동을 세어 다 익힌 안내는 접는다. 한 번 공격해 보면 안내가 끝난다 */
const learn = a => { did[a.type] = (did[a.type] || 0) + 1; if (telling) seen.add(telling[0]); if (a.type === 'attack' && A.save.guide) { A.save.guide = false; A.store(); } };
/** 지금 대상을 고르는 중이면 {ids, color, from}. 묻는 중이거나 끄는 중일 때만 있다 */
const aiming = () => pending ? pending.ids.length ? { ids: pending.ids, color: FOE } : null : asking ? { ids: asking.ids, color: asking.color, from: asking.from?.uid ?? asking.from } : drag?.aim || null;
/** 카드마다 표시 하나. 대상 > 고름 > 쓸 수 있음 차례로 앞선다. 고르는 동안 고를 수 없는 카드는 물러난다 */
const lights = () => {
  if (!s) return; const my = mine(), q = who(), t = aiming(), res = s.phase === 'response', can = new Set(!my || t ? [] : [...(res ? E.guards(s, q) : E.attackers(s, q)).map(e => e.uid), ...(E.lead(s, q) ? [] : E.heroMoves(s, q).map(m => m.uid))]), chosen = new Set([...plan.map(x => x.a), ...guards.map(x => x.g)]);
  for (const p of [0, 1]) for (const h of H[p]) { const ok = my && p === q && E.playable(s, p, h.d), from = t?.from === h.uid; if (marks) h.c.mark(marks.has(h.uid) ? 'pick' : null, PICK); else if (from) h.c.mark('pick', sideOf()); else h.c.mark(ok && !t ? 'ready' : null, PICK); if (h.id) h.c.set({ mark: marks?.has(h.uid) ? 'swap' : '' }); h.c.u.uDim.value = p === 0 && my && !hot(h) && !from && !marks && (t || !ok) ? .5 : 0; }
  for (const u of U.values()) { const aim = t?.ids.includes(u.uid), from = t?.from === u.uid; u.c.u.uDim.value = marks ? .8 : t && !aim && !from && !chosen.has(u.uid) ? .5 : 0; if (aim) u.c.mark('aim', t.color); else if (from || chosen.has(u.uid)) u.c.mark('pick', sideOf(u.uid)); else u.c.mark(can.has(u.uid) ? 'ready' : null, PICK); }
  for (const p of [0, 1]) V.gems[p].userData.hot = !!t?.ids.includes(E.gemOf(p));
};
/* ---------- 결과 미리보기: 고른 대로 하면 체력이 얼마가 되는지. 상태를 베낀 사본으로만 셈한다 ---------- */
let fore = [], foreKey = '';
/** 지금 고른 것과 손끝이 가리키는 것을 합친 행동 */
const tentative = () => {
  if (!mine() || marks) return null; const p = who(), over = drag?.over ?? asking?.over ?? null;
  if (drag?.h || asking?.act) { const a = asking?.act || { type: 'play', uid: drag.h.uid, mode: 'spell' }; if (over === null || !aiming()?.ids.includes(over)) return null; const x = asking?.put ? asking.put(over) : { ...a, target: over }; return s.phase === 'response' ? { type: 'respond', uid: x.uid, target: x.target, guards: guards.map(g => ({ ...g })) } : x; }
  const hit = drag?.act && over !== null && drag.aim?.ids.includes(over) ? drag.u.uid : null, go = drag?.to != null ? { type: 'hero', uid: drag.u.uid, lane: drag.to } : null; /* 영웅을 그 자리에 놓았을 때까지 함께 셈한다 */
  if (s.phase === 'response') { const L = guards.filter(g => g.g !== hit).map(g => ({ ...g })); if (hit) L.push({ g: hit, a: over }); return go ? [go, { type: 'respond' }] : { type: 'respond', guards: L }; }
  const L = plan.filter(x => x.a !== hit).map(x => ({ a: x.a })); if (hit) L.push({ a: hit }); const seen = go ? L.filter(x => x.a !== s.P[p].heroes.find(h => h.uid !== go.uid)?.uid && (x.a !== go.uid || go.lane >= 0)) : L; return !seen.length ? null : go ? [go, { type: 'attack', list: seen }] : { type: 'attack', list: seen };
};
const foresee = () => {
  if (pending) { if (foreKey !== pending) { foreKey = pending; fore = pending.hits.map(sayHit).filter(Boolean); $('#fore').replaceChildren(...fore); foreAt(); } return; }
  const a = s?.winner === null ? tentative() : null, key = a ? JSON.stringify(a) + s.turn + s.round + past.length : ''; if (key === foreKey) return; foreKey = key; fore = []; const n = $('#fore'), r = a && S.preview(s, who(), a), w = r?.list.length ? r.list.some(x => x.early) ? '먼저 쓰러뜨리면 그 공격은 들어오지 않아요' : [].concat(a).at(-1).type === 'attack' ? '카드 위 숫자는 상대가 막지 않을 때의 예상 체력이에요' : '카드 위 숫자는 더 대응이 없을 때의 예상 체력이에요' : ''; const cut = new Set(r?.list.filter(x => x.early).map(x => x.t)); for (const q of arrows) q.fade(!q.guard && cut.has(q.from) ? .32 : 1); /* 들어오지 못할 공격선은 옅게 */ if (w !== guess) { const old = guess; guess = w; urgent = cut.size > 0; if (urgent || !stay && ($('#caption').textContent === old || !$('#caption').classList.contains('on')) || $('#caption').textContent === old) paint(urgent ? w : stay || w); } if (!r) { n.replaceChildren(); return; }
  fore = r.list.map(x => { const hero = x.t > 0 && ent(x.t)?.kind === 'hero', end = x.dead ? x.t < 0 ? '깨짐' : hero ? '쓰러짐' : x.early ? '먼저 제거' : '제거' : x.gone ? '떠남' : null, now = x.lo === null ? '떠남' : x.lo === x.hi ? x.lo : `${x.lo}~${x.hi}`, d = el('span', { className: (x.dead ? 'end ' : x.sure && x.lo > x.from ? 'up ' : '') + (x.sure ? '' : 'maybe') }, el('i', {}, x.from), el('b', {}, end ?? `${now}${x.sure ? '' : '?'}`)); d.at = x.t; return d; });
  n.replaceChildren(...fore); foreAt();
};
/** 상대 주문이 한 대상에게 하는 일을 한 조각으로. 지금 체력 ▸ 뒤의 체력, 또는 막음과 제거 */
const sayHit = x => { const u = ent(x.t), gem = x.t < 0; if (!u && !gem) return null; const from = gem ? +tags['g' + (-1 - x.t)].textContent : u.e.hp, end = x.dead ? gem ? '깨짐' : u.kind === 'hero' ? '쓰러짐' : '제거' : x.gone ? '패로' : null, t = x.ask ? '?' : x.block ? '막음' : end ?? (x.hp !== undefined && x.hp !== from ? x.hp : x.a ? `공격 ${x.a > 0 ? '+' : ''}${x.a}` : x.kw ?? null); if (t === null) return null; const d = el('span', { className: end && !x.gone ? 'end' : x.ask ? 'maybe' : !end && x.hp > from ? 'up' : '' }, x.block || (x.hp === from && x.a) || x.kw && x.hp === undefined ? null : el('i', {}, from), el('b', {}, t)); d.at = x.t; return d; };
const foreAt = () => { for (const d of fore) { const u = ent(d.at), q = d.at < 0 ? V.project(V.gems[-1 - d.at].position.clone()) : u ? V.project(u.c.root.position.clone()) : null; d.hidden = !q; if (q) { if (d.at < 0) q.y -= R.gem[-1 - d.at][2] * 1.25; place(d, q); } } };

/* ---------- 연출 ---------- */
const impact = (pos, n, how = 'a', soft) => { V.gleam(pos, Relief.MAT[how].fx[0], .5 + Math.min(.9, n * .1), 1.9 + Math.min(1.5, n * .12), .6); V.shake(.018 + Math.min(.05, n * .007)); if (!soft) V.ring(pos, Relief.MAT[how].fx[1], 1.5 + Math.min(1.6, n * .16)); V.burst(pos, 6 + Math.min(16, n * 2), '#8d8477', 2.4 + n * .12, .8); V.motes(pos, how, 10 + Math.min(22, n * 2), { pow: 3, up: 1.6, life: .6 }); }; /* soft: 맞받아친 피해. 친 자리와 겹치지 않게 띠를 빼 둔다 */
const jolt = async (u, dir = V3(0, 0, .12)) => { const c = u.c, p0 = home(u); c.busy++; await V.tween(.3, k => { const w = Math.sin(k * Math.PI * 3) * (1 - k); if (!u.away) c.root.position.set(p0.x + dir.x * w, p0.y, p0.z + dir.z * w); c.u.uFlash.value = .2 * (1 - k); }, V.ease.lin); c.u.uFlash.value = 0; c.busy--; };
/** 가이드 순서: 준비, 돌진, 충돌 정지, 반동, 복귀 */
const lunge = async (u, tp, onHit, heavy = 0) => {
  const c = u.c, r = c.root, p0 = r.position.clone(), d = tp.clone().sub(p0).setY(0), L = d.length() || 1; d.normalize(); const y0 = p0.y, stop = p0.clone().addScaledVector(d, Math.max(.2, L - 1.3)).setY(y0 + .55), back = p0.clone().addScaledVector(d, -.38).setY(y0 + .8), g = c.d; g.uDir.value.set(d.x, -d.z); c.busy++; u.away = true; r.quaternion.copy(FLAT()); const q0 = r.quaternion.clone(), tilt = new THREE.Quaternion().setFromAxisAngle(V3(d.z, 0, -d.x), -.32).multiply(q0);
  await V.tween(tune.anim_windup, k => { r.position.lerpVectors(p0, back, k); r.quaternion.slerpQuaternions(q0, tilt, k); g.uAlong.value = 1 - .08 * k; }); Sound.play('dash');
  await V.tween(tune.anim_dash, k => { r.position.lerpVectors(back, stop, k); g.uAlong.value = .92 + .26 * k; g.uAcross.value = 1 - .08 * k; }, V.ease.in);
  onHit(); g.uAlong.value = tune.squash_along; g.uAcross.value = tune.squash_across; g.uBend.value = .16; await wait(tune.anim_hit + heavy); /* 큰 타격일수록 부딪친 순간이 조금 더 머문다 */
  const rec = stop.clone().addScaledVector(d, -.7).setY(y0 + .72); await V.tween(tune.anim_recoil, k => { r.position.lerpVectors(stop, rec, k); const w = Math.cos(k * Math.PI * 2.5) * (1 - k); g.uAlong.value = 1 + (tune.squash_along - 1) * w; g.uAcross.value = 1 + (tune.squash_across - 1) * w; g.uBend.value = .16 * w; r.quaternion.slerpQuaternions(tilt, q0, k); });
  await V.tween(tune.anim_return, k => r.position.lerpVectors(rec, p0, k), V.ease.io); g.uAlong.value = g.uAcross.value = 1; g.uBend.value = 0; u.away = false; c.busy--; V.dust(home(u), .5);
};
const clearArrows = brk => { for (const a of arrows) brk && a.guard ? a.shatter() : a.remove(); arrows = []; };
const addArrow = (a, b, x = {}) => { const r = V.arrow(sideOf(a), x.guard ? 'bar' : 'spear'); Object.assign(r, x, { from: a, to: b }); arrows.push(r); routes(); r.grow(); return r; };
/** 패에 있던 카드를 집어 든다. 뒷면만 보이던 상대 카드는 앞면으로 새로 만든다 */
const lift = (p, c) => {
  const h = dropHand(c.uid); let k = h?.c; const from = k ? k.root.position.clone() : V.decks[p].tip(); if (!k || !h.id) { if (k) V.removeCard(k); k = V.addCard(c.id, { cost: undefined }); k.root.position.copy(from); k.root.quaternion.copy(V.camQ()); k.root.scale.setScalar(1); } k.mark(null); k.u.uDim.value = 0; k.body.castShadow = false; fan(p); return k; };
const popCard = async (p, c, spell) => { const k = lift(p, c); // 낸 카드를 가운데에서 한 번 크게 보여 준다
  const D = V.depth() - 4, sc = innerHeight * .6 / 1.4 / V.px(D); k.k = 14; k.set({ full: true }); if (p || spell) { k.place(V.screen(R.mid / innerWidth * 2 - 1, .1, D), V.camQ(), sc); await wait(p ? .85 : .32); } return k; };
/* ---------- 상대 주문 읽기: 크게 나왔다가 작아지며 가운데에 서고, 내가 "다음"을 눌러야 일어난다 ---------- */
/** 내가 읽고 넘길 주문인가. 자동 대전과 양쪽을 다 조작하는 연습에서는 멈추지 않는다 */
const reads = p => p === 1 && !B.auto && !B.both;
/** 높이 k픽셀인 카드가 대상을 가리지 않으면서 화면 가운데에 가장 가까운 자리 [x, y] */
const berth = (ids, k) => {
  const w = k / 2.8, g = R.gem[0], lo = Math.min(R.mid, g[0] + g[2] * 1.4 + w), hi = Math.max(R.mid, R.dial[0] - R.dialW * .56 - w), up = Math.max(innerHeight * .27, k / 2 + 8), box = ids.map(t => { if (t < 0) { const [x, y, r] = R.gem[-1 - t]; return [x, y, r * 1.2, r * 1.6]; } const u = ent(t); if (!u) return null; const q = V.project(home(u)), r = sizeOf(u) * V.px(V.depth()) * .5; return [q.x, q.y, r, r * 1.25]; }).filter(Boolean);
  let best = [R.mid, up], b = 1e9; for (const y of [up, innerHeight * .5]) for (let i = -12; i <= 12; i++) { const x = i < 0 ? R.mid + (R.mid - lo) * i / 12 : R.mid + (hi - R.mid) * i / 12, c = box.reduce((a, [p, q, r, h]) => a + Math.max(0, Math.min(x + w, p + r) - Math.max(x - w, p - r)) * Math.max(0, Math.min(y + k / 2, q + h) - Math.max(y - k / 2, q - h)) / (h * 2), 0) * 6 + Math.abs(x - R.mid) + (y === up ? 0 : innerHeight * .12); if (c < b - .5) { b = c; best = [x, y]; } } return best;
};
/** 다음을 누른 것과 같다. 대전이 끊기는 모든 길(항복, 로비, 불러오기, 자동 대전)도 여기로 온다 */
const release = () => { const q = pending; if (!q) return; pending = null; q.arrow?.remove(); $('#why').textContent = ''; $('#hud').classList.remove('hold'); V.dim(0); q.ok(); };
/** 저절로 넘기기를 켰으면 읽을 틈을 둔 뒤 넘긴다. 카드나 설정을 보고 있으면 기다린다 */
B.autoNext = async () => { const q = pending; if (!q || !A.save.autoNext || q.timer) return; q.timer = true; await wait(2.5); while (pending === q && !($('#detail').hidden && $('#sheet').hidden)) await wait(.3); q.timer = false; if (pending === q && A.save.autoNext) { release(); hud(); } };
/** 끝까지 읽고 넘겼으면 카드를, 그 사이 대전이 끊겼으면 null을 준다 */
const reveal = async (e, evs) => {
  const g = gen, x = S.spell(e.c, evs, past.at(-1)?.s, e.target), ids = [...new Set([...x.hits.map(h => h.t), ...(e.target ? [e.target] : [])])], c = lift(e.p, e.c), r = c.root, D = V.depth() - 5.6, at = (px, py) => V.screen(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2, D), sc = k => innerHeight * k / 1.4 / V.px(D), a = r.position.clone(), q = r.quaternion.clone(), s0 = r.scale.x, face = V.camQ();
  c.busy++; c.set({ full: true }); c.sharp(innerHeight * .74 / 1.4); V.dim(.5); $('#hud').classList.add('hold'); Sound.play('reveal'); paused = true;
  await V.tween(.24, k => { r.position.lerpVectors(a, at(R.mid, innerHeight * .45), k); r.quaternion.slerpQuaternions(q, face, k); r.scale.setScalar(s0 + (sc(.74) - s0) * k); }); if (g !== gen) return null; await wait(.2); if (g !== gen) return null;
  const [bx, by] = berth(ids, innerHeight * .49); await V.tween(.28, k => { r.position.lerpVectors(at(R.mid, innerHeight * .45), at(bx, by), k); r.scale.setScalar(sc(.74) + (sc(.49) - sc(.74)) * k); }, V.ease.io); if (g !== gen) return null; c.busy--; Sound.play('settle');
  const sit = snap => { const k = innerHeight * .49, [x, y] = berth(ids, k), w = $('#why'), D = V.depth() - 5.6; c.place(V.screen(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, D), V.camQ(), k / 1.4 / V.px(D), snap); place(w, { x, y: Math.min(innerHeight - 20, y + k / 2 + 6 + w.offsetHeight / 2) }); if (pending?.arrow) { const f = V.ground(x, y + k * .3); f.y = .3; pending.arrow.set(f, land(ids[0])); } };
  await new Promise(ok => { pending = { ok, c, id: e.c.id, ids, hits: x.hits, sit, arrow: ids.length === 1 && e.target ? V.arrow(FOE, 'spear') : null }; $('#why').textContent = x.why; caption(`상대가 ${DEFS[e.c.id].name} 주문을 냈어요`); sit(true); pending.arrow?.grow(); hud(); B.autoNext(); });
  if (g !== gen) return null; caption(''); return c;
};
/** 대응으로 쌓인 주문들: 두 영웅 사이 가운데 빈칸에 눕고, 낸 쪽 색의 테를 두른다. 화살은 그 위로 지나간다 */
const layStack = snap => { let i = 0; const n = stack.size; for (const x of stack.values()) { const q = V3((i - (n - 1) / 2) * .5, .1 + i * .06, R.cz); x.c.k = 12; x.c.place(q, FLAT(), R.size[0], snap); x.c.mark('pick', x.p ? FOE : ME); x.arrow?.set(q.clone().setY(.4), land(x.target)); i++; } };
const putStack = (c, e, snap) => { const x = { c, id: e.c.id, p: e.p, target: e.target, arrow: e.target && (e.target < 0 || ent(e.target)) ? V.arrow(e.p ? FOE : ME, 'spear') : null }; c.body.castShadow = true; stack.set(e.c.uid, x); layStack(snap); x.arrow?.grow(); };
let by = null; /* 방금 능력을 쓴 영웅. 이어서 보석이 맞으면 누구 때문인지 줄기로 잇는다 */
const HIT = {
  /** 피해 하나를 보여 준다. 주문이면 날아가는 궤적부터 */
  async dmg(e, quick) {
    const u = ent(e.uid); if (!u) return; const p = u.away ? u.c.root.position.clone() : home(u), how = castFrom?.nat ?? (e.from ? nat(ent(e.from)?.id || u.id) : 'a');
    if (!quick) { if (e.src === 'spell' && castFrom) await fly(castFrom, p); else if (e.from && ent(e.from) && e.from !== e.uid) { Sound.play('dash'); await V.streak(posOf(e.from), p, how, { dur: .26, arc: .7, w: .1 }); } }
    const g = gen, soft = quick === 'soft', show = at => num(at, `-${e.n}`, '', 'u' + e.uid, e.n); refresh(e.e); if (!soft) show(p); impact(p, e.n, how, soft); Sound.hit(e.n);
    await Promise.all([jolt(u), soft && wait(.3).then(() => g === gen && show(home(u)))]); /* 맞받아친 피해는 카드가 제자리로 돌아올 때 그 자리에 뜬다. 적진에서 뜨면 다른 카드가 맞은 것처럼 보인다 */
  },
  async gem(e) { const g = V.gems[e.p], p = g.position.clone(); if (by !== null && ent(by)) { Sound.play('dash'); await V.streak(posOf(by), p, nat(ent(by).id), { dur: .26, arc: .7, w: .1 }); } tagGem(e.p, e.hp); g.userData.pulse = 1; num(p, `-${e.n}`, '', 'g' + e.p, e.n); Sound.play('gem_hit'); V.shake(.03 + e.n * .005); V.burst(p, 10 + e.n * 2, g.userData.c, 3.4, .9); V.spark(p, { kind: 3, color: [g.userData.c, '#e9dfc8'], n: 10 + Math.min(14, e.n * 2), pow: 3, life: .8, size: .18 }); V.ring(V3(p.x, .1, p.z), g.userData.c, 2.4); await wait(.35); },
  async block(e) { const u = ent(e.uid); if (!u) return; num(home(u), '막음', 'info'); Sound.play('guard'); await V.dome(home(u), nat(u.id)); },
  async heal(e) { const u = ent(e.uid); if (!u) return; refresh(e.e); num(home(u), `+${e.n}`, 'good'); Sound.play('heal'); V.spark(home(u), { kind: 4, color: ['#8fcf7f', '#cfe9b8'], n: 12, r: .95, rim: true, pow: .3, up: 1.7, grav: 0, life: 1, size: .2 }); await wait(.3); },
  async buff(e) { const u = ent(e.uid); if (!u) return; refresh(e.e); const t = (e.a ? `공격 ${e.a > 0 ? '+' : ''}${e.a}` : '') + (e.a && e.h ? ' ' : '') + (e.h ? `체력 ${e.h > 0 ? '+' : ''}${e.h}` : ''), good = e.a >= 0 && e.h >= 0, k = castFrom?.nat ?? nat(u.id); if (t) num(home(u), t, good ? 'good' : 'info'); Sound.play(good ? 'buff_up' : 'buff_down'); if (good) { V.motes(home(u), k, 16, { r: .95, rim: true, pow: .5, up: 2.2, grav: .2, life: .9, swirl: 1.1 }); V.ring(home(u), Relief.MAT[k].fx[0], 1.5); } else V.spark(home(u), { kind: 0, color: '#6f82a3', n: 10, r: .5, pow: .4, up: -.4, life: .7, size: .16 }); const c = u.c; c.busy++; await V.tween(.32, q => { c.root.position.copy(home(u)); c.root.position.y += Math.sin(q * Math.PI) * (good ? .34 : .08); }); c.busy--; },
  async kw(e) { const u = ent(e.e.uid); if (!u) return; refresh(e.e); num(home(u), e.k, 'info'); Sound.play(['무적', '수비'].includes(e.k) ? 'ward' : 'buff_up'); if (e.k === '무적' || e.k === '수비') await V.dome(home(u), nat(u.id)); else { V.motes(home(u), nat(u.id), 14, { r: .95, rim: true }); await wait(.3); } },
  async handBuff(e) { const h = H[e.p].find(h => h.uid === e.uid); if (h) { V.motes(h.c.root.position, h.id ? nat(h.id) : 'c', 10, { pow: 1, size: .16 }); Sound.play('trigger'); } await wait(.2); },
  async hand(e) {
    const p = e.p; if (H[p].some(h => h.uid === e.c.uid)) return; Sound.play('card_draw', { lead: .3 }); if (e.how === 'draw') V.decks[p].set(V.decks[p].n - 1); const made = e.how !== 'draw', at = made ? V3(0, 1.2, p ? -2 : 2) : V.decks[p].tip(), h = addCard(p, e.c, at); if (made) { V.motes(at, e.c.id ? nat(e.c.id) : 'c', 20, { r: .4 }); }
    fan(p); const to = h.c.to.p.clone(); h.c.busy++; const r = h.c.root, q0 = r.quaternion.clone(), s0 = R.deck * .8; await V.tween(.34, k => { r.position.lerpVectors(at, to, k); r.position.y += Math.sin(k * Math.PI) * .9; r.quaternion.slerpQuaternions(q0, h.c.to.q, Math.min(1, k * 1.15)); r.scale.setScalar(s0 + (h.c.to.s - s0) * k); }, V.ease.io); h.c.busy--; },
  async stat(e) { refresh(e.e); },
};
/** 주문별 궤적. 카드마다 정해 둔 것이 없으면 세력 꼬리로 날아간다. */
const fly = async (c, p) => {
  if (c.voice) { Sound.play(c.voice); c.voice = null; } /* 때리는 주문은 날아가 닿는 순간에 제 소리를 낸다 */ else if (!['b6', 'c13'].includes(c.id)) Sound.play('dash'); if (['b6', 'c13'].includes(c.id)) return void V.bolt(V3(p.x + .3, 5.5, p.z - .6), p, c.nat);
  if (c.id === 'b10') return V.streak(V3(p.x + 2.6, 5.5, p.z - 3.4), p, 'b', { dur: .32, arc: 0, w: .2 });
  if (c.id === 'b9') return V.streak(V3(c.p ? -2 : 2, .6, c.p ? -4 : 4), p, 'a', { dur: .34, arc: 2.2, w: .11 });
  if (c.id === 'f4') { V.slash(p, Math.random() * 3, 'f', 1.5); return V.streak(c.at, p, 'f', { dur: .24, w: .1 }); }
  return V.streak(c.at, p, c.nat, { dur: .32, w: .15 });
};
/** 화면에서 이 자리 바로 뒤. 조각이 카드 그림과 글을 덮지 않고 가장자리 밖으로 나온다 */
const behind = (p, d = .35) => p.clone().add(V3(0, 0, -d).applyQuaternion(V.camQ()));
const melt = (c, id, dur = .5, go) => { V.motes(behind(c.root.position), nat(id), 14, { r: .5, pow: 1.1, up: 1.8 }); return V.fadeCard(c, dur * 1.3, go).then(() => V.removeCard(c)); };
/** 카드가 불타 없어진다. 연출은 끝까지 가되, 다음 일은 불이 카드를 다 덮었을 때 이어진다 */
const scorch = (c, dur = .95) => { V.burnCard(c, dur).then(() => V.removeCard(c)); return wait(dur * .62); };
const evolve = async e => {
  const u = ent(e.uid); if (!u) return; const c = u.c, r = c.root, p0 = home(u), k = nat(u.id), up = V.screen(R.mid / innerWidth * 2 - 1, .16, V.depth() - 5.5), q0 = FLAT(), q1 = V.camQ(), CARD = sizeOf(u), s1 = innerHeight * .62 / 1.4 / V.px(V.depth() - 5.5); c.busy++; c.mark(null); V.dim(1); Sound.play('evolve_' + (DEFS[u.id].theme ?? 'east'), { lead: 1 }); V.seal(home(u), k, 2.6, .9); c.body.castShadow = false; c.sharp(innerHeight * .62 / 1.4); c.set({ field: false, full: true });
  await V.tween(.5, t => { r.position.lerpVectors(p0, up, t); r.quaternion.slerpQuaternions(q0, q1, t); r.scale.setScalar(CARD + (s1 - CARD) * t); }, V.ease.io);
  V.seal(V3(0, .1, 0), k, 5, 1.6); for (let i = 0; i < 2; i++) wait(i * .22).then(() => V.motes(V3(0, .3, 0), k, 20, { r: 2.2, pow: .8, up: 3.2, grav: 0, life: 1.3, swirl: 1.6 })); await V.tween(.5, t => { r.position.y = up.y + Math.sin(t * 9) * .02; c.u.uFlash.value = .1 * t; }, V.ease.in);
  refresh(e.e); c.set({ field: false, full: true }); V.motes(behind(up, .5), k, 30, { pow: 4.6, up: 2.2, life: 1.1 }); V.shake(.035); V.tween(.5, t => c.u.uFlash.value = .1 * (1 - t)); await banner(DEFS[u.id].name + ' 진화', DEFS[u.id].evo.text, 1.35, 'evo');
  V.dim(0); await V.tween(.34, t => { r.position.lerpVectors(up, p0, t); r.quaternion.slerpQuaternions(q1, q0, t); r.scale.setScalar(s1 + (CARD - s1) * t); }, V.ease.in); c.set({ field: true, full: false }); c.body.castShadow = true; c.busy--; V.dust(home(u), 1.4); V.ring(p0, '#ffdf9a', 3); V.shake(.05); Sound.play('place_l'); await wait(.15);
};
const PLAY = {
  async start(e) { opening = e.first; },
  async round(e) { castFrom = null; clearArrows(); for (const u of U.values()) if (u.e.mark !== 'down' && u.c.o.mark === 'done') u.c.set({ mark: '' }); V.dusk(e.round > tune.early_rounds); hud(); Sound.play(e.token === 0 ? 'round_war' : 'round'); const turn = e.token === 0 ? '내가 공격할 차례' : '상대가 공격할 차례', cls = e.token === 0 ? 'mine' : 'foe'; if (opening !== null && e.round === 1) { const f = opening; opening = null; return void await banner(f === 0 ? '내가 먼저' : '상대가 먼저', `1라운드, ${turn}`, .9, cls); } opening = null; await banner(`${e.round}라운드`, turn, .6, cls); },
  /** 영웅이 자리를 옮긴다. 물러나는 영웅과 비켜 주는 유닛도 함께 움직이고, 공격선은 새 맞은편으로 다시 이어진다 */
  async move(e) {
    const h = ent(e.uid); if (!h) return; const L = [h], f = e.swap && ent(e.swap); h.lane = e.lane; ahead.delete(h.uid); if (f) { f.lane = -1; ahead.delete(f.uid); L.push(f); } for (const x of e.shift) { const u = ent(x.uid); if (u) { u.lane = x.lane; L.push(u); } }
    for (const u of [h, f]) if (u) { u.e = { ...u.e, lit: E.awake({ ...u, dead: false }) }; u.c.set({ lit: u.e.lit }); } /* 자리를 옮기는 순간 표식이 켜지고 꺼진다 */
    routes(); Sound.play('dash'); await Promise.all(L.map(async u => { const c = u.c, r = c.root, a = r.position.clone(), b = home(u), top = u === h ? 1.15 : u === f ? .7 : .4, q = r.quaternion.clone(), z = r.scale.x; c.busy++; await V.tween(.34, k => { r.position.lerpVectors(a, b, k); r.position.y += Math.sin(k * Math.PI) * top; r.quaternion.slerpQuaternions(q, FLAT(), Math.min(1, k * 1.6)); r.scale.setScalar(z + (sizeOf(u) - z) * k); }, V.ease.io); c.place(b, FLAT(), sizeOf(u), true); c.busy--; }));
    Sound.play(e.lane < 0 ? 'place_s' : 'place_m'); V.dust(home(h), e.lane < 0 ? .7 : 1.2); if (e.lane >= 0) { V.ring(home(h), Relief.MAT[nat(h.id)].fx[0], 1.8, .5); V.shake(.016); } routes(); await wait(.1);
  },
  async burn(e) { wait(.4).then(() => Sound.play('burn')); const c = V.addCard(e.c.id, {}); c.place(V.screen(R.mid / innerWidth * 2 - 1, .1, V.depth() - 4), V.camQ(), 1.3, true); num(c.root.position, '패가 가득 참', 'info'); await wait(.4); await scorch(c, 1.1); },
  async play(e, evs) { hud(); by = null; const g = gen, stop = e.mode === 'spell' && reads(e.p), c = stop ? await reveal(e, evs) : await popCard(e.p, e.c, e.mode === 'spell'); if (!c || g !== gen) return; if (stop) hud(); shown = { c, id: e.c.id, uid: e.c.uid, p: e.p, target: e.target }; },
  async cast(e, evs) {
    by = null; const g = gen, on = stack.get(e.c.uid); let c = shown?.uid === e.c.uid ? shown.c : on?.c; stack.delete(e.c.uid); shown = null; if (on) { /* 쌓여 있던 주문은 잠깐 들렸다가 풀린다 */ on.arrow?.remove(); c.mark(null); c.busy++; const r = c.root, y = r.position.y, z = r.scale.x; await V.tween(.24, k => { r.position.y = y + .9 * k; r.scale.setScalar(z * (1 + .22 * k)); }); c.busy--; if (g !== gen) return; } if (!c) { c = V.addCard(e.c.id, {}); c.place(V.screen(0, .1, V.depth() - 4), V.camQ(), 1.5, true); } const n = nat(e.c.id), at = V3(0, .3, e.p ? -.4 : .4); const end = evs.findIndex(x => ['cast', 'play', 'stack', 'clash', 'round'].includes(x.t)), voice = Sound.spell(e.c.id), strikes = (end < 0 ? evs : evs.slice(0, end)).some(x => x.t === 'dmg' && x.src === 'spell'); Sound.play('fade_out'); if (!strikes) Sound.play(voice); if (DEFS[e.c.id].cost >= 5) Sound.play('heavy');
    castFrom = { id: e.c.id, nat: n, p: e.p, at, voice: strikes ? voice : null }; wait(.16).then(() => g === gen && V.seal(at, n, e.know ? 4.4 : 3.2, .9)); /* 카드 조각이 흩어진 뒤에 문양이 열린다 */ if (e.know) num(at, '지식', 'info'); V.motes(at, n, 34, { r: 1.2, pow: .8, up: 2.6, swirl: 1.6 }); if (e.target > 0 && ent(e.target)?.p === e.p) wait(.12).then(() => ent(e.target) && V.seal(home(ent(e.target)), n, 2.6, .8)); await melt(c, e.c.id, .42);
  },
  async stack(e, evs) { by = null; const g = gen, c = reads(e.p) ? await reveal(e, evs) : await popCard(e.p, e.c, true); if (!c || g !== gen) return; hud(); c.set({ full: false }); Sound.play('stack_lay'); putStack(c, e); await wait(.32); },
  async summon(e) {
    let c = shown?.c; const u = { uid: e.uid, id: e.e.id, p: e.p, kind: 'unit', i: 0, lane: e.lane, e: info(e.e) }; if (!c) c = V.addCard(e.e.id, u.e); shown = null; u.c = c; c.hand = null; c.ent = u; U.set(e.uid, u); routes(); c.set({ ...u.e, cost: undefined, full: false }); const p = home(u), r = c.root, a = r.position.clone(), q = r.quaternion.clone(), s0 = r.scale.x, CARD = sizeOf(u), top = V3(p.x, 2.1, p.z); c.busy++; c.body.castShadow = true;
    await V.tween(.2, k => { r.position.lerpVectors(a, top, k); r.quaternion.slerpQuaternions(q, FLAT(), k); r.scale.setScalar(s0 + (CARD + .14 - s0) * k); }); await V.tween(.13, k => { r.position.lerpVectors(top, p, k); r.scale.setScalar(CARD + .14 - .14 * k); }, V.ease.in); c.busy--; c.k = 12; c.place(p, FLAT(), CARD, true);
    const w = DEFS[e.e.id].cost; Sound.place(w); V.dust(home(u), .9 + w * .07); V.motes(home(u), nat(e.e.id), 10 + w * 2, { pow: 2.2 + w * .15, r: .95, rim: true }); V.seal(home(u), nat(e.e.id), 2.3 + w * .08, .7); V.shake(.01 + w * .004); await wait(.16);
  },
  async equip(e) { const c = shown?.c, u = ent(e.uid); shown = null; if (!c || !u) return; c.place(home(u).setY(.7), FLAT(), sizeOf(u) * .88); await wait(.26); Sound.play('equip'); V.seal(home(u), nat(e.c.id), 2.8, .7); await melt(c, e.c.id, .36, [0, -.05, -.8]); },
  async trigger(e) { const u = ent(e.uid); by = u?.kind === 'hero' ? e.uid : null; if (!u) return; castFrom = null; Sound.play('trigger'); if (e.w === 'hero') num(home(u), DEFS[u.id].name, 'info'); V.ring(home(u), Relief.MAT[nat(u.id)].fx[0], 1.7, .5); V.motes(home(u), nat(u.id), 10, { r: .95, rim: true, pow: .8 }); await wait(.14); },
  async cover(e) { const u = ent(e.uid); if (!u) return; num(home(u), '보석 대신 받음', 'info'); Sound.play('ward'); V.dome(V.gems[e.p].position, 'a'); await V.streak(V.gems[e.p].position, home(u), 'a', { dur: .22 }); },
  async evolve(e) { await evolve(e); },
  /** 진화 조건을 채웠지만 제자리가 아니라 기다린다 */
  async ready(e) { const u = ent(e.uid); if (!u) return; num(home(u), '진화 준비', 'info'); V.ring(home(u), '#ffdf9a', 1.8, .5); await wait(.2); },
  /** 유닛이 바람을 타고 주인의 패 쪽으로 떠오른다. 이어서 오는 hand 사건이 패에 카드를 넣는다. */
  async recall(e) { const u = ent(e.uid); if (!u) return; gone(e.uid); const c = u.c, r = c.root, a = r.position.clone(), b = V3(0, 1.2, u.p ? -2 : 2); c.busy++; Sound.play('recall'); V.wait(.2).then(() => V.fadeCard(c, .42, [0, u.p === ME ? -.5 : .5, -.35])); V.motes(a, nat(u.id), 30, { r: .6, pow: .7, up: 2.4, swirl: 2.2 }); num(a, '패로', 'info'); await V.tween(.36, k => { r.position.lerpVectors(a, b, k); r.position.y += Math.sin(k * Math.PI) * 1.1; }, V.ease.io); await wait(.24); c.busy--; V.removeCard(c); },
  async mind(e) { hud(); const at = V.groundAt(R.dial[0], R.dial[1] + (e.p ? -1 : 1) * innerHeight * .16); num(at, `정신 +${e.n}`, 'good'); Sound.play('mind'); V.spark(at, { kind: 4, color: ['#9fe3ff', '#f2fbff'], n: 14, r: .4, pow: .5, up: 1.6, grav: 0, life: .8, size: .18 }); await wait(.25); },
  async die(e) { const u = ent(e.uid); if (!u) return; const p = home(u); Sound.play(u.kind === 'hero' ? 'hero_fall' : 'unit_die'); if (u.kind === 'hero') { u.e.dead = true; refresh(e.e); V.burst(p, 26, Relief.MAT[nat(u.id)].metal, 3, 1.1); V.dust(p, 1.3); num(p, '쓰러짐', 'info'); V.shake(.04); await wait(.4); for (const a of arrows.filter(a => a.from === e.uid)) a.shatter(); arrows = arrows.filter(a => a.from !== e.uid); if (u.lane >= 0) { u.lane = -1; ahead.delete(e.uid); u.c.place(home(u), FLAT(), sizeOf(u)); } routes(); return; } gone(e.uid); V.dust(p, .8); Sound.play('burn', { db: -5 }); await scorch(u.c); },
  async declare(e, evs) { by = null; plan = []; clearArrows(); for (const k of [...ahead]) if (!e.list.some(x => x.a === k)) stand(k, false); for (const x of e.list) { stand(x.a, true); addArrow(x.a, x.t); Sound.play('aim'); await wait(.12); } const g = gen; await wait(.2); if (g !== gen || !reads(e.p) || !evs.some(x => x.t === 'clash')) return; /* 되받을 수단이 없어 곧바로 이어지는 공격은 무엇이 나를 치는지 볼 틈을 준다 */ caption('막을 유닛도 낼 주문도 없어요'); await wait(.95); if (g === gen) caption(''); },
  async guard(e) { guards = []; stand(e.g, true); if (!arrows.some(a => a.guard && a.from === e.g)) addArrow(e.g, e.a, { guard: true }); Sound.play('aim'); await wait(.2); },
  async fizzle(e) { arrows = arrows.filter(a => a.from !== e.uid || (a.shatter(), false)); stand(e.uid, false); },
  async win(e) {
    if (e.why === 'gem') { const g = V.gems[1 - e.p], p = g.position.clone(); g.visible = false; V.shake(.09); Sound.play('gem_break'); V.burst(p, 90, g.userData.c, 5, 1.7); V.spark(p, { kind: 3, color: [g.userData.c, '#ffffff'], n: 120, pow: 5, up: 3.4, life: 1.8, size: .26 }); V.ring(p, g.userData.c, 6, .8); await wait(1); }
    Sound.play(e.p === 0 ? 'win' : 'lose'); V.dim(1); await wait(.3); result(e);
  },
};
let shown = null, opening = null; const stack = new Map();
const TOGETHER = new Set(['dmg', 'buff', 'heal', 'kw', 'handBuff', 'block', 'hand', 'stat', 'gem']);
const clash = async (ev, list) => {
  const guard = ev.t === 'guardHit', as = (guard ? [ev.g] : ev.as).map(ent).filter(Boolean), t = guard ? ev.a : ev.tg, tp = posOf(t); castFrom = by = null; const hits = list.filter(e => ['dmg', 'block', 'gem', 'cover'].includes(e.t)), rest = list.filter(e => !hits.includes(e)), heavy = Math.min(.03, hits.reduce((a, e) => a + (e.n || 0), 0) * .002); let done = Promise.resolve(), hit = false;
  if (guard) clearArrows1(ev.g, true);
  const boom = () => { if (hit) return; hit = true; if (!guard) for (const a of as) clearArrows1(a.uid); const mid = tp.clone(); V.dust(mid, 1.3); if (ev.crit) { Sound.play('crit'); V.slash(mid, .4, 'a', 2); wait(.13).then(() => V.slash(mid, 2, 'a', 2)); } done = Promise.all(hits.map((e, i) => wait(i * .06).then(() => e.t === 'cover' ? PLAY.cover(e) : HIT[e.t](e, as.some(a => a.uid === e.uid) ? 'soft' : true)))); };
  const side = i => V3(Math.max(-6.1, Math.min(5.6, tp.x + (i - (as.length - 1) / 2) * 1.3)), tp.y, tp.z); /* 함께 치는 카드는 나란히 달려들어 서로의 숫자를 가리지 않는다 */
  await Promise.all(as.map((a, i) => wait(i * .05).then(() => lunge(a, side(i), boom, heavy)))); await done; await play(rest);
};
const clearArrows1 = (from, brk) => { arrows = arrows.filter(a => { if (a.from !== from) return true; brk ? a.shatter() : a.remove(); return false; }); routes(); };
const play = async evs => {
  const g = gen; for (let i = 0; i < evs.length; i++) {
    if (g !== gen) return; const e = evs[i];
    if (e.t === 'clash' || e.t === 'guardHit') { let j = i + 1; while (j < evs.length && evs[j].t !== 'clashEnd') j++; await clash(e, evs.slice(i + 1, j)); i = j; continue; }
    if (TOGETHER.has(e.t)) { let j = i; while (j + 1 < evs.length && evs[j + 1].t === e.t) j++; const seen = {}; await Promise.all(evs.slice(i, j + 1).map((x, k) => { const u = x.uid ?? x.p, d = Math.max(k * .07, seen[u] ?? 0); seen[u] = d + (e.t === 'dmg' ? .22 : .16); return wait(d).then(() => HIT[x.t](x)); })); i = j; continue; }
    await PLAY[e.t]?.(e, evs.slice(i + 1));
  }
};

/* ---------- 진행 ---------- */
/** 되돌리기에 쓸 지난 상태. 그때까지의 기록도 함께 둔다 */
const keep = x => { past.push({ s: x, log: Chronicle.copy(log) }); if (past.length > 40) past.shift(); };
const record = evs => { Chronicle.read(log, evs, { seen: B.peek || B.both }); logDraw(); };
const apply = async (p, a) => {
  if (!mine()) return false; /* 처리하는 동안 다시 눌러도 명령은 한 번만 간다 */ const before = E.clone(s); before.quiet = false;
  try { E.act(s, p, a); } catch (e) { Sound.play('denied'); note(e.message); hud(); return false; }
  if (p === 0) learn(a); keep(before); const was = a.type === 'hero' && [plan.map(x => x.a), guards.map(x => ({ ...x }))], g = gen; if (was) for (const x of was[1]) { clearArrows1(x.g); stand(x.g, false); } await flow();
  if (was && g === gen && mine()) { if (s.phase === 'main') for (const e of E.attackers(s, p)) if (was[0].includes(e.uid)) setPlan(e.uid, true, true); if (s.phase === 'response') for (const x of was[1]) if (E.guards(s, p).some(e => e.uid === x.g)) setGuard(x.g, x.a, true); } /* 자리를 옮겨도 이미 고른 공격과 수비는 그대로 둔다 */ return true;
};
B.apply = apply;
/** 내 영웅이 방금 자란 만큼을 한 줄로 알린다. 늘 떠 있는 표시는 두지 않는다 */
let grown = new Map(); const grew = quiet => { const L = []; for (const h of s.P[0].heroes) { const n = h.evolved || h.dead ? 0 : Math.min(h.cnt, tune[DEFS[h.id].need]); if (!quiet && n > (grown.get(h.uid) || 0)) L.push(`${DEFS[h.id].name} 진화 ${n}/${tune[DEFS[h.id].need]}`); grown.set(h.uid, n); } if (L.length) note(L.join(', '), 1.6, false); };
const flow = async () => {
  const g = gen; B.busy = true; paused = rest = false; let foe = false; sel = null; plan = []; caption(''); hud();
  for (;;) {
    const evs = s.ev.splice(0); for (const e of evs) if (e.t === undefined) throw new Error('이름 없는 사건'); await play(evs); if (g !== gen) return; record(evs); castFrom = null; if (s.phase !== 'response' && s.winner === null) { clearArrows(); ahead.clear(); } guards = []; acting = false; by = null; sync(); grew();
    if (s.winner !== null) return; const ai = B.auto || (s.turn === 1 && !B.both); if (!ai) break;
    hud(); await wait(s.phase === 'response' ? .35 : .5); if (g !== gen) return; const a = aiAct(s, s.turn, level); keep(Object.assign(E.clone(s), { quiet: false })); acting = foe = s.turn === 1; E.act(s, s.turn, a); if (a.type === 'pass' && s.phase === 'main') note('상대가 넘겼어요', 1.1, false);
  }
  B.busy = false; if (paused) { paused = false; rest = true; wait(.4).then(() => { if (g === gen && rest) { rest = false; hud(); } }); } if (foe && !B.auto) { Sound.play('my_turn'); V.ring(V.dial.position, ME, R.dialW / V.px(V.depth()) * .62, .7); } hud();
  if (s.phase === 'choice') { const t = await ask(s.P[1 - who()].field.map(e => e.uid), '제거할 적 유닛을 고르세요', { must: true, from: s.P[who()].heroes.find(h => h.id === 'admiral')?.uid, why: { how: 'smite' } }); if (t && g === gen) await apply(who(), { type: 'choose', target: t }); }
  else if (s.phase === 'response') caption(s.atk.stack.at(-1)?.p === 1 - who() ? `상대가 주문으로 대응했어요: ${DEFS[s.atk.stack.at(-1).c.id].name}. 되받거나 넘기세요` : s.atk.guards.length && s.atk.p === who() ? '상대가 막았어요. 주문으로 대응하거나 넘기세요' : E.guards(s, who()).length ? '귀퉁이가 켜진 유닛을 공격자에게 끌어 막으세요' : E.heroMoves(s, who()).length ? E.lead(s, who()) ? '영웅의 자리를 바꿔 막거나 넘기세요' : '영웅을 칸에 끌어 놓아 막거나 넘기세요' : '주문으로 대응할 수 있어요');
};
B.step = flow;
PLAY.smite = async e => { const u = ent(e.uid); if (!u) return; Sound.play('sp_bolt'); V.seal(home(u), 'b', 3, .8); V.bolt(home(u).add(V3(.3, 5.5, -.6)), home(u), 'b'); V.shake(.05); await wait(.3); };
PLAY.free = async () => { Sound.play('buff_up'); V.spark(V.gems[s.turn === 0 ? 0 : 1].position, { kind: 0, color: ['#9ff0dc', '#ffffff'], n: 18, pow: 1.4, life: .7 }); hud(); };

/* ---------- 고르기 ---------- */
let asking = null;
/** 대상 하나를 고르게 한다. 취소하면 null */
const ask = (ids, text, o = {}) => new Promise(ok => { asking = { ids, color: o.color || (o.good ? GOOD : FOE), must: o.must, from: o.from, why: o.why, act: o.act, put: o.put, lanes: o.lanes, ok: v => { asking.arrow?.remove(); asking = null; caption(''); hud(); ok(v); } }; caption(text); hud(); });
B.leave = () => { if (hover) { hover = null; for (const p of [0, 1]) fan(p); lights(); } };
/** 되돌아가기(ESC, 손가락이 끊김, 취소). 묻는 중이면 그만두고, 끄는 중이면 제자리로, 아니면 마지막에 고른 공격이나 수비를 하나 거둔다. 상태는 건드리지 않는다 */
B.cancel = (soft) => {
  if (asking) { if (!soft && !asking.must) asking.ok(null); else drag = null; return; }
  if (drag) { drag.arrow?.remove(); const u = drag.seats && drag.u; drag = null; sel = null; if (u) putBack(u); if (s && H) { for (const p of [0, 1]) fan(p); hud(); } return; }
  if (soft || !mine()) return; const x = plan.at(-1), y = guards.at(-1); if (x) setPlan(x.a, false); else if (y) setGuard(y.g, null); else return; Sound.play('ui_tap');
};
/** 고른 공격이나 수비를 한꺼번에 거둔다 */
const takeBack = () => { if (!mine() || asking) return; Sound.play('ui_tap'); for (const x of [...plan]) setPlan(x.a, false); for (const x of [...guards]) setGuard(x.g, null); };
/** 카드를 낸다. 끌어다 놓은 곳(drop)에서 알 수 있는 것은 묻지 않는다. */
const useCard = async (h, drop, lane) => {
  const p = h.p, c = h.d, d = DEFS[c.id], no = t => { Sound.play('denied'); note(t); sel = null; fan(p); hud(); };
  if (!mine() || p !== who()) return no(B.busy ? '효과를 처리하는 중이에요' : '지금은 낼 수 없어요'); const why = S.whyCard(s, p, c); if (why || !E.playable(s, p, c)) return no(why || '지금은 낼 수 없어요');
  sel = h; fan(p); let modes = E.modes(s, p, c), mode = modes[0], F = s.P[p].field, a = { type: 'play', uid: c.uid }; const stop = () => { sel = null; fan(p); hud(); };
  if (modes.length > 1) { mode = await new Promise(ok => A.sheet(d.name, '', el('p', {}, '어떻게 낼까요?'), btn('소환하기', () => { ok('summon'); A.closeSheet(); }), btn('장착하기', () => { ok('equip'); A.closeSheet(); }), btn('취소', () => { A.closeSheet(); ok(null); }, '.dark')), A.onSheet(() => ok(null))); if (!mode) return stop(); } a.mode = mode;
  if (mode === 'summon' && !E.room(s, p)) { a.replace = drop && F.some(u => u.uid === drop) ? drop : await ask(F.map(u => u.uid), '유닛 줄이 가득 찼어요. 제거할 유닛을 고르세요', { from: h, why: { how: 'replace' } }); if (!a.replace) return stop(); a.lane = F.find(u => u.uid === a.replace).lane; }
  else if (mode === 'summon') { a.lane = lane ?? await ask([], '세울 칸을 고르세요', { from: h, lanes: E.freeLanes(s, p) }); if (a.lane === null) return stop(); }
  const T = E.targets(s, p, c, mode)?.filter(t => t !== a.replace); if (T?.length) { const good = mode === 'equip' || d.target?.startsWith('ally'); a.target = mode !== 'summon' && T.includes(drop) ? drop : await ask(T, `${d.name}: ${good ? '아군' : '적'} 하나를 고르세요`, { good, from: h, why: { how: 'card', want: d.target }, act: { ...a }, put: x => ({ ...a, target: x }) }); if (!a.target) return stop(); }
  if (s.phase === 'response') a = { type: 'respond', uid: c.uid, target: a.target, guards: guards.map(g => ({ ...g })) }; if (drag) drag = null; await apply(p, a);
};
/** 이번 공격에 나설 카드를 켜고 끈다. 누구를 치는지는 맞은편이 정한다 */
const setPlan = (a, on, quiet) => { plan = plan.filter(x => x.a !== a); clearArrows1(a); stand(a, on); if (on) { const t = across(a); plan.push({ a, t }); addArrow(a, t); if (!quiet) Sound.play('aim'); } hud(); };
/** 끌던 영웅을 제자리에 내려놓는다 */
const putBack = u => { u.c.place(home(u), FLAT(), sizeOf(u)); };
/** 영웅 u를 p의 lane 자리로. 갈 수 없으면 까닭을 알린다 */
const moveHero = (u, lane) => { const p = who(); if (E.heroMoves(s, p).some(m => m.uid === u.uid && m.lane === lane)) return apply(p, { type: 'hero', uid: u.uid, lane }); putBack(u); hud(); };
const setGuard = (g, a, quiet) => { guards = guards.filter(x => x.g !== g); clearArrows1(g); stand(g, !!a); if (a) { guards.push({ g, a }); addArrow(g, a, { guard: true }); if (!quiet) Sound.play('aim'); } hud(); };
/** 쉬되, 화면을 누르면 바로 넘어간다 */
const nap = t => new Promise(ok => { skip = ok; wait(t).then(ok); }).then(() => { skip = null; });
/** 손패 바꾸기: 고른 카드가 들려 덱으로 돌아가고, 빈자리로 새 카드가 날아와 뒤집힌다. 남긴 카드는 움직이지 않는다 */
const swap = async () => {
  const g = gen, uids = [...marks], L = H[0], tip = () => V.decks[0].tip(), over = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), Math.PI), down = V.lieQ().multiply(over); if (!uids.length) Sound.play('commit');
  B.busy = swapping = true; caption(''); drag = null; hud(); E.act(s, 0, { type: 'mulligan', uids }); if (!s.mull[1]) E.act(s, 1, aiAct(s, 1, level));
  const ev = s.ev.splice(0), drawn = new Set(ev.filter(e => e.t === 'hand').map(e => e.c.uid)), kept = [0, 1].map(p => s.P[p].hand.filter(c => !drawn.has(c.uid))); /* 1라운드에 뽑은 카드는 사건으로 보여 준다 */
  if (uids.length) {
    const holes = uids.map(id => L.findIndex(h => h.uid === id)).sort((a, b) => a - b), fresh = kept[0].filter(c => !L.some(h => h.uid === c.uid)); marks = new Set();
    await Promise.all(holes.map(async (i, n) => { const c = L[i].c, r = c.root; c.busy++; await wait(n * .07); if (g !== gen) return; Sound.play('card_out'); c.set({ mark: '' }); c.mark(null); const a = r.position.clone(), q = r.quaternion.clone(), z = r.scale.x, b = tip(), top = a.clone().add(V3(0, .5, .1)); await V.tween(.1, k => r.position.lerpVectors(a, top, k)); await V.tween(.24, k => { r.position.lerpVectors(top, b, k); r.position.y += Math.sin(k * Math.PI) * .6; r.quaternion.slerpQuaternions(q, down, Math.min(1, k * 1.3)); r.scale.setScalar(z + (R.deck - z) * k); }, V.ease.in); if (g === gen) V.removeCard(c); }));
    if (g !== gen) return; await wait(.12); if (g !== gen) return;
    const put = holes.map((i, n) => { const h = addCard(0, fresh[n], tip()); L.pop(); L[i] = h; h.c.root.quaternion.copy(down); h.c.busy++; return h; }); fan(0);
    await Promise.all(put.map(async (h, n) => { await wait(n * .1); if (g !== gen) return; Sound.play('card_draw', { lead: .32 }); const c = h.c, r = c.root, a = tip(); await V.tween(.36, k => { const m = Math.min(1, k / .8), t = Math.max(0, (k - .42) / .58); r.position.lerpVectors(a, c.to.p, m * (2 - m)); r.position.y += Math.sin(m * Math.PI) * .5; r.quaternion.copy(down).slerp(c.to.q.clone().multiply(over), Math.min(1, k / .4)); if (t) r.quaternion.copy(c.to.q).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), Math.PI * (1 - t))); r.scale.setScalar(R.deck + (c.to.s - R.deck) * m); }, V.ease.lin); if (g !== gen) return; c.busy--; c.mark('ready', PICK); }));
    if (g !== gen) return; caption('새로 받은 카드예요. 누르면 바로 시작해요'); await nap(.6 + .15 * put.length); if (g !== gen) return;
  }
  marks = null; swapping = false; V.veil(0, -9.4); caption(''); layout();
  for (const h of [...H[1]]) if (!kept[1].some(c => c.uid === h.uid)) { dropHand(h.uid); V.removeCard(h.c); } for (const c of kept[1]) if (!H[1].some(h => h.uid === c.uid)) addCard(1, c, V.decks[1].tip());
  L.sort((a, b) => kept[0].findIndex(c => c.uid === a.uid) - kept[0].findIndex(c => c.uid === b.uid)); Sound.play('hand_gather'); for (const p of [0, 1]) fan(p); hud(); await wait(.6); if (g !== gen) return; s.ev = ev; await flow();
};
let touchAt = 0, litAt = 0; addEventListener('pointerdown', () => { touchAt = performance.now(); }, true);
const press = async e => {
  if (e?.detail && touchAt < litAt) return; /* 단추가 켜지기 전에 댄 손가락은 버린다 */ if (pending) { Sound.play('ui_next'); release(); hud(); return; } if (swapping) return skip?.();
  if (asking) { if (!asking.must) asking.ok(null); return; } if (s.phase === 'mulligan' && marks) return swap();
  if (!mine()) return; Sound.play(plan.length || guards.length ? 'commit' : 'ui_pass'); const p = who(); if (s.phase === 'response') return apply(p, { type: 'respond', guards: guards.map(g => ({ ...g })) }); return apply(p, plan.length ? { type: 'attack', list: plan.map(x => ({ a: x.a })) } : { type: 'pass' });
};

/* ---------- 손가락 ---------- */
const pick = e => { if (pending && V.hit(e.clientX, e.clientY, [pending.c.mesh])) return { r: pending.id }; if (!asking) { const m = marks ? V.hit(e.clientX, e.clientY, H[0].map(h => h.c.mesh))?.userData.card.hand : handAt(e.clientX, e.clientY) || (hover && V.hit(e.clientX, e.clientY, [hover.c.mesh]) ? hover : null); if (m) return { h: m }; const k = [...stack.values()].find(x => V.hit(e.clientX, e.clientY, [x.c.mesh])); if (k) return { r: k.id }; } const q = V.hit(e.clientX, e.clientY, [...U.values()].map(u => u.c.mesh)); if (q) return { u: q.userData.card.ent }; for (const p of [0, 1]) if (Math.hypot(e.clientX - R.gem[p][0], e.clientY - R.gem[p][1]) < Math.max(34, R.gem[p][2] * 1.6)) return { g: E.gemOf(p) }; return {}; };
let holdT = 0;
/** 상세 화면을 닫은 뒤의 막. 카드 교체 중이면 교체 화면의 막으로 되돌린다 */
B.unveil = () => marks ? V.veil(.86, -9.4) : V.veil(0);
const idOf = t => t.u?.uid ?? t.g ?? null;
B.down = e => {
  if (!B.on || !R.gem) return; if (swapping) return void skip?.(); const t = pick(e); drag = { ...t, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), touch: e.pointerType === 'touch' }; hover = null;
  if (marks && t.h) { const h = t.h, read = () => { drag = null; const on = marks.has(h.uid); A.detail(h.d.id, { live: { cost: E.cost(s, 0, h.d) }, acts: [[on ? '그대로 두기' : '이 카드 교체하기', () => { on ? marks.delete(h.uid) : marks.add(h.uid); A.closeDetail(); fan(0); hud(); }]] }); }; clearTimeout(holdT); if (e.button === 2) return void read(); holdT = setTimeout(() => { if (marks && drag?.h === h && Math.hypot(drag.x - drag.x0, drag.y - drag.y0) < 12) read(); }, 420); return; } /* 교체 화면: 짧게 누르면 고르고, 길게 누르면 읽기만 한다 */
  clearTimeout(holdT); if (asking) { drag.ask = true; aimAt(e); return; } if (t.u) { const u = t.u, read = () => { drag = null; inspect(u); }; if (e.button === 2) return void read(); holdT = setTimeout(() => { if (drag?.u === u && !drag.moved) read(); }, 420); } /* 판의 카드: 길게 누르면 언제나 자세히 읽는다 */ if (t.h && !marks && !B.busy) { fan(t.h.p); lights(); }
};
/** 손끝 아래의 유닛이나 보석. 손패 카드 뒤에 가려진 것도 찾는다 */
const under = e => { const q = V.hit(e.clientX, e.clientY, [...U.values()].map(u => u.c.mesh)); if (q) return q.userData.card.ent.uid; for (const p of [0, 1]) if (Math.hypot(e.clientX - R.gem[p][0], e.clientY - R.gem[p][1]) < Math.max(34, R.gem[p][2] * 1.6)) return E.gemOf(p); return null; };
/** 고르는 동안의 연결선. 고를 수 있는 것 위에서는 그 변에 딱 붙는다 */
const lead = (o, from, e, kind) => { const id = under(e), t = aiming(), on = t?.ids.includes(id) ? id : null, a = typeof from === 'number' ? leave(from) : from.clone(); o.arrow ??= V.arrow(sideOf(from), kind); if (typeof from !== 'number') a.y = Math.min(a.y, .6); const to = on !== null ? land(on) : V.ground(e.clientX, e.clientY); if (on === null) to.y = .2; o.arrow.set(a, to, kind === 'bar'); if (o.over !== on) { o.over = on; foresee(); } };
const aimAt = e => { if (!asking) return; const f = asking.from, a = f?.c ? f.c.root.position : f; if (a === undefined || a === null) return; lead(asking, a, e); };
B.move = e => {
  if (asking) { aimAt(e); return; } if (marks) { if (drag) { drag.x = e.clientX; drag.y = e.clientY; } return; }
  if (!drag) { if (e.pointerType !== 'mouse' || !s) return; const h = handAt(e.clientX, e.clientY); if (h !== hover) { hover = h; for (const p of [0, 1]) fan(p); if (h) Sound.play('card_touch'); lights(); } return; }
  // 손가락을 댄 채 옆으로 훑으면 이웃 카드를 차례로 본다
  if (drag.h && drag.touch && !drag.moved && Math.abs(e.clientY - drag.y0) < innerHeight * .075) { drag.x = e.clientX; drag.y = e.clientY; const h = handAt(e.clientX, innerHeight - 4); if (h && h !== drag.h && h.p === drag.h.p) { drag.h = h; drag.slid = true; Sound.play('card_touch'); fan(h.p); lights(); } return; }
  const far = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0); drag.sway = Math.max(-.14, Math.min(.14, (drag.x - e.clientX) * .012 + (drag.sway || 0) * .7)); drag.x = e.clientX; drag.y = e.clientY; if (far > 10 && !drag.moved) { drag.moved = true; if (!marks) clearTimeout(holdT); $('#tip').classList.remove('on'); if (drag.h) fan(drag.h.p); } if (!drag.moved) return;
  if (drag.h) {
    const h = drag.h, d = DEFS[h.d.id], aim = d.type === 'spell' && d.target && (drag.y0 - e.clientY) * (h.p ? -1 : 1) > 40 && mine() && h.p === who() && E.playable(s, h.p, h.d); drag.lift = !aim;
    if (aim !== !!drag.aim) { drag.aim = aim ? { ids: E.targets(s, h.p, h.d, 'spell'), color: d.target.startsWith('ally') ? GOOD : FOE, from: h.uid } : null; if (!aim) { drag.arrow?.remove(); drag.arrow = null; drag.over = null; foresee(); } lights(); } if (aim) lead(drag, h.c.root.position, e); fan(h.p); return;
  }
  if (drag.u && mine() && !drag.dud) {
    const p = who(), g = s.phase === 'response', me = (g ? E.guards(s, p) : E.attackers(s, p)).find(x => x.uid === drag.u.uid), u = drag.u;
    if (u.kind === 'hero' && !drag.act) { const go = E.heroMoves(s, p).filter(m => m.uid === u.uid), at = seatAt(e.clientX, e.clientY, p), q = V.ground(e.clientX, e.clientY), up = (q.z - R.z[p]) * (p ? 1 : -1), away = me && up > Math.abs(R.z[p]) + .1 && up > Math.abs(q.x - seatOf(u).x); /* 적진까지 곧게 끌면 자리 옮기기가 아니라 공격이다. 옆으로 더 많이 움직였으면 칸 옮기기로 본다 */
      if (go.length && !away) { drag.seats ??= go.map(m => m.lane); const m = go.find(m => m.lane === at), r = u.c.root; if (drag.to !== (m?.lane ?? null)) { drag.to = m?.lane ?? null; if (m) Sound.play('card_touch'); paint(m ? S.moveText(s, m) : stay || guess); foresee(); } q.y = .95; u.c.place(q, FLAT(), sizeOf(u) * 1.04); r.renderOrder = 3; return; }
      if (drag.seats) { drag.seats = null; drag.to = null; putBack(u); paint(stay || guess); foresee(); } }
    if (!me) { drag.dud = true; if (drag.u.p === p) { Sound.play('denied'); { const x = E.find(s, drag.u.uid); note(x.kind === 'hero' && !g ? S.whyMove(s, p, x) || S.whyAct(s, p, x) : S.whyAct(s, p, x)); } } return; }
    if (!drag.act) { drag.act = g ? 'guard' : 'attack'; drag.aim = { ids: g ? s.atk.list.map(x => x.a) : [across(me.uid)], color: FOE, from: me.uid }; lights(); } lead(drag, me.uid, e, g ? 'bar' : 'spear');
  }
};
B.up = e => {
  const d = drag; drag = null; clearTimeout(holdT); if (!d || !B.on) return; if (s) guide(); d.arrow?.remove(); const t = pick(e); if (s && d.aim) lights();
  if (asking?.lanes) { const i = seatAt(e.clientX, e.clientY, who()); if (asking.lanes.includes(i)) asking.ok(i); else if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 12) { if (i === null) asking.ok(null); else { Sound.play('denied'); note('밝은 빈칸을 골라 주세요', 1.4); } } return; }
  if (asking) { const id = idOf(t); if (asking.ids.includes(id)) asking.ok(id); else if (!asking.must && id === null && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 12) asking.ok(null); else { Sound.play('denied'); note(id !== null && asking.why ? S.whyTarget(s, id, { p: who(), ...asking.why }) || '지금은 고를 수 없어요' : '표시된 카드를 골라 주세요', 1.4); } return; }
  if (marks) { const h = d.h; if (h?.p === 0) { marks.has(h.uid) ? marks.delete(h.uid) : marks.add(h.uid); Sound.play('card_touch'); fan(0); hud(); } return; }
  if (d.r) { if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 12) A.detail(d.r); return; }
  if (d.h) {
    const h = d.h; if (d.moved) { const away = (d.y0 - e.clientY) * (h.p ? -1 : 1) > Math.max(56, innerHeight * .13); if (away) { const T = s && mine() && DEFS[h.d.id].type === 'spell' && DEFS[h.d.id].target, q = { ...e, clientX: e.clientX, clientY: e.clientY }, m = V.hit(q.clientX, q.clientY, [...U.values()].map(u => u.c.mesh)), id = m?.userData.card.ent.uid; if (T && d.aim && !E.targets(s, h.p, h.d, 'spell').includes(id)) { const g = under(e); if (g !== null) { Sound.play('denied'); note(S.whyTarget(s, g, { p: h.p, how: 'card', want: T })); } sel = null; fan(h.p); hud(); return; } if (s && mine() && DEFS[h.d.id].type === 'unit' && !past0(e.clientY, h.p) && !(E.modes(s, h.p, h.d).includes('equip') && E.targets(s, h.p, h.d, 'equip').includes(id))) { fan(h.p); lights(); hud(); if (E.playable(s, h.p, h.d)) note('유닛 줄까지 끌어 놓으면 소환해요', 1.6); return; } useCard(h, id, s && mine() && DEFS[h.d.id].type === 'unit' && E.room(s, h.p) ? laneNear(e.clientX, e.clientY, h.p, E.freeLanes(s, h.p)) : undefined); return; } fan(h.p); hud(); return; }
    if (d.slid) { fan(h.p); lights(); return; } fan(h.p); const can = mine() && h.p === who() && E.playable(s, h.p, h.d); A.detail(h.d.id, { live: { cost: E.cost(s, h.p, h.d), atk: (DEFS[h.d.id].atk ?? 0) + h.d.a, hp: (DEFS[h.d.id].hp ?? 0) + h.d.h, max: (DEFS[h.d.id].hp ?? 0) + h.d.h }, notes: can || h.p ? [] : [S.whyCard(before(), h.p, h.d)].filter(Boolean), acts: can ? [['내기', () => { A.closeDetail(); useCard(h); }]] : [] }); return;
  }
  if (d.seats) { paint(stay || guess); if (!mine() || d.to == null) { putBack(d.u); hud(); return; } return void moveHero(d.u, d.to); }
  if (d.act === 'attack') { if (!mine()) return hud(); const p = who(), q = V.ground(e.clientX, e.clientY); setPlan(d.u.uid, (q.z - R.z[p]) * (p ? 1 : -1) > R.size[0] * .6); return; } /* 앞으로 끌면 나서고, 유닛 줄이나 손 쪽으로 되끌면 그만둔다 */
  if (d.act) {
    const id = idOf(t), p = who(), g = d.act === 'guard', ok = mine() && d.aim.ids.includes(id); if (!mine()) return hud(); if (id !== null && id !== d.u.uid && !ok) { Sound.play('denied'); note(S.whyTarget(s, id, { p, how: d.act }) || '지금은 고를 수 없어요'); hud(); return; } /* 엉뚱한 곳에 놓으면 고른 것은 그대로 둔다 */
    setGuard(d.u.uid, ok ? id : null); return;
  }
  if (d.u && !d.moved) { const u = d.u; if (mine() && s.phase === 'main' && E.attackers(s, who()).some(x => x.uid === u.uid)) return setPlan(u.uid, !plan.some(x => x.a === u.uid)); inspect(u); } /* 싸울 수 있는 카드는 짧게 누르면 바로 나선다 */
};
/** 판의 카드를 들여다본다. 지금 할 수 있는 일은 단추로도 준다 */
const inspect = u => {
  const p = who(), acts = [], close = f => async () => { A.closeDetail(); await f(); }; if (mine() && u.p === p) {
    if (E.attackers(s, p).some(x => x.uid === u.uid)) { const on = plan.some(x => x.a === u.uid); acts.push([on ? '공격 취소' : '공격', close(() => setPlan(u.uid, !on))]); }
    if (E.guards(s, p).some(x => x.uid === u.uid)) acts.push(['막기', close(async () => { const r = await ask(s.atk.list.map(x => x.a), '막을 공격자를 고르세요', { from: u.uid, why: { how: 'guard' } }); if (r !== null) setGuard(u.uid, r); })]);
    const go = E.heroMoves(s, p).filter(m => m.uid === u.uid), out = go.filter(m => m.lane >= 0); if (out.length) acts.push([out[0].swap ? `교체, 정신 ${out[0].cost}` : u.lane >= 0 ? '칸 옮기기' : '앞으로 나서기', close(async () => { const i = await ask([], '영웅이 설 칸을 고르세요', { from: u.uid, lanes: out.map(m => m.lane) }); if (i !== null) await moveHero(u, i); })]); if (go.some(m => m.lane < 0)) acts.push(['뒤로 물러나기', close(() => moveHero(u, -1)), '.dark']);
  }
  const e0 = E.find(before(), u.uid), why = e0 && !acts.length && mine() && u.p === p ? [u.kind === 'hero' && u.lane < 0 ? S.whyMove(s, p, e0) : S.whyAct(s, p, e0)].filter(x => x && !/쓰러진|이미|이번 라운드에 나왔/.test(x)) : [];
  A.detail(u.id, { live: u.e, side: u.kind === 'hero' && !u.e.dead ? !!u.e.lit : null, acts, growth: e0 && S.growth(s, e0), gear: e0?.src.slice(1), stats: e0 && S.stats(e0), notes: e0 ? [...S.notes(s, e0), ...why] : [], why: log.why[u.uid] || [] });
};

/* ---------- 전투 기록: 연출이 끝난 일만 시간순으로. 접어 두었다가 펼친다 ---------- */
const logDraw = () => {
  const n = $('#log'); if (n.hidden) return; const box = n.querySelector('.scroll'), end = box.scrollHeight - box.scrollTop - box.clientHeight < 40, L = []; let last = null;
  if (log.cut) L.push(el('p', {}, '앞의 기록은 지워졌어요')); for (const x of log.lines) { if (x.k === 'round') { L.push(el('h3', {}, x.t)); last = null; continue; } L.push(el('p', { className: (x.p === 0 ? 'mine' : x.p === 1 ? 'foe' : '') + (x.sub ? ' low' : '') }, x.sub && x.p === last ? null : el('b', {}, x.p === 0 ? '나' : x.p === 1 ? '상대' : ''), el('span', {}, x.t))); last = x.p; }
  if (!L.length) L.push(el('p', {}, '아직 일어난 일이 없어요')); box.replaceChildren(...L); if (end || !n._seen) box.scrollTop = box.scrollHeight; n._seen = true;
};
B.log = on => { const n = $('#log'); on ??= n.hidden; n.hidden = !on; $('#log-btn').setAttribute('aria-expanded', on); document.body.classList.toggle('log-on', on); if (on) { n._seen = false; logDraw(); n.querySelector('.x').focus({ preventScroll: true }); } };

/* ---------- 시작과 끝 ---------- */
/** 대전 장소의 풍경을 먼저 보여 준다. 판과 같은 색면을 낮은 자리에서 내다본 모습이다 */
const arrive = async id => {
  const n = $('#arrive'), a = Arena.LIST[id]; let img = null; try { [img] = await Promise.all([Arena.image(id, 'vista'), V.setArena(id)]); img.alt = ''; } catch (e) { console.error(e); }
  n.replaceChildren(...(img ? [img] : []), el('div', {}, el('h2', {}, a.name))); n.classList.add('on');
  await new Promise(k => setTimeout(k, tune.arrive * 1000 / tune.speed));
};
const layout = () => { $('#tags').style.visibility = marks ? 'hidden' : ''; $('#hud').classList.toggle('mull', !!marks); if (!marks && R.gem) tagsAt(); /* 숨어 있던 이름표는 크기를 다시 재야 겹치지 않는다 */ };
B.relayout = () => { layout(); V.fit(); if (s) { for (const u of U.values()) u.c.place(home(u), FLAT(), sizeOf(u), true); for (const p of [0, 1]) fan(p, true); layStack(true); pending?.sit(true); tagsAt(); } };
const clear = () => { gen++; Sound.hush(); release(); $('#hud').classList.remove('hold'); swapping = acting = paused = rest = false; skip?.(); by = opening = null; for (const x of stack.values()) x.arrow?.remove(); clearArrows(); ahead.clear(); asking?.arrow?.remove(); asking = null; for (const u of U?.values() || []) V.removeCard(u.c); for (const L of H || []) for (const h of L) V.removeCard(h.c); for (const c of [...V.cards]) if (c.root.parent === V.battle) V.removeCard(c); stack.clear(); shown = castFrom = sel = drag = marks = hover = null; plan = []; guards = []; fore = []; foreKey = guess = ''; urgent = false; $('#fore').replaceChildren(); U = new Map(); H = [[], []]; $('#nums').replaceChildren(); nums.length = 0; $('#banner').style.opacity = 0; caption(''); V.gems.forEach(g => { g.visible = true; g.userData.hot = false; }); V.dim(0); if (s?.phase === 'mulligan') V.veil(0); };
B.start = async (a, b, lv, seed = Math.random() * 1e9 | 0) => {
  clear(); past = []; log = Chronicle.make(); logDraw(); did = {}; seen = new Set(); decks = [a, b]; level = lv; B.on = true; B.busy = true; B.place = B.arena && Arena.LIST[B.arena] ? B.arena : Arena.pick(DEFS[a.heroes[0]].theme, seed); A.closeSheet(); const g0 = gen; await arrive(B.place); if (g0 !== gen) return; layout(); A.layout(); V.setStage('battle'); $('#hud').hidden = false; $('#hud').classList.remove('over'); setTimeout(() => $('#arrive').classList.remove('on'), 60);
  $('#tags').replaceChildren(...['g0', 'g1'].map((k, i) => tags[k] = el('span', { className: i ? 'life foe' : 'life' })), ...[0, 1].map(p => tags['d' + p] = el('span', { className: 'deck' }, el('b'), el('small', {}, '덱'))), tags.h1 = el('span', { className: 'hand' }, el('b'), el('small', {}, '패'))); $('#main').onclick = press; $('#free').onclick = () => { if (mine()) apply(who(), { type: 'free' }); }; $('#skip').onclick = () => { Sound.play('ui_tap'); A.save.guide = false; A.store(); if (marks) caption('바꿀 카드를 누르세요'); hud(); }; V.ontick = tagsAt; V.dusk(false);
  $('#back').onclick = takeBack; s = E.create({ decks, seed }); log = Chronicle.make(s); grown = new Map(); const g = gen; sync(true); tagsAt(); for (const p of [0, 1]) for (const h of H[p]) { h.c.root.position.copy(V.decks[p].tip()); h.c.root.quaternion.copy(V.lieQ()); h.c.root.scale.setScalar(R.deck); }
  if (B.auto) { E.act(s, 0, aiAct(s, 0, level)); E.act(s, 1, aiAct(s, 1, level)); return flow(); }
  await wait(.35); if (g !== gen) return; marks = new Set(); V.veil(.86, -9.4); layout(); fan(0); caption(A.save.guide ? '비용이 큰 카드를 눌러 바꿔 보세요' : '바꿀 카드를 누르세요. 길게 누르면 자세히 보여요'); B.busy = false; hud();
};
/** 상태를 통째로 바꿔 끼운다. 되돌리기와 상태 불러오기에 쓴다. */
B.load = async (x, L) => { clear(); layout(); s = JSON.parse(JSON.stringify(x)); s.ev = []; V.veil(s.phase === 'mulligan' ? .86 : 0, -9.4); s.quiet = false; log = L || Chronicle.make(s); grew(true); logDraw(); V.dusk(s.round > tune.early_rounds); A.closeSheet(); $('#hud').classList.remove('over'); sync(true); tagsAt(); if (s.phase === 'mulligan') { marks = new Set(); B.busy = false; fan(0); hud(); return; } if (s.atk) { for (const q of s.atk.list) { stand(q.a, true, true); addArrow(q.a, q.t); } for (const q of s.atk.guards) stand(q.g, true, true), addArrow(q.g, q.a, { guard: true }); for (const x of s.atk.stack) putStack(V.addCard(x.c.id, {}), x, true); } await flow(); };
B.undo = () => { let x; do x = past.pop(); while (x && past.length && x.s.turn !== 0); if (x) B.load(x.s, x.log); };
B.refresh = () => { if (B.on && !swapping) { if (pending && !reads(1)) release(); if (B.busy) return hud(); /* 연출하는 중에는 끝난 뒤의 모습으로 건너뛰지 않는다 */ sync(); if (!B.busy) flow(); } };
/** 개발자 모드 조작: 상태를 직접 바꾼 뒤 그 결과를 재생한다 */
B.dev = async fn => { if (!B.on || B.busy || marks) return false; keep(Object.assign(E.clone(s), { quiet: false })); fn(s); await flow(); return true; };
B.surrender = () => { if (!s || s.winner === 0 || $('#hud').classList.contains('over')) return; gen++; Sound.hush(); release(); swapping = false; if (s.winner === null) E.dev.win(s, 1); /* 이 주문으로 이미 진 판이어도 화면은 아직 모르므로 항복으로 끝낸다 */ s.ev = []; clearArrows(); V.dim(1); result({ p: 1, why: 'give' }); };
B.stop = () => { B.log(false); clear(); B.on = false; s = null; V.ontick = null; $('#hud').hidden = true; A.closeSheet(); A.go('lobby'); };
/** 승패: 싸우던 전장의 풍경 앞에 내 두 영웅이 양쪽에서 걸어 들어와 서고, 그 사이에 글이 놓인다. 영웅은 마지막 모습(진화, 수치) 그대로다 */
const result = e => {
  const why = { gem: e.p === 0 ? '상대의 보석을 깼어요' : '내 보석이 깨졌어요', deck: e.p === 0 ? '상대가 덱을 다 뽑았어요' : '덱을 다 뽑았어요', give: '항복했어요', dev: '개발자 모드로 끝냈어요' }[e.why], won = e.p === 0, fell = log.fell?.find(x => x.p !== e.p);
  A.closeDetail(true); B.log(false); V.veil(0); B.busy = true; hover = null; hud(); $('#hud').classList.add('over'); A.sheet(won ? '승리' : '패배', won ? 'result win' : 'result lose', el('p', {}, s.round > 0 ? `${why}. ${s.round}라운드` : `${why}.`), e.why === 'gem' && fell ? el('p.low', {}, `${fell.r}라운드에 ${DEFS[fell.id].name}, 쓰러졌어요`) : null, el('div.after', {}, btn('다시 하기', () => { A.closeSheet(); B.start(...decks, level); }), btn('로비로', () => { A.closeSheet(); B.stop(); }, '.dark')));
  const d = el('div.holes'), at = V.arena.id; $('#sheet').prepend(d);
  s.P[0].heroes.forEach((h, i) => { const c = el('canvas'), k = Math.min(2, devicePixelRatio || 1); c.width = Math.round(innerHeight * .46 * k); c.height = Math.round(c.width * 1.4); c.style.setProperty('--x', i ? 1 : -1); Plate.label(c, h.id, { full: true, evolved: h.evolved }); d.append(c); });
  Arena.image(at, 'vista').then(im => { im.alt = ''; d.prepend(im); }, () => {});
};
}
