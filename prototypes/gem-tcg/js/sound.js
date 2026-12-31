// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-30
// 효과음. js/sfx.js에 구워 둔 소리를 이름으로 튼다. 아직 풀리지 않았으면 짧은 합성음으로 대신한다.
{
let ac, out; const S = globalThis.Sound = { muted: false, heard: [], ready: 0 }, BANK = {}, LIVE = new Set(), last = {}, prev = {};
/** 파일 크기를 음악 옆에 세우는 배율. tune.volume .5에서 가장 큰 소리가 천장 바로 아래다 */
const LIFT = 2.3, MOST = 10;
/** 그 소리가 쿵 하고 닿는 때(초). lead를 주면 이 순간이 화면의 순간과 겹치게 앞을 자르거나 늦춘다 */
const PEAK = { evolve_east: 1, evolve_west: 1, evolve_sand: 1, card_draw: .118, round_war: .24 };
/** 자리가 모자랄 때 먼저 물러나는 순서 */
const MEEK = ['card_touch', 'aim', 'trigger', 'mind', 'card_draw', 'card_out', 'buff_up', 'dash'];
const SIZE = { hit_s: 1, hit_m: 2, hit_l: 3 }, BIG = /^(finish|evolve_|hero_fall)/, FIXED = /^(my_turn|evolve_|win|lose|round|ui_next|sp_bell)/;
let hitAt = -9, hitSize = 0, bigTill = -9;
const start = () => {
  if (!ac) { try { ac = new (window.AudioContext || webkitAudioContext)({ sampleRate: 48000 }); } catch { return; }
    out = ac.createGain(); const lid = ac.createWaveShaper(), n = 1025, k = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, a = Math.abs(x) * 2; k[i] = Math.sign(x) * (a < .7 ? a : .7 + .28 * Math.tanh((a - .7) / .28)) ; } /* 큰 소리가 겹쳐도 찢어지지 않게 끝만 둥글게 눕힌다 */
    lid.curve = k; const half = ac.createGain(); half.gain.value = .5; out.connect(half).connect(lid).connect(ac.destination); }
  if (ac.state !== 'running' && ac.state !== 'closed') ac.resume().catch(() => {}); vol();
};
const vol = S.vol = () => { if (out) out.gain.value = S.muted ? 0 : tune.volume * (S.loud ?? 1); };
/* ---------- 구워 둔 소리 ---------- */
/** js/sfx.js가 부른다. 첫 화면을 막지 않게 하나씩 푼다 */
S.feed = async data => { S.total = Object.values(data).flat().length; let off; try { off = new OfflineAudioContext(1, 1, 48000); } catch { return; }
  for (const [n, list] of Object.entries(data)) for (const [i, b] of list.entries()) try {
    const t = atob(b), u = new Uint8Array(t.length); for (let j = 0; j < t.length; j++) u[j] = t.charCodeAt(j);
    const buf = await new Promise((ok, no) => off.decodeAudioData(u.buffer, ok, no)), x = buf.getChannelData(0); let q = 0; const lim = Math.min(x.length, 2400); while (q < lim && Math.abs(x[q]) < .0008) q++; /* mp3가 앞에 붙이는 빈틈 */
    (BANK[n] ??= [])[i] = { buf, skip: q < lim ? q / 48000 : 0 }; S.ready++;
  } catch { /* 한 파일이 안 풀려도 나머지는 낸다 */ } };
const pick = n => { const L = BANK[n]?.filter(Boolean); if (!L?.length) return null; let i = Math.random() * L.length | 0; if (L.length > 1 && i === prev[n]) i = (i + 1) % L.length; prev[n] = i; return L[i]; };
const drop = v => { LIVE.delete(v); try { v.g.gain.setTargetAtTime(0, ac.currentTime, .015); v.src.stop(ac.currentTime + .08); } catch { } };
/** 아직 울리지 않은 소리를 거둔다. 대전이 바뀔 때 쓴다 */
S.hush = () => { if (ac) for (const v of [...LIVE]) if (v.at > ac.currentTime + .01) drop(v); };
/** 소리 하나. o: { db 크기, lead 화면에서 닿을 때까지 남은 초 } */
S.play = (name, o = {}) => {
  S.heard.push(name); if (S.heard.length > 200) S.heard.shift();
  if (!ac || S.muted) return; const now = ac.currentTime; if (now - (last[name] ?? -9) < .05) return; last[name] = now;
  const b = pick(name); if (!b) { try { FALL[LIKE(name)]?.(); } catch { } return; }
  let db = o.db ?? 0; const size = SIZE[name]; if (size) { if (now - hitAt < .12 && size <= hitSize) db -= 8; else hitSize = size; hitAt = now; }
  if (BIG.test(name)) bigTill = now + .7; else if (now < bigTill) db -= 6;
  if (LIVE.size >= MOST) { const v = MEEK.map(m => [...LIVE].find(x => x.name === m)).find(Boolean); if (v) drop(v); else if (MEEK.includes(name)) return; else drop(LIVE.values().next().value); }
  const src = ac.createBufferSource(), g = ac.createGain(), v = { src, g, name, at: now }; let from = b.skip; src.buffer = b.buf;
  if (o.lead !== undefined) { const d = o.lead / tune.speed - (PEAK[name] ?? 0); if (d > 0) v.at += d; else from += -d; }
  if (!FIXED.test(name)) { src.playbackRate.value = 2 ** ((Math.random() - .5) * .05); db += (Math.random() - .5) * 2; }
  g.gain.value = LIFT * 10 ** (db / 20); src.connect(g).connect(out); src.onended = () => LIVE.delete(v); LIVE.add(v); src.start(v.at, Math.min(from, b.buf.duration));
};
/* ---------- 요소마다 어울리는 소리 고르기 ---------- */
/** 피해 크기에 맞는 타격 */
S.hit = n => S.play(n <= 2 ? 'hit_s' : n <= 5 ? 'hit_m' : 'hit_l');
/** 비용에 맞는 유닛 놓는 소리 */
S.place = cost => S.play(cost <= 3 ? 'place_s' : cost <= 6 ? 'place_m' : 'place_l');
const SPELL = S.SPELL = { bolt: 'b6 c13 u35 p54', fire: 'a9 b9 p14 p15 p35 p32 p52 x1', blade: 'c11 b10 f4 c15 c18', cannon: 'u17 u49 u51 u52', shield: 'c12 a11 b11 u16 u33 u50 p50', rally: 'a8 a10 u32 u34 p34 x4', muster: 'u31 p33 u15 u18', book: 'c14 b7 u19 p16 c16', craft: 'u45 u46 u47 u48', wind: 'b8 p47 p48 p49 c17 p51 p53', bloom: 'f1 f2 f3', bell: 'u36 p17 p18 p19 u53 u54' }, OF = {};
for (const [k, ids] of Object.entries(SPELL)) for (const id of ids.split(' ')) OF[id] = 'sp_' + k;
/** 주문 카드의 소리 이름 */
S.spell = id => OF[id] ?? 'sp_book';
/* ---------- 풀리기 전의 합성음 ---------- */
const tone = (f, d, type = 'sine', v = .3, to, at = 0) => { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .02); };
const noise = (d, v = .3, f = 1200, to) => { const t = ac.currentTime, n = ac.sampleRate * d | 0, b = ac.createBuffer(1, n, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(), k = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; k.type = 'bandpass'; k.frequency.setValueAtTime(f, t); if (to) k.frequency.exponentialRampToValueAtTime(to, t + d); k.Q.value = .8; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(k).connect(g).connect(out); s.start(); };
const FALL = { tap: () => tone(620, .06, 'triangle', .18, 480), card: () => noise(.13, .35, 2600, 900), thud: () => { tone(150, .2, 'sine', .6, 60); noise(.12, .45, 800, 240); }, magic: () => [523, 784].forEach((f, i) => tone(f, .3, 'triangle', .16, null, i * .06)), low: () => tone(170, .14, 'triangle', .2, 130) };
const LIKE = n => /^(ui_|commit|my_)/.test(n) ? 'tap' : /^(card|hand|reveal|settle|stack|dash|recall|fade|burn)/.test(n) ? 'card' : /^(place|hit|unit|hero|crit|guard|equip|heavy|round|finish|dodge)/.test(n) ? 'thud' : /^(denied|buff_down|lose)/.test(n) ? 'low' : 'magic';
/* ---------- 켜고 끄기 ---------- */
addEventListener('pointerdown', start, true); addEventListener('keydown', start, true);
/** 화면이 가려지면 쉬고 돌아오면 다시 켠다. 아이폰은 전화가 오면 interrupted로 멈춘다 */
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend().catch(() => {}); else start(); });
addEventListener('load', () => setTimeout(() => document.head.append(Object.assign(document.createElement('script'), { src: 'js/sfx.js' })), 600));
}
