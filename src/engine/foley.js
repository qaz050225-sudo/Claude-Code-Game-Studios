// Foley: physical-sounding effects made from shaped noise and inharmonic partials.
//
// The chiptune recipes (square bleeps, major arpeggios) read as "made by a program", so the
// game's sounds are built the way a foley artist would think: what is hitting what, in what
// room. Wood clicks are band-passed noise, metal is a handful of inharmonic partials that
// ring out, a blow is a falling sine under a noise smack, paper is a short band-passed rub.
// Everything passes through one small generated room (a convolver) so it sits in a space.
//
//   const f = createFoley(ctx, out); f.play('thud', { gain: 0.8, when })

/** A shared white-noise buffer per context (2 s, mono). */
const noiseCache = new WeakMap();
function noiseBuffer(ctx) {
  let b = noiseCache.get(ctx);
  if (b) return b;
  b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = b.getChannelData(0);
  let seed = 22222;
  for (let i = 0; i < d.length; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 2147483647) * 2 - 1; }
  noiseCache.set(ctx, b);
  return b;
}

/** A small dark room: exponentially decaying noise, low-passed by halving the tail's brightness. */
function roomImpulse(ctx, seconds = 0.9) {
  const n = Math.floor(ctx.sampleRate * seconds);
  const b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0;
    let seed = 777 + c * 31;
    for (let i = 0; i < n; i++) {
      seed = (seed * 16807) % 2147483647;
      const w = (seed / 2147483647) * 2 - 1;
      const t = i / n;
      lp += (w - lp) * (0.5 - 0.42 * t); // the tail gets darker as it decays
      d[i] = lp * Math.pow(1 - t, 3.2);
    }
  }
  return b;
}

/** Envelope helper: attack to peak, exponential fall to silence over `len`. */
function env(g, when, peak, attack, len) {
  g.gain.setValueAtTime(0.0001, when);
  g.gain.linearRampToValueAtTime(peak, when + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, when + attack + len);
}

/**
 * The foley player.
 * @param {AudioContext} ctx
 * @param {AudioNode} out destination (master gain)
 */
export function createFoley(ctx, out) {
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  const room = ctx.createConvolver();
  room.buffer = roomImpulse(ctx);
  wet.gain.value = 0.22;
  dry.connect(out);
  dry.connect(room); room.connect(wet); wet.connect(out);

  /** Band-passed (or low/high-passed) noise burst. */
  function noise(when, { type = 'bandpass', f = 1000, f2 = null, q = 1, peak = 0.5, attack = 0.002, len = 0.1, dest = dry } = {}) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    const fl = ctx.createBiquadFilter();
    fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f, when);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, when + attack + len);
    const g = ctx.createGain();
    env(g, when, peak, attack, len);
    src.connect(fl); fl.connect(g); g.connect(dest);
    src.start(when, Math.random() * 1.5);
    src.stop(when + attack + len + 0.05);
  }

  /** A sine (or other wave) with a pitch glide: the body of a blow, a drip, a low hum. */
  function tone(when, { f = 100, f2 = null, wave = 'sine', peak = 0.5, attack = 0.003, len = 0.15, lp = null, dest = dry } = {}) {
    const o = ctx.createOscillator();
    o.type = wave;
    o.frequency.setValueAtTime(f, when);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, when + attack + len);
    const g = ctx.createGain();
    env(g, when, peak, attack, len);
    let node = o;
    if (lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); node = fl; }
    node.connect(g); g.connect(dest);
    o.start(when); o.stop(when + attack + len + 0.05);
  }

  /** Struck metal: inharmonic partials (a bar's modes) that ring and die at different rates. */
  function metal(when, { f = 900, peak = 0.25, len = 0.5, partials = [1, 2.76, 5.4, 8.93] } = {}) {
    partials.forEach((r, k) => tone(when, { f: f * r * (1 + (Math.random() - 0.5) * 0.01), peak: peak / (k + 1.4), attack: 0.001, len: len / (1 + k * 0.6) }));
    noise(when, { type: 'highpass', f: 3000, peak: peak * 0.6, len: 0.02 });
  }

  const R = () => 0.94 + Math.random() * 0.12; // a little variation so repeats never sound identical

  /** Recipes. Each takes (when, gain, pitch). */
  const RECIPES = {
    // a fist or blunt weapon landing on a body
    thud: (w, g, p) => { tone(w, { f: 140 * p * R(), f2: 48 * p, peak: 0.9 * g, len: 0.16 }); noise(w, { type: 'lowpass', f: 900 * p, peak: 0.55 * g, len: 0.07 }); },
    // the heavier version: more low end and a floor-shaking tail
    heavy: (w, g, p) => { tone(w, { f: 110 * p * R(), f2: 36 * p, peak: 1.0 * g, len: 0.3 }); noise(w, { type: 'lowpass', f: 600, f2: 120, peak: 0.7 * g, len: 0.22 }); noise(w, { f: 2400, q: 0.7, peak: 0.3 * g, len: 0.03 }); },
    // a blade drawn through air and cloth
    slash: (w, g, p) => { noise(w, { f: 5200 * p * R(), f2: 1800 * p, q: 1.6, peak: 0.45 * g, attack: 0.02, len: 0.12 }); noise(w + 0.03, { type: 'lowpass', f: 700, peak: 0.35 * g, len: 0.06 }); },
    // taking a hit: a short smack and a breath pushed out
    hurt: (w, g, p) => { RECIPES.thud(w, g * 0.8, p * 0.9); noise(w + 0.04, { f: 900 * p, q: 2, peak: 0.18 * g, attack: 0.02, len: 0.18 }); },
    // steel on steel, absorbed by a guard
    block: (w, g, p) => { metal(w, { f: 620 * p * R(), peak: 0.32 * g, len: 0.45 }); noise(w, { type: 'lowpass', f: 1200, peak: 0.3 * g, len: 0.05 }); },
    // a card slid off a pile: paper friction
    paper: (w, g, p) => { noise(w, { f: 2600 * p * R(), q: 1.2, peak: 0.22 * g, attack: 0.025, len: 0.09 }); noise(w + 0.07, { f: 4200 * p, q: 3, peak: 0.08 * g, len: 0.03 }); },
    // a dry wooden click: UI touches
    tick: (w, g, p) => { noise(w, { f: 1800 * p * R(), q: 6, peak: 0.35 * g, len: 0.025 }); tone(w, { f: 420 * p, peak: 0.12 * g, len: 0.03 }); },
    // a heavier click with a low knock: confirming a button
    knock: (w, g, p) => { noise(w, { f: 1100 * p, q: 5, peak: 0.4 * g, len: 0.035 }); tone(w, { f: 180 * p, f2: 120 * p, peak: 0.3 * g, len: 0.06 }); },
    // putting something down: cancel / back
    set: (w, g, p) => { noise(w, { f: 800 * p, q: 3, peak: 0.3 * g, len: 0.05 }); tone(w, { f: 150 * p, f2: 90 * p, peak: 0.22 * g, len: 0.07 }); },
    // healing: one low glass-like note blooming softly, not a jingle
    heal: (w, g, p) => {
      [1, 2.01, 3.03].forEach((r, k) => tone(w, { f: 330 * p * r, peak: 0.16 * g / (k + 1), attack: 0.06, len: 0.9 - k * 0.2 }));
      noise(w, { f: 3000, q: 0.8, peak: 0.05 * g, attack: 0.15, len: 0.4 });
    },
    // a curse settling in: a low bowed rub and a dark swell
    debuff: (w, g, p) => { tone(w, { f: 92 * p, wave: 'sawtooth', lp: 380, peak: 0.22 * g, attack: 0.08, len: 0.5 }); tone(w, { f: 97 * p, wave: 'sawtooth', lp: 380, peak: 0.18 * g, attack: 0.08, len: 0.5 }); noise(w, { type: 'lowpass', f: 300, peak: 0.25 * g, attack: 0.1, len: 0.4 }); },
    // strengthening: a breath in and a leather creak
    buff: (w, g, p) => { noise(w, { f: 700 * p, f2: 1600 * p, q: 1.5, peak: 0.2 * g, attack: 0.12, len: 0.12 }); noise(w + 0.2, { f: 380 * p, q: 9, peak: 0.25 * g, len: 0.08 }); },
    // fear: a heartbeat pair and a low pressure in the ears
    sanity: (w, g, p) => { tone(w, { f: 62 * p, f2: 40, peak: 0.6 * g, len: 0.12 }); tone(w + 0.22, { f: 58 * p, f2: 38, peak: 0.45 * g, len: 0.14 }); noise(w, { type: 'lowpass', f: 180, peak: 0.25 * g, attack: 0.2, len: 0.6 }); },
    // a body dropping to the floor
    kill: (w, g, p) => { RECIPES.heavy(w, g * 0.7, p * 0.9); noise(w + 0.12, { type: 'lowpass', f: 500, peak: 0.35 * g, len: 0.15 }); tone(w + 0.14, { f: 70, f2: 40, peak: 0.4 * g, len: 0.16 }); },
    // the ultimate: air pulled in, then a deep blast through the room
    ult: (w, g, p) => {
      noise(w, { f: 400, f2: 3000, q: 1, peak: 0.25 * g, attack: 0.3, len: 0.05 });
      tone(w + 0.32, { f: 90 * p, f2: 28, peak: 1.0 * g, len: 0.7 });
      noise(w + 0.32, { type: 'lowpass', f: 2400, f2: 90, peak: 0.8 * g, len: 0.8 });
    },
    // a new turn: a low clock tick
    turn: (w, g, p) => { noise(w, { f: 2400 * p, q: 8, peak: 0.25 * g, len: 0.02 }); tone(w, { f: 520 * p, peak: 0.06 * g, len: 0.08 }); },
    // victory: a held low chord of bowed strings that rises a little, then breathes out
    win: (w, g, p) => {
      [98, 147, 196, 247].forEach((f, k) => {
        tone(w + k * 0.04, { f: f * p, f2: f * p * 1.0005, wave: 'sawtooth', lp: 900, peak: 0.08 * g, attack: 0.25, len: 1.4 });
      });
      metal(w, { f: 392 * p, peak: 0.1 * g, len: 1.2, partials: [1, 2.0, 3.0] });
    },
    // defeat: a low string sinking under the floor
    lose: (w, g, p) => { tone(w, { f: 110 * p, f2: 73, wave: 'sawtooth', lp: 500, peak: 0.16 * g, attack: 0.2, len: 1.6 }); tone(w, { f: 55 * p, f2: 41, peak: 0.3 * g, attack: 0.2, len: 1.8 }); },
    // a character card turning over in the draw
    reveal: (w, g, p) => { RECIPES.paper(w, g, p * 0.8); metal(w + 0.05, { f: 520 * p, peak: 0.12 * g, len: 0.9, partials: [1, 2.0, 3.0, 4.2] }); },

    // ---- story cues ----
    drip: (w, g) => { tone(w, { f: 700 * R(), f2: 1600, peak: 0.18 * g, attack: 0.001, len: 0.05 }); tone(w + 0.9, { f: 820 * R(), f2: 1800, peak: 0.1 * g, attack: 0.001, len: 0.05 }); },
    chain: (w, g) => { for (let k = 0; k < 7; k++) metal(w + k * 0.09 + Math.random() * 0.04, { f: 1400 + Math.random() * 900, peak: 0.08 * g, len: 0.12 }); noise(w, { f: 600, q: 1, peak: 0.12 * g, attack: 0.2, len: 0.5 }); },
    whip: (w, g) => { noise(w, { f: 1200, f2: 5000, q: 1, peak: 0.15 * g, attack: 0.1, len: 0.02 }); noise(w + 0.12, { type: 'highpass', f: 2500, peak: 0.45 * g, len: 0.04 }); tone(w + 0.12, { f: 300, f2: 120, peak: 0.2 * g, len: 0.05 }); },
    glass: (w, g) => { noise(w, { type: 'highpass', f: 3000, peak: 0.5 * g, len: 0.12 }); for (let k = 0; k < 10; k++) metal(w + Math.random() * 0.35, { f: 2600 + Math.random() * 3000, peak: 0.06 * g, len: 0.15, partials: [1, 2.3] }); },
    steam: (w, g) => noise(w, { f: 1800, f2: 1200, q: 0.6, peak: 0.3 * g, attack: 0.08, len: 1.2 }),
    wind: (w, g) => noise(w, { type: 'lowpass', f: 400, f2: 900, q: 2, peak: 0.25 * g, attack: 0.6, len: 1.8 }),
    snap: (w, g) => { metal(w, { f: 900, peak: 0.3 * g, len: 0.25 }); RECIPES.thud(w, 0.5 * g, 1.4); },
    tube: (w, g) => { RECIPES.thud(w, 0.8 * g, 0.8); metal(w + 0.01, { f: 300, peak: 0.18 * g, len: 0.6 }); },
    rope: (w, g) => { for (let k = 0; k < 4; k++) noise(w + k * 0.12, { f: 900, q: 2, peak: 0.3 * g, attack: 0.04, len: 0.08 }); },
    scrape: (w, g) => noise(w, { f: 2800, f2: 900, q: 4, peak: 0.4 * g, attack: 0.05, len: 0.5 }),
    clock: (w, g) => { for (let k = 0; k < 4; k++) noise(w + k * 0.6, { f: 2200 + (k % 2) * 400, q: 10, peak: 0.3 * g, len: 0.02 }); },
    steps: (w, g) => { for (let k = 0; k < 4; k++) { noise(w + k * 0.45, { type: 'lowpass', f: 700, peak: 0.25 * g, len: 0.05 }); noise(w + k * 0.45, { f: 2000, q: 3, peak: 0.05 * g, len: 0.02 }); } },
    brakes: (w, g) => { noise(w, { f: 3600, f2: 2400, q: 18, peak: 0.12 * g, attack: 0.1, len: 1.0 }); RECIPES.steam(w + 0.6, g * 0.8); },
    whistle: (w, g) => { [440, 554].forEach((f) => tone(w, { f, wave: 'triangle', lp: 1500, peak: 0.06 * g, attack: 0.15, len: 1.1 })); },
    fire: (w, g) => { noise(w, { type: 'lowpass', f: 500, peak: 0.12 * g, attack: 0.3, len: 1.6 }); for (let k = 0; k < 8; k++) noise(w + Math.random() * 1.6, { f: 2500 + Math.random() * 2500, q: 4, peak: 0.2 * g, len: 0.015 }); },
    scream: (w, g) => { [620, 900, 1340].forEach((f, k) => tone(w, { f, f2: f * 0.7, wave: 'sawtooth', lp: 3000, peak: 0.05 * g / (k + 1), attack: 0.05, len: 0.9 })); noise(w, { f: 2400, f2: 1400, q: 2, peak: 0.2 * g, attack: 0.05, len: 0.8 }); },
    boom: (w, g) => { RECIPES.heavy(w, g, 0.7); noise(w + 0.05, { type: 'lowpass', f: 300, f2: 80, peak: 0.4 * g, len: 0.9 }); },
    murmur: (w, g) => { for (let k = 0; k < 6; k++) noise(w + k * 0.3, { f: 450 + Math.random() * 400, q: 1.4, peak: 0.12 * g, attack: 0.2, len: 0.5 }); },
    cart: (w, g) => { noise(w, { type: 'lowpass', f: 260, peak: 0.25 * g, attack: 0.4, len: 1.6 }); for (let k = 0; k < 5; k++) RECIPES.thud(w + 0.3 + k * 0.34, 0.12 * g, 1.6); },
    hiss: (w, g) => { noise(w, { f: 4000, f2: 2500, q: 1, peak: 0.2 * g, attack: 0.01, len: 0.4 }); tone(w + 0.1, { f: 60, peak: 0.08 * g, attack: 0.2, len: 0.6 }); },
  };

  return {
    RECIPES,
    /** Plays a recipe. */
    play(name, { gain = 1, pitch = 1, when = ctx.currentTime } = {}) {
      const r = RECIPES[name];
      if (r) r(when, gain, pitch);
    },
  };
}

/** Story [SE] text → foley recipe names, first keyword wins. */
export const SE_CUES = [
  ['물방울', ['drip']], ['물 떨어지는', ['drip']],
  ['브레이크', ['brakes', 'chain']], ['기적', ['whistle']],
  ['쇠사슬', ['chain']], ['사슬', ['chain']],
  ['채찍', ['whip']], ['유리', ['glass']],
  ['쇠가 끊어', ['snap']], ['밧줄', ['rope']],
  ['기송관', ['tube']], ['신고 통', ['tube']],
  ['쇠가 긁히', ['scrape']], ['긁히는', ['scrape']],
  ['증기', ['steam']], ['바람', ['wind']], ['웅웅', ['wind']],
  ['시계', ['clock']], ['발소리', ['steps']],
  ['가로등이 켜지', ['hiss']], ['치익', ['hiss']],
  ['식어 가는 쇠', ['clock']],
  ['질척', ['debuff']],
  ['모닥불', ['fire']], ['비명', ['scream']], ['쿵', ['boom']], ['다리 긁는', ['scrape']],
  ['웅성', ['murmur']], ['바퀴', ['cart']],
];

/** Finds the recipes for a story sound cue. */
export function seRecipes(text) {
  const hit = SE_CUES.find(([k]) => text.includes(k));
  return hit ? hit[1] : [];
}
