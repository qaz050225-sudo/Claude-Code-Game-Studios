// One texture family for the whole game (hallmark texture budget): a static scanline, the
// faint grain of the old monitors the 단속팀 still runs on. Never animated, never a bezel,
// at most TEXTURE.opacity, and kept to scene backgrounds (dialogue and the gacha room).

/** Scanline budget: a dark row every `every` px at `opacity` (<= 0.05 where text may sit over it). */
export const TEXTURE = { opacity: 0.05, every: 3 };

/** Lays the scanlines over a region, on whole pixel rows. */
export function drawScanlines(ctx, x, y, w, h, o = TEXTURE) {
  ctx.save();
  ctx.fillStyle = `rgba(0,0,0,${o.opacity})`;
  for (let yy = Math.round(y); yy < y + h; yy += o.every) ctx.fillRect(Math.round(x), yy, Math.round(w), 1);
  ctx.restore();
}
