// The 행동력 readout shared by the lobby and the battle menus: a small pixel bolt and value/max.
import { PAL } from '../art/palette.js';
import { text, measure } from '../engine/draw.js';
import { drawIcon } from './card-face.js';
import { stamina } from '../data/modes.js';

/** Lightning bolt, 7×9. */
export const BOLT = ['...###.', '..###..', '.###...', '#######', '...###.', '..###..', '.###...', '.##....', '#......'];

/**
 * Draws 행동력 with its right edge (align 'right') or left edge at x.
 * @returns {number} the width drawn
 */
export function drawStamina(ctx, save, x, y, { align = 'right', label = true } = {}) {
  const s = stamina(save);
  const str = `${label ? '행동력 ' : ''}${s.value}/${s.max}`;
  const w = measure(ctx, str, 10) + 12;
  const x0 = align === 'right' ? x - w : x;
  drawIcon(ctx, BOLT, x0, y + 1, 1, s.value > 0 ? PAL.amberHi : PAL.inkFaint);
  text(ctx, str, x0 + 12, y, { size: 10, color: s.value > 0 ? PAL.ink : PAL.inkFaint });
  if (s.nextIn > 0 && align === 'right') {
    const sec = Math.ceil(s.nextIn / 1000);
    const left = `+1 ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    text(ctx, left, x - measure(ctx, left, 10), y + 12, { size: 10, color: PAL.inkFaint });
  }
  return w;
}
