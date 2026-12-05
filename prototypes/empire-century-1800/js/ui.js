// PROTOTYPE - NOT FOR PRODUCTION
// Question: 휴대폰 화면에서 촘촘한 세계지도와 프로빈스 운영, 전선 전쟁을 끊김 없이 실시간으로 즐길 수 있을까?
// Date: 2026-12-05
// 화면 UI (DOM): 상단 바, 시간, 메뉴, 소식, 선택 패널, 큰 패널, 사건 창, 제목·결과 화면, 안내.
'use strict';

const UI_STATE = { prov: -1, army: 0, panel: null, sub: null, eventOpen: false, tut: 0, tutT: 0, lastHud: 0, diplo: -1, pickNat: 'FRA', pickDiff: 'normal', toastT: 0 };
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---- 아이콘: 코드로 그린 SVG (이모지 없음) ----
const IC = {
  gold: '<svg viewBox="0 0 20 20"><ellipse cx="10" cy="13" rx="7" ry="3" fill="#b8892e"/><rect x="3" y="8" width="14" height="5" fill="#d9a83a"/><ellipse cx="10" cy="8" rx="7" ry="3" fill="#f2cf63" stroke="#8a6420" stroke-width=".8"/><text x="10" y="10" font-size="5" text-anchor="middle" fill="#8a6420" font-weight="bold">G</text></svg>',
  men: '<svg viewBox="0 0 20 20"><circle cx="10" cy="5" r="2.6" fill="#e9c9a0"/><path d="M6 4.2 Q10 0.5 14 4.2 Q10 3.4 6 4.2Z" fill="#222"/><path d="M6.5 8h7l.6 6h-8.2z" fill="#4a6aa8"/><path d="M7 14h2.2v5H7zM10.8 14H13v5h-2.2z" fill="#eee"/><path d="M5 7v12" stroke="#5a3e22" stroke-width="1.2"/></svg>',
  pop: '<svg viewBox="0 0 20 20"><circle cx="7" cy="6" r="2.5" fill="#d8c3a0"/><circle cx="13.5" cy="7" r="2.2" fill="#c9b08a"/><path d="M3 17q4-8 8 0z" fill="#8a6e4a"/><path d="M9.5 17q4-7 8 0z" fill="#6f583a"/></svg>',
  prestige: '<svg viewBox="0 0 20 20"><path d="M4 15 Q2 8 6 3 M16 15 Q18 8 14 3" stroke="#6f8a3a" stroke-width="1.6" fill="none"/><path d="M5 12l-2-1M5 9l-2.3-1.4M6 6l-2-2M15 12l2-1M15 9l2.3-1.4M14 6l2-2" stroke="#8aa64a" stroke-width="1.4"/><path d="M7 14l3-8 3 8z" fill="#d9a83a"/></svg>',
  stab: '<svg viewBox="0 0 20 20"><path d="M10 3v13M5 16h10" stroke="#8a6e4a" stroke-width="1.5"/><path d="M3 6h14" stroke="#8a6e4a" stroke-width="1.3"/><path d="M3 6l-2 5h4zM17 6l-2 5h4z" fill="#c9a65a" stroke="#6f583a" stroke-width=".6"/></svg>',
  rank: '<svg viewBox="0 0 20 20"><path d="M6 3h8v4a4 4 0 0 1-8 0z" fill="#e2b84a" stroke="#8a6420" stroke-width=".7"/><path d="M6 4H3q0 4 3.5 4M14 4h3q0 4-3.5 4" stroke="#8a6420" fill="none"/><path d="M9 11h2v3H9zM6.5 14h7v3h-7z" fill="#b8892e"/></svg>',
  gov: '<svg viewBox="0 0 20 20"><path d="M2 8l8-5 8 5z" fill="#d9c08a" stroke="#6f583a" stroke-width=".7"/><path d="M4 9h2v6H4zM9 9h2v6H9zM14 9h2v6h-2z" fill="#efe2c2"/><path d="M2 16h16v2H2z" fill="#b8924a"/></svg>',
  army: '<svg viewBox="0 0 20 20"><path d="M4 16L15 3M16 16L5 3" stroke="#e8e2d0" stroke-width="1.8"/><path d="M3 14l3 3M17 14l-3 3" stroke="#d9a83a" stroke-width="2.2"/></svg>',
  diplo: '<svg viewBox="0 0 20 20"><path d="M2 10l4-3 4 2 4-2 4 3-6 5z" fill="#d9c08a" stroke="#6f583a" stroke-width=".7"/><path d="M6 11l3 2M8 10l3 2.3" stroke="#6f583a" stroke-width=".8"/></svg>',
  tech: '<svg viewBox="0 0 20 20"><path d="M7 2h6M8.5 2v6L4 16q-.6 2 1.5 2h9q2.1 0 1.5-2L11.5 8V2" fill="#d8e4e0" stroke="#6f583a" stroke-width=".9"/><path d="M5.2 14h9.6l1 2.2q.2 1-1 1H5.2q-1.2 0-1-1z" fill="#7fae9a"/></svg>',
  war: '<svg viewBox="0 0 20 20"><circle cx="6" cy="14" r="3.2" fill="#5a4630"/><circle cx="6" cy="14" r="1.2" fill="#c9a65a"/><path d="M6 13l11-6-1-2-11 6z" fill="#3a3a3a"/><circle cx="17.5" cy="5.5" r="1" fill="#222"/></svg>',
  list: '<svg viewBox="0 0 20 20"><path d="M3 4h14v13H3z" fill="#efe2c2" stroke="#6f583a" stroke-width=".8"/><path d="M5 7h10M5 10h10M5 13h7" stroke="#6f583a" stroke-width="1"/></svg>',
  menu: '<svg viewBox="0 0 20 20"><path d="M3 5h14M3 10h14M3 15h14" stroke="#e8dcc0" stroke-width="2.2"/></svg>',
  play: '<svg viewBox="0 0 20 20"><path d="M6 3l11 7-11 7z" fill="#f2e2b0"/></svg>',
  pause: '<svg viewBox="0 0 20 20"><path d="M5 3h3.5v14H5zM11.5 3H15v14h-3.5z" fill="#f2e2b0"/></svg>',
  news: '<svg viewBox="0 0 20 20"><path d="M3 4h12v12H5a2 2 0 0 1-2-2z" fill="#efe2c2" stroke="#6f583a" stroke-width=".8"/><path d="M15 7h2v8a1.5 1.5 0 0 1-3 0" fill="none" stroke="#6f583a"/><path d="M5 7h8M5 10h8M5 13h5" stroke="#6f583a"/></svg>',
  rotate: '<svg viewBox="0 0 64 64"><rect x="20" y="8" width="24" height="40" rx="4" fill="none" stroke="#e8dcc0" stroke-width="3"/><rect x="10" y="34" width="40" height="22" rx="4" fill="#e8dcc0" opacity=".35"/><path d="M50 20 a16 16 0 0 1 2 18" stroke="#d9a83a" stroke-width="3" fill="none"/><path d="M47 37l5 2 2-5" stroke="#d9a83a" stroke-width="3" fill="none"/></svg>',
};
function flagSvg(f, w = 22, h = 14) {
  let inner = '';
  if (!f) inner = `<rect width="${w}" height="${h}" fill="#ccc"/>`;
  else if (f.t === 'v3') inner = f.c.map((c, k) => `<rect x="${k * w / 3}" width="${w / 3 + 0.3}" height="${h}" fill="${c}"/>`).join('');
  else if (f.t === 'h3') inner = f.c.map((c, k) => `<rect y="${k * h / 3}" width="${w}" height="${h / 3 + 0.3}" fill="${c}"/>`).join('');
  else if (f.t === 'h2') inner = `<rect width="${w}" height="${h / 2}" fill="${f.c[0]}"/><rect y="${h / 2}" width="${w}" height="${h / 2}" fill="${f.c[1]}"/>`;
  else if (f.t === 'cross') inner = `<rect width="${w}" height="${h}" fill="${f.c[0]}"/><rect x="${w * 0.28}" width="${w * 0.16}" height="${h}" fill="${f.c[2]}"/><rect y="${h * 0.4}" width="${w}" height="${h * 0.2}" fill="${f.c[2]}"/><rect x="${w * 0.32}" width="${w * 0.08}" height="${h}" fill="${f.c[1]}"/><rect y="${h * 0.45}" width="${w}" height="${h * 0.1}" fill="${f.c[1]}"/>`;
  else inner = `<rect width="${w}" height="${h}" fill="${f.c[0]}"/><circle cx="${w * 0.45}" cy="${h / 2}" r="${h * 0.26}" fill="${f.c[1]}"/>`;
  return `<svg class="flag" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${inner}<rect width="${w}" height="${h}" fill="none" stroke="rgba(0,0,0,.45)" stroke-width=".8"/></svg>`;
}
function fmtGold(v) { const a = Math.abs(v); const s = a >= 1000 ? (a / 1000).toFixed(1) + 'K' : a >= 100 ? a.toFixed(0) : a.toFixed(1); return (v < 0 ? '−' : '') + s; }
function fmtPop(k) { const m = k / 1000; return m >= 100 ? m.toFixed(0) + 'M' : m >= 1 ? m.toFixed(1) + 'M' : (k).toFixed(0) + 'K'; }
function sign(v, f = fmtGold) { return (v >= 0 ? '+' : '') + f(v); }

// ---------------------------------------------------------------- 뼈대
function buildUI() {
  $('#ui').innerHTML = `
  <div id="top" class="bar">
    <div id="who"></div>
    <div class="chip" data-tip="gold">${IC.gold}<b id="c-gold"></b><i id="c-inc"></i></div>
    <div class="chip" data-tip="men">${IC.men}<b id="c-men"></b><i id="c-tgt"></i></div>
    <div class="chip" data-tip="pop">${IC.pop}<b id="c-pop"></b></div>
    <div class="chip" data-tip="pres">${IC.prestige}<b id="c-pres"></b></div>
    <div class="chip" data-tip="stab">${IC.stab}<b id="c-stab"></b></div>
    <div class="chip" data-tip="rank">${IC.rank}<b id="c-rank"></b></div>
  </div>
  <div id="time" class="bar">
    <button id="t-play" class="tbtn" aria-label="재생/정지"></button>
    <div><div id="t-date"></div><div id="t-speed"></div></div>
  </div>
  <div id="side">
    <button data-p="gov">${IC.gov}<span>정부</span></button>
    <button data-p="army">${IC.army}<span>군사</span></button>
    <button data-p="diplo">${IC.diplo}<span>외교</span></button>
    <button data-p="tech">${IC.tech}<span>기술</span></button>
    <button data-p="war">${IC.war}<span>전황</span></button>
    <button data-p="rank">${IC.list}<span>순위</span></button>
    <button data-p="menu">${IC.menu}<span>메뉴</span></button>
  </div>
  <div id="news"><div id="news-h">${IC.news}<span>소식</span></div><div id="news-l"></div></div>
  <div id="sel" class="panel hidden"></div>
  <div id="big" class="panel hidden"></div>
  <div id="toast" class="hidden"></div>
  <div id="event" class="hidden"></div>
  <div id="overlay" class="hidden"></div>
  <div id="rotate">${IC.rotate}<p>기기를 가로로 돌려 주세요</p></div>`;
  document.querySelectorAll('#side button').forEach(b => b.addEventListener('click', () => { sfx('click'); togglePanel(b.dataset.p); }));
  $('#t-play').addEventListener('click', () => { sfx('click'); togglePause(); });
  $('#t-speed').addEventListener('click', e => { const k = e.target.dataset && e.target.dataset.s; if (k) { state.speed = +k; state.paused = false; sfx('click'); tutorialStep(1); } });
  $('#news-h').addEventListener('click', () => $('#news').classList.toggle('open'));
  $('#news-l').addEventListener('click', e => { const el = e.target.closest('[data-prov]'); if (el && +el.dataset.prov >= 0) { focusProv(+el.dataset.prov, 4); } });
  document.querySelectorAll('#top .chip').forEach(ch => ch.addEventListener('click', () => { sfx('click'); togglePanel(ch.dataset.tip === 'rank' ? 'rank' : 'gov'); }));
}

// ---------------------------------------------------------------- 매 프레임 갱신 (가벼운 것만, 5Hz)
function updateHUD(force) {
  const now = performance.now(); if (!force && now - UI_STATE.lastHud < 200) return; UI_STATE.lastHud = now;
  const n = G.nations[G.player];
  $('#who').innerHTML = `${flagSvg(n.flag, 26, 17)}<span>${esc(n.name)}</span>`;
  $('#c-gold').textContent = fmtGold(n.gold); const inc = $('#c-inc'); inc.textContent = sign(n.income) + '/월'; inc.className = n.income >= 0 ? 'pos' : 'neg';
  $('#c-men').textContent = fmtMen(n.soldiers); $('#c-tgt').textContent = '/' + fmtMen(n.target);
  $('#c-pop').textContent = fmtPop(n.pop); $('#c-pres').textContent = Math.round(n.prestige);
  $('#c-stab').textContent = Math.round(n.stab); $('#c-rank').textContent = playerRank() + '위';
  $('#t-date').textContent = dateStr();
  $('#t-play').innerHTML = state.paused ? IC.play : IC.pause;
  $('#t-play').classList.toggle('blink', state.paused && UI_STATE.tut === 0 && !UI_STATE.eventOpen);
  $('#t-speed').innerHTML = [1, 2, 3, 4, 5].map(k => `<i data-s="${k}" class="${k <= state.speed ? 'on' : ''}"></i>`).join('');
  // 소식
  const nl = $('#news-l'); const key = G.news.length ? G.news[0].text + G.news.length : '';
  if (nl.dataset.k !== key) { nl.dataset.k = key; nl.innerHTML = G.news.slice(0, 14).map(x => `<div class="nw ${x.kind}" data-prov="${x.prov}">${esc(x.text)}</div>`).join(''); }
  if (UI_STATE.sel === 'prov' || UI_STATE.sel === 'army') renderSel();
  if (UI_STATE.panel && UI_STATE.panel !== 'menu' && !UI_STATE.noAuto) renderPanel(true);
}

// ---------------------------------------------------------------- 선택 패널 (프로빈스·군대)
function selectProv(p) {
  const old = UI_STATE.prov; UI_STATE.prov = p; UI_STATE.army = 0; UI_STATE.sel = p >= 0 ? 'prov' : null;
  if (old >= 0) DIRTY.add(old); if (p >= 0) DIRTY.add(p);
  renderSel();
}
function selectArmy(id) {
  const old = UI_STATE.prov; UI_STATE.prov = -1; if (old >= 0) DIRTY.add(old);
  UI_STATE.army = id; UI_STATE.sel = id ? 'army' : null; renderSel();
}
function renderSel() {
  const el = $('#sel');
  if (UI_STATE.sel === 'army') {
    const a = G.armies.find(x => x.id === UI_STATE.army); if (!a) { el.classList.add('hidden'); UI_STATE.sel = null; return; }
    const n = G.nations[a.nat], mine = a.nat === G.player, cap = moraleCap(n);
    let status = '주둔'; const c = G.prov.ctrl[a.prov];
    if (G.battles[a.prov]) status = '전투 중'; else if (a.retreat > 0) status = '후퇴 중'; else if (a.path.length) status = `행군 중 → ${MD.name[a.path[a.path.length - 1]]}`;
    else if (G.prov.siegeBy[a.prov] === a.nat) status = G.prov.owner[a.prov] < 0 ? '편입 중' : '점령 중';
    const html = `<div class="sel-h">${flagSvg(n.flag)}<b>${esc(n.name)} 군단</b><button class="x" data-a="close">닫기</button></div>
      <div class="sel-b"><div class="kv"><span>병력</span><b>${fmtMen(a.soldiers)}</b></div>
      <div class="kv"><span>사기</span><b>${Math.round(a.morale * 100)} / ${Math.round(cap * 100)}</b></div>
      <div class="kv"><span>보급</span><b>${Math.round(a.supply * 100)}</b></div>
      <div class="kv"><span>위치</span><b>${esc(MD.name[a.prov])}</b></div>
      <div class="kv wide"><span>상태</span><b>${esc(status)}</b></div></div>
      ${mine ? `<div class="sel-a"><button data-a="auto" class="${a.mode === 'auto' ? 'on' : ''}">자동 전선 ${a.mode === 'auto' ? '켜짐' : '꺼짐'}</button><button data-a="stop">정지</button><button data-a="home">수도로</button></div><p class="hint">지도의 프로빈스를 탭하면 그곳으로 이동해 주둔합니다.</p>` : ''}`;
    if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; bindSel(a); }
    el.classList.remove('hidden'); return;
  }
  if (UI_STATE.sel === 'prov' && UI_STATE.prov >= 0) {
    const p = UI_STATE.prov, o = G.prov.owner[p], c = G.prov.ctrl[p], on = o >= 0 ? G.nations[o] : null;
    const mine = o === G.player;
    const tax = on ? provTax(p, on) * (1 + fx(on, 'tax')) : 0;
    const occ = c !== o && c >= 0 ? `<div class="kv wide warnc"><span>점령</span><b>${esc(G.nations[c].name)} 군이 점령</b></div>` : '';
    const sb = G.prov.siegeBy[p];
    const sg = sb >= 0 ? `<div class="kv wide"><span>${o < 0 ? '편입' : '포위'}</span><b>${esc(G.nations[sb].name)} · ${Math.round(G.prov.siege[p])}일째</b></div>` : '';
    const cost = mine ? devCost(p) : 0;
    const html = `<div class="sel-h">${on ? flagSvg(on.flag) : ''}<b>${esc(MD.name[p])}</b><button class="x" data-a="close">닫기</button></div>
      <div class="sel-b"><div class="kv"><span>주인</span><b>${on ? esc(on.name) : '무주지'}</b></div>
      <div class="kv"><span>인구</span><b>${fmtPop(G.prov.pop[p])}</b></div>
      <div class="kv"><span>개발도</span><b>${G.prov.dev[p].toFixed(0)}</b></div>
      <div class="kv"><span>세금</span><b>${on ? tax.toFixed(2) + '/월' : '—'}</b></div>${occ}${sg}</div>
      <div class="sel-a">${mine ? `<button data-a="dev" ${G.nations[G.player].gold < cost || G.prov.dev[p] >= tune.dev_max ? 'disabled' : ''}>개발 투자 (${fmtGold(cost)})</button>` : ''}
      ${on && !mine ? `<button data-a="nation">${esc(on.name)} 외교</button>` : ''}</div>
      ${o < 0 ? '<p class="hint">무주지입니다. 군대를 보내 머무르면 영토로 편입됩니다.</p>' : ''}`;
    if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; bindSel(null, p); }
    el.classList.remove('hidden'); return;
  }
  el.classList.add('hidden');
}
function bindSel(a, p) {
  $('#sel').querySelectorAll('button').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation(); sfx('click');
    const k = b.dataset.a;
    if (k === 'close') { selectProv(-1); UI_STATE.sel = null; UI_STATE.army = 0; $('#sel').classList.add('hidden'); return; }
    if (k === 'auto' && a) { a.mode = a.mode === 'auto' ? 'hold' : 'auto'; a.think = 0; }
    if (k === 'stop' && a) { a.path = []; a.mode = 'hold'; }
    if (k === 'home' && a) { a.mode = 'hold'; orderMove(a, G.nations[G.player].capital); }
    if (k === 'dev') { if (invest(G.nations[G.player], p)) { sfx('coin'); dirtyProv(p, false); } }
    if (k === 'nation') { UI_STATE.diplo = G.prov.owner[p]; openPanel('diplo'); }
    $('#sel').dataset.html = ''; renderSel(); updateHUD(true);
  }));
}

// ---------------------------------------------------------------- 큰 패널
function togglePanel(k) {
  if (k === 'menu') { scene = 'pause'; renderPause(); return; }
  if (UI_STATE.panel === k) closePanel(); else openPanel(k);
}
function openPanel(k) { $('#ui').classList.add('bigopen'); UI_STATE.panel = k; renderPanel(); $('#big').classList.remove('hidden'); }
function closePanel() { $('#ui').classList.remove('bigopen'); UI_STATE.panel = null; $('#big').classList.add('hidden'); $('#big').dataset.html = ''; }
function renderPanel(auto) {
  const k = UI_STATE.panel; if (!k) return;
  const n = G.nations[G.player];
  let title = '', body = '';
  if (k === 'gov') { title = '정부'; body = govPanel(n); }
  if (k === 'army') { title = '군사'; body = armyPanel(n); }
  if (k === 'diplo') { title = '외교'; body = diploPanel(n); }
  if (k === 'tech') { title = '기술'; body = techPanel(n); }
  if (k === 'war') { title = '전황'; body = warPanel(n); }
  if (k === 'rank') { title = `순위 · ${tune.end_year}년 결산까지 ${Math.max(0, tune.end_year - year())}년`; body = rankPanel(n); }
  const html = `<div class="big-h"><b>${title}</b><button class="x" data-act="close">닫기</button></div><div class="big-b">${body}</div>`;
  const el = $('#big');
  if (el.dataset.html === html) return;
  const sc = el.querySelector('.big-b'); const top = sc ? sc.scrollTop : 0;
  el.innerHTML = html; el.dataset.html = html;
  const nb = el.querySelector('.big-b'); if (nb && auto) nb.scrollTop = top;
  el.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); sfx('click'); panelAct(b.dataset.act, b.dataset.v); }));
}
function govPanel(n) {
  const war = atWarAny(n);
  const inc = n.inc || {};
  const lvls = [1, 2, 3, 4, 5].map(l => {
    const cost = upkeepCost(n, l), cap = CONFIG['morale_cap_' + l].value * (1 + fx(n, 'mor'));
    return `<button class="lvl ${n.upkeep === l ? 'on' : ''}" data-act="upkeep" data-v="${l}"><b>${l}단계</b><span>${fmtGold(cost)}/월</span><span>사기·보급 ${Math.round(cap * 100)}</span></button>`;
  }).join('');
  const t = (law) => { const save = n.law; n.law = law; const tg = manpowerTarget(n); const c = upkeepCost(Object.assign({}, n, { soldiers: tg })); n.law = save; return [tg, c]; };
  const [cT, cC] = t('conscription'), [vT, vC] = t('volunteer');
  const vote = n.vote ? `<p class="note">의회 표결 진행 중: ${n.vote.law === 'conscription' ? '징병제' : '모병제'} 법안 · ${dateStr(n.vote.day)} 표결 (예상 찬성 ${Math.round(voteYes(n, n.vote.law))}%)</p>` : '';
  return `
  <section><h4>국고</h4>
    <div class="row"><span>세금</span><b class="pos">+${fmtGold(inc.tax || 0)}</b></div>
    <div class="row"><span>무역 (협정 ${n.trades.length}개, 해안 ${n.coast}곳)</span><b class="pos">+${fmtGold(inc.trade || 0)}</b></div>
    ${inc.reps ? `<div class="row"><span>배상금</span><b class="${inc.reps >= 0 ? 'pos' : 'neg'}">${sign(inc.reps)}</b></div>` : ''}
    <div class="row"><span>군 유지비</span><b class="neg">−${fmtGold(inc.upkeep || 0)}</b></div>
    <div class="row tot"><span>월 수지</span><b class="${n.income >= 0 ? 'pos' : 'neg'}">${sign(n.income)}</b></div>
    <div class="row"><span>안정도 (세금·연구·의회에 영향)</span><b>${Math.round(n.stab)}</b></div>
  </section>
  <section><h4>병역 제도 ${n.parliament ? '<em>의회 있음 · 바꾸려면 표결</em>' : '<em>의회 없음 · 칙령 (안정도 −5)</em>'}</h4>
    <div class="laws">
      <button class="law ${n.law === 'conscription' ? 'on' : ''}" data-act="law" data-v="conscription"><b>징병제</b><span>남성 인구 비례 병력 · ${war ? '전시' : '평시'} 목표 ${fmtMen(cT)}</span><span>유지비 약 ${fmtGold(cC)}/월 (${n.upkeep}단계)</span></button>
      <button class="law ${n.law === 'volunteer' ? 'on' : ''}" data-act="law" data-v="volunteer"><b>모병제</b><span>병력은 적지만 유지비가 적다 · 목표 ${fmtMen(vT)}</span><span>유지비 약 ${fmtGold(vC)}/월 (${n.upkeep}단계)</span></button>
    </div>${vote}
    <p class="note">군대는 따로 뽑지 않습니다. 병력은 인구에 비례해 생기고 전시엔 늘어나며, 유지비만 냅니다.</p>
  </section>
  <section><h4>군 유지비 단계 <em>낮을수록 싸지만 사기와 보급이 떨어진다</em></h4><div class="lvls">${lvls}</div></section>
  <section><h4>보너스</h4><p class="note">${govBonuses(n)}</p></section>`;
}
function govBonuses(n) {
  const parts = [['tax', '세금'], ['man', '병력'], ['cbt', '전투력'], ['res', '연구'], ['move', '행군'], ['trade', '무역'], ['col', '편입']];
  const s = parts.map(([k, nm]) => { const v = fx(n, k); return v ? `${nm} ${v > 0 ? '+' : ''}${Math.round(v * 100)}%` : null; }).filter(Boolean);
  const d = diffBonus(n); if (d) s.push(`난이도 혜택 +${Math.round(d * 100)}%`);
  return s.length ? s.join(' · ') : '없음';
}
function armyPanel(n) {
  const arm = nationArmies(n);
  const rows = arm.map((a, k) => {
    const st = G.battles[a.prov] ? '전투' : a.retreat > 0 ? '후퇴' : a.path.length ? '행군' : G.prov.siegeBy[a.prov] === a.nat ? '점령/편입' : '주둔';
    return `<div class="arow"><button class="lnk" data-act="goarmy" data-v="${a.id}">제${k + 1}군단 · ${esc(MD.name[a.prov])}</button><span>${fmtMen(a.soldiers)}</span><span>사기 ${Math.round(a.morale * 100)}</span><span>${st}</span><button class="sm ${a.mode === 'auto' ? 'on' : ''}" data-act="autoone" data-v="${a.id}">${a.mode === 'auto' ? '자동' : '수동'}</button></div>`;
  }).join('');
  return `<section><h4>군단 ${arm.length}개 · 병력 ${fmtMen(n.soldiers)} / 목표 ${fmtMen(n.target)}</h4>
    <div class="sel-a"><button data-act="allauto">모두 자동 전선</button><button data-act="allhold">모두 수동</button></div>
    ${rows}<p class="note">평시에는 군단을 탭한 뒤 프로빈스를 탭해 주둔지를 정하세요. 전시에는 자동 전선을 켜면 군단이 스스로 전선을 지키고 밀어붙입니다.</p></section>`;
}
function relWord(v) { return v > 60 ? '우호' : v > 20 ? '호의' : v > -20 ? '중립' : v > -60 ? '냉랭' : '적대'; }
function diploPanel(n) {
  const sel = UI_STATE.diplo >= 0 && G.nations[UI_STATE.diplo].alive ? G.nations[UI_STATE.diplo] : null;
  const list = G.nations.filter(m => m.alive && m.i !== n.i).map(m => ({ m, k: (atWar(n.i, m.i) ? 1000 : 0) + (n.allies.includes(m.i) ? 500 : 0) + (n.nbrs.includes(m.i) ? 300 : 0) + m.score / 10 }))
    .sort((a, b) => b.k - a.k).map(({ m }) => `<button class="nrow ${sel && sel.i === m.i ? 'on' : ''}" data-act="dsel" data-v="${m.i}">${flagSvg(m.flag)}<b>${esc(m.name)}</b><span class="${n.rel[m.i] >= 0 ? 'pos' : 'neg'}">${Math.round(n.rel[m.i])}</span><i>${atWar(n.i, m.i) ? '전쟁' : n.allies.includes(m.i) ? '동맹' : n.trades.includes(m.i) ? '무역' : n.nbrs.includes(m.i) ? '이웃' : ''}</i></button>`).join('');
  let detail = '<p class="note">왼쪽에서 나라를 고르세요.</p>';
  if (sel) {
    const ratio = nationStrength(n) / nationStrength(sel);
    const truce = n.truce[sel.i] ? `휴전 ${dateStr(n.truce[sel.i])}까지` : '';
    detail = `<div class="dh">${flagSvg(sel.flag, 36, 23)}<div><b>${esc(sel.name)}</b><span>${PERS_NAME[sel.pers]} · 위상 ${Math.round(sel.prestige)} · 점수 ${G.lastScoreRank.indexOf(sel.i) + 1}위</span></div></div>
      <div class="row"><span>관계</span><b>${Math.round(n.rel[sel.i])} (${relWord(n.rel[sel.i])})</b></div>
      <div class="row"><span>병력</span><b>${fmtMen(sel.soldiers)} · 우리 대비 ${ratio >= 1 ? '약함' : '강함'} (${(1 / ratio).toFixed(2)}배)</b></div>
      <div class="row"><span>인구 · 영토</span><b>${fmtPop(sel.pop)} · 프로빈스 ${sel.provs}</b></div>
      <div class="row"><span>정부</span><b>${sel.parliament ? '의회 있음' : '의회 없음'} · ${sel.law === 'conscription' ? '징병제' : '모병제'}</b></div>
      <div class="row"><span>동맹</span><b>${sel.allies.map(x => esc(G.nations[x].name)).join(', ') || '없음'}</b></div>
      ${truce ? `<div class="row"><span>휴전</span><b>${truce}</b></div>` : ''}
      <div class="dact">
        <button data-act="improve" data-v="${sel.i}" ${n.gold < 15 ? 'disabled' : ''}>관계 개선 (금화 15)</button>
        ${n.allies.includes(sel.i) ? `<button data-act="breakally" data-v="${sel.i}">동맹 파기</button>` : `<button data-act="ally" data-v="${sel.i}" ${atWar(n.i, sel.i) ? 'disabled' : ''}>동맹 제안</button>`}
        ${n.trades.includes(sel.i) ? `<button data-act="untrade" data-v="${sel.i}">무역 중단</button>` : `<button data-act="trade" data-v="${sel.i}" ${atWar(n.i, sel.i) ? 'disabled' : ''}>무역 협정</button>`}
        ${atWar(n.i, sel.i) ? `<button data-act="openwar">전황 보기</button>` : `<button class="danger" data-act="declare" data-v="${sel.i}">선전포고${truce ? ' (휴전 파기)' : ''}</button>`}
      </div><p id="dmsg" class="note">${UI_STATE.dmsg || ''}</p>`;
  }
  return `<div class="split"><div class="nlist">${list}</div><div class="ndetail">${detail}</div></div>`;
}
function techPanel(n) {
  const cats = [['mil', '군사'], ['eco', '경제'], ['soc', '사회'], ['ind', '산업']];
  const cur = n.research ? TECH[n.research] : null;
  const dl = daysLeft(n);
  const head = cur ? `<div class="tcur"><b>연구 중: ${esc(cur.name)}</b><div class="pbar"><i style="width:${Math.round(n.prog * 100)}%"></i></div><span>남은 기간 약 ${dl > 36500 ? '100년 이상' : Math.round(dl) + '일'} · 예상 완료 ${dl > 36500 ? '?' : dateStr(G.day + Math.round(dl))}</span></div>` : '<p class="note">연구할 기술을 고르세요.</p>';
  const cols = cats.map(([c, nm]) => `<div class="tcol"><h5>${nm}</h5>${window.TECHS.filter(t => t.cat === c).sort((a, b) => a.year - b.year).map(t => {
    const done = n.techs.includes(t.id), av = techAvailable(n, t), on = n.research === t.id;
    const days = techCost(t) / researchSpeed(n);
    const early = t.year > year();
    const st = done ? '완료' : on ? '연구 중' : av ? (days > 36500 ? '100년+' : Math.round(days) + '일') : '잠김';
    return `<button class="tcard ${done ? 'done' : ''} ${on ? 'on' : ''} ${av ? 'av' : 'lock'} ${early && !done ? 'early' : ''}" data-act="research" data-v="${t.id}" ${!av || done ? 'disabled' : ''}><b>${esc(t.name)}</b><span>${t.year}년 · ${st}</span><small>${esc(t.desc)}</small></button>`;
  }).join('')}</div>`).join('');
  return `${head}<p class="note">기술은 날짜가 흐르며 완성됩니다. 제 시대보다 이른 기술은 연구 기간이 아주 길어집니다 (연도가 붉은 카드).</p><div class="tgrid">${cols}</div>`;
}
function warPanel(n) {
  const wars = G.wars.filter(w => sideOf(w, n.i));
  if (!wars.length) return '<p class="note">평화로운 시절입니다. 외교 패널에서 선전포고할 수 있습니다.</p>' + allWarsList(n);
  return wars.map(w => {
    const side = sideOf(w, n.i), s = warScore(w) * (side === 'a' ? 1 : -1);
    const mine = side === 'a' ? w.a : w.d, theirs = side === 'a' ? w.d : w.a;
    const lead = (side === 'a' ? w.a[0] : w.d[0]) === n.i;
    const tr = s > 5 ? treatyFor(w, side, s) : null;
    return `<section class="war"><h4>${esc(w.name)} <em>${Math.floor(monthsBetween(w.start, G.day))}개월째</em></h4>
      <div class="wsides"><div>${mine.map(i => flagSvg(G.nations[i].flag) + esc(G.nations[i].name)).join('<br>')}</div><b>대</b><div>${theirs.map(i => flagSvg(G.nations[i].flag) + esc(G.nations[i].name)).join('<br>')}</div></div>
      <div class="wscore"><i style="left:${50 + s / 2}%"></i></div><div class="row"><span>전쟁 점수</span><b class="${s >= 0 ? 'pos' : 'neg'}">${s.toFixed(0)}</b></div>
      ${lead ? `<div class="dact"><button data-act="pwhite" data-v="${w.id}">백지 강화 제안</button>
        <button data-act="pdemand" data-v="${w.id}" ${tr ? '' : 'disabled'}>요구하기${tr ? ` (프로빈스 ${tr.provs.length} · 배상금 ${tr.gold})` : ''}</button>
        <button class="danger" data-act="pconcede" data-v="${w.id}">항복 (땅을 내주고 강화)</button></div>` : '<p class="note">이 전쟁의 강화는 우리 편 지도자가 정합니다.</p>'}
    </section>`;
  }).join('') + `<p id="dmsg" class="note">${UI_STATE.dmsg || ''}</p>` + allWarsList(n);
}
function allWarsList(n) {
  const others = G.wars.filter(w => !sideOf(w, n.i)).slice(0, 8);
  if (!others.length) return '';
  return `<section><h4>세계의 전쟁</h4>${others.map(w => `<div class="row"><span>${esc(w.name)}</span><b>${esc(G.nations[w.a[0]].name)} 대 ${esc(G.nations[w.d[0]].name)}</b></div>`).join('')}</section>`;
}
function rankPanel(n) {
  const rows = G.lastScoreRank.slice(0, 20).map((i, k) => { const m = G.nations[i], p = m.parts || {}; return `<div class="rrow ${i === n.i ? 'me' : ''}"><span>${k + 1}</span>${flagSvg(m.flag)}<b>${esc(m.name)}</b><span>${Math.round(m.score)}</span><small>영토 ${Math.round(p.land || 0)} · 인구 ${Math.round(p.pop || 0)} · 군사 ${Math.round(p.army || 0)} · 위상 ${Math.round(p.prestige || 0)}</small></div>`; }).join('');
  const r = playerRank();
  const me = r > 20 ? `<div class="rrow me"><span>${r}</span>${flagSvg(n.flag)}<b>${esc(n.name)}</b><span>${Math.round(n.score)}</span></div>` : '';
  return `<p class="note">${tune.end_year}년 1월 1일, 영토·인구·군사력·위상을 합친 점수가 가장 높은 나라가 승리합니다.</p>${rows}${me}`;
}
function panelAct(act, v) {
  const n = G.nations[G.player];
  UI_STATE.dmsg = '';
  if (act === 'close') { closePanel(); return; }
  if (act === 'upkeep') { n.upkeep = +v; computeIncome(n); tutorialStep(3); }
  if (act === 'law') {
    const r = proposeLaw(n, v);
    if (r === 'vote') toast('법안을 의회에 올렸습니다. 30일 뒤 표결합니다.');
    if (r === 'decree') toast(`칙령으로 ${v === 'conscription' ? '징병제' : '모병제'}를 시행합니다. (안정도 −5)`);
    if (r === 'pending') toast('이미 표결을 기다리는 법안이 있습니다.');
  }
  if (act === 'goarmy') { const a = G.armies.find(x => x.id === +v); if (a) { selectArmy(a.id); focusProv(a.prov, Math.max(cam.z, 3)); closePanel(); return; } }
  if (act === 'autoone') { const a = G.armies.find(x => x.id === +v); if (a) { a.mode = a.mode === 'auto' ? 'hold' : 'auto'; a.think = 0; } }
  if (act === 'allauto') nationArmies(n).forEach(a => { a.mode = 'auto'; a.think = 0; });
  if (act === 'allhold') nationArmies(n).forEach(a => { a.mode = 'hold'; });
  if (act === 'dsel') UI_STATE.diplo = +v;
  const m = v !== undefined && G.nations[+v];
  if (act === 'improve' && m) { if (n.gold >= 15) { n.gold -= 15; addRel(n.i, m.i, 12); UI_STATE.dmsg = `${m.name}과의 관계가 좋아졌습니다.`; sfx('coin'); } }
  if (act === 'ally' && m) { if (aiAccepts(m, 'ally', n.i)) { allyNations(n.i, m.i); UI_STATE.dmsg = `${m.name}${josa(m.name, '이/가')} 동맹을 받아들였습니다!`; sfx('win'); } else UI_STATE.dmsg = `${m.name}${josa(m.name, '이/가')} 동맹을 거절했습니다. 관계를 더 쌓으세요.`; }
  if (act === 'breakally' && m) { breakAlliance(n.i, m.i); UI_STATE.dmsg = '동맹을 파기했습니다.'; }
  if (act === 'trade' && m) { if (aiAccepts(m, 'trade', n.i)) { setTrade(n.i, m.i, true); UI_STATE.dmsg = `${m.name}${josa(m.name, '과/와')} 무역 협정을 맺었습니다.`; sfx('coin'); } else UI_STATE.dmsg = `${m.name}${josa(m.name, '이/가')} 무역을 거절했습니다.`; }
  if (act === 'untrade' && m) { setTrade(n.i, m.i, false); addRel(n.i, m.i, -10); }
  if (act === 'declare' && m) {
    if (UI_STATE.confirmWar !== m.i) { UI_STATE.confirmWar = m.i; UI_STATE.dmsg = `정말 ${m.name}에 선전포고하시겠습니까? 한 번 더 누르면 전쟁입니다. (안정도 −${tune.war_stability_cost}, 이웃 관계 악화)`; renderPanel(); return; }
    UI_STATE.confirmWar = -1; if (n.truce[m.i]) { n.stab = Math.max(0, n.stab - 15); n.prestige = Math.max(0, n.prestige - 10); }
    declareWar(n.i, m.i, `${n.name}-${m.name} 전쟁`); nationArmies(n).forEach(a => { if (a.mode === 'hold' && !a.path.length) a.mode = 'auto'; });
    toast('전쟁입니다! 군단들이 자동 전선으로 움직입니다. 군단을 탭해 직접 지휘할 수도 있습니다.');
  }
  if (act === 'openwar') { openPanel('war'); return; }
  const w = G.wars.find(x => x.id === +v);
  if (act === 'pwhite' && w) UI_STATE.dmsg = playerProposePeace(w, 'white') ? '백지 강화가 체결되었습니다.' : '적이 백지 강화를 거절했습니다.';
  if (act === 'pdemand' && w) UI_STATE.dmsg = playerProposePeace(w, 'demand') ? '적이 조건을 받아들였습니다!' : '적이 거절했습니다.';
  if (act === 'pconcede' && w) { playerProposePeace(w, 'concede'); UI_STATE.dmsg = '땅을 내주고 강화했습니다.'; }
  if (act === 'research' && v) { if (n.research !== v) { n.research = v; n.prog = 0; } }
  $('#big').dataset.html = ''; renderPanel(); updateHUD(true);
}

// ---------------------------------------------------------------- 사건 창
function showNextEvent() {
  if (UI_STATE.eventOpen || !G.pending.length) return;
  const item = G.pending.shift();
  const e = EV[item.id]; if (!e) return;
  const n = G.nations[G.player];
  if (e.cond && e.chained && !e.cond(GX, n.id, item.ctx)) return;
  UI_STATE.eventOpen = true; $('#ui').classList.add('evopen'); UI_STATE.eventWasPaused = state.paused; state.paused = true;
  const text = evalText(e.text, n, item.ctx);
  const opts = e.opts.map((o, k) => `<button class="opt" data-k="${k}"><b>${esc(evalText(o.t, n, item.ctx))}</b>${o.tip ? `<span>${esc(evalText(o.tip, n, item.ctx))}</span>` : ''}</button>`).join('');
  const el = $('#event');
  el.innerHTML = `<div class="ev"><div class="ev-orn"><canvas width="460" height="54" id="ev-art"></canvas></div><h3>${esc(e.title)}</h3><div class="ev-date">${dateStr()} · ${esc(n.name)}</div><p>${esc(text)}</p><div class="opts">${opts}</div></div>`;
  el.classList.remove('hidden');
  drawEventArt($('#ev-art'), e, n);
  sfx('event');
  el.querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => {
    sfx('click'); choosePlayerOption(item, +b.dataset.k);
    el.classList.add('hidden'); UI_STATE.eventOpen = false; $('#ui').classList.remove('evopen'); state.paused = UI_STATE.eventWasPaused;
    updateHUD(true); renderPanel(); if (UI_STATE.tut === 4) tutorialStep(5);
  }));
}
function drawEventArt(cv, e, n) { // 판화풍 장식: 깃발 두 개와 월계수
  const c = cv.getContext('2d'); const w = cv.width, h = cv.height;
  c.clearRect(0, 0, w, h);
  c.strokeStyle = '#7a5a30'; c.lineWidth = 1.2;
  c.beginPath(); c.moveTo(20, h / 2); c.lineTo(w / 2 - 70, h / 2); c.moveTo(w / 2 + 70, h / 2); c.lineTo(w - 20, h / 2); c.stroke();
  for (const s of [-1, 1]) {
    c.save(); c.translate(w / 2 + s * 40, h - 6); c.rotate(s * 0.35);
    c.strokeStyle = '#3b2a1a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -44); c.stroke();
    drawFlag(c, s > 0 ? 0.8 : -24.8, -44, 24, 15, n.flag, Math.sin(performance.now() / 300) * 0.8, false);
    c.restore();
  }
  c.fillStyle = '#6f8a3a';
  for (let k = 0; k < 7; k++) for (const s of [-1, 1]) { c.save(); c.translate(w / 2 + s * (10 + k * 6), h / 2 + 10 - k * 2.2); c.rotate(s * (0.9 - k * 0.1)); c.beginPath(); c.ellipse(0, 0, 4.5, 1.8, 0, 0, Math.PI * 2); c.fill(); c.restore(); }
  drawFort(c, w / 2, h / 2 + 4, 10, true);
}

// ---------------------------------------------------------------- 안내
function toast(t, ms = 4200) { const el = $('#toast'); el.innerHTML = esc(t); el.classList.remove('hidden'); UI_STATE.toastT = performance.now() + ms; }
function updateToast() { if (UI_STATE.toastT && performance.now() > UI_STATE.toastT && UI_STATE.tut >= 5) { $('#toast').classList.add('hidden'); UI_STATE.toastT = 0; } }
const TUT = [
  '폐하, 국고와 군대를 살펴보시지요. 오른쪽 위의 재생 단추를 누르면 날짜가 흐르고 세금이 쌓입니다.',
  '수도의 군단(깃발 든 병정)을 탭해 보세요. 그다음 국경 프로빈스를 탭하면 그곳을 주둔지로 삼습니다.',
  '좋습니다! 왼쪽 「정부」에서 군 유지비 단계를 바꾸면 사기와 보급이 바로 달라집니다.',
  '곧 첫 국사가 올라옵니다. 지도자의 결단을 내려 주십시오.',
  '곧 첫 국사가 올라옵니다. 지도자의 결단을 내려 주십시오.',
];
function tutorialStep(k) {
  if (UI_STATE.tut >= 5) return;
  if (k === 1 && UI_STATE.tut === 0) UI_STATE.tut = 1;
  else if (k === 2 && UI_STATE.tut === 1) UI_STATE.tut = 2;
  else if (k === 3 && UI_STATE.tut <= 2) UI_STATE.tut = 4;
  else if (k === 5) { UI_STATE.tut = 5; $('#toast').classList.add('hidden'); try { localStorage.setItem('empire1800-tut', '1'); } catch (e) {} return; }
  else return;
  showTut();
}
function showTut() { if (UI_STATE.tut >= 5) return; const el = $('#toast'); el.innerHTML = `<b>안내</b> ${esc(TUT[UI_STATE.tut])}<button data-skip>건너뛰기</button>`; el.classList.remove('hidden'); el.querySelector('[data-skip]').addEventListener('click', () => tutorialStep(5)); }

// ---------------------------------------------------------------- 제목 화면
const RECOMMEND = ['FRA', 'GBR', 'AUS', 'PRU', 'RUS', 'OTT', 'ESP', 'USA', 'CHN', 'JAP', 'KOR', 'PER'];
function renderTitle() {
  const el = $('#overlay'); el.className = 'title';
  const all = window.NATIONS.list.filter(d => !d.dormant);
  const card = d => `<button class="ncard ${UI_STATE.pickNat === d.id ? 'on' : ''}" data-nat="${d.id}">${flagSvg(d.flag, 30, 19)}<b>${esc(d.name)}</b></button>`;
  const diff = DIFF.map(d => `<button class="dbtn ${UI_STATE.pickDiff === d.id ? 'on' : ''}" data-diff="${d.id}"><b>${d.name}</b><span>${esc(d.desc)}</span></button>`).join('');
  el.innerHTML = `<div class="tbox"><div class="ttl"><canvas id="ttl-art" width="520" height="70"></canvas><h1>${TITLE}</h1><p>1800 — ${tune.end_year} · 세계를 이끌 나라를 고르소서</p></div>
    <div class="tcols"><div><h4>추천 강대국</h4><div class="ngrid">${RECOMMEND.map(id => card(all.find(d => d.id === id))).join('')}</div>
    <h4>모든 나라 (${all.length})</h4><div class="ngrid small">${all.filter(d => !RECOMMEND.includes(d.id)).map(card).join('')}</div></div>
    <div><h4>난이도</h4><div class="dgrid">${diff}</div>
    <div class="tstart"><button id="go" class="big">제국을 이끌다</button>${hasSave() ? '<button id="cont">이어하기</button>' : ''}</div>
    <p class="note">조작: 드래그로 지도 이동 · 두 손가락으로 확대 · 탭으로 선택 · 군단을 탭한 뒤 프로빈스를 탭해 이동<br>키보드: Enter 시작 · Space 시간 정지 · 1~5 속도 · 방향키 이동 · +/− 확대 · P 메뉴 · M 소리</p></div></div></div>`;
  el.classList.remove('hidden');
  const art = $('#ttl-art'); if (art) { const c = art.getContext('2d'); const nn = G.nations[idx(UI_STATE.pickNat)] || G.nations[0]; drawSoldier(c, 200, 62, 1.6, nn, 'stand', 0); drawSoldier(c, 260, 62, 1.6, nn, 'stand', 1); drawSoldier(c, 320, 62, 1.6, nn, 'stand', 2); }
  el.querySelectorAll('[data-nat]').forEach(b => b.addEventListener('click', () => { sfx('click'); UI_STATE.pickNat = b.dataset.nat; const k = idx(b.dataset.nat); if (k >= 0 && G.nations[k].capital >= 0) focusProv(G.nations[k].capital, 2.4); renderTitle(); }));
  el.querySelectorAll('[data-diff]').forEach(b => b.addEventListener('click', () => { sfx('click'); UI_STATE.pickDiff = b.dataset.diff; renderTitle(); }));
  $('#go').addEventListener('click', () => { sfx('click'); startGame(false); });
  const ct = $('#cont'); if (ct) ct.addEventListener('click', () => { sfx('click'); startGame(true); });
}
function hideOverlay() { $('#overlay').classList.add('hidden'); $('#overlay').className = 'hidden'; }
function renderPause() {
  const el = $('#overlay'); el.className = 'pause';
  el.innerHTML = `<div class="pbox"><h2>일시정지</h2><button data-m="resume">계속하기</button><button data-m="save">저장하기</button><button data-m="mute">${muted ? '소리 켜기' : '소리 끄기'}</button><button data-m="title">처음 화면으로</button><p class="note" id="pmsg"></p></div>`;
  el.classList.remove('hidden');
  el.querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', () => {
    sfx('click'); const m = b.dataset.m;
    if (m === 'resume') { scene = 'play'; hideOverlay(); }
    if (m === 'save') $('#pmsg').textContent = saveGame() ? '저장했습니다.' : '저장하지 못했습니다.';
    if (m === 'mute') { setMuted(!muted); renderPause(); }
    if (m === 'title') { saveGame(); toTitle(); }
  }));
}
function renderResults() {
  const el = $('#overlay'); el.className = 'results';
  const r = playerRank(), n = G.nations[G.player];
  const rows = G.lastScoreRank.slice(0, 10).map((i, k) => { const m = G.nations[i]; return `<div class="rrow ${i === G.player ? 'me' : ''}"><span>${k + 1}</span>${flagSvg(m.flag)}<b>${esc(m.name)}</b><span>${Math.round(m.score)}</span></div>`; }).join('');
  el.innerHTML = `<div class="pbox wide"><h2>${tune.end_year}년 결산</h2><h3>${r === 1 ? `${esc(n.name)}, 세계 제일의 나라가 되다!` : `${esc(n.name)}, 세계 ${r}위`}</h3>${rows}
    <div class="dact"><button data-m="cont">${tune.end_year}년 이후 계속 플레이</button><button data-m="new">새 게임</button></div></div>`;
  el.classList.remove('hidden');
  el.querySelector('[data-m=cont]').addEventListener('click', () => { G.continued = true; G.showResults = false; scene = 'play'; hideOverlay(); });
  el.querySelector('[data-m=new]').addEventListener('click', () => toTitle());
}
function renderOver() {
  const el = $('#overlay'); el.className = 'over';
  el.innerHTML = `<div class="pbox"><h2>${esc(G.over || '나라를 잃었습니다')}</h2><p>${dateStr()} · ${esc(G.nations[G.player].name)}의 역사가 여기서 끝났습니다.</p><button data-m="new">다시 시작 (R)</button></div>`;
  el.classList.remove('hidden');
  el.querySelector('[data-m=new]').addEventListener('click', () => toTitle());
}
