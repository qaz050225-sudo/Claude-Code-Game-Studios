// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-27
// 로비, 덱, 카드, 대전 준비 화면과 설정. 전투는 battle.js.
{
const A = globalThis.App = {}, V = View, V3 = (...a) => new THREE.Vector3(...a);
const $ = A.$ = q => document.querySelector(q);
/** el('button.btn', {onclick}, 자식...) */
const el = A.el = (t, x = {}, ...ch) => { const [n, ...c] = t.split('.'), e = document.createElement(n); if (c.length) e.className = c.join(' '); for (const [k, v] of Object.entries(x)) if (v !== undefined && v !== null) k.startsWith('on') || k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...ch.flat().filter(c => c !== null && c !== undefined)); return e; };
const ic = A.ic = n => { const d = document.createElement('div'); d.innerHTML = `<svg class="ic" viewBox="0 0 512 512" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`; return d.firstChild; };
const step = (d, label, fn, cls = '') => el('button.step' + cls + (d > 0 ? '.next' : ''), { 'aria-label': label, onclick: () => { Sound.play('card_touch'); fn(); } }, ic('u-arrow'));
const btn = A.btn = (label, fn, cls = '', icon) => el('button.btn' + cls, { onclick: () => { Sound.play('ui_tap'); fn(); } }, icon ? ic(icon) : null, label);
/** 글자로 된 고르기. 고른 것은 색으로 채운다. */
const seg = (items, cur, fn, label) => el('div.seg', { role: 'group', 'aria-label': label }, items.map(([k, t, more]) => el('button', { 'aria-pressed': k === cur, 'aria-label': more ? t : null, onclick: () => { Sound.play('ui_tap'); fn(k); } }, t, more ?? null)));

/* ---------- 저장 ---------- */
const KEY = 'bitdol-1', copy = x => JSON.parse(JSON.stringify(x));
const obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {}, int = (x, d) => Number.isInteger(x) && x >= 0 ? x : d;
/** 저장된 값을 읽는다. 모르는 카드나 틀린 값만 빼고 나머지는 그대로 살린다. 통째로 깨졌으면 원본을 옆 칸에 남겨 둔다 */
A.read = raw => {
  let x = {}; try { x = obj(JSON.parse(raw)); } catch { try { localStorage.setItem(KEY + '-broken', raw); } catch {} }
  const S = { decks: copy(STARTERS), deck: 0, foe: 1, level: 1, mute: false, quiet: false, autoNext: false, sfx: 1, bgm: 1, dev: false, fx: 1, cards: {}, tune: {}, guide: !('decks' in x), ...x }; /* 안내는 처음 켠 사람에게만 저절로 나온다 */
  if (!Array.isArray(S.decks)) S.decks = copy(STARTERS); S.decks = S.decks.filter(d => d && typeof d === 'object').map(d => ({ ...d, name: String(d.name ?? '').trim().slice(0, 12) || '이름 없는 덱', heroes: [...new Set(Array.isArray(d.heroes) ? d.heroes : [])].filter(h => DEFS[h]?.type === 'hero').slice(0, 2), cards: Object.fromEntries(Object.entries(obj(d.cards)).filter(([id, n]) => DEFS[id] && DEFS[id].type !== 'hero' && Number.isInteger(n) && n > 0)) }));
  if (!S.decks.length) S.decks = copy(STARTERS); S.deck = Math.min(int(S.deck, 0), S.decks.length - 1); S.foe = int(S.foe, 1); S.level = Math.min(2, int(S.level, 1)); if (!(S.fx > 0)) S.fx = 1; for (const k of ['sfx', 'bgm']) if (!(S[k] > 0 && S[k] <= 2)) S[k] = 1; S.cards = obj(S.cards); S.tune = Object.fromEntries(Object.entries(obj(S.tune)).filter(([, v]) => Number.isFinite(v))); return S;
};
const S = A.save = A.read((() => { try { return localStorage.getItem(KEY) ?? '{}'; } catch { return '{}'; } })());
A.store = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); A.unsaved = false; } catch { if (!A.unsaved) { A.unsaved = true; A.notice('이 브라우저가 저장을 막고 있어요. 창을 닫으면 바꾼 덱이 사라져요.', 6); } } };
let noticeT; /** 화면 아래에 잠깐 뜨는 알림. sec이 0이면 계속 보인다 */
A.notice = (t, sec = 4) => { const n = $('#notice'); clearTimeout(noticeT); n.textContent = t || ''; n.hidden = !t; if (t && sec) noticeT = setTimeout(() => n.hidden = true, sec * 1000); };
const BASE = A.base = copy(DEFS);
/** 개발자 모드에서 바꾼 카드 수치를 적용 */
A.patchCards = () => { for (const id in DEFS) for (const k of ['cost', 'atk', 'hp']) if (k in BASE[id]) DEFS[id][k] = S.cards[id]?.[k] ?? BASE[id][k]; };
A.patchCards(); for (const [k, v] of Object.entries(S.tune)) if (CONFIG[k]) tune[k] = v; tune.fx = S.fx; Sound.muted = S.mute; Sound.loud = S.sfx; Music.muted = S.quiet; Music.loud = S.bgm;
const deck = A.deck = () => S.decks[S.deck];

/* ---------- 카드 문구 ---------- */
const KW = Object.keys(KEYWORDS), kwRe = new RegExp(`(${['출현', '일출', '일몰', '습득', '대비', '지식', '치명', '저항', '무자비', '회피', '포인트'].join('|')})`, 'g');
Relief.kw = new RegExp(kwRe.source);
A.rich = t => { const p = el('p'); String(t).split(kwRe).forEach((x, i) => p.append(i % 2 ? el('b', {}, x) : x)); return p; };
/** 효과 글을 한 문장에 한 줄씩. 낱말은 그대로 두고 자리만 나눈다 */
const effects = t => el('div.eff', {}, String(t).split(/\. (?=\S)/).map(x => A.rich(x)));
/** 영웅의 능력과 그것이 켜지는 자리. 대전 중에는 지금 켜졌는지도 적는다. on은 참, 거짓, 대전 밖이면 null */
const sides = (id, evolved, on) => { const back = DEFS[id].side === 'back'; return el('div.side' + (on == null ? '' : on ? '.on' : '.off'), {}, el('h3', {}, el('i.seat' + (back ? '.back' : ''), { 'aria-hidden': true }), Status.side(id), el('em', {}, on == null ? back ? '뒤에 있을 때 켜져요' : '앞에 나와 있을 때 켜져요' : on ? '켜짐' : back ? '꺼짐, 물러나면 켜져요' : '꺼짐, 나서면 켜져요')), effects(Status.text(id, evolved))); };
const words = (d, kw = d.kw) => { const t = [d.tag, d.text, d.evo?.text].join(' '); return KW.filter(k => kw.includes(k) || (k === '앞' || k === '뒤' ? Status.side(d.id) === k : new RegExp(k).test(t))); };
const TYPE = { unit: '유닛', spell: '주문', hero: '영웅' };

/* ---------- 카드 상세: 카드를 손에 들고 기울여 본다 ---------- */
let big = null, bigTilt = [0, 0], onclose;
/** o: {live(전투 중 상태), acts:[[이름, 함수, 클래스]], growth(Status.growth)}. 왼쪽 카드와 오른쪽 글은 같은 live 값과 Status의 같은 함수를 읽는다 */
A.detail = (id, o = {}) => {
  A.closeDetail(true); const d = DEFS[id], L = o.live, D = $('#detail'); Sound.play('card_touch');
  big = new V.Card(id, { ...(L ? { atk: L.atk, hp: L.hp, max: L.max, cost: L.cost, kw: L.kw, evolved: L.evolved, dead: L.dead } : {}), full: true }); big.body.castShadow = false; V.scene.add(big.root); V.cards.add(big); big.k = 14;
  const pos = () => { const H = Math.min(innerHeight * (Battle.on ? .92 : .84), innerWidth * .56), dep = Battle.on ? 5 : 13.3; big.place(V.screen(-.48, 0, dep), V.camQ().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(bigTilt[1] * .16, bigTilt[0] * .2, 0))), H / 1.4 / V.px(dep)); }; big.pos = pos; bigTilt = [0, 0]; pos();
  big.root.position.copy(Battle.on ? V.screen(-.46, -.35, 5.5) : V.screen(-.48, -.1, 13.3)); big.root.quaternion.copy(big.to.q); big.root.scale.setScalar(big.to.s * (Battle.on ? .72 : .9)); if (Battle.on) V.veil(.95); else { big.body.castShadow = true; dress(TONE[d.nat]); V.setWash({ a: Arena.home(d.theme, [id]), x: 1, look: 'detail' }); } V.tray.visible = false;
  const sign = n => (n > 0 ? '+' : '') + n, st = o.stats && !(d.type === 'spell') && el('table.stat', {}, el('tr', {}, ['', '처음', '지금', '변화'].map(x => el('th', {}, x))), el('tr', {}, el('th', {}, '공격력'), el('td', {}, o.stats.atk.base), el('td', {}, el('b', {}, o.stats.atk.now)), el('td', { className: o.stats.atk.diff > 0 ? 'up' : o.stats.atk.diff < 0 ? 'down' : '' }, o.stats.atk.diff ? sign(o.stats.atk.diff) : '없음')), el('tr', {}, el('th', {}, '체력'), el('td', {}, o.stats.hp.base), el('td', {}, el('b', {}, `${o.stats.hp.now}/${o.stats.hp.max}`)), el('td', { className: o.stats.hp.diff > 0 ? 'up' : o.stats.hp.diff < 0 ? 'down' : '' }, [o.stats.hp.diff && `최대 ${sign(o.stats.hp.diff)}`, o.stats.hp.hurt && `받은 피해 ${o.stats.hp.hurt}`].filter(Boolean).join(', ') || '없음')));
  /* 능력치가 달라진 까닭은 기록에서 수치가 맞는 것만 적는다. 판에 있는 동안 이어지는 변화다 */
  const now = o.notes?.length || o.why?.length ? el('ul.now', {}, (o.notes || []).map(x => el('li', {}, x)), (o.why || []).slice(-6).map(w => el('li', {}, `${w.r > 0 ? w.r + '라운드 ' : ''}${w.by || '까닭 모름'}: ${[w.a && `공격력 ${sign(w.a)}`, w.h && `체력 ${sign(w.h)}`].filter(Boolean).join(', ')}, 판에 있는 동안`))) : null;
  /* 지금 이어지는 효과를 먼저 적고, 진화로 무엇이 달라졌는지는 그 아래에 둔다 */
  const text = Status.text(id, L?.evolved), gain = d.evo && `공격력 +${d.evo.a}, 체력 +${d.evo.h}`, bar = g => el('div.grow', {}, el('p', {}, g.t, el('b', {}, `${g.n}/${g.of}`)), el('div.steps', { 'aria-hidden': true }, Array.from({ length: g.of }, (_, i) => el('i', { className: i < g.n ? 'on' : '' }))));
  const evo = d.evo && (L?.evolved ? [el('h3', {}, '진화로 달라진 것'), el('p', {}, gain), A.rich('진화 전, ' + d.text)] : [el('h3', {}, o.growth?.length ? '진화까지' : '진화 조건'), ...(o.growth?.length ? o.growth.map(bar) : [el('p', {}, condText(d))]), el('h3', {}, `진화하면 ${gain}`), effects(Status.fresh(id))]), ws = words(d, L?.kw), kin = madeBy(id), made = kin.length ? [el('h3', {}, '만들어지는 카드'), el('div.kin', {}, kin.map(k => { const c = el('canvas'), x = DEFS[k]; c.width = 168; c.height = 235; Plate.label(c, k, {}); return pressable(el('button', { 'aria-label': x.name + ' 자세히 보기' }, c, el('span', {}, el('b', {}, x.name), el('small', {}, `${Status.costText(k)}, ${TYPE[x.type]}`), Object.assign(A.rich(Status.text(k)), { className: 'say' }))), () => A.detail(k, { onclose: o.onclose })); }))] : null;
  D.replaceChildren(el('div.pane.rise', {}, el('div.scroll', {}, el('h2', {}, d.name), el('div.meta', {}, [THEMES[d.theme], TYPE[d.type], d.type !== 'hero' && Status.costText(id, L?.cost), L?.evolved && '진화 완료', d.token && '대전 중에 만들어져요'].filter(Boolean).join(', ')), d.type === 'hero' ? sides(id, L?.evolved, o.side) : text ? effects(text) : el('p', {}, '능력이 없는 유닛'), evo, made, now, st || null, ws.length ? el('dl', {}, ws.sort((a, b) => !ICONS[a] - !ICONS[b]).map(k => el(ICONS[k] ? 'div' : 'div.plain', {}, ICONS[k] ? ic(k) : null, el('dt', {}, k), el('dd', {}, KEYWORDS[k])))) : null), el('div.acts', {}, (o.acts || []).map(([t, f, c = '']) => btn(t, f, c)))), el('button.x', { 'aria-label': '닫기', onclick: () => { Sound.play('ui_tap'); A.closeDetail(); } }, ic('u-close'))); D.hidden = false; document.body.classList.add('detail-on'); fades(); onclose = o.onclose;
};
A.closeDetail = quiet => { if (!big) return; V.removeCard(big); big = null; $('#detail').hidden = true; document.body.classList.remove('detail-on'); V.tray.visible = !Battle.on; if (Battle.on) { if (quiet !== true) Battle.unveil(); } else if (quiet !== true) repaint(); onclose?.(); onclose = null; };
A.tilt = (x, y) => { bigTilt = [x, y]; big?.pos(); };
A.hasDetail = () => !!big;

/* ---------- 창 ---------- */
let sheetOut = null, sheetBack = null; const OUT = ['#lobby', '#deck', '#cards', '#ready', '#tabs', '#hud', '#corner', '#detail', '#dev'];
/** 창이 떠 있는 동안 뒤 화면은 눌리지도, 초점을 받지도 않는다 */
const fence = on => OUT.forEach(q => $(q).inert = on), fades = () => document.querySelectorAll('#sheet .scroll, .list, .pane .scroll').forEach(n => { const f = () => n.classList.toggle('more', n.scrollHeight - n.scrollTop - n.clientHeight > 6); n.onscroll = f; f(); }); A.fades = fades;
A.sheet = (title, cls, ...ch) => { const s = $('#sheet'); if (s.hidden) sheetBack = document.activeElement; sheetOut = null; fence(true); s.className = cls || ''; s.replaceChildren(el('div.box.rise', { role: 'dialog', 'aria-label': title, tabIndex: -1 }, el('div.scroll', {}, el('h2', {}, title), ...ch))); s.hidden = false; s.querySelector('.box').focus({ preventScroll: true }); fades(); };
A.onSheet = f => { sheetOut = f; };
A.closeSheet = () => { $('#sheet').hidden = true; fence(false); const f = sheetOut; sheetOut = null; f?.(); if (sheetBack?.isConnected) sheetBack.focus({ preventScroll: true }); sheetBack = null; };
/** 되돌릴 수 없는 일은 한 번 더 묻는다 */
const sure = (title, text, yes, fn, back) => A.sheet(title, '', el('p', {}, text), btn(yes, fn), btn('그만두기', back, '.dark'));
const toggle = (label, on, fn) => el('label', {}, label, el('input', { type: 'checkbox', checked: on, onchange: e => { Sound.play('ui_tap'); fn(e.target.checked); A.store(); } }));
/** 소리 크기. 끄더라도 고른 크기는 남아 있다 */
const loud = (label, cur, fn) => el('label', {}, label, seg([[0, '끔'], [.45, '작게'], [1, '보통'], [1.6, '크게']], cur, k => { fn(k); A.store(); A.settings(); }, label));
A.settings = () => A.sheet('설정', '',
  loud('배경 음악', S.quiet ? 0 : S.bgm, k => { S.quiet = Music.muted = !k; if (k) S.bgm = Music.loud = k; }),
  loud('효과음', S.mute ? 0 : S.sfx, k => { S.mute = Sound.muted = !k; if (k) S.sfx = Sound.loud = k; Sound.vol(); }),
  el('label', {}, '이펙트', seg([[.4, '잔잔하게'], [1, '화려하게']], S.fx, k => { S.fx = tune.fx = k; A.store(); A.settings(); }, '이펙트')),
  toggle('상대 주문 저절로 넘기기', S.autoNext, v => { S.autoNext = v; Battle.autoNext(); }),
  toggle('대전 안내', S.guide, v => { S.guide = v; if (Battle.on) Battle.hud(); }),
  toggle('개발자 모드', S.dev, v => { S.dev = v; A.devMode(); }),
  el('div.two', {}, Battle.on ? btn('항복하기', () => sure('항복할까요?', '이번 대전은 패배로 끝나요.', '항복하기', () => { A.closeSheet(); Battle.surrender(); }, A.settings)) : null, btn('닫기', A.closeSheet, '.dark')),
  el('p.fine', {}, 'Even after. 아이콘: game-icons.net의 Lorc, Delapouite와 기여자들, CC BY 3.0. 글꼴: Hahmlet, Spectral, IBM Plex Sans KR, OFL. 3D: three.js, MIT.'));
A.devMode = () => { $('#dev-btn').hidden = !S.dev; document.body.classList.toggle('dev-on', S.dev); if (!S.dev) { $('#dev').hidden = true; Battle.peek = Battle.both = Battle.auto = false; } };

/* ---------- 색: 바탕은 고른 덱이 싸울 전장의 풍경이고, 단추의 색만 덱 계열을 따른다 ---------- */
const TONE = { a: ['#a23d2a', '#b64a34'], b: ['#38599f', '#4a6db8'], c: ['#1c6f50', '#227a58'], f: ['#a04168', '#b04c75'], u: ['#28628f', '#3678aa'], p: ['#14706f', '#1a7c7a'] }; TONE.h = TONE.f;
const toneOf = d => DEFS[d.heroes[0]]?.nat ?? 'u', dress = ([a, b]) => { const q = document.documentElement.style; q.setProperty('--act', a); q.setProperty('--act2', b); };
let repaint = () => {}, painted = false;
/** 화면을 칠한다. f를 주면 카드 자리가 비스듬히 갈려 상대 덱의 전장이 함께 놓인다 */
const paint = (d, f) => { repaint = () => { const x = col(), at = q => Arena.home(themeOf(q), q.heroes); dress(TONE[toneOf(d)]); V.setWash({ a: at(d), b: f && at(f), x, split: f && x + (innerWidth - x) / 2 }, !painted); painted = true; }; repaint(); };

/* ---------- 카드 벽: 위아래로 밀어 넘긴다. 눌리는 것은 DOM 단추이고, 보이는 줄의 카드만 만든다 ---------- */
const T = { live: new Map(), spare: new Map() }, DEEP = 13.6;
const px2w = (x, y, d) => V.screen(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, d);
const clearCards = a => { for (const c of a.splice(0)) V.removeCard(c); };
/** 짧게 누르면 tap, 길게 누르거나 오른쪽 단추면 long */
const pressable = (b, tap, long) => { let t, held = false, x, y; const off = () => clearTimeout(t), go = () => { held = true; long(); }; b.onclick = () => { off(); if (!held) tap(); held = false; }; if (long) { b.onpointerdown = e => { held = false; x = e.clientX; y = e.clientY; off(); if (!e.button) t = setTimeout(go, 420); }; b.onpointermove = e => { if (Math.hypot(e.clientX - x, e.clientY - y) > 12) off(); }; b.onpointerup = b.onpointerleave = b.onpointercancel = off; b.oncontextmenu = e => { e.preventDefault(); if (!held) { off(); long(); } }; } return b; };
/** 벽을 비운다. keep이면 카드를 버리지 않고 다음 벽에서 다시 쓴다 */
const strip = keep => { for (const L of T.live.values()) for (const c of L.cards) if (keep) (T.spare.get(c.key) ?? T.spare.set(c.key, []).get(c.key)).push(c); else V.removeCard(c); T.live.clear(); if (!keep) { sweep(); T.box?.remove(); T.box = null; } };
const sweep = () => { for (const L of T.spare.values()) L.forEach(c => V.removeCard(c)); T.spare.clear(); };
/** o: {w 칸 너비, h 너비에서 칸 높이를 셈하는 함수, cards(항목, 칸 너비, 칸 높이) → [{id, x, y, h, n, dim}] 칸 한가운데가 0, cell(항목) → 단추, keep 보던 자리 지키기} */
const wall = (host, items, o) => {
  const x0 = col(), W = innerWidth - x0 - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sr')) || 0), side = 26 * U, gap = 14 * U, top = 22 * U, cols = Math.max(2, Math.round((W - 2 * side + gap) / (o.w * U + gap))), cw = (W - 2 * side - (cols - 1) * gap) / cols, ch = o.h(cw), pitch = ch + 16 * U, rows = Math.ceil(items.length / cols), was = o.keep ? T.at || 0 : 0;
  strip(true); T.box?.remove(); const run = el('div.run', { style: `height:${rows ? rows * pitch - 16 * U + top * 2 : 0}px` }), box = T.box = el('div.wall', { style: `left:${x0}px`, tabIndex: -1 }, run); host.append(box); box.scrollTop = was; if (o.at !== undefined) { const y = top + (o.at / cols | 0) * pitch; if (y < box.scrollTop || y + ch > box.scrollTop + innerHeight) box.scrollTop = y - (innerHeight - ch) / 2; } /* 고른 것이 처음부터 보이게 */
  let first = true;
  const draw = () => {
    if (!box.isConnected) return; const y0 = box.scrollTop; T.at = y0; const a = Math.max(0, Math.floor((y0 - top) / pitch) - (first ? 0 : 1)), z = Math.min(rows, Math.ceil((y0 + innerHeight - top) / pitch) + (first ? 0 : 1));
    for (const [i, L] of T.live) { const q = i / cols | 0; if (q < a || q >= z) { L.cards.forEach(c => V.removeCard(c)); L.b.remove(); T.live.delete(i); } }
    for (let i = a * cols; i < Math.min(items.length, z * cols); i++) {
      const cx = x0 + side + (i % cols) * (cw + gap) + cw / 2, cy = top + (i / cols | 0) * pitch + ch / 2; let L = T.live.get(i), fresh = !L;
      if (fresh) {
        const b = o.cell(items[i]); b.classList.add('cell'); b.style.cssText += `left:${cx - x0 - cw / 2}px;top:${cy - ch / 2}px;width:${cw}px;height:${ch}px`; run.append(b); L = { b, cards: [] }; T.live.set(i, L);
        for (const q of o.cards(items[i], cw, ch)) { const key = q.id + ':' + Math.round(q.h), old = T.spare.get(key)?.shift(), c = old ?? V.addCard(q.id, { n: q.n || 0, cap: !!q.cap }, V.tray); c.later = true; c.key = key; c.slot = q; c.item = items[i]; c.k = 13; if (old) c.set({ n: q.n || 0, cap: !!q.cap }); if ((c.piled || 0) !== (q.n || 0)) { c.stack(q.n || 0); c.piled = q.n || 0; } c.u.uDim.value = q.dim || 0; c.old = !!old; L.cards.push(c); }
        b.onpointerenter = () => L.cards.forEach(c => { c.to.s = c.size * 1.035; }); b.addEventListener('pointerleave', () => L.cards.forEach(c => { c.to.s = c.size; }));
      }
      for (const c of L.cards) { const p = px2w(cx + c.slot.x, cy - y0 + c.slot.y, DEEP), k = c.size = c.slot.h / 1.4 / V.px(DEEP); c.place(p, V.faceQ(), k, !first && (fresh || y0 !== last)); if (first && fresh && !c.old) { c.root.position.copy(p).y -= .16; c.root.quaternion.copy(c.to.q); c.root.scale.setScalar(k * .94); } }
    }
    last = y0; if (first) { sweep(); first = false; }
  };
  let last = box.scrollTop, due = 0; box.onscroll = () => { due ||= requestAnimationFrame(() => { due = 0; draw(); }); }; draw(); return box;
};

/* ---------- 화면들 ---------- */
/** 글자를 자모로 푼다. '발'까지 친 순간에도 '바람'이 찾아져서, 한글을 치는 동안 결과가 깜빡이지 않는다 */
const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'], JUNG = 'ㅏ ㅐ ㅑ ㅒ ㅓ ㅔ ㅕ ㅖ ㅗ ㅗㅏ ㅗㅐ ㅗㅣ ㅛ ㅜ ㅜㅓ ㅜㅔ ㅜㅣ ㅠ ㅡ ㅡㅣ ㅣ'.split(' '), JONG = ['', ...'ㄱ ㄲ ㄱㅅ ㄴ ㄴㅈ ㄴㅎ ㄷ ㄹ ㄹㄱ ㄹㅁ ㄹㅂ ㄹㅅ ㄹㅌ ㄹㅍ ㄹㅎ ㅁ ㅂ ㅂㅅ ㅅ ㅆ ㅇ ㅈ ㅊ ㅋ ㅌ ㅍ ㅎ'.split(' ')];
const spread = (t, first) => [...String(t ?? '').toLowerCase().replace(/\s/g, '')].map(c => { const n = c.charCodeAt(0) - 0xAC00; return n < 0 || n > 11171 ? c : first ? CHO[n / 588 | 0] : CHO[n / 588 | 0] + JUNG[(n % 588) / 28 | 0] + JONG[n % 28]; }).join('');
/** 찾는 말로 시작하는 이름은 3, 이름에 있으면 2, 두 글자가 넘고 효과에 있으면 1, 없으면 0. 첫소리만 쳐도(ㅂㄹ) 이름을 찾는다 */
A.match = (d, q) => { const w = q.replace(/\s/g, ''); if (!w) return 2; if (/^[ㄱ-ㅎ]+$/.test(w)) return spread(d.name, true).includes(w) ? 2 : 0; const k = spread(w), n = spread(d.name); return n.startsWith(k) ? 3 : n.includes(k) ? 2 : w.length > 1 && spread([d.tag, ...d.kw, d.text, d.evo?.text].join(' ')).includes(k) ? 1 : 0; };
/** 카드 찾기 조건. 아무것도 고르지 않은 갈래는 가리지 않는다. cost 7은 7 이상 */
const seek = { q: '', nat: '', cost: 0, type: '' }, blankSeek = { ...seek }, seeking = () => !!(seek.q.trim() || seek.nat || seek.cost || seek.type);
const found = () => [...list(), ...Object.values(DEFS).filter(d => d.token)].filter(d => (!seek.nat || d.theme === seek.nat) && (!seek.type || d.type === seek.type) && (!seek.cost || (seek.cost === 7 ? d.cost >= 7 : d.cost === seek.cost))).map(d => [A.match(d, seek.q), d]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).map(x => ({ id: x[1].id }));
let tab = 'lobby', part = 'add', edit = false, heroes = [];
const list = () => { const k = d => [{ hero: 0, unit: 1, spell: 1 }[d.type], 'cabfup'.indexOf(d.nat), d.cost ?? 0]; return Object.values(DEFS).filter(d => !d.token).sort((a, b) => { const x = k(a), y = k(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; }); };
let U = 1; /** 글 자리의 너비 */ const col = () => Math.max(250 * U, 236) + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sl')) || 0);
/** 영웅 두 장을 나란히 세운다. h는 카드 높이 */
const pair = (d, x, y, h, full = h > 150) => d.heroes.forEach((id, i) => { const k = d.heroes.length < 2 ? 0 : i ? 1 : -1, c = V.addCard(id, { full }, V.tray), at = px2w(x + k * h * .385, y, DEEP); c.k = 10; c.place(at, V.faceQ(), h / 1.4 / V.px(DEEP)); c.root.position.copy(at).y -= .2; c.root.quaternion.copy(c.to.q); c.root.scale.setScalar(c.to.s * .96); c.item = { id }; heroes.push(c); });
const themeOf = d => DEFS[d.heroes[0]]?.theme;
/** 기본 덱이 싸우는 방식 한 줄. 영웅 짝을 바꾼 덱에는 맞지 않으므로 적지 않는다 */
const HOW = { 'dawn,war': '포인트를 빨리 모아 무신으로 때려요', 'scholar,taoist': '주문을 이어 써서 멀리서 쓰러뜨려요', 'hana,haru': '작은 유닛을 잇달아 불러 키워요', 'dawn,guardian': '두 영웅을 회복하며 유닛을 키워요', 'admiral,scholar': '주문으로 하나씩 걷어 내며 버텨요', 'gunner,navigator': '함선을 모아 싸게 내고 포를 쏴요', 'inventor,smith': '가만히 두어도 포인트와 공격이 쌓여요', 'genielord,magus': '불씨를 이어 쓰며 정령을 키워요', 'greatbird,sunking': '정신을 키워 태양 병사로 판을 채워요', 'duneprince,windlady': '포인트로 왕자를 키워 크게 때려요', 'lionking,orator': '유닛을 소환할수록 포인트가 쌓여요', 'duneprince,magus': '불씨로 깎고 왕자가 마무리해요' };
const howOf = d => HOW[[...d.heroes].sort().join()];
/** 덱 이름 글자 크기. 가장 긴 낱말이 글 자리에 들어가게 줄인다 */
const fitName = t => Math.max(25, Math.min(47, 203 / Math.max(...t.split(/\s+/).map(w => w.length))));
/** 로비와 덱 화면의 왼쪽: 덱 이름, 상태 한 줄, 할 일 둘 */
/** 고른 덱을 고치러 간다. 영웅이 모자라면 영웅부터 */
const mend = () => { edit = true; part = deck().heroes.length < 2 ? 'hero' : 'add'; T.at = 0; A.go('deck'); };
const cover = (d, ...acts) => { const e = Engine.checkDeck(d); return el('div.col.cover', {}, el('h2', { style: `--n:${fitName(d.name)}` }, d.name), el('p' + (e.length ? '.bad' : ''), {}, e.length ? e[0] : `${THEMES[themeOf(d)]}, ${deckCount(d)}장`), el('div.acts', {}, acts)); };
const SCR = {
  /** 로비: 지금 덱의 영웅 두 장과 대전 단추 */
  lobby() {
    V.setStage('lobby'); const d = deck(), x = col(), W = innerWidth - x; paint(d); pair(d, x + W / 2, innerHeight / 2, Math.min(innerHeight * .8, (W - 72 * U) / 1.49));
    const play = Engine.checkDeck(d).length ? btn('덱 고치기', mend) : btn('대전', () => A.go('ready'), '', 'u-swords'); play.id = 'play'; $('#lobby').replaceChildren(cover(d, play, btn('덱 바꾸기', () => A.go('deck'), '.dark')));
  },
  /** 카드: 왼쪽에서 거르고 오른쪽에서 밀어 본다 */
  cards() {
    V.setStage('tray'); paint(deck()); const host = $('#cards'), hits = el('span', { role: 'status' }), clear = btn('조건 지우기', () => { Object.assign(seek, blankSeek); A.go('cards'); }, '.text'), none = el('p.none', { style: `left:${col()}px`, hidden: true }, '맞는 카드가 없어요');
    let was = null, t; const draw = (keep, force) => { const items = found(), key = items.map(x => x.id).join(); hits.textContent = `${items.length}장`; none.hidden = items.length > 0; clear.hidden = !seeking(); if (key === was && !force) return; was = key; wall(host, items, { w: 106, h: w => w * 1.4, keep, cards: (it, w, h) => [{ id: it.id, x: 0, y: 0, h }], cell: it => pressable(el('button', { 'aria-label': DEFS[it.id].name }), () => A.detail(it.id)) }); };
    const chips = (k, items, label) => el('div.chips.' + k, { role: 'group', 'aria-label': label }, items.map(([v, name, say]) => el('button', { 'aria-pressed': seek[k] === v, 'aria-label': say, onclick: e => { Sound.play('ui_tap'); const b = e.currentTarget; seek[k] = seek[k] === v ? blankSeek[k] : v; for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b && !!seek[k]); draw(); } }, el('i', {}, name))));
    const q = el('input', { type: 'text', value: seek.q, maxLength: 16, placeholder: '이름이나 효과', 'aria-label': '카드 이름이나 효과로 찾기', enterKeyHint: 'search', autocomplete: 'off', spellcheck: false, oninput: () => { seek.q = q.value; wipe.hidden = !q.value; clearTimeout(t); t = setTimeout(() => tab === 'cards' && q.isConnected && draw(), 90); }, onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) q.blur(); if (e.key === 'Escape') { e.stopPropagation(); if (q.value) { q.value = ''; q.oninput(); } else q.blur(); } }, onblur: () => { if (T.late) { T.late = false; dispatchEvent(new Event('resize')); } } }), wipe = el('button.x', { 'aria-label': '찾는 말 지우기', hidden: !seek.q, onclick: () => { q.value = ''; q.oninput(); q.focus(); } }, ic('u-close'));
    T.typing = () => document.activeElement === q; T.redraw = () => draw(true, true);
    host.replaceChildren(el('div.col.finder', {}, el('div.q', {}, ic('u-search'), q, wipe), chips('nat', Object.entries(THEMES), '세력'), chips('type', Object.entries(TYPE).sort((a, b) => (b[0] === 'hero') - (a[0] === 'hero')), '종류'), chips('cost', [1, 2, 3, 4, 5, 6, 7].map(n => [n, n === 7 ? '7+' : String(n), n === 7 ? '비용 7 이상' : `비용 ${n}`]), '비용'), el('div.hits', {}, hits, clear)), none);
    draw(T.back === 'cards'); T.back = null;
  },
  /** 덱: 가진 덱을 한눈에 늘어놓고 누르면 고른다 */
  deck(keep) {
    if (edit) return SCR.edit(keep); V.setStage('tray'); const d = deck(); paint(d);
    const c = cover(d, btn('덱 고치기', mend), btn('덱 관리', manage, '.dark')); if (howOf(d)) c.querySelector('p').after(el('p.how', {}, howOf(d))); $('#deck').replaceChildren(c);
    wall($('#deck'), S.decks.map((x, i) => ({ d: x, i })), { w: 172, h: w => w * .66 + 34 * U, keep, at: S.deck, cards: ({ d, i }, w, h) => { const H = w * .655; return d.heroes.map((id, k) => ({ id, x: d.heroes.length < 2 ? 0 : (k ? 1 : -1) * H * .385, y: -17 * U, h: H })); },
      cell: ({ d, i }) => el('button.deckcell', { 'aria-pressed': i === S.deck, onclick: () => { if (i === S.deck) return; Sound.play('card_touch'); S.deck = i; A.store(); refocus(() => SCR.deck(true)); } }, d.heroes.length ? null : el('i', {}, '영웅 없음'), el('span', {}, d.name)) });
  },
  /** 덱 고치기: 오른쪽에서 넣고, 왼쪽 목록에서 뺀다 */
  edit(keep) {
    V.setStage('tray'); const d = deck(), n = deckCount(d), err = Engine.checkDeck(d), max = Math.max(4, ...[0, 1, 2, 3, 4, 5, 6, 7].map(c => curve(d, c))), bad = Status.deckIssues(d), off = k => bad.some(x => x.at === k), th = themeOf(d), scroll = $('#deck .list')?.scrollTop || 0; paint(d); $('#tabs').hidden = true;
    const items = part === 'hero' ? list().filter(x => x.type === 'hero').map(x => ({ id: x.id, on: d.heroes.includes(x.id) })) : list().filter(x => x.type !== 'hero' && x.theme === (th ?? x.theme)).map(x => ({ id: x.id, n: d.cards[x.id] || 0, cap: (d.cards[x.id] || 0) >= tune.copies })), again = () => { A.store(); refocus(() => SCR.edit(true)); };
    const change = (id, k) => { const v = Math.max(0, Math.min(tune.copies, (d.cards[id] || 0) + k)); if (v === (d.cards[id] || 0)) { Sound.play('denied'); return; } if (v) d.cards[id] = v; else delete d.cards[id]; Sound.play(k > 0 ? 'stack_lay' : 'card_out'); again(); };
    const hero = id => { const i = d.heroes.indexOf(id); if (i >= 0) d.heroes.splice(i, 1); else { const t = DEFS[id].theme, old = Object.entries(d.cards).filter(([c]) => DEFS[c].theme !== t), turn = clear => { if (clear) for (const [c] of old) delete d.cards[c]; d.heroes = [id]; A.closeSheet(); Sound.play('place_s'); again(); };
      if (old.length && (th ?? DEFS[old[0][0]].theme) !== t) { const from = THEMES[DEFS[old[0][0]].theme], k = old.reduce((a, [, n]) => a + n, 0); A.sheet(`${THEMES[t]} 덱으로 바꿀까요?`, '', el('p', {}, `한 덱에는 한 세력만 담을 수 있어요. ${d.heroes.length ? `지금 영웅 ${d.heroes.length}명은 빠지고, ` : ''}${from} 카드 ${k}장은 함께 쓸 수 없어요.`), btn(`영웅을 바꾸고 카드 ${k}장 비우기`, () => turn(true)), btn('영웅만 바꾸기', () => turn(false), '.dark'), btn('그만두기', A.closeSheet, '.dark')); return; }
      if (d.heroes.some(h => DEFS[h].theme !== t)) d.heroes = []; if (d.heroes.length > 1) d.heroes.shift(); d.heroes.push(id); } Sound.play('place_s'); again(); };
    const row = (id, label, fn, ...ch) => { const b = pressable(el('button.strip', { 'aria-label': label }, ...ch), fn, () => A.detail(id)); b.style.setProperty('--c', Relief.MAT[DEFS[id].nat].enamel); return b; };
    $('#deck').replaceChildren(el('div.col.edit', {}, el('header', {}, el('h2', {}, d.name), el('p' + (n === tune.deck_size ? '' : '.bad'), {}, el('b', {}, n), ` / ${tune.deck_size}`)), seg([['add', '카드'], ['hero', '영웅', el('small' + (off('hero') ? '.bad' : ''), {}, `${d.heroes.length}/2`)]], part, k => { part = k; T.at = 0; SCR.edit(); }, '보기'), bad.length ? el('p.why.bad', { role: 'status' }, bad[0].t) : Status.deckHint(d) ? el('p.why', { role: 'status' }, Status.deckHint(d)) : null,
      el('div.list', {}, d.heroes.map(id => row(id, `${DEFS[id].name}, 영웅 빼기`, () => hero(id), el('b', {}, ic(id)), el('span', {}, DEFS[id].name))), list().filter(x => d.cards[x.id]).sort((a, b) => a.cost - b.cost).map(x => row(x.id, `${x.name} ${d.cards[x.id]}장, 1장 빼기`, () => change(x.id, -1), el('b', {}, x.cost), el('span', {}, x.name), el('em', {}, '×' + d.cards[x.id])))),
      el('div.foot', {}, el('div.curve', { role: 'img', 'aria-label': '비용 분포: ' + [0, 1, 2, 3, 4, 5, 6, 7].map(c => `${c}${c === 7 ? ' 이상' : ''} ${curve(d, c)}장`).join(', ') }, [0, 1, 2, 3, 4, 5, 6, 7].map(c => el('div', {}, el('em', {}, curve(d, c) || ''), el('i', { style: `height:${curve(d, c) / max * 100}%` }), el('span', {}, c === 7 ? '7+' : c)))), btn('완료', () => { edit = false; T.at = 0; A.go('deck'); }))));
    $('#deck .list').scrollTop = scroll; fades(); wall($('#deck'), items, { w: 106, h: w => w * 1.4, keep, cards: (it, w, h) => [{ id: it.id, x: 0, y: 0, h, n: it.n, cap: it.cap }], cell: it => pressable(el('button', part === 'hero' ? { 'aria-label': `${DEFS[it.id].name} 고르기`, 'aria-pressed': it.on } : { 'aria-label': `${DEFS[it.id].name} 넣기` }), () => part === 'hero' ? hero(it.id) : change(it.id, 1), () => A.detail(it.id)) });
  },
  /** 대전 준비: 내 덱의 색과 상대 덱의 색이 나란히 놓인다 */
  ready() {
    V.setStage('duel'); const x = col(), W = (innerWidth - x) / 2, foe = foes(), H = Math.min(innerHeight * .56, (W - 46 * U) / 1.49), y = innerHeight * .44; S.foe %= foe.length; const f = foe[S.foe], d = deck(); paint(d, f);
    const mv = k => i => { const m = k === 'foe' ? foe.length : S.decks.length; S[k] = (S[k] + i + m) % m; A.store(); A.go('ready'); };
    const one = (label, d, left, set, bad) => el('div.camp', { style: `left:${left}px;width:${W}px;top:${y + H / 2 + 12 * U}px` }, step(-1, `${label} 이전 덱`, () => set(-1)), el('div', {}, el('p', {}, label), el('h2', {}, d.name), el('p.how' + (bad ? '.bad' : ''), {}, bad || howOf(d) || THEMES[themeOf(d)] || '')), step(1, `${label} 다음 덱`, () => set(1)));
    pair(d, x + W / 2, y, H, H > 300); pair(f, x + W * 1.5, y, H, H > 300); /* 작은 화면에서는 읽히지 않는 효과 글 대신 그림과 이름을 키우고, 싸우는 방식은 아래 한 줄로 적는다 */ const bad = Engine.checkDeck(d)[0], go = bad ? btn('덱 고치기', mend) : btn('시작', () => A.fight(foes()[S.foe]), '', 'u-swords'); go.id = 'quick';
    $('#ready').replaceChildren(el('div.col.cover', {}, el('div.level', { role: 'group', 'aria-label': '상대 실력' }, [[0, '쉬움'], [1, '보통'], [2, '어려움']].map(([k, t]) => el('button', { 'aria-pressed': k === S.level, onclick: () => { Sound.play('ui_tap'); S.level = k; A.store(); A.go('ready'); } }, t, el('i', { 'aria-hidden': true }, [0, 1, 2].map(n => el('i' + (n <= k ? '.on' : ''))))))) , el('div.acts', {}, go)), one('내 덱', d, x, mv('deck'), bad), one('상대 덱', f, x + W, mv('foe')));
  },
};
const curve = (d, c) => Object.entries(d.cards).reduce((a, [id, n]) => a + ((c === 7 ? DEFS[id].cost >= 7 : DEFS[id].cost === c) ? n : 0), 0);
const foes = () => [...STARTERS, ...S.decks.filter(d => !Engine.checkDeck(d).length && !STARTERS.some(x => x.name === d.name))];
const manage = () => {
  const d = deck(), i = el('input', { type: 'text', value: d.name, maxLength: 12, 'aria-label': '덱 이름' }), done = () => { A.store(); A.closeSheet(); A.go('deck'); }, base = STARTERS.find(x => x.name === d.name), lack = STARTERS.filter(x => !S.decks.some(y => y.name === x.name));
  A.sheet('덱 관리', '', i, btn('이름 저장', () => { d.name = i.value.trim() || d.name; done(); }), btn('이 덱 복사하기', () => { S.decks.push({ ...copy(d), name: (d.name + ' 2').slice(0, 12) }); S.deck = S.decks.length - 1; done(); }, '.dark'), ...(lack.length ? [btn(`없는 기본 덱 받기 (${lack.length}개)`, () => { S.decks.push(...copy(lack)); S.deck = S.decks.length - lack.length; done(); }, '.dark')] : []), btn('빈 덱 만들기', () => { S.decks.push({ name: '새 덱', heroes: [], cards: {} }); S.deck = S.decks.length - 1; part = 'hero'; done(); }, '.dark'), base ? btn('처음 구성으로 되돌리기', () => sure('처음 구성으로 되돌릴까요?', `${d.name}에서 바꾼 카드가 모두 사라져요.`, '되돌리기', () => { Object.assign(d, copy(base)); done(); }, manage), '.dark') : null, S.decks.length > 1 ? btn('이 덱 삭제하기', () => sure('이 덱을 삭제할까요?', `${d.name}은 되살릴 수 없어요.`, '삭제하기', () => { S.decks.splice(S.deck, 1); S.deck = Math.max(0, S.deck - 1); done(); }, manage), '.dark') : null, btn('닫기', A.closeSheet, '.dark'));
};
A.fight = foe => {
  const e = Engine.checkDeck(deck()); if (e.length) { A.sheet('덱을 완성해 주세요', '', el('p', {}, `${deck().name}: ${e.join(', ')}`), btn('덱 고치기', () => { A.closeSheet(); A.go('deck'); }), btn('닫기', A.closeSheet, '.dark')); return; }
  foe ??= STARTERS.filter(d => d.name !== deck().name)[Math.random() * (STARTERS.length - 1) | 0]; leave(); $('#tabs').hidden = true; Music.go('battle', themeOf(deck())); Battle.start(copy(deck()), copy(foe), S.level);
};
const leave = () => { A.closeDetail(); T.typing = T.redraw = null; clearCards(heroes); strip(); for (const c of [...V.cards]) if (c.root.parent === V.tray || c.root.parent === V.lobby) V.removeCard(c); document.querySelectorAll('.scr').forEach(x => x.hidden = true); };
/** 글 자리 맨 위의 메뉴 */
const console_ = () => $('#tabs').replaceChildren(...[['lobby', '로비', 'u-lobby'], ['deck', '덱', 'u-deck'], ['cards', '카드', 'u-cards'], ['ready', '대전', 'u-battle'], ['set', '설정', 'u-gear', A.settings]].map(([k, n, i, fn]) => el('button.nav', { 'aria-current': k === tab ? 'page' : null, onclick: () => { Sound.play('ui_tap'); (fn || (() => { edit = false; A.go(k); }))(); } }, ic(i), n)));
const keyOf = b => b?.tagName === 'BUTTON' ? b.id || b.getAttribute('aria-label') || b.textContent : null;
/** 화면을 다시 그려도 글자판으로 옮겨 다니던 초점을 지킨다 */
const refocus = fn => { const f = document.activeElement?.matches?.(':focus-visible') ? keyOf(document.activeElement) : null; fn(); if (f) [...document.querySelectorAll('#ui button')].find(b => keyOf(b) === f && b.offsetParent)?.focus({ preventScroll: true }); };
A.go = t => refocus(() => show(t));
const show = t => { const same = tab === t; tab = t; Music.go('lobby'); if (t !== 'deck') edit = false; leave(); document.body.dataset.tab = t; $('#tabs').hidden = false; $('#' + t).hidden = false; console_(); layout(); SCR[t](same && t === 'deck'); };
/** 화면 크기에 맞춘 두 단위. --u는 자리와 크기, --f는 글자. 글자는 천천히 커진다. */
const layout = () => { const k = Math.min(innerHeight / 390, innerWidth / 760), q = document.documentElement.style; U = Math.max(.8, k ** .82); q.setProperty('--u', U + 'px'); q.setProperty('--f', Math.max(.92, k ** .5) + 'px'); q.setProperty('--h', innerHeight + 'px'); };
A.layout = layout;

/* ---------- 입력 ---------- */
let dn = null;
const cardAt = e => V.hit(e.clientX, e.clientY, heroes.filter(c => V.cards.has(c)).map(c => c.mesh))?.userData.card;
const down = e => { if (big) { dn = { x: e.clientX, y: e.clientY, big: true }; return; } if (Battle.on) { Battle.down(e); return; } const c = cardAt(e); dn = { x: e.clientX, y: e.clientY, c }; };
const move = e => { if (big) { A.tilt((e.clientX / innerWidth - .26) * 2, (e.clientY / innerHeight - .5) * 2); return; } if (Battle.on) { Battle.move(e); return; } if (dn && Math.hypot(e.clientX - dn.x, e.clientY - dn.y) > 12) dn.moved = true; };
const up = e => { if (Battle.on && !dn?.big) { Battle.up(e); return; } const d = dn; dn = null; if (!d) return; if (d.big) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10) A.closeDetail(); return; } if (!d.moved && d.c) A.detail(d.c.item.id); };

A.start = async () => {
  try { await Promise.race([Promise.all(['700 20px Hahmlet', '800 20px Spectral', '400 16px "IBM Plex Sans KR"', '600 16px "IBM Plex Sans KR"'].map(f => document.fonts.load(f, '가 0'))), new Promise((_, no) => setTimeout(no, 4000))]); } catch {} /* 글꼴이 늦어도 4초 넘게 기다리지 않는다 */
  try { V.init($('#stage')); } catch (e) { A.sheet('3D 화면을 열 수 없어요', '', el('p', {}, '이 브라우저에서 WebGL이 꺼져 있어요. 다른 브라우저로 열어 주세요.')); throw e; } V.lost = off => off ? A.notice('그래픽 장치가 잠깐 멈췄어요. 돌아오기를 기다리고 있어요.', 0) : A.notice('');
  document.body.classList.toggle('touch', matchMedia('(pointer: coarse)').matches); $('#menu-btn').append(ic('u-gear')); $('#log-btn').append(ic('u-log')); $('#log-btn').onclick = () => { Sound.play('ui_tap'); Battle.log(); }; $('#log .x').append(ic('u-close')); $('#log .x').onclick = () => { Sound.play('ui_tap'); Battle.log(false); $('#log-btn').focus({ preventScroll: true }); }; $('#menu-btn').onclick = () => { Sound.play('ui_tap'); A.settings(); }; $('#dev-btn').append(ic('u-dev')); $('#dev-btn').onclick = () => { Sound.play('ui_tap'); Dev.toggle(); };
  const cv = $('#stage'); cv.addEventListener('pointerdown', e => { cv.setPointerCapture?.(e.pointerId); down(e); }); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointerleave', () => { if (Battle.on && !dn) Battle.leave(); }); const lost = () => { dn = null; if (Battle.on) Battle.cancel(true); }; cv.addEventListener('pointercancel', lost); cv.addEventListener('lostpointercapture', lost); /* 손을 떼면 먼저 up이 처리되어 여기서는 할 일이 없다. 붙잡은 손가락을 브라우저가 놓아 버린 때만 끌던 것을 거둔다 */
  addEventListener('blur', () => { if (Battle.on) Battle.cancel(true); }); /* 끌던 중에 다른 창으로 넘어가면 손을 뗀 것을 알 수 없다 */
  addEventListener('contextmenu', e => e.preventDefault()); addEventListener('keydown', e => { const open = !$('#sheet').hidden; if (e.key === ' ' && (open || big)) return; if (/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName) && e.key !== 'Escape') return; if (e.key === 'Escape') { if (big) A.closeDetail(); else if (!$('#sheet').hidden && !$('#sheet').classList.contains('result')) A.closeSheet(); else if (Battle.on && !$('#log').hidden) Battle.log(false); else if (Battle.on) Battle.cancel(); } else if (e.key === ' ' && Battle.on) { e.preventDefault(); if (!e.repeat) $('#main').click(); /* 누르고 있어도 한 번만 */ } else if (T.box && !Battle.on && !open && !big && /^(Arrow(Up|Down)|Page(Up|Down))$/.test(e.key)) T.box.scrollBy({ top: (/Up/.test(e.key) ? -1 : 1) * innerHeight * (/Page/.test(e.key) ? .85 : .3), behavior: 'smooth' }); });
  let rt; let lastW = innerWidth; addEventListener('resize', () => { clearTimeout(rt); if (T.typing?.() && innerWidth === lastW) { T.late = true; rt = setTimeout(() => T.redraw?.(), 160); return; } /* 글자판이 올라와 세로만 줄었다. 다시 그리면 글자판이 닫힌다 */ lastW = innerWidth; layout(); rt = setTimeout(() => { if (Battle.on) Battle.relayout(); else if (edit) SCR.edit(true); else { T.back = tab; A.go(tab); } big?.pos(); fades(); }, 160); });
  $('#turn button').onclick = async () => { $('#turn').classList.add('off'); try { await document.documentElement.requestFullscreen(); await screen.orientation.lock('landscape'); } catch {} };
  layout(); A.devMode(); A.go('lobby'); document.body.dataset.ready = '1';
  window.game = { get scene() { return Battle.on ? 'battle' : tab; }, get state() { return Battle.state; }, get busy() { return Battle.busy; }, press: q => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === q && b.offsetParent)?.click(), step: (n = 1, dt = 1 / 60) => { V.manual = true; for (let i = 0; i < n; i++) V.frame(dt); }, run: () => V.manual = false };
};
}
