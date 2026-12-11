// Duel core: one duel's rules, AI and drawing (design/gdd/duel.md). Grown out of
// prototypes/duel (rewritten here, the prototype stays as it was). The duel draws in a 640×360
// space centred on the screen; LEFT and RIGHT are the screen's edges in that space, so the round
// end-turn button and the decks hug the right edge on every width. Card data: ./cards.js;
// champions: ./champions.js; foes: ./foes.js; tuning: ./config.js. src/scenes/duel.js runs it.
import { createFrame, clearFrame, createFx, composite } from '../vendor/pixelfx/core/index.js';
import * as hitSpark from '../vendor/pixelfx/fx/impacts/hit-spark.js';
import * as bluntHit from '../vendor/pixelfx/fx/impacts/blunt-hit.js';
import * as critHit from '../vendor/pixelfx/fx/impacts/crit-hit.js';
import * as poof from '../vendor/pixelfx/fx/spawn/poof.js';
import * as manaBurst from '../vendor/pixelfx/fx/arcane/mana-burst.js';
import * as blessing from '../vendor/pixelfx/fx/holy/blessing.js';
import * as sunburst from '../vendor/pixelfx/fx/holy/sunburst.js';
import * as hexSigil from '../vendor/pixelfx/fx/shadow/hex-sigil.js';
import * as collectBurst from '../vendor/pixelfx/fx/pickups/collect-burst.js';
import { silhouetteSprite } from '../art/silhouettes.js';
import { DUEL_TUNE } from './config.js';
import { DEFS, FUSIONS, PERSONALITY, KEYWORDS, TRIBE_C, E } from './cards.js';

const PFX = { createFrame, clearFrame, createFx, composite, FX: { hitSpark, bluntHit, critHit, poof, manaBurst, blessing, sunburst, hexSigil, collectBurst } };
const tune = new Proxy({}, { get: (_, k) => DUEL_TUNE[k].value });
const STEP = 1 / 60;
const W = 640, H = 360;          // the duel's own space; one art pixel = one logical pixel
let LEFT = 0, RIGHT = W;         // the screen's edges in that space (relayout)
let seed = 1;
function rng() { // mulberry32; every gameplay random call reads this, never Math.random
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const events = [];
// text is measured on a canvas of our own; draw() swaps in the screen's context while it draws
let ctx = (typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null);

// ---- Pixel type: Galmuri, the main game's steps ---------------------------------------------
function font(size, bold) { return `${bold ? 'bold ' : ''}${size}px ${size <= 10 ? 'Galmuri9' : 'Galmuri11'}, monospace`; }
function text(g, s, x, y, size, color, align = 'left', bold = false, shadow = true) {
  g.font = font(size, bold); g.textAlign = align; g.textBaseline = 'top';
  x = Math.round(x); y = Math.round(y);
  if (shadow) { g.fillStyle = '#000'; g.fillText(s, x + 1, y + 1); }
  g.fillStyle = color; g.fillText(s, x, y);
}
function measure(s, size, bold) { ctx.font = font(size, bold); return Math.ceil(ctx.measureText(s).width); }
function wrap(s, maxW, size) {
  ctx.font = font(size); const lines = []; let cur = '';
  for (const word of String(s).split(' ')) {
    const tryLine = cur ? cur + ' ' + word : word;
    if (ctx.measureText(tryLine).width <= maxW) { cur = tryLine; continue; }
    if (cur) lines.push(cur);
    cur = '';
    for (const ch of word) { if (ctx.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch; } else cur += ch; }
  }
  if (cur) lines.push(cur);
  return lines;
}
const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const inside = (p, r) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
const full = (g, c) => R(g, LEFT, 0, RIGHT - LEFT, H, c);   // a fill over the whole screen

// ---- Input: the scene forwards presses (src/scenes/duel.js) ---------------------------------
const keyHit = new Set();
const pressed = (code) => keyHit.has(code);
const mouse = { x: -1, y: -1, kind: 'touch', isDown: false };
const pointerQ = [];

// ---- Audio: short synth tones at the game's sound volume -------------------------------------
let audio = null, muted = false, volumeOf = () => 0.5;
function startAudio() {
  if (typeof window === 'undefined') return;
  if (!audio) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ac = new AC(); const out = ac.createGain(); out.connect(ac.destination); audio = { ac, out };
  }
  audio.out.gain.value = muted ? 0 : volumeOf() * 0.6;
  if (audio.ac.state === 'suspended') audio.ac.resume();
}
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
  tap: () => tone(1200, 0.02, 'square', 0.06),
  bad: () => tone(90, 0.08, 'square', 0.15),
  flick: () => tone(1500, 0.015, 'square', 0.04),
  swing: () => { tone(260, 0.05, 'triangle', 0.07); tone(180, 0.07, 'triangle', 0.06); },
  whoosh: () => tone(520, 0.12, 'sine', 0.06),
  cast: () => { tone(660, 0.12, 'sine', 0.1); tone(990, 0.2, 'sine', 0.07); },
  land: () => tone(120, 0.07, 'square', 0.1),
  crumble: () => { tone(90, 0.16, 'sawtooth', 0.1); tone(60, 0.22, 'square', 0.06); },
};

// ---- Palette: the main game's (src/art/palette.js), copied ---------------------------------
const PAL = {
  void: '#050507', soot: '#0d0c11', panel: '#14121a', panelHi: '#1e1a24', line: '#2e2a30', lineHi: '#4a4448',
  ink: '#ece4d6', inkDim: '#a39a8c', inkFaint: '#8f877a', inkOff: '#5e584f', onAccent: '#1a120a',
  amber: '#e8b46a', amberHi: '#ffd894', lamp: '#ffb347', rust: '#7a4a2a', rustHi: '#a8673a',
  blood: '#c0392b', bloodHi: '#e5533f', gear: '#6fa8d6', rivet: '#9c8a70',
  veil: 'rgba(5,5,7,0.82)', scrim: 'rgba(5,5,7,0.72)', surface: 'rgba(14,12,18,0.94)',
};
// roles the rules code uses for floating numbers
const C = { gold: PAL.amberHi, green: '#8fc27a', red: PAL.bloodHi, violet: '#b994dc', blue: PAL.gear };

// ---- Game state --------------------------------------------------------------------------
let scene = 'play', state = {}, ui = {};
let uidN = 1;
const D = (o) => DEFS[o.id];
const NOP = {};
/**
 * One side from its spec: name, champion health, the 45 card ids (skills included), the five
 * skill ids, the passive hooks P and how to draw the champion (look).
 */
function makeSide(key, sp) {
  const ids = sp.deck.slice();
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const s = { key, name: sp.name, will: 0, maxWill: 0, deck: ids.map((id) => ({ uid: uidN++, id, enh: false, disc: 0 })),
    deckIds: ids.slice(), hand: [], field: [], grave: [], fatigue: 0, skills: sp.skills.slice(), enh: new Set(), hhUsed: 0, turns: 0,
    fused: false, fuseFree: false, fuseBonus: 0, flagT: {}, P: sp.P || NOP, look: sp.look || {}, info: sp.info || {} };
  s.champ = { champ: true, side: s, hp: sp.hp, max: sp.hp, shake: 0 };
  return s;
}
/**
 * Starts a duel. setup = { me, foe, seed }: each side as makeSide reads it.
 */
function startGame(setup) {
  seed = setup.seed || 1; uidN = 1; events.length = 0;
  const me = makeSide('me', setup.me), foe = makeSide('foe', setup.foe);
  me.other = foe; foe.other = me;
  // the coin decides who opens; play waits on it (phase 'coin') and then calls beginDuel
  state = { t: 0, score: 0, gained: '', turnId: 0, active: null, me, foe, removed: 0, log: [], fx: [],
    aiT: 0, over: null, phase: 'coin', first: rng() < 0.5 ? 'me' : 'foe', coinT: 0 };
  ui = { sel: null, modal: null, banner: null, focus: null, big: null, tip: null, terms: [] };
  scene = 'play'; resetMotion();
  if (setup.onStart) setup.onStart(state);
}
function beginDuel() {
  const first = state[state.first], second = first.other;
  state.phase = 'duel';
  drawCards(first, tune.hand_first, false, true); drawCards(second, tune.hand_second, false, true);
  for (const s of [first, second]) if (s.P.duelStart) s.P.duelStart(s);
  log(`결투 시작 — ${first.name} 선공, ${second.name} 후공`);
  startTurn(first);
}

// ---- Engine helpers (E: what cards.js calls) ----------------------------------------------
function log(t) { state.log.push(t); if (state.log.length > 40) state.log.shift(); events.push({ log: t }); }
const allies = (s) => s.field;
const foeAllies = (s) => s.other.field;
const isMech = (o) => o.tribe === '기계';
const defIsMech = (d) => d.tribe === '기계';
const rage = (s) => s.champ.hp <= s.champ.max * (s.P.rageRatio || tune.rage_ratio);
const accel = (s) => s.maxWill <= (s.P.accelWill || tune.accel_will);
const unyield = (s) => s.maxWill >= tune.unyield_will;
const scent = (s) => s.field.length < s.other.field.length;
const alone = (a) => a.side.field.length === 1 && a.side.field[0] === a;
function syncCount(s) { return s.field.reduce((n, o) => n + (isMech(o) ? (o.id === 'butler' && alone(o) ? 3 : 1) : 0), 0); }
const sync = (s) => syncCount(s) >= tune.sync_count;
function atkOf(a) {
  const d = D(a), s = a.side;
  let v = a.atk + a.tmpAtk + (d.bonusAtk ? d.bonusAtk(a, s) : 0);
  for (const o of s.field) if (D(o).aura) v += D(o).aura(o, a);
  if (s.P.atk) v += s.P.atk(a, s);
  if (a.minusT > 0) v -= a.minus;
  return Math.max(0, v);
}
/** Whether an ally has a personality: its own, or one added (이름 없는 영웅 has four, 재촉 adds 급함). */
function isPer(a, p) { return a.per === p || (a.pers || []).includes(p) || (a.tpers || []).includes(p); }
function addPer(a, p) {
  if (p === '급함' && D(a).hasteTo) { a.per = D(a).hasteTo; float(a, a.per, C.gold); return; } // 조급한 탐험가
  if (!isPer(a, p)) a.pers = [...(a.pers || []), p]; float(a, p, C.gold);
}
function perTurn(a) { const d = D(a); const base = isPer(a, '도전') ? 2 : 1; return Math.max(base, d.attacks ? d.attacks(a, a.side) : 1, a.atkTurn || 0, a.side.P.attacks ? a.side.P.attacks(a, a.side) : 1); }
function shy(a) { return a.per === '낯가림' && !(D(a).unshy && D(a).unshy(a)); }
const isTaunt = (o) => shy(o) || o.taunt;
function canAttack(a) {
  const none = { allies: false, champ: false };
  if (a.frozen || shy(a) || a.used >= perTurn(a)) return none;
  if (a.born === state.turnId) {
    const haste = isPer(a, '급함') || a.haste || !!(a.side.P.haste && a.side.P.haste(a, a.side));
    return { allies: haste, champ: isPer(a, '차분함') || !!(a.side.P.bornChamp && a.side.P.bornChamp(a, a.side)) };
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
  if (p) state.fx.push({ x: Math.round(p.x + (vrng() - 0.5) * 16), y: Math.round(p.y - 6), t, c, age: 0 });
}
const hasKw = (a, k) => (D(a).kws || []).includes(k) || (a.kwx || []).includes(k);
/** 수호: the ally just left of t (screen left, field index - 1) takes t's damage instead. */
function guardOf(t) { const f = t.side.field, i = f.indexOf(t), g = i > 0 ? f[i - 1] : null; return g && g.hp > 0 && hasKw(g, '수호') ? g : null; }
/** Damages an ally; returns the damage it took. noGuard skips 수호 (already resolved, or reflected damage). */
function hitAlly(t, n, noGuard = false) {
  if (n <= 0) return 0;
  const g = !noGuard && guardOf(t);
  if (g) { float(g, '수호', C.gold); return hitAlly(g, n, true); } // shortcut: one guard deep, no chain of guards
  if (t.shield) { t.shield = false; float(t, '막음', C.gold); return 0; }
  if (t.invuln) { float(t, '무적', C.gold); return 0; }
  if (state.src === 'scroll' && D(t).noScroll) { float(t, '무효', C.gold); return 0; } // 스크롤 피해를 받지 않는다
  for (const o of t.side.field) if (o !== t && D(o).guard) n = Math.max(0, n - D(o).guard);
  if (D(t).armor) n = Math.max(0, n - D(t).armor(t));
  if (t.side.P.armor) n = Math.max(0, n - t.side.P.armor(t));
  if (n <= 0) return 0;
  if (D(t).endure && D(t).endure(t) && !t.hurt && n >= t.hp && t.hp > 1) { n = t.hp - 1; float(t, '버팀', C.gold); } // 노련한 생존가: 처음 받는 치명타는 1을 남긴다
  t.hp -= n; t.hurt = true; t.flash = 0.12; float(t, `-${n}`, C.red); SFX.hit(); vfxHit(t, n);
  if (D(t).onHurt) D(t).onHurt(t, n);
  return n;
}
/** Hand cards that answer something while in hand (inHand.champHit, inHand.allyDied). */
function handHook(s, k) { for (const h of s.hand.slice()) { const f = DEFS[h.id].inHand && DEFS[h.id].inHand[k]; if (f) f(h, s); } }
function hitChamp(s, n) {
  if (n <= 0) return;
  if (s.champShield) { s.champShield = false; float(s.champ, '막음', C.gold); return; }
  if (s.cover && state.active !== s.key && s.cover.hp > 0 && s.field.includes(s.cover)) { hitAlly(s.cover, s.coverHalf ? Math.ceil(n / 2) : n); return; }
  if (s.capT && state.active !== s.key) n = Math.min(n, 1);
  for (const o of s.field) if (D(o).champGuard) n = Math.max(0, n - D(o).champGuard);
  if (n <= 0) return;
  s.lost = (s.lost || 0) + n;
  s.champ.hp -= n; handHook(s, 'champHit'); s.champ.shake = 0.3; float(s.champ, `-${n}`, C.red); SFX.hit(); vfxHit(s.champ, n);
}
function hit(t, n) { t.champ ? hitChamp(t.side, n) : hitAlly(t, n); }
function healChamp(s, n) { if (s.P.healMul) n *= s.P.healMul(s); const v = Math.min(n, s.champ.max - s.champ.hp); if (v > 0) { s.healedTurn = (s.healedTurn || 0) + v; if (s.P.healed) s.P.healed(s, v); s.champ.hp += v; float(s.champ, `+${v}`, C.green); SFX.heal(); vfxOn('heal', s.champ); } }
function healAlly(a, n) { const v = Math.min(n, a.max - a.hp); if (v > 0) { a.hp += v; float(a, `+${v}`, C.green); vfxOn('heal', a); if (D(a).onHeal) D(a).onHeal(a); } }
function buff(a, at, hp) { a.atk += at; a.hp += hp; a.max += hp; float(a, `+${at}/+${hp}`, C.gold); vfxOn('buff', a); if (at > 0 && D(a).onAtkBuff) D(a).onAtkBuff(a); }
/** Attack for this turn only (it counts as being given attack). */
function tmpBuff(a, at) { a.tmpAtk += at; float(a, `+${at}공`, C.gold); if (at > 0 && D(a).onAtkBuff) D(a).onAtkBuff(a); }
/** Health until the start of my next turn, so it lasts through the enemy's turn. */
function tmpHp(a, n) { a.tmpHp = (a.tmpHp || 0) + n; a.hp += n; a.max += n; float(a, `+0/+${n}`, C.gold); }
/** Personalities for this turn only; 조급한 탐험가 turns given 급함 into 도전 for good. */
function tmpPers(a, list) {
  if (D(a).hasteTo && list.includes('급함')) { a.per = D(a).hasteTo; float(a, D(a).hasteTo, C.gold); list = list.filter((p) => p !== '급함'); }
  a.tpers = [...(a.tpers || []), ...list]; if (list.length) float(a, list.join(' · '), C.gold);
}
/** A buff on a field ally, or on an ally card in hand (kept in its mod until it is summoned). */
function buffAny(t, at, hp) {
  if (t.side) { buff(t, at, hp); return; }
  t.mod = t.mod || { atk: 0, hp: 0, kws: [] }; t.mod.atk += at; t.mod.hp += hp; log(`${DEFS[t.id].name}: 손패에서 +${at}/+${hp}`);
}
function bounce(a) {
  const s = a.side, i = s.field.indexOf(a); if (i < 0) return;
  s.field.splice(i, 1); ghostOf(a);
  if (DEFS[a.id].token || DEFS[a.id].fused) { log(`${a.name} 사라짐`); return; }
  addHand(s, a.id); return s.hand[s.hand.length - 1];
}
function weaken(a, n, turns) { a.minus = n; a.minusT = turns; float(a, n >= 99 ? '공격 0' : `-${n}공`, '#c9a'); }
function strikeChamp(a) { const da = atkOf(a); a.used += 1; log(`${a.name} → ${a.side.other.name} (${da})`); hitChamp(a.side.other, da); cleanup(); }
function maxUp(s, n) { s.maxWill = Math.min(tune.will_max, s.maxWill + n); s.will = Math.min(tune.will_max, s.will + n); }
function playAuto(s, id, enh) { const c = { id, enh }; const d = DEFS[id];
  const ts = autoPicks(s, c); if (ts === undefined) return;
  (enh ? d.ePlay : d.play)({ s, t: (ts || [])[0] || null, ts: ts || [], c }); }
function tmpPer(a, per) { if (!a.perBack) a.perBack = a.per; a.per = per; float(a, per, C.gold); }
function bestFoeAlly(s) { return s.other.field.slice().sort((p, q) => atkOf(q) - atkOf(p))[0] || null; }
function killableFoe(s, n) { return s.other.field.filter((o) => o.hp <= n).sort((p, q) => atkOf(q) - atkOf(p))[0] || null; }
function addHand(s, id, enh = false) {
  if (s.hand.length >= tune.hand_limit) { log(`${s.name}: 손패가 가득 차 ${DEFS[id].name} 불탐`); return; }
  s.hand.push({ uid: uidN++, id, enh, disc: 0, src: 'champ' });
}
function drawCards(s, n, disc = false, quiet = false) {
  for (let i = 0; i < n; i++) {
    const c = s.deck.pop();
    if (!c) { s.fatigue += 1; log(`${s.name}: 덱이 비어 ${s.fatigue} 피해`); hitChamp(s, s.fatigue); continue; }
    if (s.hand.length >= tune.hand_limit) { log(`${s.name}: 손패가 가득 차 ${DEFS[c.id].name} 불탐`); continue; }
    if (disc && DEFS[c.id].kind === 'ally') c.disc = 1;
    s.hand.push(c);
    if (!quiet) SFX.draw();
    for (const o of s.field) if (hasKw(o, '도박꾼')) { if (rng() < 0.5) buff(o, 1, 0); else buff(o, 0, 1); } // 도박꾼
  }
}
function summon(s, id, o = {}) {
  if (s.field.length >= tune.field_slots) { log(`${s.name}: 필드가 가득 차 ${DEFS[id].name}을(를) 못 냄`); return null; }
  const d = DEFS[id];
  const m = o.mod || { atk: 0, hp: 0, kws: [] }; // a hand card's buffs (든든한 도시락, 행운의 부적)
  const a = { uid: uidN++, id, name: d.name, tribe: d.tribe, per: d.per, pers: d.pers ? d.pers.slice() : null, kwx: m.kws.slice(),
    atk: (o.atk ?? d.atk) + m.atk, hp: (o.hp ?? d.hp) + m.hp, max: (o.hp ?? d.hp) + m.hp,
    side: s, born: state.turnId, used: 0, tmpAtk: 0, haste: false, taunt: false, frozen: false, fused: !!d.fused, vt: new Set(), flash: 0, aiSkip: false, from: M.from, enter: 0 };
  M.from = null;
  if (o.at !== undefined) s.field.splice(o.at, 0, a); else s.field.push(a);
  if (s.P.summoned) s.P.summoned(a, s);
  applyVillain(a);
  if (d.onSummon) d.onSummon(a, s, o.t || null);
  return a;
}
function tutor(s, pred, n) {
  for (let k = 0; k < n; k++) {
    const i = s.deck.findIndex((c) => pred(DEFS[c.id]));
    if (i < 0) { log(`${s.name}: 덱에 찾는 카드가 없음`); return; }
    const [c] = s.deck.splice(i, 1);
    if (s.hand.length < tune.hand_limit) s.hand.push(c);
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
Object.assign(E, { tmpBuff, tmpHp, tmpPers, autoPicks: (s, c) => autoPicks(s, c), playCard: (s, c, t) => playCard(s, c, t), canPlay: (s, c) => canPlay(s, c), buffAny, accel, rage, scent, sync, alone, allies, foeAllies, isMech, defIsMech, float, draw: drawCards, healChamp, healAlly, hitAlly,
  hit, buff, bounce, tmpPer, weaken, strikeChamp, maxUp, playAuto, fusePairs: (s) => fusePairs(s), unyield, bestFoeAlly, killableFoe, summon, addHand, tutor, revive, duelPair, hitChamp, log, rng, atkOf, attack, addPer, cleanup, tune: (k) => tune[k], state: () => state });

// ---- Rules: cleanup, turns, playing --------------------------------------------------------
/** 신사 체력 (외톨이 결투사): +n max health while alone; losing it can kill. */
function gentHp(a) {
  const n = D(a).gentHp; if (!n) return;
  const want = a.side.field.length === 1 ? n : 0, diff = want - (a.gent || 0); if (!diff) return;
  a.gent = want; a.max += diff; a.hp = diff > 0 ? a.hp + diff : Math.min(a.hp, a.max); float(a, diff > 0 ? `신사 +${diff}` : '신사 끝', C.gold);
}
function cleanup() {
  for (let guard = 0; guard < 20; guard++) {
    for (const s of [state.me, state.foe]) for (const a of s.field) gentHp(a);
    const dead = [];
    for (const s of [state.me, state.foe]) for (const a of s.field) if (a.hp <= 0) dead.push(a);
    if (!dead.length) break;
    for (const a of dead) {
      const s = a.side; const i = s.field.indexOf(a); if (i < 0) continue;
      ghostOf(a); s.field.splice(i, 1);
      s.grave.push(a.id); state.removed += 1; SFX.die(); s.other.killsTurn = (s.other.killsTurn || 0) + 1;
      log(`${a.name} 쓰러짐 (제거 ${state.removed})`);
      if (D(a).onDeath) D(a).onDeath(a, s);
      handHook(s, 'allyDied');
      for (const q of [state.me, state.foe]) if (q.P.removed) q.P.removed(q, a);
    }
    for (const s of [state.me, state.foe]) for (const a of s.field) applyVillain(a);
  }
  for (const s of [state.me, state.foe]) { for (const a of s.field) if (D(a).check) D(a).check(a, s); if (s.P.check) s.P.check(s); }
  checkEnd();
}
function checkEnd() {
  if (state.over) return;
  if (state.me.champ.hp <= 0) { state.over = 'lose'; state.gained = `패배 — ${state.me.name}이(가) 쓰러졌다`; state.endScene = 'over'; state.endT = 1.1; tone(98, 0.6, 'sawtooth', 0.2); }
  else if (state.foe.champ.hp <= 0) { state.over = 'win'; state.gained = `승리 — ${state.foe.name}이(가) 쓰러졌다`; state.endScene = 'results'; state.endT = 1.1; SFX.fuse(); }
}
function startTurn(s) {
  state.turnId += 1; state.active = s.key; s.turns += 1;
  s.maxWill = Math.min(tune.will_max, s.maxWill + 1 + (s.maxNext || 0)); s.will = s.maxWill + (s.willNext || 0);
  s.maxNext = 0; s.willNext = 0; s.capT = false; s.cover = null; s.coverHalf = false; s.scrollsTurn = 0; s.alliesTurn = 0; s.cardsTurn = 0; s.healedTurn = 0; s.killsTurn = 0; s.flagT = {};
  s.lostPrev = (s.lost || 0) - (s.lostMark || 0);
  for (const a of s.field) { a.used = 0; a.taunt = false; a.aiSkip = false; a.atkTurn = 0; a.invuln = false; if (a.tmpHp) { a.max -= a.tmpHp; a.hp = Math.min(a.hp, a.max); a.tmpHp = 0; } }
  if (!(s.key === state.first && s.turns === 1)) drawCards(s, 1); // the first player skips the first draw
  if (s.P.turnStart) s.P.turnStart(s);
  for (const a of s.field.slice()) if (D(a).startTurn) D(a).startTurn(a, s);
  ui.banner = { t: s.key === 'me' ? `내 턴 ${s.turns}` : `${s.name}의 턴 ${s.turns}`, life: 1.2 };
  ui.sel = null; ui.modal = null; state.aiT = tune.ai_delay * 1.5;
  SFX.turn(); cleanup();
}
function endTurn(s) {
  if (state.over || state.active !== s.key) return;
  for (const a of s.field.slice()) if (D(a).endTurn) D(a).endTurn(a, s);
  if (s.P.turnEnd) s.P.turnEnd(s);
  for (const a of s.field) { if (a.poison) hitAlly(a, a.poison); if (a.burn) { hitAlly(a, a.burn); a.burn = 0; } if (a.minusT > 0) a.minusT -= 1; }
  s.lostMark = s.lost || 0;
  for (const a of s.field) { if (isPer(a, '꼼꼼함')) { a.atk += 1; float(a, '+1공', C.gold); if (s.P.careful) s.P.careful(a, s); } a.tmpAtk = 0; a.tpers = null; a.haste = false; if (a.frozenT) a.frozenT -= 1; else a.frozen = false; if (a.perBack) { a.per = a.perBack; a.perBack = null; } a.fuseAs = null; }
  s.nextDisc = 0;
  s.fused = false; s.fuseFree = false; s.fuseBonus = 0;
  cleanup(); if (state.over) return;
  startTurn(s.other);
}
function costOf(s, c) {
  const d = DEFS[c.id];
  let v = (c.enh ? d.eCost : d.cost) - c.disc;
  if (s.P.cost) v = s.P.cost(d, v, s, c);
  if (s.nextDisc) v -= s.nextDisc;
  if (d.kind === 'scroll' && s.scrollDisc) v -= s.scrollDisc;
  for (const o of s.field) if (D(o).costMod) v -= D(o).costMod(o, d, s);
  if (s.tax) v += s.tax;
  return Math.max(0, v);
}
/** Who a target step can name; chosen = the picks already made for this card (never twice). */
function targetsFor(s, tgt, c, chosen = []) {
  const pick = c && (c.enh ? DEFS[c.id].ePick || DEFS[c.id].pick : DEFS[c.id].pick);
  const all = targetsBase(s, tgt).filter((o) => !chosen.includes(o) && o !== c);
  return pick ? all.filter((o) => pick(o, s)) : all;
}
const handAllies = (s) => s.hand.filter((h) => DEFS[h.id].kind === 'ally' && !h.casting);
function targetsBase(s, tgt) {
  switch (tgt) {
    case 'enemyAlly': return s.other.field.slice();
    case 'enemyAny': return [...s.other.field, s.other.champ];
    case 'myAlly': return s.field.slice();
    case 'myAny': return [...s.field, s.champ];
    case 'myFused': return s.field.filter((o) => o.fused);
    case 'myMech': return s.field.filter(isMech);
    case 'myHandAlly': return handAllies(s);
    case 'myAllyOrHand': return [...s.field, ...handAllies(s)];
    default: return [];
  }
}
const tgtOf = (c) => (c.enh ? DEFS[c.id].eTgt : DEFS[c.id].tgt);
/** Every target step of a card, in the order the player picks them (tgts: several; tgt: one). */
const stepsOf = (c) => (c.enh ? DEFS[c.id].eTgts : DEFS[c.id].tgts) || (tgtOf(c) ? [tgtOf(c)] : []);
/** Whether a card can be played with no target when none is there (allies, and cards marked optTgt). */
const tgtOptional = (c) => DEFS[c.id].kind === 'ally' || !!DEFS[c.id].optTgt;
function canPlay(s, c) {
  if (state.active !== s.key || state.over) return false;
  const d = DEFS[c.id];
  if (costOf(s, c) > s.will) return false;
  if (d.kind === 'ally' && s.field.length >= tune.field_slots) return false;
  const tg = tgtOf(c);
  return !tg || tgtOptional(c) || targetsFor(s, tg, c).length > 0;
}
const nameOf = (x) => (x.champ ? x.side.name : x.name || DEFS[x.id].name);
/** Plays a card; t is one target or the list of picks, in step order. */
function playCard(s, c, t) {
  if (!canPlay(s, c)) { SFX.bad(); return false; }
  const ts = Array.isArray(t) ? t.filter(Boolean) : t ? [t] : []; t = ts[0] || null;
  const d = DEFS[c.id], cost = costOf(s, c);
  s.will -= cost; s.hand.splice(s.hand.indexOf(c), 1);
  log(`${s.name}: ${c.enh ? '[혼향] ' : ''}${d.name}${ts.length ? ' → ' + ts.map(nameOf).join(', ') : ''}`);
  if (s.nextDisc && cost < (c.enh ? d.eCost : d.cost) + (s.tax || 0)) s.nextDisc = 0;
  s.tax = 0;
  s.cardsTurn = (s.cardsTurn || 0) + 1;
  if (d.kind === 'ally') { s.alliesTurn = (s.alliesTurn || 0) + 1; summon(s, c.id, { mod: c.mod, t }); }
  else {
    const fn = c.enh ? d.ePlay : d.play;
    if (d.kind === 'scroll' && s.nullNext) { s.nullNext = false; log(`${s.name}: ${d.name} — 반려되어 무효`); }
    else { state.src = d.kind; fn({ s, t, ts, c }); state.src = null; }
    if (d.kind === 'scroll') {
      s.scrollDisc = 0;
      (s.scrollGrave = s.scrollGrave || []).push(c.id);
      if (s.other.P.foeScroll) s.other.P.foeScroll(s.other);
      s.scrollsTurn = (s.scrollsTurn || 0) + 1; s.scrollsGame = (s.scrollsGame || 0) + 1;
      if (s.echo) { s.echo = false; if (!t || t.champ || !t.side || t.hp > 0) { state.src = 'scroll'; fn({ s, t, ts, c }); state.src = null; } }
      for (const o of s.field) if (D(o).onScroll) D(o).onScroll(o, s);
    } else (s.skillsUsed = s.skillsUsed || []).push(c.id);
  }
  if (s.P.played) s.P.played(s, d, t);
  SFX.play(); cleanup(); return true;
}
function attack(a, t) {
  const s = a.side;
  const da = atkOf(a) + (s.P.strike ? s.P.strike(a, t, s) : 0) + (D(a).strike ? D(a).strike(a, t) : 0);
  a.used += 1;
  log(`${a.name} → ${t.champ ? t.side.name : t.name} (${da})`);
  if (a.trap) { const n = a.trap; a.trap = 0; log(`${a.name}: 철사 덫`); hitAlly(a, n); }
  if (t.champ) { hitChamp(t.side, da); if (s.P.champHit) s.P.champHit(a, s); if (D(a).onChamp) D(a).onChamp(a, s); }
  else {
    t = guardOf(t) || t; // 수호 takes the blow, and its 반격·독 answer for it
    const took = hitAlly(t, da, true);
    if (took > 0 && hasKw(t, '반격') && a.hp > 0) { float(t, '반격', C.gold); hitAlly(a, took, true); } // the one exception to "no damage back"
    if (t.side.P.guarded && a.hp > 0) t.side.P.guarded(a, t, t.side); // 가웨인: a wall answers the ally that struck it
    if (t.hp > 0 && a.venom) { a.venom = false; t.hp = 0; float(t, '독', C.violet); }
    if (t.hp > 0 && D(a).onHitAlly) D(a).onHitAlly(a, t);
    if (t.hp <= 0 && D(a).onKill) D(a).onKill(a);
  } // the attacker takes no damage back (duel.md 3.4)
  cleanup();
}
function fusePairs(s) {
  const out = [];
  for (let i = 0; i < s.field.length; i++) for (let j = i + 1; j < s.field.length; j++) {
    const k = [s.field[i].fuseAs || s.field[i].id, s.field[j].fuseAs || s.field[j].id].sort().join('+');
    const res = FUSIONS[k] || (s.P.fusions && s.P.fusions[k]);
    if (res) out.push({ a: s.field[i], b: s.field[j], res });
  }
  return out;
}
const fuseCost = (s) => (s.P.freeFuse || s.fuseFree ? 0 : tune.fusion_cost);
const canFuse = (s) => state.active === s.key && !s.fused && s.will >= fuseCost(s) && fusePairs(s).length > 0;
function doFuse(s, p) {
  if (!canFuse(s)) return;
  s.will -= fuseCost(s); s.fused = true;
  const at = Math.min(s.field.indexOf(p.a), s.field.indexOf(p.b));
  s.field = s.field.filter((o) => o !== p.a && o !== p.b); // fusion materials are not counted as removed
  for (const o of [p.a, p.b]) ghostOf(o, 'merge', fieldRect(s.key, at, s.field.length + 1));
  const r = summon(s, p.res, { at });
  if (r) r.enter = -0.26;
  if (r) {
    if (s.P.fused) s.P.fused(r, s);
    if (s.fuseBonus) buff(r, s.fuseBonus, s.fuseBonus);
  }
  log(`${s.name}: 융합 ${p.a.name} + ${p.b.name} → ${DEFS[p.res].name}`); SFX.fuse(); cleanup();
}
function hhOptions(s) { return [...new Set(s.skills)].filter((id) => !s.enh.has(id)); }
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
  if (tg && d.ai && !d.ai(s, c)) return { ok: false };
  if (tg === 'myHandAlly' || tg === 'myAllyOrHand') { const pool = targetsFor(s, tg, c); return { ok: pool.length > 0 && (!d.ai || !!d.ai(s, c)), t: pickFor(s, c, tg, pool) }; }
  const dmg = (DMG[c.id] || d.dmg || 0) * (c.enh && (c.id === 's_strike') ? 2 : 1) + (c.enh && c.id === 't_spear' ? 1 : 0) + (c.enh && c.id === 's_chase' ? 1 : 0);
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
    const pool = targetsFor(s, tg, c); if (!pool.length) return { ok: false };
    const ready = pool.filter((o) => attackTargets(o).length || o.born === state.turnId);
    return { ok: true, t: byAtk(ready.length ? ready : pool)[0] };
  }
  const n = s.field.length, en = foe.field.length;
  if (d.ai) return { ok: !!d.ai(s, c) };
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
/** A sensible pick for one target step: an enemy it can finish or the strongest, my strongest, my dearest card in hand. */
function pickFor(s, c, step, pool, i = 0) {
  const d = DEFS[c.id];
  if (d.aiPick) { const v = d.aiPick(s, step, pool, c, i); if (v && pool.includes(v)) return v; }
  const byAtk = (arr) => arr.slice().sort((p, q) => atkOf(q) - atkOf(p));
  const field = pool.filter((o) => o.side), hand = pool.filter((o) => !o.side);
  if (step.startsWith('enemy')) { const n = d.dmg || DMG[c.id] || 0; return byAtk(field.filter((o) => !o.champ && o.hp <= n))[0] || byAtk(field.filter((o) => !o.champ))[0] || pool[0]; }
  if (field.length) return byAtk(field)[0];
  return hand.slice().sort((p, q) => DEFS[q.id].cost - DEFS[p.id].cost)[0] || pool[0];
}
/** Picks every target step for the AI and for auto play. undefined: the card cannot be played. */
function autoPicks(s, c, first) {
  const steps = stepsOf(c); if (!steps.length) return null;
  const out = [];
  for (let i = 0; i < steps.length; i++) {
    const pool = targetsFor(s, steps[i], c, out);
    if (!pool.length) { if (i === 0 && !tgtOptional(c)) return undefined; break; }
    const want = i === 0 && !DEFS[c.id].aiPick ? (first !== undefined ? first : aiTarget(s, c).t) : null;
    out.push(want && pool.includes(want) ? want : pickFor(s, c, steps[i], pool, i));
  }
  return out;
}
function chooseAttack(a) {
  const opts = attackTargets(a); if (!opts.length) return null;
  if (opts[0].champ) return opts[0];
  const am = atkOf(a); let best = null, bs = 0;
  for (const t of opts) {
    const kill = am >= t.hp;
    const sc = am <= 0 ? 0 : kill ? 100 + atkOf(t) * 3 + DEFS[t.id].cost : 20 + atkOf(t) + Math.min(am, t.hp);
    if (sc > bs) { bs = sc; best = t; }
  }
  return best;
}
function aiAttackOne(s) {
  for (const a of s.field) {
    if (a.aiSkip) continue;
    const t = chooseAttack(a);
    if (t) { doAttack(a, t); return true; }
    a.aiSkip = true;
  }
  return false;
}
function aiStep(s = state.foe) {
  if (canHH(s)) { const opt = hhOptions(s); doHH(s, opt[0]); return true; }
  if (canFuse(s)) { doFuse(s, fusePairs(s)[0]); return true; }
  // the costliest useful card first, but an ally comes first while my side of the board is not ahead
  // (playing only the dearest card left the field empty behind a hand of scrolls)
  const behind = s.field.length <= s.other.field.length;
  let best = null, bs = -Infinity;
  for (const c of s.hand) {
    if (!canPlay(s, c)) continue;
    const r = aiTarget(s, c);
    if (!r.ok || (tgtOf(c) && !tgtOptional(c) && !r.t)) continue;
    const sc = costOf(s, c) + (DEFS[c.id].kind === 'ally' ? (behind ? 3 : 0.5) : 0);
    if (sc > bs) { bs = sc; best = { c, t: r.t }; }
  }
  if (best) { const ts = autoPicks(s, best.c, best.t); doPlay(s, best.c, ts === null ? undefined : ts); return true; }
  for (const a of s.field) if (!attackTargets(a).length) a.aiSkip = true;
  return aiAttackOne(s);
}


// ---- Layout (backbuffer px) --------------------------------------------------------------
const FW = 56, FH = 78, FGAP = 4;                 // a field card
const ROW_Y = { foe: 76, me: 164 };
function fieldRect(key, i, n) { const tot = n * FW + (n - 1) * FGAP; return { x: Math.round(306 - tot / 2 + i * (FW + FGAP)), y: ROW_Y[key], w: FW, h: FH }; }
function allyCenter(a) { const r = allyRectV(a); return r ? { x: r.x + r.w / 2, y: r.y + r.h / 2 } : null; }
const CHAMP_R = { foe: { x: 292, y: 6, w: 56, h: 64 }, me: { x: 280, y: 250, w: 80, h: 104 } }; // the figure's hit box
function champCenter(s) { const r = CHAMP_R[s.key]; return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }
const HW = 60, HH = 84;                           // a hand card, and my deck
const BW = 30, BH = 42;                           // a card back in 터퀸 경's hand, and his deck
const DECK = { me: { x: 572, y: 270 }, foe: { x: 604, y: 4 } };
function handPose(i, n) { // my fan sits left of my deck and never covers it; the pose is the card's centre
  const span = Math.min(130, (n - 1) * 24), t = n > 1 ? i / (n - 1) : 1;
  return { x: Math.round(RIGHT - 104 - span + t * span), y: 313 + Math.round(Math.pow((t - 0.5) * 2, 2) * 6), ang: (t - 0.5) * (n > 1 ? Math.min(0.32, 0.06 * (n - 1)) : 0) };
}
function foePose(i, n) { // 터퀸 경's fan hangs left of his deck, every back in view
  const span = Math.min(170, (n - 1) * 19), t = n > 1 ? i / (n - 1) : 1;
  return { x: Math.round(RIGHT - 55 - span + t * span), y: 26 - Math.round(Math.pow((t - 0.5) * 2, 2) * 4), ang: -(t - 0.5) * (n > 1 ? Math.min(0.36, 0.06 * (n - 1)) : 0) };
}
function inCard(p, x, y, ang, w, h) { // point inside a card centred on x, y and turned by ang
  const dx = p.x - x, dy = p.y - y, c = Math.cos(-ang), s = Math.sin(-ang);
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  return Math.abs(lx) < w / 2 && Math.abs(ly) < h / 2;
}
const END = { x: W, y: 160, r: 34, ring: 44 };  // the round end-turn button, half past the right edge; both wills run around its ring
const onEnd = (p) => p.x < RIGHT && Math.hypot(p.x - END.x, p.y - END.y) <= END.r + 2;
const BTN = { auto: { x: 8, y: 288, w: 80, h: 18 }, fuse: { x: 8, y: 310, w: 80, h: 18 }, hh: { x: 8, y: 332, w: 80, h: 18 } };
const DETAIL = { x: 6, y: 6, w: 164 };

// ---- Pixel art helpers ----------------------------------------------------------------------
function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgbHex(c) { return '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
function mixHex(a, b, k) { const p = hexRgb(a), q = hexRgb(b); return rgbHex(p.map((v, i) => v + (q[i] - v) * k)); }
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
// material ramps, darkest first (the main game's src/art/lit.js ramps)
const RAMPS = {
  brick: ['#0c090b', '#171012', '#24181a', '#34201e', '#472a24', '#5e372a', '#784632', '#94583c'],
  stone: ['#0b0a0d', '#141218', '#1e1b22', '#29252b', '#363036', '#463d40', '#5a4e4c', '#72625a'],
  wood: ['#0d0806', '#180e0a', '#26160e', '#361f12', '#482a18', '#5c361e', '#744526', '#8e5630'],
  metal: ['#08080a', '#101014', '#1a1a20', '#26262e', '#34343e', '#464652', '#5c5c6a'],
  cloth: ['#110507', '#1f080b', '#330d11', '#4a1418', '#641c20', '#80262a', '#9c3432'],
  glass: ['#05060a', '#0a0d14', '#10151e', '#18202c', '#222c3a', '#2e3a4c'],
};
const RAMP_KEYS = Object.keys(RAMPS);

// The hall, baked once: albedo in whole ramp steps per pixel, light computed from lamps and
// the two moonlit windows, snapped to ramp steps with a 4×4 dither; warm and cool light tint
// the step a little so pools stay smooth.
const LAMPS = [
  { x: 320, y: 4, r: 150, p: 3.4, warm: 1 },      // over 터퀸 경
  { x: 320, y: 356, r: 170, p: 3.6, warm: 1 },    // footlights before 아서
  { x: 168, y: 64, r: 96, p: 2.2, warm: 1 }, { x: 472, y: 64, r: 96, p: 2.2, warm: 1 }, // wall sconces
  { x: 60, y: 70, r: 130, p: 1.8, warm: 0 }, { x: 580, y: 70, r: 130, p: 1.8, warm: 0 }, // windows
];
const HALL_OFF = 112, HALL_W = W + 2 * HALL_OFF; // baked wide enough for the widest screen (864)
function bakeHall() {
  const mat = new Uint8Array(HALL_W * H), alb = new Float32Array(HALL_W * H), emit = new Array(HALL_W * H);
  const put = (x, y, m, a) => { x += HALL_OFF; if (x < 0 || y < 0 || x >= HALL_W || y >= H) return; const i = y * HALL_W + x; mat[i] = RAMP_KEYS.indexOf(m); alb[i] = a; emit[i] = null; };
  const box = (x0, y0, w, h, m, a) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(x, y, m, typeof a === 'function' ? a(x, y) : a); };
  const glow = (x0, y0, w, h, c) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (x + HALL_OFF >= 0 && y >= 0 && x + HALL_OFF < HALL_W && y < H) emit[y * HALL_W + x + HALL_OFF] = typeof c === 'function' ? c(x, y) : c; };
  let s = 7; const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  // back wall: bricks 16×6 in running bond, each brick its own step
  box(-HALL_OFF, 0, HALL_W, 150, 'brick', (x0, y) => { const x = x0 + HALL_OFF;
    const row = Math.floor(y / 6), off = (row % 2) * 8, col = Math.floor((x + off) / 16);
    if (y % 6 === 5 || (x + off) % 16 === 15) return 1;               // mortar
    return 2.6 + ((hash(`${row}:${col}`) % 5) - 2) * 0.35;
  });
  // stone pilasters framing the field, and a wainscot of wood panels
  for (const px of [150, 474]) { box(px, 12, 16, 138, 'stone', (x, y) => 3 + (x === px ? 1 : 0) - (x === px + 15 ? 1 : 0) - (y % 24 === 0 ? 1 : 0)); }
  box(-HALL_OFF, 128, HALL_W, 22, 'wood', (x, y) => (x += HALL_OFF,  (y === 128 ? 4 : y === 149 ? 1 : (x % 40 === 0 || x % 40 === 39 ? 1.5 : 2.6 + ((x * 7) % 3) * 0.1))));
  // two tall arched windows, cool night beyond, iron mullions
  for (const wx of [28, 548]) {
    for (let y = 22; y < 120; y++) for (let x = wx; x < wx + 64; x++) {
      const dx = x - (wx + 32), top = 22 + 32 - Math.sqrt(Math.max(0, 32 * 32 - dx * dx));
      if (y < top) continue;
      const edge = y < top + 2 || x < wx + 2 || x >= wx + 62 || y >= 118;
      const mull = (x - wx) % 16 === 0 || (y - 30) % 22 === 0;
      if (edge || mull) put(x, y, 'metal', edge ? 2 : 3);
      else { put(x, y, 'glass', 2); glow(x, y, 1, 1, (xx, yy) => (((xx * 13 + yy * 7) % 23 === 0) ? '#5a6a8a' : (yy > 96 ? '#1e2a3e' : '#18223a'))); }
    }
    // far city lights in the lower panes
    for (let k = 0; k < 9; k++) { const lx = wx + 4 + Math.floor(rnd() * 56), ly = 98 + Math.floor(rnd() * 16); if ((lx - wx) % 16) glow(lx, ly, 2, 1, '#c88a4a'); }
  }
  // iron girder across the top, riveted
  box(-HALL_OFF, 0, HALL_W, 12, 'metal', (x, y) => (y === 0 ? 1 : y === 11 ? 1 : y < 3 ? 4 : 3));
  for (let x = 6 - HALL_OFF; x < W + HALL_OFF; x += 16) { put(x, 5, 'metal', 6); put(x + 1, 5, 'metal', 5); put(x, 6, 'metal', 4); }
  // the balcony 터퀸 경 stands on
  box(244, 66, 152, 8, 'stone', (x, y) => (y === 66 ? 6 : y === 73 ? 1 : 3.5));
  for (let x = 248; x < 392; x += 12) box(x, 74, 4, 10, 'stone', 2.5);
  // the floor: stone flags in rows that grow toward the viewer
  let y = 150, row = 0;
  while (y < H) {
    const h = 10 + row * 3, w = 40 + row * 8, off = (row % 2) * (w / 2);
    box(-HALL_OFF, y, HALL_W, Math.min(h, H - y), 'stone', (x0, yy) => { const x = x0 + HALL_OFF;
      if (yy === y || (x + off) % w === 0) return 1;
      const id = Math.floor((x + off) / w);
      return 2.4 + ((hash(`f${row}:${id}`) % 4) - 1.5) * 0.3 + (((x * 31 + yy * 17) % 29 === 0) ? -0.8 : 0);
    });
    y += h; row++;
  }
  // the red runner down the middle of the duel hall
  box(272, 150, 96, H - 150, 'cloth', (x, yy) => (x < 275 || x > 364 ? 2 : (x === 278 || x === 361) ? 4.5 : 3 + (((x + yy) % 9 === 0) ? -0.6 : 0)));
  // footlight housing before 아서 (its flame is drawn live)
  box(300, 352, 40, 8, 'metal', (x, yy) => (yy === 352 ? 4 : 2));
  // light pass
  const img = ctx.createImageData(HALL_W, H);
  const warmC = hexRgb('#ffb347'), coolC = hexRgb('#7a96c8');
  for (let yy = 0; yy < H; yy++) for (let xw = 0; xw < HALL_W; xw++) {
    const x = xw - HALL_OFF, i = yy * HALL_W + xw, o = i * 4;
    let rgb;
    if (emit[i]) rgb = hexRgb(emit[i]);
    else {
      let L = 0.35, warm = 0, cool = 0;
      for (const l of LAMPS) {
        const d = Math.hypot(x - l.x, (yy - l.y) * 1.15); if (d >= l.r) continue;
        const f = Math.pow(1 - d / l.r, 2) * l.p; L += f; if (l.warm) warm += f; else cool += f;
      }
      const ramp = RAMPS[RAMP_KEYS[mat[i]]];
      const v = alb[i] - 2 + L + bayer(x, yy) - 0.5;
      const idx = Math.max(0, Math.min(ramp.length - 1, Math.round(v)));
      rgb = hexRgb(ramp[idx]);
      const tot = warm + cool + 1e-6, k = Math.min(0.22, (warm + cool) * 0.06);
      const tint = warm / tot > 0.5 ? warmC : coolC;
      const step = Math.round(k * 4) / 4 * 0.5;              // two held tint steps, no rings
      rgb = rgb.map((c, j) => c + (tint[j] - c) * step * (idx / ramp.length));
    }
    img.data[o] = rgb[0]; img.data[o + 1] = rgb[1]; img.data[o + 2] = rgb[2]; img.data[o + 3] = 255;
  }
  const cv = document.createElement('canvas'); cv.width = HALL_W; cv.height = H;
  cv.getContext('2d').putImageData(img, 0, 0);
  return cv;
}
let HALL = null;
function lampFlames(g, t) { // live flames: 2 held frames, real light baked into the hall
  const f = Math.floor(t * 6 + 0.5) % 2;
  for (const [x, y] of [[168, 60], [472, 60]]) { R(g, x - 3, y + 4, 7, 2, '#26262e'); R(g, x - 1, y - 1 - f, 3, 4 + f, PAL.lamp); R(g, x, y - f, 1, 2, PAL.amberHi); }
  R(g, 316, 0, 8, 3, '#34343e'); R(g, 318, 3, 4, 2 + f, PAL.lamp);
  R(g, 304, 350, 32, 2, PAL.lamp); R(g, 308 + f * 4, 349, 6, 1, PAL.amberHi); R(g, 324 - f * 4, 349, 6, 1, PAL.amberHi);
}

// ---- Figures: every ally, token and champion drawn in code, whole pixels -------------------
const FIG = {
  n_kid: { hat: 'cap', item: 'bag', size: 11 }, n_runner: { hat: 'cap', item: 'roll', size: 13 }, n_porter: { hat: 'band', item: 'hammer', size: 15, wide: 1 },
  n_loner: { hat: 'none', item: 'rapier', cape: true, size: 15 }, n_thorn: { hat: 'helm', item: 'shield', size: 14 }, n_broker: { hat: 'tall', item: 'bag', size: 14 },
  n_merc: { hat: 'hood', item: 'club', size: 14 }, n_hunter: { hat: 'hood', item: 'bow', cape: true, size: 15 }, n_legend: { hat: 'plume', item: 'sword', cape: true, size: 16, wide: 1 },
  n_golem: { hat: 'helm', item: 'tower', size: 16, wide: 1 },
  pip: { hat: 'cap', item: 'bag', size: 12 }, tibi: { hat: 'tall', item: 'brush', size: 12 }, pia: { hat: 'cap', item: 'bag', size: 14 },
  elin: { hat: 'hood', item: 'lantern', size: 15 }, ibi: { hat: 'cap', item: 'wire', size: 15 }, kadel: { hat: 'hood', item: 'bow', size: 15 },
  seren: { hat: 'tall', item: 'lute', size: 14 }, mora: { hat: 'none', item: 'mug', size: 14, wide: 1 }, chrome: { hat: 'band', item: 'club', size: 15 },
  colin: { hat: 'goggles', item: 'bomb', size: 13 }, doan: { hat: 'lamp', item: 'pick', size: 14 }, mira: { hat: 'none', item: 'roll', size: 14 },
  owen: { hat: 'band', item: 'hammer', size: 15, wide: 1 }, ross: { hat: 'cap', item: 'wrench', size: 14 }, tess: { hat: 'goggles', item: 'clock', size: 13 },
  greta: { hat: 'mask', item: 'torch', size: 15 }, tobi: { hat: 'none', item: 'sword', size: 11 }, lea: { hat: 'band', item: 'flag', cape: true, size: 15 },
  hanna: { hat: 'helm', item: 'shield', size: 15 }, evan: { hat: 'helm', item: 'sword', cape: true, size: 15, wide: 1 },
  patrol: { hat: 'cap', item: 'baton', size: 13 }, squire_t: { hat: 'helm', item: 'sword', size: 13 },
  peter: { hat: 'cap', item: 'bag', size: 12 }, loren: { hat: 'helm', item: 'shield', size: 15 }, eller: { hat: 'plume', item: 'spear', size: 15 },
  os: { hat: 'helm', item: 'flag', size: 15 }, derek: { hat: 'helm', item: 'tower', size: 15, wide: 1 }, bartol: { hat: 'plume', item: 'sword', size: 15, wide: 1 },
  percy: { hat: 'helm', item: 'shield', cape: true, size: 15 }, glen: { hat: 'hood', item: 'sword', cape: true, size: 15 },
  luka: { hat: 'none', item: 'sword', size: 13 }, hain: { hat: 'band', item: 'rapier', size: 15 }, sela: { hat: 'band', item: 'twin', size: 14 },
  nora: { hat: 'none', item: 'broken', size: 14 }, born: { hat: 'band', item: 'great', size: 15, wide: 1 }, baros: { hat: 'hood', item: 'twin', size: 15 },
  f_evan: { hat: 'plume', item: 'great', cape: true, size: 15, wide: 1 }, f_mine: { hat: 'lamp', item: 'tower', size: 15, wide: 2 },
  f_lea: { hat: 'helm', item: 'flag', cape: true, size: 15 }, f_oath: { hat: 'plume', item: 'flag', cape: true, size: 15, wide: 1 },
  f_tobi: { hat: 'band', item: 'sword', cape: true, size: 14 },
  hob: { hat: 'goggles', item: 'clock', size: 13 }, marg: { hat: 'hood', item: 'wire', size: 13, wide: 1 }, quill: { hat: 'tall', item: 'brush', size: 14 },
  ormo: { hat: 'goggles', item: 'bomb', size: 15, wide: 1 }, pell: { hat: 'cap', item: 'baton', size: 14 }, ruby: { hat: 'band', item: 'flag', size: 13 },
  hild: { hat: 'hood', item: 'lantern', size: 14 }, cain: { hat: 'hood', item: 'club', size: 15 },
  arthur: { hat: 'cap', item: 'baton', coat: true, size: 22, wide: 1 }, turquine: { hat: 'plume', item: 'spear', cape: true, size: 22, wide: 2 },
};
function figPal(tribe) { const b = TRIBE_C[tribe] || '#999'; return { body: mixHex(b, '#000000', 0.62), mid: mixHex(b, '#000000', 0.4), rim: mixHex(b, '#ffd894', 0.25) }; }
// bottom centre (cx, by), p px per cell
function drawFig(g, id, cx, by, p, tribe) {
  const d = DEFS[id], key = (d && d.figOf) || id;
  if (d && d.look && d.look.sil) { // an enemy card wears its old-battle silhouette
    const key = JSON.stringify(d.look.sil); let spr = SPR.get(key); if (!spr) { spr = silhouetteSprite(d.look.sil, PAL.amber); SPR.set(key, spr); }
    const hh = 17 * p, k = hh / spr.height, w = Math.round(spr.width * k);
    g.save(); g.imageSmoothingEnabled = false; g.drawImage(spr, Math.round(cx - w / 2), Math.round(by - hh), w, Math.round(hh)); g.restore();
    return;
  }
  const pal = figPal(tribe || (d && d.tribe) || '중립');
  if (d && d.shape) return drawMachine(g, d.shape, cx, by, p, pal);
  const f = FIG[key] || {}, h = hash(key);
  const size = f.size || 14, wide = f.wide || 0;
  const cell = (gx, gy, gw, gh, c) => { const x0 = Math.round(cx + gx * p), x1 = Math.round(cx + (gx + gw) * p), y1 = Math.round(by - gy * p), y0 = Math.round(by - (gy + gh) * p); R(g, x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0), c); };
  const legH = Math.round(size * 0.36), torsoH = Math.round(size * 0.36), headH = size - legH - torsoH;
  const tw = 4 + wide + (h % 2), hw = 3;
  const B = pal.body, M = pal.mid, Rm = pal.rim;
  if (f.cape) cell(-tw / 2 - 0.5, 1, tw + 1, legH + torsoH - 1, '#4a1418');
  const st = (h >> 3) % 2;
  cell(-tw / 2 + 0.5, 0, 1.5, legH, B); cell(tw / 2 - 2 + st * 0.5, 0, 1.5, legH, B);
  if (f.coat) cell(-tw / 2, 1, tw, legH, B);
  cell(-tw / 2, legH, tw, torsoH, B); cell(tw / 2 - 1, legH, 1, torsoH, Rm);
  cell(-tw / 2 - 1, legH + 1, 1, torsoH - 1, M); cell(tw / 2, legH + 1, 1, torsoH - 1, M);
  const hy = legH + torsoH;
  cell(-hw / 2, hy, hw, headH, B); cell(hw / 2 - 1, hy + 1, 1, headH - 1, Rm);
  const hat = f.hat || 'none', top = hy + headH;
  if (hat === 'cap') { cell(-hw / 2 - 1, top - 1, hw + 2, 1, M); cell(-hw / 2, top, hw, 1, B); }
  if (hat === 'tall') { cell(-hw / 2 - 1, top - 1, hw + 2, 1, M); cell(-hw / 2, top, hw, 3, B); }
  if (hat === 'hood') { cell(-hw / 2 - 1, hy, hw + 2, headH + 1, M); }
  if (hat === 'band') cell(-hw / 2, top - 2, hw, 1, PAL.rust);
  if (hat === 'helm') { cell(-hw / 2 - 1, hy, hw + 2, headH + 1, M); cell(0, hy + 1, 1, headH - 1, '#0a0a0c'); }
  if (hat === 'plume') { cell(-hw / 2 - 1, hy, hw + 2, headH + 1, M); cell(0, top + 1, 1, 3, PAL.blood); cell(1, top + 3, 2, 1, PAL.blood); }
  if (hat === 'goggles') cell(-hw / 2, top - 2, hw, 1, PAL.amber);
  if (hat === 'lamp') { cell(-hw / 2 - 1, top - 1, hw + 2, 1, M); cell(0, top, 1, 1, PAL.lamp); }
  if (hat === 'mask') { cell(-hw / 2 - 1, hy, hw + 2, headH, M); cell(-hw / 2, hy + 1, hw, 1, PAL.amber); }
  const ix = tw / 2 + 1, iy = legH, I = f.item || 'none', steel = '#b8bcc4';
  const items = {
    sword: () => { cell(ix, iy, 1, torsoH + 3, steel); cell(ix - 1, iy + 1, 3, 1, M); },
    great: () => { cell(ix, iy - 1, 1, torsoH + 6, steel); cell(ix - 1, iy + 1, 3, 1, M); },
    rapier: () => cell(ix, iy, 1, torsoH + 4, steel), broken: () => cell(ix, iy, 1, torsoH, steel),
    twin: () => { cell(ix, iy, 1, torsoH + 2, steel); cell(-tw / 2 - 2, iy, 1, torsoH + 2, steel); },
    spear: () => { cell(ix, 0, 1, size + 2, M); cell(ix, size + 2, 1, 2, steel); },
    flag: () => { cell(ix, 0, 1, size + 1, M); cell(ix + 1, size - 3, 3, 2, PAL.blood); },
    shield: () => cell(-tw / 2 - 3, legH, 2, torsoH + 1, M), tower: () => cell(-tw / 2 - 3, 1, 3, torsoH + legH, M),
    bag: () => cell(ix - 1, iy - 2, 2, 2, M), lantern: () => { cell(ix, iy, 1, 1, M); cell(ix, iy - 2, 1, 2, PAL.lamp); },
    bow: () => { cell(ix, iy - 1, 1, torsoH + 3, M); cell(ix + 1, iy - 1, 1, 1, M); cell(ix + 1, iy + torsoH + 1, 1, 1, M); },
    brush: () => { cell(ix, iy - 2, 1, size - 2, M); cell(ix - 1, size - 4, 3, 1, B); },
    wire: () => { cell(ix, iy, 2, 1, M); cell(ix + 1, iy + 1, 1, 3, M); }, lute: () => cell(-tw / 2, legH, 3, 2, M),
    mug: () => cell(ix, iy + 1, 1, 2, PAL.amber), club: () => cell(ix, iy, 1, torsoH + 2, M),
    bomb: () => { cell(ix, iy - 1, 2, 2, '#18181c'); cell(ix + 1, iy + 1, 1, 1, PAL.lamp); },
    pick: () => { cell(ix, iy - 1, 1, torsoH + 2, M); cell(ix - 1, iy + torsoH, 3, 1, steel); }, roll: () => cell(ix, iy, 1, 3, '#d8caa0'),
    hammer: () => { cell(ix, iy - 1, 1, torsoH + 2, M); cell(ix - 1, iy + torsoH, 3, 2, steel); },
    wrench: () => { cell(ix, iy, 1, torsoH, steel); cell(ix - 1, iy + torsoH - 1, 2, 1, steel); },
    clock: () => cell(ix, iy, 2, 2, PAL.amberHi), torch: () => { cell(ix, iy, 1, 3, steel); cell(ix, iy + 3, 1, 1, PAL.lamp); },
    baton: () => { cell(ix, iy - 1, 1, torsoH + 1, '#1a1a1e'); cell(ix, iy + torsoH, 1, 1, PAL.lamp); },
  };
  if (items[I]) items[I]();
}
function drawMachine(g, kind, cx, by, p, pal) {
  const cell = (gx, gy, gw, gh, c) => { const x0 = Math.round(cx + gx * p), x1 = Math.round(cx + (gx + gw) * p), y1 = Math.round(by - gy * p), y0 = Math.round(by - (gy + gh) * p); R(g, x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0), c); };
  const B = pal.body, M = pal.mid, Rm = pal.rim, G = PAL.lamp;
  const k = {
    rat: () => { cell(-4, 1, 6, 3, B); cell(2, 2, 2, 2, M); cell(3, 3, 1, 1, G); cell(-6, 2, 2, 1, M); cell(-3, 0, 1, 1, M); cell(0, 0, 1, 1, M); cell(-1, 4, 1, 2, Rm); cell(-2, 5, 3, 1, Rm); },
    scraprat: () => { cell(-4, 1, 6, 3, M); cell(-3, 4, 2, 1, Rm); cell(0, 4, 1, 1, B); cell(2, 2, 2, 2, B); cell(3, 3, 1, 1, G); cell(-6, 1, 2, 1, M); cell(-3, 0, 1, 1, B); cell(0, 0, 1, 1, B); },
    spider: () => { cell(-3, 3, 6, 3, B); cell(-1, 6, 2, 1, M); cell(0, 4, 1, 1, G); for (let i = 0; i < 3; i++) { cell(-6 + i, 0, 1, 3 + i, M); cell(5 - i, 0, 1, 3 + i, M); cell(-6 + i, 3 + i, 3 - i, 1, M); cell(3, 3 + i, 3 - i, 1, M); } },
    xbow: () => { cell(0, 0, 1, 6, M); cell(-3, 0, 1, 3, M); cell(3, 0, 1, 3, M); cell(-3, 6, 7, 2, B); cell(-5, 8, 11, 1, Rm); cell(-5, 7, 1, 2, M); cell(5, 7, 1, 2, M); cell(1, 7, 1, 1, G); },
    golem: () => { cell(-4, 0, 3, 5, B); cell(1, 0, 3, 5, B); cell(-5, 5, 10, 7, B); cell(4, 5, 1, 7, Rm); cell(-7, 6, 2, 5, M); cell(5, 6, 2, 5, M); cell(-2, 12, 4, 3, M); cell(-1, 13, 2, 1, G); cell(-1, 8, 2, 2, G); },
    hound: () => { cell(-5, 3, 9, 3, B); cell(3, 5, 3, 3, B); cell(6, 6, 1, 1, M); cell(5, 7, 1, 1, G); cell(-5, 0, 1, 3, M); cell(-3, 0, 1, 3, M); cell(1, 0, 1, 3, M); cell(3, 0, 1, 3, M); cell(-7, 5, 2, 1, M); cell(-2, 6, 2, 1, Rm); },
    hammer: () => { cell(-3, 0, 6, 2, M); cell(-2, 2, 4, 6, B); cell(1, 3, 1, 5, Rm); cell(0, 8, 1, 3, M); cell(-2, 11, 5, 3, '#8a8e96'); cell(-1, 4, 2, 1, G); },
    mech: () => { cell(-5, 0, 3, 5, B); cell(2, 0, 3, 5, B); cell(-6, 5, 12, 7, B); cell(5, 5, 1, 7, Rm); cell(-8, 6, 2, 6, M); cell(6, 6, 2, 6, M); cell(-3, 12, 6, 2, M); cell(-2, 13, 4, 1, G); cell(-3, 7, 6, 2, mixHex(G, '#000000', 0.4)); cell(-5, 12, 1, 3, M); },
    butler: () => { cell(-2, 0, 1, 5, B); cell(1, 0, 1, 5, B); cell(-2, 5, 4, 5, B); cell(1, 5, 1, 5, Rm); cell(-3, 6, 1, 3, M); cell(2, 6, 1, 3, M); cell(3, 8, 2, 1, M); cell(-1, 10, 3, 3, M); cell(-1, 11, 1, 1, G); cell(1, 11, 1, 1, G); cell(-2, 13, 5, 1, B); cell(-1, 14, 3, 2, B); },
    furnace: () => { cell(-5, 0, 4, 4, B); cell(1, 0, 4, 4, B); cell(-6, 4, 12, 8, B); cell(5, 4, 1, 8, Rm); cell(-8, 5, 2, 6, M); cell(6, 5, 2, 6, M); cell(-3, 6, 6, 4, G); cell(-2, 7, 4, 2, PAL.amberHi); cell(-3, 12, 6, 2, M); cell(-1, 14, 2, 1, B); },
  };
  if (k[kind]) k[kind]();
}

// ---- Card icons: 12×12 bitmaps (the main game's card-face style) --------------------------
const ICONS = {
  attack: ['..........##', '.........###', '........###.', '.......###..', '..#...###...', '..##.###....', '...####.....', '....##......', '...####.....', '..##..##....', '.##.........', '##..........'],
  fire: ['.....#......', '.....##.....', '....###.....', '....####....', '...#####.#..', '..#######...', '..########..', '.####..###..', '.###....###.', '.###....###.', '..###..###..', '...######...'],
  heal: ['....####....', '....####....', '....####....', '....####....', '############', '############', '############', '############', '....####....', '....####....', '....####....', '....####....'],
  buff: ['.....##.....', '....####....', '...######...', '..########..', '.####..####.', '####.##.####', '....####....', '....####....', '....####....', '....####....', '....####....', '....####....'],
  debuff: ['....####....', '..########..', '.###....###.', '##...##...##', '#...####...#', '#...####...#', '##...##...##', '.###....###.', '..########..', '....####....', '..#..#..#...', '.#..#..#....'],
  utility: ['.########...', '.#......##..', '.#.####.###.', '.#........#.', '.#.######.#.', '.#........#.', '.#.######.#.', '.#........#.', '.#.#####..#.', '.#........#.', '.##########.', '............'],
  companion: ['..##....##..', '.####..####.', '.####..####.', '..##....##..', '............', '.####..####.', '######.#####', '######.#####', '######.#####', '............', '............', '............'],
  gear: ['....####....', '..#.####.#..', '.##########.', '..###..###..', '.###....###.', '####....####', '####....####', '.###....###.', '..###..###..', '.##########.', '..#.####.#..', '....####....'],
  fuse: ['##........##', '###......###', '.###....###.', '..###..###..', '...######...', '....####....', '....####....', '...######...', '..###..###..', '.##########.', '############', '............'],
  chain: ['.####.......', '##..##......', '#....#......', '##..####....', '.####..##...', '....#....#..', '....##..####', '......####.#', '.........#.#', '.........##.', '............', '............'],
  shield: ['..########..', '.##########.', '.##########.', '.####..####.', '.###....###.', '.####..####.', '.##########.', '..########..', '..########..', '...######...', '....####....', '.....##.....'],
};
const ICON_OF = {
  ember: 'fire', nail: 'attack', molten: 'fire', smoke: 'fire', bandage: 'heal', note: 'utility', memo: 'utility', coin: 'utility', resolve: 'buff',
  plate: 'shield', chain: 'chain', hazard: 'utility', furnace: 'fuse', cog: 'gear', pipe: 'gear', scrap: 'companion', rebuild: 'gear', map: 'utility',
  shields: 'shield', rank: 'shield', horn: 'buff', banner: 'buff', gauntlet: 'attack',
  radio: 'utility', cheer: 'utility', combo: 'utility',
  n_spark: 'fire', n_note: 'utility', n_execute: 'attack', n_cheer: 'buff', n_horn: 'buff', n_purge: 'fire', n_double: 'attack', n_hurry: 'buff',
  n_flurry: 'buff', n_hitrun: 'attack', n_charm: 'utility', n_lunch: 'heal', n_buckshot: 'attack', n_finish: 'attack', n_meddle: 'utility',
  s_strike: 'attack', s_order: 'buff', s_tag: 'utility', s_patrol: 'companion', s_oath: 'heal', s_signal: 'fuse', s_temper: 'fuse', s_cog: 'gear',
  s_salvage: 'gear', s_chase: 'attack', s_charge: 'buff', s_aid: 'heal', t_spear: 'attack', t_writ: 'buff', t_march: 'companion', t_mail: 'shield', t_assault: 'buff',
};
function drawIcon(g, rows, x, y, px, color) { g.fillStyle = color; rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') g.fillRect(x + i * px, y + j * px, px, px); }); }
const SHIELD7 = ['#######', '#.....#', '#.....#', '#.....#', '.#...#.', '..#.#..', '...#...'];

// ---- Card faces: cost, art, name, and attack/health on allies; everything else is in the detail
const PER_C = { 급함: '#e88a5a', 차분함: '#8ab8dc', 낯가림: '#b0aaa0', 도전: '#e8685a', 꼼꼼함: '#dcc46a', 친근함: '#8fc27a', 평범함: '#a39a8c' };
const KIND = { scroll: { c: PAL.gear, fill: '#111823', label: '스크롤' }, skill: { c: PAL.amber, fill: '#1e1610', label: '스킬' }, ult: { c: PAL.bloodHi, fill: '#2a0e0c', label: '혼향' } };
function shortName(name, maxW) {
  const n = name.replace(/ \(.+\)/, '');
  if (measure(n, 10) <= maxW) return n;
  const last = n.split(' ').pop();
  return measure(last, 10) <= maxW ? last : last.slice(0, 3);
}
function rivets(g, x, y, w, h) { for (const [a, b] of [[x + 1, y + 1], [x + w - 3, y + 1], [x + 1, y + h - 3], [x + w - 3, y + h - 3]]) { R(g, a, b, 2, 2, PAL.rivet); R(g, a, b, 1, 1, '#d8c8a8'); } }
function plateNum(g, x, y, v, c, base) {
  R(g, x, y, 15, 11, PAL.void); R(g, x + 1, y + 1, 13, 9, mixHex(c, '#000000', 0.65));
  text(g, String(v), x + 8, y + 1, 10, v > base ? C.green : v < base ? PAL.bloodHi : PAL.ink, 'center', true, false);
}
function costGem(g, x, y, v, cheaper) { R(g, x, y, 12, 12, PAL.void); R(g, x + 1, y + 1, 10, 10, '#18304a'); R(g, x + 1, y + 1, 10, 1, '#2e5478'); text(g, String(v), x + 6, y + 1, 10, cheaper ? C.green : PAL.ink, 'center', true, false); }
function artWindow(g, x, y, w, h) { R(g, x, y, w, h, '#0a090d'); for (let k = 0; k < 3; k++) R(g, x + 3 + k * 2, y + h - 1 - k, w - 6 - k * 4, 1, mixHex('#0a090d', PAL.lamp, 0.06 + k * 0.03)); }
function figInWindow(g, id, x, y, w, h, tribe) { // crop the feet, never the head
  const d = DEFS[id]; const tall = d && d.shape ? 16 : ((FIG[(d && d.figOf) || id] || {}).size || 14);
  const p = 2; const figH = (tall + 3) * p;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  drawFig(g, id, x + w / 2, y + h - 1 + Math.max(0, figH - h + 2), p, tribe);
  g.restore();
}
function offscreen(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; return { cv, g }; }
// one face, painted at 1:1 into its own canvas with a 1px void rim; field and hand share it
const FACES = new Map();
function paintFace(id, enh, cost, base, atk, hp, atkBase, hpBase, w, h) {
  const key = [id, enh, cost, base, atk, hp, atkBase, hpBase, w].join('|');
  if (FACES.has(key)) return FACES.get(key);
  if (FACES.size > 240) FACES.clear();
  const { cv, g } = offscreen(w + 2, h + 2); FACES.set(key, cv);
  const d = DEFS[id], kind = d.kind === 'ally' ? null : KIND[enh ? 'ult' : d.kind];
  const x = 1, y = 1, art = h - 31;
  R(g, 0, 0, w + 2, h + 2, PAL.void);
  R(g, x, y, w, h, kind ? kind.c : mixHex(TRIBE_C[d.tribe], '#000000', 0.2)); R(g, x + 1, y + 1, w - 2, h - 2, kind ? kind.fill : PAL.panel);
  rivets(g, x, y, w, h);
  artWindow(g, x + 3, y + 3, w - 6, art);
  if (d.kind === 'ally') figInWindow(g, id, x + 3, y + 3, w - 6, art, d.tribe);
  else drawIcon(g, ICONS[ICON_OF[id] || 'utility'], x + w / 2 - 12, y + 3 + Math.round((art - 24) / 2), 2, kind.c);
  costGem(g, x + 2, y + 2, cost, cost < base);
  text(g, shortName(d.name, w - 6), x + w / 2, y + art + 5, 10, PAL.ink, 'center', false, false);
  if (d.kind === 'ally') { plateNum(g, x + 2, y + h - 13, atk, PAL.amber, atkBase); plateNum(g, x + w - 17, y + h - 13, hp, PAL.bloodHi, hpBase); }
  return cv;
}
const handFace = (c, s) => { const d = DEFS[c.id], m = c.mod || { atk: 0, hp: 0 }; const hp = d.hp + m.hp + (s.P.handHp ? s.P.handHp(d) : 0); return paintFace(c.id, c.enh, costOf(s, c), c.enh ? d.eCost : d.cost, d.atk + m.atk, hp, d.atk, d.hp, HW, HH); };
const fieldFace = (a) => { const d = DEFS[a.id]; return paintFace(a.id, false, d.cost, d.cost, atkOf(a), a.hp, d.atk, a.hp < a.max ? a.hp + 1 : d.hp, FW, FH); };
const BACKS = new Map();
function cardBack(w, h) { // one back for both decks: iron frame, a riveted plate, the lamp mark
  const key = w + 'x' + h; if (BACKS.has(key)) return BACKS.get(key);
  const { cv, g } = offscreen(w + 2, h + 2); BACKS.set(key, cv);
  R(g, 0, 0, w + 2, h + 2, PAL.void); R(g, 1, 1, w, h, '#3a3036'); R(g, 2, 2, w - 2, h - 2, '#1c1620');
  for (let yy = 4; yy < h - 2; yy += 3) R(g, 3, yy, w - 4, 1, '#221a26');
  const px = Math.round(w * 0.22), py = Math.round(h * 0.28);
  R(g, px, py, w + 2 - px * 2, h + 2 - py * 2, '#2a2024'); R(g, px + 1, py + 1, w - px * 2, 1, '#4a3c40');
  const u = w >= 50 ? 2 : 1, cx = 1 + w / 2, cy = 1 + h / 2;  // the lamp: a rust stem, an amber flame
  R(g, cx - u, cy - 5 * u, 2 * u, 2 * u, PAL.rust); R(g, cx - 2 * u, cy - 3 * u, 4 * u, 4 * u, PAL.amber); R(g, cx - u, cy - 2 * u, 2 * u, 2 * u, PAL.amberHi); R(g, cx - 3 * u, cy + 2 * u, 6 * u, u, PAL.rust);
  rivets(g, 1, 1, w, h);
  return cv;
}

// ---- Motion: tweens on the fixed tick, eased, drawn in whole pixels ------------------------
let vseed = 7;
function vrng() { vseed = (Math.imul(vseed, 1664525) + 1013904223) >>> 0; return vseed / 4294967296; } // looks only, kept off the rules' rng
const ease = { out3: (k) => 1 - (1 - k) ** 3, in2: (k) => k * k, out5: (k) => 1 - (1 - k) ** 5 };
const lerp = (a, b, k) => a + (b - a) * k;
const M = { q: [], stop: 0, shake: 0, from: null, ghosts: [], bolts: [], auto: false, aim: null, aimFrom: null };
const busy = () => M.q.length > 0 || M.stop > 0;
function seq(...steps) { for (const st of steps) M.q.push({ d: 0, t: 0, ...st }); }
function resetMotion() { M.q = []; M.stop = 0; M.shake = 0; M.from = null; M.ghosts = []; M.bolts = []; M.auto = false; FXL.clear(); }
// pixelfx (vendor/pixelfx.js, MIT, Patch and Hugo Duprez): impacts, dust and bursts on their own frame
const RAMP_FX = {
  amber: ['#140c06', '#3a2410', '#6e4618', '#b07028', '#e8b46a', '#ffe0a0', '#fffbe8', '#ffffff'],
  blue: ['#060a12', '#0e1a2c', '#1a3050', '#2a4c78', '#4a78a8', '#6fa8d6', '#b8dcf4', '#ffffff'],
  blood: ['#12060a', '#3a0c12', '#6e141c', '#a8222a', '#d84a3c', '#f2907a', '#ffe0d0', '#ffffff'],
  dust: ['#14121a', '#2e2a30', '#4a4448', '#6e6660', '#a39a8c', '#d8cbb4'],
};
const FXL = (() => {
  const frame = PFX.createFrame(W, H), img = new ImageData(W, H), { cv, g } = offscreen(W, H);
  let live = [], sd = 1;
  return {
    spawn(mod, x, y, o = {}, hold = Infinity) { live.push({ fx: PFX.createFx(mod, { x: Math.round(x), y: Math.round(y), seed: sd++, ...o }), hold, age: 0 }); if (live.length > 16) live.shift(); },
    update(dt) { for (const e of live) { e.fx.update(dt); e.age += dt; if (e.age > e.hold) e.fx.stop(); } live = live.filter((e) => !e.fx.done()); },
    draw(ctx) { if (!live.length) return; PFX.clearFrame(frame); for (const e of live) e.fx.draw(frame); PFX.composite(frame, img.data, null); g.putImageData(img, 0, 0); ctx.drawImage(cv, 0, 0); },
    clear() { live = []; },
  };
})();
function footOf(o) { if (o.champ) { const r = CHAMP_R[o.side.key]; return { x: r.x + r.w / 2, y: r.y + r.h - 2 }; } const r = allyRectV(o); return r ? { x: r.x + r.w / 2, y: r.y + r.h } : null; }
/** A blow lands on o: sparks along the blow, a heavier thud for big numbers, and o is knocked back. */
function vfxHit(o, n) {
  const p = o.champ ? champCenter(o.side) : allyCenter(o); if (!p) return;
  let ang = M.aim ?? Math.PI / 2; if (o === M.aimFrom) ang += Math.PI;
  FXL.spawn(PFX.FX.hitSpark, p.x - Math.cos(ang) * 6, p.y - Math.sin(ang) * 6 + 8, { angle: ang, height: 8 });
  if (n >= 4 || o.champ) FXL.spawn(o.champ ? PFX.FX.critHit : PFX.FX.bluntHit, p.x, p.y + 10, { height: 10, ...(o.champ ? { aim: 0 } : {}) });
  o.kick = { x: Math.cos(ang) * 3, y: Math.sin(ang) * 3, t: 0.16 };
}
function vfxOn(kind, o) {
  const f = footOf(o); if (!f) return;
  if (kind === 'heal') FXL.spawn(PFX.FX.blessing, f.x, f.y, {}, 0.6);
  if (kind === 'buff') FXL.spawn(PFX.FX.sunburst, f.x, f.y - (o.champ ? 40 : 30), { palette: RAMP_FX.amber, rays: 6 }, 0.3);
}
// the ally's drawn rectangle: it slides to its slot, carries its lunge and its knock-back
function allyRectV(a) {
  const s = a.side, i = s.field.indexOf(a); if (i < 0) return null;
  const r = fieldRect(s.key, i, s.field.length);
  if (a.vx === undefined) a.vx = r.x;
  const k = a.kick ? Math.sin((a.kick.t / 0.16) * Math.PI) : 0;
  return { x: Math.round(a.vx + (a.off ? a.off.x : 0) + (a.kick ? a.kick.x * k : 0)), y: Math.round(r.y + (a.off ? a.off.y : 0) + (a.kick ? a.kick.y * k : 0)), w: FW, h: FH };
}
/** Leaves a picture of a removed ally behind: it shatters, or slides into a fusion. */
function ghostOf(a, kind = 'shatter', to = null) {
  const r = allyRectV(a); if (!r) return;
  M.ghosts.push({ kind, cv: fieldFace(a), x: r.x, y: r.y, to, t: 0, bits: null });
}
function updateGhosts(dt) {
  for (const gh of M.ghosts) {
    gh.t += dt;
    if (gh.kind === 'shatter' && gh.t >= 0.16 && !gh.bits) { // break into 5px chunks that fly off and fall
      gh.bits = []; SFX.crumble();
      for (let sy = 0; sy < FH + 2; sy += 5) for (let sx = 0; sx < FW + 2; sx += 5) {
        const fx = (sx - FW / 2) / FW;
        gh.bits.push({ sx, sy, x: gh.x - 1 + sx, y: gh.y - 1 + sy, vx: fx * 90 + (vrng() - 0.5) * 50, vy: -30 - vrng() * 80 + (sy - FH / 2) * 0.4, life: 0.45 + vrng() * 0.4, age: 0 });
      }
    }
    if (gh.bits) for (const b of gh.bits) { b.age += dt; b.vy += 420 * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
  }
  M.ghosts = M.ghosts.filter((gh) => gh.kind === 'merge' ? gh.t < 0.26 : !(gh.bits && gh.bits.every((b) => b.age >= b.life)));
}
function drawGhosts(g) {
  for (const gh of M.ghosts) {
    if (gh.kind === 'merge') {
      const e = ease.in2(Math.min(1, gh.t / 0.26));
      g.globalAlpha = 1 - e * 0.6; g.drawImage(gh.cv, Math.round(lerp(gh.x, gh.to.x, e)) - 1, Math.round(lerp(gh.y, gh.to.y, e)) - 1); g.globalAlpha = 1;
      continue;
    }
    if (!gh.bits) { // the blow lands: two white frames, then the card darkens before it breaks
      g.drawImage(gh.cv, gh.x - 1, gh.y - 1);
      R(g, gh.x - 1, gh.y - 1, FW + 2, FH + 2, gh.t < 0.05 ? 'rgba(255,244,228,0.85)' : `rgba(5,5,7,${Math.min(0.55, (gh.t - 0.05) * 4).toFixed(2)})`);
      continue;
    }
    for (const b of gh.bits) {
      if (b.age >= b.life) continue;
      const k = b.age / b.life; g.globalAlpha = k < 0.55 ? 1 : k < 0.8 ? 0.6 : 0.3;
      g.drawImage(gh.cv, b.sx, b.sy, 5, 5, Math.round(b.x), Math.round(b.y), 5, 5);
    }
    g.globalAlpha = 1;
  }
}
// a spell's bolt: a hot head and a trail that thins and darkens behind it
function drawBolts(g) {
  for (const b of M.bolts) {
    b.trail.forEach((p, i) => { const k = i / b.trail.length, sz = k < 0.4 ? 2 : 1; if (k < 0.6 || i % 2 === 0) R(g, Math.round(p.x) - (sz >> 1), Math.round(p.y) - (sz >> 1), sz, sz, b.col[k < 0.4 ? 1 : 2]); });
    R(g, Math.round(b.x) - 2, Math.round(b.y) - 1, 4, 2, b.col[1]); R(g, Math.round(b.x) - 1, Math.round(b.y) - 2, 2, 4, b.col[1]); R(g, Math.round(b.x) - 1, Math.round(b.y) - 1, 2, 2, b.col[0]);
  }
}
const FIRE = new Set(['ember', 'molten', 'smoke']);
/** Plays a card with its motion: allies fly to their slot and land; spells come to the middle, flare, and act. */
function doPlay(s, c, t) {
  if (!canPlay(s, c) || c.casting) { SFX.bad(); return false; }
  const d = DEFS[c.id], mine = s.key === 'me';
  c.casting = true; ui.focus = null; ui.sel = null;
  const P0 = { x: c.vx ?? DECK[s.key].x, y: c.vy ?? DECK[s.key].y, a: c.va || 0, s: mine ? (c.vs || 1) : BW / HW };
  c.cast = { x: P0.x, y: P0.y, a: P0.a, s: P0.s, flip: mine ? 1 : 0, fade: 0 };
  const go = () => { c.casting = false; if (!playCard(s, c, t)) M.from = null; };
  if (d.kind === 'ally') {
    const r = fieldRect(s.key, s.field.length, s.field.length + 1), dx = r.x + r.w / 2, dy = r.y + r.h / 2;
    seq({ d: 0.3, start: () => SFX.flick(), tick: (k) => { const e = ease.out3(k); Object.assign(c.cast, { x: lerp(P0.x, dx, e), y: lerp(P0.y, dy, e) - Math.sin(k * Math.PI) * 16, a: lerp(P0.a, 0, e), s: lerp(P0.s, FW / HW, e), flip: mine ? 1 : Math.min(1, k * 1.8) }); } },
      { start: () => { M.from = { x: dx, y: dy }; go(); } }, { d: 0.2 });
    return true;
  }
  const at = { x: 320, y: 162 }, kc = c.enh ? 'blood' : d.kind === 'scroll' ? 'blue' : 'amber';
  const t0 = Array.isArray(t) ? t.find((x) => x.side && x.side !== s) || t[0] : t;
  const hostile = !!(t0 && t0.side && t0.side !== s);
  seq({ d: 0.26, start: () => SFX.flick(), tick: (k) => { const e = ease.out3(k); Object.assign(c.cast, { x: lerp(P0.x, at.x, e), y: lerp(P0.y, at.y, e) - Math.sin(k * Math.PI) * 10, a: lerp(P0.a, 0, e), s: lerp(P0.s, 1.25, e), flip: mine ? 1 : Math.min(1, k * 1.8) }); } },
    { d: 0.34, start: () => { FXL.spawn(PFX.FX.manaBurst, at.x, at.y + 30, { palette: RAMP_FX[kc] }); SFX.cast(); }, tick: (k) => { c.cast.s = lerp(1.25, 1.2, ease.out3(k)); } },
    { d: 0.16, tick: (k) => { c.cast.fade = k; } });
  if (hostile) {
    const p1 = t0.champ ? champCenter(t0.side) : allyCenter(t0), L = Math.hypot(p1.x - at.x, p1.y - at.y);
    const col = FIRE.has(c.id) ? ['#fff3d0', '#ffb347', '#c0392b'] : kc === 'blue' ? ['#e8f6ff', '#6fa8d6', '#2a4c78'] : kc === 'blood' ? ['#ffe0d0', '#e5533f', '#6e141c'] : ['#fffbe8', '#e8b46a', '#6e4618'];
    const b = { x: at.x, y: at.y, col, trail: [] };
    seq({ d: Math.min(0.3, Math.max(0.16, L / 480)), start: () => { M.bolts.push(b); SFX.whoosh(); }, tick: (k) => {
      const q = allyCenter(t0) || p1, e = ease.in2(k), bend = Math.sin(k * Math.PI) * Math.min(24, L * 0.15);
      const nx = -(q.y - at.y) / (L || 1), ny = (q.x - at.x) / (L || 1);
      b.trail.unshift({ x: b.x, y: b.y }); if (b.trail.length > 10) b.trail.pop();
      b.x = lerp(at.x, q.x, e) + nx * bend; b.y = lerp(at.y, q.y, e) + ny * bend;
    }, end: () => { M.bolts = M.bolts.filter((o) => o !== b); M.aim = Math.atan2(b.y - at.y, b.x - at.x); go(); M.aim = null; } });
  } else seq({ start: go });
  seq({ d: 0.22 });
  return true;
}
/** An ally strikes: a short pull back, a fast lunge, the hit with a held frame, and the way home. */
function doAttack(a, t) {
  if (!attackTargets(a).includes(t)) return false;
  const c0 = allyCenter(a), c1 = t.champ ? champCenter(t.side) : allyCenter(t);
  const dx = c1.x - c0.x, dy = c1.y - c0.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, reach = Math.max(0, L - (t.champ ? 34 : 44));
  ui.sel = null; ui.focus = null;
  seq({ d: 0.1, start: () => SFX.swing(), tick: (k) => { const e = ease.out3(k); a.off = { x: -ux * 5 * e, y: -uy * 5 * e }; } },
    { d: 0.1, tick: (k) => { const e = ease.in2(k); a.off = { x: lerp(-ux * 5, ux * reach, e), y: lerp(-uy * 5, uy * reach, e) }; } },
    { start: () => { const n = atkOf(a); M.aim = Math.atan2(uy, ux); M.aimFrom = a; attack(a, t); M.aim = null; M.aimFrom = null; M.stop = n >= 4 ? 0.1 : 0.06; M.shake = Math.min(4, 1 + n * 0.5); } },
    { d: 0.24, tick: (k) => { const e = ease.out3(k); a.off = { x: ux * reach * (1 - e), y: uy * reach * (1 - e) }; }, end: () => { a.off = null; } },
    { d: 0.08 });
  return true;
}
function updateHand(s, dt) {
  const list = s.hand.filter((c) => !c.casting), n = list.length, k = 1 - Math.exp(-dt * 14), mine = s.key === 'me';
  let fresh = 0;
  list.forEach((c, i) => {
    const P = mine ? handPose(i, n) : foePose(i, n), up = mine && ui.focus && ui.focus.card === c;
    const tx = P.x, ty = P.y - (up ? 30 : 0), ta = up ? 0 : P.ang;
    if (c.vx === undefined) { // a new card comes off the pile (or out of the champion, for 혼향)
      const src = c.src === 'champ' ? champCenter(s) : mine ? { x: DECK.me.x + HW / 2 + 1, y: DECK.me.y + HH / 2 + 1 } : { x: DECK.foe.x + BW / 2 + 1, y: DECK.foe.y + BH / 2 + 1 };
      c.vx = src.x; c.vy = src.y; c.va = 0; c.vs = 1; c.flip = 0;
      c.fly = { t: -0.12 * fresh++, d: 0.44, x0: src.x, y0: src.y, s0: c.vs };
    }
    if (c.fly) {
      const f = c.fly; f.t += dt; const q = Math.max(0, Math.min(1, f.t / f.d)), e = ease.out3(q);
      if (f.t >= 0 && !f.snd) { f.snd = true; SFX.draw(); }
      c.vx = lerp(f.x0, tx, e); c.vy = lerp(f.y0, ty, e) - Math.sin(q * Math.PI) * (mine ? 22 : 8); c.va = q > 0 ? lerp(mine ? -0.35 : 0.2, ta, e) : 0;
      c.vs = lerp(f.s0, 1, e); c.flip = mine ? Math.min(1, q * 1.6) : 0;
      if (q >= 1) c.fly = null;
    } else { c.vx += (tx - c.vx) * k; c.vy += (ty - c.vy) * k; c.va += (ta - c.va) * k; c.vs += (1 - c.vs) * k; c.flip = mine ? 1 : 0; }
  });
}
function updateMotion(dt) {
  dt *= tune.anim_speed;
  if (M.shake > 0) M.shake = Math.max(0, M.shake - dt * 18);
  if (M.stop > 0) { M.stop -= dt; return; }                    // the held frame: everything waits
  while (M.q.length) {
    const st = M.q[0];
    if (!st.began) { st.began = true; if (st.start) st.start(); if (M.stop > 0) return; }
    st.t += dt; dt = 0;
    const k = st.d ? Math.min(1, st.t / st.d) : 1;
    if (st.tick) st.tick(k);
    if (k < 1) break;
    if (st.end) st.end(); M.q.shift();
  }
  const step = STEP * tune.anim_speed;
  for (const s of [state.me, state.foe]) {
    updateHand(s, step);
    if (s.champ.shake > 0) s.champ.shake -= step;
    s.field.forEach((a, i) => {
      const r = fieldRect(s.key, i, s.field.length);
      if (a.vx === undefined) a.vx = r.x;
      a.vx += (r.x - a.vx) * (1 - Math.exp(-step * 16));
      if (a.flash > 0) a.flash -= step;
      if (a.kick && (a.kick.t -= step) <= 0) a.kick = null;
      const was = a.enter; a.enter += step;
      if (was < 0 && a.enter >= 0 || (was === 0 && !a.landed)) { a.landed = true; const f = footOf(a); FXL.spawn(PFX.FX.poof, f.x, f.y + 2, { palette: RAMP_FX.dust, stars: [PAL.amber, PAL.amberHi, '#fff3d0'] }); SFX.land(); M.shake = Math.max(M.shake, 1.2); }
    });
  }
  updateGhosts(step);
  FXL.update(step);
  for (const f of state.fx) f.age += step;
  state.fx = state.fx.filter((f) => f.age < 1.1);
}

// ---- Drawing the cards in play -------------------------------------------------------------
function drawCardAt(g, cv, x, y, ang, sx, sy, alpha = 1) { // cv centred on x, y
  if (sx <= 0.02) return;
  g.save(); g.translate(Math.round(x), Math.round(y)); if (ang) g.rotate(ang); g.scale(sx, sy); g.globalAlpha = alpha;
  g.drawImage(cv, -cv.width / 2, -cv.height / 2); g.restore();
}
function dither(g, cv, x, y, k) { // the card dissolves in a 4×4 order, whole pixels at a time
  const { cv: o, g: og } = offscreen(cv.width, cv.height); og.drawImage(cv, 0, 0);
  og.globalCompositeOperation = 'destination-out'; og.fillStyle = '#000';
  for (let yy = 0; yy < cv.height; yy++) for (let xx = 0; xx < cv.width; xx++) if (bayer(xx, yy) < k) og.fillRect(xx, yy, 1, 1);
  return o;
}
function drawMyHand(g) {
  const me = state.me, list = me.hand.filter((c) => !c.casting), top = ui.focus && ui.focus.card, handTgt = targetSet();
  for (const c of [...list.filter((c) => c !== top), ...list.filter((c) => c === top)]) {
    if (c.vx === undefined) continue;
    const fl = Math.abs(Math.cos((1 - (c.flip ?? 1)) * Math.PI));
    const face = (c.flip ?? 1) >= 0.5 ? handFace(c, me) : null;
    if (!face) { drawCardAt(g, cardBack(HW, HH), c.vx, c.vy, c.va, fl * c.vs, c.vs); continue; }
    drawCardAt(g, face, c.vx, c.vy, c.va, fl * c.vs, c.vs);
    if (c.fly) continue;
    g.save(); g.translate(Math.round(c.vx), Math.round(c.vy)); g.rotate(c.va);
    if (!canPlay(me, c)) { g.globalAlpha = 0.5; g.fillStyle = PAL.void; g.fillRect(-HW / 2, -HH / 2, HW, HH); g.globalAlpha = 1; }
    else if (!busy()) { g.fillStyle = C.green; g.fillRect(-HW / 2 + 4, -HH / 2 - 3, HW - 8, 2); }
    if (c === top || (ui.sel && (ui.sel.picks || []).includes(c))) { g.strokeStyle = PAL.amberHi; g.lineWidth = 1; g.strokeRect(-HW / 2 - 1.5, -HH / 2 - 1.5, HW + 3, HH + 3); }
    if (handTgt.has(c)) corners(g, -HW / 2 - 3, -HH / 2 - 3, HW + 6, HH + 6, PAL.bloodHi); // a hand card this pick can name
    g.restore();
  }
}
function drawFoeHand(g) {
  for (const c of state.foe.hand) if (!c.casting && c.vx !== undefined) drawCardAt(g, cardBack(BW, BH), c.vx, c.vy, c.va, c.vs, c.vs);
}
function drawCasts(g) {
  for (const s of [state.foe, state.me]) for (const c of s.hand) {
    if (!c.casting || !c.cast) continue;
    const k = c.cast, fl = Math.abs(Math.cos((1 - k.flip) * Math.PI));
    if (k.flip < 0.5) { drawCardAt(g, cardBack(HW, HH), k.x, k.y, k.a, fl * k.s, k.s); continue; }
    let face = handFace(c, s); if (k.fade > 0) face = dither(g, face, 0, 0, k.fade);
    drawCardAt(g, face, k.x, k.y, k.a, fl * k.s, k.s);
  }
}
function drawDeck(g, s) {
  const n = s.deck.length; if (!n) return;
  const p = DECK[s.key], mine = s.key === 'me', layers = Math.min(3, Math.ceil(n / 12));
  for (let i = layers - 1; i >= 0; i--) g.drawImage(mine ? cardBack(HW, HH) : cardBack(BW, BH), p.x - i, p.y - i);
}
function drawSlots(g) {
  for (const key of ['foe', 'me']) for (let i = 0; i < tune.field_slots; i++) {
    const r = fieldRect(key, i, tune.field_slots);
    R(g, r.x, r.y + r.h - 6, r.w, 6, 'rgba(8,8,10,0.55)'); R(g, r.x + 2, r.y + r.h - 5, r.w - 4, 1, 'rgba(92,92,106,0.35)');
  }
}
function drawAlly(g, a, mode) {
  const r = allyRectV(a); if (!r) return;
  if (a.enter < 0) return;                                    // a fusion result waits for its materials
  const face = fieldFace(a), cx = r.x + r.w / 2, foot = r.y + r.h;
  R(g, r.x + 2, foot, r.w - 4, 2, 'rgba(0,0,0,0.5)');          // contact shadow
  if (!a.from && a.enter < 0.22) { // tokens and fusions rise out of the floor, row by row
    const k = ease.out3(a.enter / 0.22), rows = Math.round((FH + 2) * k);
    g.drawImage(face, 0, FH + 2 - rows, FW + 2, rows, r.x - 1, foot + 1 - rows, FW + 2, rows);
  } else {
    const land = a.from && a.enter < 0.16 ? Math.sin((a.enter / 0.16) * Math.PI) : 0; // the landing squash
    drawCardAt(g, face, cx, foot - (FH + 2) / 2 * (1 - land * 0.07) + 1, 0, 1 + land * 0.06, 1 - land * 0.07);
  }
  if (a.flash > 0) R(g, r.x, r.y, r.w, r.h, 'rgba(255,244,228,0.7)');
  if (a.frozen) for (let yy = 0; yy < r.h; yy += 2) R(g, r.x + ((yy / 2) % 2), r.y + yy, r.w, 1, 'rgba(111,168,214,0.3)');
  if (a.side.key === 'me' && state.active === 'me' && !busy() && attackTargets(a).length) R(g, r.x, r.y - 3, r.w, 2, C.green);
  if (mode === 'sel') { g.strokeStyle = PAL.amberHi; g.lineWidth = 1; g.strokeRect(r.x - 2.5, r.y - 2.5, r.w + 5, r.h + 5); }
  if (mode === 'tgt') corners(g, r.x - 3, r.y - 3, r.w + 6, r.h + 6, PAL.bloodHi);
}
function corners(g, x, y, w, h, c) { for (const [a, b, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) { R(g, sx > 0 ? a : a - 6, sy > 0 ? b : b - 2, 6, 2, c); R(g, sx > 0 ? a : a - 2, sy > 0 ? b : b - 6, 2, 6, c); } }
function kwOn(a, k) {
  const s = a.side;
  switch (k) {
    case '광폭': return rage(s); case '가속': return accel(s); case '불굴': return unyield(s); case '향기': return scent(s);
    case '동기화': return sync(s); case '신사': return alone(a); case '융합': return true;
    case '악당': { const v = DEFS[a.id].villain || []; return v.some(([n]) => a.vt.has(n)); }
  }
  return false;
}
function drawFloats(g) { // numbers jump up fast, hold, and fade in two steps; the first two frames are white
  for (const f of state.fx) {
    const y = f.y - Math.round(12 * ease.out3(Math.min(1, f.age / 0.3)));
    g.globalAlpha = f.age < 0.8 ? 1 : 0.5;
    text(g, f.t, f.x, y, 12, f.age < 0.05 ? '#ffffff' : f.c, 'center', true);
  }
  g.globalAlpha = 1;
}

// ---- Champions, their plates, the round button and the wills ------------------------------------
function gem(g, x, y, c) { R(g, x + 1, y, 3, 5, c); R(g, x, y + 1, 5, 3, c); }
function willArc(g, s, lower) { // the gems follow the button's ring: mine under it, 터퀸 경's over it
  const n = tune.will_max;
  for (let i = 0; i < n; i++) {
    const k = n > 1 ? i / (n - 1) : 0.5, a = lower ? Math.PI * (0.97 - 0.42 * k) : -Math.PI * (0.97 - 0.42 * k); // left of the edge only
    const x = Math.round(END.x + Math.cos(a) * END.ring) - 2, y = Math.round(END.y + Math.sin(a) * END.ring) - 2;
    const on = i < s.will, have = i < s.maxWill;
    R(g, x - 1, y - 1, 7, 7, PAL.void);
    gem(g, x, y, on ? (lower ? PAL.gear : '#c87a6a') : have ? '#24364a' : '#17161c');
    if (on) R(g, x + 1, y + 1, 1, 1, '#e8f4ff');
  }
  const ly = lower ? END.y + END.ring + 6 : END.y - END.ring - 16;
  text(g, `${s.will}/${s.maxWill}`, RIGHT - 4, ly, 10, lower ? PAL.gear : '#c87a6a', 'right');
}
function disc(g, cx, cy, r, c) { for (let dy = -r; dy <= r; dy++) { const w = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.6)); R(g, cx - w, cy + dy, w * 2 + 1, 1, c); } }
function drawEnd(g) {
  const mine = state.active === 'me' && !state.over && !busy() && !M.auto && state.phase === 'duel';
  const down = mine && mouse.isDown && onEnd(mouse), cy = END.y + (down ? 1 : 0);
  // a faint ring the gems sit on
  for (let i = 16; i <= 48; i += 2) { const a = i / 64 * Math.PI * 2; R(g, Math.round(END.x + Math.cos(a) * END.ring), Math.round(END.y + Math.sin(a) * END.ring), 1, 1, 'rgba(120,110,100,0.35)'); }
  disc(g, END.x, END.y + 2, END.r + 1, 'rgba(0,0,0,0.5)');
  disc(g, END.x, cy, END.r + 1, PAL.void);
  disc(g, END.x, cy, END.r, mine ? (down ? '#c9944f' : PAL.amber) : PAL.panel);
  disc(g, END.x, cy - 1, END.r - 3, mine ? (down ? '#b5833f' : '#d9a560') : PAL.surface);
  R(g, END.x - 8, cy - END.r + 2, 16, 1, mine ? PAL.amberHi : PAL.lineHi);
  for (const a of [0.75, 1.25]) { const x = Math.round(END.x + Math.cos(a * Math.PI) * (END.r - 2)) - 1, y = Math.round(cy + Math.sin(a * Math.PI) * (END.r - 2)) - 1; R(g, x, y, 2, 2, PAL.rivet); }
  const tc = mine ? PAL.onAccent : PAL.inkFaint, tx = END.x - Math.round(END.r * 0.5);
  text(g, state.active === 'me' ? '턴' : '상대', tx, cy - 13, 12, tc, 'center', true, false);
  text(g, state.active === 'me' ? '종료' : '턴', tx, cy + 1, 12, tc, 'center', true, false);
  willArc(g, state.me, true); willArc(g, state.foe, false);
}
const SPR = new Map();
/** The champion as the main game draws them (src/art/silhouettes.js), or a code figure. */
function drawChampFig(g, s, cx, foot) {
  const lk = s.look;
  if (lk.sil) {
    const key = JSON.stringify(lk.sil) + (lk.rim || '');
    let spr = SPR.get(key); if (!spr) { spr = silhouetteSprite(lk.sil, lk.rim || PAL.amber); SPR.set(key, spr); }
    const k = Math.min(1, (s.key === 'foe' ? 64 : 100) / spr.height), w = Math.round(spr.width * k), h = Math.round(spr.height * k);
    g.save(); g.imageSmoothingEnabled = false; g.drawImage(spr, Math.round(cx - w / 2), Math.round(foot - h), w, h); g.restore();
    return;
  }
  drawFig(g, lk.fig || 'arthur', cx, foot, s.key === 'foe' ? 2 : 3, lk.tribe || '중립');
}
function plateBox(g, r) { R(g, r.x - 1, r.y - 1, r.w + 2, r.h + 2, PAL.void); R(g, r.x, r.y, r.w, r.h, PAL.surface); R(g, r.x, r.y, r.w, 1, PAL.lineHi); rivets(g, r.x, r.y, r.w, r.h); }
function drawChamps(g) {
  const tg = targetSet();
  for (const s of [state.foe, state.me]) {
    const r = CHAMP_R[s.key], cx = r.x + r.w / 2, sh = s.champ.shake > 0 ? (Math.floor(state.t * 30) % 2 ? 2 : -2) : 0;
    if (s.key === 'me') R(g, cx - 24, r.y + r.h - 3, 48, 3, 'rgba(0,0,0,0.5)');
    drawChampFig(g, s, cx + sh, r.y + r.h - (s.key === 'me' ? 4 : 2));
    if (tg.has(s.champ)) corners(g, r.x - 2, r.y - 2, r.w + 4, r.h + 4, PAL.bloodHi);
    if (state.active === s.key) R(g, cx - 10, r.y - 4, 20, 2, PAL.amber);
    if (ui.press && ui.press.champ === s.champ && ui.press.held > 0.25) { // the long-press ring fills
      const k = Math.min(1, ui.press.held / 1.5), n = 24;
      for (let i = 0; i < Math.round(n * k); i++) { const a = -Math.PI / 2 + i / n * Math.PI * 2; R(g, cx + Math.cos(a) * (r.w / 2 + 6) - 1, r.y + r.h / 2 + Math.sin(a) * (r.h / 2 + 6) - 1, 2, 2, PAL.amberHi); }
    }
    const ny = s.key === 'me' ? r.y + 52 : r.y + 26, dx = s.key === 'me' ? 24 : 18;  // the name left of the figure, the health right of it
    text(g, s.name, cx - dx, ny + 1, 10, PAL.inkDim, 'right');
    text(g, String(Math.max(0, s.champ.hp)), cx + dx, ny, 12, rage(s) ? PAL.bloodHi : '#ff9a8a', 'left', true);
  }
}
function button(g, r, label, on, primary, key) {
  R(g, r.x - 1, r.y - 1, r.w + 2, r.h + 2, PAL.void);
  const pressedNow = mouse.isDown && inside(mouse, r) && on;
  R(g, r.x, r.y, r.w, r.h, !on ? PAL.panel : primary ? (pressedNow ? '#c9944f' : PAL.amber) : (pressedNow ? PAL.line : PAL.panelHi));
  if (on && !primary) R(g, r.x, r.y, r.w, 1, PAL.lineHi);
  const tc = !on ? PAL.inkOff : primary ? PAL.onAccent : PAL.ink;
  const size = r.h >= 22 ? 12 : 10;
  text(g, label, r.x + (key ? 6 : r.w / 2), r.y + Math.round((r.h - size) / 2), size, tc, key ? 'left' : 'center', primary, false);
  if (key) { const kw = measure(key, 10) + 6; R(g, r.x + r.w - kw - 3, r.y + 3, kw, r.h - 6, on ? PAL.line : '#16141a'); text(g, key, r.x + r.w - kw / 2 - 3, r.y + Math.round((r.h - 10) / 2), 10, on ? PAL.inkDim : PAL.inkOff, 'center', false, false); }
}

// ---- Rich text: terms (성격, 키워드, 혼향) show in blue and open a small tip -------------------------
const TERM_C = '#8cc4f0';
function termText(k) {
  if (PERSONALITY[k]) return `성격 · ${PERSONALITY[k]}`;
  if (KEYWORDS[k]) return `${['융합', '신사', '악당', '수호', '도박꾼', '반격'].includes(k) ? '키워드' : '조건'} · ${KEYWORDS[k]}`;
  if (k === '혼향') return `스킬 하나를 강화판으로 바꾼다 · 내 ${tune.honhyang_turn}턴부터, 판마다 ${tune.honhyang_uses}번`;
  return '';
}
let TERMS = null;
function termList() { return TERMS || (TERMS = [...Object.keys(PERSONALITY), ...Object.keys(KEYWORDS), '혼향'].sort((a, b) => b.length - a.length)); }
function richLine(g, s, x, y, size, color, bold, hits) { // draws one line; terms are blue and recorded for taps
  const segs = []; let i = 0, plain = '';
  while (i < s.length) {
    const k = termList().find((t) => s.startsWith(t, i));
    if (k) { if (plain) segs.push([plain, false]); plain = ''; segs.push([k, true]); i += k.length; } else plain += s[i++];
  }
  if (plain) segs.push([plain, false]);
  let cx = x;
  for (const [t, term] of segs) {
    text(g, t, cx, y, size, term ? TERM_C : color, 'left', bold);
    const w = measure(t, size, bold);
    if (term) { R(g, cx, y + size + 1, w, 1, 'rgba(140,196,240,0.45)'); if (hits) hits.push({ x: cx - 2, y: y - 2, w: w + 4, h: size + 6, k: t }); }
    cx += w;
  }
}
function drawTip(g) {
  const tp = ui.tip; if (!tp) return;
  const body = wrap(termText(tp.k), 150, 10), w = 162, h = 22 + body.length * 12;
  const x = Math.max(LEFT + 4, Math.min(RIGHT - w - 4, tp.x - w / 2)), y = tp.y + 14 + h < H ? tp.y + 14 : tp.y - h - 4;
  R(g, x - 1, y - 1, w + 2, h + 2, PAL.void); R(g, x, y, w, h, '#14202c'); R(g, x, y, w, 1, TERM_C);
  text(g, tp.k, x + 6, y + 5, 12, TERM_C, 'left', true);
  body.forEach((l, i) => text(g, l, x + 6, y + 20 + i * 12, 10, PAL.ink, 'left'));
}

// ---- Detail: a short card top left; tap it for the full card ---------------------------------------
function focusDef(f) { return DEFS[(f.card || f.ally).id]; }
function metaLine(f) {
  const c = f.card, a = f.ally, d = focusDef(f);
  if (d.kind === 'ally') return { t: `${d.tribe} · 비용 ${c ? costOf(state.me, c) : d.cost} · ${a ? `${atkOf(a)}/${a.hp}` : `${d.atk}/${d.hp}`}`, c: PAL.inkFaint };
  const kind = KIND[c && c.enh ? 'ult' : d.kind]; return { t: `${kind.label} · 비용 ${c ? costOf(state.me, c) : d.cost}`, c: kind.c };
}
const persOf = (f, d) => { const o = f.ally || d; return [o.per, ...(o.pers || []), ...(o.tpers || [])].filter((p, i, a) => p && a.indexOf(p) === i); };
function termsOf(f) { const d = focusDef(f); return [...(d.kind === 'ally' ? persOf(f, d) : []), ...d.kws, ...((f.ally && f.ally.kwx) || []), ...(d.kind === 'skill' && !(f.card && f.card.enh) ? ['혼향'] : [])]; }
function effectOf(f) { const d = focusDef(f); return (f.card && f.card.enh ? d.eText : d.text) || ''; }
function liveFocus() {
  const f = ui.focus; if (!f || !(f.card || f.ally)) return null;
  if (f.ally && !f.ally.side.field.includes(f.ally)) { ui.focus = null; return null; }
  if (f.card && (!state.me.hand.includes(f.card) || f.card.casting)) { ui.focus = null; return null; }
  return f;
}
function drawDetail(g) {
  ui.detailRect = null; const f = liveFocus(); if (!f || ui.big) return;
  const d = focusDef(f), eff = wrap(effectOf(f), DETAIL.w - 12, 10), more = eff.length > 2;
  const h = 6 + 15 + 13 + 13 + Math.min(2, eff.length) * 12 + 4, r = { x: DETAIL.x, y: DETAIL.y, w: DETAIL.w, h };
  plateBox(g, r); ui.detailRect = r;
  let y = r.y + 5;
  text(g, shortName(d.name, r.w - 22), r.x + 6, y, 12, PAL.ink, 'left', true);
  R(g, r.x + r.w - 12, y + 2, 7, 7, PAL.void); R(g, r.x + r.w - 11, y + 5, 5, 1, PAL.amber); R(g, r.x + r.w - 9, y + 3, 1, 5, PAL.amber); // "+": more
  y += 15; const m = metaLine(f); text(g, m.t, r.x + 6, y, 10, m.c, 'left');
  y += 13; richLine(g, termsOf(f).join(' · '), r.x + 6, y, 10, PAL.inkDim, false, ui.terms);
  y += 13; eff.slice(0, 2).forEach((l, i) => text(g, i === 1 && more ? l.slice(0, Math.max(1, l.length - 2)) + '…' : l, r.x + 6, y + i * 12, 10, PAL.ink, 'left'));
}
function bigBox(lines) { const h = 16 + lines.reduce((n, l) => n + (l.size === 12 ? 18 : 14), 0); return { x: 140, y: Math.max(8, Math.round(176 - h / 2)), w: 360, h }; }
function drawLines(g, box, lines) {
  plateBox(g, box); let y = box.y + 8;
  for (const l of lines) { richLine(g, l.t, box.x + 10, y, l.size, l.c, l.size === 12, ui.terms); y += l.size === 12 ? 18 : 14; }
}
function pushWrapped(out, t, c = PAL.inkDim, size = 10) { if (t) wrap(t, 336, size).forEach((x) => out.push({ t: x, c, size })); }
function drawBig(g) {
  const f = ui.big; if (!f) return;
  if (!liveFocus() || ui.focus !== f) { ui.big = null; return; }
  const d = focusDef(f), lines = [];
  pushWrapped(lines, d.name, PAL.ink, 12);
  const m = metaLine(f); pushWrapped(lines, m.t, m.c);
  if (d.kind === 'ally') pushWrapped(lines, `성격 ${persOf(f, d).join(' · ')}`, PAL.inkDim);
  if (d.kws.length) pushWrapped(lines, `키워드 ${d.kws.join(' · ')}`, PAL.inkDim);
  pushWrapped(lines, effectOf(f), PAL.ink);
  if (d.kind === 'skill' && !(f.card && f.card.enh)) pushWrapped(lines, `혼향 ${d.eText}`, PAL.bloodHi);
  full(g, PAL.scrim); ui.bigRect = bigBox(lines); drawLines(g, ui.bigRect, lines);
}
function drawChampInfo(g) {
  const s = ui.info; if (!s) return;
  full(g, PAL.scrim);
  const inf = s.info, lines = [];
  pushWrapped(lines, `${s.name}${inf.title ? ` — ${inf.title}` : ''}`, PAL.ink, 12);
  pushWrapped(lines, `체력 ${Math.max(0, s.champ.hp)}/${s.champ.max} · 의지 ${s.will}/${s.maxWill} · 덱 ${s.deck.length} · 혼향 ${tune.honhyang_uses - s.hhUsed}/${tune.honhyang_uses}`, PAL.inkFaint);
  if (inf.passive) pushWrapped(lines, `패시브 ${inf.passive}`, PAL.amber);
  if (inf.rule) pushWrapped(lines, `덱 규칙 ${inf.rule}`, PAL.inkDim);
  const on = [['광폭', rage(s)], ['가속', accel(s)], ['불굴', unyield(s)], ['향기', scent(s)], ['동기화', sync(s)]].filter(([, v]) => v).map(([k]) => k);
  pushWrapped(lines, `켜진 조건 ${on.length ? on.join(' · ') : '없음'} · 제거 ${state.removed}`, C.violet);
  pushWrapped(lines, '챔피언 스킬', PAL.ink, 12);
  for (const id of new Set(s.skills)) { const d = DEFS[id]; pushWrapped(lines, `${s.enh.has(id) ? '[강화] ' : ''}${d.name} (${d.cost}) ${d.text}`, PAL.ink); pushWrapped(lines, `  혼향 ${d.eText}`, PAL.bloodHi); }
  ui.infoRect = bigBox(lines); drawLines(g, ui.infoRect, lines);
}

// ---- The board ----------------------------------------------------------------------------------
function targetSet() {
  const set = new Set();
  if (!ui.sel || !state.me) return set;
  if (ui.sel.card) { const st = stepsOf(ui.sel.card)[(ui.sel.picks || []).length]; if (st) targetsFor(state.me, st, ui.sel.card, ui.sel.picks || []).forEach((t) => set.add(t)); }
  if (ui.sel.ally) attackTargets(ui.sel.ally).forEach((t) => set.add(t));
  return set;
}
function drawBoard(g) {
  if (!HALL) HALL = bakeHall();
  const me = state.me, foe = state.foe, tg = targetSet();
  ui.terms = [];
  const sx = M.shake > 0 ? Math.round((vrng() - 0.5) * 2 * M.shake) : 0, sy = M.shake > 0 ? Math.round((vrng() - 0.5) * 2 * M.shake) : 0;
  g.save(); g.translate(sx, sy);
  g.drawImage(HALL, -HALL_OFF, 0); lampFlames(g, state.t);
  drawSlots(g); drawDeck(g, foe); drawDeck(g, me);
  drawChamps(g);
  for (const s of [foe, me]) for (const a of s.field) drawAlly(g, a, ui.sel && (ui.sel.ally === a || (ui.sel.picks || []).includes(a)) ? 'sel' : tg.has(a) ? 'tgt' : (ui.focus && ui.focus.ally === a ? 'sel' : null));
  drawGhosts(g);
  drawFoeHand(g);
  FXL.draw(g);
  drawBolts(g);
  g.restore();
  const mine = state.active === 'me' && !state.over && !busy() && !M.auto;
  drawEnd(g);
  button(g, BTN.auto, '자동 공격', mine && me.field.some((a) => chooseAttack(a)), false);
  button(g, BTN.fuse, `융합 ${fuseCost(me)}`, mine && canFuse(me), false);
  button(g, BTN.hh, me.turns < tune.honhyang_turn ? `혼향 ${tune.honhyang_turn}턴` : `혼향 ${tune.honhyang_uses - me.hhUsed}`, mine && canHH(me), false);
  drawMyHand(g);
  drawCasts(g);
  drawFloats(g);
  if (ui.banner) { g.globalAlpha = Math.min(1, ui.banner.life * 2); R(g, LEFT, 148, RIGHT - LEFT, 24, PAL.veil); R(g, LEFT, 148, RIGHT - LEFT, 1, PAL.rust); R(g, LEFT, 171, RIGHT - LEFT, 1, PAL.rust); text(g, ui.banner.t, 306, 152, 16, PAL.amber, 'center', true); g.globalAlpha = 1; }
  if (state.phase === 'coin') { drawCoin(g); return; }
  if (!ui.big && !ui.info) drawDetail(g);
  if (ui.sel && ui.sel.card && stepsOf(ui.sel.card).length > 1) text(g, `대상 ${(ui.sel.picks || []).length + 1}/${stepsOf(ui.sel.card).length}`, BTN.auto.x, BTN.auto.y - 16, 12, PAL.amber, 'left', true);
  if (ui.modal) drawModal(g);
  if (ui.big || ui.info) ui.terms = [];
  drawBig(g);
  drawChampInfo(g);
  drawTip(g);
}

// ---- The coin: who goes first, drawn in code --------------------------------------------------------
const COIN = { x: 306, land: 186, r: 15, toss: 0.5, fall: 1.9, done: 3.1 };
function coinFace(g, cx, cy, sx, arthur) { // the emblem, squeezed by the spin
  const c = arthur ? PAL.amberHi : '#e8ecf0', d = arthur ? PAL.rust : '#5a6470';
  const px = (x, y, w, h, col) => { const l = Math.round(cx + x * sx), r = Math.round(cx + (x + w) * sx); R(g, Math.min(l, r), cy + y, Math.max(1, Math.abs(r - l)), h, col); };
  if (arthur) { px(-1, -7, 2, 3, d); px(-3, -4, 6, 6, c); px(-1, -3, 2, 3, '#fff3d0'); px(-4, 3, 8, 2, d); px(-2, 5, 4, 2, d); }
  else { px(-1, -8, 2, 16, d); px(-3, -9, 6, 2, c); px(-2, -11, 4, 2, c); px(-4, 2, 8, 2, d); }
}
function drawCoin(g) {
  const t = state.coinT, first = state.first, total = Math.PI * (14 + (first === 'foe' ? 1 : 0));
  veilSteps(g, Math.min(1, t / 0.3) * 0.55);
  let y = COIN.land, a = 0, bounce = 0;
  if (t < COIN.toss) y = COIN.land;
  else if (t < COIN.fall) { const k = (t - COIN.toss) / (COIN.fall - COIN.toss); y = COIN.land - Math.round(120 * 4 * k * (1 - k)); a = total * (1 - Math.pow(1 - k, 2.2)); }
  else { a = total; const k = (t - COIN.fall) / 0.3; if (k < 1) bounce = Math.round(Math.sin(k * Math.PI) * 5); }
  y -= bounce;
  const sx = Math.cos(a), w = Math.abs(sx), arthur = sx >= 0, hgt = COIN.land - y;
  const sw = Math.max(4, Math.round(COIN.r * (1 - hgt / 200)));        // the floor shadow shrinks as it rises
  R(g, COIN.x - sw, COIN.land + COIN.r - 1, sw * 2, 3, 'rgba(0,0,0,0.55)');
  const rim = arthur ? '#8a5a24' : '#3c444e', face = arthur ? PAL.amber : '#9aa4ae', hi = arthur ? PAL.amberHi : '#d0d8de';
  for (let dy = -COIN.r; dy <= COIN.r; dy++) {
    const hw = Math.sqrt(COIN.r * COIN.r - dy * dy) * w, hw2 = Math.max(0, Math.sqrt(Math.max(0, (COIN.r - 2) ** 2 - dy * dy)) * w - 0.5);
    R(g, COIN.x - Math.max(1, hw), y + dy, Math.max(2, hw * 2), 1, rim);
    if (hw2 >= 1) R(g, COIN.x - hw2, y + dy, hw2 * 2, 1, dy < -COIN.r / 2 ? hi : face);
  }
  if (w > 0.35) coinFace(g, COIN.x, y, w, arthur);
  if (t > COIN.fall + 0.15) {
    const k = Math.min(1, (t - COIN.fall - 0.15) / 0.2);
    g.globalAlpha = k < 0.5 ? 0.5 : 1;
    text(g, `${state[first].name} 선공`, COIN.x, 132, 16, first === 'me' ? PAL.amberHi : '#d0d8de', 'center', true);
    g.globalAlpha = 1;
  }
  FXL.draw(g);
}
function veilSteps(g, a) { full(g, `rgba(5,5,7,${Math.round(a * 6) / 6})`); } // fades in held steps, never smooth
function updateCoin(dt) {
  const was = state.coinT; state.coinT += dt; const t = state.coinT;
  if (was < COIN.toss && t >= COIN.toss) { SFX.flick(); SFX.whoosh(); }
  if (Math.floor(was * 9) !== Math.floor(t * 9) && t > COIN.toss && t < COIN.fall) SFX.flick();
  if (was < COIN.fall && t >= COIN.fall) { SFX.land(); FXL.spawn(PFX.FX.collectBurst, COIN.x, COIN.land + 4, {}); M.shake = 1; }
  if (was < COIN.fall + 0.15 && t >= COIN.fall + 0.15) SFX.turn();
  for (const p of pointerQ.splice(0)) if (p.type === 'down' && t > COIN.fall) state.coinT = Math.max(state.coinT, COIN.done);
  if (state.coinT >= COIN.done) beginDuel();
}
function modalRects() {
  const n = ui.modal.opts.length, w = 360, h = 36 + n * 34;
  const x = 320 - w / 2, y = 168 - h / 2;
  return { box: { x, y, w, h }, opts: ui.modal.opts.map((_, i) => ({ x: x + 8, y: y + 28 + i * 34, w: w - 16, h: 30 })) };
}
function drawModal(g) {
  const m = modalRects();
  full(g, PAL.scrim); plateBox(g, m.box);
  text(g, ui.modal.title, m.box.x + 8, m.box.y + 8, 12, PAL.amber, 'left', true);
  ui.modal.opts.forEach((o, i) => {
    const r = m.opts[i], hot = mouse.kind === 'mouse' && inside(mouse, r);
    R(g, r.x, r.y, r.w, r.h, hot ? PAL.panelHi : PAL.panel); R(g, r.x, r.y, r.w, 1, hot ? PAL.amber : PAL.line);
    text(g, `${i + 1}  ${o.label}`, r.x + 6, r.y + 3, 12, PAL.ink, 'left');
    text(g, o.sub, r.x + 20, r.y + 17, 10, PAL.inkFaint, 'left');
  });
}

// ---- Player actions ----------------------------------------------------------------------------
const canAct = () => state.active === 'me' && !state.over && !busy() && !M.auto;
function hasAction(s) { // a card to play, an ally that can hit, a fusion or a 혼향 left
  return s.hand.some((c) => !c.casting && canPlay(s, c)) || s.field.some((a) => attackTargets(a).length > 0) || canFuse(s) || canHH(s);
}
function openFuse() {
  const me = state.me; if (!canFuse(me)) { SFX.bad(); return; }
  ui.modal = { title: '융합', opts: fusePairs(me).map((p) => ({ label: `${p.a.name.replace(/ \(.+\)/, '')} + ${p.b.name.replace(/ \(.+\)/, '')}`, sub: `${DEFS[p.res].name} ${DEFS[p.res].atk}/${DEFS[p.res].hp}`, act: () => { doFuse(me, p); seq({ d: 0.5 }); } })) };
}
function openHH() {
  const me = state.me; if (!canHH(me)) { SFX.bad(); return; }
  ui.modal = { title: '혼향', opts: hhOptions(me).map((id) => ({ label: DEFS[id].name, sub: `${DEFS[id].eText} (비용 ${DEFS[id].eCost})`, act: () => { doHH(me, id); seq({ d: 0.45 }); } })) };
}
function quickPlay(i) {
  const me = state.me, c = me.hand.filter((x) => !x.casting)[i]; if (!c) return;
  if (!canPlay(me, c)) { SFX.bad(); return; }
  const ts = autoPicks(me, c); doPlay(me, c, ts || undefined);
}
function handAt(p) {
  const list = state.me.hand.filter((c) => !c.casting && c.vx !== undefined && !c.fly), top = ui.focus && ui.focus.card;
  if (top && list.includes(top) && inCard(p, top.vx, top.vy, top.va, HW, HH)) return top;
  for (let i = list.length - 1; i >= 0; i--) if (list[i] !== top && inCard(p, list[i].vx, list[i].vy, list[i].va, HW, HH)) return list[i];
  return null;
}
function underPointer(p) {
  for (const s of [state.me, state.foe]) if (inside(p, CHAMP_R[s.key])) return s.champ;
  for (const s of [state.me, state.foe]) for (const a of s.field) { const r = allyRectV(a); if (r && inside(p, r)) return a; }
  return null;
}
function pointerDown(p) {
  const me = state.me;
  if (state.phase === 'coin') return;
  const term = (ui.terms || []).find((r) => inside(p, r));
  if (ui.tip) { const k = ui.tip.k; ui.tip = null; if (!term || term.k === k) return; }
  if (term) { SFX.tap(); ui.tip = { k: term.k, x: term.x + term.w / 2, y: term.y }; return; }
  if (ui.info) { if (!ui.infoRect || !inside(p, ui.infoRect)) { ui.info = null; ui.swallowUp = true; } return; }
  if (ui.big) { if (!ui.bigRect || !inside(p, ui.bigRect)) ui.big = null; return; }
  if (ui.modal) {
    const m = modalRects(); const i = m.opts.findIndex((r) => inside(p, r));
    if (i >= 0) { const o = ui.modal.opts[i]; ui.modal = null; o.act(); } else if (!inside(p, m.box)) ui.modal = null;
    return;
  }
  if (p.right) { ui.sel = null; ui.focus = null; return; }
  if (ui.detailRect && inside(p, ui.detailRect)) { SFX.tap(); ui.big = ui.focus; ui.sel = null; return; } // the short card opens the full one
  const under = underPointer(p), act = canAct();
  const hc = act && ui.sel && ui.sel.card ? handAt(p) : null, tset = act && ui.sel ? targetSet() : null;
  const pickT = tset && (under && tset.has(under) ? under : hc && tset.has(hc) ? hc : null);
  if (pickT) {   // a chosen target acts at once; a card with more steps waits for the next pick
    SFX.tap();
    if (ui.sel.ally) { doAttack(ui.sel.ally, pickT); ui.sel = null; ui.focus = null; return; }
    const card = ui.sel.card, picks = [...(ui.sel.picks || []), pickT], steps = stepsOf(card);
    if (picks.length < steps.length && targetsFor(me, steps[picks.length], card, picks).length) { ui.sel = { card, picks }; return; }
    doPlay(me, card, picks); ui.sel = null; ui.focus = null; return;
  }
  if (under && under.champ) { ui.press = { champ: under, held: 0 }; return; }  // tap or hold, decided on release
  if (act && onEnd(p)) { ui.sel = null; ui.focus = null; SFX.tap(); endTurn(me); return; }
  if (act && inside(p, BTN.auto)) { ui.sel = null; ui.focus = null; M.auto = true; return; }
  if (act && inside(p, BTN.fuse)) { ui.sel = null; openFuse(); return; }
  if (act && inside(p, BTN.hh)) { ui.sel = null; openHH(); return; }
  const c = handAt(p);
  if (c) {
    SFX.tap();
    const again = ui.focus && ui.focus.card === c && !ui.focus.hover;
    ui.focus = { card: c };
    if (!act || !canPlay(me, c)) { ui.sel = null; return; }
    if (tgtOf(c) && targetsFor(me, tgtOf(c), c).length) { ui.sel = { card: c, picks: [] }; return; }
    ui.sel = null; if (again) doPlay(me, c);
    return;
  }
  if (under) {
    SFX.tap(); ui.focus = { ally: under };
    ui.sel = act && under.side === me && attackTargets(under).length ? { ally: under } : null;
    return;
  }
  ui.sel = null; ui.focus = null;
}
function pointerUp() {
  if (ui.swallowUp) { ui.swallowUp = false; ui.press = null; return; }
  const pr = ui.press; ui.press = null;
  if (!pr || pr.done) return;
  ui.focus = null; // a short tap on a champion just clears the focus
}


// ---- The duel as a module: src/scenes/duel.js drives it ---------------------------------------
/** Lays the edge-hugging parts out for a screen sw logical px wide; returns the duel's x offset. */
function relayout(sw) {
  const ox = Math.round((sw - W) / 2);
  LEFT = -ox; RIGHT = W + ox;
  DECK.me.x = RIGHT - 68; DECK.foe.x = RIGHT - 36; END.x = RIGHT;
  BTN.auto.x = BTN.fuse.x = BTN.hh.x = LEFT + 8; DETAIL.x = LEFT + 6;
  return ox;
}
let OX = 0, autoMe = false;
function playUpdate(dt) {
  state.t += dt;
  if (state.phase === 'coin') { updateMotion(dt); updateCoin(dt); return; }
  if (pressed('Escape')) { ui.modal = null; ui.sel = null; ui.info = null; ui.focus = null; ui.big = null; ui.tip = null; }
  if (mouse.kind === 'mouse' && !mouse.isDown && !ui.sel && !ui.modal) { const c = handAt(mouse); if (c && (!ui.focus || ui.focus.card !== c)) ui.focus = { card: c, hover: true }; else if (!c && ui.focus && ui.focus.hover) ui.focus = null; }
  updateMotion(dt);
  if (ui.banner && (ui.banner.life -= dt) <= 0) ui.banner = null;
  if (ui.press) { ui.press.held += dt; if (!ui.press.done && ui.press.held >= 1.5) { ui.press.done = true; ui.info = ui.press.champ.side; ui.swallowUp = true; SFX.tap(); } }
  const me = state.me;
  if (ui.modal) { for (let i = 0; i < ui.modal.opts.length; i++) if (pressed('Digit' + (i + 1))) { const o = ui.modal.opts[i]; ui.modal = null; o.act(); break; } }
  else if (canAct()) {
    for (let i = 0; i < 9; i++) if (pressed('Digit' + (i + 1)) && !busy()) { ui.sel = null; quickPlay(i); }
    if (pressed('KeyA')) { ui.sel = null; M.auto = true; }
    if (pressed('KeyF')) openFuse();
    if (pressed('KeyH')) openHH();
    if (pressed('Space') || pressed('KeyE')) { ui.sel = null; ui.focus = null; endTurn(me); }
  }
  for (const p of pointerQ.splice(0)) { if (p.type === 'down') pointerDown(p); else pointerUp(p); }
  if (canAct() && !ui.modal && !ui.info && !ui.big && !ui.press && !hasAction(me)) { // nothing left to do: the turn ends by itself
    if ((ui.idle = (ui.idle || 0) + dt) >= tune.auto_end_delay - 1e-9) { ui.idle = 0; ui.sel = null; ui.focus = null; endTurn(me); }
  } else ui.idle = 0;
  if (M.auto && !busy()) { if (state.active !== 'me' || state.over || !aiAttackOne(me)) M.auto = false; }
  if (autoMe && state.active === 'me' && !state.over && !busy()) { // test hook: my side plays itself
    state.aiT -= dt;
    if (state.aiT <= 0) { state.aiT = 0.05; if (!aiStep(state.me)) endTurn(state.me); }
  }
  if (state.active === 'foe' && !state.over && !ui.info && !busy()) {
    state.aiT -= dt;
    if (state.aiT <= 0) { state.aiT = tune.ai_delay; if (!aiStep()) endTurn(state.foe); }
  }
  if (state.endScene && !busy() && state.endT > 0) state.endT -= dt;
}

/**
 * The one duel that runs at a time.
 * start(setup): setup = { seed, me, foe } where each side is
 *   { name, hp, deck: string[] (45 ids, skills included), skills: string[5], P: passive hooks,
 *     look: { sil, rim } | { fig, tribe }, info: { title, passive, rule } }
 */
export const duel = {
  start(setup, opt = {}) { if (opt.volume) volumeOf = opt.volume; startGame(setup); },
  /** Runs the fixed-step rules for dt seconds. */
  update(dt) {
    if (!state.me) return;
    let left = Math.min(0.1, dt);
    while (left > 1e-6) { const st = Math.min(STEP, left); playUpdate(st); left -= st; keyHit.clear(); }
  },
  /** Draws the duel on the screen's context, centred on a screen sw px wide. */
  draw(g, sw) {
    if (!state.me) return;
    OX = relayout(sw); const keep = ctx; ctx = g;
    g.save(); g.translate(OX, 0); g.imageSmoothingEnabled = false; drawBoard(g); g.restore();
    ctx = keep;
  },
  press(p, kind = 'touch') { startAudio(); const q = { x: p.x - OX, y: p.y }; Object.assign(mouse, q); mouse.kind = kind; mouse.isDown = true; pointerQ.push({ ...q, type: 'down' }); },
  release(p) { mouse.isDown = false; pointerQ.push({ x: (p ? p.x : mouse.x + OX) - OX, y: p ? p.y : mouse.y, type: 'up' }); },
  move(p, kind) { if (!p) { mouse.kind = 'touch'; return; } mouse.x = p.x - OX; mouse.y = p.y; mouse.kind = kind || mouse.kind; },
  key(code) { startAudio(); keyHit.add(code); },
  setMuted(m) { muted = m; },
  /** Test hook: my side is played by the AI too (smoke tests run every champion this way). */
  set autoMe(v) { autoMe = !!v; },
  /** 'win' | 'lose' once the duel has ended and its last motion has played, else null. */
  get result() { return state.over && !busy() && state.endT <= 0 ? state.over : null; },
  get state() { return state; },
  /** Test hook: the rules (summon, buff, …) for screenshot set-ups. */
  get rules() { return E; },
  /** Test hook: how far the board is shifted right on a wide screen. */
  get ox() { return OX; },
  get busy() { return busy(); },
  get events() { return events; },
  /** Closes any open overlay; true when one was open (the back button uses it). */
  closeOverlay() { const open = !!(ui.modal || ui.info || ui.big || ui.tip || ui.sel); ui.modal = null; ui.info = null; ui.big = null; ui.tip = null; ui.sel = null; return open; },
};
/** A card's plain face (base numbers) as a 1:1 canvas of (w+2)×(h+2) px; the deck and card screens use it. */
export function cardFace(id, w = HW, h = HH) { const d = DEFS[id]; return paintFace(id, false, d.cost, d.cost, d.atk, d.hp, d.atk, d.hp, w, h); }
export { PERSONALITY, KEYWORDS };
