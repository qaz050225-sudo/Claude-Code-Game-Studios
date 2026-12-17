// PROTOTYPE - NOT FOR PRODUCTION
// World generation: land and sea, terrain, rivers, regions, cities with zoned blocks and buildings.
// Everything is deterministic from the map seed. Units: km; X east, Z south, Y up.
'use strict';

const World = {};

World.ZONE = { RES: 0, COM: 1, IND: 2, TOUR: 3, PARK: 4 };
World.ZONE_NAMES = ['주거', '상업', '산업', '관광', '녹지'];

/**
 * Generates a world.
 * @param {object} opt {kind:'virtual'|'real', seed:number, country?:string}
 */
World.generate = function (opt) {
  const r = U.makeRng(opt.seed * 7919 + 17);
  const noise = U.makeNoise(r);
  const noise2 = U.makeNoise(r);
  const w = { kind: opt.kind, seed: opt.seed, kmPerUnit: 1 };

  // ---- 1. extents, culture, masks ----
  // A virtual country is 1만 to 3,000만 km², drawn log-uniform, at true scale. The grids keep about the same
  // number of cells at any size: s is how many times coarser than the base 170 km map they are.
  let src = null;
  if (opt.kind === 'real') {
    src = REAL_COUNTRIES[opt.country];
    w.countryId = opt.country;
    w.name = src.name;
    w.culture = { KOR: 'k', JPN: 'j', DEU: 'g', FRA: 'r', GBR: 'a', USA: 'a' }[opt.country];
    w.kmPerUnit = src.kmPerUnit;
    const margin = 12;
    w.ox = margin; w.oz = margin;
    w.width = src.w + margin * 2; w.height = src.h + margin * 2;
  } else {
    w.culture = r.pick(['k', 'j', 'c', 'g', 'r', 'a', 's']);
    const A = Math.exp(r.range(Math.log(tune.virtualAreaMinKm2), Math.log(Math.max(tune.virtualAreaMinKm2, tune.virtualAreaMaxKm2))));
    w.areaTarget = A;
    const box = A / 0.5, aspect = r.range(0.8, 1.3);  // the country fills about half of its map
    w.width = Math.sqrt(box * aspect); w.height = box / w.width;
    w.ox = 0; w.oz = 0;
  }
  const s = Math.max(1, Math.max(w.width, w.height) / 170);
  w.scale = s;
  const FINE = 0.25 * s;
  const C = U.CULTURES[w.culture];
  w.style = C.style;
  w.namer = U.makeNamer(w.culture, r);
  if (opt.kind === 'virtual') w.name = w.namer.country();
  w.adminTerm = opt.kind === 'real' ? src.admin : C.admin;
  w.currency = opt.kind === 'real'
    ? { name: src.currency, mult: { 원: 1300, 엔: 150, 유로: 0.92, 파운드: 0.79, 달러: 1 }[src.currency] }
    : C.currency;

  const fw = Math.ceil(w.width / FINE), fh = Math.ceil(w.height / FINE);
  w.fine = { cell: FINE, w: fw, h: fh };
  const land = new Uint8Array(fw * fh);        // 0 sea, 1 country, 2 foreign
  const region = new Int16Array(fw * fh).fill(-1);
  w.regions = [];

  if (opt.kind === 'real') {
    for (const ring of src.land) {
      const rr = ring.map((v, i) => v + (i % 2 ? w.oz : w.ox));
      U.rasterRing(rr, FINE, fw, fh, 0, 0, (c, ro) => { land[ro * fw + c] ^= 2; });
    }
    for (let i = 0; i < land.length; i++) land[i] = land[i] ? 2 : 0;
    w._foreignFix = true;
    let ri = 0;
    for (const rname of Object.keys(src.regions)) {
      const id = ri++;
      w.regions.push({ id, name: rname, cx: 0, cz: 0, n: 0 });
      for (const ring of src.regions[rname]) {
        const rr = ring.map((v, i) => v + (i % 2 ? w.oz : w.ox));
        U.rasterRing(rr, FINE, fw, fh, 0, 0, (c, ro) => { const k = ro * fw + c; land[k] = 1; region[k] = id; });
      }
    }
    // slivers where coarse coastlines and fine borders disagree are sea, not a neighbour
    const comp = World.components(land, fw, fh, 2);
    comp.cells.forEach((cells, ci) => { if (comp.sizes[ci] < 2500) for (const k of cells) land[k] = 0; });
  } else {
    // A noisy country blob; one side faces the sea, the rest borders foreign land (or it is an island).
    const island = r.chance(0.22);
    const dir = r.range(0, Math.PI * 2), dx = Math.cos(dir), dz = Math.sin(dir);
    const coastAt = r.range(0.18, 0.34);
    const fShape = U.field(w.width, w.height, 0.8 * s, (x, z) => noise.fbm(x / (35 * s) + 9, z / (35 * s), 4) * 0.28 + noise.fbm(x / (70 * s), z / (70 * s), 3) * 0.12);
    const fCoast = U.field(w.width, w.height, 0.5 * s, (x, z) => island ? noise.fbm(x / (22 * s), z / (22 * s), 4) * 0.12 : noise.fbm(x / (28 * s), z / (28 * s), 5) * 0.16);
    for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) {
      const x = (i + 0.5) * FINE, z = (j + 0.5) * FINE;
      const nx = x / w.width - 0.5, nz = z / w.height - 0.5;
      const rr = Math.hypot(nx / 0.43, nz / 0.43) + fShape(x, z);
      const cont = island ? 0.95 - rr + fCoast(x, z) : coastAt - (nx * dx + nz * dz) + fCoast(x, z);
      land[j * fw + i] = cont <= 0 ? 0 : rr < 1 ? 1 : 2;
    }
    // Keep the main body of the country plus islands of a fair size.
    const comp = World.components(land, fw, fh, 1);
    comp.sizes.forEach((sz, ci) => { if (ci !== comp.biggest && sz < 400) comp.cells[ci].forEach(k => { land[k] = 0; }); });
  }
  let nCountry = 0;
  for (let k = 0; k < land.length; k++) if (land[k] === 1) nCountry++;
  w.area = nCountry * FINE * FINE * w.kmPerUnit * w.kmPerUnit;

  // ---- 2. distance fields (km): to the coast, to the country border ----
  const dLand = World.chamfer(fw, fh, k => land[k] === 0, FINE);      // distance from sea, on land
  const dSea = World.chamfer(fw, fh, k => land[k] !== 0, FINE);       // distance from land, at sea
  const dCountryOut = World.chamfer(fw, fh, k => land[k] !== 1, FINE); // inside country: distance to its edge
  w.dLand = dLand; w.dSea = dSea; w.land = land; w.region = region; w.dCountry = dCountryOut;

  const fineIdx = (x, z) => {
    const i = U.clamp(Math.floor(x / FINE), 0, fw - 1), j = U.clamp(Math.floor(z / FINE), 0, fh - 1);
    return j * fw + i;
  };
  w.fineIdx = fineIdx;
  const sampleF = (arr, x, z) => {
    const fx = U.clamp(x / FINE - 0.5, 0, fw - 1.001), fz = U.clamp(z / FINE - 0.5, 0, fh - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
    const a = arr[j * fw + i], b = arr[j * fw + i + 1], c = arr[(j + 1) * fw + i], d = arr[(j + 1) * fw + i + 1];
    return U.lerp(U.lerp(a, b, tx), U.lerp(c, d, tx), tz);
  };
  w.sampleF = sampleF;

  // ---- 3. terrain heights on the vertex grid ----
  const cell = tune.cellKm * s;
  const gw = Math.ceil(w.width / cell), gh = Math.ceil(w.height / cell), gs = gw + 1;
  w.grid = { cell, w: gw, h: gh };
  const H = new Float32Array(gs * (gh + 1));
  const maxM = tune.maxMountainKm * (opt.kind === 'real' ? 0.8 : r.range(0.6, 1.1));
  const mOff = r.range(0, 100);
  const fMount = U.field(w.width, w.height, 2 * s, (x, z) => noise.fbm(x / (60 * s) + mOff, z / (60 * s), 3) * 0.5 + 0.5);
  const fHills = U.field(w.width, w.height, 1 * s, (x, z) => noise2.fbm(x / (9 * s), z / (9 * s), 4) * 0.5 + 0.5);
  for (let j = 0; j <= gh; j++) for (let i = 0; i <= gw; i++) {
    const x = i * cell, z = j * cell;
    const dl = sampleF(dLand, x, z) / s, ds = sampleF(dSea, x, z) / s;
    let h;
    if (ds > 0.01 && dl < 0.01) {
      h = -Math.min(0.12, 0.006 + ds * 0.012) + noise2(x / (9 * s), z / (9 * s)) * 0.004;
    } else {
      const inland = U.smooth(0, 14, dl);
      const mountainMask = U.smooth(0.05, 0.55, fMount(x, z) + (inland - 0.5) * 0.3);
      const ridge = mountainMask > 0.001 ? noise.ridge(x / (26 * s), z / (26 * s), 5) : 0;
      h = 0.003 + dl * 0.0025 * (1 - inland * 0.6)
        + inland * (fHills(x, z) * 0.07 + mountainMask * ridge * ridge * maxM)
        + U.smooth(0, 0.6, dl) * 0.002;
      h = Math.max(h, 0.0015);
    }
    H[j * gs + i] = h;
  }
  w.H = H;
  // Height on the same two triangles per cell that the terrain mesh draws, so anything placed by it sits on the ground.
  const heightAt = (x, z) => {
    const fx = U.clamp(x / cell, 0, gw - 0.0001), fz = U.clamp(z / cell, 0, gh - 0.0001);
    const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j, k = j * gs + i;
    const a = H[k], b = H[k + 1], c = H[k + gs], d = H[k + gs + 1];
    return tx + tz <= 1 ? a + (b - a) * tx + (c - a) * tz : d + (c - d) * (1 - tx) + (b - d) * (1 - tz);
  };
  w.heightAt = heightAt;
  w.slopeAt = (x, z) => {
    const e = Math.max(cell * 0.5, 0.25);
    return Math.hypot(heightAt(x + e, z) - heightAt(x - e, z), heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
  };
  // Land code at a point. The coastline follows the drawn terrain, not the coarser mask, so what looks like sea is sea.
  w.landAt = (x, z) => {
    const k = fineIdx(x, z), l = land[k];
    const h = heightAt(x, z);
    if (l !== 0) return h < 0.0004 ? 0 : l;
    if (h < 0.0012) return 0;
    const i = k % fw, j = (k / fw) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ii = i + di, jj = j + dj;
      if (ii >= 0 && jj >= 0 && ii < fw && jj < fh && land[jj * fw + ii]) return land[jj * fw + ii];
    }
    return 0;
  };

  // ---- 4. settlements ----
  w.cities = [];
  const minDl = Math.max(0.6, cell * 1.6), minDc = Math.max(2.2, cell * 1.2);
  const scoreAt = (x, z) => {
    if (land[fineIdx(x, z)] !== 1 || heightAt(x, z) < 0.003) return -1;
    const dl = sampleF(dLand, x, z), dc = sampleF(dCountryOut, x, z);
    if (dc < minDc || dl < minDl) return -1;
    const sl = w.slopeAt(x, z), h = heightAt(x, z);
    if (sl > 0.07 || h > 0.55) return -1;
    return (1 - sl * 12) + (1 - h * 2) + (dl < 6 * s ? 0.6 : 0) + noise2(x / (13 * s), z / (13 * s)) * 0.7;
  };
  // how far along the size range this country is, 0 for 1만 km², 1 for 3,000만 km²
  const sizeT = opt.kind === 'real' ? 0 : U.clamp(Math.log(w.areaTarget / 1e4) / Math.log(3000), 0, 1);
  w.sizeT = sizeT;
  if (opt.kind === 'real') {
    for (const c of src.cities) {
      let nm = c.n;
      if (opt.country === 'JPN') nm = nm.replace(/(도|시)$/, '');
      const x = c.x + w.ox, z = c.y + w.oz;
      w.cities.push(World.newCity(w, nm, x, z, c.p, c.c ? 'capital' : c.p > 400000 ? 'city' : 'town', r));
    }
  } else {
    const cand = [], step = Math.max(1.1, w.width / 400);
    for (let z = 4 * s; z < w.height - 4 * s; z += step) for (let x = 4 * s; x < w.width - 4 * s; x += step) {
      const sc = scoreAt(x + (r() - 0.5) * step * 0.6, z + (r() - 0.5) * step * 0.6);
      if (sc > 0) cand.push({ x, z, s: sc });
    }
    cand.sort((a, b) => b.s - a.s);
    const placed = [];
    const far = (x, z, d) => placed.every(p => U.dist(p.x, p.z, x, z) > d);
    // bigger countries roll toward the top of each range
    const pickN = (lo, hi) => Math.round(U.lerp(lo, hi, U.clamp(sizeT + r.range(-0.2, 0.2), 0, 1)));
    const nCities = pickN(tune.citiesMin, tune.citiesMax) - 1, nTowns = pickN(tune.townsMin, tune.townsMax);
    const area = Math.max(w.area, 1);
    let citySpace = Math.sqrt(area / (nCities + 2)) * 0.6, townSpace = Math.sqrt(area / (nCities + nTowns + 4)) * 0.5;
    const capC = cand.slice(0, 60).sort((a, b) => (b.s - U.dist(b.x, b.z, w.width / 2, w.height / 2) / (60 * s)) - (a.s - U.dist(a.x, a.z, w.width / 2, w.height / 2) / (60 * s)))[0];
    const logR = (lo, hi) => Math.exp(r.range(Math.log(lo), Math.log(hi)));
    placed.push({ x: capC.x, z: capC.z, pop: logR(1.6e6, 8.5e6 * (1 + sizeT)), kind: 'capital' });
    // a small country may not fit every place at the first spacing: shrink it until they fit
    for (let pass = 0; pass < 6 && placed.length < 1 + nCities; pass++, citySpace *= 0.75)
      for (const c of cand) {
        if (placed.length >= 1 + nCities) break;
        if (far(c.x, c.z, citySpace)) placed.push({ x: c.x, z: c.z, pop: logR(1.3e5, 1.6e6 * (1 + sizeT * 0.8)), kind: 'city' });
      }
    let towns = 0;
    for (let pass = 0; pass < 6 && towns < nTowns; pass++, townSpace *= 0.75)
      for (const c of cand) {
        if (towns >= nTowns) break;
        if (far(c.x, c.z, townSpace)) { placed.push({ x: c.x, z: c.z, pop: logR(7e3, 9e4), kind: 'town' }); towns++; }
      }
    for (const p of placed) w.cities.push(World.newCity(w, w.namer.place(), p.x, p.z, p.pop, p.kind, r));
  }
  w.cities.forEach((c, i) => { c.id = i; });
  w.capital = w.cities.find(c => c.kind === 'capital') || w.cities[0];
  w.capital.kind = 'capital';
  // radius from population, kept clear of neighbours
  for (const c of w.cities) {
    let Rc = 0.32 * Math.pow(c.pop / 1e4, 0.4);
    Rc = Math.min(Rc, c.kind === 'capital' ? 5.2 : 3.6);
    let near = Infinity;
    for (const o of w.cities) if (o !== c) near = Math.min(near, U.dist(c.x, c.z, o.x, o.z));
    c.R = Math.max(0.35, Math.min(Rc, near * 0.38));
  }

  // ---- 5. flatten terrain under settlements: every triangle a town touches is level ----
  for (const c of w.cities) {
    c.baseH = Math.max(0.004, heightAt(c.x, c.z));
    const full = c.R * 1.3 + cell * 1.42, fall = full + Math.max(cell, c.R * 0.5);
    const i0 = Math.max(0, Math.floor((c.x - fall) / cell)), i1 = Math.min(gw, Math.ceil((c.x + fall) / cell));
    const j0 = Math.max(0, Math.floor((c.z - fall) / cell)), j1 = Math.min(gh, Math.ceil((c.z + fall) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const t = U.smooth(fall, full, U.dist(i * cell, j * cell, c.x, c.z));
      const k = j * gs + i;
      if (H[k] > 0) H[k] = U.lerp(H[k], c.baseH, t);
    }
  }

  // ---- 6. rivers: walk downhill toward the coast ----
  w.rivers = [];
  const riverCells = new Uint8Array(fw * fh); // coarse marks, only to let one river join another
  const carve = cell <= 1.01;
  const s7 = Math.pow(s, 0.7), widthMul = Math.min(3, 1 + (s - 1) * 0.04);
  const nRivers = Math.min(40, Math.round(w.width * w.height / (3200 * Math.pow(s, 1.5))) + r.int(1, 4));
  const srcs = [];
  for (let t = 0; t < 6000 && srcs.length < nRivers; t++) {
    const x = r.range(5 * s, w.width - 5 * s), z = r.range(5 * s, w.height - 5 * s);
    if (land[fineIdx(x, z)] === 0) continue;
    if (heightAt(x, z) < 0.28 && r.chance(0.9)) continue;
    if (sampleF(dLand, x, z) < 10 * s7) continue;
    if (srcs.some(q => U.dist(q.x, q.z, x, z) < 16 * s7)) continue;
    srcs.push({ x, z });
  }
  const dLandV = (i, j) => sampleF(dLand, i * cell, j * cell);
  for (const sr of srcs) {
    let i = Math.round(sr.x / cell), j = Math.round(sr.z / cell);
    const pts = [];
    let joined = false;
    for (let step = 0; step < 2000; step++) {
      pts.push([i * cell, j * cell]);
      if (land[fineIdx(i * cell, j * cell)] === 0 || H[j * gs + i] <= 0) break;
      const fk = fineIdx(i * cell, j * cell);
      if (step > 3 && riverCells[fk]) { joined = true; break; }
      const here = dLandV(i, j);
      let best = null, bs = Infinity;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = i + di, nj = j + dj;
        if (ni < 1 || nj < 1 || ni >= gw || nj >= gh) continue;
        const d2 = dLandV(ni, nj);
        if (d2 >= here - 0.02 * s) continue;
        const sc = H[nj * gs + ni] * 3 + d2 / s * 0.01 + noise2(ni * 0.35, nj * 0.35) * 0.02 + (di && dj ? 0.004 : 0);
        if (sc < bs) { bs = sc; best = [ni, nj]; }
      }
      if (!best) break;
      [i, j] = best;
    }
    if (pts.length < 18) continue;
    for (const [x, z] of pts) riverCells[fineIdx(x, z)] = 1;
    const sm = World.chaikin(pts, 2);
    const river = { pts: sm, w: [], y: [], joined };
    let floor = Infinity;
    for (let k = 0; k < sm.length; k++) {
      const [x, z] = sm[k];
      const t = k / (sm.length - 1);
      const width = (0.05 + t * 0.22 + (joined ? 0 : 0.03)) * widthMul;
      river.w.push(width);
      if (carve) {
        floor = Math.min(floor, heightAt(x, z));
        const bed = Math.max(-0.004, floor - 0.006);
        const rad = width * 0.5 + cell;
        const i0 = Math.max(0, Math.floor((x - rad) / cell)), i1 = Math.min(gw, Math.ceil((x + rad) / cell));
        const j0 = Math.max(0, Math.floor((z - rad) / cell)), j1 = Math.min(gh, Math.ceil((z + rad) / cell));
        for (let jj = j0; jj <= j1; jj++) for (let ii = i0; ii <= i1; ii++) {
          const tt = U.smooth(rad, width * 0.3, U.dist(ii * cell, jj * cell, x, z));
          const kk = jj * gs + ii;
          if (H[kk] > bed) H[kk] = U.lerp(H[kk], bed, tt);
        }
      }
    }
    w.rivers.push(river);
  }
  // the water surface, draped on the (now final) ground
  for (const rv of w.rivers) rv.y = rv.pts.map(([x, z]) => Math.max(heightAt(x, z), 0) + 0.0015);
  // exact river test: segments in a hash, measured against each one's width
  const RB = Math.max(0.5, cell), rh = new Map();
  for (const rv of w.rivers) for (let k = 0; k + 1 < rv.pts.length; k++) {
    const [x0, z0] = rv.pts[k], [x1, z1] = rv.pts[k + 1], hw = (rv.w[k] + rv.w[k + 1]) / 4 + 0.008;
    const seg = [x0, z0, x1, z1, hw];
    for (let j = Math.floor((Math.min(z0, z1) - hw) / RB); j <= Math.floor((Math.max(z0, z1) + hw) / RB); j++)
      for (let i = Math.floor((Math.min(x0, x1) - hw) / RB); i <= Math.floor((Math.max(x0, x1) + hw) / RB); i++) {
        const key = j * 1e5 + i; let a = rh.get(key); if (!a) rh.set(key, a = []); a.push(seg);
      }
  }
  w.isRiver = (x, z) => {
    const a = rh.get(Math.floor(z / RB) * 1e5 + Math.floor(x / RB));
    if (!a) return false;
    for (const q of a) if (World.segDist(x, z, q[0], q[1], q[2], q[3]) < q[4]) return true;
    return false;
  };
  w.isWater = (x, z) => w.landAt(x, z) === 0 || w.isRiver(x, z);

  // ---- 7. regions (virtual: warped Voronoi; both: a special region around an east capital) ----
  if (opt.kind === 'virtual') {
    const n = r.int(tune.regionsMin, tune.regionsMax);
    const seeds = [];
    for (let t = 0; t < 5000 && seeds.length < n; t++) {
      const x = r.range(0, w.width), z = r.range(0, w.height);
      if (land[fineIdx(x, z)] !== 1) continue;
      if (seeds.some(q => U.dist(q.x, q.z, x, z) < Math.sqrt(w.area / n) * 0.55)) continue;
      seeds.push({ x, z });
    }
    seeds.forEach((q, i) => w.regions.push({ id: i, name: w.namer.place() + w.adminTerm, cx: 0, cz: 0, n: 0 }));
    const wx = U.field(w.width, w.height, 0.7 * s, (x, z) => noise.fbm(x / (18 * s), z / (18 * s), 4) * 7 * s), wz = U.field(w.width, w.height, 0.7 * s, (x, z) => noise.fbm(x / (18 * s) + 31, z / (18 * s), 4) * 7 * s);
    for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) {
      const k = j * fw + i;
      if (land[k] !== 1) continue;
      let x = (i + 0.5) * FINE, z = (j + 0.5) * FINE;
      const ox = wx(x, z), oz = wz(x, z); x += ox; z += oz;
      let best = 0, bd = Infinity;
      for (let q = 0; q < seeds.length; q++) { const d = (seeds[q].x - x) ** 2 + (seeds[q].z - z) ** 2; if (d < bd) { bd = d; best = q; } }
      region[k] = best;
    }
  }
  if (C.capitalAdmin && (w.style === 'east' || w.culture === 'g') && opt.kind === 'virtual') {
    const cap = w.capital, id = w.regions.length, Rr = Math.max(cap.R * 1.25, FINE * 7);
    w.regions.push({ id, name: cap.name + C.capitalAdmin, cx: 0, cz: 0, n: 0, special: true });
    for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) {
      const k = j * fw + i, x = (i + 0.5) * FINE, z = (j + 0.5) * FINE;
      if (land[k] === 1 && U.dist(x, z, cap.x, cap.z) + noise2(x / (3 * s), z / (3 * s)) * 0.6 * s < Rr) region[k] = id;
    }
  }
  for (let k = 0; k < region.length; k++) {
    const g = region[k];
    if (g < 0) continue;
    const rg = w.regions[g];
    rg.cx += ((k % fw) + 0.5) * FINE; rg.cz += (Math.floor(k / fw) + 0.5) * FINE; rg.n++;
  }
  w.regions.forEach(g => { if (g.n) { g.cx /= g.n; g.cz /= g.n; } });
  w.regions = w.regions.filter(g => g.n > 30);
  for (const c of w.cities) { c.region = region[fineIdx(c.x, c.z)]; }
  // region border distance (km), for the shader
  w.dRegion = World.chamfer(fw, fh, k => {
    if (land[k] !== 1) return false;
    const i = k % fw, j = (k / fw) | 0, g = region[k];
    return (i > 0 && land[k - 1] === 1 && region[k - 1] !== g) || (j > 0 && land[k - fw] === 1 && region[k - fw] !== g);
  }, FINE, true);

  // ---- 8. economy ----
  w.wealth = opt.kind === 'real'
    ? { KOR: 1.05, JPN: 1.1, DEU: 1.2, FRA: 1.12, GBR: 1.12, USA: 1.35 }[opt.country]
    : r.range(0.65, 1.45);
  w.growth = r.range(0.004, 0.03);
  for (const c of w.cities) {
    c.econ = w.wealth * r.range(0.78, 1.25) * (c.kind === 'capital' ? 1.18 : 1);
    c.tourAppeal = r.range(0.4, 1.2) + (sampleF(dLand, c.x, c.z) < 3 * s ? 0.5 : 0) + (heightAt(c.x, c.z) > 0.2 ? 0.3 : 0);
    c.flavor = c.kind === 'town' ? r.pick(['normal', 'normal', 'industrial', 'tourist', 'normal']) : 'normal';
  }
  // Money scales with how far apart places are, so the first line between two of them is always within reach.
  // About 19 km apart is the size the base start cash was tuned for.
  w.econScale = opt.kind === 'real' ? 1 : Math.max(1, Math.sqrt(w.area / w.cities.length) / 19);

  // ---- 9. highways (visual), then blocks; buildings are made per town when the camera comes near ----
  w.roads = World.roadNet(w);
  World.indexRoads(w);
  World.indexCities(w);
  World.buildCities(w, r, noise2);

  // ---- 10. demand cells (1 km), sparse ----
  World.buildDemand(w);

  // ---- 11. forest: a density function; trees are made per tile near the camera ----
  w.forestAt = (x, z) => noise.fbm(x / (6 * s) + 51, z / (6 * s), 4) + U.smooth(0.05, 0.4, heightAt(x, z)) * 0.5 - 0.15;

  w.population = w.cities.reduce((q, c) => q + c.pop, 0);
  return w;
};

/** Distance from (px,pz) to the segment a-b. */
World.segDist = function (px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? U.clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1) : 0;
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
};

/** Roads in a hash: w.nearRoad(x, z, m) is true within m km of a road's edge (inside towns roads stop short). */
World.indexRoads = function (w) {
  const RB = 0.5, h = new Map();
  for (const rd of w.roads) {
    const hw = rd.major ? 0.014 : 0.008;
    for (let k = 0; k + 1 < rd.pts.length; k++) {
      const [x0, z0] = rd.pts[k], [x1, z1] = rd.pts[k + 1], seg = [x0, z0, x1, z1, hw];
      for (let j = Math.floor((Math.min(z0, z1) - 0.2) / RB); j <= Math.floor((Math.max(z0, z1) + 0.2) / RB); j++)
        for (let i = Math.floor((Math.min(x0, x1) - 0.2) / RB); i <= Math.floor((Math.max(x0, x1) + 0.2) / RB); i++) {
          const key = j * 1e5 + i; let a = h.get(key); if (!a) h.set(key, a = []); a.push(seg);
        }
    }
  }
  w.nearRoad = (x, z, m) => {
    const a = h.get(Math.floor(z / RB) * 1e5 + Math.floor(x / RB));
    if (!a) return false;
    for (const q of a) if (World.segDist(x, z, q[0], q[1], q[2], q[3]) < q[4] + m) return true;
    return false;
  };
};

/** Towns in a coarse hash: w.citiesAt(x, z) lists those whose built area may reach the point. */
World.indexCities = function (w) {
  const CB = 8, h = new Map();
  for (const c of w.cities) {
    const Rr = c.R * 1.5 + 0.2;
    for (let j = Math.floor((c.z - Rr) / CB); j <= Math.floor((c.z + Rr) / CB); j++)
      for (let i = Math.floor((c.x - Rr) / CB); i <= Math.floor((c.x + Rr) / CB); i++) {
        const key = j * 1e5 + i; let a = h.get(key); if (!a) h.set(key, a = []); a.push(c);
      }
  }
  const none = [];
  w.citiesAt = (x, z) => h.get(Math.floor(z / CB) * 1e5 + Math.floor(x / CB)) || none;
};

/** Demand on a 1 km grid, kept only where people live or work. */
World.buildDemand = function (w) {
  const dw = Math.ceil(w.width) + 1;
  const at = new Map();
  for (const c of w.cities) for (const b of c.blocks) {
    const i = Math.max(0, Math.floor(b.x)), j = Math.max(0, Math.floor(b.z)), k = j * dw + i;
    let q = at.get(k);
    if (!q) at.set(k, q = { k, x: i + 0.5, z: j + 0.5, res: 0, jobs: 0, tour: 0, com: 0, econ: c.econ, city: c.id });
    q.res += b.res; q.jobs += b.jobs; q.tour += b.tour;
    if (b.zone === World.ZONE.COM) q.com += b.jobs;
  }
  w.dem = { w: dw, at, list: [...at.values()] };
  /** The demand cell at a point, or null. */
  w.dem.cell = (x, z) => (x < 0 || z < 0 ? null : at.get(Math.floor(z) * dw + Math.floor(x)) || null);
};


/**
 * Snaps a point to the nearest street centreline of the city it is in.
 * Returns {x, z, rot, city} or null outside towns or far from a street.
 */
World.snapStreet = function (w, x, z, maxD = 0.06) {
  let c = null;
  for (const q of w.cities) if (q.pitch && U.dist(q.x, q.z, x, z) < q.R * 1.35) { c = q; break; }
  if (!c) return null;
  const cs = Math.cos(c.rot), sn = Math.sin(c.rot);
  const dx = x - c.x, dz = z - c.z;
  const lx = dx * cs + dz * sn, lz = -dx * sn + dz * cs;
  const p = c.pitch;
  const sx = (Math.round(lx / p - 0.5) + 0.5) * p, sz = (Math.round(lz / p - 0.5) + 0.5) * p;
  let ox = lx, oz = lz, rot;
  if (Math.abs(lz - sz) < Math.abs(lx - sx)) { oz = sz; rot = c.rot; } else { ox = sx; rot = c.rot + Math.PI / 2; }
  if (Math.hypot(ox - lx, oz - lz) > maxD) return null;
  return { x: c.x + ox * cs - oz * sn, z: c.z + ox * sn + oz * cs, rot, city: c };
};

World.newCity = function (w, name, x, z, pop, kind, r) {
  return { name, x, z, pop, kind, culture: w.culture, style: w.style, blocks: [], R: 1, rot: r.range(0, Math.PI) };
};

/** Two-pass chamfer distance (km) to the nearest cell where seed(k) is true. */
World.chamfer = function (fw, fh, seed, cell, cap) {
  const D = new Float64Array(fw * fh);
  const INF = 1e9, a = cell, b = cell * Math.SQRT2;
  for (let k = 0; k < D.length; k++) D[k] = seed(k) ? 0 : INF;
  for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) {
    const k = j * fw + i; let v = D[k], t;
    if (i > 0) { t = D[k - 1] + a; if (t < v) v = t; }
    if (j > 0) {
      t = D[k - fw] + a; if (t < v) v = t;
      if (i > 0) { t = D[k - fw - 1] + b; if (t < v) v = t; }
      if (i < fw - 1) { t = D[k - fw + 1] + b; if (t < v) v = t; }
    }
    D[k] = v;
  }
  for (let j = fh - 1; j >= 0; j--) for (let i = fw - 1; i >= 0; i--) {
    const k = j * fw + i; let v = D[k], t;
    if (i < fw - 1) { t = D[k + 1] + a; if (t < v) v = t; }
    if (j < fh - 1) {
      t = D[k + fw] + a; if (t < v) v = t;
      if (i < fw - 1) { t = D[k + fw + 1] + b; if (t < v) v = t; }
      if (i > 0) { t = D[k + fw - 1] + b; if (t < v) v = t; }
    }
    D[k] = v;
  }
  const out = new Float32Array(fw * fh);
  for (let k = 0; k < D.length; k++) out[k] = cap ? Math.min(D[k], 50) : D[k];
  return out;
};

World.components = function (land, fw, fh, val) {
  const seen = new Int32Array(fw * fh).fill(-1), cells = [], sizes = [];
  for (let k = 0; k < land.length; k++) {
    if (land[k] !== val || seen[k] >= 0) continue;
    const id = cells.length, list = [k], stack = [k]; seen[k] = id;
    while (stack.length) {
      const q = stack.pop(), i = q % fw, j = (q / fw) | 0;
      const nb = [i > 0 ? q - 1 : -1, i < fw - 1 ? q + 1 : -1, j > 0 ? q - fw : -1, j < fh - 1 ? q + fw : -1];
      for (const n of nb) if (n >= 0 && land[n] === val && seen[n] < 0) { seen[n] = id; list.push(n); stack.push(n); }
    }
    cells.push(list); sizes.push(list.length);
  }
  let biggest = 0; sizes.forEach((s, i) => { if (s > sizes[biggest]) biggest = i; });
  return { cells, sizes, biggest };
};

World.chaikin = function (pts, iter) {
  let p = pts;
  for (let it = 0; it < iter; it++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1];
      q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  return p;
};

// ---- Cities: blocks on a street grid, zones, buildings ----
// Blocks and their zones are laid out for every town at once (demand needs them). The buildings on a block come
// from the block's own seed, so they are made only when the camera comes near (World.ensureCity) and are the same
// every time. A building is drawn from parts; each part goes to one instanced geometry.
// Part: [geom, x, y, z, sx, sy, sz, rot, color, win]
World.buildCities = function (w, r, noise) {
  const Z = World.ZONE;
  w.parts = [];
  w.bld = { x: [], z: [], hw: [], hd: [], c: [], s: [], top: [], city: [] }; // footprints for collision, filled per town
  w.bhash = new Map();
  const east = w.style === 'east', cu = w.culture;

  for (const c of w.cities) {
    const cid = c.id;
    const big = c.pop > 8e5, mid = c.pop > 1.2e5;
    const pitch = east ? (big ? 0.15 : 0.12) : (cu === 'a' ? 0.16 : 0.14);
    const street = east ? 0.018 : 0.022;
    const cos = Math.cos(c.rot), sin = Math.sin(c.rot);
    c.pitch = pitch; c.street = street;
    c.seed = (w.seed * 131 + cid * 7919 + 3) >>> 0;
    const n = Math.ceil(c.R * 1.25 / pitch);
    // zones: an industrial sector, the core is commercial, tourism spots, parks
    const indAng = r.range(0, Math.PI * 2), indWidth = c.flavor === 'industrial' ? 1.6 : 0.75;
    const tourSpots = [];
    const nTour = c.flavor === 'tourist' ? 3 : c.kind === 'town' ? r.int(0, 1) : r.int(1, 3);
    for (let t = 0; t < nTour; t++) { const a = r.range(0, 6.28), d = r.range(0.1, 0.8) * c.R; tourSpots.push([c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, r.range(0.12, 0.3) * Math.max(1, c.R / 2)]); }
    const subCenters = [];
    if (big) for (let t = 0; t < r.int(2, 4); t++) { const a = r.range(0, 6.28), d = r.range(0.4, 0.75) * c.R; subCenters.push([c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, r.range(0.25, 0.5)]); }
    c.highCap = c.kind === 'capital' ? (cu === 'r' || cu === 'g' ? 32 : 70) : big ? (cu === 'r' ? 18 : 40) : mid ? 16 : 7;
    const bs = pitch - street, half = bs * 0.5;

    for (let gj = -n; gj <= n; gj++) for (let gi = -n; gi <= n; gi++) {
      let lx = gi * pitch, lz = gj * pitch;
      if (east && cu !== 'c') { lx += noise(gi * 0.7, gj * 0.7) * 0.003; lz += noise(gi * 0.7 + 5, gj * 0.7) * 0.003; }
      const x = c.x + lx * cos - lz * sin, z = c.z + lx * sin + lz * cos;
      const d = U.dist(x, z, c.x, c.z), dn = d / c.R + noise(x / 1.3, z / 1.3) * 0.22;
      if (dn > 1.08) continue;
      // the whole block, corners included, stands on dry level land off the highways
      let bad = false;
      for (const [ox, oz] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const px = x + (ox * cos - oz * sin) * half, pz = z + (ox * sin + oz * cos) * half;
        if (w.landAt(px, pz) !== 1 || w.isRiver(px, pz) || Math.abs(w.heightAt(px, pz) - c.baseH) > 0.012) { bad = true; break; }
      }
      if (bad || w.nearRoad(x, z, half * 1.42 + 0.004)) continue;
      const fill = tune.buildingDensity * U.smooth(1.1, 0.55, dn);
      if (r() > fill) continue;
      const ang = Math.atan2(z - c.z, x - c.x);
      const da = Math.abs(((ang - indAng + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      let zone = Z.RES;
      const coreR = c.kind === 'town' ? 0.22 : 0.28;
      const nearSub = subCenters.some(q => U.dist(x, z, q[0], q[1]) < q[2]);
      if (dn < coreR || nearSub) zone = Z.COM;
      else if (da < indWidth * 0.5 && dn > 0.42) zone = Z.IND;
      if (tourSpots.some(t => U.dist(x, z, t[0], t[1]) < t[2])) zone = Z.TOUR;
      if (zone === Z.RES && r() < 0.06) zone = Z.PARK;
      if (zone === Z.RES && dn < 0.5 && r() < 0.18) zone = Z.COM;
      const block = { x, z, rot: c.rot, size: bs, zone, res: 0, jobs: 0, tour: 0, city: cid, dn, seed: (r() * 4294967296) >>> 0 };
      c.blocks.push(block);
      World.fillBlock(w, c, block, null); // measure floor areas only
      // the far view keeps the block's biggest buildings and a couple of its trees
      const L = block.lod, keep = c.kind === 'town' ? 2 : 3;
      const bl = L.filter(q => q[6] !== 'tree').sort((p, q) => q[2] * q[3] * q[4] - p[2] * p[3] * p[4]).slice(0, keep);
      block.lod = bl.concat(L.filter(q => q[6] === 'tree').slice(0, bl.length ? 1 : 3));
    }
    // population and jobs from floor area
    let resArea = 0, jobArea = 0, nTourB = 0;
    for (const b of c.blocks) { resArea += b.resArea || 0; jobArea += b.jobArea || 0; if (b.zone === Z.TOUR) nTourB++; }
    for (const b of c.blocks) {
      b.res = resArea > 0 ? c.pop * (b.resArea || 0) / resArea : 0;
      b.jobs = jobArea > 0 ? c.pop * 0.52 * (b.jobArea || 0) / jobArea : 0;
      b.tour = b.zone === Z.TOUR ? c.pop * 0.02 * c.tourAppeal / Math.max(1, nTourB) + 1500 * c.tourAppeal : 0;
    }
    if (!c.blocks.length) c.blocks.push({ x: c.x, z: c.z, rot: 0, size: 0.1, zone: Z.RES, res: c.pop, jobs: c.pop * 0.5, tour: 0, city: cid, dn: 0, seed: 1, empty: true });
  }

  const B = w.bld, HC = 0.1;
  /** The building under (x,z) with margin m (km), or -1. Builds the towns near the point first. */
  w.buildingAt = (x, z, m = 0.003) => {
    for (const c of w.citiesAt(x, z)) if (!w.parts[c.id]) World.ensureCity(w, c);
    const a = w.bhash.get(Math.floor(z / HC) * 100000 + Math.floor(x / HC));
    if (!a) return -1;
    for (const i of a) {
      const dx = x - B.x[i], dz = z - B.z[i];
      const lx = dx * B.c[i] + dz * B.s[i], lz = -dx * B.s[i] + dz * B.c[i];
      if (Math.abs(lx) <= B.hw[i] + m && Math.abs(lz) <= B.hd[i] + m) return i;
    }
    return -1;
  };
};

/** Makes the buildings of one town (parts for drawing, footprints for collision). Deterministic; runs once. */
World.ensureCity = function (w, c) {
  if (w.parts[c.id]) return w.parts[c.id];
  const parts = [];
  w.parts[c.id] = parts;
  const B = w.bld, HC = 0.1, first = B.x.length;
  const addFoot = (x, z, wd, dp, rot, top) => {
    B.x.push(x); B.z.push(z); B.hw.push(wd / 2); B.hd.push(dp / 2); B.c.push(Math.cos(rot)); B.s.push(Math.sin(rot)); B.top.push(top); B.city.push(c.id);
  };
  for (const b of c.blocks) if (!b.empty) World.fillBlock(w, c, b, { parts, addFoot });
  for (let i = first; i < B.x.length; i++) {
    const ext = Math.max(B.hw[i], B.hd[i]) * 1.42;
    const i0 = Math.floor((B.x[i] - ext) / HC), i1 = Math.floor((B.x[i] + ext) / HC);
    const j0 = Math.floor((B.z[i] - ext) / HC), j1 = Math.floor((B.z[i] + ext) / HC);
    for (let j = j0; j <= j1; j++) for (let ii = i0; ii <= i1; ii++) {
      const key = j * 100000 + ii;
      let a = w.bhash.get(key); if (!a) w.bhash.set(key, a = []); a.push(i);
    }
  }
  return parts;
};

World.PALETTE = {
  k: { wall: [0xe9e4da, 0xdcd6cb, 0xf1eee8, 0xd8dcd6, 0xe6dccd], roof: [0x5b6168, 0x4a5058, 0x6f6a63], accent: [0x3c6e9e, 0x9b3b32, 0x3f7a55, 0x2f4f7a], low: [0xd9cfbf, 0xc9d3cc, 0xcfd6dd, 0xe5dfd2, 0xbfc5b8] },
  j: { wall: [0xefede7, 0xe2ded5, 0xd6d3cb, 0xcfd2d0], roof: [0x3d4752, 0x4f5761, 0x5e4f45, 0x2f3a44], accent: [0x56606b, 0x7a6450], low: [0xe9e5dc, 0xd9d4c9, 0xc8c6be] },
  c: { wall: [0xd8cdb8, 0xcabca5, 0xe0d7c6, 0xbfb6a6, 0xd3d6d3], roof: [0x6a5a4c, 0x55504a], accent: [0x9e3b2c, 0x2e5f80], low: [0xc8b9a0, 0xb9ab95, 0xd1c4ae] },
  g: { wall: [0xe8dfc8, 0xf0e9d8, 0xd9c9a8, 0xe3d6bd, 0xcfc7b8, 0xe9e4dc], roof: [0x9a4a32, 0x7f3b2a, 0x5b5d63, 0x8c4a36], accent: [0x7a6a58], low: [0xeae2d0, 0xe0d3b6] },
  r: { wall: [0xe6c79b, 0xd9a978, 0xf0dcc0, 0xe8b98f, 0xf2e6d4, 0xdcc3a4], roof: [0xb4572f, 0xa24a2a, 0xc0683f], accent: [0x6a5244], low: [0xead2b0, 0xe1bf96] },
  a: { wall: [0x9e5440, 0x8f4a39, 0xb2694f, 0xd8cfc0, 0xa65e47, 0xc9bfae], roof: [0x4b4f57, 0x3f444c, 0x5a5550], accent: [0x2f3a48], low: [0xd5cbb9, 0xcfc4b0, 0xe2dccf] },
  s: { wall: [0xe4d9b8, 0xd6e0d6, 0xe8d6c6, 0xd9d4c4, 0xc8cfd4], roof: [0x4f6b55, 0x5a5f66, 0x7a4b3a], accent: [0x5a6b78], low: [0xd8d2c2, 0xc9ccc4] },
};
World.GLASS = [0x6f8796, 0x5f7686, 0x7f97a3, 0x8a9ba4, 0x4f6575, 0x9aa6ad];
World.INDUS = [0xb9bec3, 0xa9b3bb, 0x8f9aa4, 0xcfd3d6, 0x9da4a8, 0x7d8a93];

/**
 * Puts buildings on one block according to its zone, the culture and the distance from the centre.
 * With out = null it only measures floor areas. Nothing it places overlaps anything else on the block
 * or leaves the block's edge.
 */
World.fillBlock = function (w, c, b, out) {
  const Z = World.ZONE, east = w.style === 'east', cu = w.culture, P = World.PALETTE[cu], glass = World.GLASS, indus = World.INDUS;
  const FL = 0.0032, highCap = c.highCap, dn = b.dn;
  const r = U.makeRng(b.seed);
  const parts = out && out.parts, addFoot = out && out.addFoot;
  // measuring (out = null) also notes the block's buildings and trees for the far view: [lx, lz, sx, sz, h, colour, roof, roofColour, roofH]
  const lod = parts ? null : (b.lod = []);
  const cos = Math.cos(b.rot), sin = Math.sin(b.rot);
  const at = (lx, lz) => [b.x + lx * cos - lz * sin, b.z + lx * sin + lz * cos];
  // the block's ground: level for towns on flat land, following the slope by the coast
  const y0 = Math.max(0.002, w.heightAt(b.x, b.z));
  const S = b.size, edge = S / 2 - 0.0015;
  b.resArea = 0; b.jobArea = 0;
  const occ = []; // local rectangles taken on this block
  const free = (lx, lz, hx, hz) => {
    if (Math.abs(lx) + hx > edge || Math.abs(lz) + hz > edge) return false;
    for (const o of occ) if (Math.abs(lx - o[0]) < hx + o[2] - 0.0006 && Math.abs(lz - o[1]) < hz + o[3] - 0.0006) return false;
    return true;
  };
  const take = (lx, lz, hx, hz) => occ.push([lx, lz, hx, hz]);
  const put = (geom, lx, lz, sx, sy, sz, rot, color, win, yOff = 0) => {
    if (!parts) return;
    const [x, z] = at(lx, lz);
    parts.push([geom, x, y0 + yOff, z, sx, sy, sz, b.rot + rot, color, win]);
  };
  const foot = (lx, lz, sx, sz, top) => { if (addFoot) { const [x, z] = at(lx, lz); addFoot(x, z, sx, sz, b.rot, y0 + top); } };
  // one building with its roof; skipped (returns 0) if it would overlap another or leave the block
  const body = (lx, lz, sx, sz, floors, color, win, roof, roofColor, use = 'res') => {
    const ov = roof === 'flare' ? 1.32 : roof === 'gable' ? 1.08 : roof === 'hip' ? 1.06 : 1;
    if (!free(lx, lz, sx * ov / 2, sz * ov / 2)) return 0;
    take(lx, lz, sx * ov / 2, sz * ov / 2);
    const h = floors * FL;
    put('box', lx, lz, sx, h, sz, 0, color, win);
    let top = h;
    if (lod) lod.push([lx, lz, sx, sz, h, color, roof, roofColor, roof === 'gable' ? Math.min(sx, sz) * 0.42 : roof === 'hip' ? Math.min(sx, sz) * 0.3 : roof === 'flare' ? Math.min(sx, sz) * 0.38 : roof === 'saw' ? 0.004 : roof === 'cap' ? FL * 0.8 : 0]);
    if (roof === 'gable') {
      const rh = Math.min(sx, sz) * 0.42;
      if (sz > sx) put('gable', lx, lz, sz * 1.04, rh, sx * 1.08, Math.PI / 2, roofColor, 0, h);
      else put('gable', lx, lz, sx * 1.04, rh, sz * 1.08, 0, roofColor, 0, h);
      top += rh;
    }
    else if (roof === 'hip') { const rh = Math.min(sx, sz) * 0.3; put('hip', lx, lz, sx * 1.06, rh, sz * 1.06, 0, roofColor, 0, h); top += rh; }
    else if (roof === 'flare') { const rh = Math.min(sx, sz) * 0.38; put('flare', lx, lz, sx * 1.3, rh, sz * 1.3, 0, roofColor, 0, h); top += rh; }
    else if (roof === 'saw') { const rh = 0.004; put('saw', lx, lz, sx, rh, sz, 0, roofColor, 0, h); top += rh; }
    else if (roof === 'cap') { put('box', lx, lz, sx * 0.5, FL * 0.8, sz * 0.45, 0, roofColor, 0, h); top += FL * 0.8; }
    foot(lx, lz, sx * ov, sz * ov, top);
    const area = sx * sz * floors;
    if (use === 'res') b.resArea += area; else if (use === 'job') b.jobArea += area;
    else { b.resArea += area * 0.4; b.jobArea += area * 0.6; }
    return top;
  };
  const pad = (color) => { b.pad = color; put('pad', 0, 0, S, 0.0006, S, 0, color, 0); };
  const tree = (lx, lz, sc = 1) => {
    const rad = 0.0045 * sc;
    if (!free(lx, lz, rad, rad)) return;
    take(lx, lz, rad, rad);
    if (lod) lod.push([lx, lz, 0.008 * sc, 0.008 * sc, 0.012 * sc, 0, 'tree', 0, 0]);
    put('tree', lx, lz, 0.008 * sc, 0.012 * sc, 0.008 * sc, 0, 0, 0);
  };
  const pick = arr => arr[Math.floor(r() * arr.length)];
  const flo = (lo, hi) => Math.max(1, Math.round(lo + (hi - lo) * r()));

  if (b.zone === Z.PARK) {
    pad(0x7cb356);
    const nt = 6 + Math.floor(r() * 8);
    for (let i = 0; i < nt; i++) tree((r() - 0.5) * S * 0.85, (r() - 0.5) * S * 0.85, 0.8 + r() * 0.6);
    b.jobArea += 0.00002;
    return;
  }

  if (b.zone === Z.IND) {
    pad(0xb6b3aa);
    const sheds = 1 + Math.floor(r() * 3);
    for (let i = 0; i < sheds; i++) {
      const sx = S * (0.35 + r() * 0.45), sz = S * (0.22 + r() * 0.2);
      const lx = (r() - 0.5) * (S - sx) * 0.9, lz = sheds > 1 ? (i / (sheds - 1) - 0.5) * (S - sz) * 0.95 : 0;
      body(lx, lz, sx, sz, flo(2, 4), pick(indus), 3, r() < 0.6 ? 'saw' : 'flat', pick(indus), 'job');
    }
    if (r() < 0.45) { // tanks or a stack
      const lx = (r() - 0.5) * S * 0.7, lz = (r() - 0.5) * S * 0.7;
      if (r() < 0.5) { const d = 0.014 + r() * 0.01; if (free(lx, lz, d / 2, d / 2)) { take(lx, lz, d / 2, d / 2); put('cyl', lx, lz, d, 0.012 + r() * 0.01, d, 0, 0xdedfdc, 0); foot(lx, lz, d, d, 0.02); } }
      else if (free(lx, lz, 0.003, 0.003)) { take(lx, lz, 0.003, 0.003); put('cyl', lx, lz, 0.004, 0.035 + r() * 0.03, 0.004, 0, 0x9a8f86, 0); foot(lx, lz, 0.005, 0.005, 0.06); }
    }
    return;
  }

  if (b.zone === Z.TOUR) {
    pad(east ? 0x9dbb78 : 0xdbd1bb);
    if (east) {
      // a temple court: a hall with a flared roof, a pagoda, trees
      const hc = cu === 'k' ? 0x8f3a2e : cu === 'j' ? 0x7a4a35 : 0xa13a2a;
      const roofC = cu === 'j' ? 0x3e4650 : 0x4c5258;
      body(0, -S * 0.16, S * 0.42, S * 0.24, 2, hc, 0, 'flare', roofC, 'job');
      const tiers = cu === 'j' ? 5 : 3 + Math.floor(r() * 3);
      const px = S * 0.26, pz = S * 0.26, pr = 0.0145;
      if (free(px, pz, pr, pr)) {
        take(px, pz, pr, pr);
        let y = 0;
        for (let t = 0; t < tiers; t++) {
          const s = 0.022 * (1 - t * 0.12);
          put('box', px, pz, s * 0.7, FL * 1.1, s * 0.7, 0, hc, 0, y);
          put('flare', px, pz, s * 1.25, 0.004, s * 1.25, 0, roofC, 0, y + FL * 1.1);
          y += FL * 1.1 + 0.004;
        }
        foot(px, pz, pr * 2, pr * 2, y);
      }
      for (let i = 0; i < 6; i++) tree(-S * 0.3 + (r() - 0.5) * S * 0.25, S * 0.05 + r() * S * 0.38, 0.9);
    } else {
      // a church with a spire on a square
      const wc = pick([0xcfc4ae, 0xb9ad98, 0xd8cdb5]);
      body(-S * 0.08, 0, S * 0.5, S * 0.22, 5, wc, 0, 'gable', pick(P.roof), 'job');
      const tx = S * 0.27, tw = S * 0.08;
      if (free(tx, 0, tw, tw)) {
        take(tx, 0, tw, tw);
        put('box', tx, 0, S * 0.14, FL * 12, S * 0.14, 0, wc, 0);
        put('cone', tx, 0, S * 0.16, FL * 9, S * 0.16, Math.PI / 4, pick([0x55615c, 0x4b5763, 0x6e5a48]), 0, FL * 12);
        foot(tx, 0, S * 0.16, S * 0.16, FL * 21);
      }
      for (let i = 0; i < 4; i++) tree((r() - 0.5) * S * 0.8, S * 0.36, 0.8);
    }
    b.jobArea += 0.0003;
    return;
  }

  const isCom = b.zone === Z.COM;
  const core = isCom && dn < 0.2;
  if (isCom) {
    pad(0xc6c3ba);
    if (core && highCap > 12) {
      // a podium along one side, towers behind it
      body(0, S * 0.36, S * 0.9, S * 0.2, flo(3, 6), pick(P.wall), 1, 'flat', 0, 'mix');
      const n = 1 + Math.floor(r() * 2);
      for (let i = 0; i < n; i++) {
        const sx = S * (n > 1 ? 0.3 + r() * 0.12 : 0.36 + r() * 0.2), sz = S * (0.3 + r() * 0.14);
        const lx = n > 1 ? (i - 0.5) * S * 0.46 : (r() - 0.5) * S * 0.16, lz = -S * 0.1 + (r() - 0.5) * S * 0.1;
        const floors = flo(highCap * 0.35, highCap * (1.05 - dn * 2));
        body(lx, lz, sx, sz, floors, pick(glass), 2, r() < 0.5 ? 'cap' : 'flat', 0x9aa1a6, 'job');
      }
    } else if (east) {
      // street-front mid-rises, many narrow buildings
      const per = 3 + Math.floor(r() * 3);
      for (let side = -1; side <= 1; side += 2) for (let i = 0; i < per; i++) {
        const sx = S / per * 0.9, sz = S * 0.36;
        body((i + 0.5) / per * S * 0.97 - S * 0.485, side * S * 0.27, sx, sz, flo(3, Math.min(highCap, 14)), pick(P.low), 5, 'flat', 0, 'mix');
      }
    } else {
      // perimeter block: buildings along all four sides around a court
      const floors = Math.min(highCap, flo(4, cu === 'a' ? 6 : 7));
      const roof = cu === 'a' ? 'flat' : 'hip';
      const rc = pick(P.roof);
      for (let s = 0; s < 4; s++) {
        const rot = s * Math.PI / 2;
        const lx = Math.round(Math.cos(rot)) * S * 0.34, lz = Math.round(Math.sin(rot)) * S * 0.34;
        if (s % 2 === 0) body(lx, lz, S * 0.24, S * 0.9, floors, pick(P.wall), 1, roof, rc, 'mix');
        else body(lx, lz, S * 0.38, S * 0.24, floors, pick(P.wall), 1, roof, rc, 'mix');
      }
    }
    return;
  }

  // residential
  const town = c.kind === 'town';
  if (east) {
    if ((cu === 'k' || cu === 'c') && !town && dn > 0.25 && r() < (cu === 'c' ? 0.85 : 0.7)) {
      // apartment complex: parallel slabs, greenery between
      pad(0x8fbf62);
      const rows = 2 + Math.floor(r() * 2), cols = cu === 'c' ? 2 : 1 + Math.floor(r() * 2);
      const floors = cu === 'c' ? flo(22, 34) : flo(12, 25);
      const wallC = pick(P.wall), acc = pick(P.accent);
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
        const sx = cu === 'c' ? S * 0.32 : S / cols * 0.8, sz = cu === 'c' ? S * 0.2 : 0.013;
        const lx = ((j + 0.5) / cols - 0.5) * S * 0.96, lz = ((i + 0.5) / rows - 0.5) * S * 0.96;
        body(lx, lz, sx, sz, Math.round(floors * (0.85 + r() * 0.3)), wallC, 1, 'cap', acc, 'res');
      }
      for (let i = 0; i < 5; i++) tree((r() - 0.5) * S * 0.9, (r() - 0.5) * S * 0.9, 0.7);
    } else if (cu === 'j' && !town && dn < 0.55 && r() < 0.45) {
      pad(0xbcbab0);
      body(0, -S * 0.08, S * 0.7, S * 0.3, flo(6, 12), pick(P.wall), 1, 'flat', 0, 'res');
      for (let i = 0; i < 3; i++) body((i - 1) * S * 0.3, S * 0.32, S * 0.24, S * 0.2, 2, pick(P.low), 4, 'hip', pick(P.roof), 'res');
    } else {
      // dense low houses
      pad(cu === 'j' ? 0xbab9af : 0xbfb8a8);
      const per = town ? 3 : 4;
      for (let i = 0; i < per; i++) for (let j = 0; j < per; j++) {
        if (r() < 0.12) continue;
        const tiled = cu === 'j' ? r() < 0.75 : town && r() < 0.35;
        const roof = tiled ? (cu === 'j' ? 'hip' : 'flare') : 'flat';
        const room = S / per / (roof === 'flare' ? 1.32 : 1.06);
        const sx = room * (0.72 + r() * 0.2), sz = room * (0.68 + r() * 0.24);
        const lx = ((i + 0.5) / per - 0.5) * S * 0.97, lz = ((j + 0.5) / per - 0.5) * S * 0.97;
        body(lx, lz, sx, sz, town ? flo(1, 2) : flo(2, 4), pick(P.low), 4, roof, pick(P.roof), 'res');
      }
    }
  } else {
    if (!town && dn < 0.5) {
      // terraces / mid-rise residential
      pad(0xbdb7aa);
      const floors = cu === 'a' ? flo(2, 3) : flo(4, 6);
      const rc = pick(P.roof);
      for (let side = -1; side <= 1; side += 2) {
        const segs = 2 + Math.floor(r() * 3);
        for (let i = 0; i < segs; i++) body(((i + 0.5) / segs - 0.5) * S * 0.92, side * S * 0.28, S * 0.92 / segs * 0.9, S * 0.28, floors, pick(P.wall), 1, cu === 'a' ? 'gable' : 'hip', rc, 'res');
      }
    } else if (cu === 's' && !town && r() < 0.35) {
      pad(0x8fbf62);
      body(0, -S * 0.2, S * 0.85, 0.012, flo(9, 12), pick(P.wall), 1, 'flat', 0, 'res');
      body(0, S * 0.22, S * 0.85, 0.012, flo(9, 12), pick(P.wall), 1, 'flat', 0, 'res');
    } else {
      // detached houses with gardens
      pad(0x92c262);
      const per = 3;
      for (let i = 0; i < per; i++) for (let j = 0; j < 2; j++) {
        if (r() < 0.1) continue;
        const sx = 0.011 + r() * 0.004, sz = 0.009 + r() * 0.003;
        const lx = ((i + 0.5) / per - 0.5) * S * 0.92, lz = (j - 0.5) * S * 0.5;
        body(lx, lz, sx, sz, flo(1, 2), pick(P.wall.concat(P.low)), 4, 'gable', pick(P.roof), 'res');
        if (r() < 0.5) tree(lx, lz + (j ? 1 : -1) * 0.014, 0.9);
      }
    }
  }
};

/** Highways between nearby towns (visual). Each stops short of the town it reaches; streets take over there. */
World.roadNet = function (w) {
  const cs = w.cities, edges = [], inTree = new Set([0]);
  if (cs.length < 2) return [];
  while (inTree.size < cs.length) {
    let best = null, bd = Infinity;
    for (const a of inTree) for (let b = 0; b < cs.length; b++) {
      if (inTree.has(b)) continue;
      const d = U.dist(cs[a].x, cs[a].z, cs[b].x, cs[b].z);
      if (d < bd) { bd = d; best = [a, b]; }
    }
    edges.push(best); inTree.add(best[1]);
  }
  // a few extra links between big places
  const linkKm = Math.max(45, Math.sqrt(w.area / cs.length) * 1.5);
  for (let a = 0; a < cs.length; a++) for (let b = a + 1; b < cs.length; b++) {
    if (cs[a].kind === 'town' || cs[b].kind === 'town') continue;
    const d = U.dist(cs[a].x, cs[a].z, cs[b].x, cs[b].z);
    if (d < linkKm && !edges.some(e => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a))) edges.push([a, b]);
  }
  const roads = [], step = Math.max(0.4, w.grid.cell * 0.5);
  for (const [a, b] of edges) {
    const A = cs[a], B = cs[b];
    const d = U.dist(A.x, A.z, B.x, B.z);
    const n = Math.max(4, Math.ceil(d / step));
    const nx = -(B.z - A.z) / d, nz = (B.x - A.x) / d;
    const bend = Math.sin(a * 12.9 + b * 7.3) * d * 0.06;
    const pts = [];
    let wet = 0;
    for (let i = 0; i <= n; i++) {
      const t = i / n, s = Math.sin(t * Math.PI) * bend;
      const x = U.lerp(A.x, B.x, t) + nx * s, z = U.lerp(A.z, B.z, t) + nz * s;
      if (w.landAt(x, z) === 0) wet++;
      if (U.dist(x, z, A.x, A.z) < A.R * 0.6 || U.dist(x, z, B.x, B.z) < B.R * 0.6) continue;
      pts.push([x, z]);
    }
    if (wet > n * 0.08 || pts.length < 2) continue;
    roads.push({ pts, a, b, major: A.kind !== 'town' && B.kind !== 'town' });
  }
  return roads;
};

/**
 * The trees of one forest tile, made on demand for the view and the same every time.
 * Skips towns, highways, rivers and anything `blocked(x, z)` says is taken (track, stations).
 * Returns a flat list [x, y, z, scale, snow, ...].
 */
World.forestTile = function (w, ti, tj, size, blocked) {
  const out = [], spacing = 0.26;
  const r = U.makeRng((w.seed * 977 + ti * 92821 + tj * 68917) >>> 0);
  const x0 = ti * size, z0 = tj * size;
  for (let z = z0 + spacing / 2; z < z0 + size; z += spacing) for (let x = x0 + spacing / 2; x < x0 + size; x += spacing) {
    const jx = x + (r() - 0.5) * spacing, jz = z + (r() - 0.5) * spacing, sc = 0.75 + r() * 0.6;
    if (jx < 0 || jz < 0 || jx > w.width || jz > w.height) continue;
    if (w.forestAt(jx, jz) < 0.1) continue;
    const h = w.heightAt(jx, jz);
    if (h < 0.02 || h > 1.25) continue;
    if (w.landAt(jx, jz) === 0 || w.slopeAt(jx, jz) > 0.6) continue;
    let urban = false;
    for (const c of w.citiesAt(jx, jz)) if (U.dist(c.x, c.z, jx, jz) < c.R * 1.3 + 0.1) { urban = true; break; }
    if (urban) continue;
    const clear = 0.075 * sc;
    if (w.isRiver(jx, jz) || w.isRiver(jx + clear, jz) || w.isRiver(jx - clear, jz) || w.isRiver(jx, jz + clear) || w.isRiver(jx, jz - clear)) continue;
    if (w.nearRoad(jx, jz, clear) || (blocked && blocked(jx, jz, clear))) continue;
    out.push(jx, h, jz, sc, h > 0.7 ? 1 : 0);
  }
  return out;
};
