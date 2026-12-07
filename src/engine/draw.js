// Drawing helpers in logical pixels: pixel font text, wrapping, framed panels, buttons.
import { PAL } from '../art/palette.js';

/**
 * The type scale (taste-skill): five steps on the pixel fonts' own grids, nothing in between.
 * meta 10 (Galmuri9), body 12 (Galmuri11), head 16 (screen and section titles),
 * banner 24 (2x body: victory, chapter names), title 48 (4x body: the game's name).
 * tests/unit/ui/type-scale.test.mjs keeps every `size:` in the interface on these steps.
 */
export const TYPE = { meta: 10, body: 12, head: 16, banner: 24, title: 48 };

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
 * A quiet panel (unslop): one flat tinted fill and a 1px hairline, no bevel, no glow.
 * `border` is the hairline colour; pass an accent only for the one thing that matters.
 */
export function panel(ctx, x, y, w, h, { fill = PAL.panel, border = PAL.line, alpha = 1 } = {}) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = border;
  ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1);
  ctx.fillRect(x, y + 1, 1, h - 2); ctx.fillRect(x + w - 1, y + 1, 1, h - 2);
  ctx.restore();
}

/**
 * A clickable button. Scenes keep a list of these; the scene manager handles hover and clicks.
 * Kinds (unslop): 'primary' is the one solid amber action on a screen, 'ghost' is a hairline
 * button, 'text' is a bare label with a short rule on hover. `selected` marks a chosen option.
 */
export class Button {
  /**
   * @param {{x:number,y:number,w:number,h:number,label:string,onClick:Function,size?:number,selected?:boolean,disabled?:boolean,accent?:string,sub?:string,kind?:'primary'|'ghost'|'text',align?:'center'|'left',padLeft?:number}} o
   */
  constructor(o) {
    Object.assign(this, { size: 12, selected: false, disabled: false, accent: PAL.amber, hover: false, down: 0, sub: '', kind: 'ghost', align: 'center' }, o);
  }

  /** True when a logical point is inside. */
  hit(p) {
    return !this.disabled && p.x >= this.x && p.x < this.x + this.w && p.y >= this.y && p.y < this.y + this.h;
  }

  /** Draws the button. `down` (seconds left of a press, set by the director) sinks it 1px. */
  draw(ctx) {
    const { w, h } = this;
    const x = this.x;
    const pressed = this.down > 0 && !this.disabled;
    const y = this.y + (pressed ? 1 : 0);
    const on = (this.hover || pressed) && !this.disabled;
    const cx = this.align === 'left' ? x + (this.padLeft || 12) : x + w / 2;
    const cy = this.sub ? y + h / 2 - 6 : y + h / 2;
    let color;
    let subColor = PAL.inkFaint;
    if (this.kind === 'primary' && !this.disabled) {
      // the one solid action: lighter on hover, a shade darker while the finger is down
      ctx.fillStyle = pressed ? PAL.amberLo : on ? PAL.amberHi : this.accent;
      ctx.fillRect(x, y, w, h);
      color = PAL.onAccent;
      subColor = '#4a3418';
    } else if (this.kind === 'text') {
      if (on || this.selected) { ctx.fillStyle = this.accent; ctx.fillRect(x, y + h - 2, Math.min(w, 16), 2); }
      color = this.disabled ? PAL.inkOff : this.selected || on ? PAL.ink : PAL.inkDim;
    } else {
      // ghost, and a disabled primary: a hairline box, so a grey slab never hides its label
      ctx.fillStyle = this.disabled ? 'rgba(14,12,18,0.72)' : pressed ? PAL.panelSel : this.selected ? PAL.panelSel : on ? PAL.panelHi : 'rgba(14,12,18,0.72)';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = this.disabled ? PAL.line : this.selected || pressed ? this.accent : on ? PAL.lineHi : PAL.line;
      ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1);
      ctx.fillRect(x, y + 1, 1, h - 2); ctx.fillRect(x + w - 1, y + 1, 1, h - 2);
      color = this.disabled ? PAL.inkOff : this.selected ? PAL.amberHi : on ? PAL.ink : PAL.inkDim;
      if (this.disabled) subColor = PAL.inkOff;
    }
    const solid = this.kind === 'primary' && !this.disabled;
    const align = this.align === 'left' ? 'left' : 'center';
    const tx = this.kind === 'text' && align === 'left' ? x : cx;
    text(ctx, this.label, tx, cy, { size: this.size, color, align, baseline: 'middle', bold: this.kind === 'primary' || this.size >= 14, shadow: !solid });
    if (this.sub) text(ctx, this.sub, tx, cy + 12, { size: 10, color: subColor, align, baseline: 'middle', shadow: false });
  }
}

/** A 1px hairline rule. */
export function rule(ctx, x, y, w, color = PAL.line) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), 1);
}
