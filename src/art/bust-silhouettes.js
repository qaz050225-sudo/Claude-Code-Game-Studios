// Bust silhouettes for supporting cast who have no illustration (가 팀장, 차장, 패거리 …).
// Same framing as the visual-novel busts (head and shoulders, cut at the text box), built
// from the character's existing silhouette recipe so hair, headwear, build and coat match
// what they look like in battle. Pixel art on a 104×112 grid, drawn at 2× next to the busts.
import { Mask, maskCanvas } from './silhouettes.js';

const BW = 104;
const BH = 112;
const PX = 2;
const cache = new Map();

/**
 * Builds the head-and-shoulders mask for a recipe.
 * @param {{build?:number, hair?:string, coat?:string, acc?:string}} r
 */
function bustMask(r) {
  const m = new Mask(BW, BH);
  const cx = 52;
  const b = r.build || 1;
  const hy = 40;                       // head centre
  const hrx = 15; const hry = 19;      // head radii
  const sh = 74;                       // shoulder line
  const sw = Math.round(36 * Math.min(1.35, b));
  // head, jaw, neck
  m.ellipse(cx, hy, hrx, hry);
  m.poly([[cx - 12, hy + 6], [cx + 12, hy + 6], [cx + 7, hy + 20], [cx - 7, hy + 20]]);
  m.ellipse(cx - hrx + 1, hy + 3, 3, 5);
  m.ellipse(cx + hrx - 1, hy + 3, 3, 5);
  m.rect(cx - 8, hy + 14, 17, 18);
  // shoulders and chest, cut by the frame
  m.poly([[cx - 10, sh - 10], [cx + 10, sh - 10], [cx + sw - 6, sh], [cx + sw, sh + 8], [cx + sw + 4, BH], [cx - sw - 4, BH], [cx - sw, sh + 8], [cx - sw + 6, sh]]);
  m.ellipse(cx - sw + 6, sh + 6, 9, 8);
  m.ellipse(cx + sw - 6, sh + 6, 9, 8);
  // coat: collars and shoulders tell the clothes apart
  switch (r.coat) {
    case 'jacket': case 'longcoat': case 'tailcoat':
      m.poly([[cx - 10, sh - 10], [cx - 3, BH - 18], [cx - 16, sh + 4]], 0);
      m.poly([[cx + 10, sh - 10], [cx + 3, BH - 18], [cx + 16, sh + 4]], 0);
      m.line(cx - 10, sh - 10, cx - 3, BH - 18, 1); m.line(cx + 10, sh - 10, cx + 3, BH - 18, 1);
      if (r.coat === 'longcoat') { m.poly([[cx - 14, sh - 14], [cx - 20, sh - 4], [cx - 9, sh - 6]]); m.poly([[cx + 14, sh - 14], [cx + 20, sh - 4], [cx + 9, sh - 6]]); }
      break;
    case 'vest': m.poly([[cx - 6, sh - 6], [cx, BH - 26], [cx + 6, sh - 6]], 0); m.line(cx - 6, sh - 6, cx, BH - 26, 1); m.line(cx + 6, sh - 6, cx, BH - 26, 1); break;
    case 'armor': m.ellipse(cx - sw + 4, sh + 2, 14, 10); m.ellipse(cx + sw - 4, sh + 2, 14, 10); break;
    case 'rags': for (let x = cx - sw; x < cx + sw; x += 7) m.poly([[x, BH], [x + 3, BH - 6], [x + 6, BH]], 0); m.ellipse(cx, sh - 4, 16, 6); break;
    case 'robe': case 'cloak': case 'cape': m.ellipse(cx, sh - 6, 20, 8); break;
    default: break;
  }
  // hair and headwear
  const top = hy - hry;
  switch (r.hair) {
    case 'bald': m.rect(cx + 5, top + 6, 3, 2, 0); m.set(cx + 6, top + 8, 1); break;
    case 'short': m.ellipse(cx, hy - 6, hrx + 2, hry - 4); break;
    case 'neat': m.ellipse(cx, hy - 6, hrx + 2, hry - 4); m.poly([[cx - hrx - 2, hy - 8], [cx + 2, top - 1], [cx - hrx, hy + 2]]); break;
    case 'long': m.ellipse(cx, hy - 5, hrx + 3, hry - 2); m.poly([[cx - hrx - 3, hy - 4], [cx + hrx + 3, hy - 4], [cx + hrx + 6, sh + 6], [cx - hrx - 6, sh + 6]]); break;
    case 'spiky':
      m.ellipse(cx, hy - 6, hrx + 2, hry - 4);
      for (let i = -3; i <= 3; i++) m.poly([[cx + i * 6 - 4, top + 6], [cx + i * 6 + 4, top + 6], [cx + i * 7 + (i > 0 ? 6 : i < 0 ? -6 : 0), top - 10 + Math.abs(i) * 2]]);
      break;
    case 'messy':
      m.ellipse(cx, hy - 6, hrx + 3, hry - 3);
      [[-13, -16], [-4, -21], [7, -20], [15, -12], [-17, -6], [18, -3]].forEach(([dx, dy]) => m.ellipse(cx + dx, hy + dy, 5, 4));
      break;
    case 'ponytail': m.ellipse(cx, hy - 6, hrx + 2, hry - 4); m.poly([[cx - 8, top + 6], [cx - 18, top + 4], [cx - 26, hy + 26], [cx - 18, hy + 28]]); break;
    case 'hood':
      m.ellipse(cx, hy - 2, hrx + 8, hry + 6);
      m.poly([[cx - hrx - 8, hy], [cx + hrx + 8, hy], [cx + sw - 4, sh + 4], [cx - sw + 4, sh + 4]]);
      m.ellipse(cx, hy + 4, hrx - 4, hry - 6, 0);   // the dark opening where the face is
      break;
    case 'cap': m.ellipse(cx, hy - 8, hrx + 2, hry - 7); m.rect(cx - hrx - 2, hy - 10, hrx * 2 + 4, 5); m.rect(cx + 2, hy - 8, hrx + 16, 4); break;
    case 'tophat': m.ellipse(cx, hy - 6, hrx + 2, hry - 4); m.rect(cx - hrx - 10, top + 4, hrx * 2 + 21, 4); m.rect(cx - hrx + 2, top - 22, hrx * 2 - 3, 27); break;
    case 'goggles': m.ellipse(cx, hy - 6, hrx + 3, hry - 3); m.rect(cx - hrx - 2, hy - 10, hrx * 2 + 5, 4); m.ellipse(cx - 6, hy - 8, 5, 4); m.ellipse(cx + 6, hy - 8, 5, 4); break;
    default: m.ellipse(cx, hy - 6, hrx + 2, hry - 4);
  }
  // a few accessories read at bust size
  if (r.acc === 'bat') m.line(cx + sw - 4, BH, cx + sw + 12, sh - 26, 4);
  if (r.acc === 'cup') { m.rect(cx + sw - 16, BH - 18, 10, 12); m.rect(cx + sw - 6, BH - 15, 3, 6); }
  if (r.acc === 'papers') m.rect(cx - sw + 6, BH - 20, 18, 14);
  return m;
}

/**
 * Draws a bust silhouette with its bottom-centre at (x, bottom).
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} recipe the character's silhouette recipe (src/story/cast.js)
 * @param {string} rim rim-light colour (dim it for listeners)
 * @param {{height?:number}} [opt] height to fit, rounded down to a whole pixel scale
 */
export function drawBustSilhouette(ctx, recipe, rim, x, bottom, opt = {}) {
  const key = JSON.stringify(recipe) + rim;
  let c = cache.get(key);
  if (!c) { c = maskCanvas(bustMask(recipe), rim); cache.set(key, c); }
  // scaled to stand as tall as the illustrated busts beside it
  const s = (opt.height || BH * PX) / BH;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(c, Math.round(x - (BW * s) / 2), Math.round(bottom - BH * s), Math.round(BW * s), Math.round(BH * s));
  ctx.restore();
}
