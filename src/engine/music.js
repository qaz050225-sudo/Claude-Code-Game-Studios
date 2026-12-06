// Background music made in code: short looping pieces built from chord progressions.
// Each track is data (tempo, chords, voices); a seeded generator writes its melody once, so a
// loop repeats the same tune every time it comes round, like a written piece.
// Voices stay soft and acoustic-leaning on purpose: detuned saw pads through a low-pass, a
// felt-piano voice (sine + triangle with a quick decay), a round bass, glassy bells, a low
// drum and a brushed hat, all sent through a generated hall reverb. No square waves.
//
//   const m = createMusic(ctx, destination, getVolume)
//   m.play('dusk')   crossfades to a track (same id: nothing happens)
//   m.stop()         fades out
//
// Recorded pieces (FILE_TRACKS) play from assets/music through the same bus, repeat forever with
// LOOP_GAP seconds of silence between play-throughs, and crossfade the
// same way: the lobby and menus, ordinary battles, other bosses and Lucius Tiberius's two phases.

/**
 * The tracks. chords: one per bar — pad voicing (MIDI notes), bass root (MIDI), scale
 * (pitch classes) for the melody. lead: 'melody' (generated tune), 'arp' (eighth-note
 * arpeggio), 'bell' (sparse high bells) or null. density: how often the lead plays a note.
 * bass: 'whole' | 'half' | 'pulse'. drums: null | 'battle' | 'boss'. cutoff: pad brightness.
 */
/**
 * Recorded tracks: id → file under music/ (copied from assets/music by the build) and level.
 * A recorded track wins over a code track of the same id.
 */
export const FILE_TRACKS = {
  menu: { src: 'music/ruined-castle-menu.mp3', level: 0.9 }, // lobby and the other menu screens
  battle: { src: 'music/cave-combat-loop.mp3', level: 0.85 }, // ordinary battles
  boss: { src: 'music/d-minor-ostinato.mp3', level: 0.9 }, // every other boss (story, raid, explore boss rounds)
  lucius1: { src: 'music/bell-of-the-void.mp3', level: 0.9 }, // Lucius Tiberius, phase 1
  lucius2: { src: 'music/corrupted-sovereign.mp3', level: 0.9 }, // Lucius Tiberius, phase 2
};

/** Seconds of silence between the end of a recorded track and its next play-through. */
export const LOOP_GAP = 2.5;

/** Bosses with their own music: enemy id → [phase 1 track, phase 2 track]. */
export const BOSS_MUSIC = {
  lucius: ['lucius1', 'lucius2'],
};

/**
 * The music for a fight from its enemies (battle units or ids): a boss's own piece, its phase
 * two piece once it has risen, else 'boss' for any other boss and 'battle' otherwise.
 * @param {(string|{id:string, phased?:boolean})[]} enemies
 * @param {boolean} boss whether the fight counts as a boss fight
 */
export function battleTrack(enemies, boss) {
  for (const e of enemies || []) {
    const id = typeof e === 'string' ? e : e && e.id;
    const own = BOSS_MUSIC[id];
    if (own) return own[e && e.phased ? 1 : 0];
  }
  return boss ? 'boss' : 'battle';
}

export const TRACKS = {
  // the city at dusk: lobby and menus
  dusk: {
    bpm: 66, seed: 11, lead: 'melody', density: 0.5, range: [62, 79], bass: 'half', drums: null, cutoff: 1000, level: 0.8,
    chords: [
      [[62, 65, 69], 38, 'Dm'], [[62, 65, 70], 34, 'Bb'], [[60, 65, 69], 41, 'F'], [[60, 64, 67], 36, 'C'],
      [[62, 67, 70], 43, 'Gm'], [[62, 65, 70], 34, 'Bb'], [[62, 67, 70], 43, 'Gm'], [[61, 64, 69], 45, 'A'],
    ],
  },
  // the Round Table: warm, a little hopeful
  roundtable: {
    bpm: 72, seed: 23, lead: 'melody', density: 0.6, range: [65, 81], bass: 'half', drums: null, cutoff: 1300, level: 0.75,
    chords: [
      [[60, 65, 69], 41, 'F'], [[60, 64, 67], 40, 'C'], [[62, 65, 69], 38, 'Dm'], [[62, 65, 70], 46, 'Bb'],
      [[60, 65, 69], 41, 'F'], [[60, 64, 69], 45, 'Am'], [[62, 65, 70], 46, 'Bb'], [[60, 64, 67], 36, 'C'],
    ],
  },
  // Avalon: cold, deep, slow
  avalon: {
    bpm: 52, seed: 37, lead: 'bell', density: 0.28, range: [72, 88], bass: 'whole', drums: null, cutoff: 650, level: 0.9,
    chords: [
      [[60, 63, 67], 36, 'Cm'], [[60, 63, 68], 32, 'Ab'], [[60, 65, 68], 41, 'Fm'], [[59, 62, 67], 43, 'G'],
    ],
  },
  // a story scene holding its breath
  tension: {
    bpm: 80, seed: 41, lead: 'melody', density: 0.3, range: [59, 74], bass: 'pulse', drums: null, cutoff: 800, level: 0.75,
    chords: [
      [[59, 64, 67], 40, 'Em'], [[60, 64, 67], 36, 'C'], [[60, 64, 69], 45, 'Am'], [[59, 63, 66], 47, 'B'],
    ],
  },
  // ordinary battles
  battle: {
    bpm: 112, seed: 53, lead: 'arp', density: 1, range: [64, 81], bass: 'pulse', drums: 'battle', cutoff: 1400, level: 0.8,
    chords: [
      [[60, 64, 69], 45, 'Am'], [[60, 65, 69], 41, 'F'], [[60, 64, 67], 36, 'C'], [[59, 62, 67], 43, 'G'],
      [[60, 64, 69], 45, 'Am'], [[60, 65, 69], 41, 'F'], [[62, 65, 69], 38, 'Dm'], [[59, 64, 68], 40, 'E'],
    ],
  },
  // a boss
  boss: {
    bpm: 120, seed: 67, lead: 'arp', density: 1, range: [60, 79], bass: 'pulse', drums: 'boss', cutoff: 1700, level: 0.85,
    chords: [
      [[60, 63, 67], 36, 'Cm'], [[60, 63, 68], 44, 'Ab'], [[58, 63, 67], 39, 'Eb'], [[58, 62, 65], 46, 'Bb'],
      [[60, 63, 67], 36, 'Cm'], [[60, 63, 68], 44, 'Ab'], [[60, 65, 68], 41, 'Fm'], [[59, 62, 67], 43, 'G'],
    ],
  },
};

/** Pitch classes of each chord's scale, from its name (natural minor or major around it). */
const SCALES = {
  Dm: [2, 4, 5, 7, 9, 10, 0], Bb: [2, 3, 5, 7, 9, 10, 0], F: [5, 7, 9, 10, 0, 2, 4], C: [0, 2, 4, 5, 7, 9, 11],
  Gm: [7, 9, 10, 0, 2, 3, 5], A: [9, 11, 1, 2, 4, 5, 7], Am: [9, 11, 0, 2, 4, 5, 7], Cm: [0, 2, 3, 5, 7, 8, 10],
  Ab: [8, 10, 0, 1, 3, 5, 7], Fm: [5, 7, 8, 10, 0, 1, 3], G: [7, 9, 11, 0, 2, 3, 5], Em: [4, 6, 7, 9, 11, 0, 2],
  B: [11, 1, 3, 4, 6, 7, 9], E: [4, 5, 8, 9, 11, 0, 2], Eb: [3, 5, 7, 8, 10, 0, 2],
};

/** Rhythm cells for the generated melody (beats per note; negative is a rest), two bars each. */
const RHYTHMS = [
  [1, 1, 2, 2, 2], [1.5, 0.5, 2, -1, 1, 2], [2, 1, 1, 3, -1], [1, 1, 1, 1, 4], [-1, 1, 1, 1, 2, 2], [3, 1, 2, 2],
];

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hz = (m) => 440 * 2 ** ((m - 69) / 12);

/** Notes of a scale (pitch classes) inside a MIDI range. */
function scaleNotes(pcs, [lo, hi]) {
  const out = [];
  for (let m = lo; m <= hi; m++) if (pcs.includes(((m % 12) + 12) % 12)) out.push(m);
  return out;
}

/**
 * Writes one loop of a track as timed events. Exposed for tests.
 * The melody has a shape: phrase A, A again with a new ending, B, then A to close.
 * @returns {{beats:number, events:{beat:number, voice:string, midi:number|number[], dur:number, vel:number}[]}}
 */
export function composeLoop(track) {
  const r = rng(track.seed);
  const bars = track.chords.length;
  const loopBars = bars < 8 ? bars * 2 : bars;
  const ev = [];
  for (let bar = 0; bar < loopBars; bar++) {
    const [voicing, root] = track.chords[bar % bars];
    const at = bar * 4;
    ev.push({ beat: at, voice: 'pad', midi: voicing, dur: 4, vel: 1 });
    if (track.bass === 'whole') ev.push({ beat: at, voice: 'bass', midi: root, dur: 4, vel: 1 });
    else if (track.bass === 'half') { ev.push({ beat: at, voice: 'bass', midi: root, dur: 2, vel: 1 }); ev.push({ beat: at + 2, voice: 'bass', midi: root + (bar % 2 ? 7 : 0), dur: 2, vel: 0.8 }); }
    else for (let k = 0; k < 8; k++) ev.push({ beat: at + k / 2, voice: 'bass', midi: root + (k === 7 ? 12 : 0), dur: 0.45, vel: k % 2 ? 0.6 : 0.9 });
    if (track.drums) {
      for (let k = 0; k < 4; k++) {
        if (track.drums === 'boss' || k % 2 === 0) ev.push({ beat: at + k, voice: 'drum', midi: 0, dur: 0.5, vel: k === 0 ? 1 : 0.75 });
        ev.push({ beat: at + k + 0.5, voice: 'hat', midi: 0, dur: 0.1, vel: 0.6 });
      }
      if (bar % 4 === 3) ev.push({ beat: at + 3.5, voice: 'drum', midi: 0, dur: 0.4, vel: 0.6 });
    }
    if (track.lead === 'arp') {
      const tones = [...voicing, voicing[0] + 12, ...voicing.map((m) => m + 12)].filter((m) => m <= track.range[1] + 5);
      const shape = [0, 1, 2, 3, 2, 1, 3, 4];
      for (let k = 0; k < 8; k++) ev.push({ beat: at + k / 2, voice: 'keys', midi: tones[shape[k] % tones.length], dur: 0.45, vel: k % 2 ? 0.45 : 0.6 });
    }
  }
  if (track.lead === 'melody' || track.lead === 'bell') {
    // one two-bar phrase per pair of bars; form A A' B A
    const phrases = Math.ceil(loopBars / 2);
    const written = {};
    let last = Math.round((track.range[0] + track.range[1]) / 2);
    const writePhrase = (startBar, variant) => {
      const cell = RHYTHMS[Math.floor(r() * RHYTHMS.length)];
      const notes = [];
      let beat = 0;
      cell.forEach((len, k) => {
        const d = Math.abs(len);
        const chord = track.chords[(startBar + Math.floor(beat / 4)) % bars];
        if (len > 0 && (track.lead === 'melody' || r() < track.density * 2)) {
          const pool = scaleNotes(SCALES[chord[2]] || SCALES.C, track.range);
          const chordTones = pool.filter((m) => chord[0].some((c) => (c - m) % 12 === 0));
          const strong = beat % 2 === 0 || k === cell.length - 1;
          const cand = (strong && chordTones.length ? chordTones : pool).slice().sort((a, b) => Math.abs(a - last) - Math.abs(b - last));
          let m = cand[Math.min(cand.length - 1, Math.floor(r() * 3))];
          if (variant && k === cell.length - 1) m = chordTones.length ? chordTones[0] : m; // A' resolves home
          notes.push({ off: beat, midi: m, dur: d });
          last = m;
        }
        beat += d;
      });
      return notes;
    };
    const plan = ['A', 'A2', 'B', 'A'];
    for (let p = 0; p < phrases; p++) {
      const name = plan[p % plan.length];
      const base = name === 'A2' ? 'A' : name;
      if (!written[base]) written[base] = writePhrase(p * 2, false);
      let notes = written[base];
      if (name === 'A2') notes = notes.map((n, k) => (k === notes.length - 1 ? { ...n, midi: n.midi - 2 >= track.range[0] ? n.midi - 2 : n.midi + 2 } : n));
      for (const n of notes) {
        if (track.lead === 'melody' && r() > track.density + 0.35) continue;
        ev.push({ beat: p * 8 + n.off, voice: track.lead === 'bell' ? 'bell' : 'keys', midi: n.midi, dur: n.dur, vel: 0.7 });
      }
    }
  }
  ev.sort((a, b) => a.beat - b.beat);
  return { beats: loopBars * 4, events: ev };
}

/**
 * Creates the music player on an existing AudioContext.
 * @param {AudioContext} ctx
 * @param {AudioNode} dest
 * @param {() => number} getVolume 0..1
 */
export function createMusic(ctx, dest, getVolume) {
  const bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(dest);
  // a hall made from decaying noise, shared by every voice that wants space
  const verb = ctx.createConvolver();
  const len = Math.floor(ctx.sampleRate * 2.8);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  }
  verb.buffer = ir;
  const wet = ctx.createGain(); wet.gain.value = 0.35;
  verb.connect(wet); wet.connect(bus);
  let noise = null;
  function noiseBuf() {
    if (noise) return noise;
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noise;
  }

  let cur = null; // {id, track, loop, out, start, idx, cycle, timer}

  function voice(t, e, sec, track, out) {
    const send = (node, amt) => { const s = ctx.createGain(); s.gain.value = amt; node.connect(s); s.connect(verb); };
    const env = (g, peak, a, hold, rel) => {
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + a);
      g.gain.setValueAtTime(peak, t + Math.max(a, hold));
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a, hold) + rel);
      return t + Math.max(a, hold) + rel + 0.05;
    };
    if (e.voice === 'pad') {
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = track.cutoff; lp.Q.value = 0.3;
      lp.connect(g); g.connect(out); send(g, 0.8);
      const end = env(g, 0.045, Math.min(1.2, sec * 0.4), sec, 1.4);
      for (const m of e.midi) for (const det of [-6, 6]) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det;
        o.connect(lp); o.start(t); o.stop(end);
      }
    } else if (e.voice === 'bass') {
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(e.midi);
      const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = hz(e.midi - 12);
      o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out);
      const end = env(g, 0.16 * e.vel, 0.02, Math.max(0.05, sec * 0.7), Math.min(0.6, sec * 0.5));
      o.start(t); o2.start(t); o.stop(end); o2.stop(end);
    } else if (e.voice === 'keys') {
      // felt piano: a quick strike that rings down, a soft octave partial, dulled highs
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
      lp.connect(g); g.connect(out); send(g, 0.6);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.11 * e.vel, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(2.4, 0.6 + sec * 1.2));
      const end = t + Math.min(2.5, 0.7 + sec * 1.2);
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = hz(e.midi);
      const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = hz(e.midi) * 2; o2.detune.value = 3;
      const g2 = ctx.createGain(); g2.gain.value = 0.25;
      o.connect(lp); o2.connect(g2); g2.connect(lp);
      o.start(t); o2.start(t); o.stop(end); o2.stop(end);
    } else if (e.voice === 'bell') {
      const g = ctx.createGain(); g.connect(out); send(g, 1.2);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.06, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 4);
      for (const [mul, amp] of [[1, 1], [2.76, 0.35], [5.4, 0.12]]) {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = hz(e.midi) * mul;
        const a = ctx.createGain(); a.gain.value = amp;
        o.connect(a); a.connect(g); o.start(t); o.stop(t + 4.1);
      }
    } else if (e.voice === 'drum') {
      const g = ctx.createGain(); g.connect(out); send(g, 0.25);
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.22);
      o.connect(g);
      g.gain.setValueAtTime(0.32 * e.vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      o.start(t); o.stop(t + 0.5);
    } else if (e.voice === 'hat') {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf();
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6500;
      const g = ctx.createGain();
      s.connect(hp); hp.connect(g); g.connect(out);
      g.gain.setValueAtTime(0.025 * e.vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      s.start(t, Math.random() * 0.5); s.stop(t + 0.08);
    }
  }

  function tick(ahead = ctx.currentTime + 0.3) {
    if (!cur) return;
    const vol = getVolume();
    bus.gain.setTargetAtTime(vol * 0.8, ctx.currentTime, 0.3);
    if (vol <= 0 || cur.el) return;
    const spb = 60 / cur.track.bpm;
    for (;;) {
      const e = cur.loop.events[cur.idx];
      const t = cur.start + (cur.cycle * cur.loop.beats + e.beat) * spb;
      if (t > ahead) break;
      if (t >= ctx.currentTime - 0.05) voice(t, e, e.dur * spb, cur.track, cur.out);
      cur.idx += 1;
      if (cur.idx >= cur.loop.events.length) { cur.idx = 0; cur.cycle += 1; }
    }
  }
  setInterval(() => tick(), 80);

  function fadeOut(c, sec) {
    const now = ctx.currentTime;
    c.out.gain.cancelScheduledValues(now);
    c.out.gain.setValueAtTime(c.out.gain.value, now);
    c.out.gain.linearRampToValueAtTime(0, now + sec);
    if (c.gap) { clearTimeout(c.gap); c.gap = 0; }
    setTimeout(() => { if (c.el) { c.el.pause(); c.el.removeAttribute('src'); c.el.load(); } c.out.disconnect(); }, sec * 1000 + (c.el ? 200 : 3000));
  }

  /** Starts a recorded track: a looping audio element routed into the bus. */
  function startFile(id, def, out) {
    const Media = globalThis.Audio;
    if (!Media) return null;
    const el = new Media();
    el.src = def.src;
    el.preload = 'auto';
    try { ctx.createMediaElementSource(el).connect(out); } catch { return null; }
    const c = { id, el, out, gap: 0 };
    // loops forever, with LOOP_GAP seconds of quiet between one play-through and the next
    el.addEventListener('ended', () => {
      c.gap = setTimeout(() => { c.gap = 0; if (cur !== c) return; el.currentTime = 0; el.play().catch(() => {}); }, LOOP_GAP * 1000);
    });
    el.play().catch(() => { /* waits for the next gesture; resume() retries */ });
    return c;
  }

  return {
    /** Crossfades to a track by id. */
    play(id) {
      if (cur && cur.id === id) return;
      const file = FILE_TRACKS[id];
      const track = TRACKS[id];
      if (cur) fadeOut(cur, file ? 1 : 1.6);
      if (!track && !file) { cur = null; return; }
      if (file) {
        const fo = ctx.createGain();
        fo.gain.setValueAtTime(0, ctx.currentTime);
        fo.gain.linearRampToValueAtTime(file.level, ctx.currentTime + 1);
        fo.connect(bus);
        cur = startFile(id, file, fo);
        tick();
        return;
      }
      const out = ctx.createGain();
      out.gain.setValueAtTime(0, ctx.currentTime);
      out.gain.linearRampToValueAtTime(track.level, ctx.currentTime + 2);
      out.connect(bus);
      cur = { id, track, loop: composeLoop(track), out, start: ctx.currentTime + 0.1, idx: 0, cycle: 0 };
    },
    /** Fades the music out. */
    stop() { if (cur) { fadeOut(cur, 1.2); cur = null; } },
    /** Holds a recorded track where it is (the game left the screen). */
    pause() { if (cur && cur.el) { if (cur.gap) { clearTimeout(cur.gap); cur.gap = 0; } cur.el.pause(); } },
    /** Carries on a held recorded track. */
    resume() { if (cur && cur.el && cur.el.paused && !cur.gap) { if (cur.el.ended) cur.el.currentTime = 0; cur.el.play().catch(() => {}); } },
    get current() { return cur ? cur.id : null; },
    /** Schedules everything up to `seconds` ahead at once (offline rendering, checks). */
    prime(seconds) { tick(ctx.currentTime + seconds); },
  };
}

/** The track for a story [BGM] line: null means no music under that scene (only ambience). */
export function trackForBgm(text) {
  if (!text || text.includes('정지')) return null;
  if (text.includes('아발론')) return 'avalon';
  if (text.includes('원탁')) return 'roundtable';
  if (text.includes('긴장') || text.includes('불길')) return 'tension';
  if (text.includes('정적')) return null;
  return 'dusk';
}
