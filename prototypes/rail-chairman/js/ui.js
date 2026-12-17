// PROTOTYPE - NOT FOR PRODUCTION
// Screens and panels: lobby, setup, HUD, building tools, line editor, finance, rivals, saving.
// Korean text in the plain tone of a company report.
'use strict';

const UI = {};
UI.$ = s => document.querySelector(s);
UI.tool = 'look';
UI.speed = 1;
UI.sel = null;           // {kind, ref}
UI.st = null;            // station tool state
UI.tr = null;            // track tool state
UI.ln = null;            // new line state
UI.hint = 0;
UI.evCursor = 0;

UI.defaults = { quality: 'high', volume: 0.5, uiScale: 1, autosave: 'month', pauseOnReport: false, borders: true, labels: true };
UI.loadSettings = function () {
  try { UI.settings = Object.assign({}, UI.defaults, JSON.parse(localStorage.getItem('railchair.settings') || '{}')); }
  catch (e) { UI.settings = Object.assign({}, UI.defaults); }
};
UI.saveSettings = function () { try { localStorage.setItem('railchair.settings', JSON.stringify(UI.settings)); } catch (e) { /* storage full or blocked */ } };
UI.applySettings = function () {
  const s = UI.settings;
  document.documentElement.style.setProperty('--ui', s.uiScale);
  CONFIG.volume.value = s.volume;
  window.dispatchEvent(new Event('tune'));
  R.toggles.borders = s.borders; R.toggles.labels = s.labels;
  R.setQuality(s.quality);
};

// ---------------------------------------------------------------- icons (drawn, stroke only)
UI.ICON = {
  look: '<path d="M4 12c3-5 13-5 16 0-3 5-13 5-16 0z"/><circle cx="12" cy="12" r="2.6"/>',
  station: '<rect x="4" y="9" width="16" height="6"/><path d="M3 7h18M7 15v3M17 15v3"/>',
  track: '<path d="M7 3 5 21M17 3l2 18M6.2 7h11.6M5.8 11h12.4M5.4 15h13.2M5 19h14"/>',
  line: '<circle cx="5" cy="17" r="2"/><circle cx="12" cy="8" r="2"/><circle cx="19" cy="15" r="2"/><path d="M6.4 15.6 10.6 9.6M13.6 9.2l3.9 4.4"/>',
  bulldoze: '<path d="M4 20h16M6 20v-5h8l3 5M8 15V9h5l2 6M17 9l3-3"/>',
  money: '<rect x="3" y="6" width="18" height="12"/><circle cx="12" cy="12" r="3"/><path d="M6 9v6M18 9v6"/>',
  rivals: '<path d="M5 20V11M10 20V5M15 20v-7M20 20V8"/>',
  layers: '<path d="m12 4 9 5-9 5-9-5 9-5z"/><path d="m3 14 9 5 9-5"/>',
  news: '<rect x="4" y="4" width="16" height="16"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  play1: '<path d="M7 5l11 7-11 7z"/>',
  play2: '<path d="M4 5l8 7-8 7zM12 5l8 7-8 7z"/>',
  play3: '<path d="M2 5l7 7-7 7zM9 5l7 7-7 7zM16 5l6 7-6 7z"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  rotL: '<path d="M8 6H4V2"/><path d="M4.5 6A9 9 0 1 1 3 12"/>',
  rotR: '<path d="M16 6h4V2"/><path d="M19.5 6A9 9 0 1 0 21 12"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9c1.5 1.5 1.5 4.5 0 6"/>',
  mute: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9l5 6M21 9l-5 6"/>',
};
UI.icon = (k, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${UI.ICON[k]}</svg>`;

// ---------------------------------------------------------------- sound
UI.sfx = {
  click() { tone(1350, 0.035, 'sine', 0.08); },
  build() { tone(140, 0.18, 'triangle', 0.35); setTimeout(() => tone(95, 0.22, 'triangle', 0.3), 70); },
  money() { tone(880, 0.12, 'sine', 0.12); setTimeout(() => tone(1320, 0.18, 'sine', 0.1), 90); },
  warn() { tone(330, 0.16, 'square', 0.08); setTimeout(() => tone(262, 0.22, 'square', 0.08), 140); },
  open() { tone(660, 0.08, 'sine', 0.1); setTimeout(() => tone(990, 0.1, 'sine', 0.1), 60); setTimeout(() => tone(1320, 0.16, 'sine', 0.08), 130); },
};

// ---------------------------------------------------------------- lobby screens
UI.screens = ['lobby', 'start', 'newgame', 'countries', 'setup', 'load', 'settings', 'tutorial', 'loading'];
UI.show = function (name) {
  for (const s of UI.screens) UI.$('#scr-' + s).classList.toggle('on', s === name);
  UI.$('#front').classList.toggle('on', !!name);
  UI.current = name;
  if (name === 'load') UI.renderLoad();
  if (name === 'settings') UI.renderSettings();
  if (name === 'tutorial') UI.renderTutorial(0);
  if (name === 'countries') UI.renderCountries();
  if (name === 'setup') UI.renderSetup();
};

UI.init = function () {
  UI.loadSettings();
  UI.applySettings();
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    startAudio();
    UI.sfx.click();
    UI.act(b.dataset.act, b.dataset.arg, b, e);
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.inp) UI.input(t.dataset.inp, t, t.dataset.arg);
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.chg) UI.input(t.dataset.chg, t, t.dataset.arg);
  });
  UI.buildHud();
  R.handlers.tap = (g, ev) => UI.onTap(g, ev);
  R.handlers.longpress = (g) => UI.onTap(g, { long: true });
  R.handlers.hover = (g) => UI.onHover(g);
};

UI.setup = { kind: 'virtual', country: 'KOR', companyName: '', rivals: 'random', difficulty: 'normal', seed: 0 };

UI.renderCountries = function () {
  const list = UI.$('#country-list');
  const RC = window.REAL_COUNTRIES;
  const order = ['KOR', 'JPN', 'DEU', 'FRA', 'GBR', 'USA'];
  list.innerHTML = order.map((k, i) => {
    const c = RC[k];
    const pop = c.cities.reduce((s, q) => s + q.p, 0);
    return `<button class="row" data-act="pick-country" data-arg="${k}"><span class="no">${String(i + 1).padStart(2, '0')}</span><span class="t">${c.name}</span><span class="m">${Object.keys(c.regions).length}개 ${c.admin} · 주요 도시 ${c.cities.length}곳 · ${U.people(pop)}</span></button>`;
  }).join('');
};

UI.renderSetup = function () {
  const s = UI.setup;
  const RC = window.REAL_COUNTRIES;
  UI.$('#setup-where').textContent = s.kind === 'real' ? `${RC[s.country].name} — 실제 지도` : '가상 국가 — 국토, 지명, 경제가 무작위로 정해집니다';
  UI.$('#setup-seed-row').style.display = s.kind === 'virtual' ? '' : 'none';
  UI.$('#in-seed').value = s.seed || '';
  UI.$('#in-company').value = s.companyName;
  for (const b of document.querySelectorAll('[data-act="set-rivals"]')) b.classList.toggle('on', String(s.rivals) === b.dataset.arg);
  for (const b of document.querySelectorAll('[data-act="set-diff"]')) b.classList.toggle('on', s.difficulty === b.dataset.arg);
};

UI.renderLoad = function () {
  const box = UI.$('#load-list');
  const slots = Sim.slots();
  box.innerHTML = slots.map(s => s.empty
    ? `<div class="row dim"><span class="no">${s.slot === 'auto' ? '자동' : s.slot}</span><span class="t">빈 슬롯</span></div>`
    : `<div class="row"><span class="no">${s.slot === 'auto' ? '자동' : s.slot}</span><span class="t">${s.label}</span><span class="m">${new Date(s.when).toLocaleString('ko-KR')}</span>
        <span class="acts"><button class="btn sm" data-act="load-slot" data-arg="${s.slot}">불러오기</button><button class="btn sm ghost" data-act="del-slot" data-arg="${s.slot}">삭제</button></span></div>`).join('');
};

UI.renderSettings = function () {
  const s = UI.settings;
  const seg = (key, opts) => `<div class="seg">${opts.map(([v, l]) => `<button data-act="setting" data-arg="${key}:${v}" class="${String(s[key]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  UI.$('#settings-body').innerHTML = `
    <div class="field"><label>그래픽 품질</label>${seg('quality', [['high', '높음'], ['mid', '중간'], ['low', '낮음']])}<p class="note">낮음은 그림자와 숲을 끄고 해상도를 낮춥니다. 휴대전화가 뜨거워지면 낮추십시오.</p></div>
    <div class="field"><label>효과음 <span class="num">${Math.round(s.volume * 100)}</span></label><input type="range" min="0" max="1" step="0.05" value="${s.volume}" data-inp="setting-vol"></div>
    <div class="field"><label>글자 크기</label>${seg('uiScale', [[0.9, '작게'], [1, '보통'], [1.15, '크게']])}</div>
    <div class="field"><label>자동 저장</label>${seg('autosave', [['off', '끔'], ['month', '매월'], ['quarter', '분기마다']])}</div>
    <div class="field"><label>월간 보고서가 나오면 일시정지</label>${seg('pauseOnReport', [[true, '켬'], [false, '끔']])}</div>
    <div class="field"><label>행정구역 경계선 기본 표시</label>${seg('borders', [[true, '켬'], [false, '끔']])}</div>
    <div class="field"><label>지명 표시</label>${seg('labels', [[true, '켬'], [false, '끔']])}</div>`;
};

UI.TUT = [
  ['회장 취임', '당신은 신생 철도회사의 회장입니다. 국토 어딘가에 역을 세우고, 선로로 잇고, 열차를 넣어 승객을 나릅니다. 경쟁사는 2~6곳이며 같은 도시를 노릴 수도, 전혀 다른 지역을 파고들 수도 있습니다.'],
  ['역 세우기', '[역] 도구를 고른 뒤 지도를 누르면 역 자리가 표시됩니다. 지상역은 싸지만 건물이 있으면 지을 수 없습니다. 도심에서는 고가역이나 지하역을 쓰십시오. 고가는 높이, 지하는 깊이를 정할 수 있습니다. 시가지에서는 역이 도로 방향에 맞춰 놓입니다.'],
  ['선로 깔기', '[선로] 도구로 내 역 하나를 누르고, 거쳐 갈 지점을 차례로 누른 뒤, 도착역을 누릅니다. 구간마다 지상·고가·지하를 고를 수 있고, [자동]은 가장 싼 조합을 찾습니다. 초록은 가능, 빨강은 막힌 곳입니다. 건물을 뚫는 선로는 놓을 수 없습니다.'],
  ['노선과 열차', '[노선]에서 정차역을 순서대로 누르고 차량을 고르면 노선이 생깁니다. 열차 수, 편성 량수, 첨두·평시 배차 간격, 운행 시간, 운임 배율을 노선마다 정합니다. 전기 차량은 전철화된 선로에서만 다닙니다.'],
  ['돈의 흐름', '수입은 운임과 역 상가 임대료입니다. 지출은 선로 유지보수, 역 운영, 차량 정비, 전기 요금, 연료비, 승무 인건비, 광고비, 이자, 세금입니다. [재무]에서 각 항목의 수준을 조절할 수 있습니다. 정비를 줄이면 사고가 늘어 승객이 떠납니다.'],
  ['대출과 파산', '자산을 담보로 대출을 받을 수 있습니다. 현금이 바닥난 채로 6개월, 또는 대출 한도를 넘긴 채로 6개월이 지나면 회사는 파산합니다.'],
  ['승리 조건', '설립 2년이 지난 뒤, 기업가치가 모든 경쟁사보다 높고 전국 철도 승객의 50%를 넘게 실어 나르는 상태를 석 달 연속 지키면 업계 1위로 인정받습니다. 지도에서 [레이어]를 누르면 행정구역 경계선과 주거·상업·산업·관광 구역을 겹쳐 볼 수 있습니다.'],
];
UI.renderTutorial = function (i) {
  UI.tutPage = i;
  const [h, p] = UI.TUT[i];
  UI.$('#tut-body').innerHTML = `<div class="tut-no">${String(i + 1).padStart(2, '0')} / ${String(UI.TUT.length).padStart(2, '0')}</div><h2>${h}</h2><p>${p}</p>`;
  UI.$('#tut-prev').disabled = i === 0;
  UI.$('#tut-next').textContent = i === UI.TUT.length - 1 ? '처음으로' : '다음';
};

// ---------------------------------------------------------------- HUD
UI.buildHud = function () {
  const tb = UI.$('#toolbar');
  const tools = [['look', '둘러보기'], ['station', '역'], ['track', '선로'], ['line', '노선'], ['bulldoze', '철거'], ['money', '재무'], ['rivals', '경쟁'], ['layers', '레이어']];
  tb.innerHTML = tools.map(([k, l]) => `<button data-act="tool" data-arg="${k}" class="tb" id="tb-${k}">${UI.icon(k)}<span>${l}</span></button>`).join('');
  UI.$('#speed').innerHTML = [['pause', 0], ['play1', 1], ['play2', 2], ['play3', 3]].map(([k, v]) => `<button data-act="speed" data-arg="${v}" id="sp-${v}" aria-label="속도 ${v}">${UI.icon(k)}</button>`).join('');
  UI.$('#menu-btn').innerHTML = UI.icon('menu');
  UI.$('#news-btn').innerHTML = UI.icon('news');
};

UI.enterGame = function () {
  UI.show(null);
  UI.$('#hud').classList.add('on');
  UI.setTool('look');
  UI.closePanel();
  UI.setSpeed(1);
  UI.hint = UI.game.day < 5 && !UI.game.stations.some(s => s.owner === 0) ? 1 : 0;
  UI.renderHint();
  UI.evCursor = events.length;
  UI.refreshHud(true);
};
UI.leaveGame = function () {
  UI.$('#hud').classList.remove('on');
  UI.closePanel();
  R.clearPreview();
};

UI.setSpeed = function (v) {
  UI.speed = v;
  for (let i = 0; i <= 3; i++) UI.$('#sp-' + i).classList.toggle('on', i === v);
};

UI.refreshHud = function (force) {
  const G = UI.game;
  if (!G) return;
  const now = performance.now();
  if (!force && now - (UI._hudT || 0) < 250) return;
  UI._hudT = now;
  const me = G.player();
  UI.$('#co-name').textContent = me.name;
  UI.$('#co-country').textContent = G.world.name;
  UI.$('#co-chip').style.background = U.hex(me.color);
  UI.$('#hud-date').textContent = Sim.dateText(G.day);
  const cash = UI.$('#hud-cash');
  cash.textContent = U.money(me.cash);
  cash.classList.toggle('neg', me.cash < 0);
  const net = (me.rate.rev + me.rate.retail - me.rate.cost);
  const d = UI.$('#hud-delta');
  d.textContent = (net >= 0 ? '+' : '−') + U.money(Math.abs(net), false) + '/월';
  d.classList.toggle('neg', net < 0);
  UI.$('#hud-share').textContent = U.pct(me.share || 0, 1);
  const warn = UI.$('#hud-warn');
  const dn = Math.max(me.distress.noCash, me.distress.overLimit);
  if (dn > 0) { warn.style.display = ''; warn.textContent = `${me.distress.noCash > 0 ? '현금 부족' : '대출 한도 초과'} ${Math.floor(dn / 30)}개월 ${dn % 30}일 — ${tune.graceMonths}개월이면 파산`; }
  else warn.style.display = 'none';
  const n = G.news[0];
  if (n && n !== UI._lastNews) {
    UI._lastNews = n;
    UI.$('#ticker-txt').innerHTML = `<b>${n.tag}</b> ${n.text}`;
  }
  if (UI.panelLive) UI.panelLive();
};

// ---------------------------------------------------------------- panel
UI.openPanel = function (title, html, live) {
  const p = UI.$('#panel');
  p.classList.add('on');
  UI.$('#panel-title').textContent = title;
  UI.$('#panel-body').innerHTML = html;
  UI.panelLive = live || null;
};
UI.closePanel = function () {
  UI.$('#panel').classList.remove('on');
  UI.panelLive = null;
};
UI.toast = function (text, kind = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.textContent = text;
  const box = UI.$('#toasts');
  while (box.children.length >= 4) box.firstChild.remove();
  box.appendChild(t);
  setTimeout(() => t.classList.add('out'), 3800);
  setTimeout(() => t.remove(), 4400);
};

UI.setTool = function (k) {
  if (k === 'money') { UI.financePanel('report'); return; }
  if (k === 'rivals') { UI.rivalsPanel(); return; }
  if (k === 'layers') { UI.layersPanel(); return; }
  UI.tool = k;
  for (const b of document.querySelectorAll('#toolbar .tb')) b.classList.toggle('on', b.dataset.arg === k);
  R.clearPreview();
  R.highlightLine(UI.game, null);
  UI.st = null; UI.tr = null; UI.ln = null;
  if (k === 'look') UI.closePanel();
  if (k === 'station') { UI.st = { level: 'ground', hm: 12, rot: 0, x: null }; UI.stationPanel(); }
  if (k === 'track') { UI.tr = { a: null, pts: [], b: null, legs: [], elec: true, hs: false }; UI.trackPanel(); }
  if (k === 'line') UI.linesPanel();
  if (k === 'bulldoze') UI.openPanel('철거', '<p class="note">내 역이나 선로를 누르십시오. 공사 중이면 비용의 80%, 완공된 시설은 35%를 돌려받습니다.</p>');
};

// ---------------------------------------------------------------- picking
UI.tol = () => Math.max(0.08, R.cam.dist * 0.03);
UI.stationNear = function (x, z, own) {
  const G = UI.game;
  let best = null, bd = UI.tol();
  for (const s of G.stations) {
    if (own && s.owner !== 0) continue;
    const d = U.dist(s.x, s.z, x, z);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
};
UI.trackNear = function (x, z, own) {
  const G = UI.game;
  let best = null, bd = UI.tol() * 0.6;
  for (const t of G.tracks) {
    if (own && t.owner !== 0) continue;
    if (!Net.bboxNear(t, x, z, bd)) continue;
    const S = t.s;
    for (let i = 0; i < S.n; i += 2) { const d = U.dist(S.x[i], S.z[i], x, z); if (d < bd) { bd = d; best = t; } }
  }
  return best;
};
UI.cityAt = function (x, z) {
  for (const c of UI.game.world.cities) if (U.dist(c.x, c.z, x, z) < c.R) return c;
  return null;
};

UI.onHover = function (g) {
  if (UI.tool === 'station' && UI.st && UI.st.x == null && window.matchMedia('(hover: hover)').matches) {
    // follow the mouse until the first click
    UI.stationAt(g.x, g.z, true);
  }
};

UI.onTap = function (g, ev) {
  const G = UI.game;
  if (!G || (scene !== 'play' && scene !== 'pause')) return;
  if (UI.tool === 'station') { UI.stationAt(g.x, g.z); return; }
  if (UI.tool === 'track') { UI.trackTap(g); return; }
  if (UI.tool === 'line' && UI.ln) { const s = UI.stationNear(g.x, g.z, true); if (s) { const i = UI.ln.stops.indexOf(s.id); if (i === UI.ln.stops.length - 1) UI.ln.stops.pop(); else if (i < 0) UI.ln.stops.push(s.id); UI.newLinePanel(); } return; }
  if (UI.tool === 'bulldoze') {
    const s = UI.stationNear(g.x, g.z, true);
    if (s) { const m = Sim.removeStation(G, s); if (m) UI.toast(m, 'bad'); else { UI.toast(`${s.name} 철거`); UI.sfx.build(); } return; }
    const t = UI.trackNear(g.x, g.z, true);
    if (t) { const m = Sim.removeTrack(G, t); if (m) UI.toast(m, 'bad'); else { UI.toast('선로 철거'); UI.sfx.build(); } }
    return;
  }
  // look: what is here
  const s = UI.stationNear(g.x, g.z, false);
  if (s) { UI.stationInfo(s); return; }
  const t = UI.trackNear(g.x, g.z, false);
  if (t) { UI.trackInfo(t); return; }
  const c = UI.cityAt(g.x, g.z);
  if (c) { UI.cityInfo(c); return; }
  UI.placeInfo(g);
};

// ---------------------------------------------------------------- station tool
UI.stationAt = function (x, z, hover) {
  const G = UI.game, w = G.world, st = UI.st;
  const sn = World.snapStreet(w, x, z, 0.12);
  if (sn) { x = sn.x; z = sn.z; st.rot = sn.rot; }
  st.x = x; st.z = z; st.hover = !!hover;
  UI.stationCheck();
};
UI.stationCheck = function () {
  const G = UI.game, st = UI.st;
  if (st.x == null) return;
  st.chk = Net.checkStation(G, st.x, st.z, st.rot, st.level, st.hm, 0);
  R.previewStation(G.world, st.x, st.z, st.rot, st.level, st.chk.y, st.chk.ok);
  UI.stationPanel();
};
UI.catchment = function (x, z) {
  const D = UI.game.world.dem, rr = tune.catchmentKm;
  let res = 0, jobs = 0;
  for (let j = Math.floor(z - rr - 1); j <= Math.floor(z + rr + 1); j++) for (let i = Math.floor(x - rr - 1); i <= Math.floor(x + rr + 1); i++) {
    if (i < 0 || j < 0 || i >= D.w || j >= D.h) continue;
    const k = j * D.w + i, d = U.dist(i + 0.5, j + 0.5, x, z);
    const f = U.clamp((rr + 0.5 - d) / 1, 0, 1) * Math.min(1, Math.PI * rr * rr);
    res += D.res[k] * f; jobs += D.jobs[k] * f;
  }
  return { res, jobs };
};
UI.stationPanel = function () {
  const G = UI.game, st = UI.st;
  const lv = l => `<button data-act="st-level" data-arg="${l}" class="${st.level === l ? 'on' : ''}">${Net.MODES[l === 'tunnel' ? 'tunnel' : l]}</button>`;
  let body = `<div class="field"><label>형식</label><div class="seg">${lv('ground')}${lv('elevated')}${lv('tunnel')}</div></div>`;
  if (st.level !== 'ground') {
    const [mn, mx] = st.level === 'elevated' ? [tune.minElevatedM, tune.maxElevatedM] : [tune.minTunnelM, tune.maxTunnelM];
    body += `<div class="field"><label>${st.level === 'elevated' ? '높이' : '깊이'} <span class="num">${st.hm}m</span></label><input type="range" min="${mn}" max="${mx}" step="1" value="${st.hm}" data-inp="st-hm"></div>`;
  }
  body += `<div class="field"><label>방향</label><div class="seg"><button data-act="st-rot" data-arg="-15">${UI.icon('rotL')} 15°</button><button data-act="st-rot" data-arg="15">${UI.icon('rotR')} 15°</button><button data-act="st-rot" data-arg="90">90°</button></div></div>`;
  if (st.x == null) body += '<p class="note">지도에서 역을 세울 곳을 누르십시오.</p>';
  else {
    const c = st.chk, cat = UI.catchment(st.x, st.z);
    body += `<dl class="kv">
      <dt>역 이름</dt><dd>${Net.nameStation(G, st.x, st.z)}</dd>
      <dt>역세권 인구</dt><dd class="num">${U.people(cat.res)}</dd>
      <dt>역세권 일자리</dt><dd class="num">${U.people(cat.jobs).replace('명', '개')}</dd>
      <dt>공사비</dt><dd class="num">${U.money(c.cost)}</dd>
      <dt>공사 기간</dt><dd class="num">${Math.round(tune.buildDaysStation * (st.level === 'tunnel' ? 2 : st.level === 'elevated' ? 1.4 : 1))}일</dd></dl>`;
    body += c.ok ? '<p class="ok">이 자리에 지을 수 있습니다.</p>' : `<p class="bad">${c.reason}</p>`;
    body += `<div class="acts"><button class="btn" data-act="st-build" ${c.ok ? '' : 'disabled'}>착공</button><button class="btn ghost" data-act="tool" data-arg="look">닫기</button></div>`;
  }
  UI.openPanel('역 건설', body);
};

// ---------------------------------------------------------------- track tool
UI.trackTap = function (g) {
  const G = UI.game, tr = UI.tr;
  if (tr.b) { UI.toast('도착역이 정해졌습니다. 착공하거나 마지막 점을 지우십시오.'); return; }
  const s = UI.stationNear(g.x, g.z, true);
  if (!tr.a) {
    if (!s) { UI.toast('먼저 내 역 하나를 누르십시오.', 'bad'); return; }
    tr.a = s;
  } else if (s && s !== tr.a) {
    tr.b = s;
  } else if (!s) {
    tr.pts.push([g.x, g.z]);
  }
  UI.trackSync();
};
UI.trackSync = function () {
  const G = UI.game, tr = UI.tr, w = G.world;
  const nLegs = tr.pts.length + 1;
  while (tr.legs.length < nLegs) tr.legs.push(tr.legs.length ? Object.assign({}, tr.legs[tr.legs.length - 1]) : { mode: 'ground', h: 20 });
  tr.legs.length = nLegs;
  tr.sm = null; tr.chk = null;
  const dots = [];
  if (tr.a) dots.push({ x: tr.a.x, z: tr.a.z, y: tr.a.y, col: 0xe2492a });
  for (const p of tr.pts) dots.push({ x: p[0], z: p[1], col: 0xffffff });
  if (tr.b) {
    dots.push({ x: tr.b.x, z: tr.b.z, y: tr.b.y, col: 0xe2492a });
    const plan = UI.trackPlan();
    tr.sm = Net.sampleTrack(G, plan);
    tr.chk = tr.sm ? Net.checkTrack(G, tr.sm, 0) : { ok: false, reason: '경로를 만들 수 없습니다' };
    R.previewTrack(w, tr.sm, tr.chk.bad, tr.chk.ok, dots);
  } else {
    R.clearPreview(); R.previewDots(w, dots);
  }
  UI.trackPanel();
};
UI.trackPlan = function () {
  const tr = UI.tr;
  return { a: tr.a, b: tr.b, ctrl: tr.pts.slice(), legs: tr.legs.map(l => ({ mode: l.mode, h: l.h })), hs: tr.hs, elec: tr.elec };
};
UI.trackAuto = function () {
  const G = UI.game, tr = UI.tr;
  if (!tr.b) return;
  const n = tr.legs.length;
  const combos = [];
  const mk = (end, mid) => Array.from({ length: n }, (_, i) => (i === 0 || i === n - 1) && n > 1 ? { ...end } : { ...mid });
  const E = [{ mode: 'ground', h: 20 }, { mode: 'elevated', h: 20 }, { mode: 'elevated', h: 35 }, { mode: 'tunnel', h: 22 }, { mode: 'tunnel', h: 35 }];
  const M = [{ mode: 'ground', h: 20 }, { mode: 'elevated', h: 25 }, { mode: 'tunnel', h: 30 }];
  for (const m of M) for (const e of E) combos.push(mk(e, m));
  let best = null;
  for (const legs of combos) {
    tr.legs = legs;
    const sm = Net.sampleTrack(G, UI.trackPlan());
    if (!sm) continue;
    const chk = Net.checkTrack(G, sm, 0);
    if (chk.ok && (!best || chk.cost < best.cost)) best = { legs: legs.map(l => ({ ...l })), cost: chk.cost };
  }
  if (best) { tr.legs = best.legs; UI.toast(`가장 싼 조합: ${U.money(best.cost)}`); }
  else { UI.toast('통과하는 조합이 없습니다. 경유점을 옮기십시오.', 'bad'); tr.legs = combos[0]; }
  UI.trackSync();
};
UI.trackPanel = function () {
  const tr = UI.tr;
  let body = '';
  if (!tr.a) body += '<p class="note">출발할 내 역을 누르십시오. 그다음 거쳐 갈 지점을 차례로 누르고, 도착할 역을 누르면 경로가 그려집니다.</p>';
  else body += `<dl class="kv"><dt>출발</dt><dd>${tr.a.name}</dd><dt>경유점</dt><dd class="num">${tr.pts.length}곳</dd><dt>도착</dt><dd>${tr.b ? tr.b.name : '<span class="dim">역을 누르십시오</span>'}</dd></dl>`;
  if (tr.a) {
    body += '<div class="legs">';
    tr.legs.forEach((l, i) => {
      const md = m => `<button data-act="leg-mode" data-arg="${i}:${m}" class="${l.mode === m ? 'on' : ''}">${Net.MODES[m]}</button>`;
      const rng2 = l.mode === 'elevated' ? [tune.minElevatedM, tune.maxElevatedM] : [tune.minTunnelM, tune.maxTunnelM];
      body += `<div class="leg"><span class="no">${String(i + 1).padStart(2, '0')}</span><div class="seg">${md('ground')}${md('elevated')}${md('tunnel')}</div>${l.mode !== 'ground' ? `<label class="hm"><span class="num">${l.h}m</span><input type="range" min="${rng2[0]}" max="${rng2[1]}" step="1" value="${l.h}" data-chg="leg-h" data-arg="${i}"></label>` : ''}</div>`;
    });
    body += '</div>';
    body += `<div class="field"><label class="chk"><input type="checkbox" data-chg="tr-elec" ${tr.elec ? 'checked' : ''}> 전철화 (전기 차량 운행)</label><label class="chk"><input type="checkbox" data-chg="tr-hs" ${tr.hs ? 'checked' : ''}> 고속선 규격 (시속 300km, 공사비 ${Math.round((tune.highSpeedFactor - 1) * 100)}% 증가)</label></div>`;
  }
  if (tr.chk) {
    const c = tr.chk;
    body += `<dl class="kv"><dt>길이</dt><dd class="num">${U.km(tr.sm.len * UI.game.world.kmPerUnit)}</dd>
      <dt>지상 · 고가 · 지하</dt><dd class="num">${c.kmG.toFixed(1)} · ${c.kmV.toFixed(1)} · ${c.kmT.toFixed(1)} km</dd>
      ${c.rivers ? `<dt>하천 교량</dt><dd class="num">${c.rivers}곳</dd>` : ''}
      <dt>공사비</dt><dd class="num">${U.money(c.cost)}</dd><dt>공사 기간</dt><dd class="num">${c.days}일</dd></dl>`;
    body += c.ok ? '<p class="ok">놓을 수 있는 경로입니다.</p>' : `<p class="bad">${c.reason}</p>`;
  }
  body += `<div class="acts">${tr.b ? `<button class="btn" data-act="tr-build" ${tr.chk && tr.chk.ok ? '' : 'disabled'}>착공</button><button class="btn ghost" data-act="tr-auto">자동</button>` : ''}
    ${tr.a ? '<button class="btn ghost" data-act="tr-undo">마지막 점 지우기</button>' : ''}<button class="btn ghost" data-act="tool" data-arg="look">닫기</button></div>`;
  UI.openPanel('선로 부설', body);
};

// ---------------------------------------------------------------- lines
UI.linesPanel = function () {
  const G = UI.game;
  const mine = G.lines.filter(l => l.owner === 0);
  let body = `<div class="acts"><button class="btn" data-act="line-new">새 노선</button></div>`;
  if (!mine.length) body += '<p class="note">아직 노선이 없습니다. 선로로 이어진 역이 둘 이상 있으면 노선을 만들 수 있습니다.</p>';
  body += '<div class="list">' + mine.map(l => {
    const ok = l.route && l.route.ok;
    return `<button class="row line" data-act="line-edit" data-arg="${l.id}"><span class="chip" style="background:${U.hex(l.color)}"></span><span class="t">${l.name}</span>
      <span class="m">${ok ? `${Net.TRAINS[l.train].short} ${l.trains}편성 · 월 ${U.people(l.stats.pax)} · 승차율 ${U.pct(l.stats.lf)}` : `<span class="bad">${l.route ? l.route.reason : ''}</span>`}</span></button>`;
  }).join('') + '</div>';
  UI.openPanel('노선', body);
};
UI.newLinePanel = function () {
  const G = UI.game, ln = UI.ln;
  const names = ln.stops.map(id => G.stationById(id).name);
  const tt = Object.entries(Net.TRAINS).map(([k, T]) => `<option value="${k}" ${ln.train === k ? 'selected' : ''}>${T.name} · ${T.speed}km/h · 량당 ${T.cap}명${T.elec ? '' : ' · 비전철'}</option>`).join('');
  let body = `<p class="note">정차할 내 역을 순서대로 누르십시오. 마지막 역을 다시 누르면 빠집니다.</p>
    <ol class="stops">${names.map(n => `<li>${n}</li>`).join('') || '<li class="dim">정차역 없음</li>'}</ol>
    <div class="field"><label>차량</label><select data-chg="ln-train">${tt}</select></div>`;
  let route = null;
  if (ln.stops.length >= 2) {
    const tmp = { owner: 0, stops: ln.stops, train: ln.train, headPeak: 10, headOff: 15, trains: 0, start: 330, end: 1440 };
    route = Net.routeLine(G, tmp);
    body += route.ok ? `<dl class="kv"><dt>운행 거리</dt><dd class="num">${U.km(route.km * G.world.kmPerUnit)}</dd><dt>편도 소요</dt><dd class="num">${Math.round(route.oneWaySec / 60)}분</dd><dt>10분 간격에 필요한 열차</dt><dd class="num">${route.need}편성</dd></dl>` : `<p class="bad">${route.reason}</p>`;
  }
  body += `<div class="acts"><button class="btn" data-act="line-create" ${route && route.ok ? '' : 'disabled'}>노선 개설</button><button class="btn ghost" data-act="tool" data-arg="line">취소</button></div>`;
  UI.openPanel('새 노선', body);
};
UI.lineEdit = function (line) {
  const G = UI.game;
  UI.selLine = line;
  R.highlightLine(G, line);
  const render = () => {
    if (!G.lines.includes(line)) { UI.linesPanel(); return; }
    const T = Net.TRAINS[line.train], r = line.route || {};
    const tt = Object.entries(Net.TRAINS).map(([k, q]) => `<option value="${k}" ${line.train === k ? 'selected' : ''}>${q.name}</option>`).join('');
    const hm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;
    const stepper = (act, val, unit) => `<div class="step"><button data-act="${act}" data-arg="-1">−</button><span class="num">${val}${unit || ''}</span><button data-act="${act}" data-arg="1">+</button></div>`;
    let body = `<div class="lnhead"><span class="chip" style="background:${U.hex(line.color)}"></span><input class="lname" value="${line.name}" data-chg="ln-name" maxlength="14"></div>
      <ol class="stops">${line.stops.map(id => `<li>${(G.stationById(id) || {}).name || '?'}</li>`).join('')}</ol>`;
    body += r.ok ? `<dl class="kv"><dt>운행 거리</dt><dd class="num">${U.km(r.km * G.world.kmPerUnit)}</dd><dt>편도 소요</dt><dd class="num">${Math.round(r.oneWaySec / 60)}분</dd>
      <dt>실제 배차</dt><dd class="num">첨두 ${r.head.peak.toFixed(0)}분 · 평시 ${r.head.off.toFixed(0)}분</dd><dt>하루 운행</dt><dd class="num">${Math.round(r.deps)}회 × 2방향</dd></dl>` : `<p class="bad">${r.reason || ''}</p>`;
    body += `<div class="grid2">
      <div class="field"><label>차량</label><select data-chg="le-train">${tt}</select></div>
      <div class="field"><label>편성 (${T.min}–${T.max}량)</label>${stepper('le-cars', line.cars, '량')}</div>
      <div class="field"><label>열차 수 ${r.ok && line.trains < r.need ? `<span class="warn">권장 ${r.need}</span>` : ''}</label>${stepper('le-trains', line.trains, '편성')}</div>
      <div class="field"><label>운임 배율</label>${stepper('le-fare', line.fareMul.toFixed(2), '배')}</div>
      <div class="field"><label>첨두 배차 간격</label>${stepper('le-peak', line.headPeak, '분')}</div>
      <div class="field"><label>평시 배차 간격</label>${stepper('le-off', line.headOff, '분')}</div>
      <div class="field"><label>첫차</label>${stepper('le-start', hm(line.start))}</div>
      <div class="field"><label>막차</label>${stepper('le-end', hm(line.end))}</div></div>`;
    body += `<dl class="kv"><dt>지난 집계 승객</dt><dd class="num">월 ${U.people(line.stats.pax)}</dd><dt>운임 수입</dt><dd class="num">월 ${U.money(line.stats.rev)}</dd><dt>승차율</dt><dd class="num ${line.stats.lf > 1 ? 'bad' : ''}">${U.pct(line.stats.lf)}</dd><dt>차량 가격</dt><dd class="num">${U.money(T.cost * line.cars)}/편성</dd></dl>`;
    body += `<div class="acts"><button class="btn ghost" data-act="le-tt">시간표</button><button class="btn ghost" data-act="le-del">노선 폐지</button><button class="btn ghost" data-act="tool" data-arg="line">목록</button></div>`;
    body += UI.showTT ? UI.timetableHtml(line) : '';
    UI.openPanel('노선 편집', body);
    UI.panelLive = null;
  };
  UI.lineRender = render;
  render();
};
UI.timetableHtml = function (line) {
  const deps = Net.timetable(line);
  const byH = new Map();
  for (const m of deps) { const h = Math.floor(m / 60) % 24; if (!byH.has(h)) byH.set(h, []); byH.get(h).push(Math.round(m % 60)); }
  const s = UI.game.stationById(line.stops[0]);
  let h = `<div class="tt"><div class="tth">${s ? s.name : ''} 출발</div>`;
  for (const [hr, ms] of byH) h += `<div class="ttr"><span class="hr num">${String(hr).padStart(2, '0')}</span><span class="mins num">${ms.map(m => String(m).padStart(2, '0')).join(' ')}</span></div>`;
  return h + '</div>';
};

// ---------------------------------------------------------------- info panels
UI.stationInfo = function (s) {
  const G = UI.game, co = G.co(s.owner);
  const lines = G.lines.filter(l => l.stops.includes(s.id));
  const lv = s.level === 'ground' ? '지상역' : s.level === 'elevated' ? `고가역 (${s.hm}m)` : `지하역 (${s.hm}m)`;
  const body = `<dl class="kv"><dt>운영사</dt><dd><span class="chip" style="background:${U.hex(co.color)}"></span>${co.name}</dd><dt>형식</dt><dd>${lv}</dd>
    <dt>상태</dt><dd>${s.done > G.day ? `공사 중 · ${Sim.dateText(s.done)} 개통` : '영업 중'}</dd><dt>월 승차</dt><dd class="num">${U.people(s.board || 0)}</dd>
    <dt>노선</dt><dd>${lines.map(l => `<span class="chip" style="background:${U.hex(l.color)}"></span>${l.name}`).join(' ') || '없음'}</dd></dl>
    ${s.owner === 0 ? `<div class="acts"><button class="btn ghost" data-act="st-del" data-arg="${s.id}">철거</button></div>` : ''}`;
  UI.openPanel(s.name, body);
};
UI.trackInfo = function (t) {
  const G = UI.game, co = G.co(t.owner), a = G.stationById(t.a), b = G.stationById(t.b);
  const body = `<dl class="kv"><dt>운영사</dt><dd><span class="chip" style="background:${U.hex(co.color)}"></span>${co.name}</dd><dt>구간</dt><dd>${a ? a.name : '?'} – ${b ? b.name : '?'}</dd>
    <dt>길이</dt><dd class="num">${U.km(t.len * G.world.kmPerUnit)}</dd><dt>지상 · 고가 · 지하</dt><dd class="num">${t.km.g.toFixed(1)} · ${t.km.v.toFixed(1)} · ${t.km.t.toFixed(1)} km</dd>
    <dt>규격</dt><dd>${t.hs ? '고속선' : '일반선'} · ${t.elec ? '전철화' : '비전철'}</dd><dt>상태</dt><dd>${t.done > G.day ? `공사 중 · ${Sim.dateText(t.done)} 개통` : '영업 중'}</dd></dl>
    ${t.owner === 0 ? `<div class="acts"><button class="btn ghost" data-act="tr-del" data-arg="${t.id}">철거</button></div>` : ''}`;
  UI.openPanel('선로', body);
};
UI.cityInfo = function (c) {
  const G = UI.game, w = G.world, Z = World.ZONE;
  const cnt = [0, 0, 0, 0, 0];
  for (const b of c.blocks) cnt[b.zone]++;
  const tot = c.blocks.length || 1;
  const reg = w.regions.find(g => g.id === c.region);
  const kind = c.kind === 'capital' ? '수도' : c.kind === 'city' ? '도시' : '읍·소도시';
  const bar = [Z.RES, Z.COM, Z.IND, Z.TOUR, Z.PARK].map(z => `<span class="zb z${z}" style="flex:${cnt[z] || 0}"></span>`).join('');
  const body = `<dl class="kv"><dt>구분</dt><dd>${kind}${reg ? ` · ${reg.name}` : ''}</dd><dt>인구</dt><dd class="num">${U.people(c.pop)}</dd>
    <dt>소득 수준</dt><dd class="num">${(c.econ * 100).toFixed(0)}</dd><dt>관광 매력</dt><dd class="num">${(c.tourAppeal * 50).toFixed(0)}</dd></dl>
    <div class="zbar">${bar}</div><div class="zleg">${World.ZONE_NAMES.map((n, z) => `<span><i class="z${z}"></i>${n} ${Math.round(cnt[z] / tot * 100)}%</span>`).join('')}</div>`;
  UI.openPanel(c.name, body);
};
UI.placeInfo = function (g) {
  const w = UI.game.world;
  const k = w.fineIdx(g.x, g.z);
  if (w.land[k] !== 1) { UI.closePanel(); return; }
  const reg = w.regions.find(q => q.id === w.region[k]);
  const body = `<dl class="kv"><dt>행정구역</dt><dd>${reg ? reg.name : '-'}</dd><dt>해발</dt><dd class="num">${Math.round(w.heightAt(g.x, g.z) * 1000)}m</dd><dt>경사</dt><dd class="num">${(w.slopeAt(g.x, g.z) * 100).toFixed(1)}%</dd></dl>`;
  UI.openPanel('지형', body);
};

// ---------------------------------------------------------------- finance
UI.financePanel = function (tab) {
  UI.finTab = tab;
  const G = UI.game, me = G.player();
  const tabs = `<div class="tabs">${[['report', '월간 보고'], ['ops', '운영 설정'], ['loan', '대출']].map(([k, l]) => `<button data-act="fin-tab" data-arg="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  let body = tabs;
  if (tab === 'report') {
    const L = me.last;
    if (!L) body += '<p class="note">첫 월말 결산이 아직 없습니다. 아래는 현재 운영 기준 월 추정치입니다.</p>';
    const rev = L ? L.rev : me.rate.rev + me.rate.retail;
    const costs = L ? L.costs : me.rate.costs;
    const costTot = L ? L.cost : me.rate.cost;
    body += `<h4>${L ? L.label + ' 결산' : '이번 달 추정'}</h4><table class="fin"><tbody>
      <tr><th>수입</th><td class="num">${U.money(rev)}</td></tr>
      ${!L ? `<tr class="sub"><th>운임</th><td class="num">${U.money(me.rate.rev)}</td></tr><tr class="sub"><th>역 상가 임대</th><td class="num">${U.money(me.rate.retail)}</td></tr>` : ''}
      <tr><th>지출</th><td class="num">${U.money(costTot)}</td></tr>
      ${Object.entries(costs || {}).filter(([, v]) => v > 0.0005).map(([k, v]) => `<tr class="sub"><th>${Sim.COST_NAMES[k] || k}</th><td class="num">${U.money(v)}</td></tr>`).join('')}
      <tr class="tot"><th>순이익</th><td class="num ${rev - costTot < 0 ? 'bad' : ''}">${rev - costTot < 0 ? '−' : ''}${U.money(Math.abs(rev - costTot))}</td></tr>
      <tr><th>수송 승객</th><td class="num">${U.people(L ? L.pax : me.rate.pax)}</td></tr>
      ${L ? `<tr><th>설비 투자</th><td class="num">${U.money(L.built)}</td></tr>` : ''}
      </tbody></table>`;
    body += UI.sparkHtml(me.valueHist.map(v => v.profit), '월 순이익 추이');
  } else if (tab === 'ops') {
    const s = me.settings;
    const sl = (key, lab, min, max, step, fmt) => `<div class="field"><label>${lab} <span class="num">${fmt(s[key])}</span></label><input type="range" min="${min}" max="${max}" step="${step}" value="${s[key]}" data-inp="op" data-arg="${key}"></div>`;
    Sim.costRates(G, me);
    const c = me.rate.costs;
    body += sl('maintTrack', `선로 유지보수 수준 · 월 ${U.money(c.track)}`, 0.5, 1.5, 0.05, v => Math.round(v * 100) + '%');
    body += sl('maintCar', `차량 정비 수준 · 월 ${U.money(c.car)}`, 0.5, 1.5, 0.05, v => Math.round(v * 100) + '%');
    body += sl('crew', `승무 인력 · 월 ${U.money(c.staff)}`, 0.7, 1.3, 0.05, v => Math.round(v * 100) + '%');
    body += `<div class="field"><label>역무 인력 · 월 ${U.money(c.station)}</label><div class="seg">${[['0', '무인화'], ['1', '표준'], ['2', '친절 서비스']].map(([v, l]) => `<button data-act="op-staff" data-arg="${v}" class="${String(s.staff) === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>`;
    body += `<div class="field"><label>전력 · 월 ${U.money(c.power)} · 연료 · 월 ${U.money(c.fuel)}</label><div class="seg"><button data-act="op-eco" data-arg="0" class="${!s.eco ? 'on' : ''}">정상 운전</button><button data-act="op-eco" data-arg="1" class="${s.eco ? 'on' : ''}">절전 운전 (속도 5%↓)</button></div></div>`;
    body += sl('marketing', '광고·홍보비 (월)', 0, 3, 0.05, v => U.money(v));
    body += sl('fareBase', '기본 운임', tune.fareBase * 0.4, tune.fareBase * 2.5, tune.fareBase * 0.05, v => U.fare(v));
    body += sl('farePerKm', 'km당 운임', tune.farePerKm * 0.4, tune.farePerKm * 2.5, tune.farePerKm * 0.05, v => U.fare(v));
    body += '<p class="note">정비 수준이 100% 아래면 사고가 잦아지고, 사고가 나면 그 노선 승객이 줄어듭니다. 운임을 올리면 표 한 장 수입은 늘지만 자동차로 돌아서는 승객도 늘어납니다.</p>';
  } else {
    const lim = Sim.loanLimit(G, me);
    body += `<dl class="kv"><dt>대출 잔액</dt><dd class="num">${U.money(me.debt)}</dd><dt>대출 한도</dt><dd class="num">${U.money(lim)}</dd><dt>금리</dt><dd class="num">연 ${(G.econ.rate * 100).toFixed(2)}%</dd>
      <dt>월 이자</dt><dd class="num">${U.money(me.debt * G.econ.rate / 12)}</dd><dt>기업가치</dt><dd class="num">${U.money(Sim.value(G, me))}</dd></dl>
      <div class="acts">${[5, 20, 50].map(v => `<button class="btn" data-act="borrow" data-arg="${v}">${U.money(v)} 대출</button>`).join('')}</div>
      <div class="acts">${[5, 20].map(v => `<button class="btn ghost" data-act="repay" data-arg="${v}">${U.money(v)} 상환</button>`).join('')}<button class="btn ghost" data-act="repay" data-arg="all">전액 상환</button></div>
      <p class="note">한도는 보유 시설 가치의 ${Math.round(tune.loanAssetShare * 100)}%에 기본 신용 ${U.money(tune.loanBase)}을 더한 금액입니다. 현금이 바닥난 채 또는 한도를 넘긴 채 ${tune.graceMonths}개월이 지나면 파산입니다.</p>`;
    if (me.distress.noCash || me.distress.overLimit) body += `<p class="bad">경고: ${me.distress.noCash ? `현금 부족 ${me.distress.noCash}일째` : ''}${me.distress.overLimit ? ` 한도 초과 ${me.distress.overLimit}일째` : ''}</p>`;
  }
  UI.openPanel('재무', body, tab === 'loan' ? () => {} : null);
};
UI.sparkHtml = function (vals, title) {
  if (vals.length < 2) return '';
  const W = 280, H = 60, mn = Math.min(0, ...vals), mx = Math.max(0.001, ...vals);
  const x = i => i / (vals.length - 1) * W, y = v => H - (v - mn) / (mx - mn) * H;
  const pts = vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return `<figure class="spark"><figcaption>${title}</figcaption><svg viewBox="0 -4 ${W} ${H + 8}" preserveAspectRatio="none"><line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" class="zero"/><polyline points="${pts}"/></svg></figure>`;
};

// ---------------------------------------------------------------- rivals
UI.rivalsPanel = function () {
  const G = UI.game;
  const rows = G.companies.map(c => ({ c, v: Sim.value(G, c), lines: G.lines.filter(l => l.owner === c.id).length, st: G.stations.filter(s => s.owner === c.id).length })).sort((a, b) => b.v - a.v);
  const maxV = Math.max(1, ...rows.map(r => Math.abs(r.v)));
  const kindName = { intercity: '간선 중심', metro: '도시철도 중심', aggressive: '공격형', regional: '지방 노선' };
  let body = `<p class="note">승리 조건: 설립 ${tune.winMinMonths}개월 이후, 기업가치가 모든 경쟁사보다 높고 전국 철도 승객의 ${Math.round(tune.winShare * 100)}%를 넘게 수송하는 상태로 ${tune.winHoldMonths}개월 연속 유지. 지금 ${UI.game.leadMonths || 0}개월째.</p><table class="rank"><thead><tr><th></th><th>회사</th><th class="num">기업가치</th><th class="num">점유율</th><th class="num">노선</th></tr></thead><tbody>`;
  rows.forEach((r, i) => {
    body += `<tr class="${r.c.isPlayer ? 'me' : ''} ${r.c.bankrupt ? 'dead' : ''}"><td class="num">${i + 1}</td><td><span class="chip" style="background:${U.hex(r.c.color)}"></span>${r.c.name}${r.c.bankrupt ? ' <small>파산</small>' : r.c.ai ? ` <small>${kindName[r.c.ai.kind]}</small>` : ''}
      <div class="vbar"><i style="width:${Math.max(0, r.v) / maxV * 100}%;background:${U.hex(r.c.color)}"></i></div></td><td class="num">${U.money(r.v)}</td><td class="num">${U.pct(r.c.share || 0, 1)}</td><td class="num">${r.lines}</td></tr>`;
  });
  body += '</tbody></table>';
  const hist = G.history.slice(-24);
  if (hist.length) body += `<p class="note">지난달 전국 철도 승객 ${U.people(hist[hist.length - 1].total)}</p>`;
  UI.openPanel('경쟁 현황', body);
};

UI.layersPanel = function () {
  const t = R.toggles;
  const Z = World.ZONE_NAMES;
  const body = `<div class="field"><label class="chk"><input type="checkbox" data-chg="lay" data-arg="borders" ${t.borders ? 'checked' : ''}> 행정구역 경계선</label>
    <label class="chk"><input type="checkbox" data-chg="lay" data-arg="zones" ${t.zones ? 'checked' : ''}> 용도 구역 (반투명)</label>
    <label class="chk"><input type="checkbox" data-chg="lay" data-arg="labels" ${t.labels ? 'checked' : ''}> 지명·역명</label></div>
    <div class="zleg">${Z.map((n, z) => `<span><i class="z${z}"></i>${n}</span>`).join('')}</div>`;
  UI.openPanel('레이어', body);
};

UI.newsPanel = function () {
  const G = UI.game;
  const body = `<div class="news">${G.news.slice(0, 40).map(n => `<article><header><span class="tag">${n.tag}</span><time class="num">${Sim.dateText(n.day)}</time></header><p>${n.text}</p></article>`).join('')}</div>`;
  UI.openPanel('뉴스', body);
};

UI.menuPanel = function () {
  const slots = Sim.slots().filter(s => s.slot !== 'auto');
  const body = `<div class="list">${slots.map(s => `<button class="row" data-act="save-slot" data-arg="${s.slot}"><span class="no">${s.slot}</span><span class="t">${s.empty ? '빈 슬롯에 저장' : '덮어쓰기: ' + s.label}</span></button>`).join('')}</div>
    <div class="acts"><button class="btn ghost" data-act="mute">${muted ? '소리 켜기' : '소리 끄기'}</button><button class="btn ghost" data-act="to-lobby">로비로 나가기</button></div>
    <p class="note">P 일시정지 · 1 2 3 속도 · 화살표 또는 WASD 이동 · Q E 회전 · 휠 확대 · 오른쪽 드래그 기울이기. 휴대전화는 두 손가락으로 확대·회전, 위아래로 밀면 기울어집니다.</p>`;
  UI.openPanel('메뉴', body);
};

// ---------------------------------------------------------------- hints (first minute)
UI.HINTS = [
  null,
  G => `수도 ${G.world.capital.name}에 첫 역을 세우십시오. [역]을 고르고 지도를 누르면 됩니다. 도심은 고가·지하라 비싸고, 시가지 가장자리의 지상역이 쌉니다.`,
  G => '두 번째 역을 다른 도시에 세우십시오. 인구가 많고 가까운 도시일수록 승객이 많습니다.',
  G => '[선로]를 고르고 첫 역 → 경유점 → 두 번째 역 순서로 누르십시오. 막히면 [자동]을 누르십시오.',
  G => '[노선]에서 [새 노선]을 누르고 두 역을 차례로 고른 뒤 노선을 개설하십시오. 열차가 들어가면 운행을 시작합니다.',
  G => '공사가 끝나면 열차가 다닙니다. 속도를 올리고 첫 달 결산을 기다리십시오. 경쟁사도 곧 움직입니다.',
];
UI.renderHint = function () {
  const h = UI.$('#hint');
  const f = UI.HINTS[UI.hint];
  if (!f || !UI.game) { h.style.display = 'none'; return; }
  h.style.display = '';
  h.innerHTML = `<span class="no">${String(UI.hint).padStart(2, '0')}</span><p>${f(UI.game)}</p><button data-act="hint-off" aria-label="닫기">${UI.icon('close')}</button>`;
};
UI.checkHint = function () {
  const G = UI.game;
  if (!UI.hint) return;
  const myS = G.stations.filter(s => s.owner === 0).length, myT = G.tracks.filter(t => t.owner === 0).length, myL = G.lines.filter(l => l.owner === 0 && l.trains > 0).length;
  const next = myS === 0 ? 1 : myS === 1 ? 2 : myT === 0 ? 3 : myL === 0 ? 4 : 5;
  if (next !== UI.hint) {
    if (UI.hint === 5 && G.player().last) { UI.hint = 0; UI.renderHint(); return; }
    if (next > UI.hint) { UI.hint = next; UI.renderHint(); }
  }
  if (UI.hint === 5 && G.player().last) { UI.hint = 0; UI.renderHint(); }
};

// ---------------------------------------------------------------- events from the sim
UI.pumpEvents = function () {
  const G = UI.game;
  if (events.length < UI.evCursor) UI.evCursor = 0;
  while (UI.evCursor < events.length) {
    const e = events[UI.evCursor++];
    if (e.type === 'opened' && e.what === 'station') { UI.sfx.open(); const s = G.stationById(e.id); if (s) UI.toast(`${s.name} 개통`); }
    else if (e.type === 'opened') { UI.sfx.open(); UI.toast('선로 개통'); }
    else if (e.type === 'month') {
      const me = G.player();
      // several month ends in one batch (fast-forward) report only the latest
      // an open line editor picks up the new month's passenger figures
      if (UI.lineRender && UI.$('#panel').classList.contains('on') && UI.$('#panel-title').textContent === '노선 편집' && document.activeElement.tagName !== 'INPUT') UI.lineRender();
      if (me.last && !events.slice(UI.evCursor).some(q => q.type === 'month')) {
        for (const l of G.lines) {
          if (l.owner !== 0 || !l.stats || !(l.stats.rev > 0)) continue;
          const st = G.stationById(l.stops[0]);
          if (st) R.float(st.x, st.y + 0.02, st.z, `${l.name} +${U.money(l.stats.rev)}`);
        }
        const p = me.last.profit;
        UI.toast(`${me.last.label} 결산 — 수입 ${U.money(me.last.rev)}, 지출 ${U.money(me.last.cost)}, ${p >= 0 ? '흑자' : '적자'} ${U.money(Math.abs(p))}`, p >= 0 ? 'good' : 'bad');
        if (p >= 0) UI.sfx.money(); else UI.sfx.warn();
      }
      const d = Sim.date(G.day);
      if (UI.settings.autosave === 'month' || (UI.settings.autosave === 'quarter' && d.getUTCMonth() % 3 === 0)) Sim.saveTo(G, 'auto');
      if (UI.settings.pauseOnReport && me.last) { UI.setSpeed(0); UI.financePanel('report'); }
    } else if (e.type === 'news' && G && e.text.includes(G.player().name) && /파산|경색|한 달/.test(e.text)) { UI.sfx.warn(); UI.toast(e.text, 'bad'); }
    else if (e.type === 'over') { gameOver(false); }
    else if (e.type === 'win') { gameOver(true); }
  }
  if (events.length > 600) { events.splice(0, 400); UI.evCursor = Math.max(0, UI.evCursor - 400); }
};

// ---------------------------------------------------------------- actions
UI.act = function (a, arg, el) {
  const G = UI.game;
  switch (a) {
    case 'go': UI.show(arg); break;
    case 'new-virtual': UI.setup.kind = 'virtual'; UI.setup.seed = 0; UI.show('setup'); break;
    case 'new-real': UI.show('countries'); break;
    case 'pick-country': UI.setup.kind = 'real'; UI.setup.country = arg; UI.show('setup'); break;
    case 'set-rivals': UI.setup.rivals = arg === 'random' ? 'random' : Number(arg); UI.renderSetup(); break;
    case 'set-diff': UI.setup.difficulty = arg; UI.renderSetup(); break;
    case 'reroll': UI.setup.seed = Math.floor(Math.random() * 99999) + 1; UI.renderSetup(); break; // a new map number, not gameplay randomness
    case 'found': {
      UI.setup.companyName = UI.$('#in-company').value.trim().slice(0, 16);
      const sv = Number(UI.$('#in-seed').value);
      startGame(Object.assign({}, UI.setup, { seed: sv > 0 ? sv : Math.floor(Math.random() * 99999) + 1 }));
      break;
    }
    case 'load-slot': loadGame(arg); break;
    case 'del-slot': try { localStorage.removeItem('railchair.save.' + arg); } catch (e) { /* blocked */ } UI.renderLoad(); break;
    case 'setting': {
      const [k, v] = arg.split(':');
      UI.settings[k] = v === 'true' ? true : v === 'false' ? false : isNaN(Number(v)) ? v : Number(v);
      UI.saveSettings(); UI.applySettings(); UI.renderSettings();
      break;
    }
    case 'tut': { const i = UI.tutPage + Number(arg); if (i >= UI.TUT.length) UI.show('lobby'); else UI.renderTutorial(Math.max(0, i)); break; }
    case 'tool': UI.setTool(arg); break;
    case 'speed': UI.setSpeed(Number(arg)); if (scene === 'pause' && Number(arg) > 0) scene = 'play'; break;
    case 'menu': UI.menuPanel(); break;
    case 'news': UI.newsPanel(); break;
    case 'panel-close': UI.closePanel(); if (['station', 'track'].includes(UI.tool)) UI.setTool('look'); R.highlightLine(G, null); break;
    case 'hint-off': UI.hint = 0; UI.renderHint(); break;
    case 'st-level': UI.st.level = arg; UI.st.hm = arg === 'elevated' ? 12 : 18; UI.stationCheck(); if (UI.st.x == null) UI.stationPanel(); break;
    case 'st-rot': UI.st.rot += Number(arg) * Math.PI / 180; UI.stationCheck(); break;
    case 'st-build': {
      const st = UI.st, s = Sim.addStation(G, 0, st.x, st.z, st.rot, st.level, st.hm, st.chk);
      if (!s) { UI.toast('현금이 모자랍니다. [재무]에서 대출을 받으십시오.', 'bad'); UI.sfx.warn(); break; }
      UI.sfx.build(); UI.toast(`${s.name} 착공 · ${Sim.dateText(s.done)} 개통 예정`);
      st.x = null; R.clearPreview(); UI.stationPanel(); UI.checkHint();
      break;
    }
    case 'leg-mode': { const [i, m] = arg.split(':'); const l = UI.tr.legs[Number(i)]; l.mode = m; if (m === 'elevated') l.h = U.clamp(l.h, tune.minElevatedM, tune.maxElevatedM); if (m === 'tunnel') l.h = U.clamp(l.h, tune.minTunnelM, tune.maxTunnelM); UI.trackSync(); break; }
    case 'tr-auto': UI.trackAuto(); break;
    case 'tr-undo': { const tr = UI.tr; if (tr.b) tr.b = null; else if (tr.pts.length) tr.pts.pop(); else tr.a = null; UI.trackSync(); break; }
    case 'tr-build': {
      const tr = UI.tr;
      if (!tr.chk || !tr.chk.ok) break;
      const t = Sim.addTrack(G, 0, UI.trackPlan(), tr.sm, tr.chk);
      if (!t) { UI.toast('현금이 모자랍니다. [재무]에서 대출을 받으십시오.', 'bad'); UI.sfx.warn(); break; }
      UI.sfx.build(); UI.toast(`선로 착공 · ${Sim.dateText(t.done)} 개통 예정`);
      UI.tr = { a: tr.b, pts: [], b: null, legs: [], elec: tr.elec, hs: tr.hs };
      R.clearPreview(); UI.trackSync(); UI.checkHint();
      break;
    }
    case 'tr-del': case 'st-del': {
      const o = a === 'tr-del' ? G.tracks.find(t => t.id === Number(arg)) : G.stationById(Number(arg));
      if (!o) break;
      const m = a === 'tr-del' ? Sim.removeTrack(G, o) : Sim.removeStation(G, o);
      if (m) UI.toast(m, 'bad'); else { UI.toast('철거했습니다'); UI.closePanel(); UI.sfx.build(); }
      break;
    }
    case 'line-new': UI.ln = { stops: [], train: 'emu' }; UI.newLinePanel(); break;
    case 'line-create': {
      const ln = UI.ln;
      const T0 = Net.TRAINS[ln.train];
      // a new line starts short: half the usual cars, so the first month is not spent hauling empty seats
      const line = Sim.addLine(G, 0, ln.stops, ln.train, { cars: Math.max(T0.min, Math.ceil(T0.def / 2)) });
      const need = line.route.ok ? line.route.need : 2;
      Sim.setTrains(G, line, need);
      if (line.trains < need) UI.toast(`현금이 모자라 열차를 ${line.trains}편성만 샀습니다. [재무]에서 대출을 받고 열차 수를 늘리십시오.`, 'bad');
      UI.sfx.build();
      UI.ln = null; UI.lineEdit(line); UI.checkHint();
      break;
    }
    case 'line-edit': { const l = G.lines.find(q => q.id === Number(arg)); if (l) UI.lineEdit(l); break; }
    case 'le-train': break;
    case 'le-cars': { const l = UI.selLine; if (!Sim.setCars(G, l, l.cars + Number(arg))) UI.toast('현금이 모자랍니다', 'bad'); UI.lineRender(); break; }
    case 'le-trains': { const l = UI.selLine, n = l.trains + Number(arg); const before = l.trains; Sim.setTrains(G, l, n); if (Number(arg) > 0 && l.trains === before) UI.toast('현금이 모자랍니다', 'bad'); UI.lineRender(); break; }
    case 'le-fare': { const l = UI.selLine; l.fareMul = U.clamp(Math.round((l.fareMul + Number(arg) * 0.05) * 100) / 100, 0.5, 2.5); G.dirty = true; UI.lineRender(); break; }
    case 'le-peak': case 'le-off': { const l = UI.selLine, k = a === 'le-peak' ? 'headPeak' : 'headOff'; const v = l[k]; l[k] = U.clamp(v + Number(arg) * (v >= 20 ? 5 : v >= 10 ? 2 : 1), 2, 120); Net.routeLine(G, l); G.dirty = true; UI.lineRender(); break; }
    case 'le-start': { const l = UI.selLine; l.start = U.clamp(l.start + Number(arg) * 30, 240, l.end - 60); Net.routeLine(G, l); G.dirty = true; UI.lineRender(); break; }
    case 'le-end': { const l = UI.selLine; l.end = U.clamp(l.end + Number(arg) * 30, l.start + 60, 1440 + 90); Net.routeLine(G, l); G.dirty = true; UI.lineRender(); break; }
    case 'le-tt': UI.showTT = !UI.showTT; UI.lineRender(); break;
    case 'le-del': Sim.removeLine(G, UI.selLine); R.highlightLine(G, null); UI.toast('노선을 폐지하고 열차를 팔았습니다'); UI.linesPanel(); break;
    case 'fin-tab': UI.financePanel(arg); break;
    case 'op-staff': G.player().settings.staff = Number(arg); Sim.costRates(G, G.player()); G.dirty = true; UI.financePanel('ops'); break;
    case 'op-eco': G.player().settings.eco = arg === '1'; G.touch(); UI.financePanel('ops'); break;
    case 'borrow': { const m = Sim.borrow(G, G.player(), Number(arg)); if (m <= 0) UI.toast('대출 한도가 찼습니다', 'bad'); else UI.toast(`${U.money(m)} 대출`); UI.financePanel('loan'); break; }
    case 'repay': { const me = G.player(); const m = Sim.repay(G, me, arg === 'all' ? me.debt : Number(arg)); UI.toast(m > 0 ? `${U.money(m)} 상환` : '갚을 현금이 없습니다', m > 0 ? '' : 'bad'); UI.financePanel('loan'); break; }
    case 'save-slot': UI.toast(Sim.saveTo(G, arg) ? `${arg}번 슬롯에 저장했습니다` : '저장하지 못했습니다', ''); UI.menuPanel(); break;
    case 'mute': setMuted(!muted); UI.menuPanel(); break;
    case 'to-lobby': toLobby(); break;
    case 'restart': startGame(Object.assign({}, UI.game.opt)); break;
    case 'continue-win': UI.$('#ending').classList.remove('on'); UI.game.outcome = null; UI.game.wonOnce = true; scene = 'play'; break;
    default: break;
  }
};

UI.input = function (k, el, arg) {
  const G = UI.game;
  switch (k) {
    case 'setting-vol': UI.settings.volume = Number(el.value); UI.saveSettings(); UI.applySettings(); el.previousElementSibling.querySelector('.num').textContent = Math.round(UI.settings.volume * 100); break;
    case 'st-hm': UI.st.hm = Number(el.value); el.previousElementSibling.querySelector('.num').textContent = UI.st.hm + 'm'; clearTimeout(UI._hmT); UI._hmT = setTimeout(() => UI.stationCheck(), 120); break;
    case 'leg-h': UI.tr.legs[Number(arg)].h = Number(el.value); UI.trackSync(); break;
    case 'tr-elec': UI.tr.elec = el.checked; UI.trackSync(); break;
    case 'tr-hs': UI.tr.hs = el.checked; UI.trackSync(); break;
    case 'ln-train': UI.ln.train = el.value; UI.newLinePanel(); break;
    case 'ln-name': UI.selLine.name = el.value.trim().slice(0, 14) || UI.selLine.name; break;
    case 'le-train': if (!Sim.setTrainType(G, UI.selLine, el.value)) UI.toast('현금이 모자랍니다', 'bad'); UI.lineRender(); break;
    case 'op': { const me = G.player(); me.settings[arg] = Number(el.value); clearTimeout(UI._opT); UI._opT = setTimeout(() => { G.dirty = true; Sim.costRates(G, me); UI.financePanel('ops'); }, 250); break; }
    case 'lay': R.toggles[arg] = el.checked; break;
    default: break;
  }
};
