// Layered battle backdrop, built the pixelcore way (.claude/skills/pixelcore): a stack of depth
// planes, each with its own value range, haze share and parallax; light from real sources
// (street lamps) laid as stepped, dithered pools instead of painted shading; motion on every
// plane in whole pixels and held steps (drifting smoke, flickering lamps, a slow camera sway).
// Native 640×360, one art pixel per logical pixel, so the scale-1 silhouettes sit in it cleanly.
//
//   const stage = createBattleStage(bg);      // bg: {raw, place, time} from the dialogue
//   stage.draw(ctx, t, camX, camY);           // camX/camY: shake, in px
import { rng } from './backgrounds.js';

const W = 640;
const H = 360;
const M = 40;                 // margin each side so parallax never shows an edge
/** Floor line and where fighters stand. */
export const HORIZON = 196;
export const FLOOR_Y = 236;

/** Plane order far → near, with parallax share and haze share (pixelcore law 5: depth is planes). */
const PLANES = [
  { id: 'sky', par: 0, haze: 0 },
  { id: 'far', par: 0.12, haze: 0.55 },
  { id: 'mid', par: 0.3, haze: 0.3 },
  { id: 'near', par: 0.55, haze: 0.1 },
  { id: 'floor', par: 0.7, haze: 0 },
  { id: 'front', par: 1.25, haze: 0 },
];

const THEMES = {
  night: {
    sky: ['#05050b', '#080812', '#0c0b18', '#110f1e', '#171424', '#1d1829'],
    far: '#12101a', farLit: '#4a3220', mid: '#1a161e', midRim: '#2c2532', near: '#120f14', nearRim: '#3a2c26',
    brick: ['#1e1719', '#261c1e', '#2e2224'], win: '#f0a858', winDim: '#4a3020',
    floor: ['#141116', '#1a161b', '#211b20', '#292126', '#312729'], floorHi: '#3d3030',
    haze: [26, 22, 36], lamp: '#ffb85a', pool: [255, 168, 80], moon: true,
  },
  dusk: {
    sky: ['#1a1022', '#2e1626', '#4a1c24', '#6e2a24', '#9c4428', '#c86a30'],
    far: '#2a1620', farLit: '#a85a2a', mid: '#24161c', midRim: '#6a3424', near: '#160e12', nearRim: '#7a4028',
    brick: ['#2a1a1a', '#34201e', '#3e2622'], win: '#ffc070', winDim: '#5a3020',
    floor: ['#1c1214', '#24171a', '#2d1d1e', '#372424', '#412a28'], floorHi: '#5a3a30',
    haze: [120, 56, 44], lamp: '#ffc070', pool: [255, 150, 70], sun: true,
  },
};

function plane(w = W + 2 * M, h = H) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return { c, g };
}

/** Dithered stepped mix of a haze colour over a plane (pixelcore: haze share per plane, no smooth gradient). */
function hazeOver(g, w, h, rgb, share, fromY, toY) {
  if (share <= 0) return;
  g.globalCompositeOperation = 'source-atop';   // tint only what the plane painted
  for (let y = fromY; y < toY; y++) {
    const k = share * (0.6 + 0.4 * ((y - fromY) / Math.max(1, toY - fromY)));
    g.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${k.toFixed(3)})`;
    g.fillRect(0, y, w, 1);
  }
  g.globalCompositeOperation = 'source-over';
}

function paintSky(T, R) {
  const { c, g } = plane();
  const bands = T.sky;
  const bh = Math.ceil(HORIZON / bands.length);
  bands.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, i * bh, c.width, bh + 1); });
  for (let i = 1; i < bands.length; i++) {
    g.fillStyle = bands[i];
    for (let x = i % 2; x < c.width; x += 2) g.fillRect(x, i * bh - 1, 1, 1);
    g.fillStyle = bands[i - 1];
    for (let x = (i + 1) % 2; x < c.width; x += 4) g.fillRect(x, i * bh, 1, 1);
  }
  g.fillStyle = bands[bands.length - 1];
  g.fillRect(0, bands.length * bh, c.width, H);
  if (T.moon) {
    g.fillStyle = '#cfc6b0'; g.fillRect(470, 34, 14, 14); g.fillRect(468, 36, 18, 10); g.fillRect(472, 32, 10, 18);
    g.fillStyle = '#a89e88'; g.fillRect(474, 38, 3, 3); g.fillRect(478, 43, 2, 2);
    for (let i = 0; i < 60; i++) { g.fillStyle = R() < 0.3 ? '#8a8494' : '#4a4656'; g.fillRect(Math.floor(R() * c.width), Math.floor(R() * 110), 1, 1); }
  }
  if (T.sun) {
    g.fillStyle = '#f0a050'; g.fillRect(150, 150, 40, 30); g.fillRect(146, 154, 48, 26); g.fillStyle = '#ffd08a'; g.fillRect(156, 156, 28, 30);
  }
  return c;
}

/** A row of buildings: varied widths, roofs and chimneys, windows in clusters, rim on the key side. */
function paintRow(g, R, { base, minH, maxH, col, rim, lit, win, winDim, windows, chimneys, wmin = 26, wmax = 70 }) {
  const width = g.canvas.width;
  let x = -10;
  while (x < width) {
    const w = Math.floor(wmin + R() * (wmax - wmin));
    const h = Math.floor(minH + R() * (maxH - minH));
    const top = base - h;
    g.fillStyle = col;
    g.fillRect(x, top, w, h + 4);
    const roof = R();
    if (roof < 0.3) { for (let k = 0; k < 8; k++) g.fillRect(x + k, top - 8 + k, w - 2 * k, 1); }
    else if (roof < 0.5) { g.fillRect(x + 2, top - 4, w - 4, 4); }
    if (chimneys && R() < 0.6) { const cx = x + 4 + Math.floor(R() * (w - 10)); g.fillRect(cx, top - 14 - Math.floor(R() * 10), 5, 24); }
    if (rim) { g.fillStyle = rim; g.fillRect(x, top, 2, h); }
    if (windows) {
      for (let wy = top + 6; wy < base - 8; wy += 9) {
        for (let wx = x + 5; wx < x + w - 6; wx += 8) {
          const r = R();
          if (r < lit) { g.fillStyle = win; g.fillRect(wx, wy, 3, 4); }
          else if (r < lit + 0.25) { g.fillStyle = winDim; g.fillRect(wx, wy, 3, 4); }
        }
      }
    }
    x += w + (R() < 0.25 ? Math.floor(R() * 8) : 0);
  }
}

function paintFar(T, R) {
  const { c, g } = plane();
  paintRow(g, R, { base: HORIZON + 4, minH: 50, maxH: 120, col: T.far, lit: 0.04, win: T.farLit, winDim: T.far, windows: true, chimneys: true, wmin: 20, wmax: 54 });
  hazeOver(g, c.width, H, T.haze, 0.45, 0, HORIZON + 4);
  return c;
}

function paintMid(T, R) {
  const { c, g } = plane();
  paintRow(g, R, { base: HORIZON + 2, minH: 34, maxH: 86, col: T.mid, rim: T.midRim, lit: 0.12, win: T.win, winDim: T.winDim, windows: true, chimneys: false, wmin: 40, wmax: 90 });
  // hanging signs and pipes: small, few, on the calm facades
  for (let i = 0; i < 6; i++) {
    const x = Math.floor(R() * c.width); const y = HORIZON - 30 - Math.floor(R() * 30);
    g.fillStyle = T.midRim; g.fillRect(x, y, 14, 7); g.fillStyle = T.mid; g.fillRect(x + 2, y + 2, 10, 3);
  }
  hazeOver(g, c.width, H, T.haze, 0.22, 0, HORIZON + 2);
  return c;
}

/** Near walls framing the alley, with brick courses and two lamp posts (the light sources). */
function paintNear(T, R, lamps) {
  const { c, g } = plane();
  const walls = [[0, 120], [c.width - 130, c.width]];
  for (const [x0, x1] of walls) {
    g.fillStyle = T.near; g.fillRect(x0, 24, x1 - x0, HORIZON - 20);
    for (let y = 28; y < HORIZON + 2; y += 6) {
      const off = (y / 6) % 2 ? 0 : 9;
      for (let x = x0 - off; x < x1; x += 18) {
        g.fillStyle = T.brick[Math.floor(R() * 3)];
        g.fillRect(Math.max(x0, x + 1), y + 1, Math.min(16, x1 - x - 1), 4);
      }
    }
    // the inner edge catches the lamp
    g.fillStyle = T.nearRim;
    if (x0 === 0) g.fillRect(x1 - 2, 24, 2, HORIZON - 20); else g.fillRect(x0, 24, 2, HORIZON - 20);
    // a doorway
    const dx = x0 === 0 ? 40 : x0 + 50;
    g.fillStyle = '#07060a'; g.fillRect(dx, HORIZON - 52, 30, 54);
    g.fillStyle = T.nearRim; g.fillRect(dx - 2, HORIZON - 54, 34, 2);
  }
  for (const l of lamps) {
    const x = l.x + M;
    g.fillStyle = '#0a090c'; g.fillRect(x - 1, l.top, 3, FLOOR_Y - l.top - 30);
    g.fillRect(x - 4, FLOOR_Y - 34, 9, 4);
    g.fillRect(x, l.top, 12 * l.dir, 2);
    g.fillStyle = '#2a2420'; g.fillRect(x + 10 * l.dir - 3, l.top + 2, 7, 6);
  }
  return c;
}

/** Cobbles in rows that grow toward the viewer (a tilted plane), lit later by the lamp pools. */
function paintFloor(T, R) {
  const { c, g } = plane();
  g.fillStyle = T.floor[0]; g.fillRect(0, HORIZON, c.width, H - HORIZON);
  let y = HORIZON;
  let row = 0;
  while (y < H) {
    const h = Math.max(2, Math.round(2 + (y - HORIZON) * 0.07));
    const sw = Math.round(h * 2.4);
    const off = row % 2 ? Math.floor(sw / 2) : 0;
    const shade = T.floor[Math.min(T.floor.length - 1, 1 + Math.floor(((y - HORIZON) / (H - HORIZON)) * (T.floor.length - 1)))];
    for (let x = -off; x < c.width; x += sw) {
      const v = R();
      g.fillStyle = v < 0.15 ? T.floor[1] : shade;
      g.fillRect(x + 1, y + 1, sw - 2, h - 1);
      if (h >= 4) { g.fillStyle = T.floorHi; g.fillRect(x + 2, y + 1, Math.max(2, sw - 5), 1); }
    }
    y += h; row++;
  }
  // a puddle that reflects the sky band above it
  g.fillStyle = T.sky[3]; g.fillRect(260 + M, 300, 70, 4); g.fillRect(268 + M, 304, 54, 3);
  g.fillStyle = T.sky[5]; g.fillRect(276 + M, 301, 20, 1);
  return c;
}

/** Foreground: dark posts and a railing at the screen edges, the nearest plane. */
function paintFront(T) {
  const { c, g } = plane(W + 2 * M + 60);
  g.fillStyle = '#040306';
  g.fillRect(0, 0, 34, H); g.fillRect(34, 250, 30, 8);
  g.fillRect(c.width - 40, 0, 40, H); g.fillRect(c.width - 70, 250, 30, 8);
  for (let x = 6; x < 64; x += 12) g.fillRect(x, 258, 4, H);
  for (let x = c.width - 64; x < c.width; x += 12) g.fillRect(x, 258, 4, H);
  g.fillStyle = T.nearRim; g.fillRect(33, 0, 1, 250); g.fillRect(c.width - 41, 0, 1, 250);
  // chains hanging from the top
  g.fillStyle = '#0a080c';
  for (let y = 0; y < 60; y += 4) { g.fillRect(90, y, 2, 3); g.fillRect(c.width - 110, y, 2, 3); }
  return c;
}

/** A light pool as stepped, dithered rings (no smooth gradient, pixelcore law 6). */
function poolSprite(rgb, rx, ry) {
  const { c, g } = plane(rx * 2, ry * 2);
  const steps = [0.08, 0.14, 0.22, 0.32];
  steps.forEach((a, i) => {
    const k = 1 - i / steps.length;
    g.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
    for (let y = -ry; y < ry; y++) {
      const half = Math.floor(rx * k * Math.sqrt(Math.max(0, 1 - (y / (ry * k)) ** 2)));
      if (!half) continue;
      const dither = (y + i) % 2;
      g.fillRect(rx - half + dither, ry + y, half * 2 - dither, 1);
    }
  });
  return c;
}

/**
 * Builds the stage for a dialogue background.
 * @param {{raw?:string, place?:string, time?:string}} bg
 */
export function createBattleStage(bg = {}) {
  const time = bg.time === 'dusk' || /해 질|노을|해질/.test(bg.raw || '') ? 'dusk' : 'night';
  const T = THEMES[time];
  const R = rng(time === 'dusk' ? 77 : 31);
  const lamps = [{ x: 96, top: 96, dir: 1 }, { x: 548, top: 92, dir: -1 }];
  const layers = {
    sky: paintSky(T, R), far: paintFar(T, R), mid: paintMid(T, R),
    near: paintNear(T, R, lamps), floor: paintFloor(T, R), front: paintFront(T),
  };
  const floorPool = poolSprite(T.pool, 110, 26);
  const wallPool = poolSprite(T.pool, 30, 30);
  const smoke = Array.from({ length: 5 }, (_, i) => ({ x: R() * W, y: 40 + R() * 90, w: 60 + R() * 80, sp: 2 + R() * 3, ph: i }));

  return {
    time,
    /**
     * Draws every plane with parallax, the lamp light, drifting smoke and the horizon haze.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} t seconds
     * @param {number} [shakeX] @param {number} [shakeY]
     */
    draw(ctx, t, shakeX = 0, shakeY = 0) {
      // the camera sways in held whole-pixel steps (pixelcore law 9)
      const sway = Math.round(Math.sin(Math.floor(t * 4) / 4 * 0.35) * 6);
      const cam = sway + shakeX;
      ctx.imageSmoothingEnabled = false;
      for (const p of PLANES) {
        const off = Math.round(-M - cam * p.par);
        const dy = Math.round(shakeY * p.par);
        if (p.id === 'front') continue;
        ctx.drawImage(layers[p.id], off, dy);
        if (p.id === 'mid') {
          // smoke drifts across the far half, one whole pixel at a time
          for (const s of smoke) {
            const x = Math.round(((s.x + Math.floor(t * s.sp)) % (W + s.w)) - s.w + off * 0.2);
            ctx.fillStyle = `rgba(${T.haze[0] + 30},${T.haze[1] + 26},${T.haze[2] + 30},0.10)`;
            ctx.fillRect(x, Math.round(s.y), Math.round(s.w), 6);
            ctx.fillRect(x + 8, Math.round(s.y) - 3, Math.round(s.w) - 20, 3);
          }
        }
      }
      // lamps: each a real light with a flicker in held steps, lighting the floor and the wall behind it
      const nearOff = Math.round(-cam * 0.55);
      const floorOff = Math.round(-cam * 0.7);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      lamps.forEach((l, i) => {
        const step = Math.floor(t * 8 + i * 3);
        const flick = (step * 2654435761 >>> 0) % 17 === 0 ? 0.55 : 1;
        ctx.globalAlpha = flick;
        ctx.drawImage(floorPool, l.x + floorOff - 110 + 10 * l.dir, FLOOR_Y - 18);
        ctx.drawImage(wallPool, l.x + nearOff - 30 + 10 * l.dir, l.top - 24);
      });
      ctx.restore();
      lamps.forEach((l, i) => {
        const step = Math.floor(t * 8 + i * 3);
        const on = (step * 2654435761 >>> 0) % 17 !== 0;
        ctx.fillStyle = on ? T.lamp : '#7a5a30';
        ctx.fillRect(l.x + nearOff + 10 * l.dir - 2, l.top + 4, 5, 3);
      });
      // horizon haze band
      for (let y = HORIZON - 14; y < HORIZON + 10; y += 2) {
        ctx.fillStyle = `rgba(${T.haze[0]},${T.haze[1]},${T.haze[2]},0.10)`;
        ctx.fillRect(0, y, W, 1);
      }
    },

    /** The nearest plane, drawn after the fighters so it frames them. */
    drawFront(ctx, t, shakeX = 0) {
      const sway = Math.round(Math.sin(Math.floor(t * 4) / 4 * 0.35) * 6);
      ctx.drawImage(layers.front, Math.round(-M - 30 - (sway + shakeX) * 1.25), 0);
    },
  };
}
