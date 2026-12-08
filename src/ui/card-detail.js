// The text panel beside the card screens: name, cost, rarity, rules text, flavour.
import { PAL } from '../art/palette.js';
import { text, wrap, rule, leading } from '../engine/draw.js';
import { describeEffects, statusGlossary } from '../data/describe.js';
import { RARITY } from '../data/scrolls.js';
import { KIND_COLOR, cardTag } from './card-face.js';

/**
 * Draws card details in a column.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{card:object, kind:'skill'|'scroll'|'ult', owner?:string}} sel
 * @param {number} x @param {number} y @param {number} w
 */
export function drawCardDetail(ctx, sel, x, y, w) {
  if (!sel) return;
  const { card: c, kind } = sel;
  ctx.fillStyle = KIND_COLOR[kind]; ctx.fillRect(x, y, 12, 2);
  text(ctx, c.name, x, y + 8, { size: 16, bold: true, color: PAL.ink });
  const meta = [`의지 ${kind === 'ult' ? 0 : c.cost}`, cardTag(c, kind)];
  if (kind === 'scroll') meta.push(RARITY[c.rarity]);
  if (kind === 'ult') meta.push('혼향 게이지가 차면');
  if (sel.owner) meta.push(sel.owner);
  text(ctx, meta.join(' · '), x, y + 30, { size: 10, color: PAL.inkDim });
  rule(ctx, x, y + 46, w);
  let yy = y + 54;
  // rules text at body size (TYPE.body); glossary and flavour stay meta size
  for (const ln of wrap(ctx, describeEffects(c.effects), w, 12)) { text(ctx, ln, x, yy, { size: 12, color: PAL.ink }); yy += 18; }
  for (const g of statusGlossary(c.effects)) {
    yy += 4;
    for (const ln of wrap(ctx, g, w, 10)) { text(ctx, ln, x, yy, { size: 10, color: PAL.inkDim }); yy += leading(10, 13); }
  }
  if (c.flavor) {
    yy += 8;
    for (const ln of wrap(ctx, c.flavor, w, 10)) { text(ctx, ln, x, yy, { size: 10, color: PAL.inkFaint }); yy += leading(10, 14); }
  }
}
