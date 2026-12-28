// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명을 키워 보석을 깨는 카드 대전이 재미있는가?
// Date: 2026-12-27
// 로비, 덱, 카드, 대전 준비 화면과 설정. 전투는 battle.js.
{
const A = globalThis.App = {}, V = View, V3 = (...a) => new THREE.Vector3(...a);
const $ = A.$ = q => document.querySelector(q);
/** el('button.btn', {onclick}, 자식...) */
const el = A.el = (t, x = {}, ...ch) => { const [n, ...c] = t.split('.'), e = document.createElement(n); if (c.length) e.className = c.join(' '); for (const [k, v] of Object.entries(x)) if (v !== undefined && v !== null) k.startsWith('on') || k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...ch.flat().filter(c => c !== null && c !== undefined)); return e; };
const ic = A.ic = n => { const d = document.createElement('div'); d.innerHTML = `<svg class="ic" viewBox="0 0 512 512" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`; return d.firstChild; };
const step = (d, label, fn, cls = '') => el('button.step' + cls + (d > 0 ? '.next' : ''), { 'aria-label': label, onclick: () => { Sound.play('card'); fn(); } }, ic('u-arrow'));
const btn = A.btn = (label, fn, cls = '') => el('button.btn' + cls, { onclick: () => { Sound.play('tap'); fn(); } }, label);
/** 글자로 된 고르기. 고른 것 아래에 선이 그어진다. */
const seg = (items, cur, fn, label) => el('div.seg', { role: 'group', 'aria-label': label }, items.map(([k, t]) => el('button', { 'aria-pressed': k === cur, onclick: () => { Sound.play('tap'); fn(k); } }, t)));

/* ---------- 저장 ---------- */
const KEY = 'bitdol-1', copy = x => JSON.parse(JSON.stringify(x));
const obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {}, int = (x, d) => Number.isInteger(x) && x >= 0 ? x : d;
/** 저장된 값을 읽는다. 모르는 카드나 틀린 값만 빼고 나머지는 그대로 살린다. 통째로 깨졌으면 원본을 옆 칸에 남겨 둔다 */
A.read = raw => {
  let x = {}; try { x = obj(JSON.parse(raw)); } catch { try { localStorage.setItem(KEY + '-broken', raw); } catch {} }
  const S = { decks: copy(STARTERS), deck: 0, foe: 1, level: 1, mute: false, quiet: false, dev: false, fx: 1, cards: {}, tune: {}, guide: !('decks' in x), ...x }; /* 안내는 처음 켠 사람에게만 저절로 나온다 */
  if (!Array.isArray(S.decks)) S.decks = copy(STARTERS); S.decks = S.decks.filter(d => d && typeof d === 'object').map(d => ({ ...d, name: String(d.name ?? '').trim().slice(0, 12) || '이름 없는 덱', heroes: [...new Set(Array.isArray(d.heroes) ? d.heroes : [])].filter(h => DEFS[h]?.type === 'hero').slice(0, 2), cards: Object.fromEntries(Object.entries(obj(d.cards)).filter(([id, n]) => DEFS[id] && DEFS[id].type !== 'hero' && !DEFS[id].token && Number.isInteger(n) && n > 0)) }));
  if (!S.decks.length) S.decks = copy(STARTERS); S.deck = Math.min(int(S.deck, 0), S.decks.length - 1); S.foe = int(S.foe, 1); S.level = Math.min(2, int(S.level, 1)); if (!(S.fx > 0)) S.fx = 1; S.cards = obj(S.cards); S.tune = Object.fromEntries(Object.entries(obj(S.tune)).filter(([, v]) => Number.isFinite(v))); return S;
};
const S = A.save = A.read((() => { try { return localStorage.getItem(KEY) ?? '{}'; } catch { return '{}'; } })());
A.store = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); A.unsaved = false; } catch { if (!A.unsaved) { A.unsaved = true; A.notice('이 브라우저가 저장을 막고 있어요. 창을 닫으면 바꾼 덱이 사라져요.', 6); } } };
let noticeT; /** 화면 아래에 잠깐 뜨는 알림. sec이 0이면 계속 보인다 */
A.notice = (t, sec = 4) => { const n = $('#notice'); clearTimeout(noticeT); n.textContent = t || ''; n.hidden = !t; if (t && sec) noticeT = setTimeout(() => n.hidden = true, sec * 1000); };
const BASE = A.base = copy(DEFS);
/** 개발자 모드에서 바꾼 카드 수치를 적용 */
A.patchCards = () => { for (const id in DEFS) for (const k of ['cost', 'atk', 'hp']) if (k in BASE[id]) DEFS[id][k] = S.cards[id]?.[k] ?? BASE[id][k]; };
A.patchCards(); for (const [k, v] of Object.entries(S.tune)) if (CONFIG[k]) tune[k] = v; tune.fx = S.fx; Sound.muted = S.mute; Music.muted = S.quiet;
const deck = A.deck = () => S.decks[S.deck];

/* ---------- 카드 문구 ---------- */
const KW = Object.keys(KEYWORDS), kwRe = new RegExp(`(${['무적', '저항', '기습', '출현', '의지', '습득', '수비', '치명', '회복(?=[.]|$)', '대비', '결심', '장착', '일출', '일몰', '각성', '지식', '집결', '생산(?!품)', '부흥', '순풍', '함선', '정령'].join('|')})`, 'g');
Relief.kw = new RegExp(kwRe.source);
A.rich = t => { const p = el('p'); String(t).split(kwRe).forEach((x, i) => p.append(i % 2 ? el('b', {}, x) : x)); return p; };
const words = d => { const t = [d.text, d.evo?.text, d.cond].join(' '); return KW.filter(k => d.kw.includes(k) || (k === '하나' ? d.trait === '하나' || /하나 유닛/.test(t) : k === '공격' ? /공격:/.test(t) : k === '회복' ? false : new RegExp(k).test(t))); };
const TYPE = { unit: '유닛', spell: '주문', hero: '영웅' };

/* ---------- 카드 상세: 카드를 손에 들고 기울여 본다 ---------- */
let big = null, bigTilt = [0, 0], onclose;
/** o: {live(전투 중 상태), acts:[[이름, 함수, 클래스]]} */
A.detail = (id, o = {}) => {
  A.closeDetail(true); const d = DEFS[id], L = o.live, D = $('#detail'); Sound.play('card');
  big = new V.Card(id, { ...(L ? { atk: L.atk, hp: L.hp, max: L.max, cost: L.cost, kw: L.kw, evolved: L.evolved, dead: L.dead } : {}), full: true }); big.body.castShadow = false; V.scene.add(big.root); V.cards.add(big); big.k = 14;
  const pos = () => { const H = Math.min(innerHeight * .92, innerWidth * .6), dep = 5; big.place(V.screen(-.48, 0, dep), V.camQ().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(bigTilt[1] * .16, bigTilt[0] * .2, 0))), H / 1.4 / V.px(dep)); }; big.pos = pos; bigTilt = [0, 0]; pos();
  big.root.position.copy(V.screen(-.46, -.35, 5.5)); big.root.quaternion.copy(big.to.q); big.root.scale.setScalar(big.to.s * .72); V.veil(.95); V.tray.visible = false;
  const evo = d.evo && [el('h3', {}, L?.evolved ? '진화한 상태' : '진화 조건'), el('p', {}, condText(d) + (L && !L.evolved && d.need ? ` (지금 ${L.cnt}/${tune[d.need]})` : '')), el('h3', {}, `진화 효과: 공격력 +${d.evo.a}, 체력 +${d.evo.h}`), A.rich(d.evo.text)], ws = words(d);
  D.replaceChildren(el('div.pane.rise', {}, el('div.scroll', {}, el('h2', {}, d.name), el('div.meta', {}, [THEMES[d.theme], TYPE[d.type], d.trait && `특징 ${d.trait}`, d.type !== 'hero' && `비용 ${d.cost}`].filter(Boolean).join(', ')), d.text ? A.rich(d.text) : el('p', {}, '능력이 없는 유닛'), evo, ws.length ? el('dl', {}, ws.sort((a, b) => !ICONS[a] - !ICONS[b]).map(k => el(ICONS[k] ? 'div' : 'div.plain', {}, ICONS[k] ? ic(k) : null, el('dt', {}, k), el('dd', {}, KEYWORDS[k])))) : null), el('div.acts', {}, (o.acts || []).map(([t, f, c = '']) => btn(t, f, c)))), el('button.x', { 'aria-label': '닫기', onclick: () => { Sound.play('tap'); A.closeDetail(); } }, ic('u-close'))); D.hidden = false; document.body.classList.add('detail-on'); onclose = o.onclose;
};
A.closeDetail = quiet => { if (!big) return; V.removeCard(big); big = null; $('#detail').hidden = true; document.body.classList.remove('detail-on'); V.tray.visible = !Battle.on; if (quiet !== true) V.veil(0); onclose?.(); onclose = null; };
A.tilt = (x, y) => { bigTilt = [x, y]; big?.pos(); };
A.hasDetail = () => !!big;

/* ---------- 창 ---------- */
let sheetOut = null, sheetBack = null; const OUT = ['#lobby', '#deck', '#cards', '#ready', '#tabs', '#hud', '#corner', '#detail', '#dev'];
/** 창이 떠 있는 동안 뒤 화면은 눌리지도, 초점을 받지도 않는다 */
const fence = on => OUT.forEach(q => $(q).inert = on), fades = () => document.querySelectorAll('#sheet .scroll, .list').forEach(n => { const f = () => n.classList.toggle('more', n.scrollHeight - n.scrollTop - n.clientHeight > 6); n.onscroll = f; f(); }); A.fades = fades;
A.sheet = (title, cls, ...ch) => { const s = $('#sheet'); if (s.hidden) sheetBack = document.activeElement; sheetOut = null; fence(true); s.className = cls || ''; s.replaceChildren(el('div.box.rise', { role: 'dialog', 'aria-label': title, tabIndex: -1 }, el('div.scroll', {}, el('h2', {}, title), ...ch))); s.hidden = false; s.querySelector('.box').focus({ preventScroll: true }); fades(); };
A.onSheet = f => { sheetOut = f; };
A.closeSheet = () => { $('#sheet').hidden = true; fence(false); const f = sheetOut; sheetOut = null; f?.(); if (sheetBack?.isConnected) sheetBack.focus({ preventScroll: true }); sheetBack = null; };
/** 되돌릴 수 없는 일은 한 번 더 묻는다 */
const sure = (title, text, yes, fn, back) => A.sheet(title, '', el('p', {}, text), btn(yes, fn), btn('그만두기', back, '.dark'));
const toggle = (label, on, fn) => el('label', {}, label, el('input', { type: 'checkbox', checked: on, onchange: e => { Sound.play('tap'); fn(e.target.checked); A.store(); } }));
A.settings = () => A.sheet('설정', '',
  toggle('배경 음악', !S.quiet, v => { S.quiet = Music.muted = !v; }),
  toggle('효과음', !S.mute, v => { S.mute = Sound.muted = !v; Sound.vol(); }),
  el('label', {}, '이펙트', seg([[.4, '잔잔하게'], [1, '화려하게']], S.fx, k => { S.fx = tune.fx = k; A.store(); A.settings(); }, '이펙트')),
  toggle('대전 안내', S.guide, v => { S.guide = v; if (Battle.on) Battle.hud(); }),
  toggle('개발자 모드', S.dev, v => { S.dev = v; A.devMode(); }),
  el('div.two', {}, Battle.on ? btn('항복하기', () => sure('항복할까요?', '이번 대전은 패배로 끝나요.', '항복하기', () => { A.closeSheet(); Battle.surrender(); }, A.settings)) : null, btn('닫기', A.closeSheet, '.dark')),
  el('p.fine', {}, 'Even after. 아이콘: game-icons.net의 Lorc, Delapouite와 기여자들, CC BY 3.0. 글꼴: Hahmlet, Spectral, IBM Plex Sans KR, OFL. 3D: three.js, MIT. 전장 그림에 쓴 3D 모형과 재질: Poly Haven의 James Ray Cock, Rico Cilliers, Nicolò Zubbini, Yann Kervran, Rob Tuytel 외, ambientCG, CC0.'));
A.devMode = () => { $('#dev-btn').hidden = !S.dev; document.body.classList.toggle('dev-on', S.dev); if (!S.dev) { $('#dev').hidden = true; Battle.peek = Battle.both = Battle.auto = false; } };

/* ---------- 카드 늘어놓기(천 위) ---------- */
const T = { items: [], page: 0, cards: [], extra: [] };
const px2w = (x, y, d) => V.screen(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, d);
const clearCards = a => { for (const c of a.splice(0)) V.removeCard(c); };
/** 격자 한 쪽을 깐다. dir: 넘기는 방향 */
const deal = (dir = 0) => {
  const { x, y, w, h } = T.rect, n = T.items.length, rows = h < 200 ? 1 : h < 620 ? 2 : 3, rowH = h / rows, cols = T.cols = Math.max(3, Math.round(w / (rowH / 1.4 * 1.03) - .1)), cell = w / cols, ch = Math.min(cell * 1.3, rowH * .95), per = T.per = cols * rows; T.pages = Math.max(1, Math.ceil(n / per)); T.page = Math.max(0, Math.min(T.pages - 1, T.page));
  const D = 13.8, old = T.cards.splice(0); for (const c of old) { c.to.p.x -= dir * w / V.px(D) * 1.2; if (!dir) V.removeCard(c); } if (dir) V.wait(.3).then(() => old.forEach(c => V.cards.has(c) && V.removeCard(c)));
  const k = ch / 1.4 / V.px(D); T.items.slice(T.page * per, T.page * per + per).forEach((it, i) => { const c = V.addCard(it.id, { n: it.n || 0, cost: undefined }, V.tray), p = px2w(x + (i % cols + .5) * cell, y + ((i / cols | 0) + .5) * rowH, D); c.item = it; if (it.n > 1) c.stack(it.n); c.u.uDim.value = it.dim ? .6 : 0; c.k = 13; c.place(p, V.faceQ(), k); c.root.position.set(p.x + dir * w / V.px(D) * 1.1, p.y - (dir ? 0 : .5 + (i % cols) * .05), p.z); c.root.quaternion.copy(c.to.q); c.root.scale.setScalar(k * (dir ? 1 : .94)); T.cards.push(c); });
  T.onpage?.();
};
const grid = (items, rect, o = {}) => { Object.assign(T, { items, rect, tap: o.tap, hold: o.hold, onpage: o.onpage }); if (!o.keep) T.page = 0; deal(0); };
const flip = d => { const p = T.page + d; if (p < 0 || p >= T.pages) return; T.page = p; Sound.play('card'); deal(d); };
/** 책장을 넘기듯 화면 양옆에서 쪽을 넘긴다 */
const pager = (right = 0) => { const n = el('span.pageno'), a = step(-1, '이전 쪽', () => flip(-1), '.side'), b = step(1, '다음 쪽', () => flip(1), '.side'); b.style.right = right + 'px'; n.style.right = right + 'px'; T.onpage = () => { n.textContent = `${T.page + 1} / ${T.pages}`; a.hidden = !T.page; b.hidden = T.page >= T.pages - 1; n.hidden = T.pages < 2; }; return [a, b, n]; };

/* ---------- 화면들 ---------- */
/** 글자를 자모로 푼다. '발'까지 친 순간에도 '바람'이 찾아져서, 한글을 치는 동안 결과가 깜빡이지 않는다 */
const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'], JUNG = 'ㅏ ㅐ ㅑ ㅒ ㅓ ㅔ ㅕ ㅖ ㅗ ㅗㅏ ㅗㅐ ㅗㅣ ㅛ ㅜ ㅜㅓ ㅜㅔ ㅜㅣ ㅠ ㅡ ㅡㅣ ㅣ'.split(' '), JONG = ['', ...'ㄱ ㄲ ㄱㅅ ㄴ ㄴㅈ ㄴㅎ ㄷ ㄹ ㄹㄱ ㄹㅁ ㄹㅂ ㄹㅅ ㄹㅌ ㄹㅍ ㄹㅎ ㅁ ㅂ ㅂㅅ ㅅ ㅆ ㅇ ㅈ ㅊ ㅋ ㅌ ㅍ ㅎ'.split(' ')];
const spread = (t, first) => [...String(t ?? '').toLowerCase().replace(/\s/g, '')].map(c => { const n = c.charCodeAt(0) - 0xAC00; return n < 0 || n > 11171 ? c : first ? CHO[n / 588 | 0] : CHO[n / 588 | 0] + JUNG[(n % 588) / 28 | 0] + JONG[n % 28]; }).join('');
/** 찾는 말로 시작하는 이름은 3, 이름에 있으면 2, 두 글자가 넘고 효과에 있으면 1, 없으면 0. 첫소리만 쳐도(ㅂㄹ) 이름을 찾는다 */
A.match = (d, q) => { const w = q.replace(/\s/g, ''); if (!w) return 2; if (/^[ㄱ-ㅎ]+$/.test(w)) return spread(d.name, true).includes(w) ? 2 : 0; const k = spread(w), n = spread(d.name); return n.startsWith(k) ? 3 : n.includes(k) ? 2 : w.length > 1 && spread([...d.kw, d.trait, d.text, d.evo?.text, d.cond].join(' ')).includes(k) ? 1 : 0; };
/** 카드 찾기 조건. open이 null이면 화면이 넉넉할 때만 펼친다. cost 7은 7 이상 */
const seek = { open: null, q: '', cost: 0, type: '' }, seeking = () => !!(seek.q.trim() || seek.cost || seek.type);
const found = () => list().filter(d => nat === 'all' || (nat === 'hero' ? d.type === 'hero' : d.theme === nat)).filter(d => nat === 'hero' || (!seek.type || d.type === seek.type) && (!seek.cost || (seek.cost === 7 ? d.cost >= 7 : d.cost === seek.cost))).map(d => [A.match(d, seek.q), d]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).map(x => ({ id: x[1].id }));
let tab = 'lobby', nat = 'all', part = 'add', edit = false, heroes = [];
const list = () => { const k = d => [{ hero: 0, unit: 1, spell: 1 }[d.type], 'cabfup'.indexOf(d.nat), d.cost ?? 0]; return Object.values(DEFS).filter(d => !d.token).sort((a, b) => { const x = k(a), y = k(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; }); };
/** 카드를 깔 자리. 양옆에는 쪽을 넘기는 화살이 있다. */
const area = (top, bottom, right = 0) => ({ x: rail() + 44 * U, y: top, w: innerWidth - rail() - 88 * U - right, h: innerHeight - top - bottom });
let U = 1; const rail = () => 62 * U + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sl')) || 0); // 왼쪽 메뉴 띠의 폭
/** 영웅 두 장을 겹쳐 세운다 */
const pair = (d, x, y, h, o = {}) => d.heroes.forEach((id, i) => { const k = d.heroes.length < 2 ? 0 : i ? 1 : -1, dep = (o.dep ?? 13.4) - i * .14, c = V.addCard(id, { full: !o.dim && !o.plain && h > 180 }, V.tray); c.u.uDim.value = o.dim || 0; c.k = 10; c.place(px2w(x + k * h * (o.gap ?? .37), y + (i && !o.plain ? h * .02 : 0), dep), V.faceQ(-k * (o.fan ?? .035)), h / 1.4 / V.px(dep)); c.root.position.copy(px2w(x + k * h * (o.gap ?? .37) + (o.from || 0), y + (o.from ? 0 : h * .07), dep)); c.root.quaternion.copy(c.to.q); c.root.scale.setScalar(c.to.s); c.item = { id }; c.onpick = o.onpick; heroes.push(c); });
const themeOf = d => DEFS[d.heroes[0]]?.theme, pickDeck = (k, i) => { const m = S.decks.length; S.deck = (S.deck + i + m) % m; A.store(); };
let slide = 0;
const SCR = {
  lobby() {
    V.setStage('lobby'); const d = deck(), th = themeOf(d), x0 = rail() + 96 * U + Math.min(innerWidth * .3, 200 * U), av = innerWidth - x0 - 48 * U, h = Math.min(innerHeight * .66, av / 1.5); pair(d, d.heroes.length < 2 ? x0 + av / 2 : innerWidth - 48 * U - h * .75, innerHeight * .5, h, { gap: .39, fan: 0, plain: true }); V.setVista(th ?? 'east').catch(() => {}); // 로비에는 보이지 않는다. 대전 준비로 넘어갈 때 바로 뜨도록 미리 읽는다
    $('#lobby').replaceChildren(el('div.start', {}, el('button.mydeck', { 'aria-label': `덱 바꾸기, 지금 덱 ${d.name}`, onclick: () => { Sound.play('tap'); A.go('deck'); } }, el('small', {}, THEMES[th] ?? '영웅을 고르세요'), el('b', {}, el('span', {}, d.name), ic('u-arrow'))), btn('대전', () => A.go('ready'))));
    $('#lobby .btn').id = 'play';
  },
  cards() {
    V.setStage('tray'); V.setVista('ink').catch(() => {}); const open = seek.open ?? innerHeight >= 560, pages = pager(), onpage = T.onpage, hits = el('span.hits', { role: 'status' }), none = el('div.none', { hidden: true }, el('p', {}, '맞는 카드가 없어요'), btn('조건 지우기', () => { Object.assign(seek, { q: '', cost: 0, type: '' }); A.go('cards'); }, '.dark'));
    let was = null, t; const draw = force => { const items = found(), key = items.map(x => x.id).join(); hits.textContent = `${items.length}장`; none.hidden = items.length > 0; if (key === was && !force) return; was = key; grid(items, area((open ? 102 : 54) * U, 8 * U), { tap: c => A.detail(c.item.id), onpage }); };
    const chips = (k, items, label) => el('div.chips', { role: 'group', 'aria-label': label }, items.map(([v, name, say]) => el('button', { 'aria-pressed': seek[k] === v, 'aria-label': say, onclick: e => { Sound.play('tap'); const b = e.currentTarget; seek[k] = seek[k] === v ? { cost: 0, type: '' }[k] : v; for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b && !!seek[k]); draw(); } }, el('i', {}, name))));
    const q = el('input', { type: 'text', value: seek.q, maxLength: 16, placeholder: '이름이나 효과', 'aria-label': '카드 이름이나 효과로 찾기', enterKeyHint: 'search', autocomplete: 'off', spellcheck: false, oninput: () => { seek.q = q.value; wipe.hidden = !q.value; clearTimeout(t); t = setTimeout(() => tab === 'cards' && q.isConnected && draw(), 90); }, onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) q.blur(); if (e.key === 'Escape') { e.stopPropagation(); if (q.value) { q.value = ''; q.oninput(); } else q.blur(); } }, onblur: () => { if (T.late) { T.late = false; dispatchEvent(new Event('resize')); } } }), wipe = el('button.x', { 'aria-label': '찾는 말 지우기', hidden: !seek.q, onclick: () => { q.value = ''; q.oninput(); q.focus(); } }, ic('u-close'));
    T.typing = () => document.activeElement === q; T.redraw = () => draw(true);
    $('#cards').replaceChildren(el('div.top', {}, seg([['all', '전체'], ['hero', '영웅'], ...Object.entries(THEMES)], nat, k => { nat = k; A.go('cards'); }, '카드 종류'), el('button.step.look' + (seeking() ? '.on' : ''), { 'aria-label': '카드 찾기', 'aria-expanded': open, onclick: () => { Sound.play('tap'); seek.open = !open; A.go('cards'); if (!open && !document.body.classList.contains('touch')) $('#cards input').focus(); } }, ic('u-search'))),
      open ? el('div.finder', {}, el('div.q', {}, q, wipe), nat === 'hero' ? null : chips('cost', [1, 2, 3, 4, 5, 6, 7].map(n => [n, n === 7 ? '7+' : String(n), n === 7 ? '비용 7 이상' : `비용 ${n}`]), '비용'), nat === 'hero' ? null : chips('type', [['unit', '유닛'], ['spell', '주문']], '유닛과 주문'), hits) : '', none, ...pages);
    draw(true);
  },
  /** 덱 고르기: 영웅 두 장이 표지가 되어 옆으로 늘어선다 */
  deck(keep) {
    if (edit) return SCR.edit(keep); V.setStage('tray'); V.setVista('ink').catch(() => {}); const n = S.decks.length, d = deck(), L = rail(), W = innerWidth - L, cx = L + W / 2, h = Math.min(innerHeight * .62, W * .34), gap = Math.max(h * 1.42, W * .33), y = innerHeight * .04 + h * .54;
    const move = i => { slide = i; pickDeck(0, i); A.go('deck'); }, err = Engine.checkDeck(d), cnt = deckCount(d);
    const seen = new Set(); for (const o of [0, 1, -1]) { const i = ((S.deck + o) % n + n) % n; if (seen.has(i)) continue; seen.add(i); pair(S.decks[i], cx + o * gap, y + (o ? h * .06 : 0), h * (o ? .72 : 1), { dim: o ? .62 : 0, from: slide * gap, onpick: o ? () => move(o) : null }); } slide = 0;
    $('#deck').replaceChildren(el('div.shelf', {}, btn('덱 관리', manage, '.dark'), step(-1, '이전 덱', () => move(-1)), el('div.title', {}, el('h2', {}, d.name), el('p' + (err.length ? '.bad' : ''), {}, err.length ? err[0] : `${THEMES[themeOf(d)]}, ${cnt}장`)), step(1, '다음 덱', () => move(1)), btn('덱 고치기', () => { edit = true; part = d.heroes.length < 2 ? 'hero' : 'add'; A.go('deck'); })));
  },
  /** 덱 고치기: 왼쪽에서 고르고, 오른쪽 목록에 쌓인다 */
  edit(keep) {
    V.setStage('tray'); V.setVista('ink').catch(() => {}); const d = deck(), n = deckCount(d), err = Engine.checkDeck(d), max = Math.max(4, ...[0, 1, 2, 3, 4, 5, 6, 7].map(c => curve(d, c))), pw = Math.min(innerWidth * .3, 224 * U), th = themeOf(d), scroll = $('#deck .list')?.scrollTop || 0;
    const items = part === 'hero' ? list().filter(x => x.type === 'hero').map(x => ({ id: x.id, dim: !d.heroes.includes(x.id) })) : list().filter(x => x.type !== 'hero' && x.theme === (th ?? x.theme)).map(x => ({ id: x.id, n: d.cards[x.id] || 0, dim: (d.cards[x.id] || 0) >= tune.copies }));
    const change = (id, k) => { const v = Math.max(0, Math.min(tune.copies, (d.cards[id] || 0) + k)); if (v === (d.cards[id] || 0)) { Sound.play('no'); return; } if (v) d.cards[id] = v; else delete d.cards[id]; Sound.play('play'); A.store(); SCR.edit(true); };
    const hero = id => { const i = d.heroes.indexOf(id); if (i >= 0) d.heroes.splice(i, 1); else { if (d.heroes.some(h => DEFS[h].theme !== DEFS[id].theme)) d.heroes = []; if (d.heroes.length > 1) d.heroes.shift(); d.heroes.push(id); } Sound.play('play'); A.store(); SCR.edit(true); };
    /** 짧게 누르면 뺀다. 길게 누르면 자세히 본다. */
    const row = (id, label, fn, ...ch) => { let t, held; const b = el('button.strip' + (DEFS[id].type === 'hero' ? '.hero' : ''), { 'aria-label': label, onclick: () => { if (!held) fn(); held = false; }, onpointerdown: () => { held = false; t = setTimeout(() => { held = true; A.detail(id); }, 420); }, onpointerup: () => clearTimeout(t), onpointerleave: () => clearTimeout(t) }, ...ch); b.style.setProperty('--c', Relief.MAT[DEFS[id].nat].enamel); return b; };
    $('#deck').replaceChildren(el('div.top', { style: `right:${pw}px` }, seg([['add', '카드'], ['hero', '영웅']], part, k => { part = k; A.go('deck'); }, '보기')), ...pager(pw),
      el('div.ledger', { style: `width:${pw}px` }, el('h2', {}, d.name),
        el('div.list', {}, d.heroes.map(id => row(id, `${DEFS[id].name}, 영웅 빼기`, () => hero(id), ic(id), el('span', {}, DEFS[id].name))), list().filter(x => d.cards[x.id]).sort((a, b) => a.cost - b.cost).map(x => row(x.id, `${x.name} ${d.cards[x.id]}장, 1장 빼기`, () => change(x.id, -1), el('b', {}, x.cost), el('span', {}, x.name), el('em', {}, '×' + d.cards[x.id])))),
        el('div.foot', {}, el('div.curve', { 'aria-label': '비용 분포' }, [0, 1, 2, 3, 4, 5, 6, 7].map(c => el('div', {}, el('i', { style: `height:${curve(d, c) / max * 100}%` }), el('span', {}, c === 7 ? '7+' : c)))), el('p' + (err.length ? '.bad' : ''), {}, el('b', {}, n), ` / ${tune.deck_size}`), btn('완료', () => { edit = false; A.go('deck'); }, '.small'))));
    $('#deck .list').scrollTop = scroll; fades(); grid(items, area(54 * U, 8 * U, pw), { keep, tap: c => part === 'hero' ? hero(c.item.id) : change(c.item.id, 1), hold: c => A.detail(c.item.id), onpage: T.onpage });
  },
  /** 대전 준비: 두 진영의 풍경이 물결로 자른 종이를 사이에 두고 맞붙는다 */
  ready() {
    V.setStage('duel'); const L = rail(), W = innerWidth - L, foe = foes(), H = Math.min(innerHeight * .54, W * .27), y = innerHeight * .04 + H * .54; S.foe %= foe.length;
    const f = foe[S.foe]; V.setVista(themeOf(deck()) ?? 'east', themeOf(f) ?? 'east', .22).catch(() => {});
    const mv = k => i => { const m = k === 'foe' ? foe.length : S.decks.length; S[k] = (S[k] + i + m) % m; A.store(); A.go('ready'); };
    const one = (cls, label, d, set) => el('div.camp.' + cls, {}, step(-1, `${label} 이전 덱`, () => set(-1)), el('div', {}, el('small', {}, label), el('h2', {}, d.name)), step(1, `${label} 다음 덱`, () => set(1)));
    const mid = innerWidth / 2; pair(deck(), (L + mid) / 2, y, H); pair(f, (innerWidth + mid) / 2, y, H);
    const go = btn('시작', () => A.fight(foes()[S.foe]), '.go'); go.id = 'quick'; $('#ready').replaceChildren(one('me', '내 덱', deck(), mv('deck')), one('foe', '상대 덱', f, mv('foe')), el('div.level', {}, seg([[0, '쉬움'], [1, '보통'], [2, '어려움']], S.level, k => { S.level = k; A.store(); A.go('ready'); }, '상대 실력'), go));
  },
};
const curve = (d, c) => Object.entries(d.cards).reduce((a, [id, n]) => a + ((c === 7 ? DEFS[id].cost >= 7 : DEFS[id].cost === c) ? n : 0), 0);
const foes = () => [...STARTERS, ...S.decks.filter(d => !Engine.checkDeck(d).length && !STARTERS.some(x => x.name === d.name))];
const manage = () => {
  const d = deck(), i = el('input', { type: 'text', value: d.name, maxLength: 12, 'aria-label': '덱 이름' }), done = () => { A.store(); A.closeSheet(); A.go('deck'); }, base = STARTERS.find(x => x.name === d.name);
  A.sheet('덱 관리', '', i, btn('이름 저장', () => { d.name = i.value.trim() || d.name; done(); }), btn('이 덱 복사하기', () => { S.decks.push({ ...copy(d), name: (d.name + ' 2').slice(0, 12) }); S.deck = S.decks.length - 1; done(); }, '.dark'), btn('빈 덱 만들기', () => { S.decks.push({ name: '새 덱', heroes: [], cards: {} }); S.deck = S.decks.length - 1; part = 'hero'; done(); }, '.dark'), base ? btn('처음 구성으로 되돌리기', () => sure('처음 구성으로 되돌릴까요?', `${d.name}에서 바꾼 카드가 모두 사라져요.`, '되돌리기', () => { Object.assign(d, copy(base)); done(); }, manage), '.dark') : null, S.decks.length > 1 ? btn('이 덱 삭제하기', () => sure('이 덱을 삭제할까요?', `${d.name}은 되살릴 수 없어요.`, '삭제하기', () => { S.decks.splice(S.deck, 1); S.deck = Math.max(0, S.deck - 1); done(); }, manage), '.dark') : null, btn('닫기', A.closeSheet, '.dark'));
};
A.fight = foe => {
  const e = Engine.checkDeck(deck()); if (e.length) { A.sheet('덱을 완성해 주세요', '', el('p', {}, `${deck().name}: ${e.join(', ')}`), btn('덱 고치기', () => { A.closeSheet(); A.go('deck'); }), btn('닫기', A.closeSheet, '.dark')); return; }
  foe ??= STARTERS.filter(d => d.name !== deck().name)[Math.random() * (STARTERS.length - 1) | 0]; leave(); $('#tabs').hidden = true; Music.go('battle'); Battle.start(copy(deck()), copy(foe), S.level);
};
const leave = () => { A.closeDetail(); T.hold = T.typing = T.redraw = null; clearCards(heroes); clearCards(T.cards); for (const c of [...V.cards]) if (c.root.parent === V.tray || c.root.parent === V.lobby) V.removeCard(c); document.querySelectorAll('.scr').forEach(x => x.hidden = true); };
/** 왼쪽 메뉴 띠 */
const console_ = () => {
  const nav = ([k, n, i, fn]) => el('button.nav', { 'aria-current': k === tab ? 'page' : null, onclick: () => { Sound.play('tap'); (fn || (() => { edit = false; A.go(k); }))(); } }, el('i', {}, ic(i)), el('span', {}, n));
  $('#tabs').replaceChildren(...[['lobby', '로비', 'u-lobby'], ['deck', '덱', 'u-deck'], ['cards', '카드', 'u-cards'], ['ready', '대전', 'u-swords'], ['set', '설정', 'u-gear', A.settings]].map(nav));
};
const keyOf = b => b?.tagName === 'BUTTON' ? b.id || b.getAttribute('aria-label') || b.textContent : null;
A.go = t => { const f = document.activeElement?.matches?.(':focus-visible') ? keyOf(document.activeElement) : null; show(t); if (f) [...document.querySelectorAll('#ui button')].find(b => keyOf(b) === f && b.offsetParent)?.focus({ preventScroll: true }); };
const show = t => { tab = t; Music.go('lobby'); if (t !== 'deck') edit = false; leave(); document.body.dataset.tab = t; $('#tabs').hidden = false; $('#' + t).hidden = false; console_(); layout(); SCR[t](); };
/** 화면 크기에 맞춘 두 단위. --u는 자리와 크기, --f는 글자. 글자는 천천히 커진다. */
const layout = () => { const k = Math.min(innerHeight / 390, innerWidth / 760), q = document.documentElement.style; U = Math.max(.8, k ** .82); q.setProperty('--u', U + 'px'); q.setProperty('--f', Math.max(.92, k ** .5) + 'px'); q.setProperty('--h', innerHeight + 'px'); };
A.layout = layout;

/* ---------- 입력 ---------- */
let dn = null;
const cardAt = e => { const m = V.hit(e.clientX, e.clientY, [...T.cards, ...heroes].filter(c => V.cards.has(c)).map(c => c.mesh)); return m?.userData.card; };
const down = e => { if (big) { dn = { x: e.clientX, y: e.clientY, big: true }; return; } if (Battle.on) { Battle.down(e); return; } const c = cardAt(e); dn = { x: e.clientX, y: e.clientY, c }; if (c && T.hold && T.cards.includes(c)) dn.t = setTimeout(() => { if (dn?.c === c && !dn.moved) { T.hold(c); dn = null; } }, 420); };
const move = e => { if (big) { A.tilt((e.clientX / innerWidth - .26) * 2, (e.clientY / innerHeight - .5) * 2); return; } if (Battle.on) { Battle.move(e); return; } if (dn && Math.hypot(e.clientX - dn.x, e.clientY - dn.y) > 12) dn.moved = true; };
const up = e => { if (Battle.on && !dn?.big) { Battle.up(e); return; } const d = dn; dn = null; if (!d) return; clearTimeout(d.t); if (d.big) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10) A.closeDetail(); return; } const dx = e.clientX - d.x; if (T.cards.length && Math.abs(dx) > 50) { flip(dx < 0 ? 1 : -1); return; } if (tab === 'deck' && !edit && Math.abs(dx) > 50) { Sound.play('card'); slide = dx < 0 ? 1 : -1; pickDeck(0, slide); A.go('deck'); return; } if (d.moved || !d.c) return; if (T.cards.includes(d.c)) T.tap?.(d.c); else if (d.c.onpick) d.c.onpick(); else A.detail(d.c.item.id); };

A.start = async () => {
  try { await Promise.race([Promise.all(['700 20px Hahmlet', '800 20px Spectral', '400 16px "IBM Plex Sans KR"', '600 16px "IBM Plex Sans KR"'].map(f => document.fonts.load(f, '가 0'))), new Promise((_, no) => setTimeout(no, 4000))]); } catch {} /* 글꼴이 늦어도 4초 넘게 기다리지 않는다 */
  try { V.init($('#stage')); } catch (e) { A.sheet('3D 화면을 열 수 없어요', '', el('p', {}, '이 브라우저에서 WebGL이 꺼져 있어요. 다른 브라우저로 열어 주세요.')); throw e; } V.lost = off => off ? A.notice('그래픽 장치가 잠깐 멈췄어요. 돌아오기를 기다리고 있어요.', 0) : A.notice('');
  document.body.classList.toggle('touch', matchMedia('(pointer: coarse)').matches); $('#menu-btn').append(ic('u-gear')); $('#menu-btn').onclick = () => { Sound.play('tap'); A.settings(); }; $('#dev-btn').append(ic('u-dev')); $('#dev-btn').onclick = () => { Sound.play('tap'); Dev.toggle(); };
  const cv = $('#stage'); cv.addEventListener('pointerdown', e => { cv.setPointerCapture?.(e.pointerId); down(e); }); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointerleave', () => { if (Battle.on && !dn) Battle.leave(); }); cv.addEventListener('pointercancel', () => { dn = null; Battle.cancel?.(); });
  addEventListener('contextmenu', e => e.preventDefault()); addEventListener('keydown', e => { const open = !$('#sheet').hidden; if (e.key === ' ' && (open || big)) return; if (/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName) && e.key !== 'Escape') return; if (e.key === 'Escape') { if (big) A.closeDetail(); else if (!$('#sheet').hidden && !$('#sheet').classList.contains('result')) A.closeSheet(); else Battle.cancel(); } else if (e.key === ' ' && Battle.on) { e.preventDefault(); $('#main').click(); } else if (!Battle.on && !open && !big && /ArrowLeft|ArrowRight/.test(e.key)) flip(e.key === 'ArrowLeft' ? -1 : 1); });
  let rt; let lastW = innerWidth; addEventListener('resize', () => { clearTimeout(rt); if (T.typing?.() && innerWidth === lastW) { T.late = true; rt = setTimeout(() => T.redraw?.(), 160); return; } /* 글자판이 올라와 세로만 줄었다. 다시 그리면 글자판이 닫힌다 */ lastW = innerWidth; layout(); rt = setTimeout(() => { if (Battle.on) Battle.relayout(); else { const at = T.page; A.go(tab); if (at && T.cards.length) { T.page = at; deal(0); } } big?.pos(); V.regrade(); fades(); }, 160); });
  $('#turn button').onclick = async () => { $('#turn').classList.add('off'); try { await document.documentElement.requestFullscreen(); await screen.orientation.lock('landscape'); } catch {} };
  layout(); A.devMode(); A.go('lobby'); Relief.warm(); V.warmVista(); document.body.dataset.ready = '1';
  window.game = { get scene() { return Battle.on ? 'battle' : tab; }, get state() { return Battle.state; }, get busy() { return Battle.busy; }, press: q => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === q && b.offsetParent)?.click(), step: (n = 1, dt = 1 / 60) => { V.manual = true; for (let i = 0; i < n; i++) V.frame(dt); }, run: () => V.manual = false };
};
}
