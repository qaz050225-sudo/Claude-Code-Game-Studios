// PROTOTYPE - NOT FOR PRODUCTION
// The 3D view: terrain, water, towns, forests, tracks, stations, trains, labels and the camera.
// World units are km: X east, Z south, Y up.
'use strict';

const R = {};
R.toggles = { borders: true, zones: false, labels: true };
R.quality = 'high';
R.cam = { tx: 50, tz: 50, dist: 60, yaw: 0.35, pitch: 0.92 };
R.handlers = { tap: null, hover: null, longpress: null };

// colours (sRGB hex): a clear, natural palette for a miniature model of a country
R.COL = {
  skyTop: 0x5d9fd8, skyHor: 0xd8eaf2, haze: 0xd3e3ea,
  seaDeep: 0x2a74a0, seaShallow: 0x47aec3, seaShore: 0x86d4c7, sand: 0xe8d7a2,
  grass: 0x8cc35b, meadow: 0x9dcd63, grassDry: 0xb2c765, hill: 0x76aa4d, forest: 0x4c8a43, forest2: 0x5a9a49,
  rock: 0xa1978b, rockDark: 0x8b8379, rockHigh: 0xbeb6ab, snow: 0xf3f6f8, foreign: 0xdcd8cb,
  water: 0x3e9ccb, river: 0x4aa8d2, road: 0x7c8086, street: 0x8f9298,
  ballast: 0xa39c91, sleepers: 0x6e5a48, concrete: 0xcac6bd, deckSide: 0xb3afa6, platform: 0xdad3c5,
  canopy: 0x5d6873, stationWall: 0xe8e1d1, kiosk: 0x6f93a8,
};
R.FIELDS = [0xe0d47e, 0xb8d66f, 0xa6cf63, 0xcfdc8c, 0xd6cc7a];
R.lin = hex => new THREE.Color().setHex(hex);

R.init = function (canvas) {
  R.canvas = canvas;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !CHEAP, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(CHEAP ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  // neutral tone mapping keeps the palette's colours as they are (filmic curves grey them)
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  R.renderer = renderer;
  const scene = new THREE.Scene();
  R.scene = scene;
  scene.fog = new THREE.Fog(R.COL.haze, 50, 400);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 3000);
  R.camera = camera;

  // afternoon: a warm sun from the west-southwest high enough to model every facet, a cool sky fill
  R.sunDir = new THREE.Vector3(-0.62, 0.56, 0.55).normalize();
  const hemi = new THREE.HemisphereLight(0xd6e8ff, 0x8d7c5a, 1.2);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d9, 2.7);
  sun.castShadow = true;
  const sm = CHEAP ? 2048 : 4096;
  sun.shadow.mapSize.set(sm, sm);
  sun.shadow.bias = -0.0003;
  sun.shadow.radius = 2.5;
  scene.add(sun, sun.target);
  R.sun = sun;

  // sky dome
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color(R.COL.skyTop) }, uHor: { value: new THREE.Color(R.COL.skyHor) }, uSun: { value: R.sunDir } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 uTop, uHor, uSun; varying vec3 vD;
      void main(){ float h = clamp(vD.y, -0.2, 1.0); vec3 c = mix(uHor, uTop, pow(max(h,0.0), 0.55));
        float s = max(dot(normalize(vD), normalize(uSun)), 0.0); c += vec3(1.0,0.86,0.62) * (pow(s, 10.0)*0.18 + pow(s, 500.0)*0.7);
        if (h < 0.0) c = mix(uHor, vec3(0.80,0.88,0.92), min(1.0, -h*4.0));
        gl_FragColor = vec4(c, 1.0); }`,
  });
  R.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), skyMat);
  R.sky.frustumCulled = false;
  R.sky.renderOrder = -10;
  scene.add(R.sky);

  R.root = new THREE.Group(); scene.add(R.root);
  R.netGroup = new THREE.Group(); scene.add(R.netGroup);
  R.previewGroup = new THREE.Group(); scene.add(R.previewGroup);
  R.labels = document.getElementById('labels');
  R.resize();
  window.addEventListener('resize', R.resize);
  R.input(canvas);
};

R.resize = function () {
  const w = window.innerWidth, h = window.innerHeight;
  R.renderer.setSize(w, h, false);
  R.camera.aspect = w / h;
  R.camera.updateProjectionMatrix();
};

R.setQuality = function (q) {
  R.quality = q;
  if (!R.renderer) return;
  R.renderer.setPixelRatio(CHEAP ? 1 : q === 'low' ? 0.75 : q === 'mid' ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  R.resize();
};

// ---------------------------------------------------------------- shaders

/** Adds the region and country border lines to the terrain material. */
R.terrainShader = function (mat, tex, size) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uB = { value: tex };
    sh.uniforms.uBSize = { value: size };
    sh.uniforms.uLW = R.uLW;
    sh.uniforms.uBorders = R.uBorders;
    sh.uniforms.uFine = R.uFine;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uB; uniform vec2 uBSize; uniform float uLW; uniform float uBorders; uniform float uFine; varying vec3 vWP;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec4 bt = texture2D(uB, vWP.xz / uBSize);
          float land = bt.b;
          float reg = (1.0 - smoothstep(uLW * 0.45, uLW, bt.r * 6.375 * uFine)) * uBorders * step(0.3, land) * step(land, 0.7);
          float cty = 1.0 - smoothstep(uLW * 0.8, uLW * 1.7, bt.g * 6.375 * uFine);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45,0.38,0.52), reg * 0.7);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20,0.17,0.15), cty * 0.85);
        }`);
  };
};

/**
 * Darkens the foot of a building's walls (baked ambient occlusion): the bottom few metres of a unit box or
 * cylinder, measured in world height through the instance scale.
 */
R.aoMat = function (mat) {
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAOh;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vAOh = position.y * length(instanceMatrix[1].xyz);
        #else
          vAOh = position.y;
        #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAOh;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= mix(0.6, 1.0, smoothstep(0.0, 0.007, vAOh));');
  };
  mat.customProgramCacheKey = () => 'ao';
  return mat;
};

/** Overlay ribbons whose width follows the zoom (track lines, previews). */
R.ribbonMat = function (opts = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthTest: !!opts.depthTest, depthWrite: false, fog: false,
    uniforms: { uHalfW: { value: 0.01 }, uOpacity: { value: opts.opacity == null ? 0.9 : opts.opacity }, uDash: { value: 0.05 }, uTime: { value: 0 } },
    vertexShader: `#include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec2 aPerp; attribute float aSide; attribute float aAlong; attribute float aDash; attribute vec3 aCol;
      uniform float uHalfW; varying float vAlong; varying float vDash; varying float vSide; varying vec3 vCol;
      void main(){ vec3 p = position; p.xz += aPerp * aSide * uHalfW; vAlong = aAlong; vDash = aDash; vSide = aSide; vCol = aCol;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float uOpacity; uniform float uDash; uniform float uTime; varying float vAlong; varying float vDash; varying float vSide; varying vec3 vCol;
      void main(){
        #include <logdepthbuf_fragment>
        if (vDash > 0.5 && fract(vAlong / uDash) > 0.58) discard;
        vec3 c = vCol; if (abs(vSide) > 0.72) c *= 0.55;
        if (vDash > 1.5) c = mix(c, vec3(1.0), 0.45 + 0.2 * sin(vAlong / uDash * 6.2832 - uTime * 4.0));
        gl_FragColor = vec4(c, uOpacity);
      }`,
  });
};

/** Builds ribbon geometry from points [{x,y,z,col:[r,g,b],dash}] (one strip). */
R.ribbonGeo = function (pts) {
  const n = pts.length;
  if (n < 2) return null;
  const pos = new Float32Array(n * 2 * 3), perp = new Float32Array(n * 2 * 2), side = new Float32Array(n * 2), along = new Float32Array(n * 2), dash = new Float32Array(n * 2), col = new Float32Array(n * 2 * 3);
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    if (i > 0) acc += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    for (let s = 0; s < 2; s++) {
      const k = i * 2 + s;
      pos.set([p.x, p.y, p.z], k * 3); perp.set([-dz, dx], k * 2); side[k] = s ? 1 : -1; along[k] = acc; dash[k] = p.dash || 0;
      col.set(p.col, k * 3);
    }
  }
  const idx = [];
  for (let i = 0; i + 1 < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aPerp', new THREE.BufferAttribute(perp, 2));
  g.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
  g.setAttribute('aAlong', new THREE.BufferAttribute(along, 1));
  g.setAttribute('aDash', new THREE.BufferAttribute(dash, 1));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
};
R.rgb = hex => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

// ---------------------------------------------------------------- geometry kit

R.merge = function (geos) {
  const parts = geos.map(g => g.index ? g.toNonIndexed() : g);
  let n = 0; for (const g of parts) n += g.attributes.position.count;
  const hasCol = parts.every(g => g.attributes.color);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = hasCol ? new Float32Array(n * 3) : null;
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (col) col.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
};
R.polyGeo = function (tris) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(2), 3));
  g.computeVertexNormals();
  return g;
};
R.makeGeoms = function () {
  if (R.G) return R.G;
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const a = [-0.5, 0, -0.5], b = [0.5, 0, -0.5], c = [0.5, 0, 0.5], d = [-0.5, 0, 0.5];
  const gable = R.polyGeo([[a, [-0.5, 1, 0], [0.5, 1, 0]], [a, [0.5, 1, 0], b], [d, c, [0.5, 1, 0]], [d, [0.5, 1, 0], [-0.5, 1, 0]], [a, d, [-0.5, 1, 0]], [b, [0.5, 1, 0], c]]);
  const hipG = (rx, lift) => {
    const r1 = [-rx, 1, 0], r2 = [rx, 1, 0];
    const A = [-0.5, lift, -0.5], B = [0.5, lift, -0.5], C = [0.5, lift, 0.5], D = [-0.5, lift, 0.5];
    const tris = [[A, r1, r2], [A, r2, B], [D, C, r2], [D, r2, r1], [A, D, r1], [B, r2, C]];
    if (lift > 0) tris.push([[-0.5, 0, -0.5], A, B], [[-0.5, 0, -0.5], B, [0.5, 0, -0.5]], [[-0.5, 0, 0.5], [0.5, 0, 0.5], C], [[-0.5, 0, 0.5], C, D]);
    return R.polyGeo(tris);
  };
  const saw = (() => {
    const tris = [], k = 4;
    for (let i = 0; i < k; i++) {
      const x0 = -0.5 + i / k, x1 = x0 + 1 / k;
      const p0 = [x0, 0, -0.5], p1 = [x1, 0, -0.5], q1 = [x1, 1, -0.5], p2 = [x0, 0, 0.5], p3 = [x1, 0, 0.5], q3 = [x1, 1, 0.5];
      tris.push([p0, q1, p1], [p2, p3, q3], [p0, p2, q3], [p0, q3, q1], [p1, q1, q3], [p1, q3, p3]);
    }
    return R.polyGeo(tris);
  })();
  // a geometry painted one colour per part (sRGB hex), for models whose parts differ in colour
  const paint = (g, hex) => {
    g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals();
    const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  };
  const treeClump = () => {
    // a stand of nine trees, firs and broadleaves, each some 9 m across and 20 m tall once the instance is scaled
    const gs = [];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.399, r = 0.15 * Math.sqrt(i + 0.4), s = 0.8 + ((i * 37) % 7) / 15, x = Math.cos(a) * r, z = Math.sin(a) * r;
      gs.push(paint(new THREE.CylinderGeometry(0.011 * s, 0.016 * s, 0.12 * s, 4, 1, true).translate(x, 0.06 * s, z), 0x7a5a3c));
      if ((i * 5) % 3 !== 0) {
        gs.push(paint(new THREE.ConeGeometry(0.085 * s, 0.26 * s, 5).translate(x, 0.2 * s, z), 0x3d7a3d));
        gs.push(paint(new THREE.ConeGeometry(0.06 * s, 0.2 * s, 5).translate(x, 0.33 * s, z), 0x4a8a44));
      } else gs.push(paint(new THREE.IcosahedronGeometry(0.095 * s, 0).translate(x, 0.2 * s, z), 0x6eae4a));
    }
    return R.merge(gs);
  };
  // the same stand seen from afar: one four-sided pyramid per tree, about a tenth of the faces
  const clumpLow = () => {
    const gs = [];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.399, r = 0.15 * Math.sqrt(i + 0.4), s = 0.8 + ((i * 37) % 7) / 15, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const fir = (i * 5) % 3 !== 0, rw = (fir ? 0.085 : 0.1) * s, top = (fir ? 0.43 : 0.3) * s;
      gs.push(paint(new THREE.ConeGeometry(rw, top, 4, 1, true).translate(x, top / 2 + 0.02 * s, z), fir ? 0x3f7c3e : 0x6aa94a));
    }
    return R.merge(gs);
  };
  const broadleaf = R.merge([paint(new THREE.CylinderGeometry(0.09, 0.12, 0.45, 5).translate(0, 0.22, 0), 0x7a5a3c), paint(new THREE.IcosahedronGeometry(0.55, 0).translate(0, 0.85, 0), 0xffffff)]);
  R.G = {
    box, pad: box, gable,
    hip: hipG(0.22, 0), flare: hipG(0.3, 0.12), saw,
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 12).translate(0, 0.5, 0),
    cone: new THREE.ConeGeometry(0.62, 1, 4).translate(0, 0.5, 0),
    tree: broadleaf,
    clump: treeClump(),
    clumpLow: clumpLow(),
    car: (() => { const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); return g; })(),
  };
  return R.G;
};

// ---------------------------------------------------------------- world

R.clearGroup = function (g) {
  for (const o of g.children.slice()) {
    g.remove(o);
    o.traverse(q => { if (q.geometry && !q.userData.sharedGeo) q.geometry.dispose(); if (q.material && !q.userData.sharedMat) (Array.isArray(q.material) ? q.material : [q.material]).forEach(m => m.dispose()); });
  }
};

R.setWorld = function (G) {
  R.game = G;
  const w = G.world;
  R.world = w;
  R.clearGroup(R.root); R.clearGroup(R.netGroup); R.clearGroup(R.previewGroup);
  R.trackCache = new Map(); R.stationCache = new Map(); R.netSig = ''; R.netHash = new Map(); R.netDirty = [];
  R.uLW = { value: 0.2 }; R.uBorders = { value: R.toggles.borders ? 1 : 0 }; R.uFine = { value: w.fine.cell };
  R.makeGeoms();
  R.buildTerrain(w);
  R.buildWater(w);
  R.buildRoads(w);
  R.initCities(w);
  R.initForest(w);
  R.buildTrainMeshes();
  R.buildLabels(G);
  const c = w.capital;
  R.focus(c.x, c.z, U.clamp(c.R * 5.5, 18, 27)); // inside the 30 km in which town buildings are drawn
};

/**
 * Moves a material's vertices a fraction k of the way toward the camera. The picture does not change, only the
 * depth: ground overlays (roads, rivers, track beds, town ground) then never flicker against the terrain under
 * them. (Polygon offset does nothing here: the log depth buffer writes its own depth.)
 */
R.pullForward = function (mat, k) {
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey && mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, rd) => {
    if (prev) prev(sh, rd);
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      mvPosition.xyz *= ${(1 - k).toFixed(6)}; gl_Position = projectionMatrix * mvPosition;`);
  };
  mat.customProgramCacheKey = () => (prevKey ? prevKey() : '') + '|pf' + k;
  return mat;
};

/** A repeatable random number in [0,1) for integer cell coordinates. */
R.hash2 = function (x, z) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

R.terrainPalette = function () {
  const C = {};
  for (const k in R.COL) C[k] = new THREE.Color(R.COL[k]);
  C.fields = R.FIELDS.map(h => new THREE.Color(h));
  return C;
};

/**
 * The colour of one terrain face: one flat colour per triangle, in clear bands (shore, sand, grass, forest,
 * fields, rock, snow) with patches a few faces wide, so the facets read as a model, not as a photo.
 * h: mean height, sl: the face's own slope, fd: forest cover, fk: field weight, land: 0 sea, 1 country, 2 abroad.
 */
R.faceColor = function (w, x, z, h, sl, fd, fk, land, dl, dsea, out, C, bank) {
  const s = w.scale, cell = w.grid.cell;
  if (h <= 0.0004 || (land === 0 && h <= 0.0012)) {
    const d = dsea / s;
    if (d < 0.7) out.copy(C.seaShore).lerp(C.seaShallow, U.smooth(0.05, 0.7, d));
    else out.copy(C.seaShallow).lerp(C.seaDeep, U.smooth(0.7, 6, d));
    return out;
  }
  const patch = R.hash2(Math.floor(x / (cell * 3.3)), Math.floor(z / (cell * 3.3)));
  if (h < 0.014 && dl < 0.45 && sl < 0.3) out.copy(C.sand);
  else {
    out.copy(patch < 0.4 ? C.grass : patch < 0.75 ? C.meadow : C.grassDry);
    if (h > 0.12) out.lerp(C.hill, U.smooth(0.12, 0.4, h));
    if (fd > 0.5) out.copy(patch < 0.5 ? C.forest : C.forest2);
    else if (fk > 0.35) {
      const pf = R.hash2(Math.floor(x / (cell * 2)) + 7919, Math.floor(z / (cell * 2)) - 131);
      if (pf < 0.6) out.copy(C.fields[Math.floor(pf / 0.6 * C.fields.length)]);
    }
    // rock on steep faces, but low ground and the banks a river cut stay green
    const rockAt = 0.45 + U.smooth(0.16, 0.03, h) * 0.6;
    if (bank) { if (sl > 0.3) out.copy(patch < 0.5 ? C.hill : C.forest2); }
    else if (sl > rockAt) out.copy(sl > rockAt + 0.4 ? C.rockDark : C.rock);
    if (h > 0.85 && sl > 0.22) out.copy(C.rockHigh);
    if (h + (1 - Math.min(sl, 1)) * 0.08 > 1.12 && sl < 0.95) out.copy(C.snow);
  }
  if (land === 2) out.lerp(C.foreign, 0.3);
  return out;
};

/**
 * Faceted terrain: one flat colour per triangle, shaded by the sun per face, with hollows a little darker
 * (ambient occlusion baked from the height field), in chunks that each keep their own origin (float precision).
 */
R.buildTerrain = function (w) {
  const { cell, w: gw, h: gh } = w.grid, gs = gw + 1, n = gs * (gh + 1), s = w.scale;
  const FINE = w.fine.cell, fw = w.fine.w, fh = w.fine.h;
  const C = R.terrainPalette();
  const tmp = new THREE.Color();
  const vy = new Float32Array(n), vfd = new Float32Array(n), vfk = new Float32Array(n), vao = new Float32Array(n), vfade = new Float32Array(n);
  const edgeKm = 4 * s;
  for (let j = 0; j <= gh; j++) for (let i = 0; i <= gw; i++) {
    const k = j * gs + i, x = i * cell, z = j * cell;
    let h = w.H[k];
    const fi = w.fineIdx(x, z), land = w.land[fi];
    const sl = w.slopeAt(x, z), dl = w.dLand[fi] / s;
    const fd = land !== 0 && h > 0.02 && h < 1.25 && sl < 0.6 ? U.smooth(0.06, 0.3, w.forestAt(x, z)) : 0;
    vfd[k] = fd;
    vfk[k] = land === 1 && fd < 0.25 && sl < 0.12 && h < 0.4 && dl > 0.4 ? U.smooth(0.25, 0.05, fd) * U.smooth(0.12, 0.04, sl) : 0;
    // fade the map edge into the sea
    const de = Math.min(x, z, w.width - x, w.height - z);
    if (de < edgeKm && land !== 1) { const t = U.smooth(edgeKm, 0, de); h = U.lerp(h, -0.05, t); vfade[k] = t; }
    vy[k] = h;
  }
  // vertices on the banks a river cut through the ground
  const vbank = new Uint8Array(n);
  for (const rv of w.rivers) for (let q = 0; q < rv.pts.length; q++) {
    const [x, z] = rv.pts[q], rad = rv.w[q] * 0.5 + cell * 1.5;
    const i0 = Math.max(0, Math.floor((x - rad) / cell)), i1 = Math.min(gw, Math.ceil((x + rad) / cell));
    const j0 = Math.max(0, Math.floor((z - rad) / cell)), j1 = Math.min(gh, Math.ceil((z + rad) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (U.dist(i * cell, j * cell, x, z) < rad) vbank[j * gs + i] = 1;
  }
  // baked ambient occlusion: a vertex below the mean of its neighbours sits in a hollow
  const aoK = 1 / (cell * 0.08 + 0.008);
  for (let j = 0; j <= gh; j++) for (let i = 0; i <= gw; i++) {
    const k = j * gs + i;
    const m = (vy[i > 0 ? k - 1 : k] + vy[i < gw ? k + 1 : k] + vy[j > 0 ? k - gs : k] + vy[j < gh ? k + gs : k]) * 0.25;
    const cav = (m - vy[k]) * aoK;
    vao[k] = 1 - U.clamp(cav, 0, 1) * 0.3 + U.clamp(-cav, 0, 1) * 0.04;
  }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0, flatShading: true });
  // border distance texture, in units of the mask cell so lines read at any map size:
  // R region, G country border (value 255 = 6.4 cells), B land code
  const data = new Uint8Array(fw * fh * 4), land = w.land;
  const dB = World.chamfer(fw, fh, k => {
    const l = land[k]; if (l === 0) return false;
    const i = k % fw, j = (k / fw) | 0, o2 = l === 1 ? 2 : 1;
    return (i > 0 && land[k - 1] === o2) || (i < fw - 1 && land[k + 1] === o2) || (j > 0 && land[k - fw] === o2) || (j < fh - 1 && land[k + fw] === o2);
  }, FINE, true);
  for (let k = 0; k < fw * fh; k++) {
    data[k * 4] = Math.min(255, w.dRegion[k] / FINE * 40);
    data[k * 4 + 1] = Math.min(255, dB[k] / FINE * 40);
    data[k * 4 + 2] = land[k] === 0 ? 0 : land[k] === 1 ? 128 : 255;
    data[k * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, fw, fh, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  R.terrainShader(mat, tex, new THREE.Vector2(fw * FINE, fh * FINE));
  R.terrainChunks = [];
  const CH = 48;
  for (let cj = 0; cj < gh; cj += CH) for (let ci = 0; ci < gw; ci += CH) {
    const i1 = Math.min(gw, ci + CH), j1 = Math.min(gh, cj + CH), ox = ci * cell, oz = cj * cell;
    const nt = (i1 - ci) * (j1 - cj) * 2;
    const pos = new Float32Array(nt * 9), col = new Float32Array(nt * 9);
    let o = 0;
    const tri = (a, b, c, salt) => {
      const xa = (a % gs) * cell, za = Math.floor(a / gs) * cell, xb = (b % gs) * cell, zb = Math.floor(b / gs) * cell, xc = (c % gs) * cell, zc = Math.floor(c / gs) * cell;
      const cx = (xa + xb + xc) / 3, cz = (za + zb + zc) / 3, h = (vy[a] + vy[b] + vy[c]) / 3;
      // the face's own slope, from its normal
      const ux = xb - xa, uy = vy[b] - vy[a], uz = zb - za, wx = xc - xa, wy = vy[c] - vy[a], wz = zc - za;
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const sl = Math.hypot(nx, nz) / Math.max(Math.abs(ny), 1e-9);
      const fi = w.fineIdx(cx, cz);
      R.faceColor(w, cx, cz, h, sl, (vfd[a] + vfd[b] + vfd[c]) / 3, (vfk[a] + vfk[b] + vfk[c]) / 3, w.land[fi], w.dLand[fi] / s, w.dSea[fi], tmp, C, vbank[a] + vbank[b] + vbank[c] >= 2);
      const fade = (vfade[a] + vfade[b] + vfade[c]) / 3;
      if (fade > 0) tmp.lerp(C.seaDeep, fade * 0.7);
      tmp.multiplyScalar((0.955 + R.hash2(a, salt) * 0.09) * (vao[a] + vao[b] + vao[c]) / 3);
      for (const v of [a, b, c]) {
        pos[o * 3] = (v % gs) * cell - ox; pos[o * 3 + 1] = vy[v]; pos[o * 3 + 2] = Math.floor(v / gs) * cell - oz;
        col[o * 3] = tmp.r; col[o * 3 + 1] = tmp.g; col[o * 3 + 2] = tmp.b; o++;
      }
    };
    for (let j = cj; j < j1; j++) for (let i = ci; i < i1; i++) {
      const a = j * gs + i, b = a + 1, c2 = a + gs, d = c2 + 1;
      tri(a, c2, b, 1); tri(b, c2, d, 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(ox, 0, oz);
    mesh.receiveShadow = true;
    mesh.userData.sharedMat = R.terrainChunks.length > 0;
    R.root.add(mesh);
    R.terrainChunks.push(mesh);
  }
};

/** A ribbon mesh along points [[x,z],...] with half width hw(i) and height y(i), kept relative to its first point. */
R.groundRibbon = function (P, hwFn, yFn, mat) {
  const ox = P[0][0], oz = P[0][1], pos = [], idx = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const hw = hwFn(i), x = P[i][0], z = P[i][1], y = yFn(i, x, z, dx, dz, hw);
    pos.push(x - dz * hw - ox, y, z + dx * hw - oz, x + dz * hw - ox, y, z - dx * hw - oz);
    if (i < P.length - 1) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.userData.sharedMat = true; m.receiveShadow = true;
  m.position.set(ox, 0, oz);
  return m;
};

R.buildWater = function (w) {
  // a clear sea: the shelf and the shallows show through it as turquoise
  const mat = new THREE.MeshStandardMaterial({ color: R.COL.water, roughness: 0.2, metalness: 0, transparent: true, opacity: 0.72 });
  const pad = 4000 * w.scale;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(w.width + pad, w.height + pad, 160, 160).rotateX(-Math.PI / 2), mat);
  sea.position.set(w.width / 2, 0, w.height / 2);
  sea.receiveShadow = true;
  R.root.add(sea);
  // rivers: ribbons draped on the ground, drawn just in front of it
  const rmat = R.pullForward(new THREE.MeshStandardMaterial({ color: R.COL.river, roughness: 0.2, metalness: 0, flatShading: true }), 0.0004);
  for (const rv of w.rivers) R.root.add(R.groundRibbon(rv.pts, i => rv.w[i] * 0.5, i => rv.y[i], rmat));
};

R.buildRoads = function (w) {
  const mat = R.pullForward(new THREE.MeshStandardMaterial({ color: R.COL.road, roughness: 0.9, flatShading: true }), 0.0005);
  for (const rd of w.roads) {
    const P = [];
    for (let i = 0; i + 1 < rd.pts.length; i++) {
      const [x0, z0] = rd.pts[i], [x1, z1] = rd.pts[i + 1];
      for (let t = 0; t < 1; t += 0.25) P.push([U.lerp(x0, x1, t), U.lerp(z0, z1, t)]);
    }
    P.push(rd.pts[rd.pts.length - 1]);
    const hw = rd.major ? 0.014 : 0.008;
    R.root.add(R.groundRibbon(P, () => hw, (i, x, z, dx, dz) => Math.max(w.heightAt(x - dz * hw, z + dx * hw), w.heightAt(x + dz * hw, z - dx * hw), w.heightAt(x, z), 0.002) + 0.0015, mat));
  }
};

// ---------------------------------------------------------------- towns
// Every town always has its street grid, block grounds, zone tiles and a far model: the biggest buildings of
// each block as low-poly 3D models. All of its buildings (World.ensureCity) are made and instanced only when
// the camera comes near, and stand in for the far model until the camera leaves.

/** Materials for the town models, shared by every town. */
R.townMats = function () {
  if (R.TM) return R.TM;
  const std = (o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: 0xffffff, roughness: 0.85, metalness: 0, flatShading: true }, o));
  R.TM = {
    body: R.aoMat(std()),
    roof: std({ roughness: 0.75 }),
    tree: std({ roughness: 1, vertexColors: true }),
    ground: R.pullForward(std({ roughness: 0.95 }), 0.0004),
  };
  return R.TM;
};

/** Instanced copies of one geometry from rows [x, y, z, sx, sy, sz, rot, colour] relative to the group. */
R.instances = function (geo, mat, rows, shadow = true) {
  const mesh = new THREE.InstancedMesh(geo, mat, rows.length);
  mesh.userData.sharedMat = true; mesh.userData.sharedGeo = true;
  const m = R._im || (R._im = new THREE.Matrix4()), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  rows.forEach((r, i) => {
    e.set(0, -r[6], 0); q.setFromEuler(e);
    mesh.setMatrixAt(i, m.compose(v.set(r[0], r[1], r[2]), q, sc.set(r[3], r[4], r[5])));
    mesh.setColorAt(i, col.setHex(r[7]));
  });
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
};

R.initCities = function (w) {
  R.cityState = w.cities.map(c => ({ c, group: null, used: 0, far: null }));
  const G0 = R.makeGeoms(), TM = R.townMats();
  const Z = World.ZONE;
  const zoneCol = { [Z.RES]: 0xb5cf4a, [Z.COM]: 0x48a6dc, [Z.IND]: 0xd79a2b, [Z.TOUR]: 0xd0479a, [Z.PARK]: 0x6aa86a };
  R.zoneMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: tune.zoneOverlayOpacity, depthWrite: false, depthTest: false, fog: false });
  const quad = R.quadGeo || (R.quadGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  const treeCols = [0x5f9e45, 0x6aa84c, 0x4f8f40, 0x77b052];
  R.zoneMeshes = [];
  for (const st of R.cityState) {
    const c = st.c, blocks = c.blocks.filter(b => !b.empty);
    // the street grid: one asphalt tile per block, meeting its neighbours, with the block's ground on top
    const ground = [], zones = [];
    const bodies = [], roofs = { gable: [], hip: [], flare: [], saw: [], box: [] }, trees = [];
    for (const b of blocks) {
      const y0 = Math.max(0.002, w.heightAt(b.x, b.z)), x = b.x - c.x, z = b.z - c.z;
      ground.push([x, y0 + 0.0002, z, c.pitch * 1.002, 1, c.pitch * 1.002, b.rot, R.COL.street]);
      ground.push([x, y0 + 0.0006, z, b.size, 1, b.size, b.rot, b.pad || 0x9cc068]);
      zones.push([x, y0 + 0.003, z, c.pitch * 0.96, 1, c.pitch * 0.96, b.rot, zoneCol[b.zone]]);
      const cs = Math.cos(b.rot), sn = Math.sin(b.rot);
      for (const L of b.lod || []) {
        const [lx, lz, sx, sz, h, color, roof, rc, rh] = L;
        const px = x + lx * cs - lz * sn, pz = z + lx * sn + lz * cs, y = y0 + 0.0006;
        if (roof === 'tree') { trees.push([px, y, pz, sx, h, sx, 0, treeCols[trees.length & 3]]); continue; }
        bodies.push([px, y, pz, sx, h, sz, b.rot, color]);
        const top = y + h;
        if (roof === 'gable') roofs.gable.push(sz > sx ? [px, top, pz, sz * 1.04, rh, sx * 1.08, b.rot + Math.PI / 2, rc] : [px, top, pz, sx * 1.04, rh, sz * 1.08, b.rot, rc]);
        else if (roof === 'hip') roofs.hip.push([px, top, pz, sx * 1.06, rh, sz * 1.06, b.rot, rc]);
        else if (roof === 'flare') roofs.flare.push([px, top, pz, sx * 1.3, rh, sz * 1.3, b.rot, rc]);
        else if (roof === 'saw') roofs.saw.push([px, top, pz, sx, rh, sz, b.rot, rc]);
        else if (roof === 'cap') roofs.box.push([px, top, pz, sx * 0.5, rh, sz * 0.45, b.rot, rc]);
      }
    }
    const gm = R.instances(quad, TM.ground, ground, false);
    gm.position.set(c.x, 0, c.z);
    R.root.add(gm);
    const far = new THREE.Group();
    far.position.set(c.x, 0, c.z);
    if (bodies.length) far.add(R.instances(G0.box, TM.body, bodies));
    for (const k in roofs) if (roofs[k].length) far.add(R.instances(G0[k], TM.roof, roofs[k]));
    if (trees.length) far.add(R.instances(G0.tree, TM.tree, trees));
    R.root.add(far);
    st.far = far;
    // zone tiles, one per block
    const zm = R.instances(quad, R.zoneMat, zones, false);
    zm.position.set(c.x, 0, c.z);
    zm.renderOrder = 4;
    zm.visible = R.toggles.zones;
    zm.receiveShadow = false;
    R.root.add(zm);
    R.zoneMeshes.push(zm);
  }
};

/** Instanced buildings of one town, positioned relative to its centre. Park trees on new track are left out. */
R.buildCityGroup = function (w, c) {
  const parts = World.ensureCity(w, c), byG = {};
  for (const p of parts) {
    if (p[0] === 'pad') continue; // the block grounds are always drawn (R.initCities)
    if (p[0] === 'tree' && R.netBlocked(p[1], p[3], 0.006)) continue;
    (byG[p[0]] || (byG[p[0]] = [])).push(p);
  }
  const G = R.makeGeoms(), TM = R.townMats();
  const treeCols = [0x5f9e45, 0x6aa84c, 0x4f8f40, 0x77b052];
  const group = new THREE.Group();
  group.position.set(c.x, 0, c.z);
  for (const gname in byG) {
    const list = byG[gname];
    const mat = gname === 'tree' ? TM.tree : gname === 'box' || gname === 'cyl' ? TM.body : TM.roof;
    // rows: the part's own position and size; a tree's colour comes from the stand palette
    group.add(R.instances(G[gname], mat, list.map((p, i) => [p[1] - c.x, p[2], p[3] - c.z, p[4], p[5], p[6], p[7], p[8] || treeCols[i & 3]])));
  }
  return group;
};

/** Each frame: build the towns in view (one per frame), hide or drop the rest. */
R.updateCities = function () {
  const w = R.world, cam = R.cam, D = cam.dist, now = performance.now();
  const near = D < 30;
  let built = 0;
  const order = near ? R.cityState.filter(st => U.dist(st.c.x, st.c.z, cam.tx, cam.tz) < D * 2.2 + st.c.R + 4)
    .sort((a, b) => U.dist(a.c.x, a.c.z, cam.tx, cam.tz) - U.dist(b.c.x, b.c.z, cam.tx, cam.tz)) : [];
  const want = new Set(order);
  for (const st of order) {
    if (st.group && R.netDirtyHits(st.c.x - st.c.R * 1.4, st.c.z - st.c.R * 1.4, st.c.x + st.c.R * 1.4, st.c.z + st.c.R * 1.4)) { R.root.remove(st.group); R.disposeTree(st.group); st.group = null; }
    if (!st.group && built < 1) { st.group = R.buildCityGroup(w, st.c); R.root.add(st.group); built++; }
    if (st.group) { st.group.visible = true; st.used = now; }
  }
  let kept = 0;
  for (const st of R.cityState.slice().sort((a, b) => b.used - a.used)) {
    if (!st.group || want.has(st)) continue;
    st.group.visible = false;
    const c = st.c;
    if (++kept > 10 || now - st.used > 60000 || R.netDirtyHits(c.x - c.R * 1.4, c.z - c.R * 1.4, c.x + c.R * 1.4, c.z + c.R * 1.4)) { R.root.remove(st.group); R.disposeTree(st.group); st.group = null; }
  }
  // the far model stands in for towns whose buildings are not shown, never both at once; past a few
  // hundred km a town is a few pixels and its name says the rest
  for (const st of R.cityState) {
    const lim = st.c.kind === 'capital' ? Infinity : st.c.kind === 'city' ? 420 : 170;
    st.far.visible = !(st.group && st.group.visible) && D < lim;
  }
  for (const zm of R.zoneMeshes) zm.visible = R.toggles.zones;
};

// ---------------------------------------------------------------- forest
// Trees are made per 8 km tile around the view, nearest first, and dropped when far. A tile is made again
// when track or a station is built through it, so trees never stand on the line.

R.initForest = function (w) {
  R.forestMat = R.forestMat || new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true, vertexColors: true });
  R.forest = new Map();
  R.forestSize = 8;
};

R.updateForest = function () {
  const w = R.world, cam = R.cam, D = cam.dist, TS = R.forestSize;
  const on = R.quality !== 'low' && D < 20;
  const rad = D * 1.35 + 6, nearR = D * 0.45 + 3;
  for (const [key, t] of R.forest) {
    const far = U.dist(t.cx, t.cz, cam.tx, cam.tz) > rad + TS;
    const dirty = R.netDirtyHits(t.cx - TS / 2, t.cz - TS / 2, t.cx + TS / 2, t.cz + TS / 2);
    // level of detail: full trees near the view, simple pyramids beyond; a tile is made again when it crosses over
    const d = U.dist(t.cx, t.cz, cam.tx, cam.tz);
    const relod = (t.lod === 'lo' && d < nearR) || (t.lod === 'hi' && d > nearR * 1.6 + TS);
    if (far && (!on || R.forest.size > 160) || dirty || relod) { if (t.mesh) { R.root.remove(t.mesh); t.mesh.dispose(); } R.forest.delete(key); continue; }
    if (t.mesh) t.mesh.visible = on && !far;
  }
  if (!on) return;
  const i0 = Math.floor((cam.tx - rad) / TS), i1 = Math.floor((cam.tx + rad) / TS), j0 = Math.floor((cam.tz - rad) / TS), j1 = Math.floor((cam.tz + rad) / TS);
  const need = [];
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    if (i < 0 || j < 0 || i * TS > w.width || j * TS > w.height) continue;
    const key = j * 100000 + i;
    if (R.forest.has(key)) continue;
    const cx = (i + 0.5) * TS, cz = (j + 0.5) * TS, d = U.dist(cx, cz, cam.tx, cam.tz);
    if (d < rad + TS * 0.7) need.push([d, i, j, key, cx, cz]);
  }
  need.sort((a, b) => a[0] - b[0]);
  const G = R.makeGeoms();
  const tmpM = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color(), e = new THREE.Euler();
  const t0 = performance.now();
  for (const [dd, i, j, key, cx, cz] of need) {
    if (performance.now() - t0 > 8) break;
    const lod = dd < nearR ? 'hi' : 'lo';
    const pts = World.forestTile(w, i, j, TS, R.treeBlocked);
    const n = pts.length / 5;
    let mesh = null;
    if (n) {
      mesh = new THREE.InstancedMesh(lod === 'hi' ? G.clump : G.clumpLow, R.forestMat, n);
      const ox = i * TS, oz = j * TS;
      mesh.position.set(ox, 0, oz);
      for (let k = 0; k < n; k++) {
        const x = pts[k * 5], y = pts[k * 5 + 1], z = pts[k * 5 + 2], s = pts[k * 5 + 3], snow = pts[k * 5 + 4];
        e.set(0, (x * 7.1 + z * 3.3) % 6.28, 0); q.setFromEuler(e);
        tmpM.compose(v.set(x - ox, y - 0.002, z - oz), q, sc.set(0.13 * s, 0.05 * s, 0.13 * s));
        mesh.setMatrixAt(k, tmpM);
        mesh.setColorAt(k, col.setHex(snow ? 0xdde6e2 : [0xffffff, 0xeef5e4, 0xf7f1dc, 0xe2edd8][k & 3]));
      }
      mesh.castShadow = lod === 'hi'; mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      R.root.add(mesh);
    }
    R.forest.set(key, { cx, cz, mesh, lod });
  }
};

// ---------------------------------------------------------------- what the network occupies

/** True where no forest tree may stand: on the network, or abroad by the map edge where the land is drawn sinking into the sea. */
R.treeBlocked = function (x, z, m) {
  const w = R.world, de = Math.min(x, z, w.width - x, w.height - z);
  if (de < 4 * w.scale + 0.5 && w.landAt(x, z) !== 1) return true;
  return R.netBlocked(x, z, m);
};

/** True when (x,z) is within m km of built or planned-and-placed track or a station (so no tree stands there). */
R.netBlocked = function (x, z, m) {
  const H = R.netHash;
  if (!H || !H.size) return false;
  const B = 0.25, i0 = Math.floor((x - m - 0.03) / B), i1 = Math.floor((x + m + 0.03) / B), j0 = Math.floor((z - m - 0.03) / B), j1 = Math.floor((z + m + 0.03) / B);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const a = H.get(j * 1e6 + i);
    if (a) for (let k = 0; k < a.length; k += 3) if (Math.hypot(a[k] - x, a[k + 1] - z) < a[k + 2] + m) return true;
  }
  return false;
};
R.netDirtyHits = function (x0, z0, x1, z1) {
  for (const b of R.netDirty) if (b[0] <= x1 && b[2] >= x0 && b[1] <= z1 && b[3] >= z0) return true;
  return false;
};
R.rebuildNetHash = function (G) {
  const H = new Map(), B = 0.25;
  const add = (x, z, r) => { const key = Math.floor(z / B) * 1e6 + Math.floor(x / B); let a = H.get(key); if (!a) H.set(key, a = []); a.push(x, z, r); };
  for (const t of G.tracks) {
    const S = t.s;
    for (let i = 0; i < S.n; i += 2) if (S.cls[i] !== Net.CLS.TUNNEL || (i > 0 && S.cls[i - 1] !== Net.CLS.TUNNEL)) add(S.x[i], S.z[i], 0.014);
  }
  for (const s of G.stations) {
    const c = Math.cos(s.rot), sn = Math.sin(s.rot);
    for (let a = -0.5; a <= 0.5; a += 0.1) add(s.x + c * Net.PLATFORM * a, s.z + sn * Net.PLATFORM * a, 0.026);
  }
  R.netHash = H;
};

// ---------------------------------------------------------------- network

R.syncNetwork = function (G) {
  let sig = G.day + ':';
  for (const t of G.tracks) sig += t.id + (t.done > G.day ? 'c' : 'd') + ',';
  sig += '|';
  for (const s of G.stations) sig += s.id + (s.done > G.day ? 'c' : 'd') + ',';
  sig = sig.slice(sig.indexOf(':') + 1);
  if (sig === R.netSig) return;
  R.netSig = sig;
  const keepT = new Set(), keepS = new Set();
  const dirty = (x0, z0, x1, z1) => R.netDirty.push([x0 - 0.05, z0 - 0.05, x1 + 0.05, z1 + 0.05]);
  const tBox = t => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; const S = t.s; for (let i = 0; i < S.n; i++) { a = Math.min(a, S.x[i]); c = Math.max(c, S.x[i]); b = Math.min(b, S.z[i]); d = Math.max(d, S.z[i]); } dirty(a, b, c, d); };
  const sBox = s => dirty(s.x - Net.PLATFORM, s.z - Net.PLATFORM, s.x + Net.PLATFORM, s.z + Net.PLATFORM);
  for (const t of G.tracks) {
    const key = t.id + (t.done > G.day ? 'c' : 'd');
    keepT.add(key);
    if (!R.trackCache.has(key)) { const m = R.buildTrack(G, t); R.trackCache.set(key, m); R.netGroup.add(m); if (!key.endsWith('d') || !R.trackCache.has(t.id + 'c')) tBox(t); }
  }
  for (const [k, m] of R.trackCache) if (!keepT.has(k)) { if (!keepT.has(k.slice(0, -1) + 'd')) tBox(m.userData.track); R.netGroup.remove(m); R.disposeTree(m); R.trackCache.delete(k); }
  for (const s of G.stations) {
    const key = s.id + (s.done > G.day ? 'c' : 'd') + s.name;
    keepS.add(key);
    if (!R.stationCache.has(key)) { const m = R.buildStation(G, s); R.stationCache.set(key, m); R.netGroup.add(m); sBox(s); }
  }
  for (const [k, m] of R.stationCache) if (!keepS.has(k)) { sBox(m.userData.station); R.netGroup.remove(m); R.disposeTree(m); R.stationCache.delete(k); }
  R.rebuildNetHash(G);
  R.routeCache = new WeakMap();
  R.labelsDirty = true;
};
R.disposeTree = function (o) {
  o.traverse(q => { if (q.geometry && !q.userData.sharedGeo) q.geometry.dispose(); if (q.material && !q.userData.sharedMat) q.material.dispose(); });
};

R.sharedMats = function () {
  if (R.SM) return R.SM;
  const S = (c, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, metalness: 0 }, extra));
  R.SM = {
    ballast: R.pullForward(S(R.COL.ballast), 0.0004),
    sleepers: R.pullForward(S(R.COL.sleepers), 0.0006),
    dirt: R.pullForward(S(0xb39a72), 0.0004),
    concrete: S(R.COL.concrete), deck: S(R.COL.deckSide), platform: S(R.COL.platform), canopy: S(R.COL.canopy, { metalness: 0.3, roughness: 0.6 }),
    wall: S(R.COL.stationWall), glass: S(R.COL.kiosk, { metalness: 0.4, roughness: 0.3 }), portal: S(0x8f8b83), dark: S(0x1c1d20),
    pole: S(0x6a6e72, { metalness: 0.5, roughness: 0.5 }), scaffold: S(0xd9b26a),
    embank: R.pullForward(S(0x9c9070), 0.0002),
  };
  for (const k in R.SM) R.SM[k].flatShading = true;
  for (const k in R.SM) R.SM[k].userData = { shared: true };
  return R.SM;
};

/** A strip mesh along track samples [i0..i1] at an offset; mode: 'top' (flat) or 'box' (deck with sides). */
R.strip = function (S, i0, i1, off, hw, yFn, depth) {
  const pos = [], idx = [];
  let k = 0;
  for (let i = i0; i <= i1; i++) {
    const a = Math.max(0, i - 1), b = Math.min(S.n - 1, i + 1);
    let dx = S.x[b] - S.x[a], dz = S.z[b] - S.z[a]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const px = -dz, pz = dx;
    const cx = S.x[i] + px * off, cz = S.z[i] + pz * off;
    const lx = cx - px * hw, lz = cz - pz * hw, rx = cx + px * hw, rz = cz + pz * hw;
    const yl = yFn(i, lx, lz), yr = yFn(i, rx, rz);
    const [ox, oz] = R.org;
    if (!depth) {
      pos.push(lx - ox, yl, lz - oz, rx - ox, yr, rz - oz);
      if (i < i1) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      k += 2;
    } else {
      pos.push(lx - ox, yl, lz - oz, rx - ox, yr, rz - oz, lx - ox, yl - depth, lz - oz, rx - ox, yr - depth, rz - oz);
      if (i < i1) {
        const A = k, N = k + 4;
        idx.push(A, A + 1, N, A + 1, N + 1, N); // top
        idx.push(A, N, A + 2, N, N + 2, A + 2); // left side
        idx.push(A + 1, A + 3, N + 1, N + 1, A + 3, N + 3); // right side
        idx.push(A + 2, N + 2, A + 3, A + 3, N + 2, N + 3); // bottom
      }
      k += 4;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
};

R.org = [0, 0];
R.buildTrack = function (G, t) {
  const w = G.world, S = t.s, SM = R.sharedMats();
  const grp = new THREE.Group();
  // every piece is kept relative to the track's first point, so large maps do not lose float precision
  const OX = S.x[0], OZ = S.z[0];
  R.org = [OX, OZ];
  grp.position.set(OX, 0, OZ);
  const building = t.done > G.day;
  const co = G.co(t.owner);
  const add = (geo, mat, shadow) => { const m = new THREE.Mesh(geo, mat); m.userData.sharedMat = true; m.castShadow = !!shadow; m.receiveShadow = true; grp.add(m); return m; };
  // runs of the same class
  const runs = [];
  let st = 0;
  for (let i = 1; i <= S.n; i++) if (i === S.n || S.cls[i] !== S.cls[st]) { runs.push([S.cls[st], st, Math.min(S.n - 1, i)]); st = i; }
  const TOP = 0.0004;
  const groundY = (i, x, z) => Math.max(S.y[i], w.heightAt(x, z) + 0.0012, 0.0012);
  const piers = [], masts = [], portals = [];
  for (const [cls, i0, i1] of runs) {
    if (i1 <= i0) continue;
    if (cls === Net.CLS.GRADE) {
      add(R.strip(S, i0, i1, 0, 0.0065, groundY), building ? SM.dirt : SM.ballast);
      // embankment skirts where the bed stands above the ground
      let raised = false;
      for (let i = i0; i <= i1; i++) if (S.y[i] - S.t[i] > 0.0025) { raised = true; break; }
      if (raised) add(R.strip(S, i0, i1, 0, 0.012, (i, x, z) => Math.max(S.y[i] - 0.002, w.heightAt(x, z) + 0.0005)), SM.embank);
    } else if (cls === Net.CLS.VIADUCT) {
      add(R.strip(S, i0, i1, 0, 0.0068, (i) => S.y[i] - TOP, 0.0024), SM.deck, true);
      if (!building) add(R.strip(S, i0, i1, 0, 0.0058, (i) => S.y[i] - TOP + 0.0002), SM.ballast);
      for (let i = i0; i <= i1; i += 2) {
        const gy = Math.max(w.heightAt(S.x[i], S.z[i]), -0.02);
        if (S.y[i] - gy > 0.004) piers.push([S.x[i], gy, S.z[i], S.y[i] - TOP - 0.0024 - gy, i]);
      }
    } else {
      // tunnel: portals where it meets daylight
      if (i0 > 0 && S.cls[i0 - 1] !== Net.CLS.TUNNEL) portals.push(i0);
      if (i1 < S.n - 1 && S.cls[i1 + 1] !== Net.CLS.TUNNEL) portals.push(i1);
    }
  }
  if (!building) {
    // sleepers and rails: two bands, one per track
    for (const [cls, i0, i1] of runs) {
      if (cls === Net.CLS.TUNNEL || i1 <= i0) continue;
      const yf = cls === Net.CLS.GRADE ? (i, x, z) => groundY(i, x, z) + 0.00015 : (i) => S.y[i] - TOP + 0.00035;
      add(R.strip(S, i0, i1, -0.0022, 0.0013, yf), SM.sleepers);
      add(R.strip(S, i0, i1, 0.0022, 0.0013, yf), SM.sleepers);
      if (t.elec) for (let i = i0; i <= i1; i += 3) masts.push(i);
    }
  }
  const G0 = R.makeGeoms();
  const tmpM = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const heading = i => { const a = Math.max(0, i - 1), b = Math.min(S.n - 1, i + 1); return Math.atan2(S.z[b] - S.z[a], S.x[b] - S.x[a]); };
  if (piers.length) {
    const m = new THREE.InstancedMesh(G0.box, SM.concrete, piers.length);
    m.userData.sharedMat = true; m.userData.sharedGeo = true;
    piers.forEach((p, k) => { e.set(0, -heading(p[4]), 0); q.setFromEuler(e); tmpM.compose(v.set(p[0] - OX, p[1], p[2] - OZ), q, sc.set(0.0022, Math.max(0.001, p[3]), 0.0075)); m.setMatrixAt(k, tmpM); });
    m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere(); grp.add(m);
  }
  if (masts.length) {
    const m = new THREE.InstancedMesh(G0.box, SM.pole, masts.length * 2);
    m.userData.sharedMat = true; m.userData.sharedGeo = true;
    let k = 0;
    for (const i of masts) {
      const hd = heading(i), px = -Math.sin(hd), pz = Math.cos(hd);
      const base = S.cls[i] === Net.CLS.GRADE ? Math.max(S.y[i], w.heightAt(S.x[i], S.z[i])) : S.y[i] - TOP;
      e.set(0, -hd, 0); q.setFromEuler(e);
      tmpM.compose(v.set(S.x[i] + px * 0.0058 - OX, base, S.z[i] + pz * 0.0058 - OZ), q, sc.set(0.0003, 0.0072, 0.0003)); m.setMatrixAt(k++, tmpM);
      tmpM.compose(v.set(S.x[i] + px * 0.0029 - OX, base + 0.0068, S.z[i] + pz * 0.0029 - OZ), q, sc.set(0.00025, 0.00025, 0.0062)); m.setMatrixAt(k++, tmpM);
    }
    m.castShadow = true; m.computeBoundingSphere(); grp.add(m);
  }
  for (const i of portals) {
    const hd = heading(i);
    const mesh = new THREE.Mesh(G0.box, SM.portal); mesh.userData.sharedGeo = true; mesh.userData.sharedMat = true;
    mesh.position.set(S.x[i] - OX, S.y[i] - 0.001, S.z[i] - OZ);
    mesh.rotation.y = -hd;
    mesh.scale.set(0.006, 0.0095, 0.017);
    mesh.castShadow = true;
    grp.add(mesh);
    const hole = new THREE.Mesh(G0.box, SM.dark); hole.userData.sharedGeo = true; hole.userData.sharedMat = true;
    hole.position.copy(mesh.position); hole.rotation.y = -hd; hole.scale.set(0.0065, 0.0072, 0.012);
    grp.add(hole);
  }
  // the map line, in the company colour
  const pts = [];
  const rgb = R.rgb(co.color);
  for (let i = 0; i < S.n; i += 2) {
    const tun = S.cls[i] === Net.CLS.TUNNEL;
    const y = tun ? Math.max(w.heightAt(S.x[i], S.z[i]), 0) + 0.003 : S.y[i] + 0.0015;
    pts.push({ x: S.x[i] - OX, y, z: S.z[i] - OZ, col: building ? [0.85, 0.8, 0.7] : rgb, dash: building ? 2 : tun ? 1 : 0 });
  }
  if ((S.n - 1) % 2) { const i = S.n - 1; pts.push({ x: S.x[i] - OX, y: S.y[i] + 0.0015, z: S.z[i] - OZ, col: rgb, dash: 0 }); }
  const rg = R.ribbonGeo(pts);
  if (rg) {
    const lm = new THREE.Mesh(rg, R.lineMat || (R.lineMat = R.ribbonMat({ opacity: 0.92 })));
    lm.userData.sharedMat = true; lm.renderOrder = 6; lm.userData.mapLine = true; lm.frustumCulled = false;
    grp.add(lm);
  }
  R.org = [0, 0];
  grp.userData.track = t;
  return grp;
};

R.buildStation = function (G, s) {
  const w = G.world, SM = R.sharedMats(), G0 = R.makeGeoms();
  const grp = new THREE.Group();
  grp.position.set(s.x, 0, s.z);
  const building = s.done > G.day;
  const box = (mat, x, y, z, sx, sy, sz, rot = s.rot, shadow = true) => {
    const m = new THREE.Mesh(G0.box, mat); m.userData.sharedGeo = true; m.userData.sharedMat = true;
    m.position.set(x - s.x, y, z - s.z); m.rotation.y = -rot; m.scale.set(sx, sy, sz); m.castShadow = shadow; m.receiveShadow = true; grp.add(m); return m;
  };
  const c = Math.cos(s.rot), sn = Math.sin(s.rot), px = -sn, pz = c;
  const L = Net.PLATFORM;
  const ground = Math.max(w.heightAt(s.x, s.z), 0);
  if (s.level === 'tunnel') {
    for (const k of [-0.35, 0.35]) {
      const x = s.x + c * L * k + px * 0.016, z = s.z + sn * L * k + pz * 0.016, gy = Math.max(w.heightAt(x, z), 0);
      box(building ? SM.scaffold : SM.glass, x, gy, z, 0.009, 0.0035, 0.006);
      box(SM.canopy, x, gy + 0.0035, z, 0.0105, 0.0006, 0.0075);
    }
  } else {
    const y = s.y - 0.0004;
    // island platform between the two tracks, roof on posts
    box(building ? SM.scaffold : SM.platform, s.x, y - 0.0002, s.z, L, 0.0011, 0.0034);
    if (!building) {
      box(SM.canopy, s.x, y + 0.0045, s.z, L * 0.7, 0.0005, 0.0052);
      for (const k of [-0.3, 0, 0.3]) box(SM.pole, s.x + c * L * k, y + 0.0009, s.z + sn * L * k, 0.0004, 0.0036, 0.0004);
    }
    if (s.level === 'elevated') {
      box(SM.deck, s.x, ground, s.z, L * 0.9, Math.max(0.001, s.y - 0.0028 - ground), 0.003);
      box(SM.concrete, s.x, s.y - 0.0028, s.z, L, 0.0024, 0.016);
      // stairs and a hall at street level
      box(building ? SM.scaffold : SM.wall, s.x + px * 0.014, ground, s.z + pz * 0.014, 0.03, 0.006, 0.01);
    } else {
      box(building ? SM.scaffold : SM.wall, s.x + px * 0.017, Math.max(ground, s.y - 0.0015), s.z + pz * 0.017, 0.036, 0.0085, 0.011);
      box(SM.canopy, s.x + px * 0.017, Math.max(ground, s.y - 0.0015) + 0.0085, s.z + pz * 0.017, 0.039, 0.0008, 0.0135);
    }
  }
  grp.userData.station = s;
  return grp;
};

// ---------------------------------------------------------------- trains

R.buildTrainMeshes = function () {
  const G0 = R.makeGeoms();
  const mk = (cap, mat) => { const m = new THREE.InstancedMesh(G0.car, mat, cap); m.count = 0; m.frustumCulled = false; m.userData.sharedGeo = true; m.castShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); R.root.add(m); return m; };
  const body = CHEAP ? new THREE.MeshLambertMaterial({ color: 0xffffff }) : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.25 });
  R.carBody = mk(5000, body);
  R.carBand = mk(5000, body);
  R.carBody.setColorAt(0, new THREE.Color()); R.carBand.setColorAt(0, new THREE.Color());
  const mark = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, depthWrite: false, transparent: true, opacity: 0.95, fog: false });
  R.trainMarks = mk(1500, mark);
  R.trainMarks.castShadow = false;
  R.trainMarks.renderOrder = 8;
  R.trainMarks.setColorAt(0, new THREE.Color());
};

/** The route of a line as a sequence of track pieces with start distances. */
R.routeOf = function (line) {
  const r = line.route;
  if (!r || !r.ok) return null;
  let c = R.routeCache && R.routeCache.get(r);
  if (c) return c;
  const legs = [];
  let li = 0;
  for (const leg of r.legs) {
    const segs = [];
    let acc = 0;
    for (const lk of r.links) if (lk.stopIdx === li) { segs.push({ track: lk.track, rev: lk.rev, start: acc, len: lk.track.len }); acc += lk.track.len; }
    legs.push({ segs, len: acc, sec: leg.sec });
    li++;
  }
  c = { legs };
  if (R.routeCache) R.routeCache.set(r, c);
  return c;
};

/** Position on a track at distance d from its start: [x,y,z,heading]. */
R.trackPos = function (t, d) {
  const S = t.s;
  d = U.clamp(d, 0, S.s[S.n - 1]);
  let lo = 0, hi = S.n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S.s[m] <= d) lo = m; else hi = m; }
  const f = (d - S.s[lo]) / Math.max(1e-6, S.s[hi] - S.s[lo]);
  return [U.lerp(S.x[lo], S.x[hi], f), U.lerp(S.y[lo], S.y[hi], f), U.lerp(S.z[lo], S.z[hi], f), Math.atan2(S.z[hi] - S.z[lo], S.x[hi] - S.x[lo]), U.lerp(S.y[lo], S.y[hi], f) - S.y[lo] === 0 ? 0 : (S.y[hi] - S.y[lo]) / Math.max(1e-6, S.s[hi] - S.s[lo])];
};

/** Distance covered after e seconds on a stop-to-stop run of L km with top speed v (m/s), acceleration a. */
R.runDist = function (e, L, v, a) {
  const Lm = L * 1000, dAcc = v * v / (2 * a);
  if (Lm >= 2 * dAcc) {
    const t1 = v / a, tc = (Lm - 2 * dAcc) / v;
    if (e < t1) return 0.5 * a * e * e / 1000;
    if (e < t1 + tc) return (dAcc + v * (e - t1)) / 1000;
    const td = Math.min(e - t1 - tc, t1);
    return (dAcc + v * tc + v * td - 0.5 * a * td * td) / 1000;
  }
  const vp = Math.sqrt(a * Lm), t1 = vp / a;
  if (e < t1) return 0.5 * a * e * e / 1000;
  const td = Math.min(e - t1, t1);
  return (Lm / 2 + vp * td - 0.5 * a * td * td) / 1000;
};

R.updateTrains = function (G) {
  const tmpM = R._m || (R._m = new THREE.Matrix4()), q = R._q || (R._q = new THREE.Quaternion()), e = R._e || (R._e = new THREE.Euler(0, 0, 0, 'YZX'));
  const v = R._v || (R._v = new THREE.Vector3()), sc = R._s || (R._s = new THREE.Vector3()), col = R._c || (R._c = new THREE.Color());
  const far = R.cam.dist > 5;
  let nb = 0, nm = 0;
  const tod = G.tod;
  const markScale = R.cam.dist * 0.011;
  // drawn relative to a point near the view, so trains keep their shape on large maps
  const OX = Math.round(R.cam.tx), OZ = Math.round(R.cam.tz);
  for (const m of [R.carBody, R.carBand, R.trainMarks]) m.position.set(OX, 0, OZ);
  for (const line of G.lines) {
    if (!line.trains || !line.route || !line.route.ok) continue;
    const ro = R.routeOf(line);
    if (!ro) continue;
    const T = Net.TRAINS[line.train], co = G.co(line.owner);
    const vMax = T.speed / 3.6, acc = T.acc;
    const carLen = T.hs ? 0.025 : line.train === 'lrt' ? 0.015 : 0.02;
    const deps = Net.timetable(line);
    const oneWay = line.route.oneWaySec / 60;
    const bodyHex = T.hs ? 0xf1f1ee : line.train === 'dmu' ? 0xd9d2bf : 0xe4e3df;
    const bandHex = line.color;
    for (let dir = 0; dir < 2; dir++) {
      for (const d0 of deps) {
        const dep = d0 + dir * 5;
        let el = (tod - dep) * 60;
        if (el < 0 || el > oneWay * 60) continue;
        // which leg
        const legs = ro.legs;
        let li = 0;
        const order = dir === 0 ? legs.map((_, i) => i) : legs.map((_, i) => legs.length - 1 - i);
        let legIdx = order[0];
        for (li = 0; li < order.length; li++) { legIdx = order[li]; if (el <= legs[legIdx].sec) break; el -= legs[legIdx].sec; }
        if (li >= order.length) continue;
        const leg = legs[legIdx];
        const runSec = Math.max(1, leg.sec - 40);
        let s = el >= runSec ? leg.len : R.runDist(el, leg.len, Math.min(vMax, leg.track ? vMax : vMax), acc);
        s = Math.min(s, leg.len);
        // distance from the leg start in the leg's own direction
        const sAlong = dir === 0 ? s : leg.len - s;
        const sign = dir === 0 ? 1 : -1;
        for (let k = 0; k < line.cars; k++) {
          const dk = sAlong - sign * (k + 0.5) * (carLen + 0.0004);
          const p = R.legPos(leg, dk);
          if (!p) continue;
          if (!far && nb < R.carBody.instanceMatrix.count - 1) {
            e.set(0, -p[3], Math.atan(p[4]) * 0, 'YZX'); q.setFromEuler(e);
            tmpM.compose(v.set(p[0] - OX, p[1] + 0.0003, p[2] - OZ), q, sc.set(carLen, 0.0036, 0.003));
            R.carBody.setMatrixAt(nb, tmpM); R.carBody.setColorAt(nb, col.setHex(bodyHex));
            tmpM.compose(v.set(p[0] - OX, p[1] + 0.0016, p[2] - OZ), q, sc.set(carLen * 1.003, 0.0007, 0.00305));
            R.carBand.setMatrixAt(nb, tmpM); R.carBand.setColorAt(nb, col.setHex(bandHex));
            nb++;
          }
          if (far && k === 0 && nm < 1499) {
            e.set(0, -p[3], 0); q.setFromEuler(e);
            tmpM.compose(v.set(p[0] - OX, p[1] + 0.002, p[2] - OZ), q, sc.set(markScale * 1.8, markScale * 0.3, markScale * 0.75));
            R.trainMarks.setMatrixAt(nm, tmpM); R.trainMarks.setColorAt(nm, col.setHex(co.isPlayer ? 0xfff3e0 : 0xf4f4f0));
            nm++;
          }
        }
      }
    }
  }
  R.carBody.count = nb; R.carBand.count = nb; R.trainMarks.count = nm;
  for (const m of [R.carBody, R.carBand, R.trainMarks]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  R.trainsMoving = nb + nm;
};

R.legPos = function (leg, d) {
  d = U.clamp(d, 0, leg.len);
  for (const sg of leg.segs) {
    if (d <= sg.start + sg.len + 1e-6) {
      const local = d - sg.start;
      const p = R.trackPos(sg.track, sg.rev ? sg.len - local : local);
      if (sg.rev) p[3] += Math.PI;
      return p;
    }
  }
  return null;
};

// ---------------------------------------------------------------- previews

R.clearPreview = function () { R.clearGroup(R.previewGroup); R.previewLines = []; };

/** Station ghost: footprint box, a column to the ground for elevated, the catchment ring. */
R.previewStation = function (w, x, z, rot, level, y, ok) {
  R.clearPreview();
  const col = ok ? 0x4bbf6a : 0xe2492a;
  const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, depthTest: false, fog: false });
  const G0 = R.makeGeoms();
  const b = new THREE.Mesh(G0.box, mat); b.userData.sharedGeo = true;
  b.position.set(x, y - 0.0015, z); b.rotation.y = -rot; b.scale.set(Net.PLATFORM, 0.003, 0.016); b.renderOrder = 9;
  R.previewGroup.add(b);
  const gy = Math.max(w.heightAt(x, z), 0);
  if (Math.abs(y - gy) > 0.002) {
    const c = new THREE.Mesh(G0.box, mat.clone()); c.userData.sharedGeo = true;
    c.position.set(x, Math.min(y, gy), z); c.scale.set(0.003, Math.abs(y - gy), 0.003); c.renderOrder = 9; c.material.opacity = 0.35;
    R.previewGroup.add(c);
  }
  const pts = [];
  for (let a = 0; a <= 64; a++) { const t = a / 64 * Math.PI * 2, px = x + Math.cos(t) * tune.catchmentKm, pz = z + Math.sin(t) * tune.catchmentKm; pts.push({ x: px, y: Math.max(w.heightAt(px, pz), 0) + 0.004, z: pz, col: R.rgb(col), dash: 1 }); }
  const rg = R.ribbonGeo(pts);
  const m = new THREE.Mesh(rg, R.ribbonMat({ opacity: 0.7 })); m.renderOrder = 9; m.frustumCulled = false; m.userData.thin = 0.35;
  R.previewGroup.add(m); R.previewLines.push(m);
};

/** Track preview: the sampled path, green where fine, red where it fails, plus waypoint dots. */
R.previewTrack = function (w, sm, bad, ok, waypoints) {
  R.clearPreview();
  if (sm) {
    const S = sm.s, pts = [];
    for (let i = 0; i < S.n; i++) {
      const tun = S.cls[i] === Net.CLS.TUNNEL;
      const isBad = bad && bad[i];
      pts.push({ x: S.x[i], y: tun ? Math.max(w.heightAt(S.x[i], S.z[i]), 0) + 0.004 : S.y[i] + 0.002, z: S.z[i], col: isBad ? [0.89, 0.24, 0.16] : ok ? [0.29, 0.75, 0.42] : [0.93, 0.66, 0.2], dash: tun ? 1 : 0 });
    }
    const rg = R.ribbonGeo(pts);
    if (rg) { const m = new THREE.Mesh(rg, R.ribbonMat({ opacity: 0.95 })); m.renderOrder = 9; m.frustumCulled = false; R.previewGroup.add(m); R.previewLines.push(m); }
  }
  R.previewDots(w, waypoints || []);
};
R.previewDots = function (w, list) {
  const G0 = R.makeGeoms();
  for (const p of list) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 20), new THREE.MeshBasicMaterial({ color: p.col || 0xffffff, depthTest: false, transparent: true, opacity: 0.95, fog: false }));
    m.position.set(p.x, (p.y != null ? p.y : Math.max(w.heightAt(p.x, p.z), 0)) + 0.003, p.z);
    m.renderOrder = 10; m.userData.dot = true;
    R.previewGroup.add(m);
  }
  void G0;
};

/** Highlights one line's route (or none). */
R.highlightLine = function (G, line) {
  if (R.hl) { R.scene.remove(R.hl); R.disposeTree(R.hl); R.hl = null; }
  if (!line || !line.route || !line.route.ok) return;
  const pts = [], w = G.world, rgb = R.rgb(line.color);
  for (const lk of line.route.links) {
    const S = lk.track.s;
    const order = [];
    for (let i = 0; i < S.n; i += 2) order.push(i);
    if (lk.rev) order.reverse();
    for (const i of order) pts.push({ x: S.x[i], y: (S.cls[i] === Net.CLS.TUNNEL ? Math.max(w.heightAt(S.x[i], S.z[i]), 0) : S.y[i]) + 0.004, z: S.z[i], col: rgb, dash: 2 });
  }
  const rg = R.ribbonGeo(pts);
  if (!rg) return;
  R.hl = new THREE.Mesh(rg, R.ribbonMat({ opacity: 1 }));
  R.hl.renderOrder = 7; R.hl.frustumCulled = false; R.hl.userData.wide = 1.8;
  R.scene.add(R.hl);
};

// ---------------------------------------------------------------- labels

R.buildLabels = function (G) {
  const box = R.labels;
  box.innerHTML = '';
  R.labelList = [];
  const w = G.world, k = w.econScale || 1;
  const rank = w.cities.slice().sort((a, b) => b.pop - a.pop);
  for (const c of w.cities) {
    const el = document.createElement('div');
    el.className = 'lb city ' + c.kind;
    el.innerHTML = `<b>${c.name}</b>${c.kind !== 'town' ? `<i>${U.people(c.pop)}</i>` : ''}`;
    box.appendChild(el);
    R.labelList.push({ el, x: c.x, z: c.z, y: c.baseH + 0.02, pri: c.kind === 'capital' ? 100 : c.kind === 'city' ? 60 - rank.indexOf(c) * 0.5 : 20 - rank.indexOf(c) * 0.1, kind: c.kind, maxD: c.kind === 'capital' ? 1e9 : c.kind === 'city' ? 260 * k : 70 * k, minD: 0 });
  }
  for (const g of w.regions) {
    const el = document.createElement('div');
    el.className = 'lb region';
    el.textContent = g.name;
    box.appendChild(el);
    R.labelList.push({ el, x: g.cx, z: g.cz, y: 0.05, pri: 10, kind: 'region', maxD: 1e9, minD: 25 * k });
  }
  R.labelsDirty = true;
};
R.syncStationLabels = function (G) {
  for (const l of R.labelList.filter(l => l.kind === 'station')) l.el.remove();
  R.labelList = R.labelList.filter(l => l.kind !== 'station');
  for (const s of G.stations) {
    const el = document.createElement('div');
    const co = G.co(s.owner);
    el.className = 'lb station';
    el.innerHTML = `<span style="background:${U.hex(co.color)}"></span>${s.name}`;
    R.labels.appendChild(el);
    R.labelList.push({ el, x: s.x, z: s.z, y: Math.max(s.y, G.world.heightAt(s.x, s.z)) + 0.01, pri: co.isPlayer ? 40 : 30, kind: 'station', maxD: 14, minD: 0, sid: s.id });
  }
};
R.updateLabels = function () {
  if (R.labelsDirty) { R.syncStationLabels(R.game); R.labelsDirty = false; }
  const cam = R.camera, W = window.innerWidth, H = window.innerHeight, v = R._lv || (R._lv = new THREE.Vector3());
  // the HUD counts as taken space, so no label sits under a bar, the panel or a message
  const now = performance.now();
  if (!R._hud || now - R._hudT > 300) {
    R._hudT = now;
    R._hud = [];
    for (const sel of ['#topbar', '#hud-warn', '#toolbar', '#hint', '#ticker', '#panel', '#pausetag', '#toasts > *', '.floater']) for (const el of document.querySelectorAll(sel)) {
      const b = el.getBoundingClientRect();
      if (b.width > 0 && b.height > 0 && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden') R._hud.push([b.left - 4, b.top - 4, b.right + 4, b.bottom + 4]);
    }
  }
  const placed = R._hud.slice();
  const list = R.labelList.slice().sort((a, b) => b.pri - a.pri);
  const D = R.cam.dist;
  for (const l of list) {
    let show = R.toggles.labels && D < l.maxD && D >= l.minD;
    if (l.kind === 'region' && !R.toggles.borders) show = false;
    if (show) {
      v.set(l.x, l.y, l.z).project(cam);
      if (v.z > 1 || v.x < -1.1 || v.x > 1.1 || v.y < -1.1 || v.y > 1.1) show = false;
      else {
        const sx = (v.x + 1) / 2 * W, sy = (1 - v.y) / 2 * H;
        const wdt = l.w || (l.w = l.el.offsetWidth || 60), hgt = l.h || (l.h = l.el.offsetHeight || 16);
        const rect = [sx - wdt / 2, sy - hgt, sx + wdt / 2, sy];
        if (placed.some(p => rect[0] < p[2] && rect[2] > p[0] && rect[1] < p[3] && rect[3] > p[1])) show = false;
        else { placed.push(rect); l.el.style.transform = `translate(${(sx - wdt / 2).toFixed(1)}px, ${(sy - hgt).toFixed(1)}px)`; }
      }
    }
    if (show !== l.shown) { l.el.style.display = show ? 'block' : 'none'; l.shown = show; if (show) { l.w = 0; } }
  }
};

// ---------------------------------------------------------------- camera and input

R.focus = function (x, z, dist) {
  R.cam.tx = x; R.cam.tz = z;
  if (dist) R.cam.dist = dist;
};
R.camLimits = function () {
  const w = R.world;
  const c = R.cam;
  c.dist = U.clamp(c.dist, 0.12, Math.max(w.width, w.height) * 1.5);
  c.pitch = U.clamp(c.pitch, 0.3, 1.45);
  const m = 10 * w.scale;
  c.tx = U.clamp(c.tx, -m, w.width + m); c.tz = U.clamp(c.tz, -m, w.height + m);
};
R.updateCamera = function () {
  R.camLimits();
  const c = R.cam, w = R.world;
  const ty = Math.max(w.heightAt(c.tx, c.tz), 0);
  const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
  const cam = R.camera;
  let px = c.tx + c.dist * cp * Math.sin(c.yaw), pz = c.tz + c.dist * cp * Math.cos(c.yaw), py = ty + c.dist * sp;
  py = Math.max(py, Math.max(w.heightAt(px, pz), 0) + 0.05 + c.dist * 0.02);
  cam.position.set(px, py, pz);
  cam.lookAt(c.tx, ty, c.tz);
  cam.near = Math.max(0.002, c.dist * 0.01);
  cam.far = c.dist * 30 + 600 * w.scale;
  cam.updateProjectionMatrix();
  R.sky.position.copy(cam.position);
  R.sky.scale.setScalar(cam.far * 0.9);
  R.scene.fog.near = c.dist * 2.2 + 4;
  R.scene.fog.far = c.dist * 12 + 160;
  R.uLW.value = U.clamp(c.dist * 0.0032, 0.025, w.fine.cell * 5);
  // shadow box follows the view when near
  const sun = R.sun;
  const shadows = R.quality !== 'low' && c.dist < 140;
  sun.castShadow = shadows;
  const size = U.clamp(c.dist * 1.5, 0.4, 90);
  // the box moves in whole shadow texels, so shadow edges hold still while the view pans
  const tx = 2 * size / sun.shadow.mapSize.x, sx = Math.round(c.tx / tx) * tx, sz = Math.round(c.tz / tx) * tx;
  sun.position.set(sx + R.sunDir.x * size * 3, ty + R.sunDir.y * size * 3, sz + R.sunDir.z * size * 3);
  sun.target.position.set(sx, ty, sz);
  const sc = sun.shadow.camera;
  if (sc.right !== size) { sc.left = -size; sc.right = size; sc.top = size; sc.bottom = -size; sc.near = 0.01; sc.far = size * 8; sc.updateProjectionMatrix(); sun.shadow.normalBias = size * 0.0015; }
};

/** Ground point under a screen position, by marching along the view ray. */
R.pick = function (sx, sy) {
  const w = R.world;
  const ndc = new THREE.Vector2(sx / window.innerWidth * 2 - 1, -(sy / window.innerHeight) * 2 + 1);
  const ray = new THREE.Raycaster();
  ray.setFromCamera(ndc, R.camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  const ground = (x, z) => Math.max(w.heightAt(x, z), 0);
  let t = 0, step = Math.max(0.005, R.cam.dist * 0.01);
  const maxT = R.cam.dist * 40 + 200;
  let prev = o.y - ground(o.x, o.z);
  while (t < maxT) {
    const nt = t + step;
    const x = o.x + d.x * nt, y = o.y + d.y * nt, z = o.z + d.z * nt;
    const h = y - ground(x, z);
    if (h < 0) {
      let a = t, b = nt;
      for (let k = 0; k < 20; k++) { const m = (a + b) / 2; const hm = (o.y + d.y * m) - ground(o.x + d.x * m, o.z + d.z * m); if (hm > 0) a = m; else b = m; }
      const x2 = o.x + d.x * b, z2 = o.z + d.z * b;
      return { x: x2, z: z2, y: ground(x2, z2) };
    }
    prev = h;
    t = nt;
    step *= 1.04;
  }
  void prev;
  if (d.y < 0) { const tt = -o.y / d.y; return { x: o.x + d.x * tt, z: o.z + d.z * tt, y: 0 }; }
  return null;
};

R.input = function (el) {
  const ptrs = new Map();
  let down = null, gest = null, lastTap = 0;
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('pointerdown', e => {
    el.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button });
    if (ptrs.size === 1) {
      down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false, b: e.button, shift: e.shiftKey };
      clearTimeout(R._lp);
      R._lp = setTimeout(() => { if (down && !down.moved && R.handlers.longpress) { const g = R.pick(down.x, down.y); if (g) R.handlers.longpress(g, down); down = null; } }, 550);
    } else { down = null; gest = null; clearTimeout(R._lp); }
  });
  el.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId);
    if (!p) {
      if (R.handlers.hover && e.pointerType === 'mouse') { const g = R.pick(e.clientX, e.clientY); if (g) R.handlers.hover(g, e); }
      return;
    }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (ptrs.size === 1) {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) { down.moved = true; clearTimeout(R._lp); }
      if (!down || down.moved) {
        if (p.b === 2 || p.b === 1 || (down && down.shift)) { R.cam.yaw -= dx * 0.006; R.cam.pitch += dy * 0.004; }
        else R.panScreen(dx, dy);
      }
      if (R.handlers.hover && e.pointerType === 'mouse' && down && !down.moved) { const g = R.pick(e.clientX, e.clientY); if (g) R.handlers.hover(g, e); }
    } else if (ptrs.size === 2) {
      const ids = [...ptrs.keys()];
      const a = ptrs.get(ids[0]), b = ptrs.get(ids[1]);
      const ax = a.x, ay = a.y, bx = b.x, by = b.y;
      p.x = e.clientX; p.y = e.clientY;
      const na = ptrs.get(ids[0]), nb = ptrs.get(ids[1]);
      const d0 = Math.hypot(bx - ax, by - ay), d1 = Math.hypot(nb.x - na.x, nb.y - na.y);
      const a0 = Math.atan2(by - ay, bx - ax), a1 = Math.atan2(nb.y - na.y, nb.x - na.x);
      const mx0 = (ax + bx) / 2, my0 = (ay + by) / 2, mx1 = (na.x + nb.x) / 2, my1 = (na.y + nb.y) / 2;
      if (d0 > 10 && d1 > 10) R.cam.dist *= d0 / d1;
      let da = a1 - a0; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
      R.cam.yaw -= da;
      const vy = my1 - my0, vx = mx1 - mx0;
      if (!gest) gest = { tilt: 0 };
      if (Math.abs(vy) > Math.abs(vx) * 1.5 && Math.abs(d1 - d0) < 3) R.cam.pitch += vy * 0.006;
      else R.panScreen(vx, vy);
      return;
    }
    p.x = e.clientX; p.y = e.clientY;
  });
  const up = e => {
    ptrs.delete(e.pointerId);
    clearTimeout(R._lp);
    if (down && !down.moved && performance.now() - down.t < 600 && ptrs.size === 0) {
      const g = R.pick(down.x, down.y);
      if (g && R.handlers.tap) R.handlers.tap(g, { x: down.x, y: down.y, button: down.b, double: performance.now() - lastTap < 300 });
      lastTap = performance.now();
    }
    if (ptrs.size === 0) { down = null; gest = null; }
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', e => {
    e.preventDefault();
    const g = R.pick(e.clientX, e.clientY);
    const f = Math.exp(e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015));
    const old = R.cam.dist;
    R.cam.dist *= f;
    R.camLimits();
    if (g) { const k = 1 - R.cam.dist / old; R.cam.tx += (g.x - R.cam.tx) * k; R.cam.tz += (g.z - R.cam.tz) * k; }
  }, { passive: false });
};
R.panScreen = function (dx, dy) {
  const c = R.cam;
  const k = c.dist * 0.0021 * (900 / Math.max(500, window.innerHeight));
  const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
  const mx = -dx * k, mz = -dy * k / Math.max(0.35, Math.sin(c.pitch));
  c.tx += mx * cs + mz * sn;
  c.tz += -mx * sn + mz * cs;
};
/** Camera keys, read from the game's held keys (event.code) so a scripted run can drive them. */
R.keyPan = function (dt, isDown) {
  if (!isDown) return;
  const s = 600 * dt;
  if (isDown('ArrowLeft') || isDown('KeyA')) R.panScreen(s, 0);
  if (isDown('ArrowRight') || isDown('KeyD')) R.panScreen(-s, 0);
  if (isDown('ArrowUp') || isDown('KeyW')) R.panScreen(0, s);
  if (isDown('ArrowDown') || isDown('KeyS')) R.panScreen(0, -s);
  if (isDown('KeyQ')) R.cam.yaw += dt * 1.2;
  if (isDown('KeyE')) R.cam.yaw -= dt * 1.2;
  if (isDown('Equal') || isDown('NumpadAdd')) R.cam.dist *= Math.exp(-dt * 1.5);
  if (isDown('Minus') || isDown('NumpadSubtract')) R.cam.dist *= Math.exp(dt * 1.5);
};

// ---------------------------------------------------------------- frame

/** A figure that rises above a place on the map and fades, e.g. a line's monthly fare income. */
R.float = function (x, y, z, text) {
  const el = document.createElement('div');
  el.className = 'floater';
  el.textContent = text;
  document.getElementById('labels').appendChild(el);
  (R.floaters || (R.floaters = [])).push({ x, y, z, el, t0: performance.now() });
};
R.updateFloaters = function () {
  if (!R.floaters || !R.floaters.length) return;
  const v = R._fv || (R._fv = new THREE.Vector3()), W = window.innerWidth, H = window.innerHeight, now = performance.now();
  R.floaters = R.floaters.filter(f => {
    const a = (now - f.t0) / 3200;
    if (a >= 1) { f.el.remove(); return false; }
    v.set(f.x, f.y, f.z).project(R.camera);
    const sx = (v.x + 1) / 2 * W, sy = (1 - v.y) / 2 * H - 28 - a * 46;
    f.el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -100%)`;
    f.el.style.opacity = v.z > 1 ? 0 : (a < 0.1 ? a * 10 : a > 0.7 ? (1 - a) / 0.3 : 1);
    return true;
  });
};

R.frame = function (G) {
  if (!R.world) return;
  R.updateFloaters();
  R.updateCamera();
  R.syncNetwork(G);
  const c = R.cam, D = c.dist;
  // town detail and forest by distance; both are made as the view needs them
  R.updateCities();
  R.updateForest();
  R.netDirty = [];
  R.zoneMat.opacity = tune.zoneOverlayOpacity;
  // map lines thicken as the camera rises; fade when close so the real track shows
  const hw = U.clamp(D * 0.0024, 0.0016, 0.9);
  const mapOp = U.smooth(0.3, 1.8, D) * 0.88 + 0.06;
  R.netGroup.traverse(o => { if (o.userData.mapLine) { o.material.uniforms.uHalfW.value = hw; o.material.uniforms.uOpacity.value = mapOp; o.material.uniforms.uDash.value = Math.max(0.03, D * 0.012); o.material.uniforms.uTime.value = performance.now() / 1000; } });
  for (const m of R.previewLines || []) { m.material.uniforms.uHalfW.value = Math.max(0.0035, D * 0.0035 * (m.userData.thin || 1)); m.material.uniforms.uDash.value = Math.max(0.02, D * 0.012); }
  R.previewGroup.traverse(o => { if (o.userData.dot) { const s = Math.max(0.005, D * 0.008); o.scale.set(s, 0.0005, s); } });
  if (R.hl) { R.hl.material.uniforms.uHalfW.value = hw * 1.8 + 0.002; R.hl.material.uniforms.uDash.value = Math.max(0.03, D * 0.02); R.hl.material.uniforms.uTime.value = performance.now() / 1000; }
  R.uBorders.value = R.toggles.borders ? 1 : 0;
  R.updateTrains(G);
  R.updateLabels();
  R.renderer.render(R.scene, R.camera);
};


