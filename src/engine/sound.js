// Sound effects, made in code with pixelcore's synth recipes (src/vendor/pixelcore/audio/synth.js).
// No audio files: every sound is oscillators and filtered noise, so the build stays small.
// The AudioContext starts on the first touch or key (browsers block sound before that).
//
//   sound.play('hit')      hit · hurt · draw · heal · debuff · buff · touch · back · kill · ult · turn · win · lose
//   sound.setVolume(0.7)   0 mutes
import { playSynth, playVoice, noteFreq } from '../vendor/pixelcore/audio/synth.js';

/**
 * Each game sound: a list of synth calls. `r` is a pixelcore recipe with a pitch, `v` a pitched voice note.
 * Kept as data so a sound can be tuned without touching the player.
 */
export const SOUNDS = {
  hit: [{ r: 'hit', p: 1, g: 1 }],
  heavy: [{ r: 'hit', p: 0.7, g: 1.1 }, { r: 'land_hard', p: 1, g: 0.6 }],
  hurt: [{ r: 'hit', p: 0.85, g: 0.8 }, { r: 'hurt', p: 1.1, g: 0.5 }],
  block: [{ r: 'hit', p: 1.6, g: 0.6 }, { v: 'bell', n: 'E5', len: 0.12, g: 0.25 }],
  draw: [{ r: 'whoosh', p: 1.7, g: 0.35 }],
  heal: [{ v: 'bell', n: 'C5', len: 0.18, g: 0.35 }, { v: 'bell', n: 'E5', len: 0.18, g: 0.32, d: 0.07 }, { v: 'bell', n: 'G5', len: 0.3, g: 0.3, d: 0.14 }],
  debuff: [{ r: 'growl', p: 1.5, g: 0.45 }, { v: 'bowed', n: 'D3', len: 0.35, g: 0.18 }],
  buff: [{ r: 'ignite', p: 1.2, g: 0.35 }],
  sanity: [{ v: 'bowed', n: 'A2', len: 0.5, g: 0.2 }, { v: 'bowed', n: 'D#3', len: 0.5, g: 0.14 }],
  touch: [{ r: 'ui_move', p: 1, g: 0.6 }],
  select: [{ r: 'ui_select', p: 1, g: 0.5 }],
  back: [{ r: 'ui_back', p: 1, g: 0.5 }],
  kill: [{ r: 'death', p: 1.3, g: 0.4 }],
  ult: [{ r: 'explosion', p: 1, g: 0.7 }, { r: 'ignite', p: 0.8, g: 0.4 }],
  turn: [{ v: 'pluck', n: 'A4', len: 0.12, g: 0.25 }],
  win: [{ v: 'pluck', n: 'C5', len: 0.15, g: 0.3 }, { v: 'pluck', n: 'E5', len: 0.15, g: 0.3, d: 0.12 }, { v: 'pluck', n: 'G5', len: 0.4, g: 0.3, d: 0.24 }],
  lose: [{ v: 'bowed', n: 'E3', len: 0.6, g: 0.25 }, { v: 'bowed', n: 'C3', len: 0.9, g: 0.25, d: 0.4 }],
};

/**
 * Creates the sound player.
 * @param {() => number} getVolume 0..1, read on every play so the setting applies at once
 */
export function createSound(getVolume) {
  let ctx = null;
  let out = null;
  const recent = new Map();

  function unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    out = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    out.connect(comp);
    comp.connect(ctx.destination);
  }
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, unlock, { passive: true });

  return {
    /** Plays a sound by name. Repeats within 40 ms are dropped so a multi-hit does not clip. */
    play(name, { pitch = 1 } = {}) {
      const vol = getVolume();
      if (!ctx || vol <= 0 || !SOUNDS[name]) return;
      const now = ctx.currentTime;
      if (now - (recent.get(name) || -1) < 0.04) return;
      recent.set(name, now);
      out.gain.value = vol;
      for (const s of SOUNDS[name]) {
        const when = now + (s.d || 0);
        if (s.r) playSynth(ctx, out, s.r, { gain: s.g, pitch: s.p * pitch, when });
        else playVoice(ctx, out, s.v, noteFreq(s.n) * pitch, { len: s.len, gain: s.g, when });
      }
    },
  };
}
