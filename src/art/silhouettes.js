// Pixel silhouettes built from a recipe (height, build, hair, coat, accessory), so every
// character reads apart by outline alone. Drawn on a 56×104 grid, lit by a 1px rim of
// the character's colour from the upper right, then scaled up by whole numbers.
import { PAL } from './palette.js';

const GW = 56;
const GH = 104;

/** A boolean pixel grid with simple shape fills (also used by the dialogue busts). */
export class Mask {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8Array(w * h); }
  set(x, y, v = 1) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = v; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : 0; }
  rect(x, y, w, h, v = 1) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, v); }
  ellipse(cx, cy, rx, ry, v = 1) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx; const dy = (y - cy) / ry;
        if (dx * dx + dy * dy <= 1.05) this.set(x, y, v);
      }
    }
  }
  /** Fills a convex or concave polygon by scanlines. */
  poly(pts, v = 1) {
    const ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i]; const [x1, y1] = pts[(i + 1) % pts.length];
        if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) xs.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x <= Math.round(xs[k + 1]); x++) this.set(x, y, v);
    }
  }
  line(x0, y0, x1, y1, thick = 1, v = 1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 || 1;
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n; const y = y0 + ((y1 - y0) * i) / n;
      this.rect(Math.round(x - (thick - 1) / 2), Math.round(y - (thick - 1) / 2), thick, thick, v);
    }
  }
}

/**
 * Builds the silhouette mask for a recipe.
 * @param {{height:number, build:number, hair:string, coat:string, acc:string}} r
 */
function buildMask(r) {
  const m = new Mask(GW, GH);
  const cx = 28;
  const ground = GH - 2;
  const Ht = Math.min(98, r.height || 86);
  const b = r.build || 1;
  const top = ground - Ht;
  const hy = top + 7;
  const sh = hy + 9;
  const hip = top + Math.round(Ht * 0.56);
  const sw = Math.round(7.5 * b);
  const hw = Math.round(5.5 * b);
  const hand = hip + 5;

  // body
  m.ellipse(cx, hy, 5, 6.5);
  m.rect(cx - 2, hy + 5, 5, 5);
  m.poly([[cx - sw, sh], [cx + sw, sh], [cx + hw, hip], [cx - hw, hip]]);
  m.ellipse(cx - sw + 1, sh + 2, 2.5, 2.5);
  m.ellipse(cx + sw - 1, sh + 2, 2.5, 2.5);
  m.poly([[cx - sw - 2, sh + 1], [cx - sw + 1, sh + 1], [cx - hw, hand], [cx - hw - 4, hand]]);
  m.poly([[cx + sw - 1, sh + 1], [cx + sw + 2, sh + 1], [cx + hw + 4, hand], [cx + hw, hand]]);
  m.poly([[cx - hw, hip - 1], [cx - 1, hip - 1], [cx - 1, ground], [cx - hw + 1, ground]]);
  m.poly([[cx + 1, hip - 1], [cx + hw, hip - 1], [cx + hw - 1, ground], [cx + 1, ground]]);
  m.rect(cx - hw, ground - 1, hw, 2);
  m.rect(cx + 1, ground - 1, hw, 2);

  // coat
  switch (r.coat) {
    case 'jacket': m.poly([[cx - sw, sh + 2], [cx + sw, sh + 2], [cx + hw + 2, hip + 6], [cx - hw - 2, hip + 6]]); break;
    case 'longcoat': m.poly([[cx - sw, sh + 1], [cx + sw, sh + 1], [cx + sw + 4, ground - 10], [cx - sw - 4, ground - 10]]); break;
    case 'tailcoat': m.poly([[cx - hw, hip - 2], [cx + hw, hip - 2], [cx + hw + 4, ground - 16], [cx + 2, hip + 8], [cx - 2, hip + 8], [cx - hw - 4, ground - 16]]); break;
    case 'armor': m.poly([[cx - sw - 2, sh], [cx + sw + 2, sh], [cx + hw + 2, hip + 3], [cx - hw - 2, hip + 3]]); m.ellipse(cx - sw, sh + 1, 4, 3); m.ellipse(cx + sw, sh + 1, 4, 3); break;
    case 'robe': m.poly([[cx - sw, sh + 1], [cx + sw, sh + 1], [cx + sw + 3, ground - 2], [cx - sw - 3, ground - 2]]); break;
    case 'tunic': m.poly([[cx - sw, sh + 2], [cx + sw, sh + 2], [cx + hw + 3, hip + 8], [cx - hw - 3, hip + 8]]); break;
    case 'cape': m.poly([[cx - sw - 1, sh], [cx + sw + 1, sh], [cx + sw + 7, ground - 4], [cx - sw - 7, ground - 4]]); break;
    case 'cloak': m.poly([[cx - sw, sh], [cx + sw, sh], [cx + sw + 5, ground - 8], [cx + 1, ground - 12], [cx - sw - 5, ground - 6]]); break;
    case 'overalls': m.rect(cx - hw - 1, hip - 3, hw * 2 + 3, 3); m.rect(cx + hw, hip - 2, 3, 4); break;
    case 'rags':
      m.poly([[cx - sw, sh + 2], [cx + sw, sh + 2], [cx + hw + 3, hip + 7], [cx - hw - 3, hip + 7]]);
      for (let x = cx - hw - 3; x <= cx + hw + 3; x += 3) m.rect(x, hip + 6, 1, 2, 0);
      break;
    case 'vest': m.poly([[cx - sw, sh + 2], [cx + sw, sh + 2], [cx + hw + 1, hip + 3], [cx - hw - 1, hip + 3]]); break;
    default: break;
  }

  // hair / headwear
  switch (r.hair) {
    case 'short': m.ellipse(cx, hy - 2, 5.5, 5); break;
    case 'neat': m.ellipse(cx, hy - 2, 5.5, 5); m.rect(cx - 6, hy - 2, 2, 4); break;
    case 'long': m.ellipse(cx, hy - 2, 6, 5.5); m.poly([[cx - 6, hy - 1], [cx + 6, hy - 1], [cx + 7, hy + 14], [cx - 7, hy + 14]]); break;
    case 'spiky':
      m.ellipse(cx, hy - 2, 5.5, 5);
      for (let i = -2; i <= 2; i++) m.poly([[cx + i * 3 - 2, hy - 4], [cx + i * 3 + 2, hy - 4], [cx + i * 3 + (i > 0 ? 3 : -1), hy - 10]]);
      break;
    case 'messy': m.ellipse(cx, hy - 2, 6, 5); m.ellipse(cx - 5, hy - 5, 2.5, 2); m.ellipse(cx + 4, hy - 7, 2.5, 2); m.ellipse(cx + 6, hy - 2, 2, 2); break;
    case 'ponytail': m.ellipse(cx, hy - 2, 5.5, 5); m.poly([[cx - 4, hy - 4], [cx - 7, hy - 3], [cx - 11, hy + 12], [cx - 8, hy + 13]]); break;
    case 'hood': m.ellipse(cx, hy, 7, 8); m.poly([[cx - 2, hy - 7], [cx + 2, hy - 7], [cx + 4, hy - 11]]); break;
    case 'tophat': m.ellipse(cx, hy - 2, 5.5, 5); m.rect(cx - 8, hy - 6, 17, 2); m.rect(cx - 5, hy - 16, 11, 11); break;
    case 'goggles': m.ellipse(cx, hy - 2, 6, 5.5); m.ellipse(cx - 6, hy - 1, 2.5, 2.5); m.ellipse(cx + 6, hy - 1, 2.5, 2.5); m.ellipse(cx + 2, hy - 8, 3, 2); break;
    case 'cap': m.ellipse(cx, hy - 2, 5.5, 5); m.rect(cx - 6, hy - 4, 16, 2); break;
    case 'bald': break;
    default: m.ellipse(cx, hy - 2, 5.5, 5);
  }

  // accessories
  const rh = cx + hw + 3; // right hand x
  const lh = cx - hw - 3;
  switch (r.acc) {
    case 'baton': m.line(rh, hand, rh + 6, hand + 12, 2); break;
    case 'staff': m.line(rh + 2, top - 4, rh + 2, ground, 2); m.ellipse(rh + 2, top - 6, 3, 3); m.rect(rh - 1, top - 1, 7, 1); break;
    case 'fists': m.ellipse(lh, hand, 3.5, 3.5); m.ellipse(rh, hand, 3.5, 3.5); break;
    case 'sword': m.line(cx - sw - 1, hip, cx + sw + 4, top - 8, 2); m.line(cx - sw - 3, hip - 6, cx - sw + 4, hip - 1, 1); break;
    case 'shortsword': m.line(lh - 1, hand - 2, lh - 8, hand + 10, 2); break;
    case 'spear': m.line(lh - 2, top - 14, lh - 2, ground, 1); m.poly([[lh - 5, top - 12], [lh + 1, top - 12], [lh - 2, top - 20]]); break;
    case 'crossbow': m.rect(rh - 4, sh + 8, 16, 2); m.line(rh + 10, sh + 2, rh + 13, sh + 9, 1); m.line(rh + 10, sh + 16, rh + 13, sh + 10, 1); break;
    case 'cannon': m.rect(cx + 2, sh - 5, 20, 6); m.rect(cx + 20, sh - 6, 3, 8); m.ellipse(cx + 4, sh - 2, 4, 4); break;
    case 'scythe': m.line(lh - 2, ground - 2, lh + 4, top - 10, 1); m.poly([[lh + 4, top - 10], [lh - 12, top - 4], [lh - 14, top], [lh + 3, top - 7]]); break;
    case 'cane': m.line(rh + 1, hand, rh + 3, ground, 1); m.ellipse(rh + 1, hand - 1, 1.5, 1.5); break;
    case 'bat': m.line(rh, hand, rh + 10, hand - 14, 2); break;
    case 'bag': m.rect(lh - 4, hand - 2, 6, 7); break;
    case 'papers': m.rect(rh - 1, hand - 6, 5, 7); break;
    case 'cup': m.rect(rh - 1, hand - 3, 3, 4); break;
    default: break;
  }
  return m;
}

const cache = new Map();

/**
 * Returns a small canvas holding the silhouette (56×104), cached per recipe.
 * @param {object} recipe silhouette recipe
 * @param {string} rim rim-light colour
 */
export function silhouetteSprite(recipe, rim) {
  const key = JSON.stringify(recipe) + rim;
  if (cache.has(key)) return cache.get(key);
  const c = maskCanvas(buildMask(recipe), rim);
  cache.set(key, c);
  return c;
}

/**
 * Paints a mask as a silhouette: near-black body, a 1px rim of light on the upper-right
 * edges (the key light), a dim edge on the lower-left.
 * @param {Mask} m
 * @param {string} rim
 * @returns {HTMLCanvasElement}
 */
export function maskCanvas(m, rim) {
  const c = document.createElement('canvas');
  c.width = m.w; c.height = m.h;
  const g = c.getContext('2d');
  const img = g.createImageData(m.w, m.h);
  const body = hex(PAL.silhouette);
  const edge = hex('#1a1820');
  const light = hex(rim);
  for (let y = 0; y < m.h; y++) {
    for (let x = 0; x < m.w; x++) {
      if (!m.get(x, y)) continue;
      let col = body;
      if (!m.get(x + 1, y) || !m.get(x, y - 1)) col = light;
      else if (!m.get(x - 1, y) || !m.get(x, y + 1)) col = edge;
      const i = (y * m.w + x) * 4;
      img.data[i] = col[0]; img.data[i + 1] = col[1]; img.data[i + 2] = col[2]; img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** Silhouette grid size, for layout. */
export const SIL_W = GW;
export const SIL_H = GH;

function hex(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Draws a silhouette with its feet at (x, footY), scaled by a whole number.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{flip?:boolean, lying?:boolean}} [opt]
 */
export function drawSilhouette(ctx, recipe, rim, x, footY, scale = 3, opt = {}) {
  const spr = silhouetteSprite(recipe, rim);
  const w = GW * scale; const h = GH * scale;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (opt.lying) {
    ctx.translate(Math.round(x), Math.round(footY));
    ctx.rotate(-Math.PI / 2);
    ctx.drawImage(spr, -w / 2 + 4 * scale, -h / 2, w, h);
  } else {
    ctx.translate(Math.round(x), Math.round(footY - h));
    if (opt.flip) { ctx.scale(-1, 1); }
    ctx.drawImage(spr, -w / 2, 0, w, h);
  }
  ctx.restore();
}
