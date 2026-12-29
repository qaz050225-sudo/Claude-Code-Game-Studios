// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명을 키워 보석을 깨는 카드 대전이 재미있는가?
// Date: 2026-12-27
// 전투 화면. 룰 엔진이 남긴 사건 목록(s.ev)을 순서대로 연출하고, 손가락 조작을 엔진 행동으로 바꾼다.
{
const B = globalThis.Battle = { on: false, busy: false, peek: false, both: false, auto: false }, E = Engine, V = View, A = App, S = Status, { $, el, btn } = App;
const V3 = (...a) => new THREE.Vector3(...a), FACE = V.faceQ, FOE = '#f0654a', ME = '#6fb6f2', PICK = '#efdcae', GOOD = '#8fcf7f'; // 색은 뜻 하나씩: 상대 것, 내 것, 쓸 수 있음, 내 편을 돕는 대상. 공격과 수비는 색이 아니라 끝 모양(화살촉, 빗장)으로 가른다
const sideOf = id => (typeof id === 'number' ? ent(id)?.p : who()) ? FOE : ME;
let s, level, decks, U, H, piles, gen = 0, plan = [], guards = [], arrows = [], sel = null, drag = null, castFrom = null, marks = null, past = [], log = Chronicle.make();
Object.defineProperty(B, 'state', { get: () => s });
const who = () => B.both && s.phase !== 'mulligan' ? s.turn : 0;                       // 지금 손가락으로 움직이는 쪽
const mine = () => B.on && !B.busy && s.winner === null && s.phase !== 'mulligan' && !B.auto && (s.turn === 0 || B.both);
const nat = id => DEFS[id].nat, wait = t => V.wait(t), ent = u => U.get(u);

/* ---------- 자리 ---------- */
const R = V.R, slotPos = V.slotAt, heroPos = V.heroAt, sizeOf = u => R.size[u.p], FLAT = V.lieQ;
const seatOf = u => u.kind === 'hero' ? heroPos(u.p, u.i) : slotPos(u.p, u.i);
/** 공격이나 수비에 나서서 가운데로 한 걸음 나온 카드 */
const ahead = new Set(), home = u => { const q = seatOf(u); if (ahead.has(u.uid)) { q.z += (u.p ? 1 : -1) * R.step; q.y += R.lift; } return q; };
const stand = (uid, on, snap) => { const u = ent(uid); if (ahead.has(uid) === on) return; on ? ahead.add(uid) : ahead.delete(uid); if (!u) return; if (!u.away) u.c.place(home(u), FLAT(), sizeOf(u), snap); routes(); };
const freeSlot = p => [2, 1, 3, 0, 4].find(i => ![...U.values()].some(u => u.p === p && u.kind === 'unit' && u.i === i)) ?? 2;
const posOf = t => t < 0 ? V.gems[-1 - t].position.clone() : ent(t)?.c.root.position.clone() ?? V3();
const spot = t => t > 0 && ent(t) ? home(ent(t)) : posOf(t); // 움직이는 중이어도 가서 설 자리를 준다
/** 카드나 보석에서 가운데 길을 바라보는 변의 한가운데. 연결선은 여기서 나가고 여기로 들어와 능력치를 가리지 않는다 */
const HALF = R.size[0] * R.half / Math.sin(50 * Math.PI / 180), edge = t => { const q = spot(t), u = ent(t), p = u ? u.p : -1 - t; q.y = .2; q.z = (u ? q.z : R.gemAt[p][1]) + (p ? 1 : -1) * (u ? HALF : .82); if (!u) q.x = R.gemAt[p][0]; return q; };
/** 유닛이 영웅 줄을 지나는 빈칸(영웅 받침 사이). 가는 쪽에 가까운 곳을 고른다 */
const DOOR = [-2, 0, 2].map(i => i * R.gap), door = (x, to) => DOOR.reduce((a, b) => Math.abs(b - x) * 2 + Math.abs(b - to) < Math.abs(a - x) * 2 + Math.abs(a - to) - .01 ? b : a);
/** 연결선은 영웅 받침 사이의 빈칸과 한가운데 길을 따라 꺾여 가서 다른 카드의 그림을 가리지 않는다. 같은 곳을 노리는 선은 한 줄기로 모인다 */
const routes = () => { for (const g of [false, true]) { const L = arrows.filter(a => !!a.guard === g), T = [...new Set(L.map(a => a.to))]; for (const a of L) { const s0 = edge(a.from), e0 = edge(a.to), mid = R.cz + (T.indexOf(a.to) - (T.length - 1) / 2) * .1 + (g ? .05 : 0), P = []; const leg = (q, t, x) => { if (Math.abs(q.z) < 1.2 || t < 0) return [q.x]; const d = door(q.x, x), c = Math.sign(q.z) * (Math.abs(R.hz[0]) + HALF + .07); if (Math.abs(d - q.x) > .1) return [d, V3(q.x, .2, c), V3(d, .2, c)]; return [d]; }, [sx, ...S1] = leg(s0, a.from, e0.x), [ex, ...S2] = leg(e0, a.to, s0.x); P.push(...S1); if (Math.abs(sx - ex) > .05) P.push(V3(sx, .2, mid), V3(ex, .2, mid)); P.push(...S2.reverse()); a.set(s0, e0, P); } } };
/** 판을 떠난 카드. 그 카드에서 나가거나 그 카드를 노리던 선도 함께 거둔다 */
const gone = uid => { U.delete(uid); ahead.delete(uid); const L = arrows.filter(a => a.from === uid || a.to === uid); if (!L.length) return; arrows = arrows.filter(a => !L.includes(a)); for (const a of L) a.from === uid && !a.guard ? a.shatter() : a.remove(); /* 치러 가기 전에 쓰러지면 그 공격선이 끊어진다 */ routes(); };
const info = e => ({ atk: e.atk, hp: Math.max(0, e.hp), max: e.max, kw: e.kw instanceof Array ? e.kw : Object.keys(e.kw), evolved: e.evolved, dead: e.dead, cnt: e.cnt, field: true });
const addEnt = (e, i) => { const u = { uid: e.uid, id: e.id, p: e.p, kind: e.kind, i, e: info(e), c: V.addCard(e.id, info(e)) }; u.c.ent = u; U.set(e.uid, u); u.c.place(home(u), FLAT(), sizeOf(u), true); return u; };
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
  for (const e of live) { const u = ent(e.uid) || addEnt(e, e.kind === 'hero' ? s.P[e.p].heroes.indexOf(e) : freeSlot(e.p)); refresh(e); u.c.set({ mark: S.mark(s, e) }); u.c.busy = 0; u.c.place(home(u), FLAT(), sizeOf(u), snap); }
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
  if (fore.length) foreAt(); for (const p of [0, 1]) { const G = V.project(V.gems[p].localToWorld(V3(0, .12, .1))); place(tags['g' + p], G); place(tags['n' + p], { x: p ? G.x : Math.max(G.x, tags.n0.offsetWidth * .66 + 6), y: R.gem[p][1] + R.gem[p][2] * 1.42 }, p ? .5 : .66); /* 내 표는 왼쪽으로 물려 영웅의 공격력을 가리지 않되 화면 밖으로는 나가지 않는다 */ const d = V.decks[p]; tags['d' + p].firstChild.textContent = d.n; place(tags['d' + p], V.project(V3(d.root.position.x, d.h(), d.root.position.z))); }
  const n = H[1].length; tags.h1.hidden = !n; if (n) { tags.h1.firstChild.textContent = n; place(tags.h1, { x: R.mid, y: handH(1) * .2 });  } seatLights();
  const D = $('#dial'), k = R.dialW / 100; D.style.left = R.dial[0] + 'px'; D.style.setProperty('--d', k + 'px'); const y = Math.max(6, V.project(V3(0, 0, R.cz)).y - $('#main').offsetTop - k * 25), h = D.offsetHeight; D.style.top = y + 'px'; /* 할 일 단추를 싸움 길과 한 줄에 놓는다. 단추 모양이 바뀌어도 기둥 위쪽은 움직이지 않는다 */ for (const q of ['#free', '#back']) { const f = $(q); if (f.hidden) continue; f.style.left = R.dial[0] + 'px'; f.style.top = y + h + 6 + 'px'; const d = tags.d0, u = V.decks[0], v = V.project(V3(u.root.position.x, u.h(), u.root.position.z)); place(d, { x: v.x, y: Math.max(v.y, y + h + 10 + f.offsetHeight + d.offsetHeight / 2) }); /* 작은 화면에서는 단추 아래로 덱 숫자를 내린다 */ }
  $('#caption').style.left = R.mid + 'px'; $('#caption').style.top = Math.max(R.top, $('#caption').offsetHeight + 4) + 'px'; /* 좁은 화면에서도 글이 위로 잘리지 않는다 */ const mid = V.project(V3(0, 0, R.cz)); $('#tip').style.top = mid.y + 'px'; $('#tip').style.left = R.mid + 'px'; $('#tip').style.maxWidth = 2 * (R.dial[0] - R.dialW / 2 - R.mid) - 12 + 'px';
};
/** 정신 칸 열 개. 채운 칸은 지금 쓸 수 있는 정신, 빈 칸은 이번 라운드에 받은 것 가운데 쓴 정신, 금만 있는 칸은 아직 받지 않은 정신. 글자의 지금/최대와 늘 같다 */
const pips = (n, max) => [...Array(tune.mind_max)].map((_, i) => `<path transform="translate(${i * 10})" d="M5 .6L9.2 5L5 9.4L.8 5Z" class="${i < n ? 'on' : i < max ? 'mt' : ''}"/>`).join('');
const nums = [], num = (p, t, cls = '', key, amount = 0) => { const old = key && nums.find(o => o.key === key); if (old) { amount += old.amount; t = `-${amount}`; old.n.remove(); nums.splice(nums.indexOf(old), 1); } /* 한 대상이 잇달아 맞으면 한 숫자로 더해 보여 준다 */ const n = el('b', { className: cls }, t); n.dataset.of = key || ''; const q = V.project(V3(p.x, p.y + .25, p.z)); n.style.opacity = 0; $('#nums').append(n); const w = n.offsetWidth * 1.08 + 4, h = n.offsetHeight * 1.1; const hi = q.x > R.dial[0] - R.dialW * .6 ? innerWidth - w / 2 - 6 : R.dial[0] - R.dialW * .55 - w / 2, fit = x => Math.max(w / 2 + 6, Math.min(hi, x)), me = { x: fit(q.x), y: Math.max(q.y, h * .6 + 46), w, h, n, key, amount }; seat: for (const v of [0, 1, 1.6, 2.2]) for (const s of [0, 1, -1, 2, -2, 3, -3]) { const x = q.x + s * w, y = me.y + v * h; if (fit(x) !== x && s) continue; if (!nums.some(o => Math.abs(o.x - fit(x)) < (o.w + w) / 2 && Math.abs(o.y - y) < (o.h + h) / 2)) { me.x = fit(x); me.y = y; break seat; } } nums.push(me); const lift = Math.min(30, innerHeight * .03); /* 마주 선 영웅과 붙어 있으므로, 숫자가 건너편 카드까지 떠오르지 않게 한다. */ /* 같은 자리에 잇달아 뜨는 숫자는 옆으로 나란히 선다 */ V.tween(.95, k => { const y = k < .25 ? -lift * V.ease.out(k * 4) : -lift - lift * .5 * (k - .25), z = k < .12 ? .7 + k * 3.4 : 1.1 - Math.min(.1, (k - .12) * 1.5); n.style.transform = `translate(${me.x}px, ${me.y + y}px) translate(-50%, -50%) scale(${z})`; n.style.opacity = k > .7 ? (1 - k) / .3 : 1; }, V.ease.lin).then(() => { n.remove(); const i = nums.indexOf(me); if (i >= 0) nums.splice(i, 1); }); };
/** 놓인 카드 밑의 그림자와, 유닛 카드를 끌 때 놓을 수 있는 칸 */
const seatLights = () => { const L = []; for (const u of U.values()) { const r = u.c.root.position, q = seatOf(u), dz = r.z - q.z; if (Math.abs(r.x - q.x) + Math.max(0, Math.abs(dz) - R.step) < .5) L.push([u.p, u.kind, u.i, r.y, dz]); } const h = drag?.h && drag.moved && drag.lift ? drag.h : null; let open = null; if (h && mine() && !asking && h.p === who() && DEFS[h.d.id].type === 'unit' && E.playable(s, h.p, h.d) && s.P[h.p].field.length < tune.field_max) open = { p: h.p, at: freeSlot(h.p), free: [...Array(R.slots).keys()].filter(i => ![...U.values()].some(u => u.p === h.p && u.kind === 'unit' && u.i === i)) }; V.seats(L, open); };
/** 판 위쪽의 알림 한 줄. caption은 지금 할 일처럼 남아 있는 글, note는 잠깐 보이고 남은 글로 돌아가는 까닭 */
let stay = '', guess = '', urgent = false, noteId = 0; const paint = (t, no) => { const c = $('#caption'); if (t) c.textContent = t; c.classList.toggle('on', !!t); c.classList.toggle('no', !!no); };
const caption = t => { stay = t; noteId++; paint(t || guess); };
const note = (t, d = 1.6, no = true) => { if (!t) return; const id = ++noteId; paint(t, no); wait(d).then(() => id === noteId && (noteId++, paint(urgent ? guess : stay || guess))); };
/** 화면을 가로지르는 띠. 카드의 이름 띠와 같은 각진 판 두 장이 차례로 지나간다. */
const banner = async (t, sub, dur = 1, cls = '') => {
  const b = $('#banner'); b.className = cls; const a = el('i'), c = el('i'), h = el('b', {}, t), p = sub ? el('span', {}, sub) : null; b.replaceChildren(a, c, el('div', {}, h, p)); b.style.opacity = 1; const cut = (k, o = 0) => { const q = Math.max(0, Math.min(1, (k - o) / (1 - o))); return `inset(0 ${100 - 100 * q}% 0 0)`; };
  await V.tween(.44, k => { a.style.clipPath = cut(k); c.style.clipPath = cut(k, .16); h.style.transform = `translateX(${(1 - k) * -5}%)`; h.style.opacity = Math.max(0, k * 2 - 1); if (p) p.style.opacity = Math.max(0, k * 2.6 - 1.6); }); await wait(dur);
  await V.tween(.26, k => { a.style.clipPath = `inset(0 0 0 ${100 * k}%)`; c.style.clipPath = `inset(0 0 0 ${100 * Math.min(1, k * 1.15)}%)`; h.style.opacity = 1 - k * 2; if (p) p.style.opacity = 1 - k * 2; }, V.ease.in); b.style.opacity = 0; };
/** 큰 단추의 생김새. 상태마다 색뿐 아니라 윤곽이 다르다: 내 차례 육각, 공격 위로 솟은 화살촉, 수비 방패, 고르기 여덟모, 상대 차례 위쪽 쐐기가 난 판, 처리 중 테가 도는 판. 면은 볕 드는 위쪽과 그늘진 아래쪽 둘뿐이다 */
const FACES = (() => {
  const P = (d, c) => `<path class="${c}" d="${d}"/>`, plate = (rim, top, glint) => P(rim, 'rim') + P(top, 'top') + (glint ? P(glint, 'glint') : '');
  return {
    go: plate('M13 0H87L100 50L87 100H13L0 50Z', 'M15.5 7H84.5L95.5 50L84.5 93H15.5L4.5 50Z', 'M15.5 7H84.5L95.5 50H4.5Z'), strike: plate('M50 0L100 33V88L93 100H7L0 88V33Z', 'M50 8L95.5 37V85L90.5 93H9.5L4.5 85V37Z', 'M50 8L95.5 37L50 58L4.5 37Z'),
    guard: plate('M0 9L50 0L100 9V62L50 100L0 62Z', 'M4.5 15L50 7L95.5 15V59L50 92L4.5 59Z', 'M4.5 15L50 7V92L4.5 59Z'), ask: plate('M12 0H88L100 18V82L88 100H12L0 82V18Z', 'M14 7H86L95.5 21V79L86 93H14L4.5 79V21Z'),
    wait: P('M4 8H38L50 -7L62 8H96V92H4Z', 'top') + P('M42 8L50 -3L58 8Z', 'mark'), busy: P('M4 8H96V92H4Z', 'top') + P('M4 8H96V92H4Z', 'ring'),
  };
})();
/** 화면만 아는 것을 모아 상태 문구에 건넨다 */
const view = () => ({ busy: B.busy, auto: B.auto, both: B.both, asking, marks, plan, guards });
const hud = () => {
  if (!s) return; const o = view(), t = S.turn(s, o), k = S.button(s, t, o), D = $('#dial'), q = who(), my = mine();
  // 라운드와 공격권은 위에, 지금 누구의 행동인지는 단추 바로 위에 따로 적는다
  const from = t.fight ?? t.token, own = from === null ? '' : from === 0 ? 'mine' : 'foe'; D.className = own && (t.used && t.fight === null ? own + ' used' : own); $('#round b').textContent = S.roundText(t); $('#round small').textContent = S.tokenText(t); $('#step').textContent = k.tab;
  for (const [n, p, name] of [['#my-mind', 0, '내 정신'], ['#foe-mind', 1, '상대 정신']]) { const m = $(n), P = s.P[p], key = `${P.mind}/${P.max}`; if (m._k === key) continue; m._k = key; m.setAttribute('aria-label', `${name} ${key}`); m.querySelector('b').textContent = P.mind; m.querySelector('i').textContent = '/' + P.max; m.querySelector('svg').innerHTML = pips(P.mind, P.max); }
  const m = $('#main'); m.disabled = !k.on; m.className = k.look; m.title = k.hint; m.lastElementChild.textContent = k.label; if (m._l !== k.look) { m._l = k.look; $('#face').innerHTML = FACES[k.look]; }
  const f = $('#free'), back = my && !asking && plan.length + guards.length > 0; f.hidden = back || !(my && s.phase === 'main' && E.canFree(s, q)) || !!asking; $('#back').hidden = !back; $('#back').textContent = s.phase === 'response' ? '수비 되돌리기' : '공격 되돌리기';
  for (const p of [0, 1]) { const n = tags['n' + p]; if (n) { n.textContent = innerWidth < 760 ? S.gemText(s, p).replace(/^.*보석 /, '') : S.gemText(s, p); /* 좁은 화면에서는 색과 자리로 누구 것인지 알 수 있으니 짧게 적는다 */ n.classList.toggle('open', S.gem(s, p) === 'open'); } }
  lights(); guide(); foresee();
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
/** 지금 대상을 고르는 중이면 {ids, color, from}. 묻는 중이거나 끄는 중일 때만 있다 */
const aiming = () => asking ? { ids: asking.ids, color: asking.color, from: asking.from?.uid ?? asking.from } : drag?.aim || null;
/** 카드마다 표시 하나. 대상 > 고름 > 쓸 수 있음 차례로 앞선다. 고르는 동안 고를 수 없는 카드는 물러난다 */
const lights = () => {
  if (!s) return; const my = mine(), q = who(), t = aiming(), res = s.phase === 'response', can = new Set(!my || t ? [] : (res ? E.guards(s, q) : E.attackers(s, q)).map(e => e.uid)), chosen = new Set([...plan.map(x => x.a), ...guards.map(x => x.g)]);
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
  const hit = drag?.act && over !== null && drag.aim?.ids.includes(over) ? drag.u.uid : null;
  if (s.phase === 'response') { const L = guards.filter(g => g.g !== hit).map(g => ({ ...g })); if (hit) L.push({ g: hit, a: over }); return { type: 'respond', guards: L }; }
  const L = plan.filter(x => x.a !== hit).map(x => ({ ...x })); if (hit) L.push({ a: hit, t: over }); return L.length ? { type: 'attack', list: L } : null;
};
const foresee = () => {
  const a = s?.winner === null ? tentative() : null, key = a ? JSON.stringify(a) + s.turn + s.round + past.length : ''; if (key === foreKey) return; foreKey = key; fore = []; const n = $('#fore'), r = a && S.preview(s, who(), a), w = r?.list.length ? r.list.some(x => x.early) ? '먼저 쓰러뜨리면 그 공격은 들어오지 않아요' : a.type === 'attack' ? '카드 위 숫자는 상대가 막지 않을 때의 예상 체력이에요' : '카드 위 숫자는 더 대응이 없을 때의 예상 체력이에요' : ''; const cut = new Set(r?.list.filter(x => x.early).map(x => x.t)); for (const q of arrows) q.root.material.opacity = !q.guard && cut.has(q.from) ? .32 : 1; /* 들어오지 못할 공격선은 옅게 */ if (w !== guess) { const old = guess; guess = w; urgent = cut.size > 0; if (urgent || !stay && ($('#caption').textContent === old || !$('#caption').classList.contains('on')) || $('#caption').textContent === old) paint(urgent ? w : stay || w); } if (!r) { n.replaceChildren(); return; }
  fore = r.list.map(x => { const hero = x.t > 0 && ent(x.t)?.kind === 'hero', end = x.dead ? x.t < 0 ? '깨짐' : hero ? '쓰러짐' : x.early ? '먼저 제거' : '제거' : x.gone ? '떠남' : null, now = x.lo === null ? '떠남' : x.lo === x.hi ? x.lo : `${x.lo}~${x.hi}`, d = el('span', { className: (x.dead ? 'end ' : x.sure && x.lo > x.from ? 'up ' : '') + (x.sure ? '' : 'maybe') }, el('i', {}, x.from), el('b', {}, end ?? `${now}${x.sure ? '' : '?'}`)); d.at = x.t; return d; });
  n.replaceChildren(...fore); foreAt();
};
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
const addArrow = (a, b, x = {}) => { const r = V.arrow(sideOf(a), x.guard ? 'bar' : 'spear'); Object.assign(r, x, { from: a, to: b }); arrows.push(r); routes(); return r; };
const popCard = async (p, c, spell) => { // 낸 카드를 가운데에서 한 번 크게 보여 준다
  const h = dropHand(c.uid); let k = h?.c; const from = k ? k.root.position.clone() : V.decks[p].tip(); if (!k || !h.id) { if (k) V.removeCard(k); k = V.addCard(c.id, { cost: undefined }); k.root.position.copy(from); k.root.quaternion.copy(V.camQ()); k.root.scale.setScalar(1); } k.mark(null); k.u.uDim.value = 0; k.body.castShadow = false; fan(p);
  const D = V.depth() - 4, sc = innerHeight * .6 / 1.4 / V.px(D); k.k = 14; k.set({ full: true }); if (p || spell) { k.place(V.screen(R.mid / innerWidth * 2 - 1, .1, D), V.camQ(), sc); await wait(p ? .85 : .32); } return k; };
const HIT = {
  /** 피해 하나를 보여 준다. 주문이면 날아가는 궤적부터 */
  async dmg(e, quick) {
    const u = ent(e.uid); if (!u) return; const p = u.away ? u.c.root.position.clone() : home(u), how = castFrom?.nat ?? (e.from ? nat(ent(e.from)?.id || u.id) : 'a');
    if (!quick) { if (e.src === 'spell' && castFrom) await fly(castFrom, p); else if (e.from && ent(e.from) && e.from !== e.uid) { Sound.play('dash'); await V.streak(posOf(e.from), p, how, { dur: .26, arc: .7, w: .1 }); } }
    const g = gen, soft = quick === 'soft', show = at => num(at, `-${e.n}`, '', 'u' + e.uid, e.n); refresh(e.e); if (!soft) show(p); impact(p, e.n, how, soft); Sound.play('hit');
    await Promise.all([jolt(u), soft && wait(.3).then(() => g === gen && show(home(u)))]); /* 맞받아친 피해는 카드가 제자리로 돌아올 때 그 자리에 뜬다. 적진에서 뜨면 다른 카드가 맞은 것처럼 보인다 */
  },
  async gem(e) { const g = V.gems[e.p], p = g.position.clone(); tagGem(e.p, e.hp); g.userData.pulse = 1; num(p, `-${e.n}`, '', 'g' + e.p, e.n); Sound.play('gem'); V.shake(.03 + e.n * .005); V.burst(p, 10 + e.n * 2, g.userData.c, 3.4, .9); V.spark(p, { kind: 3, color: [g.userData.c, '#e9dfc8'], n: 10 + Math.min(14, e.n * 2), pow: 3, life: .8, size: .18 }); V.ring(V3(p.x, .1, p.z), g.userData.c, 2.4); await wait(.35); },
  async block(e) { const u = ent(e.uid); if (!u) return; num(home(u), '막음', 'info'); Sound.play('arrow'); await V.dome(home(u), nat(u.id)); },
  async heal(e) { const u = ent(e.uid); if (!u) return; refresh(e.e); num(home(u), `+${e.n}`, 'good'); Sound.play('buff'); V.spark(home(u), { kind: 4, color: ['#8fcf7f', '#cfe9b8'], n: 12, r: .95, rim: true, pow: .3, up: 1.7, grav: 0, life: 1, size: .2 }); await wait(.3); },
  async buff(e) { const u = ent(e.uid); if (!u) return; refresh(e.e); const t = (e.a ? `공격 ${e.a > 0 ? '+' : ''}${e.a}` : '') + (e.a && e.h ? ' ' : '') + (e.h ? `체력 ${e.h > 0 ? '+' : ''}${e.h}` : ''), good = e.a >= 0 && e.h >= 0, k = castFrom?.nat ?? nat(u.id); if (t) num(home(u), t, good ? 'good' : 'info'); Sound.play(good ? 'buff' : 'no'); if (good) { V.motes(home(u), k, 16, { r: .95, rim: true, pow: .5, up: 2.2, grav: .2, life: .9, swirl: 1.1 }); V.ring(home(u), Relief.MAT[k].fx[0], 1.5); } else V.spark(home(u), { kind: 0, color: '#6f82a3', n: 10, r: .5, pow: .4, up: -.4, life: .7, size: .16 }); const c = u.c; c.busy++; await V.tween(.32, q => { c.root.position.copy(home(u)); c.root.position.y += Math.sin(q * Math.PI) * (good ? .34 : .08); }); c.busy--; },
  async kw(e) { const u = ent(e.e.uid); if (!u) return; refresh(e.e); num(home(u), e.k, 'info'); Sound.play('buff'); if (e.k === '무적' || e.k === '수비') await V.dome(home(u), nat(u.id)); else { V.motes(home(u), nat(u.id), 14, { r: .95, rim: true }); await wait(.3); } },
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
/** 화면에서 이 자리 바로 뒤. 조각이 카드 그림과 글을 덮지 않고 가장자리 밖으로 나온다 */
const behind = (p, d = .35) => p.clone().add(V3(0, 0, -d).applyQuaternion(V.camQ()));
const melt = (c, id, dur = .5) => { c.busy++; c.mark(null); c.body.castShadow = false; V.motes(behind(c.root.position), nat(id), 18, { r: .5, pow: 1.4, up: 1.6 }); return V.tween(dur, k => { c.u.uDis.value = k * 1.05; c.body.visible = k < .25; }, V.ease.lin).then(() => V.removeCard(c)); };
const evolve = async e => {
  const u = ent(e.uid); if (!u) return; const c = u.c, r = c.root, p0 = home(u), k = nat(u.id), up = V.screen(R.mid / innerWidth * 2 - 1, .16, V.depth() - 5.5), q0 = FLAT(), q1 = V.camQ(), CARD = sizeOf(u), s1 = innerHeight * .62 / 1.4 / V.px(V.depth() - 5.5); c.busy++; c.mark(null); V.dim(1); Sound.play('evolve'); V.seal(home(u), k, 2.6, .9); c.body.castShadow = false; c.sharp(innerHeight * .62 / 1.4); c.set({ field: false, full: true });
  await V.tween(.5, t => { r.position.lerpVectors(p0, up, t); r.quaternion.slerpQuaternions(q0, q1, t); r.scale.setScalar(CARD + (s1 - CARD) * t); }, V.ease.io);
  V.seal(V3(0, .1, 0), k, 5, 1.6); for (let i = 0; i < 2; i++) wait(i * .22).then(() => V.motes(V3(0, .3, 0), k, 20, { r: 2.2, pow: .8, up: 3.2, grav: 0, life: 1.3, swirl: 1.6 })); await V.tween(.5, t => { r.position.y = up.y + Math.sin(t * 9) * .02; c.u.uFlash.value = .1 * t; }, V.ease.in);
  refresh(e.e); c.set({ field: false, full: true }); V.motes(behind(up, .5), k, 30, { pow: 4.6, up: 2.2, life: 1.1 }); V.shake(.035); V.tween(.5, t => c.u.uFlash.value = .1 * (1 - t)); await banner(DEFS[u.id].name + ' 진화', DEFS[u.id].evo.text, 1.35, 'evo');
  V.dim(0); await V.tween(.34, t => { r.position.lerpVectors(up, p0, t); r.quaternion.slerpQuaternions(q1, q0, t); r.scale.setScalar(s1 + (CARD - s1) * t); }, V.ease.in); c.set({ field: true, full: false }); c.body.castShadow = true; c.busy--; V.dust(home(u), 1.4); V.ring(p0, '#ffdf9a', 3); V.shake(.05); Sound.play('hit'); await wait(.15);
};
const PLAY = {
  async start(e) { await banner(e.first === 0 ? '내가 먼저' : '상대가 먼저', '1라운드부터 6라운드까지는 준비 라운드', .9); },
  async round(e) { castFrom = null; clearArrows(); for (const u of U.values()) if (u.e.mark !== 'down' && u.c.o.mark === 'done') u.c.set({ mark: '' }); V.dusk(!e.prep); hud(); Sound.play('round'); await banner(`${e.round}라운드`, e.prep ? (e.round === 1 ? '유닛을 모으세요' : e.round === tune.prep_rounds ? `다음 라운드에는 ${s.first === 0 ? '상대가' : '내가'} 먼저 공격해요` : `준비 라운드 ${e.round}/${tune.prep_rounds}`) : e.token === 0 ? '내가 공격할 차례' : '상대가 공격할 차례', e.prep && e.round < tune.prep_rounds ? .4 : .7, e.prep ? '' : e.token === 0 ? 'mine' : 'foe'); },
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
    const w = DEFS[e.e.id].cost; Sound.play('play'); V.dust(home(u), .9 + w * .07); V.motes(home(u), nat(e.e.id), 10 + w * 2, { pow: 2.2 + w * .15, r: .95, rim: true }); V.seal(home(u), nat(e.e.id), 2.3 + w * .08, .7); V.shake(.01 + w * .004); await wait(.16);
  },
  async equip(e) { const c = shown?.c, u = ent(e.uid); shown = null; if (!c || !u) return; c.place(home(u).setY(.7), FLAT(), sizeOf(u) * .88); await wait(.26); V.seal(home(u), nat(e.c.id), 2.8, .7); await melt(c, e.c.id, .3); },
  async trigger(e) { const u = ent(e.uid); if (!u) return; castFrom = null; V.ring(home(u), Relief.MAT[nat(u.id)].fx[0], 1.7, .5); V.motes(home(u), nat(u.id), 10, { r: .95, rim: true, pow: .8 }); await wait(.14); },
  async cover(e) { const u = ent(e.uid); if (!u) return; num(home(u), '보석 대신 받음', 'info'); V.dome(V.gems[e.p].position, 'a'); await V.streak(V.gems[e.p].position, home(u), 'a', { dur: .22 }); },
  async evolve(e) { await evolve(e); },
  /** 유닛이 바람을 타고 주인의 패 쪽으로 떠오른다. 이어서 오는 hand 사건이 패에 카드를 넣는다. */
  async recall(e) { const u = ent(e.uid); if (!u) return; gone(e.uid); const c = u.c, r = c.root, a = r.position.clone(), b = V3(0, 1.2, u.p ? -2 : 2); c.busy++; c.mark(null); c.body.castShadow = false; Sound.play('dash'); V.motes(a, nat(u.id), 30, { r: .6, pow: .7, up: 2.4, swirl: 2.2 }); num(a, '패로', 'info'); await V.tween(.36, k => { r.position.lerpVectors(a, b, k); r.position.y += Math.sin(k * Math.PI) * 1.1; c.u.uDis.value = Math.max(0, k - .45) * 1.9; }, V.ease.io); c.busy--; V.removeCard(c); },
  async mind(e) { hud(); const at = V.groundAt(R.dial[0], R.dial[1] + (e.p ? -1 : 1) * innerHeight * .16); num(at, `정신 +${e.n}`, 'good'); Sound.play('buff'); V.spark(at, { kind: 4, color: ['#9fe3ff', '#f2fbff'], n: 14, r: .4, pow: .5, up: 1.6, grav: 0, life: .8, size: .18 }); await wait(.25); },
  async die(e) { const u = ent(e.uid); if (!u) return; Sound.play('die'); const p = home(u); if (u.kind === 'hero') { u.e.dead = true; refresh(e.e); V.burst(p, 26, Relief.MAT[nat(u.id)].metal, 3, 1.1); V.dust(p, 1.3); num(p, '쓰러짐', 'info'); V.shake(.04); await wait(.4); return; } replacedMark(u); gone(e.uid); V.burst(p, 10, Relief.MAT[nat(u.id)].enamel, 2.6, 1); await melt(u.c, u.id, .42); },
  async declare(e) { plan = []; clearArrows(); for (const k of [...ahead]) if (!e.list.some(x => x.a === k)) stand(k, false); for (const x of e.list) { stand(x.a, true); addArrow(x.a, x.t); Sound.play('arrow'); await wait(.12); } await wait(.2); },
  async guard(e) { guards = []; stand(e.g, true); if (!arrows.some(a => a.guard && a.from === e.g)) addArrow(e.g, e.a, { guard: true }); Sound.play('arrow'); await wait(.2); },
  async fizzle(e) { arrows = arrows.filter(a => a.from !== e.uid || (a.shatter(), false)); stand(e.uid, false); },
  async win(e) {
    if (e.why === 'gem') { const g = V.gems[1 - e.p], p = g.position.clone(); g.visible = false; V.shake(.09); Sound.play('gem'); V.burst(p, 90, g.userData.c, 5, 1.7); V.spark(p, { kind: 3, color: [g.userData.c, '#ffffff'], n: 120, pow: 5, up: 3.4, life: 1.8, size: .26 }); V.ring(p, g.userData.c, 6, .8); await wait(1); }
    Sound.play(e.p === 0 ? 'win' : 'lose'); V.dim(1); await wait(.3); result(e);
  },
};
let shown = null, replaced = null; const stack = new Map(); const replacedMark = u => { if (shown && u.p === shown.p && shown.rep === undefined && DEFS[shown.id].type === 'unit') { shown.rep = 1; replaced = u.i; } };
const TOGETHER = new Set(['dmg', 'buff', 'heal', 'kw', 'handBuff', 'block', 'hand', 'stat', 'gem']);
const clash = async (ev, list) => {
  const guard = ev.t === 'guardHit', as = (guard ? [ev.g] : ev.as).map(ent).filter(Boolean), t = guard ? ev.a : ev.tg, tp = posOf(t); castFrom = null; const hits = list.filter(e => ['dmg', 'block', 'gem', 'cover'].includes(e.t)), rest = list.filter(e => !hits.includes(e)), heavy = Math.min(.03, hits.reduce((a, e) => a + (e.n || 0), 0) * .002); let done = Promise.resolve(), hit = false;
  if (guard) clearArrows1(ev.g, true);
  const boom = () => { if (hit) return; hit = true; if (!guard) for (const a of as) clearArrows1(a.uid); const mid = tp.clone(); V.dust(mid, 1.3); if (ev.crit) { Sound.play('hit'); V.slash(mid, .4, 'a', 2); wait(.13).then(() => V.slash(mid, 2, 'a', 2)); } done = Promise.all(hits.map((e, i) => wait(i * .06).then(() => e.t === 'cover' ? PLAY.cover(e) : HIT[e.t](e, as.some(a => a.uid === e.uid) ? 'soft' : true)))); };
  const side = i => V3(Math.max(-6.1, Math.min(5.6, tp.x + (i - (as.length - 1) / 2) * 1.3)), tp.y, tp.z); /* 함께 치는 카드는 나란히 달려들어 서로의 숫자를 가리지 않는다 */
  await Promise.all(as.map((a, i) => wait(i * .05).then(() => lunge(a, side(i), boom, heavy)))); await done; await play(rest);
};
const clearArrows1 = (from, brk) => { arrows = arrows.filter(a => { if (a.from !== from) return true; brk ? a.shatter() : a.remove(); return false; }); routes(); };
const play = async evs => {
  const g = gen; for (let i = 0; i < evs.length; i++) {
    if (g !== gen) return; const e = evs[i];
    if (e.t === 'clash' || e.t === 'guardHit') { let j = i + 1; while (j < evs.length && evs[j].t !== 'clashEnd') j++; await clash(e, evs.slice(i + 1, j)); i = j; continue; }
    if (TOGETHER.has(e.t)) { let j = i; while (j + 1 < evs.length && evs[j + 1].t === e.t) j++; const seen = {}; await Promise.all(evs.slice(i, j + 1).map((x, k) => { const u = x.uid ?? x.p, d = Math.max(k * .07, seen[u] ?? 0); seen[u] = d + (e.t === 'dmg' ? .22 : .16); return wait(d).then(() => HIT[x.t](x)); })); i = j; continue; }
    await PLAY[e.t]?.(e);
  }
};

/* ---------- 진행 ---------- */
/** 되돌리기에 쓸 지난 상태. 그때까지의 기록도 함께 둔다 */
const keep = x => { past.push({ s: x, log: Chronicle.copy(log) }); if (past.length > 40) past.shift(); };
const record = evs => { Chronicle.read(log, evs, { seen: B.peek || B.both }); logDraw(); };
const apply = async (p, a) => {
  if (!mine()) return false; /* 처리하는 동안 다시 눌러도 명령은 한 번만 간다 */ const before = E.clone(s); before.quiet = false;
  try { E.act(s, p, a); } catch (e) { Sound.play('no'); note(e.message); hud(); return false; }
  if (p === 0) learn(a); keep(before); await flow(); return true;
};
B.apply = apply;
/** 내 영웅이 방금 자란 만큼을 한 줄로 알린다. 늘 떠 있는 표시는 두지 않는다 */
let grown = new Map(); const grew = quiet => { const L = []; for (const h of s.P[0].heroes) { const n = h.evolved || h.dead ? 0 : Math.min(h.cnt, tune[DEFS[h.id].need]); if (!quiet && n > (grown.get(h.uid) || 0)) L.push(`${DEFS[h.id].name} 진화 ${n}/${tune[DEFS[h.id].need]}`); grown.set(h.uid, n); } if (L.length) note(L.join(', '), 1.6, false); };
const flow = async () => {
  const g = gen; B.busy = true; sel = null; plan = []; caption(''); hud();
  for (;;) {
    const evs = s.ev.splice(0); for (const e of evs) if (e.t === undefined) throw new Error('이름 없는 사건'); await play(evs); if (g !== gen) return; record(evs); castFrom = null; if (s.phase !== 'response' && s.winner === null) { clearArrows(); ahead.clear(); } guards = []; sync(); grew();
    if (s.winner !== null) return; const ai = B.auto || (s.turn === 1 && !B.both); if (!ai) break;
    hud(); await wait(s.phase === 'response' ? .35 : .5); if (g !== gen) return; const a = aiAct(s, s.turn, level); keep(Object.assign(E.clone(s), { quiet: false })); E.act(s, s.turn, a); if (a.type === 'pass' && s.phase === 'main') note('상대가 넘겼어요', 1.1, false);
  }
  B.busy = false; hud();
  if (s.phase === 'choice') { const t = await ask(s.P[1 - who()].field.map(e => e.uid), '제거할 적 유닛을 고르세요', { must: true, from: s.P[who()].heroes.find(h => h.id === 'admiral')?.uid, why: { how: 'smite' } }); if (t && g === gen) await apply(who(), { type: 'choose', target: t }); }
  else if (s.phase === 'response') caption(s.atk.guards.length ? '상대가 주문으로 대응했어요. 더 막거나 이대로 진행하세요' : E.guards(s, who()).length ? '귀퉁이가 켜진 유닛을 공격자에게 끌어 막으세요' : '주문으로 대응할 수 있어요');
};
B.step = flow;
PLAY.smite = async e => { const u = ent(e.uid); if (!u) return; Sound.play('spell'); V.seal(home(u), 'b', 3, .8); V.bolt(home(u).add(V3(.3, 5.5, -.6)), home(u), 'b'); V.shake(.05); await wait(.3); };
PLAY.free = async () => { Sound.play('buff'); V.spark(V.gems[s.turn === 0 ? 0 : 1].position, { kind: 0, color: ['#9ff0dc', '#ffffff'], n: 18, pow: 1.4, life: .7 }); hud(); };

/* ---------- 고르기 ---------- */
let asking = null;
/** 대상 하나를 고르게 한다. 취소하면 null */
const ask = (ids, text, o = {}) => new Promise(ok => { asking = { ids, color: o.color || (o.good ? GOOD : FOE), must: o.must, from: o.from, why: o.why, act: o.act, put: o.put, ok: v => { asking.arrow?.remove(); asking = null; caption(''); hud(); ok(v); } }; caption(text); hud(); });
B.leave = () => { if (hover) { hover = null; for (const p of [0, 1]) fan(p); lights(); } };
/** 되돌아가기(ESC, 손가락이 끊김, 취소). 묻는 중이면 그만두고, 끄는 중이면 제자리로, 아니면 마지막에 고른 공격이나 수비를 하나 거둔다. 상태는 건드리지 않는다 */
B.cancel = (soft) => {
  if (asking) { if (!soft && !asking.must) asking.ok(null); else drag = null; return; }
  if (drag) { drag.arrow?.remove(); drag = null; sel = null; if (s && H) { for (const p of [0, 1]) fan(p); hud(); } return; }
  if (soft || !mine()) return; const x = plan.at(-1), y = guards.at(-1); if (x) setPlan(x.a, null); else if (y) setGuard(y.g, null); else return; Sound.play('tap');
};
/** 고른 공격이나 수비를 한꺼번에 거둔다 */
const takeBack = () => { if (!mine() || asking) return; Sound.play('tap'); for (const x of [...plan]) setPlan(x.a, null); for (const x of [...guards]) setGuard(x.g, null); };
/** 카드를 낸다. 끌어다 놓은 곳(drop)에서 알 수 있는 것은 묻지 않는다. */
const useCard = async (h, drop) => {
  const p = h.p, c = h.d, d = DEFS[c.id], no = t => { Sound.play('no'); note(t); sel = null; fan(p); hud(); };
  if (!mine() || p !== who()) return no(B.busy ? '효과를 처리하는 중이에요' : '지금은 낼 수 없어요'); const why = S.whyCard(s, p, c); if (why || !E.playable(s, p, c)) return no(why || '지금은 낼 수 없어요');
  sel = h; fan(p); let modes = E.modes(s, p, c), mode = modes[0], F = s.P[p].field, a = { type: 'play', uid: c.uid }; const stop = () => { sel = null; fan(p); hud(); };
  if (modes.length > 1) { mode = await new Promise(ok => A.sheet(d.name, '', el('p', {}, '어떻게 낼까요?'), btn('소환하기', () => { ok('summon'); A.closeSheet(); }), btn('장착하기', () => { ok('equip'); A.closeSheet(); }), btn('취소', () => { A.closeSheet(); ok(null); }, '.dark')), A.onSheet(() => ok(null))); if (!mode) return stop(); } a.mode = mode;
  if (mode === 'summon' && F.length >= tune.field_max) { a.replace = drop && F.some(u => u.uid === drop) ? drop : await ask(F.map(u => u.uid), '필드가 가득 찼어요. 제거할 유닛을 고르세요', { from: h, why: { how: 'replace' } }); if (!a.replace) return stop(); }
  const T = E.targets(s, p, c, mode)?.filter(t => t !== a.replace); if (T?.length) { const good = mode === 'equip' || d.target?.startsWith('ally'); a.target = mode !== 'summon' && T.includes(drop) ? drop : await ask(T, `${d.name}: ${good ? '아군' : '적'} 하나를 고르세요`, { good, from: h, why: { how: 'card', want: d.target }, act: { ...a }, put: x => ({ ...a, target: x }) }); if (!a.target) return stop(); }
  if (mode === 'summon' && E.isPrep(s) && d.kw.includes('기습')) { a.attack = await ask(E.attackTargets(s, p, { kw: { 기습: 1 } }), '기습할 대상을 고르세요. 취소하면 소환만 해요', { from: h, why: { how: 'attack' }, act: { ...a }, put: x => ({ ...a, attack: x }) }) ?? undefined; }
  if (s.phase === 'response') a = { type: 'respond', uid: c.uid, target: a.target, guards: guards.map(g => ({ ...g })) }; if (drag) drag = null; await apply(p, a);
};
const setPlan = (a, t) => { plan = plan.filter(x => x.a !== a); clearArrows1(a); stand(a, !!t); if (t) { plan.push({ a, t }); addArrow(a, t); Sound.play('arrow'); } hud(); };
const setGuard = (g, a) => { guards = guards.filter(x => x.g !== g); clearArrows1(g); stand(g, !!a); if (a) { guards.push({ g, a }); addArrow(g, a, { guard: true }); Sound.play('arrow'); } hud(); };
const press = async () => {
  if (asking) { if (!asking.must) asking.ok(null); return; } if (s.phase === 'mulligan' && marks) { const uids = [...marks]; marks = null; V.veil(0, -9.4); caption(''); layout(); B.busy = true; E.act(s, 0, { type: 'mulligan', uids }); if (uids.length) Sound.play('card'); if (!s.mull[1]) E.act(s, 1, aiAct(s, 1, level)); const ev = s.ev.splice(0), post = E.clone(s); /* 1라운드에 뽑은 카드는 사건으로 보여 준다 */ const drawn = new Set(ev.filter(e => e.t === 'hand').map(e => e.c.uid)); for (const p of [0, 1]) { const keep = s.P[p].hand.filter(c => !drawn.has(c.uid)); for (const h of [...H[p]]) if (!keep.some(c => c.uid === h.uid)) { dropHand(h.uid); V.removeCard(h.c); } for (const c of keep) if (!H[p].some(h => h.uid === c.uid)) addCard(p, c, V.decks[p].tip()); fan(p); } await wait(.45); s.ev = ev; await flow(); return; }
  if (!mine()) return; Sound.play('tap'); const p = who(); if (s.phase === 'response') return apply(p, { type: 'respond', guards: guards.map(g => ({ ...g })) }); return apply(p, plan.length ? { type: 'attack', list: plan.map(x => ({ ...x })) } : { type: 'pass' });
};

/* ---------- 손가락 ---------- */
const pick = e => { if (!asking) { const m = marks ? V.hit(e.clientX, e.clientY, H[0].map(h => h.c.mesh))?.userData.card.hand : handAt(e.clientX, e.clientY) || (hover && V.hit(e.clientX, e.clientY, [hover.c.mesh]) ? hover : null); if (m) return { h: m }; } const q = V.hit(e.clientX, e.clientY, [...U.values()].map(u => u.c.mesh)); if (q) return { u: q.userData.card.ent }; for (const p of [0, 1]) if (Math.hypot(e.clientX - R.gem[p][0], e.clientY - R.gem[p][1]) < Math.max(34, R.gem[p][2] * 1.6)) return { g: E.gemOf(p) }; return {}; };
let holdT = 0;
/** 상세 화면을 닫은 뒤의 막. 카드 교체 중이면 교체 화면의 막으로 되돌린다 */
B.unveil = () => marks ? V.veil(.86, -9.4) : V.veil(0);
const idOf = t => t.u?.uid ?? t.g ?? null;
B.down = e => {
  if (!B.on || !R.gem) return; const t = pick(e); drag = { ...t, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), touch: e.pointerType === 'touch' }; hover = null;
  if (marks && t.h) { const h = t.h, read = () => { drag = null; const on = marks.has(h.uid); A.detail(h.d.id, { live: { cost: E.cost(s, 0, h.d) }, acts: [[on ? '그대로 두기' : '이 카드 교체하기', () => { on ? marks.delete(h.uid) : marks.add(h.uid); A.closeDetail(); fan(0); hud(); }]] }); }; clearTimeout(holdT); if (e.button === 2) return void read(); holdT = setTimeout(() => { if (marks && drag?.h === h && Math.hypot(drag.x - drag.x0, drag.y - drag.y0) < 12) read(); }, 420); return; } /* 교체 화면: 짧게 누르면 고르고, 길게 누르면 읽기만 한다 */
  if (asking) { drag.ask = true; aimAt(e); return; } if (t.h && !marks && !B.busy) { fan(t.h.p); lights(); }
};
/** 손끝 아래의 유닛이나 보석. 손패 카드 뒤에 가려진 것도 찾는다 */
const under = e => { const q = V.hit(e.clientX, e.clientY, [...U.values()].map(u => u.c.mesh)); if (q) return q.userData.card.ent.uid; for (const p of [0, 1]) if (Math.hypot(e.clientX - R.gem[p][0], e.clientY - R.gem[p][1]) < Math.max(34, R.gem[p][2] * 1.6)) return E.gemOf(p); return null; };
/** 고르는 동안의 연결선. 고를 수 있는 것 위에서는 그 변에 딱 붙는다 */
const lead = (o, from, e, kind) => { const id = under(e), t = aiming(), on = t?.ids.includes(id) ? id : null, a = typeof from === 'number' ? edge(from) : from.clone(); o.arrow ??= V.arrow(sideOf(from), kind); if (typeof from !== 'number') a.y = Math.min(a.y, .6); const u = typeof from === 'number' && ent(from), g = V.ground(e.clientX, e.clientY); if (u && (g.z - a.z) * (u.p ? 1 : -1) < 0) a.z = home(u).z; const to = on !== null ? edge(on) : g; if (on !== null && (a.z - to.z) * (on > 0 && ent(on)?.p || on === -2 ? 1 : -1) < .1) to.z = spot(on).z; to.y = .2; o.arrow.set(a, to); if (o.over !== on) { o.over = on; foresee(); } };
const aimAt = e => { if (!asking) return; const f = asking.from, a = f?.c ? f.c.root.position : f; if (a === undefined || a === null) return; lead(asking, a, e); };
B.move = e => {
  if (asking) { aimAt(e); return; } if (marks) { if (drag) { drag.x = e.clientX; drag.y = e.clientY; } return; }
  if (!drag) { if (e.pointerType !== 'mouse' || !s) return; const h = handAt(e.clientX, e.clientY); if (h !== hover) { hover = h; for (const p of [0, 1]) fan(p); if (h) Sound.play('card'); lights(); } return; }
  // 손가락을 댄 채 옆으로 훑으면 이웃 카드를 차례로 본다
  if (drag.h && drag.touch && !drag.moved && Math.abs(e.clientY - drag.y0) < innerHeight * .075) { drag.x = e.clientX; drag.y = e.clientY; const h = handAt(e.clientX, innerHeight - 4); if (h && h !== drag.h && h.p === drag.h.p) { drag.h = h; drag.slid = true; Sound.play('card'); fan(h.p); lights(); } return; }
  const far = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0); drag.sway = Math.max(-.14, Math.min(.14, (drag.x - e.clientX) * .012 + (drag.sway || 0) * .7)); drag.x = e.clientX; drag.y = e.clientY; if (far > 10 && !drag.moved) { drag.moved = true; $('#tip').classList.remove('on'); if (drag.h) fan(drag.h.p); } if (!drag.moved) return;
  if (drag.h) {
    const h = drag.h, d = DEFS[h.d.id], aim = d.type === 'spell' && d.target && (drag.y0 - e.clientY) * (h.p ? -1 : 1) > 40 && mine() && h.p === who() && E.playable(s, h.p, h.d); drag.lift = !aim;
    if (aim !== !!drag.aim) { drag.aim = aim ? { ids: E.targets(s, h.p, h.d, 'spell'), color: d.target.startsWith('ally') ? GOOD : FOE, from: h.uid } : null; if (!aim) { drag.arrow?.remove(); drag.arrow = null; drag.over = null; foresee(); } lights(); } if (aim) lead(drag, h.c.root.position, e); fan(h.p); return;
  }
  if (drag.u && mine() && !drag.dud) {
    const p = who(), g = s.phase === 'response', me = (g ? E.guards(s, p) : E.attackers(s, p)).find(x => x.uid === drag.u.uid); if (!me) { drag.dud = true; if (drag.u.p === p) { Sound.play('no'); note(S.whyAct(s, p, E.find(s, drag.u.uid))); } return; }
    if (!drag.act) { drag.act = g ? 'guard' : 'attack'; drag.aim = { ids: g ? s.atk.list.map(x => x.a) : E.attackTargets(s, p, me), color: FOE, from: me.uid }; lights(); } lead(drag, me.uid, e, g ? 'bar' : 'spear');
  }
};
B.up = e => {
  const d = drag; drag = null; clearTimeout(holdT); if (!d || !B.on) return; if (s) guide(); d.arrow?.remove(); const t = pick(e); if (s && d.aim) lights();
  if (asking) { const id = idOf(t); if (asking.ids.includes(id)) asking.ok(id); else if (!asking.must && id === null && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 12) asking.ok(null); else { Sound.play('no'); note(id !== null && asking.why ? S.whyTarget(s, id, { p: who(), ...asking.why }) || '지금은 고를 수 없어요' : '표시된 카드를 골라 주세요', 1.4); } return; }
  if (marks) { const h = d.h; if (h?.p === 0) { marks.has(h.uid) ? marks.delete(h.uid) : marks.add(h.uid); Sound.play('card'); fan(0); hud(); } return; }
  if (d.h) {
    const h = d.h; if (d.moved) { const away = (d.y0 - e.clientY) * (h.p ? -1 : 1) > Math.max(56, innerHeight * .13); if (away) { const T = s && mine() && DEFS[h.d.id].type === 'spell' && DEFS[h.d.id].target, q = { ...e, clientX: e.clientX, clientY: e.clientY }, m = V.hit(q.clientX, q.clientY, [...U.values()].map(u => u.c.mesh)), id = m?.userData.card.ent.uid; if (T && d.aim && !E.targets(s, h.p, h.d, 'spell').includes(id)) { const g = under(e); if (g !== null) { Sound.play('no'); note(S.whyTarget(s, g, { p: h.p, how: 'card', want: T })); } sel = null; fan(h.p); hud(); return; } useCard(h, id); return; } fan(h.p); hud(); return; }
    if (d.slid) { fan(h.p); lights(); return; } fan(h.p); const can = mine() && h.p === who() && E.playable(s, h.p, h.d); A.detail(h.d.id, { live: { cost: E.cost(s, h.p, h.d), atk: (DEFS[h.d.id].atk ?? 0) + h.d.a, hp: (DEFS[h.d.id].hp ?? 0) + h.d.h, max: (DEFS[h.d.id].hp ?? 0) + h.d.h }, notes: can || h.p ? [] : [S.whyCard(s, h.p, h.d)].filter(Boolean), acts: can ? [['내기', () => { A.closeDetail(); useCard(h); }]] : [] }); return;
  }
  if (d.act) {
    const id = idOf(t), p = who(), g = d.act === 'guard', ok = mine() && d.aim.ids.includes(id); if (!mine()) return hud(); if (id !== null && id !== d.u.uid && !ok) { Sound.play('no'); note(S.whyTarget(s, id, { p, how: d.act }) || '지금은 고를 수 없어요'); hud(); return; } /* 엉뚱한 곳에 놓으면 고른 것은 그대로 둔다 */
    (g ? setGuard : setPlan)(d.u.uid, ok ? id : null); return;
  }
  if (d.u && !d.moved) {
    const u = d.u, p = who(), acts = []; if (mine()) { if (s.phase === 'main' && E.attackers(s, p).some(x => x.uid === u.uid)) acts.push(plan.some(x => x.a === u.uid) ? ['공격 취소', () => { A.closeDetail(); setPlan(u.uid, null); }] : ['공격', async () => { A.closeDetail(); const r = await ask(E.attackTargets(s, p, E.find(s, u.uid)), '공격할 대상을 고르세요', { from: u.uid, why: { how: 'attack' } }); if (r !== null) setPlan(u.uid, r); }]); if (s.phase === 'response' && E.guards(s, p).some(x => x.uid === u.uid)) acts.push(['막기', async () => { A.closeDetail(); const r = await ask(s.atk.list.map(x => x.a), '막을 공격자를 고르세요', { from: u.uid, why: { how: 'guard' } }); if (r !== null) setGuard(u.uid, r); }]); }
    const e0 = E.find(s, u.uid); A.detail(u.id, { live: u.e, acts, growth: e0 && S.growth(s, e0), gear: e0?.src.slice(1), stats: e0 && S.stats(e0), notes: e0 ? [...S.notes(s, e0), ...(!acts.length && mine() && u.p === p ? [S.whyAct(s, p, e0)].filter(x => x && !/쓰러진|이미/.test(x)) : [])] : [], why: log.why[u.uid] || [] });
  }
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
const layout = () => { $('#tags').style.visibility = marks ? 'hidden' : ''; $('#hud').classList.toggle('mull', !!marks); };
B.relayout = () => { layout(); V.fit(); if (s) { for (const u of U.values()) u.c.place(home(u), FLAT(), sizeOf(u), true); for (const p of [0, 1]) fan(p, true); tagsAt(); } };
const clear = () => { gen++; clearArrows(); ahead.clear(); asking?.arrow?.remove(); asking = null; for (const u of U?.values() || []) V.removeCard(u.c); for (const L of H || []) for (const h of L) V.removeCard(h.c); for (const c of [...V.cards]) if (c.root.parent === V.battle) V.removeCard(c); stack.clear(); shown = replaced = castFrom = sel = drag = marks = hover = null; plan = []; guards = []; fore = []; foreKey = ''; $('#fore').replaceChildren(); U = new Map(); H = [[], []]; $('#nums').replaceChildren(); nums.length = 0; $('#banner').style.opacity = 0; caption(''); V.gems.forEach(g => { g.visible = true; g.userData.hot = false; }); V.dim(0); if (s?.phase === 'mulligan') V.veil(0); };
B.start = async (a, b, lv, seed = Math.random() * 1e9 | 0) => {
  clear(); past = []; log = Chronicle.make(); logDraw(); did = {}; seen = new Set(); decks = [a, b]; level = lv; B.on = true; B.busy = true; B.place = B.arena && Arena.LIST[B.arena] ? B.arena : Arena.pick(DEFS[a.heroes[0]].theme, seed); A.closeSheet(); const g0 = gen; await arrive(B.place); if (g0 !== gen) return; layout(); A.layout(); V.setStage('battle'); $('#hud').hidden = false; $('#hud').classList.remove('over'); setTimeout(() => $('#arrive').classList.remove('on'), 60);
  $('#tags').replaceChildren(...['g0', 'g1'].map(k => tags[k] = el('span')), ...[0, 1].map(p => tags['n' + p] = el('span', { className: p ? 'name foe' : 'name' }, p ? '상대 보석' : '내 보석')), ...[0, 1].map(p => tags['d' + p] = el('span', { className: 'deck' }, el('b'), el('small', {}, '덱'))), tags.h1 = el('span', { className: 'hand' }, el('b'), el('small', {}, '패'))); $('#main').onclick = press; $('#free').onclick = () => { if (mine()) apply(who(), { type: 'free' }); }; $('#skip').onclick = () => { Sound.play('tap'); A.save.guide = false; A.store(); if (marks) caption('바꿀 카드를 누르세요'); hud(); }; V.ontick = tagsAt; V.dusk(false);
  $('#back').onclick = takeBack; s = E.create({ decks, seed }); log = Chronicle.make(s); grown = new Map(); const g = gen; sync(true); tagsAt(); for (const p of [0, 1]) for (const h of H[p]) { h.c.root.position.copy(V.decks[p].tip()); h.c.root.quaternion.copy(V.lieQ()); h.c.root.scale.setScalar(R.deck); }
  if (B.auto) { E.act(s, 0, aiAct(s, 0, level)); E.act(s, 1, aiAct(s, 1, level)); return flow(); }
  await wait(.35); if (g !== gen) return; marks = new Set(); V.veil(.86, -9.4); layout(); fan(0); caption(A.save.guide ? '비용이 큰 카드를 눌러 바꿔 보세요' : '바꿀 카드를 누르세요. 길게 누르면 자세히 보여요'); B.busy = false; hud();
};
/** 상태를 통째로 바꿔 끼운다. 되돌리기와 상태 불러오기에 쓴다. */
B.load = async (x, L) => { clear(); layout(); s = JSON.parse(JSON.stringify(x)); s.ev = []; V.veil(s.phase === 'mulligan' ? .86 : 0, -9.4); s.quiet = false; log = L || Chronicle.make(s); grew(true); logDraw(); V.dusk(s.round > tune.prep_rounds); A.closeSheet(); $('#hud').classList.remove('over'); sync(true); tagsAt(); if (s.phase === 'mulligan') { marks = new Set(); B.busy = false; fan(0); hud(); return; } if (s.atk) { for (const q of s.atk.list) { stand(q.a, true, true); addArrow(q.a, q.t); } for (const q of s.atk.guards) stand(q.g, true, true), addArrow(q.g, q.a, { guard: true }); } await flow(); };
B.undo = () => { let x; do x = past.pop(); while (x && past.length && x.s.turn !== 0); if (x) B.load(x.s, x.log); };
B.refresh = () => { if (B.on) { sync(); if (!B.busy) flow(); } };
/** 개발자 모드 조작: 상태를 직접 바꾼 뒤 그 결과를 재생한다 */
B.dev = async fn => { if (!B.on || B.busy || marks) return false; keep(Object.assign(E.clone(s), { quiet: false })); fn(s); await flow(); return true; };
B.surrender = () => { if (s?.winner === null) { gen++; E.dev.win(s, 1); s.ev = []; clearArrows(); V.dim(1); result({ p: 1, why: 'give' }); } };
B.stop = () => { B.log(false); clear(); B.on = false; s = null; V.ontick = null; $('#hud').hidden = true; A.closeSheet(); A.go('lobby'); };
/** 승패: 싸우던 전장의 풍경 앞에 내 두 영웅이 양쪽에서 걸어 들어와 서고, 그 사이에 글이 놓인다. 영웅은 마지막 모습(진화, 수치) 그대로다 */
const result = e => {
  const why = { gem: e.p === 0 ? '상대의 보석을 깼어요' : '내 보석이 깨졌어요', deck: e.p === 0 ? '상대가 덱을 다 뽑았어요' : '덱을 다 뽑았어요', give: '항복했어요', dev: '개발자 모드로 끝냈어요' }[e.why], won = e.p === 0, fell = log.fell?.find(x => x.p !== e.p);
  A.closeDetail(true); B.log(false); V.veil(0); B.busy = true; hover = null; hud(); $('#hud').classList.add('over'); A.sheet(won ? '승리' : '패배', won ? 'result win' : 'result lose', el('p', {}, s.round > 0 ? `${why}. ${s.round}라운드` : `${why}.`), e.why === 'gem' && fell ? el('p.low', {}, `${fell.r}라운드에 ${DEFS[fell.id].name}, 쓰러져 보석이 열렸어요`) : null, el('div.after', {}, btn('다시 하기', () => { A.closeSheet(); B.start(...decks, level); }), btn('로비로', () => { A.closeSheet(); B.stop(); }, '.dark')));
  const d = el('div.holes'), at = V.arena.id; $('#sheet').prepend(d);
  s.P[0].heroes.forEach((h, i) => { const c = el('canvas'), k = Math.min(2, devicePixelRatio || 1); c.width = Math.round(innerHeight * .46 * k); c.height = Math.round(c.width * 1.4); c.style.setProperty('--x', i ? 1 : -1); Plate.label(c, h.id, { full: true, evolved: h.evolved }); d.append(c); });
  Arena.image(at, 'vista').then(im => { im.alt = ''; d.prepend(im); }, () => {});
};
}
