// Backgrounds: every [배경] place painted as lit planes (src/art/places.js on src/art/lit.js,
// the pixelcore method), baked once per place and drawn at one art pixel per logical pixel,
// centred so any screen width shows the same middle. Motion is drawn per frame in whole
// pixels and held steps from shared causes: drifting smoke and steam, dust in lamp light,
// scenery passing a train window, and lamps that flicker together.
import { buildPlace, PW, H } from './places.js';
import { W } from '../engine/screen.js';

export { rng } from './lit.js';

const cache = new Map();

/** Held-step hash: the same answer for a whole step, for every lamp (one shared cause). */
const flickerOn = (t, salt = 0) => ((Math.floor(t * 8) + salt) * 2654435761 >>> 0) % 19 !== 0;

/**
 * A place ready to draw, baked on first use and kept.
 * @param {{raw?:string, place?:string, time?:string}} bg
 * @param {{horizon?:number, front?:boolean, kind?:string}} [opt]
 */
export function createStage(bg, opt = {}) {
  const key = `${(bg && (bg.raw || bg.place)) || ''}|${bg && bg.time}|${opt.horizon || 200}|${opt.front ? 1 : 0}|${opt.kind || ''}`;
  if (cache.has(key)) return cache.get(key);
  const place = buildPlace(bg, opt);
  const mo = place.motion;
  const hazeRgb = place.T.env.haze || '#14121e';
  const puffs = Array.from({ length: mo.smoke || (mo.steam ? 6 : 0) }, (_, i) => ({ x: (i * 197) % PW, y: 0, w: 50 + (i * 37) % 70, sp: 2 + (i % 3), ph: i }));
  puffs.forEach((p, i) => { const [a, b] = mo.smokeY || [60, 140]; p.y = a + ((i * 53) % Math.max(1, b - a)); });

  const left = () => Math.round((PW - W) / 2);

  const stage = {
    place,
    /**
     * Draws every plane but the front one.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} t seconds
     * @param {number} [cam] camera x offset in px (sway and shake), scaled by each plane's parallax
     * @param {number} [camY]
     */
    draw(ctx, t, cam = 0, camY = 0) {
      ctx.imageSmoothingEnabled = false;
      const lit = flickerOn(t);
      for (const p of place.planes) {
        if (p.id === 'front') continue;
        const x = -left() - Math.round(cam * p.par);
        const y = Math.round(camY * p.par);
        const img = !lit && p.dim ? p.dim : p.canvas;
        if (mo.scroll === p.id) {
          // scenery passing the window, one whole px per held step
          const off = Math.floor(t * 24) % PW;
          ctx.drawImage(img, x - off, y); ctx.drawImage(img, x - off + PW, y);
        } else ctx.drawImage(img, x, y);
        if (p.id === 'mid' || p.id === 'far' || (mo.steam && p.id === 'roof')) this.drawAir(ctx, t, p.par, cam);
      }
      if (mo.dust) this.drawDust(ctx, t);
    },
    /** Smoke or steam: soft clusters of the place's own haze colour, moving a px per step. */
    drawAir(ctx, t, par, cam) {
      if (!puffs.length || par === 0.1 && mo.steam) return;
      ctx.fillStyle = mo.steam ? 'rgba(200,190,180,0.07)' : `${hazeRgb}`;
      ctx.globalAlpha = mo.steam ? 1 : 0.35;
      for (const s of puffs) {
        const x = Math.round(((s.x + Math.floor(t * s.sp)) % (PW + s.w)) - s.w - left() - cam * par * 0.5);
        const y = Math.round(s.y - (mo.steam ? Math.floor(t * 3 + s.ph * 7) % 40 : 0));
        ctx.fillRect(x, y, s.w, 6); ctx.fillRect(x + 8, y - 4, s.w - 18, 4); ctx.fillRect(x + 14, y + 6, s.w - 30, 2);
      }
      ctx.globalAlpha = 1;
    },
    /** Dust turning in the lamp light, 2 px motes, held steps. */
    drawDust(ctx, t) {
      ctx.fillStyle = 'rgba(255,214,150,0.35)';
      for (let i = 0; i < 14; i++) {
        const step = Math.floor(t * 3 + i * 0.37);
        const x = Math.round(W / 2 - 90 + ((i * 61 + step * (i % 2 ? 1 : -1)) % 180 + 180) % 180);
        const y = Math.round(80 + ((i * 29 + step) % 120));
        ctx.fillRect(x, y, 2, 2);
      }
    },
    /** The nearest plane, drawn after the characters so it frames them. */
    drawFront(ctx, t, cam = 0) {
      const p = place.planes.find((q) => q.id === 'front');
      if (p) ctx.drawImage(p.canvas, -left() - Math.round(cam * p.par), 0);
    },
  };
  cache.set(key, stage);
  return stage;
}

/**
 * Draws a background filling the screen (used by dialogue, title, story and settings).
 * @param {CanvasRenderingContext2D} ctx screen context (logical units)
 */
export function drawBackground(ctx, bg, t) {
  createStage(bg).draw(ctx, t);
}

/** Background size, for layout. */
export const BG_H = H;
