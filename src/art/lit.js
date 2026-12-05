// A small lit-pixel renderer for Canvas 2D, following the pixelcore method
// (.claude/skills/pixelcore, MIT): a frame is a stack of PLANES; each painted pixel has a
// MATERIAL (a colour ramp, dark → light), an albedo step and a FORM (a normal, worked out
// from the shape's own edges unless given); LIGHT is computed (ambient, a key light, point
// lamps that are real emitters), never painted; the lit value is snapped to whole ramp steps,
// with mixed warm and cool ramps so lamp pools do not turn into rings; HAZE is a per-plane
// share, dithered in steps. One art pixel = one logical pixel.
//
//   const sc = createLitScene(W, H, { ambient, key, haze });
//   const p = sc.plane('mid', { par: 0.3, haze: 0.2 });
//   p.rect(x, y, w, h, 'brick', 0);  p.emit(x, y, w, h, '#ffb45a');
//   sc.lamp({ x, y, r, power, color, plane: 'mid', flicker: true });
//   const baked = sc.bake();         // { planes: [{id, par, canvas, dim?}] }

/** Material ramps, darkest first. Kept few and shared so every scene reads as one world. */
export const RAMPS = {
  brick: ['#0c090b', '#171012', '#24181a', '#34201e', '#472a24', '#5e372a', '#784632', '#94583c'],
  stone: ['#0b0a0d', '#141218', '#1e1b22', '#29252b', '#363036', '#463d40', '#5a4e4c', '#72625a'],
  plaster: ['#0d0c10', '#16141a', '#211e24', '#2d2930', '#3a353a', '#4a4446', '#5e5654', '#766c66'],
  wood: ['#0d0806', '#180e0a', '#26160e', '#361f12', '#482a18', '#5c361e', '#744526', '#8e5630'],
  metal: ['#08080a', '#101014', '#1a1a20', '#26262e', '#34343e', '#464652', '#5c5c6a'],
  slate: ['#09090d', '#111118', '#1a1a24', '#242432', '#303042', '#3e3e54'],
  cloth: ['#110507', '#1f080b', '#330d11', '#4a1418', '#641c20', '#80262a', '#9c3432'],
  green: ['#07090a', '#0d1312', '#141d1a', '#1c2924', '#26362e', '#32443a'],
  paper: ['#24201a', '#3a342a', '#544c3e', '#706654', '#8e826a', '#ada084', '#c8bc9e'],
  glass: ['#05060a', '#0a0d14', '#10151e', '#18202c', '#222c3a'],
  far: ['#0b0a10', '#110f17', '#17141e', '#1e1a26', '#26202e', '#30283a'],
  leather: ['#0c0706', '#170d0a', '#24130e', '#331b13', '#442418', '#582e1e'],
};

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

function hexRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }

/** Deterministic pseudo random numbers from a seed (pixelcore law 10: seeded, never Math.random). */
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

const FLAG_FLOOR = 1;
const FLAG_NORMAL = 2;

/**
 * One depth plane: a buffer of material ids, albedo steps, normals and emissive colours.
 */
class Plane {
  constructor(id, w, h, opt, mats) {
    Object.assign(this, { id, w, h, par: opt.par || 0, haze: opt.haze || 0, amb: opt.ambient, mats });
    const n = w * h;
    this.mat = new Uint8Array(n);
    this.base = new Int8Array(n);
    this.flags = new Uint8Array(n);
    this.nx = new Int8Array(n);
    this.ny = new Int8Array(n);
    this.emit = new Uint32Array(n);   // 0 = none, else 0xRRGGBB + 1<<24
  }
  _id(name) {
    let k = this.mats.indexOf(name);
    if (k < 0) { this.mats.push(name); k = this.mats.length - 1; }
    return k + 1;
  }
  _put(i, m, base, o) {
    if (o.emit) { this.emit[i] = (1 << 24) | parseInt(o.emit.slice(1), 16); this.mat[i] = 255; return; }
    this.emit[i] = 0;
    this.mat[i] = m; this.base[i] = base;
    let f = 0;
    if (o.floor) f |= FLAG_FLOOR;
    if (o.nx != null || o.ny != null) { f |= FLAG_NORMAL; this.nx[i] = Math.round((o.nx || 0) * 100); this.ny[i] = Math.round((o.ny || 0) * 100); }
    this.flags[i] = f;
  }
  /** Fills a rectangle. */
  rect(x, y, w, h, mat, base = 0, o = {}) {
    const m = mat ? this._id(mat) : 0;
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) {
      for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) {
        const k = j * this.w + i;
        if (!mat && !o.emit) { this.mat[k] = 0; this.emit[k] = 0; continue; }
        this._put(k, m, typeof base === 'function' ? base(i, j) : base, o);
      }
    }
  }
  /** Fills a polygon (scanline). */
  poly(pts, mat, base = 0, o = {}) {
    const m = mat ? this._id(mat) : 0;
    const ys = pts.map((p) => p[1]);
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(this.h - 1, Math.ceil(Math.max(...ys))); y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i]; const [x1, y1] = pts[(i + 1) % pts.length];
        if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) xs.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let x = Math.max(0, Math.round(xs[k])); x <= Math.min(this.w - 1, Math.round(xs[k + 1])); x++) {
          const i = y * this.w + x;
          if (!mat && !o.emit) { this.mat[i] = 0; this.emit[i] = 0; continue; }
          this._put(i, m, typeof base === 'function' ? base(x, y) : base, o);
        }
      }
    }
  }
  /** Fills an ellipse. */
  ellipse(cx, cy, rx, ry, mat, base = 0, o = {}) {
    const m = mat ? this._id(mat) : 0;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (x < 0 || y < 0 || x >= this.w || y >= this.h) continue;
        const dx = (x - cx) / rx; const dy = (y - cy) / ry;
        if (dx * dx + dy * dy > 1.02) continue;
        const i = y * this.w + x;
        if (!mat && !o.emit) { this.mat[i] = 0; this.emit[i] = 0; continue; }
        this._put(i, m, typeof base === 'function' ? base(x, y) : base, o);
      }
    }
  }
  /** Unlit emissive pixels (lit windows, lamp heads, sky). */
  emitRect(x, y, w, h, color) { this.rect(x, y, w, h, null, 0, { emit: color }); }
}

/**
 * Creates a scene.
 * @param {number} w @param {number} h
 * @param {{ambient?:number, ambientColor?:string, key?:{x:number,y:number,power:number,color:string}, haze?:string}} env
 */
export function createLitScene(w, h, env = {}) {
  const mats = [];
  const planes = [];
  const lamps = [];
  const E = { ambient: 0.18, ambientColor: '#6a6a8a', key: { x: 0.6, y: -0.6, power: 0.35, color: '#9aa0c8' }, haze: '#1a1626', ...env };

  return {
    w, h,
    /** Adds a plane (far planes first). */
    plane(id, opt = {}) { const p = new Plane(id, w, h, opt, mats); planes.push(p); return p; },
    /** Adds a point light. `plane`: the plane it sits on; it lights that plane and its neighbours. */
    lamp(o) { lamps.push({ r: 80, power: 1, color: '#ffb45a', squash: 2.6, ...o }); },
    lamps,
    /**
     * Lights every plane and returns canvases. Flickering lamps also bake a dimmed copy.
     * @returns {{planes:{id:string, par:number, canvas:HTMLCanvasElement, dim:HTMLCanvasElement|null}[]}}
     */
    bake() {
      const keyRgb = hexRgb(E.key.color);
      const ambRgb = hexRgb(E.ambientColor);
      const hazeRgb = hexRgb(E.haze);
      const kl = Math.hypot(E.key.x, E.key.y) || 1;
      const kx = E.key.x / kl; const ky = E.key.y / kl;
      const ramps = mats.map((name) => (RAMPS[name] || RAMPS.stone).map(hexRgb));
      const lampRgb = lamps.map((l) => hexRgb(l.color));
      const out = [];
      planes.forEach((p, pi) => {
        const n = w * h;
        const Lamb = new Float32Array(n);
        const Lw = new Float32Array(n);   // warm lamp light
        const Lf = new Float32Array(n);   // share of it from flickering lamps
        const Wr = new Float32Array(n); const Wg = new Float32Array(n); const Wb = new Float32Array(n);
        // form: normals from the shape's own edges (a rounded bevel), unless given
        const NX = new Float32Array(n); const NY = new Float32Array(n);
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = y * w + x;
            if (!p.mat[i] || p.mat[i] === 255) continue;
            if (p.flags[i] & FLAG_NORMAL) { NX[i] = p.nx[i] / 100; NY[i] = p.ny[i] / 100; continue; }
            let ax = 0; let ay = 0;
            for (let r = 1; r <= 2; r++) {
              const wgt = r === 1 ? 1 : 0.5;
              if (x + r >= w || !p.mat[i + r] || p.mat[i + r] === 255) ax += wgt;
              if (x - r < 0 || !p.mat[i - r] || p.mat[i - r] === 255) ax -= wgt;
              if (y + r >= h || !p.mat[i + r * w] || p.mat[i + r * w] === 255) ay += wgt;
              if (y - r < 0 || !p.mat[i - r * w] || p.mat[i - r * w] === 255) ay -= wgt;
            }
            NX[i] = Math.max(-1, Math.min(1, ax * 0.6)); NY[i] = Math.max(-1, Math.min(1, ay * 0.6));
          }
        }
        // ambient + key
        const amb = p.amb ?? E.ambient;
        for (let i = 0; i < n; i++) {
          if (!p.mat[i] || p.mat[i] === 255) continue;
          const nd = NX[i] * kx + NY[i] * ky;
          Lamb[i] = amb + E.key.power * Math.max(0, nd) + (p.flags[i] & FLAG_FLOOR ? E.key.power * 0.25 : 0);
        }
        // lamps: each lights its own plane fully and the planes beside it less
        lamps.forEach((l, li) => {
          const lp = planes.findIndex((q) => q.id === l.plane);
          const reach = lp < 0 ? 1 : pi === lp ? 1 : Math.abs(pi - lp) === 1 ? 0.55 : 0;
          if (!reach) return;
          const rgb = lampRgb[li];
          const x0 = Math.max(0, Math.floor(l.x - l.r)); const x1 = Math.min(w - 1, Math.ceil(l.x + l.r));
          const y0 = Math.max(0, Math.floor(l.y - l.r)); const y1 = Math.min(h - 1, Math.ceil(l.y + l.r * (l.down || 1.6)));
          for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
              const i = y * w + x;
              if (!p.mat[i] || p.mat[i] === 255) continue;
              const dx = x - l.x; const dy = y - l.y;
              const floor = p.flags[i] & FLAG_FLOOR;
              const d = Math.hypot(dx, floor ? dy * l.squash : dy) / l.r;
              if (d >= 1) continue;
              const fall = (1 - d) * (1 - d);
              const len = Math.hypot(dx, dy) || 1;
              const facing = floor ? 1 : 0.7 + 0.3 * Math.max(-1, Math.min(1, -(NX[i] * dx + NY[i] * dy) / len));
              const v = l.power * reach * fall * facing;
              Lw[i] += v;
              if (l.flicker) Lf[i] += v;
              Wr[i] += rgb[0] * v; Wg[i] += rgb[1] * v; Wb[i] += rgb[2] * v;
            }
          }
        });
        const paint = (flickerDim) => {
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          const g = c.getContext('2d');
          const img = g.createImageData(w, h);
          const d = img.data;
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const i = y * w + x;
              const m = p.mat[i];
              if (!m) continue;
              let rgb;
              if (m === 255) {
                const e = p.emit[i];
                rgb = [(e >> 16) & 255, (e >> 8) & 255, e & 255];
              } else {
                const ramp = ramps[m - 1];
                const lw = Lw[i] - (flickerDim ? Lf[i] * 0.45 : 0);
                const L = Lamb[i] + lw;
                // snap to whole ramp steps, dithered at the boundary
                const s = L * (ramp.length - 1) + p.base[i];
                const lo = Math.floor(s);
                const step = Math.max(0, Math.min(ramp.length - 1, (s - lo) > bayer(x, y) ? lo + 1 : lo));
                rgb = ramp[step];
                // the colour the light makes: warm where lamps win, cool key/ambient elsewhere
                const warm = lw / (L + 0.001);
                if (warm > 0.25 && Lw[i] > 0) {
                  const tint = [Wr[i] / Lw[i], Wg[i] / Lw[i], Wb[i] / Lw[i]];
                  const k = Math.min(0.42, (warm - 0.1) * 0.5) * (step / (ramp.length - 1) + 0.35);
                  rgb = mix(rgb, tint, (warm > 0.45 || bayer(x, y) < 0.5) ? k : k * 0.5);
                } else {
                  rgb = mix(rgb, mix(ambRgb, keyRgb, 0.5), 0.08);
                }
              }
              // haze share of this plane, in dithered steps
              if (p.haze > 0) {
                const hk = Math.round((p.haze + (bayer(x, y) - 0.5) * 0.12) * 8) / 8;
                rgb = mix(rgb, hazeRgb, Math.max(0, Math.min(1, hk)));
              }
              const o = i * 4;
              d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = 255;
            }
          }
          g.putImageData(img, 0, 0);
          return c;
        };
        const hasFlicker = lamps.some((l) => l.flicker) && Lf.some((v) => v > 0.02);
        out.push({ id: p.id, par: p.par, canvas: paint(false), dim: hasFlicker ? paint(true) : null });
      });
      return { planes: out };
    },
  };
}

/**
 * Bloom from the emitters: the emissive pixels shrunk to quarter size and drawn back up as
 * blocky light (glow from bloom, never a drawn halo; pixelcore law 8).
 */
export function bloomOf(baked, w, h, strength = 0.5) {
  const small = document.createElement('canvas');
  const sw = Math.ceil(w / 4); const sh = Math.ceil(h / 4);
  small.width = sw; small.height = sh;
  const g = small.getContext('2d');
  g.imageSmoothingEnabled = true;
  g.filter = 'blur(1px)';
  for (const p of baked.planes) g.drawImage(p.canvas, 0, 0, sw, sh);
  // keep only the bright part
  const img = g.getImageData(0, 0, sw, sh);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.max(d[i], d[i + 1], d[i + 2]);
    const k = v > 150 ? Math.min(1, (v - 150) / 80) * strength : 0;
    d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return small;
}
