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
        if (mo.curtain && p.id === mo.curtain.plane) this.drawCurtain(ctx, t, x, y);
        if (mo.curtain && p.id === 'plant') this.drawMasts(ctx, t, x, y);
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
    /**
     * Light behind the curtain wall on the top floor: a source inside swells, holds and
     * ebbs in a slow loop with a stutter now and then; each glass panel takes a stepped
     * share of it by distance (4 ramp steps, the lowest dithered), so the mullions stand dark
     * against the glow, and it spills onto the deck in dithered rows. The masts' red lamps blink.
     * Whole px, held steps (12 a second).
     * @param {number} x0 the plane's screen x
     */
    drawCurtain(ctx, t, x0, y0) {
      const c = mo.curtain;
      const step = Math.floor(t * 12);
      const u = (step / 12) % 6;
      // swell 0–2 s, hold to 3.6 s, ebb to 6 s; a held-step stutter dims it now and then
      let I = u < 2 ? 0.35 + 0.65 * (u / 2) : u < 3.6 ? 1 : 1 - 0.65 * ((u - 3.6) / 2.4);
      if (((step * 2654435761) >>> 0) % 17 === 0) I *= 0.6;
      const RAMP = ['90,40,24', '150,68,34', '206,104,52', '238,152,86', '255,204,148', '255,236,206'];
      const sx = x0 + (c.x0 + c.x1) / 2 + Math.round(Math.sin(Math.floor(t * 2) * 0.3) * 24);
      const sy = y0 + c.y1 - 30;
      const reach = (c.x1 - c.x0) * (0.3 + 0.24 * I);
      for (let px = c.x0; px < c.x1; px += c.col) {
        const gx = x0 + px + 2; const gw = c.col - c.mull;
        const dx = (gx + gw / 2 - sx) / reach;
        for (let py = c.y0; py < c.y1; py += c.row) {
          const top = y0 + py + c.tran; const gh = Math.min(c.row, c.y1 - py) - c.tran;
          // two-px rows: the glow falls off inside the panel too, in whole ramp steps
          for (let y = top; y < top + gh; y += 2) {
            const d = Math.hypot(dx, ((y - sy) * 1.7) / reach);
            const k = Math.max(0, 1 - d) * I;
            const lv = Math.floor(k * RAMP.length * 1.1);
            if (lv <= 0) continue;
            ctx.fillStyle = `rgba(${RAMP[Math.min(RAMP.length, lv) - 1]},${(0.28 + Math.min(lv, 6) * 0.08).toFixed(2)})`;
            if (lv === 1) { for (let x = gx + ((y >> 1) & 1) * 2; x < gx + gw; x += 4) ctx.fillRect(x, y, 2, 2); } else ctx.fillRect(gx, y, gw, 2);
          }
        }
      }
      // spill on the deck in front of the glass, fading row by row
      for (let r = 0; r < 14; r++) {
        const a = 0.16 * I * (1 - r / 14);
        if (a < 0.02) break;
        ctx.fillStyle = `rgba(${RAMP[2]},${a.toFixed(3)})`;
        const half = Math.round(reach * (0.9 - r * 0.02));
        for (let x = -half; x < half; x += 4) if (((x >> 2) + r) & 1 || r < 4) ctx.fillRect(Math.round(sx + x), y0 + c.floorY + 3 + r * 2, 4, 2);
      }
    },
    /** The masts' red air lamps, one blink a second. */
    drawMasts(ctx, t, x0, y0) {
      if (Math.floor(t * 12) % 12 >= 3) return;
      for (const m of mo.curtain.masts) {
        ctx.fillStyle = 'rgba(255,58,42,0.25)'; ctx.fillRect(x0 + m.x - 3, y0 + m.y - 2, 6, 6);
        ctx.fillStyle = '#ff3a2a'; ctx.fillRect(x0 + m.x - 1, y0 + m.y, 2, 2);
      }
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
