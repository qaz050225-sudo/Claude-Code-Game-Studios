// Duel card pieces for the menu screens (deck, cards): a tile that shows the duel's own face,
// and the rules column beside it. The face is the one the board paints, so a card looks the
// same in the deck as in the hand.
import { PAL } from '../art/palette.js';
import { text, wrap, rule, leading } from '../engine/draw.js';
import { DEFS, KEYWORDS, PERSONALITY } from '../duel/cards.js';
import { cardFace } from '../duel/core.js';

export const DUEL_W = 60;
export const DUEL_H = 84;
const KIND = { ally: '동료', scroll: '스크롤', skill: '스킬' };

/** A pressable duel card face with an optional count badge above it. */
export class DuelTile {
  constructor(o) { Object.assign(this, { hover: false, selected: false, dim: false, badge: '' }, o); this.w = DUEL_W; this.h = DUEL_H; }
  hit(p) { return p.x >= this.x && p.x < this.x + this.w && p.y >= this.y && p.y < this.y + this.h; }
  draw(ctx) {
    const { x, y } = this;
    if (this.selected) { ctx.fillStyle = PAL.amberHi; ctx.fillRect(x - 2, y - 2, this.w + 4, this.h + 4); }
    else if (this.hover && !this.dim) { ctx.fillStyle = PAL.lineHi; ctx.fillRect(x - 1, y - 1, this.w + 2, this.h + 2); }
    ctx.globalAlpha = this.dim ? 0.4 : 1;
    ctx.drawImage(cardFace(this.id, this.w - 2, this.h - 2), x, y);
    ctx.globalAlpha = 1;
    if (this.badge) {
      const bw = this.badge.length * 6 + 8;
      ctx.fillStyle = '#000'; ctx.fillRect(x + this.w - bw, y - 13, bw, 12);
      ctx.fillStyle = this.selected ? PAL.amberHi : PAL.lineHi; ctx.fillRect(x + this.w - bw, y - 2, bw, 1);
      text(ctx, this.badge, x + this.w - bw / 2, y - 7, { size: 10, align: 'center', baseline: 'middle', color: PAL.ink, shadow: false, fixed: true });
    }
  }
}

/** One line of what a card is: kind, tribe or class, personality, stats. */
export function duelMeta(d) {
  const m = [`의지 ${d.cost}`, KIND[d.kind]];
  if (d.kind === 'ally') m.push(d.tribe, [d.per, ...(d.pers || [])].filter((p, i, a) => a.indexOf(p) === i).join('·'), `${d.atk}/${d.hp}`);
  if (d.kind === 'scroll' && d.cls) m.push(d.cls);
  return m.join(' · ');
}

/**
 * The rules column for one duel card.
 * @param {string} id @param {number} x @param {number} y @param {number} w
 * @param {string} [note] a last quiet line (who owns it, which combo brings it)
 */
export function drawDuelDetail(ctx, id, x, y, w, note) {
  const d = DEFS[id];
  if (!d) return;
  text(ctx, d.name, x, y + 8, { size: 16, bold: true, color: PAL.ink });
  text(ctx, duelMeta(d), x, y + 30, { size: 10, color: PAL.inkDim });
  rule(ctx, x, y + 46, w);
  let yy = y + 54;
  const body = (s, size, color, lh) => { for (const ln of wrap(ctx, s, w, size)) { text(ctx, ln, x, yy, { size, color }); yy += lh; } };
  if (d.text) body(d.text, 12, PAL.ink, 18);
  if (d.kind === 'skill' && d.eText) { yy += 4; body(`혼향: ${d.eText}`, 10, PAL.amber, leading(10, 14)); }
  const terms = [...(d.kind === 'ally' ? [d.per, ...(d.pers || [])] : []), ...(d.kws || [])].filter((k, i, a) => k && a.indexOf(k) === i);
  for (const k of terms) {
    const g = KEYWORDS[k] || (PERSONALITY[k] && PERSONALITY[k].text) || PERSONALITY[k];
    if (typeof g !== 'string') continue;
    yy += 4; body(`${k}: ${g}`, 10, PAL.inkDim, leading(10, 13));
  }
  if (note) { yy += 8; body(note, 10, PAL.inkFaint, leading(10, 13)); }
}
