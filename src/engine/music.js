// Background music: recorded pieces from assets/music (copied to music/ by the build), played
// through one bus with its own volume. Each piece repeats forever with LOOP_GAP seconds of
// silence between play-throughs, and a change of piece crossfades.
//
//   const m = createMusic(ctx, destination, getVolume)
//   m.play('menu')   crossfades to a track (same id: nothing happens; unknown id: fades out)
//   m.stop()         fades out
//   m.pause() / m.resume()   hold and carry on (the game left the screen)

/** Every track: id → file under music/ and its level. */
export const FILE_TRACKS = {
  menu: { src: 'music/ruined-castle-menu.mp3', level: 0.9 }, // lobby and the other menu screens
  story: { src: 'music/bell-in-the-frost.mp3', level: 0.85 }, // story scenes
  battle: { src: 'music/cave-combat-loop.mp3', level: 0.85 }, // ordinary battles
  boss: { src: 'music/d-minor-ostinato.mp3', level: 0.9 }, // every boss but Lucius (story, raid, explore boss rounds)
  lucius1: { src: 'music/bell-of-the-void.mp3', level: 0.9 }, // Lucius Tiberius, phase 1
  lucius2: { src: 'music/corrupted-sovereign.mp3', level: 0.9 }, // Lucius Tiberius, phase 2
};

/** Seconds of silence between the end of a track and its next play-through. */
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

/** The track for a story [BGM] line: the story piece, or null for '정지' and '무음'. */
export function trackForBgm(text) {
  if (!text || text.includes('정지') || text.includes('무음')) return null;
  return 'story';
}

/**
 * Creates the music player on an audio context.
 * @param {AudioContext} ctx
 * @param {AudioNode} dest
 * @param {() => number} getVolume 0..1, read continuously so the setting applies at once
 */
export function createMusic(ctx, dest, getVolume) {
  const bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(dest);
  let cur = null; // {id, el, out, gap}

  setInterval(() => { if (cur) bus.gain.setTargetAtTime(getVolume() * 0.8, ctx.currentTime, 0.3); }, 120);

  /** Starts a track: an audio element routed into the bus, repeating after LOOP_GAP. */
  function start(id, def, out) {
    const Media = globalThis.Audio;
    if (!Media) return null;
    const el = new Media();
    el.src = def.src;
    el.preload = 'auto';
    try { ctx.createMediaElementSource(el).connect(out); } catch { return null; }
    const c = { id, el, out, gap: 0 };
    el.addEventListener('ended', () => {
      c.gap = setTimeout(() => { c.gap = 0; if (cur !== c) return; el.currentTime = 0; el.play().catch(() => {}); }, LOOP_GAP * 1000);
    });
    el.play().catch(() => { /* waits for the next gesture; resume() retries */ });
    return c;
  }

  function fadeOut(c, sec) {
    const now = ctx.currentTime;
    c.out.gain.cancelScheduledValues(now);
    c.out.gain.setValueAtTime(c.out.gain.value, now);
    c.out.gain.linearRampToValueAtTime(0, now + sec);
    if (c.gap) { clearTimeout(c.gap); c.gap = 0; }
    setTimeout(() => { c.el.pause(); c.el.removeAttribute('src'); c.el.load(); c.out.disconnect(); }, sec * 1000 + 200);
  }

  return {
    /** Crossfades to a track by id. */
    play(id) {
      if (cur && cur.id === id) return;
      const def = FILE_TRACKS[id];
      if (cur) fadeOut(cur, 1);
      cur = null;
      if (!def) return;
      const out = ctx.createGain();
      out.gain.setValueAtTime(0, ctx.currentTime);
      out.gain.linearRampToValueAtTime(def.level, ctx.currentTime + 1);
      out.connect(bus);
      cur = start(id, def, out);
      bus.gain.setTargetAtTime(getVolume() * 0.8, ctx.currentTime, 0.3);
    },
    /** Fades the music out. */
    stop() { if (cur) { fadeOut(cur, 1.2); cur = null; } },
    /** Holds the track where it is (the game left the screen). */
    pause() { if (cur) { if (cur.gap) { clearTimeout(cur.gap); cur.gap = 0; } cur.el.pause(); } },
    /** Carries on a held track. */
    resume() { if (cur && cur.el.paused && !cur.gap) { if (cur.el.ended) cur.el.currentTime = 0; cur.el.play().catch(() => {}); } },
    get current() { return cur ? cur.id : null; },
  };
}
