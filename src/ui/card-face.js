// Card faces, shared by the battle hand, the card codex and the deck screen.
// A face is painted once at the screen's pixel density into its own canvas and cached by
// the caller. Skill cards are amber, scroll cards blue, the 혼향 ultimate blood red.
import { PAL } from '../art/palette.js';
import { panel, text, wrap } from '../engine/draw.js';
import { CATEGORY } from '../data/scrolls.js';
import { STATUSES } from '../data/statuses.js';

/** Card size in logical px. */
export const CARD_W = 56;
export const CARD_H = 84;
export const KIND_COLOR = { skill: PAL.amber, scroll: PAL.gear, ult: PAL.bloodHi };
export const KIND_FILL = { skill: '#1e1610', scroll: '#111823', ult: '#2a0e0c' };

/** 12×12 pixel icons for the card art window, by skill type or scroll category. */
export const ICONS = {
  attack: ['..........##', '.........###', '........###.', '.......###..', '..#...###...', '..##.###....', '...####.....', '....##......', '...####.....', '..##..##....', '.##.........', '##..........'],
  defense: ['..########..', '.##########.', '.##########.', '.####..####.', '.###....###.', '.####..####.', '.##########.', '..########..', '..########..', '...######...', '....####....', '.....##.....'],
  support: ['.....##.....', '.....##.....', '..#..##..#..', '...#.##.#...', '....####....', '############', '############', '....####....', '...#.##.#...', '..#..##..#..', '.....##.....', '.....##.....'],
  fire: ['.....#......', '.....##.....', '....###.....', '....####....', '...#####.#..', '..#######...', '..########..', '.####..###..', '.###....###.', '.###....###.', '..###..###..', '...######...'],
  heal: ['....####....', '....####....', '....####....', '....####....', '############', '############', '############', '############', '....####....', '....####....', '....####....', '....####....'],
  debuff: ['....####....', '..########..', '.###....###.', '##...##...##', '#...####...#', '#...####...#', '##...##...##', '.###....###.', '..########..', '....####....', '..#..#..#...', '.#..#..#....'],
  buff: ['.....##.....', '....####....', '...######...', '..########..', '.####..####.', '####.##.####', '....####....', '....####....', '....####....', '....####....', '....####....', '....####....'],
  utility: ['.########...', '.#......##..', '.#.####.###.', '.#........#.', '.#.######.#.', '.#........#.', '.#.######.#.', '.#........#.', '.#.#####..#.', '.#........#.', '.##########.', '............'],
  companion: ['..##....##..', '.####..####.', '.####..####.', '..##....##..', '............', '.####..####.', '######.#####', '######.#####', '######.#####', '............', '............', '............'],
};
export const SCROLL_ICON = { attack: 'fire', heal: 'heal', debuff: 'debuff', buff: 'buff', utility: 'utility', companion: 'companion' };


/** Draws a bitmap icon of '#' rows. */
export function drawIcon(g, rows, x, y, px, color) {
  g.fillStyle = color;
  rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') g.fillRect(x + i * px, y + j * px, px, px); });
}

/** The one number a card is mostly about, shown under its name. */
export function cardHint(c) {
  const d = c.effects.find((e) => e.t === 'dmg' && e.v);
  if (d) return `피해 ${d.v}${d.hits > 1 ? `×${d.hits}` : ''}`;
  const g = c.effects.find((e) => e.t === 'status' && e.s === 'guard');
  if (g) return `방어 ${g.v}`;
  const h = c.effects.find((e) => e.t === 'heal');
  if (h) return `회복 ${h.v}`;
  const s = c.effects.find((e) => e.t === 'status');
  if (s && STATUSES[s.s]) return `${STATUSES[s.s].name} ${s.v}`;
  return '';
}

/** The type label on the strip at the bottom of a card. */
export function cardTag(c, kind) {
  if (kind === 'scroll') return CATEGORY[c.category] || '스크롤';
  if (kind === 'ult') return '필살';
  return { attack: '공격', defense: '방어', support: '보조' }[c.type] || '스킬';
}

/**
 * Paints a card face.
 * @param {object} c card data
 * @param {'skill'|'scroll'|'ult'} kind
 * @param {{cost?:number, dim?:boolean, scale?:number}} [o]
 * @returns {HTMLCanvasElement}
 */
export function paintCardFace(c, kind, o = {}) {
  const S = o.scale || 2;
  const cost = o.cost ?? (kind === 'ult' ? 0 : c.cost);
  const dim = !!o.dim;
  const cv = document.createElement('canvas');
  cv.width = CARD_W * S; cv.height = CARD_H * S;
  const g = cv.getContext('2d');
  g.setTransform(S, 0, 0, S, 0, 0);
  g.imageSmoothingEnabled = false;
  const color = KIND_COLOR[kind];
  panel(g, 0, 0, CARD_W, CARD_H, { fill: KIND_FILL[kind], border: dim ? '#3a3430' : color });
  // art window
  g.fillStyle = '#07060a'; g.fillRect(5, 14, CARD_W - 10, 26);
  g.fillStyle = kind === 'scroll' ? '#16202e' : kind === 'ult' ? '#3a1210' : '#2a1c12';
  for (let y = 15; y < 39; y += 2) g.fillRect(6, y, CARD_W - 12, 1);
  const icon = kind === 'scroll' ? ICONS[SCROLL_ICON[c.category]] || ICONS.utility : kind === 'ult' ? ICONS.support : ICONS[c.type] || ICONS.support;
  drawIcon(g, icon, CARD_W / 2 - 12 + 1, 15 + 1, 2, '#000');
  drawIcon(g, icon, CARD_W / 2 - 12, 15, 2, dim ? '#5a524c' : kind === 'ult' ? PAL.lamp : color);
  // cost gem
  g.fillStyle = '#000'; g.fillRect(1, 1, 15, 15);
  g.fillStyle = dim ? '#4a4440' : color; g.fillRect(2, 2, 13, 13);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(3, 3, 4, 2);
  text(g, String(cost), 8.5, 9, { size: 10, bold: true, align: 'center', baseline: 'middle', color: '#140e0a', shadow: false, fixed: true });
  // name and number
  wrap(g, c.name, CARD_W - 8, 10, false, true).slice(0, 2).forEach((ln, k) => text(g, ln, CARD_W / 2, 42 + k * 10, { size: 10, align: 'center', color: dim ? PAL.inkFaint : PAL.ink, shadow: false, fixed: true }));
  const hint = cardHint(c);
  if (hint) text(g, hint, CARD_W / 2, 68, { size: 10, align: 'center', color: dim ? '#6a5a40' : PAL.amberHi, shadow: false, fixed: true });
  // type label: quiet text in the top-right corner beside the cost (it was a 7px strip that
  // clipped its own 10px label; unslop: a label is text, not another box inside the card)
  text(g, cardTag(c, kind), CARD_W - 4, 4, { size: 10, align: 'right', color: dim ? PAL.inkOff : PAL.inkDim, shadow: false, fixed: true });
  return cv;
}

const cache = new Map();
/** Forgets every painted face (the colours or the text size changed). */
export function clearFaceCache() { cache.clear(); }
/** A cached face for the given card, kind, cost, dim state and pixel scale. */
export function cachedFace(c, kind, o = {}) {
  const key = `${c.id || c.name}|${kind}|${o.cost ?? ''}|${!!o.dim}|${o.scale || 2}`;
  if (!cache.has(key)) cache.set(key, paintCardFace(c, kind, o));
  return cache.get(key);
}

/**
 * A card you can point at and press, drawn by the scene director like a button.
 * badge: small text in the bottom-right corner (copies held, in deck).
 */
export class CardTile {
  constructor(o) { Object.assign(this, { hover: false, selected: false, dim: false, badge: '', scale: () => 2 }, o); this.w = CARD_W; this.h = CARD_H; }
  hit(p) { return p.x >= this.x && p.x < this.x + this.w && p.y >= this.y && p.y < this.y + this.h; }
  draw(ctx) {
    // hover is one signal on the tile itself, a hairline ring; nothing moves (hallmark gate 11)
    const x = this.x; const y = this.y;
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x + 2, y + 3, this.w, this.h);
    if (this.selected) { ctx.fillStyle = PAL.amberHi; ctx.fillRect(x - 2, y - 2, this.w + 4, this.h + 4); }
    else if (this.hover && !this.dim) { ctx.fillStyle = PAL.lineHi; ctx.fillRect(x - 1, y - 1, this.w + 2, this.h + 2); }
    ctx.drawImage(cachedFace(this.card, this.kind, { dim: this.dim, scale: this.scale() }), x, y, this.w, this.h);
    if (this.badge) {
      const bw = this.badge.length * 6 + 8;
      // sits on the gap above the card, clear of the type label in its top-right corner
      ctx.fillStyle = '#000'; ctx.fillRect(x + this.w - bw, y - 13, bw, 12);
      ctx.fillStyle = this.selected ? PAL.amberHi : PAL.lineHi; ctx.fillRect(x + this.w - bw, y - 2, bw, 1);
      text(ctx, this.badge, x + this.w - bw / 2, y - 7, { size: 10, align: 'center', baseline: 'middle', color: PAL.ink, shadow: false, fixed: true });
    }
  }
}
