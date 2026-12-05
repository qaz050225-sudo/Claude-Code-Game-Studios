// Drawing helpers in logical pixels: pixel font text, wrapping, framed panels, buttons.
import { PAL } from '../art/palette.js';

/** Builds a canvas font string for the pixel fonts (12 = Galmuri11, 10 = Galmuri9). */
export function font(size = 12, bold = false) {
  const family = size <= 10 ? 'Galmuri9' : 'Galmuri11';
  return `${bold ? 'bold ' : ''}${size}px ${family}, monospace`;
}

/**
 * Draws text with an optional 1px drop shadow.
 * @param {CanvasRenderingContext2D} ctx
 */
export function text(ctx, str, x, y, { size = 12, bold = false, color = PAL.ink, align = 'left', baseline = 'top', shadow = true, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = font(size, bold);
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  if (shadow) {
    ctx.fillStyle = '#000';
    ctx.fillText(str, Math.round(x) + 1, Math.round(y) + 1);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, Math.round(x), Math.round(y));
  ctx.restore();
}

/**
 * Wraps text to a width, breaking at spaces when it can and between Korean syllables when not.
 * @returns {string[]}
 */
export function wrap(ctx, str, maxW, size = 12, bold = false) {
  ctx.save();
  ctx.font = font(size, bold);
  const lines = [];
  for (const para of String(str).split('\n')) {
    let line = '';
    let lastSpace = -1;
    for (const ch of para) {
      const next = line + ch;
      if (ctx.measureText(next).width > maxW && line) {
        if (ch !== ' ' && lastSpace > 0) {
          lines.push(line.slice(0, lastSpace));
          line = line.slice(lastSpace + 1) + ch;
        } else {
          lines.push(line);
          line = ch === ' ' ? '' : ch;
        }
        lastSpace = line.lastIndexOf(' ');
      } else {
        line = next;
        if (ch === ' ') lastSpace = line.length - 1;
      }
    }
    lines.push(line);
  }
  ctx.restore();
  return lines;
}

/** Measures text width in logical pixels. */
export function measure(ctx, str, size = 12, bold = false) {
  ctx.save();
  ctx.font = font(size, bold);
  const w = ctx.measureText(str).width;
  ctx.restore();
  return w;
}

/**
 * A framed pixel panel with notched corners and an inner bevel.
 */
export function panel(ctx, x, y, w, h, { fill = PAL.panel, border = PAL.border, hi = PAL.panelHi, alpha = 1 } = {}) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = border;
  ctx.fillRect(x + 2, y, w - 4, h);
  ctx.fillRect(x, y + 2, w, h - 4);
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  ctx.fillStyle = hi;
  ctx.fillRect(x + 2, y + 2, w - 4, 1);
  ctx.fillRect(x + 2, y + 2, 1, h - 4);
  ctx.restore();
}

/**
 * A clickable button. Scenes keep a list of these; the scene manager handles hover and clicks.
 */
export class Button {
  /**
   * @param {{x:number,y:number,w:number,h:number,label:string,onClick:Function,size?:number,selected?:boolean,disabled?:boolean,accent?:string,sub?:string}} o
   */
  constructor(o) {
    Object.assign(this, { size: 12, selected: false, disabled: false, accent: PAL.amber, hover: false, sub: '' }, o);
  }

  /** True when a logical point is inside. */
  hit(p) {
    return !this.disabled && p.x >= this.x && p.x < this.x + this.w && p.y >= this.y && p.y < this.y + this.h;
  }

  /** Draws the button. */
  draw(ctx) {
    const on = this.selected || this.hover;
    panel(ctx, this.x, this.y, this.w, this.h, {
      fill: this.selected ? '#2a1d14' : on ? '#221c22' : PAL.panel,
      border: this.disabled ? '#2a2620' : on ? this.accent : PAL.border,
    });
    if (on && !this.disabled) {
      ctx.fillStyle = this.accent;
      ctx.fillRect(this.x + 4, this.y + Math.floor(this.h / 2) - 2, 2, 4);
    }
    const color = this.disabled ? PAL.inkFaint : this.selected ? PAL.amberHi : on ? PAL.ink : PAL.inkDim;
    const cy = this.sub ? this.y + this.h / 2 - 7 : this.y + this.h / 2;
    text(ctx, this.label, this.x + this.w / 2, cy, { size: this.size, color, align: 'center', baseline: 'middle', bold: this.size >= 14 });
    if (this.sub) text(ctx, this.sub, this.x + this.w / 2, cy + 13, { size: 10, color: PAL.inkFaint, align: 'center', baseline: 'middle' });
  }
}
