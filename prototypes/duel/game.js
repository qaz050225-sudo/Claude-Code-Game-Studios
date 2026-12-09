// PROTOTYPE - NOT FOR PRODUCTION
// Question: 챔피언 체력이 목숨이고 동료 성격·키워드로 싸우는 결투가 매 턴 고민을 만드는가?
// Date: 2026-12-09
// The duel: rules from design/gdd/duel.md. Card data in cards.js, tuning in config.js.
'use strict';

// ---- Built to be checked ----------------------------------------------------------------
const params = new URLSearchParams(location.search);
const tune = new Proxy({}, { get: (_, k) => CONFIG[k].value }); // live: tune.speed is CONFIG.speed.value
const STEP = 1 / 60;            // simulation step in seconds
const W = 1280, H = 720;        // logical size
const PIXEL = false;
const FONT = '"Noto Sans KR","Noto Sans CJK KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
const TITLE = '카멜롯 결투';
const CONTROLS = ['마우스: 카드 클릭 → 대상 클릭 · 내 동료 클릭 → 적 클릭으로 공격 · 오른쪽 클릭 취소',
  '키보드: 1~9 카드 내기(대상 자동) · A 자동 공격 · F 융합 · H 혼향 · Space 턴 종료 · P 멈춤 · M 소리'];
const clock = window.GAME_CLOCK || { now: () => performance.now() / 1000 };
let seed;
function rng() { // mulberry32; every gameplay random call reads this, never Math.random
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const events = [];

// ---- Screen ---------------------------------------------------------------------------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let view = { s: 1, ox: 0, oy: 0 };
function fit() {
  const k = Math.min(innerWidth / W, innerHeight / H);
  const r = k * (devicePixelRatio || 1);
  canvas.width = Math.round(W * r); canvas.height = Math.round(H * r);
  canvas.style.width = Math.round(W * k) + 'px'; canvas.style.height = Math.round(H * k) + 'px';
  canvas.style.marginTop = Math.max(0, Math.floor((innerHeight - H * k) / 2)) + 'px';
  ctx.setTransform(r, 0, 0, r, 0, 0); ctx.imageSmoothingEnabled = false;
  view.s = k;
}
addEventListener('resize', fit); fit();
function clear(c) { ctx.fillStyle = c; ctx.fillRect(0, 0, W, H); }
function text(s, x, y, size, c, align = 'center', weight = '') {
  ctx.fillStyle = c; ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align;
  ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}
function wrap(s, maxW, size) { // Korean wraps per character; spaces kept
  ctx.font = `${size}px ${FONT}`;
  const lines = []; let cur = '';
  for (const ch of s) {
    if (ctx.measureText(cur + ch).width > maxW && cur) { lines.push(cur.trim()); cur = ch; } else cur += ch;
  }
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}
function fit1(s, maxW, size) { ctx.font = `${size}px ${FONT}`; while (s.length > 1 && ctx.measureText(s).width > maxW) s = s.slice(0, -1); return s; }
function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
function frameRect(x, y, w, h, c, lw = 2) { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw); }
const inside = (p, r) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;

// ---- Input ----------------------------------------------------------------------------
const down = new Set(), keyHit = new Set();
const pressed = code => keyHit.has(code);
addEventListener('keydown', e => {
  startAudio();
  if (!e.repeat) { down.add(e.code); keyHit.add(e.code); }
  if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Tab') e.preventDefault();
});
addEventListener('keyup', e => down.delete(e.code));
addEventListener('blur', () => down.clear());
const mouse = { x: -1, y: -1 }; const clicks = [];
function toLogical(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / view.s, y: (e.clientY - r.top) / view.s }; }
canvas.addEventListener('pointermove', e => Object.assign(mouse, toLogical(e)));
canvas.addEventListener('pointerdown', e => { startAudio(); clicks.push({ ...toLogical(e), right: e.button === 2 }); });
canvas.addEventListener('contextmenu', e => e.preventDefault());

// ---- Audio ----------------------------------------------------------------------------
let audio = null, muted = false;
function startAudio() {
  if (!audio) {
    const ac = window.GAME_AUDIO || new (window.AudioContext || window.webkitAudioContext)();
    const out = ac.createGain(); out.gain.value = muted ? 0 : tune.volume;
    out.connect(ac.destination); audio = { ac, out };
  }
  if (audio.ac.state === 'suspended') audio.ac.resume();
}
function setMuted(m) { muted = m; if (audio) audio.out.gain.value = m ? 0 : tune.volume; }
addEventListener('tune', () => setMuted(muted));
function tone(freq, dur, type = 'square', vol = 0.2) {
  if (!audio || muted) return;
  const t = audio.ac.currentTime, o = audio.ac.createOscillator(), g = audio.ac.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(audio.out); o.start(t); o.stop(t + dur);
}
const SFX = {
  play: () => { tone(330, 0.08); tone(495, 0.1, 'triangle', 0.15); },
  hit: () => tone(110, 0.12, 'sawtooth', 0.25),
  die: () => { tone(160, 0.2, 'sawtooth', 0.2); tone(80, 0.3, 'square', 0.15); },
  draw: () => tone(880, 0.05, 'triangle', 0.1),
  heal: () => { tone(523, 0.1, 'sine', 0.2); tone(784, 0.15, 'sine', 0.15); },
  turn: () => { tone(262, 0.12, 'triangle', 0.2); tone(392, 0.18, 'triangle', 0.2); },
  fuse: () => { tone(196, 0.2, 'square', 0.2); tone(392, 0.25, 'square', 0.15); tone(587, 0.3, 'triangle', 0.15); },
  bad: () => tone(90, 0.08, 'square', 0.15),
};

// ---- Palette ---------------------------------------------------------------------------
const C = {
  bg: '#121318', lane: '#1a1c22', panel: '#1f2129', panel2: '#272a33', ink: '#e9e1d2', dim: '#a39d91', faint: '#8a847a',
  amber: '#e8a040', rust: '#9c5a32', red: '#d0584a', green: '#7fc070', blue: '#6aa6d8', gold: '#e0c060', violet: '#b48ad8',
};
const TRIBE_C = { 중립: '#a08a6a', 용사: '#c8a048', 기계: '#8f8a84', 기술자: '#b07848', 기사: '#a7b2bf', 검사: '#7f92b8' };

// ---- Game state --------------------------------------------------------------------------
let scene, state, ui;
let uidN = 1;
function reset() {
  seed = Number(params.get('seed')) || CONFIG.seed;
  state = { t: 0, score: 0, gained: '', combo: ui ? ui.combo : 0 };
  ui = { combo: ui ? ui.combo : 0, sel: null, modal: null, hover: null, banner: null };
}
const D = (o) => DEFS[o.id];
function makeSide(key, name, champHp, deckKey, skills) {
  const spec = DECKS[deckKey];
  const ids = [];
  for (const [id, n] of [...spec.allies, ...spec.scrolls]) for (let i = 0; i < n; i++) ids.push(id);
  ids.push(...skills);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const s = { key, name, will: 0, maxWill: 0, deck: ids.map((id) => ({ uid: uidN++, id, enh: false, disc: 0 })),
    deckIds: ids.slice(), hand: [], field: [], grave: [], fatigue: 0, skills, enh: new Set(), hhUsed: 0, turns: 0,
    fused: false, fuseFree: false, fuseBonus: 0 };
  s.champ = { champ: true, side: s, hp: champHp, max: champHp, shake: 0 };
  return s;
}
function startGame() {
  seed = Number(params.get('seed')) || CONFIG.seed;
  const combo = COMBOS[ui.combo];
  const me = makeSide('me', '아서', combo.hp, combo.deck, combo.skills);
  me.combo = combo.key;
  const foe = makeSide('foe', FOE.name, tune.foe_hp, FOE.deck, FOE.skills);
  me.other = foe; foe.other = me;
  state = { t: 0, score: 0, gained: '', combo: ui.combo, turnId: 0, active: 'me', me, foe, removed: 0, log: [], fx: [],
    aiT: 0, over: null };
  ui.sel = null; ui.modal = null; ui.banner = null;
  drawCards(me, tune.hand_first, false, true); drawCards(foe, tune.hand_second, false, true);
  log(`결투 시작 — 아서(${combo.name}) 선공, 터퀸 경 후공`);
  startTurn(me);
}

// ---- Engine helpers (E: what cards.js calls) ----------------------------------------------
function log(t) { state.log.push(t); if (state.log.length > 40) state.log.shift(); events.push({ log: t }); }
const allies = (s) => s.field;
const foeAllies = (s) => s.other.field;
const isMech = (o) => o.tribe === '기계';
const defIsMech = (d) => d.tribe === '기계';
const rage = (s) => s.champ.hp <= s.champ.max * tune.rage_ratio;
const accel = (s) => s.maxWill <= tune.accel_will;
const unyield = (s) => s.maxWill >= tune.unyield_will;
const scent = (s) => s.field.length < s.other.field.length;
const alone = (a) => a.side.field.length === 1 && a.side.field[0] === a;
function syncCount(s) { return s.field.reduce((n, o) => n + (isMech(o) ? (o.id === 'butler' && alone(o) ? 3 : 1) : 0), 0); }
const sync = (s) => syncCount(s) >= tune.sync_count;
function atkOf(a) {
  const d = D(a), s = a.side;
  let v = a.atk + a.tmpAtk + (d.bonusAtk ? d.bonusAtk(a, s) : 0);
  for (const o of s.field) if (D(o).aura) v += D(o).aura(o, a);
  if (s.combo === 'b' && isMech(a) && sync(s)) v += 1;
  return Math.max(0, v);
}
function perTurn(a) { const d = D(a); const base = a.per === '도전' ? 2 : 1; return Math.max(base, d.attacks ? d.attacks(a, a.side) : 1); }
function shy(a) { return a.per === '낯가림' && !(D(a).unshy && D(a).unshy(a)); }
const isTaunt = (o) => shy(o) || o.taunt;
function canAttack(a) {
  const none = { allies: false, champ: false };
  if (a.frozen || shy(a) || a.used >= perTurn(a)) return none;
  if (a.born === state.turnId) {
    const haste = a.per === '급함' || a.haste || (a.side.combo === 'g' && accel(a.side));
    return { allies: haste, champ: a.per === '차분함' };
  }
  return { allies: true, champ: true };
}
function attackTargets(a) {
  if (state.active !== a.side.key) return [];
  const ok = canAttack(a);
  const pool = a.side.other.field.filter((o) => o.per !== '친근함');
  if (pool.length) {
    if (!ok.allies) return [];
    const taunts = pool.filter(isTaunt);
    return taunts.length ? taunts : pool;
  }
  return ok.champ ? [a.side.other.champ] : [];
}
function float(o, t, c) {
  const p = o.champ ? champCenter(o.side) : allyCenter(o);
  if (p) state.fx.push({ x: p.x + (rng() - 0.5) * 20, y: p.y - 10, t, c, life: 1 });
}
function hitAlly(t, n) {
  if (n <= 0) return;
  t.hp -= n; t.flash = 0.25; float(t, `-${n}`, C.red); SFX.hit();
}
function hitChamp(s, n) {
  if (n <= 0) return;
  s.champ.hp -= n; s.champ.shake = 0.3; float(s.champ, `-${n}`, C.red); SFX.hit();
}
function hit(t, n) { t.champ ? hitChamp(t.side, n) : hitAlly(t, n); }
function healChamp(s, n) { const v = Math.min(n, s.champ.max - s.champ.hp); if (v > 0) { s.champ.hp += v; float(s.champ, `+${v}`, C.green); SFX.heal(); } }
function healAlly(a, n) { const v = Math.min(n, a.max - a.hp); if (v > 0) { a.hp += v; float(a, `+${v}`, C.green); } }
function buff(a, at, hp) { a.atk += at; a.hp += hp; a.max += hp; float(a, `+${at}/+${hp}`, C.gold); }
function bestFoeAlly(s) { return s.other.field.slice().sort((p, q) => atkOf(q) - atkOf(p))[0] || null; }
function killableFoe(s, n) { return s.other.field.filter((o) => o.hp <= n).sort((p, q) => atkOf(q) - atkOf(p))[0] || null; }
function addHand(s, id, enh = false) {
  if (s.hand.length >= tune.hand_limit) { log(`${s.name}: 손패가 가득 차 ${DEFS[id].name} 불탐`); return; }
  s.hand.push({ uid: uidN++, id, enh, disc: 0, fresh: 0.4 });
}
function drawCards(s, n, disc = false, quiet = false) {
  for (let i = 0; i < n; i++) {
    const c = s.deck.pop();
    if (!c) { s.fatigue += 1; log(`${s.name}: 덱이 비어 ${s.fatigue} 피해`); hitChamp(s, s.fatigue); continue; }
    if (s.hand.length >= tune.hand_limit) { log(`${s.name}: 손패가 가득 차 ${DEFS[c.id].name} 불탐`); continue; }
    if (disc && DEFS[c.id].kind === 'ally') c.disc = 1;
    c.fresh = 0.4; s.hand.push(c);
    if (!quiet) SFX.draw();
  }
}
function summon(s, id, o = {}) {
  if (s.field.length >= tune.field_slots) { log(`${s.name}: 필드가 가득 차 ${DEFS[id].name}을(를) 못 냄`); return null; }
  const d = DEFS[id];
  const a = { uid: uidN++, id, name: d.name, tribe: d.tribe, per: d.per, atk: o.atk ?? d.atk, hp: o.hp ?? d.hp, max: o.hp ?? d.hp,
    side: s, born: state.turnId, used: 0, tmpAtk: 0, haste: false, taunt: false, frozen: false, fused: !!d.fused, vt: new Set(), flash: 0, lunge: 0, aiSkip: false };
  if (s.combo === 'n' && a.per === '급함') { a.hp += 1; a.max += 1; }
  if (o.at !== undefined) s.field.splice(o.at, 0, a); else s.field.push(a);
  applyVillain(a);
  if (d.onSummon) d.onSummon(a, s);
  return a;
}
function tutor(s, pred, n) {
  for (let k = 0; k < n; k++) {
    const i = s.deck.findIndex((c) => pred(DEFS[c.id]));
    if (i < 0) { log(`${s.name}: 덱에 찾는 카드가 없음`); return; }
    const [c] = s.deck.splice(i, 1);
    if (s.hand.length < tune.hand_limit) { c.fresh = 0.4; s.hand.push(c); }
  }
}
function revive(s, pred, oneOne) {
  for (let i = s.grave.length - 1; i >= 0; i--) {
    if (pred(DEFS[s.grave[i]])) { const id = s.grave.splice(i, 1)[0]; summon(s, id, oneOne ? { atk: 1, hp: 1 } : {}); return; }
  }
  log(`${s.name}: 되살릴 기계 동료가 없음`);
}
function duelPair(s) {
  const mine = s.field.slice().sort((p, q) => atkOf(q) - atkOf(p))[0];
  if (!mine || !s.other.field.length) return;
  const t = s.other.field.slice().sort((p, q) => (q.hp <= atkOf(mine)) - (p.hp <= atkOf(mine)) || atkOf(q) - atkOf(p))[0];
  const am = atkOf(mine), at = atkOf(t); hitAlly(t, am); hitAlly(mine, at);
}
function applyVillain(a) {
  const v = D(a).villain; if (!v) return;
  for (const [n, fn] of v) if (state.removed >= n && !a.vt.has(n)) { a.vt.add(n); fn(a, a.side); float(a, `악당 ${n}`, C.violet); log(`${a.name}: 악당 ${n}장 효과`); }
}
window.E = { accel, rage, scent, sync, alone, allies, foeAllies, isMech, defIsMech, float, draw: drawCards, healChamp, healAlly, hitAlly,
  hit, buff, bestFoeAlly, killableFoe, summon, addHand, tutor, revive, duelPair };

// ---- Rules: cleanup, turns, playing --------------------------------------------------------
function cleanup() {
  for (let guard = 0; guard < 20; guard++) {
    const dead = [];
    for (const s of [state.me, state.foe]) for (const a of s.field) if (a.hp <= 0) dead.push(a);
    if (!dead.length) break;
    for (const a of dead) {
      const s = a.side; const i = s.field.indexOf(a); if (i < 0) continue;
      s.field.splice(i, 1);
      s.grave.push(a.id); state.removed += 1; SFX.die();
      log(`${a.name} 쓰러짐 (제거 ${state.removed})`);
      if (D(a).onDeath) D(a).onDeath(a, s);
    }
    for (const s of [state.me, state.foe]) for (const a of s.field) applyVillain(a);
  }
  for (const s of [state.me, state.foe]) for (const a of s.field) if (D(a).check) D(a).check(a, s);
  checkEnd();
}
function checkEnd() {
  if (state.over) return;
  if (state.me.champ.hp <= 0) { state.over = 'lose'; state.gained = '패배 — 아서가 쓰러졌다'; scene = 'over'; tone(98, 0.6, 'sawtooth', 0.2); }
  else if (state.foe.champ.hp <= 0) { state.over = 'win'; state.gained = '승리 — 터퀸 경이 무릎 꿇었다'; scene = 'results'; SFX.fuse(); }
}
function startTurn(s) {
  state.turnId += 1; state.active = s.key; s.turns += 1;
  s.maxWill = Math.min(tune.will_max, s.maxWill + 1); s.will = s.maxWill;
  for (const a of s.field) { a.used = 0; a.taunt = false; a.aiSkip = false; }
  if (!(s.key === 'me' && s.turns === 1)) drawCards(s, 1); // the first player skips the first draw
  if (s.key === 'foe' && s.field.length) { const a = s.field[Math.floor(rng() * s.field.length)]; a.atk += 1; float(a, '명령서 +1', C.gold); }
  ui.banner = { t: s.key === 'me' ? `내 턴 ${s.turns}` : `터퀸 경의 턴 ${s.turns}`, life: 1.2 };
  ui.sel = null; ui.modal = null; state.aiT = tune.ai_delay * 1.5;
  SFX.turn(); cleanup();
}
function endTurn(s) {
  if (state.over || state.active !== s.key) return;
  for (const a of s.field.slice()) if (D(a).endTurn) D(a).endTurn(a, s);
  for (const a of s.field) { if (a.per === '꼼꼼함') { a.atk += 1; float(a, '+1공', C.gold); } a.tmpAtk = 0; a.haste = false; a.frozen = false; }
  s.fused = false; s.fuseFree = false; s.fuseBonus = 0;
  cleanup(); if (state.over) return;
  startTurn(s.other);
}
function costOf(s, c) {
  const d = DEFS[c.id];
  let v = (c.enh ? d.eCost : d.cost) - c.disc;
  if (s.combo === 'a' && d.fuse) v = Math.max(1, v - 1);
  return Math.max(0, v);
}
function targetsFor(s, tgt) {
  switch (tgt) {
    case 'enemyAlly': return s.other.field.slice();
    case 'enemyAny': return [...s.other.field, s.other.champ];
    case 'myAlly': return s.field.slice();
    case 'myAny': return [...s.field, s.champ];
    case 'myFused': return s.field.filter((o) => o.fused);
    case 'myMech': return s.field.filter(isMech);
    default: return [];
  }
}
const tgtOf = (c) => (c.enh ? DEFS[c.id].eTgt : DEFS[c.id].tgt);
function canPlay(s, c) {
  if (state.active !== s.key || state.over) return false;
  const d = DEFS[c.id];
  if (costOf(s, c) > s.will) return false;
  if (d.kind === 'ally' && s.field.length >= tune.field_slots) return false;
  const tg = tgtOf(c);
  return !tg || targetsFor(s, tg).length > 0;
}
function playCard(s, c, t) {
  if (!canPlay(s, c)) { SFX.bad(); return false; }
  const d = DEFS[c.id], cost = costOf(s, c);
  s.will -= cost; s.hand.splice(s.hand.indexOf(c), 1);
  log(`${s.name}: ${c.enh ? '[혼향] ' : ''}${d.name}${t ? ' → ' + (t.champ ? t.side.name : t.name) : ''}`);
  if (d.kind === 'ally') summon(s, c.id);
  else (c.enh ? d.ePlay : d.play)({ s, t });
  SFX.play(); cleanup(); return true;
}
function attack(a, t) {
  const da = atkOf(a);
  a.used += 1; a.lunge = 0.25; a.lungeTo = t.champ ? champCenter(t.side) : allyCenter(t);
  log(`${a.name} → ${t.champ ? t.side.name : t.name} (${da})`);
  if (t.champ) hitChamp(t.side, da);
  else { const dt = atkOf(t); hitAlly(t, da); hitAlly(a, dt); if (t.hp <= 0 && D(a).onKill) D(a).onKill(a); }
  cleanup();
}
function fusePairs(s) {
  const out = [];
  for (let i = 0; i < s.field.length; i++) for (let j = i + 1; j < s.field.length; j++) {
    const k = [s.field[i].id, s.field[j].id].sort().join('+');
    if (FUSIONS[k]) out.push({ a: s.field[i], b: s.field[j], res: FUSIONS[k] });
  }
  return out;
}
const fuseCost = (s) => (s.combo === 'a' || s.fuseFree ? 0 : tune.fusion_cost);
const canFuse = (s) => state.active === s.key && !s.fused && s.will >= fuseCost(s) && fusePairs(s).length > 0;
function doFuse(s, p) {
  if (!canFuse(s)) return;
  s.will -= fuseCost(s); s.fused = true;
  const at = Math.min(s.field.indexOf(p.a), s.field.indexOf(p.b));
  s.field = s.field.filter((o) => o !== p.a && o !== p.b); // fusion materials are not counted as removed
  const r = summon(s, p.res, { at });
  if (r) {
    if (s.combo === 'base') buff(r, 1, 1);
    if (s.fuseBonus) buff(r, s.fuseBonus, s.fuseBonus);
    if (s.combo === 'a') drawCards(s, 1);
  }
  log(`${s.name}: 융합 ${p.a.name} + ${p.b.name} → ${DEFS[p.res].name}`); SFX.fuse(); cleanup();
}
function hhOptions(s) { return s.skills.filter((id) => !s.enh.has(id)); }
const canHH = (s) => state.active === s.key && s.turns >= tune.honhyang_turn && s.hhUsed < tune.honhyang_uses && s.hand.length < tune.hand_limit && hhOptions(s).length > 0;
function doHH(s, id) {
  if (!canHH(s)) return;
  s.enh.add(id); s.hhUsed += 1; addHand(s, id, true);
  log(`${s.name}: 혼향 — ${DEFS[id].name} 강화`); SFX.fuse();
}

// ---- AI (터퀸 경) and auto-target ------------------------------------------------------
const DMG = { ember: 2, molten: 4, nail: 2, s_strike: 2, t_spear: 3, s_chase: 1 };
function aiTarget(s, c) { // {ok, t}
  const d = DEFS[c.id], tg = tgtOf(c), foe = s.other;
  const byAtk = (arr) => arr.slice().sort((p, q) => atkOf(q) - atkOf(p));
  if (d.kind === 'ally') return { ok: s.field.length < tune.field_slots };
  const dmg = (DMG[c.id] || 0) * (c.enh && (c.id === 's_strike') ? 2 : 1) + (c.enh && c.id === 't_spear' ? 1 : 0) + (c.enh && c.id === 's_chase' ? 1 : 0);
  if (tg === 'enemyAlly') {
    if (!foe.field.length) return { ok: false };
    if (c.id === 'chain') { const t = byAtk(foe.field)[0]; return { ok: atkOf(t) >= 2, t }; }
    const kill = byAtk(foe.field.filter((o) => o.hp <= dmg))[0];
    return { ok: true, t: kill || byAtk(foe.field)[0] };
  }
  if (tg === 'enemyAny') {
    const kill = byAtk(foe.field.filter((o) => o.hp <= dmg && atkOf(o) >= 2))[0];
    return { ok: true, t: kill || foe.champ };
  }
  if (tg === 'myAny') {
    if (s.champ.hp <= s.champ.max - 2) return { ok: true, t: s.champ };
    const hurt = s.field.find((o) => o.hp < o.max); return { ok: !!hurt, t: hurt };
  }
  if (tg) {
    const pool = targetsFor(s, tg); if (!pool.length) return { ok: false };
    const ready = pool.filter((o) => attackTargets(o).length || o.born === state.turnId);
    return { ok: true, t: byAtk(ready.length ? ready : pool)[0] };
  }
  const n = s.field.length, en = foe.field.length;
  switch (c.id) {
    case 't_mail': case 's_aid': return { ok: s.champ.hp <= s.champ.max - 4 };
    case 's_oath': return { ok: s.champ.hp <= s.champ.max - 4 || n >= 2 };
    case 'horn': return { ok: s.field.some((o) => o.tribe === '검사') };
    case 'banner': case 't_assault': case 's_charge': return { ok: n >= 2 };
    case 'shields': return { ok: s.field.some((o) => o.per === '낯가림') };
    case 'gauntlet': return { ok: n > 0 && en > 0 };
    case 'smoke': return { ok: en >= 2 };
    case 'pipe': return { ok: sync(s) };
    case 'furnace': return { ok: fusePairs(s).length > 0 && !s.fused };
    case 'rebuild': case 's_salvage': return { ok: s.grave.some((id) => defIsMech(DEFS[id])) };
    case 't_march': case 's_patrol': case 'scrap': return { ok: n < tune.field_slots };
    case 'note': case 'memo': case 'hazard': case 's_tag': return { ok: s.hand.length < tune.hand_limit - 2 };
    default: return { ok: true };
  }
}
function chooseAttack(a) {
  const opts = attackTargets(a); if (!opts.length) return null;
  if (opts[0].champ) return opts[0];
  const am = atkOf(a); let best = null, bs = 0;
  for (const t of opts) {
    const kill = am >= t.hp, live = atkOf(t) < a.hp;
    let sc = 0;
    if (kill && live) sc = 100 + atkOf(t) * 3 + DEFS[t.id].cost;
    else if (kill && atkOf(t) >= am) sc = 50 + atkOf(t);
    else if (live && am > 0) sc = 20 + atkOf(t);
    if (sc > bs) { bs = sc; best = t; }
  }
  return best;
}
function aiAttackOne(s) {
  for (const a of s.field) {
    if (a.aiSkip) continue;
    const t = chooseAttack(a);
    if (t) { attack(a, t); return true; }
    a.aiSkip = true;
  }
  return false;
}
function aiStep() {
  const s = state.foe;
  if (canHH(s)) { const opt = hhOptions(s); doHH(s, opt.includes('t_spear') ? 't_spear' : opt[0]); return true; }
  if (canFuse(s)) { doFuse(s, fusePairs(s)[0]); return true; }
  const hand = s.hand.slice().sort((p, q) => costOf(s, q) - costOf(s, p));
  for (const c of hand) {
    if (!canPlay(s, c)) continue;
    const r = aiTarget(s, c);
    if (r.ok && (!tgtOf(c) || r.t)) { playCard(s, c, r.t); return true; }
  }
  for (const a of s.field) if (!attackTargets(a).length) a.aiSkip = true;
  return aiAttackOne(s);
}

// ---- Layout ---------------------------------------------------------------------------
const CW = 124, CH = 142, GAP = 10, FIELD_CX = 525;
const ROW_Y = { foe: 150, me: 308 };
function fieldRect(key, i, n) { const tot = n * CW + (n - 1) * GAP; return { x: FIELD_CX - tot / 2 + i * (CW + GAP), y: ROW_Y[key], w: CW, h: CH }; }
function allyCenter(a) { const s = a.side; const i = s.field.indexOf(a); if (i < 0) return null; const r = fieldRect(s.key, i, s.field.length); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }
const CHAMP_R = { foe: { x: 430, y: 8, w: 380, h: 128 }, me: { x: 12, y: 464, w: 214, h: 248 } };
function champCenter(s) { const r = CHAMP_R[s.key]; return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }
const HW = 112, HH = 172;
function handRect(i, n) {
  const x0 = 240, avail = 806; const step = n > 1 ? Math.min(HW + 6, (avail - HW) / (n - 1)) : 0;
  return { x: x0 + i * step, y: 532, w: HW, h: HH };
}
const BTN = {
  end: { x: 1062, y: 12, w: 206, h: 62 }, auto: { x: 1062, y: 82, w: 206, h: 40 },
  fuse: { x: 1062, y: 128, w: 100, h: 44 }, hh: { x: 1168, y: 128, w: 100, h: 44 },
};
const INFO_R = { x: 1062, y: 180, w: 206, h: 528 };

// ---- Silhouettes: every figure drawn in code ---------------------------------------------
function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const FIG = { // per-card silhouette choices: hat, item, cape, size (cells tall), wide
  pip: { hat: 'cap', item: 'bag', size: 12 }, tibi: { hat: 'tall', item: 'brush', size: 12 }, pia: { hat: 'cap', item: 'bag', size: 14 },
  elin: { hat: 'hood', item: 'lantern', size: 15 }, ibi: { hat: 'cap', item: 'wire', size: 15 }, kadel: { hat: 'hood', item: 'bow', size: 16 },
  seren: { hat: 'tall', item: 'lute', size: 15 }, mora: { hat: 'none', item: 'mug', size: 15, wide: 1 }, chrome: { hat: 'band', item: 'club', size: 16 },
  colin: { hat: 'goggles', item: 'bomb', size: 14 }, doan: { hat: 'lamp', item: 'pick', size: 15 }, mira: { hat: 'none', item: 'roll', size: 15 },
  owen: { hat: 'band', item: 'hammer', size: 16, wide: 1 }, ross: { hat: 'cap', item: 'wrench', size: 15 }, tess: { hat: 'goggles', item: 'clock', size: 14 },
  greta: { hat: 'mask', item: 'torch', size: 16 }, tobi: { hat: 'none', item: 'sword', size: 11 }, lea: { hat: 'band', item: 'flag', cape: true, size: 16 },
  hanna: { hat: 'helm', item: 'shield', size: 16 }, evan: { hat: 'helm', item: 'sword', cape: true, size: 17, wide: 1 },
  patrol: { hat: 'cap', item: 'baton', size: 14 }, squire_t: { hat: 'helm', item: 'sword', size: 14 },
  peter: { hat: 'cap', item: 'bag', size: 13 }, loren: { hat: 'helm', item: 'shield', size: 16 }, eller: { hat: 'plume', item: 'spear', size: 17 },
  os: { hat: 'helm', item: 'flag', size: 16 }, derek: { hat: 'helm', item: 'tower', size: 17, wide: 1 }, bartol: { hat: 'plume', item: 'sword', size: 17, wide: 1 },
  percy: { hat: 'helm', item: 'shield', cape: true, size: 16 }, glen: { hat: 'hood', item: 'sword', cape: true, size: 17 },
  luka: { hat: 'none', item: 'sword', size: 14 }, hain: { hat: 'band', item: 'rapier', size: 16 }, sela: { hat: 'band', item: 'twin', size: 15 },
  nora: { hat: 'none', item: 'broken', size: 15 }, born: { hat: 'band', item: 'great', size: 18, wide: 1 }, baros: { hat: 'hood', item: 'twin', size: 16 },
  f_evan: { hat: 'plume', item: 'great', cape: true, size: 19, wide: 1 }, f_mine: { hat: 'lamp', item: 'tower', size: 18, wide: 2 },
  f_lea: { hat: 'helm', item: 'flag', cape: true, size: 18 }, f_oath: { hat: 'plume', item: 'flag', cape: true, size: 19, wide: 1 },
  f_tobi: { hat: 'band', item: 'sword', cape: true, size: 15 },
  arthur: { hat: 'cap', item: 'baton', coat: true, size: 22, wide: 1 }, turquine: { hat: 'plume', item: 'spear', cape: true, size: 24, wide: 2 },
};
function figPalette(tribe) {
  const base = TRIBE_C[tribe] || '#999';
  return { body: shade(base, -0.45), mid: shade(base, -0.25), rim: shade(base, 0.15) };
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
// draws with bottom centre (cx, by), cell size p
function drawFig(id, cx, by, p, tribe) {
  const d = DEFS[id];
  const key = (d && d.figOf) || id;
  const shapeName = d && d.shape;
  const pal = figPalette(tribe || (d && d.tribe) || '중립');
  if (shapeName) return drawMachine(shapeName, cx, by, p, pal);
  const f = FIG[key] || {}; const h = hash(key);
  const size = f.size || 15, wide = f.wide || 0;
  const cell = (gx, gy, gw, gh, c) => rect(Math.round(cx + gx * p), Math.round(by - (gy + gh) * p), Math.round(gw * p), Math.round(gh * p), c);
  const legH = Math.round(size * 0.36), torsoH = Math.round(size * 0.36), headH = size - legH - torsoH;
  const tw = 5 + wide + (h % 2), hw = 3 + (wide > 1 ? 1 : 0);
  const B = pal.body, M = pal.mid, R = pal.rim;
  if (f.cape) cell(-tw / 2 - 0.5, 1, tw + 1, legH + torsoH - 1, shade('#7a2a24', -0.2));
  // legs
  const stance = (h >> 3) % 2;
  cell(-tw / 2 + 0.5, 0, 1.8, legH, B); cell(tw / 2 - 2.3 + stance * 0.3, 0, 1.8, legH, B);
  if (f.coat) cell(-tw / 2, 1.5, tw, legH, B);
  // torso
  cell(-tw / 2, legH, tw, torsoH, B); cell(tw / 2 - 1, legH, 1, torsoH, R);
  // arms
  cell(-tw / 2 - 1, legH + 1, 1, torsoH - 1, M); cell(tw / 2, legH + 1, 1, torsoH - 1, M);
  // head
  const hy = legH + torsoH;
  cell(-hw / 2, hy, hw, headH, B); cell(hw / 2 - 0.8, hy + 0.5, 0.8, headH - 1, R);
  // hat
  const hat = f.hat || ['none', 'cap', 'hood', 'band'][h % 4];
  const top = hy + headH;
  if (hat === 'cap') { cell(-hw / 2 - 0.5, top - 0.6, hw + 1.6, 1, M); cell(-hw / 2, top, hw, 1, B); }
  if (hat === 'tall') { cell(-hw / 2 - 0.5, top - 0.5, hw + 1, 0.8, M); cell(-hw / 2 + 0.3, top, hw - 0.6, 3, B); }
  if (hat === 'hood') { cell(-hw / 2 - 0.6, hy + 0.5, hw + 1.2, headH + 0.6, M); cell(-hw / 2, top + 0.4, hw, 1, M); }
  if (hat === 'band') cell(-hw / 2, top - 1.4, hw, 0.6, C.rust);
  if (hat === 'helm') { cell(-hw / 2 - 0.4, hy + 0.6, hw + 0.8, headH, M); cell(-0.2, hy + 1, 0.4, headH - 1.4, '#111'); }
  if (hat === 'plume') { cell(-hw / 2 - 0.4, hy + 0.6, hw + 0.8, headH, M); cell(-0.4, top, 0.8, 2.4, '#a33'); cell(0.4, top + 1.4, 1.2, 0.8, '#a33'); }
  if (hat === 'goggles') cell(-hw / 2, top - 1.6, hw, 0.8, C.amber);
  if (hat === 'lamp') { cell(-hw / 2 - 0.3, top - 0.8, hw + 0.6, 1, M); cell(-0.4, top - 0.2, 0.8, 0.8, C.amber); }
  if (hat === 'mask') { cell(-hw / 2 - 0.3, hy + 0.4, hw + 0.6, headH - 0.2, M); cell(-hw / 2 + 0.2, hy + 1.4, hw - 0.4, 0.6, C.amber); }
  // item, held in the right hand
  const ix = tw / 2 + 0.5, iy = legH;
  const I = f.item || ['bag', 'none', 'staff'][h % 3];
  const steel = '#b8bcc4';
  if (I === 'sword') { cell(ix, iy, 0.6, torsoH + 3, steel); cell(ix - 0.6, iy + 1, 1.8, 0.5, M); }
  if (I === 'great') { cell(ix, iy - 1, 1, torsoH + 6, steel); cell(ix - 1, iy + 1, 3, 0.6, M); }
  if (I === 'rapier') cell(ix, iy, 0.4, torsoH + 4, steel);
  if (I === 'broken') cell(ix, iy, 0.6, torsoH, steel);
  if (I === 'twin') { cell(ix, iy, 0.5, torsoH + 2, steel); cell(-tw / 2 - 1.5, iy, 0.5, torsoH + 2, steel); }
  if (I === 'spear') { cell(ix, 0, 0.5, size + 2, M); cell(ix - 0.4, size + 1, 1.3, 1.4, steel); }
  if (I === 'flag') { cell(ix, 0, 0.5, size + 1, M); cell(ix + 0.5, size - 3, 3, 2.4, '#8c2f2a'); }
  if (I === 'shield') cell(-tw / 2 - 2.4, legH, 2.4, torsoH + 1, M);
  if (I === 'tower') cell(-tw / 2 - 3, 1, 3, torsoH + legH, M);
  if (I === 'bag') cell(ix - 0.5, iy - 1.5, 2.2, 2, M);
  if (I === 'lantern') { cell(ix, iy - 0.5, 0.4, 1, M); cell(ix - 0.5, iy - 2, 1.4, 1.6, C.amber); }
  if (I === 'bow') { cell(ix, iy - 1, 0.5, torsoH + 3, M); cell(ix + 0.5, iy - 1, 0.5, 0.5, M); cell(ix + 0.5, iy + torsoH + 1.5, 0.5, 0.5, M); }
  if (I === 'brush') { cell(ix, iy - 2, 0.4, size - 2, M); cell(ix - 0.6, size - 4, 1.6, 1.4, B); }
  if (I === 'wire') { cell(ix, iy, 1.6, 1.2, M); cell(ix + 1.4, iy + 1, 0.3, 3, M); }
  if (I === 'lute') { cell(-tw / 2 + 0.5, legH + 0.5, 3, 2, M); cell(tw / 2 - 0.5, legH + 2, 2.5, 0.5, M); }
  if (I === 'mug') cell(ix, iy + 1, 1.4, 1.4, C.amber);
  if (I === 'club') cell(ix, iy, 1, torsoH + 2, M);
  if (I === 'bomb') { cell(ix, iy - 1, 1.6, 1.6, '#222'); cell(ix + 1.2, iy + 0.4, 0.4, 0.8, C.amber); }
  if (I === 'pick') { cell(ix, iy - 1, 0.5, torsoH + 2, M); cell(ix - 1.2, iy + torsoH, 2.8, 0.6, steel); }
  if (I === 'roll') cell(ix, iy, 0.8, 3, '#d8caa0');
  if (I === 'hammer') { cell(ix, iy - 1, 0.5, torsoH + 2, M); cell(ix - 0.8, iy + torsoH, 2, 1.4, steel); }
  if (I === 'wrench') { cell(ix, iy, 0.5, torsoH, steel); cell(ix - 0.4, iy + torsoH - 0.4, 1.3, 0.8, steel); }
  if (I === 'clock') { cell(ix - 0.3, iy, 1.6, 1.6, C.gold); }
  if (I === 'torch') { cell(ix, iy, 0.6, 2.5, steel); cell(ix, iy + 2.5, 0.6, 0.6, C.amber); }
  if (I === 'baton') { cell(ix, iy - 0.5, 0.6, torsoH + 1, '#2a2a2a'); cell(ix, iy + torsoH, 0.6, 0.6, C.amber); }
  if (I === 'staff') cell(ix, 0, 0.5, size, M);
}
function drawMachine(kind, cx, by, p, pal) {
  const cell = (gx, gy, gw, gh, c) => rect(Math.round(cx + gx * p), Math.round(by - (gy + gh) * p), Math.round(gw * p), Math.round(gh * p), c);
  const B = pal.body, M = pal.mid, R = pal.rim, G = C.amber;
  switch (kind) {
    case 'rat': cell(-4, 1, 6, 3, B); cell(2, 2, 2, 2, M); cell(3.4, 3, 0.6, 0.6, G); cell(-6, 2, 2, 0.6, M); cell(-6, 2.6, 0.6, 1.4, M);
      cell(-3, 0, 1, 1, M); cell(0, 0, 1, 1, M); cell(-1.2, 4, 1.4, 1.4, R); break; // wind-up key
    case 'scraprat': cell(-4, 1, 6, 3, M); cell(-3, 4, 2, 1, R); cell(0, 4, 1, 1.4, B); cell(2, 2, 2, 2, B); cell(3.4, 3, 0.6, 0.6, G);
      cell(-6, 1, 2, 0.6, M); cell(-3, 0, 1, 1, B); cell(0, 0, 1, 1, B); break;
    case 'spider': cell(-2.5, 3, 5, 3, B); cell(-1, 6, 2, 1, M); cell(-0.6, 4.6, 1.2, 0.8, G);
      for (let i = 0; i < 4; i++) { cell(-6 + i * 0.6, 0, 0.6, 3 + i * 0.4, M); cell(5.4 - i * 0.6, 0, 0.6, 3 + i * 0.4, M); cell(-6 + i * 0.6, 3 + i * 0.4, 3.5 - i * 0.6, 0.5, M); cell(2.5, 3 + i * 0.4, 3.5 - i * 0.6, 0.5, M); }
      break;
    case 'xbow': cell(-0.5, 0, 1, 6, M); cell(-3, 0, 0.6, 3, M); cell(2.4, 0, 0.6, 3, M); cell(-3, 6, 6, 2, B);
      cell(-5, 7.5, 10, 0.6, R); cell(-5, 7, 0.6, 1.6, M); cell(4.4, 7, 0.6, 1.6, M); cell(1, 6.5, 1, 1, G); break;
    case 'golem': cell(-4, 0, 3, 5, B); cell(1, 0, 3, 5, B); cell(-5, 5, 10, 8, B); cell(4, 5, 1, 8, R); cell(-7, 6, 2, 6, M); cell(5, 6, 2, 6, M);
      cell(-2, 13, 4, 3, M); cell(-1.2, 14, 2.4, 0.8, G); cell(-1, 8, 2, 2, G); break;
    case 'hound': cell(-5, 3, 9, 3, B); cell(3, 5, 3, 3, B); cell(5.5, 6, 1.5, 1, M); cell(4.6, 6.6, 0.6, 0.6, G);
      cell(-5, 0, 1, 3, M); cell(-3, 0, 1, 3, M); cell(1, 0, 1, 3, M); cell(3, 0, 1, 3, M); cell(-7, 5, 2, 0.6, M); cell(-2, 6, 2, 1, R); break;
    case 'hammer': cell(-3, 0, 6, 2, M); cell(-2, 2, 4, 6, B); cell(2, 4, 1, 4, R); cell(-0.5, 8, 1, 4, M); cell(-1, 12, 5, 3, '#b8bcc4'); cell(-1, 4.5, 2, 1, G); break;
    case 'mech': cell(-5, 0, 3, 7, B); cell(2, 0, 3, 7, B); cell(-6, 7, 12, 8, B); cell(5, 7, 1, 8, R); cell(-9, 8, 3, 7, M); cell(6, 8, 3, 7, M);
      cell(-3, 15, 6, 3, M); cell(-2, 16, 4, 1, G); cell(-2.5, 9, 5, 3, shade(G, -0.3)); cell(-4, 18, 1, 3, M); break; // chimney
    case 'butler': cell(-1.8, 0, 1.4, 6, B); cell(0.4, 0, 1.4, 6, B); cell(-2.5, 6, 5, 6, B); cell(1.5, 6, 1, 6, R); cell(-3.2, 7, 0.7, 4, M);
      cell(2.5, 7, 0.7, 4, M); cell(2.5, 11, 2, 0.5, M); cell(-1.5, 12, 3, 3, M); cell(-0.9, 13.3, 0.6, 0.6, G); cell(0.3, 13.3, 0.6, 0.6, G);
      cell(-2.2, 15, 4.4, 0.6, B); cell(-1.4, 15.6, 2.8, 3, B); break; // top hat
    case 'furnace': cell(-5, 0, 4, 6, B); cell(1, 0, 4, 6, B); cell(-7, 6, 14, 10, B); cell(6, 6, 1, 10, R); cell(-10, 7, 3, 8, M); cell(7, 7, 3, 8, M);
      cell(-3, 9, 6, 4, G); cell(-2, 10, 4, 2, '#ffd27a'); cell(-3, 16, 6, 3, M); cell(-1, 19, 2, 2, B); break;
  }
}

// ---- Drawing the board --------------------------------------------------------------------
function chip(x, y, label, c, on = true, size = 11) {
  ctx.font = `${size}px ${FONT}`; const w = ctx.measureText(label).width + 8;
  rect(x, y, w, size + 5, on ? shade(c, -0.55) : '#16161a'); frameRect(x, y, w, size + 5, on ? c : '#3c3c42', 1);
  text(label, x + w / 2, y + (size + 5) / 2 + 0.5, size, on ? c : '#8e8a82'); return w;
}
const PER_C = { 급함: '#e07a4a', 차분함: '#7ab0d8', 낯가림: '#a0a0a0', 도전: '#e05050', 꼼꼼함: '#d8c060', 친근함: '#80c880', 평범함: '#9a9288' };
function statBadge(x, y, v, c, base) {
  rect(x, y, 28, 24, '#111'); frameRect(x, y, 28, 24, c, 2);
  text(String(v), x + 14, y + 13, 17, v > base ? C.green : v < base ? C.red : C.ink, 'center', 'bold');
}
function drawAllyCard(a, r, mode) {
  const d = D(a), tc = TRIBE_C[a.tribe];
  const lx = a.lunge > 0 && a.lungeTo ? (a.lungeTo.x - (r.x + r.w / 2)) * Math.sin((a.lunge / 0.25) * Math.PI) * 0.25 : 0;
  const ly = a.lunge > 0 && a.lungeTo ? (a.lungeTo.y - (r.y + r.h / 2)) * Math.sin((a.lunge / 0.25) * Math.PI) * 0.25 : 0;
  const x = r.x + lx, y = r.y + ly;
  rect(x, y, r.w, r.h, C.panel); rect(x, y, r.w, 4, tc);
  // stage glow behind the figure
  rect(x + 6, y + 22, r.w - 12, 76, '#191b21');
  drawFig(a.id, x + r.w / 2, y + 96, d.shape ? 3.6 : 4.2, a.tribe);
  if (a.flash > 0) { ctx.globalAlpha = a.flash * 3; rect(x, y, r.w, r.h, '#fff'); ctx.globalAlpha = 1; }
  if (a.frozen) { ctx.globalAlpha = 0.35; rect(x, y, r.w, r.h, C.blue); ctx.globalAlpha = 1; text('묶임', x + r.w / 2, y + 60, 14, '#cfe6ff', 'center', 'bold'); }
  text(fit1(a.name.replace(/ \(.+\)/, ''), r.w - 8, 12), x + r.w / 2, y + 14, 12, C.ink);
  let cx = x + 4; cx += chip(cx, y + 100, a.per, PER_C[a.per]) + 3;
  for (const k of d.kws) { const on = kwOn(a, k); cx += chip(cx, y + 100, k, C.violet, on) + 3; }
  statBadge(x + 4, y + r.h - 26, atkOf(a), C.amber, d.atk);
  statBadge(x + r.w - 32, y + r.h - 26, a.hp, C.red, a.hp < a.max ? a.hp + 1 : d.hp);
  if (isTaunt(a)) { rect(x + r.w - 20, y + 20, 14, 16, '#666'); rect(x + r.w - 17, y + 23, 8, 10, '#999'); }
  if (a.fused) text('융합', x + 22, y + 30, 11, C.gold);
  const ready = attackTargets(a).length > 0 && a.side.key === 'me' && state.active === 'me';
  if (a.side.key === state.active && a.born === state.turnId && !ready && !shy(a)) text('대기', x + r.w / 2, y + r.h - 14, 11, C.dim);
  if (ready) frameRect(x - 2, y - 2, r.w + 4, r.h + 4, C.green, 2);
  if (mode === 'sel') frameRect(x - 3, y - 3, r.w + 6, r.h + 6, C.gold, 3);
  if (mode === 'tgt') frameRect(x - 3, y - 3, r.w + 6, r.h + 6, (Math.floor(state.t * 4) % 2) ? C.red : '#ff9080', 3);
}
function kwOn(a, k) {
  const s = a.side;
  switch (k) {
    case '광폭': return rage(s); case '가속': return accel(s); case '불굴': return unyield(s); case '향기': return scent(s);
    case '동기화': return sync(s); case '신사': return alone(a); case '융합': return true;
    case '악당': { const v = D(a).villain || []; return v.some(([n]) => a.vt.has(n)); }
  }
  return false;
}
function cardIcon(d, x, y, enh) {
  // scrolls: a paper roll with a mark; skills: a gold badge with the baton
  if (d.kind === 'scroll') {
    rect(x - 26, y - 20, 52, 40, '#cdbb8e'); rect(x - 30, y - 22, 8, 44, '#a8956a'); rect(x + 22, y - 22, 8, 44, '#a8956a');
    const t = d.tgt || '';
    const mark = /enemy/.test(t) || /피해/.test(d.text) ? '#a8402c' : /체력|붕대/.test(d.text) ? '#3f7a3a' : /뽑기|의지/.test(d.text) ? '#2f5a8a' : '#6a4a8a';
    rect(x - 8, y - 8, 16, 16, mark); rect(x - 4, y - 4, 8, 8, '#cdbb8e');
  } else {
    const g = enh ? '#ffd860' : C.gold;
    ctx.fillStyle = shade(g, -0.5); ctx.beginPath(); ctx.moveTo(x, y - 24); ctx.lineTo(x + 22, y - 6); ctx.lineTo(x + 14, y + 22); ctx.lineTo(x - 14, y + 22); ctx.lineTo(x - 22, y - 6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.stroke();
    rect(x - 2, y - 14, 4, 26, '#2a2a2a'); rect(x - 2, y - 16, 4, 4, C.amber);
  }
}
function drawHandCard(c, r, s, mode) {
  const d = DEFS[c.id], playable = canPlay(s, c);
  const lift = (mode === 'hover' || mode === 'sel') ? -18 : 0;
  const x = r.x, y = r.y + lift + (c.fresh > 0 ? c.fresh * 120 : 0);
  const border = d.kind === 'ally' ? TRIBE_C[d.tribe] : d.kind === 'scroll' ? '#b89a60' : (c.enh ? '#ffd860' : C.gold);
  rect(x, y, r.w, r.h, d.kind === 'skill' ? '#1d2230' : d.kind === 'scroll' ? '#26221c' : C.panel);
  frameRect(x, y, r.w, r.h, border, c.enh ? 3 : 2);
  if (d.kind === 'ally') { rect(x + 5, y + 26, r.w - 10, 58, '#191b21'); drawFig(c.id, x + r.w / 2, y + 82, d.shape ? 2.8 : 3.2, d.tribe); }
  else cardIcon(d, x + r.w / 2, y + 54, c.enh);
  const cost = costOf(s, c), base = c.enh ? d.eCost : d.cost;
  ctx.fillStyle = '#183048'; ctx.beginPath(); ctx.arc(x + 14, y + 14, 12, 0, 7); ctx.fill(); ctx.strokeStyle = C.blue; ctx.lineWidth = 2; ctx.stroke();
  text(String(cost), x + 14, y + 15, 15, cost < base ? C.green : '#fff', 'center', 'bold');
  text(fit1(d.name.replace(/ \(.+\)/, ''), r.w - 32, 12), x + 30, y + 14, 12, C.ink, 'left');
  const kindLabel = d.kind === 'ally' ? d.tribe : d.kind === 'scroll' ? '스크롤' : (c.enh ? '혼향 스킬' : '챔피언 스킬');
  text(kindLabel, x + r.w / 2, y + 92, 11, C.dim);
  const body = c.enh ? d.eText : (d.kind === 'ally' ? [d.text].filter(Boolean).join('') : d.text);
  wrap(body || '', r.w - 10, 11).slice(0, d.kind === 'ally' ? 2 : 4).forEach((ln, i) => text(ln, x + r.w / 2, y + 108 + i * 14, 11, '#cfc6b6'));
  if (d.kind === 'ally') {
    chip(x + 5, y + r.h - 46, d.per, PER_C[d.per]);
    statBadge(x + 5, y + r.h - 27, d.atk, C.amber, d.atk); statBadge(x + r.w - 33, y + r.h - 27, d.hp + (s.combo === 'n' && d.per === '급함' ? 1 : 0), C.red, d.hp);
  }
  if (!playable && s.key === 'me') { ctx.globalAlpha = 0.45; rect(x, y, r.w, r.h, '#000'); ctx.globalAlpha = 1; }
  else if (playable && state.active === 'me') frameRect(x - 2, y - 2, r.w + 4, r.h + 4, C.green, 1);
  if (mode === 'sel') frameRect(x - 3, y - 3, r.w + 6, r.h + 6, C.gold, 3);
}
function drawWill(x, y, s, size = 12) {
  for (let i = 0; i < tune.will_max; i++) {
    const on = i < s.will, have = i < s.maxWill, px = x + i * (size + 3);
    ctx.fillStyle = on ? C.blue : have ? '#2a3a4a' : '#1a1a1a';
    ctx.beginPath(); ctx.moveTo(px + size / 2, y); ctx.lineTo(px + size, y + size / 2); ctx.lineTo(px + size / 2, y + size); ctx.lineTo(px, y + size / 2); ctx.closePath(); ctx.fill();
  }
}
function drawChampKws(x, y, s) {
  let cx = x;
  for (const [k, on] of [['광폭', rage(s)], ['가속', accel(s)], ['불굴', unyield(s)], ['향기', scent(s)], ['동기화', sync(s)]]) cx += chip(cx, y, k, C.violet, on) + 3;
}
function hpBar(x, y, w, s) {
  rect(x, y, w, 14, '#2a1414'); rect(x, y, Math.max(0, w * s.champ.hp / s.champ.max), 14, rage(s) ? '#e05a3a' : '#b8473a');
  rect(x + w * tune.rage_ratio, y - 2, 1, 18, '#ffcf9a');
}
function drawChampion(s, mode) {
  const r = CHAMP_R[s.key]; const sh = s.champ.shake > 0 ? Math.sin(state.t * 80) * 4 : 0;
  const x = r.x + sh, y = r.y;
  rect(x, y, r.w, r.h, C.panel); frameRect(x, y, r.w, r.h, s.key === state.active ? C.amber : '#3a3a40', 2);
  if (s.key === 'foe') {
    rect(x + 8, y + 8, 96, r.h - 16, '#17181d'); drawFig('turquine', x + 52, y + r.h - 12, 4, '기사');
    text('터퀸 경', x + 114, y + 20, 18, C.ink, 'left', 'bold'); text('기사 · ' + FOE.passive.split(':')[0], x + 190, y + 21, 11, C.dim, 'left');
    text(`${Math.max(0, s.champ.hp)} / ${s.champ.max}`, x + r.w - 10, y + 20, 18, '#ff9a8a', 'right', 'bold');
    hpBar(x + 114, y + 36, r.w - 124, s);
    drawWill(x + 114, y + 58, s, 10);
    text(`손패 ${s.hand.length} · 덱 ${s.deck.length} · 혼향 ${tune.honhyang_uses - s.hhUsed}`, x + r.w - 10, y + 64, 11, C.dim, 'right');
    drawChampKws(x + 114, y + 80, s);
    text('적 동료가 없을 때만 동료로 칠 수 있음', x + 114, y + 112, 11, C.faint, 'left');
  } else {
    const combo = COMBOS[ui.combo];
    rect(x + 8, y + 8, r.w - 16, 104, '#17181d'); drawFig('arthur', x + r.w / 2, y + 108, 4, '중립');
    text('아서', x + 12, y + 124, 16, C.ink, 'left', 'bold'); text(combo.name, x + r.w - 10, y + 124, 11, C.gold, 'right');
    text(`${Math.max(0, s.champ.hp)} / ${s.champ.max}`, x + r.w - 10, y + 144, 16, '#ff9a8a', 'right', 'bold');
    text('체력', x + 12, y + 144, 11, C.dim, 'left');
    hpBar(x + 12, y + 156, r.w - 24, s);
    drawWill(x + 12, y + 178, s, 14);
    text(`의지 ${s.will}/${s.maxWill}`, x + r.w - 10, y + 185, 11, C.blue, 'right');
    const kx = x + 12; let cx = kx;
    [['광폭', rage(s)], ['가속', accel(s)], ['불굴', unyield(s)]].forEach(([k, on]) => { cx += chip(cx, y + 198, k, C.violet, on) + 3; });
    cx = kx; [['향기', scent(s)], ['동기화', sync(s)]].forEach(([k, on]) => { cx += chip(cx, y + 218, k, C.violet, on) + 3; });
    text(`덱 ${s.deck.length}`, x + r.w - 10, y + 226, 11, C.dim, 'right');
  }
  if (mode === 'tgt') frameRect(x - 3, y - 3, r.w + 6, r.h + 6, (Math.floor(state.t * 4) % 2) ? C.red : '#ff9080', 3);
}
function button(r, label, on, hot, sub) {
  rect(r.x, r.y, r.w, r.h, on ? (hot ? '#3a2a18' : '#2a2018') : '#1a1a1c'); frameRect(r.x, r.y, r.w, r.h, on ? C.amber : '#333', 2);
  text(label, r.x + r.w / 2, r.y + r.h / 2 - (sub ? 7 : 0), r.h > 50 ? 20 : 14, on ? C.ink : '#8a857c', 'center', 'bold');
  if (sub) text(sub, r.x + r.w / 2, r.y + r.h / 2 + 12, 11, on ? C.dim : '#7d786f');
}
function hoverThing() {
  if (!state.me || scene !== 'play') return null;
  const me = state.me;
  for (let i = me.hand.length - 1; i >= 0; i--) if (inside(mouse, handRect(i, me.hand.length))) return { card: me.hand[i], i };
  for (const s of [state.me, state.foe]) for (let i = 0; i < s.field.length; i++) if (inside(mouse, fieldRect(s.key, i, s.field.length))) return { ally: s.field[i] };
  return null;
}
function drawInfo() {
  const r = INFO_R; rect(r.x, r.y, r.w, r.h, C.panel); frameRect(r.x, r.y, r.w, r.h, '#33343a', 1);
  const hv = ui.hover; let y = r.y + 16;
  const L = (t, c = '#cfc6b6', size = 12) => { wrap(t, r.w - 16, size).forEach((ln) => { text(ln, r.x + 8, y, size, c, 'left'); y += size + 5; }); };
  if (hv && (hv.card || hv.ally)) {
    const c = hv.card, a = hv.ally, d = DEFS[(c || a).id];
    L(d.name, C.ink, 15); y += 2;
    if (d.kind === 'ally') {
      L(`${d.tribe} · 비용 ${d.cost} · ${a ? `${atkOf(a)}/${a.hp}` : `${d.atk}/${d.hp}`}`, C.dim);
      L(`성격 ${a ? a.per : d.per}: ${PERSONALITY[a ? a.per : d.per]}`, PER_C[a ? a.per : d.per]);
      if (d.text) L(d.text);
      for (const k of d.kws) L(`키워드 ${k}: ${KEYWORDS[k]}`, C.violet);
      if (d.fuse) L('⚙ 융합 소재', C.gold);
      if (a && d.villain) L(`제거된 동료 ${state.removed}장`, C.violet);
    } else {
      L(`${d.kind === 'scroll' ? '스크롤' : '챔피언 스킬'} · 비용 ${c ? costOf(state.me, c) : d.cost}`, C.dim);
      L(c && c.enh ? d.eText : d.text);
      if (d.kind === 'skill' && !(c && c.enh)) L(`혼향 강화: ${d.eText}`, C.gold);
      for (const k of d.kws) L(`키워드 ${k}: ${KEYWORDS[k]}`, C.violet);
    }
    y += 6; rect(r.x + 8, y, r.w - 16, 1, '#333'); y += 10;
  } else {
    L('패시브', C.gold, 12); L(COMBOS[ui.combo].passive, '#cfc6b6', 11);
    L('덱 규칙: ' + COMBOS[ui.combo].rule, C.dim, 11);
    L(`제거된 동료 ${state.removed}장 (악당)`, C.violet, 11);
    y += 4; rect(r.x + 8, y, r.w - 16, 1, '#333'); y += 10;
  }
  const lines = state.log.slice(-Math.max(3, Math.floor((r.y + r.h - y) / 30)));
  for (const ln of lines) { if (y > r.y + r.h - 14) break; L(ln, '#9a9488', 11); }
}
function drawBoard() {
  clear(C.bg);
  // the hall: a floor and two lanes, lit by a gas lamp glow at the top
  const g = ctx.createRadialGradient(525, 0, 40, 525, 0, 560); g.addColorStop(0, '#2a2018'); g.addColorStop(1, C.bg);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1050, 720);
  rect(14, ROW_Y.foe - 6, 1022, CH + 12, C.lane); rect(14, ROW_Y.me - 6, 1022, CH + 12, C.lane);
  rect(14, ROW_Y.me - 9, 1022, 1, '#3a2c20');
  for (let i = 0; i < tune.field_slots; i++) {
    const r1 = fieldRect('foe', i, tune.field_slots), r2 = fieldRect('me', i, tune.field_slots);
    frameRect(r1.x, r1.y, r1.w, r1.h, '#22242a', 1); frameRect(r2.x, r2.y, r2.w, r2.h, '#22242a', 1);
  }
  const me = state.me, foe = state.foe;
  const tg = targetSet();
  drawChampion(foe, tg.has(foe.champ) ? 'tgt' : null); drawChampion(me, tg.has(me.champ) ? 'tgt' : null);
  for (const s of [foe, me]) s.field.forEach((a, i) => drawAllyCard(a, fieldRect(s.key, i, s.field.length),
    ui.sel && ui.sel.ally === a ? 'sel' : tg.has(a) ? 'tgt' : null));
  // enemy hand: card backs behind the champion panel
  for (let i = 0; i < foe.hand.length; i++) { const x = 830 + i * 18; rect(x, 14, 30, 44, '#2a2230'); frameRect(x, 14, 30, 44, '#5a4a6a', 1); }
  const hv = ui.hover;
  me.hand.forEach((c, i) => drawHandCard(c, handRect(i, me.hand.length), me, ui.sel && ui.sel.card === c ? 'sel' : hv && hv.card === c ? 'hover' : null));
  const mine = state.active === 'me' && !state.over;
  button(BTN.end, '턴 종료', mine, true, mine ? 'Space' : '터퀸 경의 턴');
  button(BTN.auto, '자동 공격 (A)', mine && me.field.some((a) => chooseAttack(a)), false);
  button(BTN.fuse, '융합 (F)', canFuse(me), false, `의지 ${fuseCost(me)}`);
  const hhLeft = tune.honhyang_uses - me.hhUsed;
  button(BTN.hh, '혼향 (H)', canHH(me), false, me.turns < tune.honhyang_turn ? `${tune.honhyang_turn}턴부터` : `남은 ${hhLeft}`);
  drawInfo();
  // hint line under the my-field lane
  const hint = ui.sel ? (ui.sel.card ? '대상을 고르세요 (오른쪽 클릭 취소)' : '칠 대상을 고르세요 — 적 동료가 있으면 동료부터') :
    state.active === 'me' ? '카드를 내거나 초록 테두리 동료로 공격하세요' : '터퀸 경이 생각 중…';
  text(hint, 525, 466, 13, ui.sel ? C.gold : C.dim);
  for (const f of state.fx) { ctx.globalAlpha = Math.min(1, f.life * 2); text(f.t, f.x, f.y - (1 - f.life) * 30, 20, f.c, 'center', 'bold'); }
  ctx.globalAlpha = 1;
  if (ui.banner) { ctx.globalAlpha = Math.min(1, ui.banner.life * 2); rect(0, 284, 1050, 40, 'rgba(10,10,12,0.85)'); text(ui.banner.t, 525, 304, 22, C.amber, 'center', 'bold'); ctx.globalAlpha = 1; }
  if (ui.modal) drawModal();
}
function targetSet() {
  const set = new Set();
  if (!ui.sel || !state.me) return set;
  if (ui.sel.card) targetsFor(state.me, tgtOf(ui.sel.card)).forEach((t) => set.add(t));
  if (ui.sel.ally) attackTargets(ui.sel.ally).forEach((t) => set.add(t));
  return set;
}
function modalRects() {
  const n = ui.modal.opts.length; const w = 520, h = 70 + n * 52;
  const x = 525 - w / 2, y = 300 - h / 2;
  return { box: { x, y, w, h }, opts: ui.modal.opts.map((_, i) => ({ x: x + 16, y: y + 56 + i * 52, w: w - 32, h: 44 })) };
}
function drawModal() {
  const m = modalRects();
  ctx.globalAlpha = 0.6; rect(0, 0, W, H, '#000'); ctx.globalAlpha = 1;
  rect(m.box.x, m.box.y, m.box.w, m.box.h, C.panel2); frameRect(m.box.x, m.box.y, m.box.w, m.box.h, C.gold, 2);
  text(ui.modal.title, m.box.x + m.box.w / 2, m.box.y + 28, 17, C.gold, 'center', 'bold');
  ui.modal.opts.forEach((o, i) => {
    const r = m.opts[i]; const hot = inside(mouse, r);
    rect(r.x, r.y, r.w, r.h, hot ? '#3a3020' : '#22242a'); frameRect(r.x, r.y, r.w, r.h, hot ? C.amber : '#444', 1);
    text(`${i + 1}. ${o.label}`, r.x + 12, r.y + 15, 14, C.ink, 'left'); text(o.sub, r.x + 12, r.y + 33, 11, C.dim, 'left');
  });
}

// ---- Player actions ------------------------------------------------------------------------
function openFuse() {
  const me = state.me; if (!canFuse(me)) { SFX.bad(); return; }
  ui.modal = { title: '융합할 두 동료를 고르세요', opts: fusePairs(me).map((p) => ({ label: `${p.a.name} + ${p.b.name}`, sub: `→ ${DEFS[p.res].name} ${DEFS[p.res].atk}/${DEFS[p.res].hp} ${DEFS[p.res].per}`, act: () => doFuse(me, p) })) };
}
function openHH() {
  const me = state.me; if (!canHH(me)) { SFX.bad(); return; }
  ui.modal = { title: '혼향 — 강화할 챔피언 스킬', opts: hhOptions(me).map((id) => ({ label: DEFS[id].name, sub: `강화: ${DEFS[id].eText} (비용 ${DEFS[id].eCost})`, act: () => doHH(me, id) })) };
}
function quickPlay(i) {
  const me = state.me, c = me.hand[i]; if (!c) return;
  if (!canPlay(me, c)) { SFX.bad(); return; }
  const tg = tgtOf(c);
  if (!tg) { playCard(me, c); return; }
  const r = aiTarget(me, c); playCard(me, c, (r.t && targetsFor(me, tg).includes(r.t)) ? r.t : targetsFor(me, tg)[0]);
}
function clickPlay(p) {
  const me = state.me;
  if (ui.modal) {
    const m = modalRects(); const i = m.opts.findIndex((r) => inside(p, r));
    if (i >= 0) { const o = ui.modal.opts[i]; ui.modal = null; o.act(); } else if (!inside(p, m.box)) ui.modal = null;
    return;
  }
  if (p.right) { ui.sel = null; return; }
  if (state.active !== 'me' || state.over) return;
  if (inside(p, BTN.end)) { ui.sel = null; endTurn(me); return; }
  if (inside(p, BTN.auto)) { ui.sel = null; while (aiAttackOne(me)); return; }
  if (inside(p, BTN.fuse)) { ui.sel = null; openFuse(); return; }
  if (inside(p, BTN.hh)) { ui.sel = null; openHH(); return; }
  // what is under the pointer
  let under = null;
  for (const s of [me, state.foe]) s.field.forEach((a, i) => { if (inside(p, fieldRect(s.key, i, s.field.length))) under = a; });
  for (const s of [me, state.foe]) if (inside(p, CHAMP_R[s.key])) under = s.champ;
  const tset = targetSet();
  if (ui.sel && under && tset.has(under)) {
    if (ui.sel.card) playCard(me, ui.sel.card, under); else attack(ui.sel.ally, under);
    ui.sel = null; return;
  }
  for (let i = me.hand.length - 1; i >= 0; i--) {
    if (inside(p, handRect(i, me.hand.length))) {
      const c = me.hand[i];
      if (!canPlay(me, c)) { SFX.bad(); ui.sel = null; return; }
      if (tgtOf(c)) ui.sel = { card: c }; else { ui.sel = null; playCard(me, c); }
      return;
    }
  }
  if (under && !under.champ && under.side === me && attackTargets(under).length) { ui.sel = { ally: under }; return; }
  ui.sel = null;
}

// ---- Scenes ----------------------------------------------------------------------------
const COMBO_R = (i) => ({ x: 70 + i * 232, y: 250, w: 216, h: 250 });
const scenes = {
  figures: {
    update(dt) { state.t += dt; },
    draw() {
      clear(C.bg); text('동료와 챔피언 실루엣', W / 2, 20, 16, C.ink);
      const ids = Object.keys(DEFS).filter((id) => DEFS[id].kind === 'ally' && !DEFS[id].figOf);
      const all = ['arthur', 'turquine', ...ids];
      const cols = 12, cw = W / cols, chh = 116;
      all.forEach((id, i) => {
        const cx = (i % cols) * cw + cw / 2, by = 40 + Math.floor(i / cols) * chh + 92;
        const d = DEFS[id];
        drawFig(id, cx, by, id === 'arthur' || id === 'turquine' ? 3 : 3.4, d ? d.tribe : (id === 'arthur' ? '중립' : '기사'));
        text(fit1(d ? d.name.replace(/ \(.+\)/, '') : (id === 'arthur' ? '아서' : '터퀸 경'), cw - 4, 11), cx, by + 12, 11, C.dim);
      });
    },
  },
  title: {
    update() {
      for (let i = 0; i < COMBOS.length; i++) if (pressed('Digit' + (i + 1))) ui.combo = i;
      for (const p of clicks.splice(0)) {
        for (let i = 0; i < COMBOS.length; i++) if (inside(p, COMBO_R(i))) { if (ui.combo === i) { startGame(); scene = 'play'; return; } ui.combo = i; }
        if (p.y > 640) { startGame(); scene = 'play'; return; }
      }
      if (pressed('Enter') || pressed('Space')) { startGame(); scene = 'play'; }
    },
    draw() {
      clear(C.bg);
      const g = ctx.createRadialGradient(W / 2, 0, 40, W / 2, 0, 700); g.addColorStop(0, '#2c2016'); g.addColorStop(1, C.bg); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      drawFig('arthur', 470, 200, 5, '중립'); drawFig('turquine', 810, 200, 5, '기사');
      text('VS', W / 2, 140, 28, C.amber, 'center', 'bold');
      text(TITLE, W / 2, 34, 34, C.ink, 'center', 'bold'); text('아서 대 터퀸 경 — 결투 시제품', W / 2, 72, 15, C.dim);
      text('장비 조합을 고르세요 (1~5, 클릭 두 번이면 바로 시작)', W / 2, 226, 15, C.gold);
      COMBOS.forEach((cb, i) => {
        const r = COMBO_R(i), on = ui.combo === i;
        rect(r.x, r.y, r.w, r.h, on ? '#2a2218' : C.panel); frameRect(r.x, r.y, r.w, r.h, on ? C.amber : '#3a3a40', on ? 3 : 1);
        text(`${i + 1}. ${cb.name}`, r.x + r.w / 2, r.y + 22, 16, on ? C.ink : '#bbb', 'center', 'bold');
        text(cb.sub, r.x + r.w / 2, r.y + 44, 12, C.gold);
        text(`체력 ${cb.hp}`, r.x + r.w / 2, r.y + 68, 15, '#ff9a8a', 'center', 'bold');
        let y = r.y + 92;
        wrap('패시브: ' + cb.passive, r.w - 20, 11).forEach((ln) => { text(ln, r.x + 10, y, 11, '#cfc6b6', 'left'); y += 15; });
        y += 4; wrap('스킬: ' + cb.skills.map((id) => DEFS[id].name).join(', '), r.w - 20, 11).forEach((ln) => { text(ln, r.x + 10, y, 11, C.dim, 'left'); y += 15; });
        y += 4; wrap('덱: ' + cb.rule, r.w - 20, 11).forEach((ln) => { text(ln, r.x + 10, y, 11, C.dim, 'left'); y += 15; });
      });
      CONTROLS.forEach((c, i) => text(c, W / 2, 560 + i * 26, 13, '#bbb'));
      text('Enter 또는 여기를 눌러 시작', W / 2, 670, 18, C.ink, 'center', 'bold');
    },
  },
  play: {
    update(dt) {
      state.t += dt;
      if (pressed('KeyP') || pressed('Escape')) { if (ui.modal || ui.sel) { ui.modal = null; ui.sel = null; } else { scene = 'pause'; return; } }
      ui.hover = hoverThing();
      for (const s of [state.me, state.foe]) {
        if (s.champ.shake > 0) s.champ.shake -= dt;
        for (const a of s.field) { if (a.flash > 0) a.flash -= dt; if (a.lunge > 0) a.lunge -= dt; }
        for (const c of s.hand) if (c.fresh > 0) c.fresh = Math.max(0, c.fresh - dt);
      }
      state.fx = state.fx.filter((f) => (f.life -= dt * 0.9) > 0);
      if (ui.banner && (ui.banner.life -= dt) <= 0) ui.banner = null;
      const me = state.me;
      if (state.active === 'me' && !state.over) {
        if (ui.modal) {
          for (let i = 0; i < ui.modal.opts.length; i++) if (pressed('Digit' + (i + 1))) { const o = ui.modal.opts[i]; ui.modal = null; o.act(); break; }
        } else {
          for (let i = 0; i < 9; i++) if (pressed('Digit' + (i + 1))) { ui.sel = null; quickPlay(i); }
          if (pressed('KeyA')) { ui.sel = null; while (aiAttackOne(me)); }
          if (pressed('KeyF')) openFuse();
          if (pressed('KeyH')) openHH();
          if (pressed('Space') || pressed('KeyE')) { ui.sel = null; endTurn(me); }
        }
      }
      for (const p of clicks.splice(0)) { if (scene !== 'play') break; clickPlay(p); }
      if (state.active === 'foe' && !state.over) {
        state.aiT -= dt;
        if (state.aiT <= 0) { state.aiT = tune.ai_delay; if (!aiStep()) endTurn(state.foe); }
      }
      state.score = state.foe ? state.foe.champ.max - Math.max(0, state.foe.champ.hp) : 0;
    },
    draw() { if (!state.me) { clear(C.bg); return; } drawBoard(); },
  },
  pause: {
    update() { clicks.length = 0; if (pressed('KeyP') || pressed('Escape')) scene = 'play'; },
    draw() { scenes.play.draw(); ctx.globalAlpha = 0.6; rect(0, 0, W, H, '#000'); ctx.globalAlpha = 1; text('멈춤 — P로 계속', W / 2, H / 2, 32, C.ink); },
  },
  over: {
    update(dt) { state.t += dt; state.fx = []; if (pressed('KeyR') || pressed('Enter') || clicks.splice(0).length) { reset(); scene = 'title'; } },
    draw() {
      scenes.play.draw(); ctx.globalAlpha = 0.7; rect(0, 0, W, H, '#000'); ctx.globalAlpha = 1;
      text(state.gained, W / 2, H / 2 - 30, 40, C.red, 'center', 'bold');
      text(`${state.me.turns}턴 · 터퀸 경에게 ${state.score} 피해`, W / 2, H / 2 + 16, 16, C.dim);
      text('Enter 또는 클릭: 조합 고르기로', W / 2, H / 2 + 52, 18, C.ink);
    },
  },
  results: {
    update(dt) { state.t += dt; state.fx = []; if (pressed('Enter') || clicks.splice(0).length) { reset(); scene = 'title'; } },
    draw() {
      scenes.play.draw(); ctx.globalAlpha = 0.7; rect(0, 0, W, H, '#000'); ctx.globalAlpha = 1;
      text(state.gained, W / 2, H / 2 - 30, 40, C.gold, 'center', 'bold');
      text(`${state.me.turns}턴 · 남은 체력 ${state.me.champ.hp}/${state.me.champ.max}`, W / 2, H / 2 + 16, 16, C.dim);
      text('Enter 또는 클릭: 다른 조합으로 다시', W / 2, H / 2 + 52, 18, C.ink);
    },
  },
};

// ---- Loop: fixed step -----------------------------------------------------------------
function step() {
  if (pressed('KeyM')) { setMuted(!muted); keyHit.delete('KeyM'); }
  scenes[scene].update(STEP); keyHit.clear();
}
let last, acc = 0, ALPHA = 1;
function tick() {
  const now = clock.now();
  acc += Math.min(now - last, 0.25); last = now;
  while (acc >= STEP) { step(); acc -= STEP; }
  ALPHA = acc / STEP;
  drawFrame();
}
function drawFrame() { scenes[scene].draw(); if (muted) text('소리 끔', W - 40, H - 12, 11, C.faint); }
function frame() { tick(); requestAnimationFrame(frame); }
function timer() { if (document.visibilityState === 'visible' && clock.now() - last > 0.1) tick(); }

// ---- What a check can read and drive (?manual=1 stops the loop) ----
window.game = {
  get scene() { return scene; },
  get state() { return state; },
  press(code) { keyHit.add(code); },
  hold(code, on) { on ? down.add(code) : down.delete(code); },
  get events() { return events; },
  step(n = 1, draw = true, alpha = 1) {
    for (let i = 0; i < n; i++) step();
    if (draw) { ALPHA = alpha; drawFrame(); }
  },
};

reset();
scene = params.get('scene') || 'title';
if (scene === 'play') startGame();
last = clock.now();
if (params.get('manual') === '1') drawFrame();
else { requestAnimationFrame(frame); setInterval(timer, 50); }
