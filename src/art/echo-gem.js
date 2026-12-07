// The 잔향석 over the gacha altar (taste-skill "dithered object"): a cut gem computed as 3D
// facets, lit by one key light from the upper left, and stamped into pixels with a 4×4
// ordered (Bayer) dither over a five-tone ramp. No sprite: every frame is computed, then
// cached. The gem has six-fold symmetry, so 12 frames over 60° read as a full turn.

/** Ramp from shade to glint, cool like the stones on the attendance card. */
export const GEM_RAMP = ['#16202b', '#34506a', '#6a8cab', '#9ab0c8', '#e4edf5'];
/** Frames per sixth of a turn, frames per second, and the gem's half width in px. */
export const GEM = { frames: 12, fps: 8, r: 15 };

const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const KEY = norm([-0.55, -0.75, 0.6]);

function norm(v) { const l = Math.hypot(v[0], v[1], v[2]); return v.map((x) => x / l); }
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

/** The gem's facets for a turn angle: a short crown over a long pavilion, six sides. */
function facets(angle) {
  const tilt = 0.32;
  const ct = Math.cos(tilt); const st = Math.sin(tilt);
  const turn = (p) => {
    const ca = Math.cos(angle); const sa = Math.sin(angle);
    const x = p[0] * ca + p[2] * sa; const z = -p[0] * sa + p[2] * ca;
    return [x, p[1] * ct - z * st, p[1] * st + z * ct];
  };
  const ring = []; const table = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ring.push(turn([Math.cos(a), -0.15, Math.sin(a)]));
    table.push(turn([Math.cos(a) * 0.5, -0.55, Math.sin(a) * 0.5]));
  }
  const top = turn([0, -0.55, 0]); const tip = turn([0, 1.25, 0]);
  const tris = [];
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    tris.push([table[i], table[j], top]); // the flat table, two tris a side
    tris.push([ring[i], ring[j], table[j]]); tris.push([ring[i], table[j], table[i]]); // crown
    tris.push([ring[j], ring[i], tip]); // pavilion
  }
  return tris;
}

/**
 * The gem as tone indices for frame f: rows of numbers, -1 where there is no gem.
 * Deterministic; frame f and f + GEM.frames are the same picture.
 * @returns {number[][]}
 */
export function gemPixels(f) {
  const angle = ((((f % GEM.frames) + GEM.frames) % GEM.frames) / GEM.frames) * (Math.PI / 3);
  const R = GEM.r; const size = R * 2 + 1; const hgt = Math.round(R * 2.6);
  const oy = Math.round(R * 0.9);
  const tris = facets(angle).map((tr) => {
    const n = norm(cross(sub(tr[1], tr[0]), sub(tr[2], tr[0])));
    return { p: tr.map((v) => [v[0] * R + R, v[1] * R + oy, v[2]]), n };
  });
  const rows = [];
  for (let y = 0; y < hgt; y++) {
    const row = [];
    for (let x = 0; x < size; x++) {
      let best = null; let bz = -Infinity;
      for (const t of tris) {
        if (t.n[2] <= 0) continue; // facing away
        const [a, b, c] = t.p;
        const px = x + 0.5; const py = y + 0.5;
        const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
        if (Math.abs(d) < 1e-9) continue;
        const w1 = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (py - c[1])) / d;
        const w2 = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (py - c[1])) / d;
        const w3 = 1 - w1 - w2;
        if (w1 < 0 || w2 < 0 || w3 < 0) continue;
        const z = w1 * a[2] + w2 * b[2] + w3 * c[2];
        if (z > bz) { bz = z; best = t; }
      }
      if (!best) { row.push(-1); continue; }
      const lit = 0.12 + 0.88 * Math.max(0, best.n[0] * KEY[0] + best.n[1] * KEY[1] + best.n[2] * KEY[2]);
      const v = lit * (GEM_RAMP.length - 1);
      const lo = Math.floor(v);
      const tone = Math.min(GEM_RAMP.length - 1, lo + ((v - lo) * 16 > BAYER[y % 4][x % 4] ? 1 : 0));
      row.push(tone);
    }
    rows.push(row);
  }
  return rows;
}

const cache = new Map();
/** Draws the turning gem centred on (cx, cy) at time t; frames are held at GEM.fps. */
export function drawEchoGem(ctx, cx, cy, t) {
  const f = Math.floor(t * GEM.fps) % GEM.frames;
  if (!cache.has(f)) cache.set(f, gemPixels(f));
  const rows = cache.get(f);
  const x0 = Math.round(cx - GEM.r); const y0 = Math.round(cy - rows.length / 2);
  rows.forEach((row, j) => row.forEach((tone, i) => {
    if (tone < 0) return;
    ctx.fillStyle = GEM_RAMP[tone];
    ctx.fillRect(x0 + i, y0 + j, 1, 1);
  }));
}
