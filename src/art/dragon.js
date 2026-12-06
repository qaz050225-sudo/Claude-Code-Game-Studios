// 트리스탄의 독룡: the raid boss too big for the screen. Only its head, chest (with the gem)
// and front claw show, coming in from the right edge; the rest of it is off screen.
// Drawn like every fighter here: a near-black mass with a coloured rim light on the edges
// that face the party (left, top), snapped to whole pixels and a few colours.
//
//   drawDragon(ctx, ox, floorY, { t, broken: {head, gem, claw}, flash: {head, gem, claw}, hit })
//   DRAGON_PARTS  where each targetable part sits, relative to (ox, floorY)

/** Size of the visible dragon: it is anchored to the right edge of the screen. */
export const DRAGON_W = 300;
export const DRAGON_H = 214;

/**
 * Each targetable part: x (centre) and y (bottom) from the dragon's origin (its left edge on
 * the floor), its height and half width (hit box), and where its HP bar goes.
 */
export const DRAGON_PARTS = {
  head: { x: 66, y: -136, h: 58, hw: 54 },
  gem: { x: 192, y: -78, h: 40, hw: 26 },
  claw: { x: 124, y: 0, h: 52, hw: 48 },
};

const DARK = '#0a0b0c';
const DARK2 = '#121614';
const RIM = '#6fae5a';
const RIM_HI = '#a8e08a';
const SCALE_C = '#1c2a1c';
const DEAD_RIM = '#3a3a36';

const cache = new Map();

/** Fills a path from points [[x, y], ...]. */
function poly(g, pts) {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fill();
}

/** Rim then mass: the shape in the rim colour, the dark mass over it nudged right and down. */
function lit(g, pts, rim, dx = 2, dy = 2) {
  g.fillStyle = rim; poly(g, pts);
  g.fillStyle = DARK; poly(g, pts.map(([x, y]) => [x + dx, y + dy]));
}

/** Snaps a canvas to hard alpha so it reads as pixel art. */
function harden(cv) {
  const g = cv.getContext('2d');
  const im = g.getImageData(0, 0, cv.width, cv.height);
  const d = im.data;
  for (let i = 3; i < d.length; i += 4) d[i] = d[i] >= 110 ? 255 : 0;
  g.putImageData(im, 0, 0);
  return cv;
}

function canvas(w, h) {
  const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  return cv;
}

/** The body: chest, belly scales, wing edge, hind leg; coordinates with the floor at DRAGON_H. */
function bodySprite(gemBroken) {
  const key = `body${gemBroken ? 1 : 0}`;
  if (cache.has(key)) return cache.get(key);
  const cv = canvas(DRAGON_W + 20, DRAGON_H + 4);
  const g = cv.getContext('2d');
  const F = DRAGON_H;
  // wing, folded, behind the body
  lit(g, [[232, F - 150], [262, F - 212], [300, F - 214], [330, F - 200], [330, F - 120], [280, F - 130]], RIM, 3, 3);
  // hind leg on the ground at the right edge
  lit(g, [[262, F - 70], [300, F - 80], [330, F - 60], [330, F], [252, F], [256, F - 20]], RIM);
  // the trunk: a big chest bulging toward the party
  lit(g, [[176, F - 176], [214, F - 192], [270, F - 186], [330, F - 170], [330, F - 40], [276, F - 30], [226, F - 34], [178, F - 58], [158, F - 96], [160, F - 140]], RIM, 3, 3);
  // belly plates down the chest: lighter bands
  g.fillStyle = SCALE_C;
  for (let k = 0; k < 7; k++) {
    const y = F - 160 + k * 16;
    g.fillRect(166 + Math.round(Math.abs(k - 3) * 3), y, 34 - Math.abs(k - 3) * 2, 3);
  }
  // spines along the back
  g.fillStyle = RIM;
  for (let k = 0; k < 5; k++) poly(g, [[200 + k * 24, F - 188 + k], [208 + k * 24, F - 204 + k], [216 + k * 24, F - 187 + k]]);
  // gem socket
  g.fillStyle = '#05060a';
  poly(g, [[192, F - 124], [208, F - 100], [192, F - 76], [176, F - 100]]);
  if (gemBroken) {
    g.fillStyle = '#2a1e2c';
    poly(g, [[192, F - 118], [203, F - 100], [192, F - 82], [181, F - 100]]);
    g.fillStyle = '#05060a';
    g.fillRect(186, F - 104, 12, 2); g.fillRect(190, F - 112, 2, 20);
  }
  harden(cv);
  cache.set(key, cv);
  return cv;
}

/** The long neck and the head, snout to the left; broken: dim rim, eye out, jaw slack. */
function headSprite(broken) {
  const key = `head${broken ? 1 : 0}`;
  if (cache.has(key)) return cache.get(key);
  const cv = canvas(DRAGON_W, DRAGON_H + 4);
  const g = cv.getContext('2d');
  const F = DRAGON_H;
  const rim = broken ? DEAD_RIM : RIM;
  const drop = broken ? 10 : 0;
  // neck: from the chest up and over to the head
  lit(g, [[166, F - 150], [150, F - 176], [120, F - 190], [96, F - 186 + drop], [100, F - 166 + drop], [126, F - 166], [150, F - 150], [160, F - 120]], rim, 2, 2);
  // skull
  lit(g, [[60, F - 198 + drop], [96, F - 204 + drop], [118, F - 192 + drop], [112, F - 164 + drop], [82, F - 154 + drop], [56, F - 162 + drop]], rim, 2, 2);
  // snout and upper jaw reaching left
  lit(g, [[16, F - 186 + drop], [62, F - 196 + drop], [60, F - 172 + drop], [24, F - 172 + drop], [12, F - 178 + drop]], rim, 2, 2);
  // lower jaw, open a little (slack when broken)
  lit(g, [[22, F - 166 + drop], [66, F - 168 + drop], [84, F - 154 + drop + (broken ? 6 : 0)], [40, F - 154 + drop + (broken ? 8 : 0)]], rim, 2, 1);
  // teeth
  g.fillStyle = broken ? '#5a5a52' : '#d8d8c0';
  for (let k = 0; k < 5; k++) g.fillRect(24 + k * 8, F - 172 + drop, 2, 3);
  // horns sweeping back
  g.fillStyle = rim;
  poly(g, [[92, F - 202 + drop], [128, F - 224 + drop], [140, F - 222 + drop], [104, F - 196 + drop]]);
  poly(g, [[76, F - 202 + drop], [96, F - 222 + drop], [104, F - 220 + drop], [86, F - 198 + drop]]);
  // nostril
  g.fillStyle = '#05060a'; g.fillRect(18, F - 184 + drop, 3, 2);
  harden(cv);
  cache.set(key, cv);
  return cv;
}

/** The front leg and its talons, planted on the floor. */
function clawSprite(broken) {
  const key = `claw${broken ? 1 : 0}`;
  if (cache.has(key)) return cache.get(key);
  const cv = canvas(DRAGON_W, DRAGON_H + 4);
  const g = cv.getContext('2d');
  const F = DRAGON_H;
  const rim = broken ? DEAD_RIM : RIM;
  // upper leg from the chest
  lit(g, [[150, F - 92], [184, F - 80], [176, F - 40], [150, F - 30], [132, F - 50]], rim, 2, 2);
  // foot
  lit(g, [[96, F - 22], [130, F - 52], [172, F - 40], [176, F - 6], [160, F], [96, F]], rim, 2, 2);
  // talons pointing at the party
  g.fillStyle = broken ? '#4a4a44' : '#d8d8c0';
  for (let k = 0; k < 3; k++) poly(g, [[100 + k * 18, F - 8], [80 + k * 18, F], [100 + k * 18, F]]);
  if (broken) { g.fillStyle = '#05060a'; g.fillRect(136, F - 40, 14, 2); g.fillRect(144, F - 34, 2, 12); }
  harden(cv);
  cache.set(key, cv);
  return cv;
}

/**
 * Draws the dragon with its left edge at ox and its feet on floorY.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} ox
 * @param {number} floorY
 * @param {{t?:number, broken?:Record<string,boolean>, flash?:Record<string,number>, nudge?:Record<string,number>, alpha?:number}} o
 */
export function drawDragon(ctx, ox, floorY, o = {}) {
  const t = o.t || 0;
  const br = o.broken || {};
  const fl = o.flash || {};
  const nd = o.nudge || {};
  const top = floorY - DRAGON_H;
  const breath = Math.floor((t * 1.1) % 2); // a held 1 px rise and fall
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(Math.round(ox + 80), floorY - 2, DRAGON_W, 4);
  const blit = (cv, dx, dy, flash) => {
    ctx.drawImage(cv, Math.round(ox + dx), Math.round(top + dy));
    if (flash > 0) {
      ctx.save();
      ctx.globalAlpha *= Math.min(1, flash * 4);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(cv, Math.round(ox + dx), Math.round(top + dy));
      ctx.restore();
    }
  };
  blit(bodySprite(!!br.gem), nd.gem || 0, -breath, fl.gem);
  blit(clawSprite(!!br.claw), nd.claw || 0, 0, fl.claw);
  blit(headSprite(!!br.head), nd.head || 0, -breath * 2, fl.head);
  // the gem's glow and the eye are lights, drawn over the masses
  if (!br.gem) {
    const p = 0.55 + 0.45 * Math.round((Math.sin(t * 2.2) * 0.5 + 0.5) * 3) / 3;
    const gx = Math.round(ox + 192 + (nd.gem || 0)); const gy = Math.round(floorY - 100 - breath);
    ctx.fillStyle = `rgba(200,106,214,${(0.18 * p).toFixed(3)})`; ctx.fillRect(gx - 18, gy - 26, 36, 52);
    ctx.fillStyle = '#7a2a8a'; poly(ctx, [[gx, gy - 22], [gx + 14, gy], [gx, gy + 22], [gx - 14, gy]]);
    ctx.fillStyle = '#c86ad6'; poly(ctx, [[gx, gy - 16], [gx + 9, gy], [gx, gy + 16], [gx - 9, gy]]);
    ctx.fillStyle = '#f0c8ff'; ctx.fillRect(gx - 4, gy - 10, 3, 6);
  }
  if (!br.head) {
    const ex = Math.round(ox + 84 + (nd.head || 0)); const ey = Math.round(floorY - 186 - breath * 2);
    ctx.fillStyle = 'rgba(255,216,96,0.25)'; ctx.fillRect(ex - 3, ey - 2, 9, 6);
    ctx.fillStyle = '#ffd860'; ctx.fillRect(ex, ey, 4, 2);
    // a thin drip of venom from the jaw
    const drip = Math.floor((t * 3) % 6);
    ctx.fillStyle = RIM_HI; ctx.fillRect(Math.round(ox + 40 + (nd.head || 0)), floorY - 152 - breath * 2 + drip * 2, 2, 3);
  }
  ctx.restore();
}
