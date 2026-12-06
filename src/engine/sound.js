// Sound, made in code: foley recipes for effects (src/engine/foley.js) and quiet ambience beds
// under the story. No audio files, so the build stays small.
// The AudioContext starts on the first touch or key (browsers block sound before that).
//
//   sound.play('hit')          a game sound by name (SOUNDS below)
//   sound.cue('쇠사슬 소리')     a story [SE] line: plays the matching foley, if any
//   sound.ambience('아발론 …')  a story [BGM] line: crossfades to the matching bed and music ('정지' stops)
//   sound.music('battle')      background music by track id (src/engine/music.js); null fades it out
import { createFoley, seRecipes } from './foley.js';
import { createMusic, trackForBgm } from './music.js';

/**
 * Each game sound: foley recipes with gain, pitch and delay (s).
 * Kept as data so a sound can be tuned without touching the player.
 */
export const SOUNDS = {
  hit: [{ r: 'thud', g: 0.9 }, { r: 'slash', g: 0.4, p: 1.1 }],
  heavy: [{ r: 'heavy', g: 1 }],
  hurt: [{ r: 'hurt', g: 0.9 }],
  block: [{ r: 'block', g: 0.9 }],
  draw: [{ r: 'paper', g: 1.6 }],
  heal: [{ r: 'heal', g: 1 }],
  debuff: [{ r: 'debuff', g: 1 }],
  buff: [{ r: 'buff', g: 1.4 }],
  sanity: [{ r: 'sanity', g: 1 }],
  touch: [{ r: 'tick', g: 1.4 }],
  select: [{ r: 'knock', g: 1.2 }],
  back: [{ r: 'set', g: 1.2 }],
  kill: [{ r: 'kill', g: 0.9 }],
  ult: [{ r: 'ult', g: 1 }],
  turn: [{ r: 'turn', g: 2 }],
  win: [{ r: 'win', g: 1 }],
  lose: [{ r: 'lose', g: 0.7 }],
  reveal: [{ r: 'reveal', g: 1 }],
  summon: [{ r: 'slash', g: 0.8, p: 0.55 }, { r: 'reveal', g: 0.35, p: 1.4 }],
  land: [{ r: 'heavy', g: 1 }, { r: 'thud', g: 0.7, p: 0.7 }],
};

/**
 * Ambience beds by [BGM] keyword: a low drone, a noise floor and an occasional event.
 * drone: Hz pair (slightly detuned so they beat slowly); noise: low-pass Hz; level 0..1;
 * every: seconds between events (random ±40%); ev: foley recipe for the event.
 */
export const BEDS = [
  { k: '아발론', drone: [49, 49.6], noise: 260, level: 0.9, every: 5, ev: 'drip' },
  { k: '원탁', drone: [65.4, 65.9], noise: 200, level: 0.6 },
  { k: '긴장', drone: [73.4, 77.8], noise: 320, level: 0.7, saw: true },
  { k: '불길', drone: [41, 41.3], noise: 340, level: 0.8, every: 7, ev: 'wind' },
  { k: '정적', drone: [41, 41.3], noise: 340, level: 0.8, every: 7, ev: 'wind' },
  { k: '공방', drone: [55, 55.4], noise: 900, level: 0.7, every: 1.6, ev: 'block', evGain: 0.25 },
  { k: '기록실', drone: [61.7, 62], noise: 180, level: 0.5, every: 2.4, ev: 'clock', evGain: 0.7 },
  { k: '사무실', drone: [55, 55.2], noise: 240, level: 0.45 },
  { k: '시장', drone: [0, 0], noise: 700, level: 0.8, bandQ: 0.7 },
  { k: '거리', drone: [52, 52.3], noise: 420, level: 0.6, every: 9, ev: 'steps', evGain: 0.4 },
  { k: '', drone: [55, 55.3], noise: 260, level: 0.5 },
];

/** Finds the bed for a [BGM] line, or null to stop. */
export function bedFor(text) {
  if (!text || text.includes('정지')) return null;
  return BEDS.find((b) => b.k && text.includes(b.k)) || BEDS[BEDS.length - 1];
}

/**
 * Creates the sound player.
 * @param {() => number} getVolume 0..1, read on every play so the setting applies at once
 * @param {() => number} [getMusicVolume] 0..1 for the background music
 */
export function createSound(getVolume, getMusicVolume = () => 0.5) {
  let ctx = null;
  let out = null;
  let foley = null;
  let bed = null;
  let wantBed = null;
  let music = null;
  let wantMusic = null;
  const recent = new Map();

  function unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); if (music) music.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    out = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    out.connect(comp);
    comp.connect(ctx.destination);
    foley = createFoley(ctx, out);
    // music has its own level, so it does not follow the effects volume
    const comp2 = ctx.createDynamicsCompressor();
    comp2.connect(ctx.destination);
    music = createMusic(ctx, comp2, getMusicVolume);
    if (wantMusic) music.play(wantMusic);
    if (wantBed) startBed(wantBed);
  }
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, unlock, { passive: true });

  function stopBed(fade = 1.5) {
    if (!bed) return;
    const b = bed; bed = null;
    clearInterval(b.timer);
    const now = ctx.currentTime;
    b.gain.gain.cancelScheduledValues(now);
    b.gain.gain.setValueAtTime(b.gain.gain.value, now);
    b.gain.gain.linearRampToValueAtTime(0, now + fade);
    setTimeout(() => b.nodes.forEach((n) => { try { n.stop(); } catch (e) { /* already stopped */ } }), fade * 1000 + 100);
  }

  function startBed(def) {
    stopBed();
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.09 * def.level, now + 2.5);
    gain.connect(out);
    const nodes = [];
    def.drone.filter(Boolean).forEach((f) => {
      const o = ctx.createOscillator();
      o.type = def.saw ? 'sawtooth' : 'sine';
      o.frequency.value = f;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = def.saw ? 260 : 400;
      const g = ctx.createGain(); g.gain.value = def.saw ? 0.25 : 0.5;
      o.connect(lp); lp.connect(g); g.connect(gain); o.start(); nodes.push(o);
    });
    // noise floor: the room itself, with a slow swell so it never sits perfectly still
    const n = ctx.createBufferSource();
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    n.buffer = buf; n.loop = true;
    const nf = ctx.createBiquadFilter(); nf.type = def.bandQ ? 'bandpass' : 'lowpass'; nf.frequency.value = def.noise; nf.Q.value = def.bandQ || 0.7;
    const ng = ctx.createGain(); ng.gain.value = 0.6;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lg = ctx.createGain(); lg.gain.value = 0.25;
    lfo.connect(lg); lg.connect(ng.gain); lfo.start(); nodes.push(lfo);
    n.connect(nf); nf.connect(ng); ng.connect(gain); n.start(); nodes.push(n);
    const b = { def, gain, nodes, next: now + (def.every || 0) * 0.5, timer: 0 };
    if (def.every) {
      b.timer = setInterval(() => {
        const vol = getVolume();
        if (!ctx || vol <= 0 || ctx.currentTime < b.next) return;
        foley.play(def.ev, { gain: (def.evGain || 0.5) * def.level, when: ctx.currentTime + 0.05 });
        b.next = ctx.currentTime + def.every * (0.6 + Math.random() * 0.8);
      }, 250);
    }
    bed = b;
  }

  return {
    /** Plays a sound by name. Repeats within 40 ms are dropped so a multi-hit does not clip. */
    play(name, { pitch = 1 } = {}) {
      const vol = getVolume();
      if (!ctx || vol <= 0 || !SOUNDS[name]) return;
      const now = ctx.currentTime;
      if (now - (recent.get(name) || -1) < 0.04) return;
      recent.set(name, now);
      out.gain.value = vol;
      for (const s of SOUNDS[name]) foley.play(s.r, { gain: s.g, pitch: (s.p || 1) * pitch, when: now + (s.d || 0) });
    },
    /** Plays a story [SE] cue. Returns true when something matched. */
    cue(text) {
      const names = seRecipes(text || '');
      const vol = getVolume();
      if (!ctx || vol <= 0 || !names.length) return names.length > 0;
      out.gain.value = vol;
      names.forEach((r, k) => foley.play(r, { gain: 0.8, when: ctx.currentTime + k * 0.25 }));
      return true;
    },
    /** Sets the ambience (and, unless music is false, the story music) from a [BGM] line; null or '정지' fades it out. */
    ambience(text, { music = true } = {}) {
      if (music) this.music(trackForBgm(text));
      const def = bedFor(text);
      if (bed && def && bed.def === def) return;
      wantBed = def;
      if (!ctx) return;
      if (def) startBed(def); else stopBed(0.4);
    },
    /** Stops every sound at once (the game left the screen or is closing). */
    pause() { if (music) music.pause(); if (ctx && ctx.state === 'running') ctx.suspend(); },
    /** Lets sound play again after pause. */
    resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); if (music) music.resume(); },
    /** Fades the ambience out (leaving the story). */
    silence() { wantBed = null; if (ctx) stopBed(0.8); },
    /** Plays a music track by id; null fades the music out. */
    music(id) {
      wantMusic = id;
      if (!music) return;
      if (id) music.play(id); else music.stop();
    },
  };
}
