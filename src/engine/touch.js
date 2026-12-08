// Finger-sized reach (ui-ux-pro-max touch targets, hallmark hit targets): a button keeps its
// look, but a tap lands on it from TOUCH.min logical px around its centre. On a phone held
// sideways the 360 px logical height is about 390 CSS px tall, so 40 logical px is about 44
// CSS px, the size a fingertip needs.

/** The smallest reach, in logical px, in each direction. */
export const TOUCH = { min: 40 };

/**
 * The area that takes taps for a button: its own box, grown to TOUCH.min where it is smaller.
 * @param {{x:number,y:number,w:number,h:number}} b
 * @returns {{x:number,y:number,w:number,h:number}}
 */
export function reach(b, min = TOUCH.min) {
  const px = Math.max(0, (min - b.w) / 2);
  const py = Math.max(0, (min - b.h) / 2);
  return { x: b.x - px, y: b.y - py, w: b.w + 2 * px, h: b.h + 2 * py };
}

/**
 * The button a tap at p presses: one it is exactly on, else the nearest one whose reach holds
 * p (so two small neighbours split the gap between them). Disabled buttons never reach.
 * @template {{x:number,y:number,w:number,h:number,hit:Function,disabled?:boolean}} B
 * @param {B[]} list
 * @returns {B|null}
 */
export function pick(list, p, min = TOUCH.min) {
  const exact = list.find((b) => b.hit(p));
  if (exact) return exact;
  let best = null;
  let bestD = Infinity;
  for (const b of list) {
    if (b.disabled || b.hidden) continue;
    const r = reach(b, min);
    if (p.x < r.x || p.x >= r.x + r.w || p.y < r.y || p.y >= r.y + r.h) continue;
    const dx = Math.max(b.x - p.x, 0, p.x - (b.x + b.w));
    const dy = Math.max(b.y - p.y, 0, p.y - (b.y + b.h));
    const d = Math.hypot(dx, dy);
    if (d < bestD) { best = b; bestD = d; }
  }
  return best;
}
