// The app icon: Camelot at a dusk that never ends, painted as lit planes (src/art/lit.js,
// the pixelcore method). Every size is laid out in fractions of the frame (law 10), so the
// same scene renders sharp at each icon size and is shown at whole-number scales.
//
// Spec (pixelcore DECISIONS, condensed)
//   FRAME     N×N art px (N = 48..128), shown ×1..×4; the tower's lit windows are the
//             smallest thing that must read (2 px)
//   PLANES    sky (emitted dusk bands, the low sun) · far skyline in haze 0.5 · the tower ·
//             near houses framing left and right · the wet street
//   SHAPES    one tall tower a little right of centre with a stepped crown and a spire; two
//             near houses with pitched slate roofs; a lamp post left of centre; a small
//             figure under it (the hero, a silhouette like every fighter)
//   MATERIALS stone tower, brick houses, slate roofs, cobbles laid in courses (floor flag)
//   LIGHT     warm key from the low sun behind left; cool ambient; real lamps: the street
//             lamp (pool on the cobbles and the house fronts) and the beacon on the spire;
//             lit windows in clusters, few; bloom from emitters only
//   PALETTE   the game's ramps (lit.js RAMPS) and its dusk sky; accent amber, rare
//   BANNED    outlines, painted shade, pasted bitmaps, lone pixels
import { createLitScene, rng, bloomOf } from './lit.js';

const SKY = ['#120a1a', '#1c0f22', '#2a1424', '#441a24', '#682824', '#963e28', '#c4622e', '#de8a3e'];

/**
 * Paints the icon scene into a new canvas of n×n art pixels.
 * @param {number} n frame size in art px
 * @param {{doc?:Document}} [o]
 * @returns {HTMLCanvasElement}
 */
export function paintAppIcon(n, { doc = document } = {}) {
  const f = (k) => Math.round(k * n);
  const px = Math.max(1, Math.round(n / 64)); // the smallest mark, whole px
  const R = rng(0xca3e107);
  const sc = createLitScene(n, n, {
    ambient: 0.2, ambientColor: '#6a3a50', key: { x: -0.75, y: -0.45, power: 0.42, color: '#ff8a4a' }, haze: '#3a1c26',
  });

  // ---------- sky: emitted bands with dithered seams, the low sun ----------
  const sky = sc.plane('sky');
  const horizon = f(0.68);
  const bh = horizon / SKY.length;
  SKY.forEach((c, k) => sky.emitRect(0, Math.floor(k * bh), n, Math.ceil(bh) + 1, c));
  for (let k = 1; k < SKY.length; k++) {
    const y = Math.floor(k * bh);
    for (let x = (k % 2) * px; x < n; x += px * 4) { sky.emitRect(x, y - px, px * 2, px, SKY[k]); sky.emitRect(x + px * 2, y, px * 2, px, SKY[k - 1]); }
  }
  sky.emitRect(0, horizon, n, n - horizon, SKY[SKY.length - 1]);
  const sun = { x: f(0.24), y: f(0.62) };
  sky.ellipse(sun.x, sun.y, f(0.1), f(0.1), null, 0, { emit: '#f2a050' });
  sky.ellipse(sun.x, sun.y, f(0.065), f(0.065), null, 0, { emit: '#ffd08a' });
  // a thin cloud bar across the sun, the sky's one calm detail
  sky.emitRect(sun.x - f(0.16), sun.y - f(0.03), f(0.22), px * 2, '#a84a34');
  sky.emitRect(sun.x - f(0.05), sun.y - f(0.06), f(0.2), px, '#b85a3a');
  for (let i = 0; i < Math.round(n / 10); i++) sky.emitRect(Math.floor(R() * n), Math.floor(R() * f(0.3)), px, px, R() < 0.4 ? '#6a5470' : '#3a2a44');

  // ---------- far skyline in haze ----------
  const far = sc.plane('far', { haze: 0.5 });
  const farBase = f(0.74);
  for (let x = -f(0.02); x < n;) {
    const w = f(0.06 + R() * 0.07);
    const h = f(0.07 + R() * 0.14);
    far.rect(x, farBase - h, w, h + f(0.1), 'far', 1);
    if (R() < 0.5) far.rect(x + Math.floor(w / 3), farBase - h - f(0.03), px * 2, f(0.03), 'far', 1); // a chimney or a mast
    for (let k = 0; k < 3; k++) if (R() < 0.4) far.emitRect(x + px * 2 + Math.floor(R() * Math.max(1, w - px * 4)), farBase - h + px * 3 + Math.floor(R() * Math.max(1, h - px * 6)), px * 2, px * 2, '#7a4428');
    x += w + px;
  }

  // ---------- the tower ----------
  const tw = sc.plane('tower');
  const tx = f(0.6); // centre
  const tW = f(0.17);
  const tTop = f(0.2);
  const ground = f(0.82);
  const stone = (x, y) => { const row = Math.floor(y / (px * 3)); const joint = ((x + (row % 2) * px * 3) % (px * 6)) < px || y % (px * 3) < px; return (joint ? -1 : 0) + (y > ground - f(0.12) ? -1 : 0); };
  tw.rect(tx - tW / 2, tTop, tW, ground - tTop, 'stone', stone);
  // a buttress each side, stepping in
  tw.rect(tx - tW / 2 - f(0.04), f(0.5), f(0.04), ground - f(0.5), 'stone', -1);
  tw.rect(tx + tW / 2, f(0.46), f(0.045), ground - f(0.46), 'stone', -1);
  // crown: a wider gallery with crenellations, then the spire
  const gy = tTop - f(0.035);
  tw.rect(tx - tW / 2 - f(0.025), gy, tW + f(0.05), f(0.045), 'stone', 1);
  for (let x = tx - tW / 2 - f(0.025); x < tx + tW / 2 + f(0.025); x += px * 4) tw.rect(x, gy - px * 2, px * 2, px * 2, 'stone', 1);
  tw.poly([[tx - f(0.06), gy - px * 2], [tx + f(0.06), gy - px * 2], [tx, f(0.04)]], 'slate', 1);
  tw.rect(tx - px / 2, f(0.015), px, f(0.03), 'metal', 2);
  // the beacon at the spire's foot: a real light
  tw.emitRect(tx - px, gy + px * 2, px * 2, px * 2, '#ffd894');
  sc.lamp({ x: tx, y: gy + px * 3, r: f(0.18), power: 0.8, color: '#ffc070', plane: 'tower' });
  // windows: a lit column up the face, in pairs, some dark
  const wins = [];
  for (let y = tTop + f(0.06); y < ground - f(0.14); y += f(0.075)) {
    for (const dx of [-f(0.04), f(0.025)]) {
      const lit = R() < 0.55;
      if (lit) tw.emitRect(tx + dx, y, px * 2, px * 3, R() < 0.3 ? '#ffd894' : '#f0a858');
      else tw.rect(tx + dx, y, px * 2, px * 3, 'glass', 1);
      if (lit) wins.push({ x: tx + dx + px, y: y + px });
    }
  }
  // the gate at the foot
  tw.rect(tx - f(0.03), ground - f(0.08), f(0.06), f(0.08), 'wood', 0);
  tw.ellipse(tx, ground - f(0.08), f(0.03), f(0.02), 'wood', 0);
  tw.emitRect(tx - px, ground - f(0.05), px * 2, px * 2, '#ffc070');

  // ---------- near houses, framing ----------
  const near = sc.plane('near');
  const house = (x0, w, top, roofDir) => {
    const brick = (x, y) => (((Math.floor(y / (px * 2)) % 2) * px * 2 + x) % (px * 6) < px ? -1 : 0);
    near.rect(x0, top, w, ground - top, 'brick', brick);
    // pitched slate roof, ridge toward the middle of the frame
    const rh = f(0.09);
    if (roofDir < 0) near.poly([[x0 - px * 2, top], [x0 + w + px * 2, top], [x0 + w + px * 2, top - rh]], 'slate', 0);
    else near.poly([[x0 - px * 2, top], [x0 + w + px * 2, top], [x0 - px * 2, top - rh]], 'slate', 0);
    // chimney
    const cx = roofDir < 0 ? x0 + w - f(0.06) : x0 + f(0.03);
    near.rect(cx, top - rh - f(0.02), f(0.03), rh, 'brick', 1);
    // windows in a grid, a few lit (clusters, never every one)
    for (let y = top + f(0.05); y < ground - f(0.1); y += f(0.085)) {
      for (let x = x0 + f(0.03); x < x0 + w - f(0.05); x += f(0.07)) {
        const lit = R() < 0.35;
        if (lit) { near.emitRect(x, y, px * 3, px * 4, '#ffc070'); near.rect(x - px, y + px * 4, px * 5, px, 'stone', 1); } else near.rect(x, y, px * 3, px * 4, 'glass', 1);
      }
    }
  };
  house(-f(0.02), f(0.26), f(0.44), -1);
  house(f(0.8), f(0.24), f(0.5), 1);

  // ---------- the street: cobbles in courses, wet, with a lamp ----------
  const st = sc.plane('street');
  const cob = (x, y) => {
    const row = Math.floor((y - ground) / (px * 2));
    const off = row % 2 ? px * 2 : 0;
    return ((x + off) % (px * 4) < px ? -1 : 0) + (row % 3 === 0 ? -1 : 0);
  };
  st.rect(0, ground, n, n - ground, 'stone', cob, { floor: true });
  st.rect(0, ground, n, px, 'stone', 1, { floor: true }); // the kerb
  // reflections: the sun and the lamp laid on the wet stones, broken in rows
  for (let y = ground + px * 3; y < n; y += px * 3) {
    const w = f(0.08) - (y - ground) / 3;
    if (w > px) st.emitRect(sun.x - w / 2 + ((y / px) % 2) * px, y, w, px, '#7a4030');
  }
  const lx = f(0.33);
  const ltop = f(0.5);
  st.rect(lx, ltop, px * 2, ground - ltop + px, 'metal', -1);
  st.rect(lx - px * 2, ground - px * 2, px * 6, px * 2, 'metal', 0);
  st.rect(lx - px * 2, ltop - px, px * 6, px * 2, 'metal', 1);
  st.emitRect(lx - px, ltop + px, px * 4, px * 3, '#ffe0a0');
  sc.lamp({ x: lx + px, y: ltop + px * 2, r: f(0.42), power: 1.1, color: '#ffb45a', plane: 'street', squash: 2.2 });
  for (let y = ground + px * 4; y < n; y += px * 3) {
    const w = Math.max(px, f(0.05) - (y - ground) / 4);
    st.emitRect(lx + px - w / 2, y, w, px, '#8a5a30');
  }
  // the hero waits under the lamp: a coat, a head, a shadow
  const hx = lx + f(0.08);
  const hh = f(0.13);
  st.rect(hx - px * 2, ground - hh + px * 4, px * 4, hh - px * 4, 'cloth', 0);
  st.poly([[hx - px * 3, ground - px], [hx + px * 3, ground - px], [hx + px * 2, ground - hh + px * 5], [hx - px * 2, ground - hh + px * 5]], 'cloth', 0);
  st.rect(hx - px * 3, ground - hh + px * 5, px, hh - px * 6, 'cloth', 2); // the cloak's lamp-side rim
  st.ellipse(hx, ground - hh + px * 2, px * 2, px * 2, 'leather', -1);
  st.rect(hx - px * 4, ground, px * 9, px, 'stone', -3, { floor: true });

  const baked = sc.bake();
  const out = doc.createElement('canvas');
  out.width = n; out.height = n;
  const g = out.getContext('2d');
  g.imageSmoothingEnabled = false;
  for (const p of baked.planes) g.drawImage(p.canvas, 0, 0);
  // bloom from the emitters only, blocky (whole art px)
  const bloom = bloomOf(baked, n, n, 0.5);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.55;
  g.drawImage(bloom, 0, 0, n, n);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  return out;
}
