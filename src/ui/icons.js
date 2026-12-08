// Drawn pixel icons (hallmark, impeccable: never a font glyph or an emoji as an icon). A glyph
// such as ‹ or ◆ takes its weight and baseline from the font, so it sits differently from
// every drawn mark around it; these are rows of '#', drawn on the logical pixel grid.

/** Icons as rows of '#', each a few px, so they sit at body-text height. */
export const PIXEL_ICONS = {
  left: ['...#', '..##', '.###', '####', '.###', '..##', '...#'],
  right: ['#...', '##..', '###.', '####', '###.', '##..', '#...'],
  up: ['..#..', '.###.', '#####', '..#..', '..#..'],
  down: ['..#..', '..#..', '#####', '.###.', '..#..'],
  gem: ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...'],
  gemEmpty: ['...#...', '..#.#..', '.#...#.', '#.....#', '.#...#.', '..#.#..', '...#...'],
  star: ['..#..', '..#..', '#####', '.###.', '.#.#.'],
  dot: ['.###.', '#####', '#####', '#####', '.###.'],
  dotEmpty: ['.###.', '#...#', '#...#', '#...#', '.###.'],
};

/** Width a chip's leading arrow takes, with its gap. */
export const ARROW_W = 7;

/** Size of an icon in logical px at `px` per cell. */
export function iconSize(name, px = 1) {
  const rows = PIXEL_ICONS[name];
  return { w: rows[0].length * px, h: rows.length * px };
}

/** Draws an icon with its top-left at (x, y), on whole pixels. */
export function drawPixelIcon(ctx, name, x, y, color, px = 1) {
  const rows = PIXEL_ICONS[name];
  ctx.fillStyle = color;
  x = Math.round(x); y = Math.round(y);
  rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') ctx.fillRect(x + i * px, y + j * px, px, px); });
}

/** Draws an icon centred on (cx, cy). */
export function drawPixelIconAt(ctx, name, cx, cy, color, px = 1) {
  const { w, h } = iconSize(name, px);
  drawPixelIcon(ctx, name, cx - w / 2, cy - h / 2, color, px);
}

/**
 * Draws n icons in a row, `gap` px apart, its top at y; align 'left' starts at x, 'center'
 * centres on x, 'right' ends at x.
 * @returns {number} the row's width
 */
export function drawIconRow(ctx, name, n, x, y, color, { align = 'left', gap = 1, px = 1 } = {}) {
  const { w } = iconSize(name, px);
  const total = n > 0 ? n * w + (n - 1) * gap : 0;
  const x0 = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  for (let k = 0; k < n; k++) drawPixelIcon(ctx, name, x0 + k * (w + gap), y, color, px);
  return total;
}
