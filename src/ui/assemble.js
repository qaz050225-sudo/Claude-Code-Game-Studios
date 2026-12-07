// Letters that assemble (taste-skill "big moment", used once per chapter): each glyph starts
// scattered and dim, then settles into place with the shared easing, one after another.
// Positions move in whole px so the pixel font stays sharp.
import { tween, DUR } from '../engine/motion.js';
import { text, measure } from '../engine/draw.js';

/** Timing of the chapter card, in seconds. */
export const ASSEMBLE = { stagger: 0.07, dur: DUR.enter * 2, scatter: 18 };

/**
 * Where glyph i is at time t: an offset from its place and an alpha. Deterministic: the
 * scatter comes from the index, never from Math.random.
 * @returns {{dx:number, dy:number, a:number}}
 */
export function glyphState(i, t) {
  const k = tween(t, ASSEMBLE.dur, i * ASSEMBLE.stagger);
  const sx = (((i * 37) % 7) - 3) / 3; // -1..1
  const sy = -1 + (((i * 13) % 5) / 4) * 0.6; // mostly from above
  return { dx: Math.round(sx * ASSEMBLE.scatter * (1 - k)) + 0, dy: Math.round(sy * ASSEMBLE.scatter * (1 - k)) + 0, a: k }; // + 0 turns -0 into 0
}

/** Seconds until the last of n glyphs has landed. */
export function assembleTime(n) {
  return Math.max(0, n - 1) * ASSEMBLE.stagger + ASSEMBLE.dur;
}

/**
 * Draws a centred string whose glyphs assemble at time t.
 * @param {CanvasRenderingContext2D} ctx
 */
export function drawAssembled(ctx, str, cx, y, t, { size = 24, bold = true, color, alpha = 1 } = {}) {
  const chars = [...str];
  const total = measure(ctx, str, size, bold);
  let x = cx - total / 2;
  chars.forEach((ch, i) => {
    const w = measure(ctx, ch, size, bold);
    if (ch !== ' ') {
      const g = glyphState(i, t);
      text(ctx, ch, x + g.dx, y + g.dy, { size, bold, color, alpha: alpha * g.a });
    }
    x += w;
  });
}
