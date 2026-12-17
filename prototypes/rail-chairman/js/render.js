// PROTOTYPE - NOT FOR PRODUCTION
// The 3D view: terrain, water, towns, forests, tracks, stations, trains, labels and the camera.
// World units are km: X east, Z south, Y up.
'use strict';

const R = {};
R.toggles = { borders: true, zones: false, labels: true };
R.quality = 'high';
R.cam = { tx: 50, tz: 50, dist: 60, yaw: 0.35, pitch: 0.92 };
R.handlers = { tap: null, hover: null, longpress: null };

// colours (sRGB hex)
R.COL = {
  sky0: 0xa9c2d3, sky1: 0xe8d6bb, haze: 0xd9cdb8,
  seaDeep: 0x1d4b57, seaShallow: 0x2c6a6e, sand: 0xc9b68a, grass: 0x868a4c, olive: 0x77793f,
  forest: 0x46532d, rock: 0x857a69, rockHigh: 0x9b958a, snow: 0xeceae4, urban: 0xaaa293, urbanEast: 0x9f9c94, foreign: 0xb9b3a2,
  water: 0x2a6670, ballast: 0x8c857a, sleepers: 0x584e45, concrete: 0xb9b5ac, deckSide: 0xa29e95, platform: 0xcfc8ba,
  canopy: 0x59606a, stationWall: 0xdcd4c4, kiosk: 0x6f8796,
};
R.lin = hex => new THREE.Color().setHex(hex);

R.init = function (canvas) {
  R.canvas = canvas;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !CHEAP, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(CHEAP ? 0.5 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !CHEAP;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  R.renderer = renderer;
  const scene = new THREE.Scene();
  R.scene = scene;
  scene.fog = new THREE.Fog(R.COL.haze, 50, 400);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 3000);
  R.camera = camera;

  // late afternoon: a low warm sun from the west-southwest, a cool sky fill
  R.sunDir = new THREE.Vector3(-0.78, 0.36, 0.5).normalize();
  const hemi = new THREE.HemisphereLight(0xbfd1df, 0x6a5b42, 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd6a3, 2.9);
  sun.castShadow = !CHEAP;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);
  R.sun = sun;

  // sky dome
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color(0x87a9c4) }, uHor: { value: new THREE.Color(0xeedcc0) }, uSun: { value: R.sunDir } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 uTop, uHor, uSun; varying vec3 vD;
      void main(){ float h = clamp(vD.y, -0.2, 1.0); vec3 c = mix(uHor, uTop, pow(max(h,0.0), 0.55));
        float s = max(dot(normalize(vD), normalize(uSun)), 0.0); c += vec3(1.0,0.78,0.5) * (pow(s, 12.0)*0.35 + pow(s, 400.0)*0.8);
        if (h < 0.0) c = mix(uHor, vec3(0.72,0.68,0.6), min(1.0, -h*4.0));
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
  R.renderer.setPixelRatio(CHEAP ? 0.5 : q === 'low' ? 0.75 : q === 'mid' ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  R.resize();
};

// ---------------------------------------------------------------- shaders

/** Adds world position, farm fields and border lines to the terrain material. */
R.terrainShader = function (mat, tex, size) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uB = { value: tex };
    sh.uniforms.uBSize = { value: size };
    sh.uniforms.uLW = R.uLW;
    sh.uniforms.uBorders = R.uBorders;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aField; varying float vField; varying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvField = aField; vWP = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uB; uniform vec2 uBSize; uniform float uLW; uniform float uBorders; varying float vField; varying vec3 vWP;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float cd = length(vWP - cameraPosition);
          if (vField > 0.01) {
            vec2 big = floor(vWP.xz / 5.0); float an = h21(big) * 1.5708;
            mat2 rm = mat2(cos(an), -sin(an), sin(an), cos(an));
            vec2 p = rm * vWP.xz / vec2(0.46, 0.27);
            p.x += h21(vec2(floor(p.y), big.x * 3.0 + big.y)) * 3.0; // rows of uneven, offset plots, not a grid
            p.x *= 0.6 + 0.8 * h21(vec2(floor(p.y) * 1.7, big.y));
            vec2 id = floor(p), f = fract(p); float h = h21(id + big * 17.0);
            vec3 fc = h < 0.28 ? vec3(0.40,0.33,0.14) : h < 0.52 ? vec3(0.25,0.29,0.10) : h < 0.7 ? vec3(0.33,0.27,0.14) : h < 0.85 ? vec3(0.45,0.40,0.19) : vec3(0.21,0.25,0.09);
            fc = mix(diffuseColor.rgb, fc, 0.55);
            vec2 fw = fwidth(p) * 1.5 + 0.03;
            vec2 e = smoothstep(vec2(0.0), fw, f) * smoothstep(vec2(0.0), fw, 1.0 - f);
            float fade = 1.0 - smoothstep(6.0, 30.0, cd);
            float hedge = 1.0 - 0.1 * (1.0 - smoothstep(4.0, 14.0, cd)); // field edges show only up close
            vec3 fieldC = mix(diffuseColor.rgb * hedge, fc, mix(1.0, e.x * e.y, 1.0 - smoothstep(4.0, 14.0, cd)));
            diffuseColor.rgb = mix(diffuseColor.rgb, fieldC, vField * fade * 0.8);
          }
          vec4 bt = texture2D(uB, vWP.xz / uBSize);
          float land = bt.b;
          float reg = (1.0 - smoothstep(uLW * 0.45, uLW, bt.r * 1.275)) * uBorders * step(0.3, land) * step(land, 0.7);
          float cty = 1.0 - smoothstep(uLW * 0.8, uLW * 1.7, bt.g * 1.275);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30,0.20,0.13), reg * 0.8);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09,0.08,0.07), cty * 0.85);
        }`);
  };
};

/** Window rows on building faces, by window code; fades out with distance. */
R.buildingShader = function (mat) {
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aWin; varying float vWin; varying vec3 vLoc; varying vec3 vLN; varying vec3 vWP2; varying float vSeed;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWin = aWin; vLN = normal;
        vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vLoc = position * sc; vSeed = instanceMatrix[3].x * 13.17 + instanceMatrix[3].z * 7.31;
        vWP2 = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vWin; varying vec3 vLoc; varying vec3 vLN; varying vec3 vWP2; varying float vSeed;
        float hb(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 15731.743); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float glow = 0.0;
        if (vWin > 0.5 && abs(vLN.y) < 0.5) {
          float u = abs(vLN.x) > 0.5 ? vLoc.z : vLoc.x;
          float y = vLoc.y, fl = 0.0032, win = 0.0;
          float cd = length(vWP2 - cameraPosition);
          float fade = 1.0 - smoothstep(1.2, 5.0, cd);
          int code = int(vWin + 0.5);
          float gx, gy;
          if (code == 1) { gx = fract(u / 0.0034); gy = fract(y / fl); win = step(0.22, gx) * step(gx, 0.78) * step(0.32, gy) * step(gy, 0.8) * step(fl * 0.9, y); }
          else if (code == 2) { gx = fract(u / 0.0031); gy = fract(y / fl); win = step(0.07, gx) * step(0.12, gy) * step(fl * 1.2, y); }
          else if (code == 3) { gx = fract(u / 0.007); gy = fract(y / (fl * 2.0)); win = step(0.55, gy) * step(gy, 0.82) * step(0.08, gx); }
          else if (code == 4) { gx = fract(u / 0.0045); gy = fract(y / fl); win = step(0.34, gx) * step(gx, 0.66) * step(0.4, gy) * step(gy, 0.78); }
          else { gx = fract(u / 0.003); gy = fract(y / fl);
            if (y < fl) win = step(0.06, y / fl) * step(y / fl, 0.78) * step(0.06, fract(u / 0.0055));
            else win = step(0.3, gx) * step(gx, 0.7) * step(0.38, gy) * step(gy, 0.74); }
          float cell = hb(vec2(floor(u / (code == 2 ? 0.0031 : 0.0034)) + vSeed, floor(y / fl)));
          vec3 gc = mix(vec3(0.05,0.07,0.09), vec3(0.24,0.29,0.33), cell);
          if (code == 2) gc = mix(vec3(0.10,0.15,0.19), vec3(0.36,0.42,0.46), smoothstep(0.0, 0.08, y) * 0.6 + cell * 0.25);
          diffuseColor.rgb = mix(diffuseColor.rgb, gc, win * fade * 0.88);
          if (code == 5 && y < fl) glow = win * fade * 0.35;
          else glow = win * fade * step(0.975, cell) * 0.12;
        }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.72, 0.42) * glow;');
  };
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
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of parts) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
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
  const treeClump = () => {
    const gs = [];
    // a stand of about ten trees, each some 9 m across and 20 m tall once the instance is scaled
    for (let i = 0; i < 10; i++) {
      const a = i * 2.399, r = 0.14 * Math.sqrt(i + 0.4), s = 0.8 + ((i * 37) % 7) / 15;
      gs.push(new THREE.ConeGeometry(0.075 * s, 0.42 * s, 5).translate(Math.cos(a) * r, 0.21 * s + 0.04, Math.sin(a) * r));
    }
    return R.merge(gs);
  };
  R.G = {
    box, pad: box, gable,
    hip: hipG(0.22, 0), flare: hipG(0.3, 0.12), saw,
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 12).translate(0, 0.5, 0),
    cone: new THREE.ConeGeometry(0.62, 1, 4).translate(0, 0.5, 0),
    tree: new THREE.IcosahedronGeometry(0.55, 0).translate(0, 0.55, 0),
    clump: treeClump(),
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
  R.trackCache = new Map(); R.stationCache = new Map(); R.netSig = '';
  R.uLW = { value: 0.2 }; R.uBorders = { value: R.toggles.borders ? 1 : 0 };
  R.makeGeoms();
  R.buildTerrain(w);
  R.buildWater(w);
  R.buildRoads(w);
  R.buildCities(w);
  R.buildForest(w);
  R.buildTrainMeshes();
  R.buildLabels(G);
  const c = w.capital;
  R.focus(c.x, c.z, Math.max(18, c.R * 6));
};

R.buildTerrain = function (w) {
  const { cell, w: gw, h: gh } = w.grid, s = gw + 1, n = s * (gh + 1);
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), field = new Float32Array(n);
  const FINE = w.fine.cell, fw = w.fine.w, fh = w.fine.h;
  // forest density from the tree tiles, on the vertex grid
  const fd = new Float32Array(n);
  for (const t of w.trees.tiles) for (let k = 0; k < t.pts.length; k += 5) {
    const i = Math.round(t.pts[k] / cell), j = Math.round(t.pts[k + 2] / cell);
    if (i >= 0 && i <= gw && j >= 0 && j <= gh) fd[j * s + i] += 1;
  }
  const fdB = new Float32Array(n);
  for (let j = 0; j <= gh; j++) for (let i = 0; i <= gw; i++) {
    let a = 0, m = 0;
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii > gw || jj > gh) continue; a += fd[jj * s + ii]; m++; }
    fdB[j * s + i] = U.smooth(0.15, 1.6, a / m);
  }
  const C = {}; for (const k in R.COL) C[k] = R.lin(R.COL[k]);
  const tmp = new THREE.Color(), tmp2 = new THREE.Color();
  const near = []; // cities for urban tint
  const urbanC = w.style === 'east' ? C.urbanEast : C.urban;
  const edgeKm = 4;
  for (let j = 0; j <= gh; j++) for (let i = 0; i <= gw; i++) {
    const k = j * s + i, x = i * cell, z = j * cell;
    let h = w.H[k];
    const fi = U.clamp(Math.floor(x / FINE), 0, fw - 1), fj = U.clamp(Math.floor(z / FINE), 0, fh - 1), fk = fj * fw + fi;
    const land = w.land[fk];
    const sl = w.slopeAt(x, z);
    if (h <= 0.0005 && land === 0) {
      const ds = w.dSea[fk];
      tmp.copy(C.seaShallow).lerp(C.seaDeep, U.smooth(0, 6, ds));
    } else {
      const dl = w.dLand[fk];
      tmp.copy(C.grass);
      tmp.lerp(C.olive, U.smooth(0.02, 0.15, h) * 0.8);
      tmp.lerp(C.forest, fdB[k] * 0.7);
      tmp.lerp(C.rock, U.smooth(0.35, 0.75, sl) * 0.9);
      tmp.lerp(C.rockHigh, U.smooth(0.45, 0.95, h));
      tmp.lerp(C.snow, U.smooth(1.05, 1.3, h + (1 - sl) * 0.05));
      tmp.lerp(C.sand, U.smooth(0.45, 0.05, dl) * (h < 0.012 ? 0.85 : 0));
      if (land === 2) tmp.lerp(C.foreign, 0.45);
      if (land === 1 && fdB[k] < 0.25 && sl < 0.12 && h < 0.4 && dl > 0.4) field[k] = U.smooth(0.25, 0.05, fdB[k]) * U.smooth(0.12, 0.04, sl);
    }
    // fade the map edge into the sea
    const de = Math.min(x, z, w.width - x, w.height - z);
    if (de < edgeKm && land !== 1) { const t = U.smooth(edgeKm, 0, de); h = U.lerp(h, -0.05, t); tmp.lerp(C.seaDeep, t * 0.7); field[k] = 0; }
    pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
    col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
  }
  // towns tint the ground
  for (const c of w.cities) {
    const Rr = c.R * 1.1;
    const i0 = Math.max(0, Math.floor((c.x - Rr) / cell)), i1 = Math.min(gw, Math.ceil((c.x + Rr) / cell));
    const j0 = Math.max(0, Math.floor((c.z - Rr) / cell)), j1 = Math.min(gh, Math.ceil((c.z + Rr) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * s + i;
      const t = U.smooth(Rr, c.R * 0.6, U.dist(i * cell, j * cell, c.x, c.z));
      if (t <= 0 || pos[k * 3 + 1] <= 0) continue;
      tmp2.setRGB(col[k * 3], col[k * 3 + 1], col[k * 3 + 2]).lerp(urbanC, t * 0.85);
      col[k * 3] = tmp2.r; col[k * 3 + 1] = tmp2.g; col[k * 3 + 2] = tmp2.b;
      field[k] *= 1 - t;
    }
  }
  const idx = new Uint32Array(gw * gh * 6);
  let o = 0;
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const a = j * s + i, b = a + 1, c2 = a + s, d = c2 + 1;
    idx[o++] = a; idx[o++] = c2; idx[o++] = b; idx[o++] = b; idx[o++] = c2; idx[o++] = d;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aField', new THREE.BufferAttribute(field, 1));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  // border distance texture: R region (km*200), G country border, B land code
  const bw = fw, bh = fh, data = new Uint8Array(bw * bh * 4);
  const land = w.land;
  const dB = World.chamfer(bw, bh, k => {
    const l = land[k]; if (l === 0) return false;
    const i = k % bw, j = (k / bw) | 0, o2 = l === 1 ? 2 : 1;
    return (i > 0 && land[k - 1] === o2) || (i < bw - 1 && land[k + 1] === o2) || (j > 0 && land[k - bw] === o2) || (j < bh - 1 && land[k + bw] === o2);
  }, FINE, true);
  for (let k = 0; k < bw * bh; k++) {
    data[k * 4] = Math.min(255, w.dRegion[k] * 200);
    data[k * 4 + 1] = Math.min(255, dB[k] * 200);
    data[k * 4 + 2] = land[k] === 0 ? 0 : land[k] === 1 ? 128 : 255;
    data[k * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, bw, bh, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  R.terrainShader(mat, tex, new THREE.Vector2(bw * FINE, bh * FINE));
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  R.root.add(mesh);
  R.terrain = mesh;
};

R.buildWater = function (w) {
  const mat = new THREE.MeshStandardMaterial({ color: R.COL.water, roughness: 0.3, metalness: 0.05 });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(w.width + 4000, w.height + 4000).rotateX(-Math.PI / 2), mat);
  sea.position.set(w.width / 2, 0, w.height / 2);
  sea.receiveShadow = true;
  R.root.add(sea);
  // rivers: ribbons following the carved bed
  const rmat = new THREE.MeshStandardMaterial({ color: 0x2f6c74, roughness: 0.25, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  for (const rv of w.rivers) {
    const P = rv.pts, n = P.length;
    const pos = [], idx = [];
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const hw = rv.w[i] * 0.5, y = Math.max(rv.y[i], 0.0005);
      pos.push(P[i][0] - dz * hw, y, P[i][1] + dx * hw, P[i][0] + dz * hw, y, P[i][1] - dx * hw);
      if (i < n - 1) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, rmat); m.receiveShadow = true; m.userData.sharedMat = true;
    R.root.add(m);
  }
};

R.buildRoads = function (w) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x6d6a66, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  for (const rd of w.roads) {
    const P = [];
    for (let i = 0; i + 1 < rd.pts.length; i++) {
      const [x0, z0] = rd.pts[i], [x1, z1] = rd.pts[i + 1];
      for (let t = 0; t < 1; t += 0.25) P.push([U.lerp(x0, x1, t), U.lerp(z0, z1, t)]);
    }
    P.push(rd.pts[rd.pts.length - 1]);
    const pos = [], idx = [], hw = rd.major ? 0.014 : 0.008;
    let k = 0;
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const x = P[i][0], z = P[i][1];
      const y = Math.max(w.heightAt(x - dz * hw, z + dx * hw), w.heightAt(x + dz * hw, z - dx * hw), w.heightAt(x, z), 0.002) + 0.0015;
      pos.push(x - dz * hw, y, z + dx * hw, x + dz * hw, y, z - dx * hw);
      if (i < P.length - 1) idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      k += 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.userData.sharedMat = true; m.receiveShadow = true;
    R.root.add(m);
  }
};

R.buildCities = function (w) {
  R.cityMeshes = [];
  const G = R.makeGeoms();
  const mats = {};
  const matFor = (geom) => {
    if (mats[geom]) return mats[geom];
    const m = CHEAP || R.quality === 'low'
      ? new THREE.MeshLambertMaterial({ color: 0xffffff })
      : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: geom === 'tree' ? 1 : 0.82, metalness: 0 });
    if (geom === 'box') R.buildingShader(m);
    if (geom === 'pad') { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; }
    return (mats[geom] = m);
  };
  const tmpM = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  const treeCols = [0x4f6534, 0x5a6d3a, 0x465a2f, 0x627343];
  const Z = World.ZONE;
  const zoneCol = { [Z.RES]: 0xb5cf4a, [Z.COM]: 0x48a6dc, [Z.IND]: 0xd79a2b, [Z.TOUR]: 0xd0479a, [Z.PARK]: 0x6aa86a };
  const zoneMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: tune.zoneOverlayOpacity, depthWrite: false, depthTest: false, fog: false });
  R.zoneMat = zoneMat;
  const quad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  w.cities.forEach((c, ci) => {
    const parts = w.parts[ci], byG = {};
    for (const p of parts) (byG[p[0]] || (byG[p[0]] = [])).push(p);
    const group = new THREE.Group();
    group.visible = false;
    for (const gname in byG) {
      const list = byG[gname];
      const geo = G[gname].clone();
      const win = new Float32Array(list.length);
      const mesh = new THREE.InstancedMesh(geo, matFor(gname), list.length);
      mesh.userData.sharedMat = true;
      list.forEach((p, i) => {
        const [, x, y, z, sx, sy, sz, rot, color, wn] = p;
        e.set(0, -rot, 0); q.setFromEuler(e);
        tmpM.compose(v.set(x, y, z), q, sc.set(sx, sy, sz));
        mesh.setMatrixAt(i, tmpM);
        col.setHex(color || treeCols[i % treeCols.length]);
        mesh.setColorAt(i, col);
        win[i] = wn || 0;
      });
      geo.setAttribute('aWin', new THREE.InstancedBufferAttribute(win, 1));
      mesh.castShadow = gname !== 'pad';
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
    // zone overlay
    const zm = new THREE.InstancedMesh(quad, zoneMat, c.blocks.length);
    zm.userData.sharedMat = true; zm.userData.sharedGeo = true;
    c.blocks.forEach((b, i) => {
      e.set(0, -b.rot, 0); q.setFromEuler(e);
      tmpM.compose(v.set(b.x, c.baseH + 0.003, b.z), q, sc.set(c.pitch * 0.96, 1, c.pitch * 0.96));
      zm.setMatrixAt(i, tmpM);
      zm.setColorAt(i, col.setHex(zoneCol[b.zone]));
    });
    zm.renderOrder = 4;
    zm.visible = R.toggles.zones;
    zm.computeBoundingSphere();
    R.root.add(group, zm);
    R.cityMeshes.push({ c, group, zm });
  });
};

R.buildForest = function (w) {
  const G = R.makeGeoms();
  const mat = CHEAP ? new THREE.MeshLambertMaterial({ color: 0xffffff }) : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  R.forestTiles = [];
  const tmpM = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color(), e = new THREE.Euler();
  for (const t of w.trees.tiles) {
    const n = t.pts.length / 5;
    if (!n) continue;
    const mesh = new THREE.InstancedMesh(G.clump, mat, n);
    mesh.userData.sharedMat = true; mesh.userData.sharedGeo = true;
    for (let i = 0; i < n; i++) {
      const x = t.pts[i * 5], y = t.pts[i * 5 + 1], z = t.pts[i * 5 + 2], s = t.pts[i * 5 + 3], snow = t.pts[i * 5 + 4];
      e.set(0, (x * 7.1 + z * 3.3) % 6.28, 0); q.setFromEuler(e);
      tmpM.compose(v.set(x, y - 0.002, z), q, sc.set(0.13 * s, 0.05 * s, 0.13 * s));
      mesh.setMatrixAt(i, tmpM);
      col.setHex(snow ? 0x7d8a78 : [0x3c5129, 0x45592c, 0x4f5f2e, 0x37482a][i & 3]);
      mesh.setColorAt(i, col);
    }
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.visible = false;
    mesh.computeBoundingSphere();
    R.root.add(mesh);
    R.forestTiles.push({ t, mesh });
  }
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
  for (const t of G.tracks) {
    const key = t.id + (t.done > G.day ? 'c' : 'd');
    keepT.add(key);
    if (!R.trackCache.has(key)) { const m = R.buildTrack(G, t); R.trackCache.set(key, m); R.netGroup.add(m); }
  }
  for (const [k, m] of R.trackCache) if (!keepT.has(k)) { R.netGroup.remove(m); R.disposeTree(m); R.trackCache.delete(k); }
  for (const s of G.stations) {
    const key = s.id + (s.done > G.day ? 'c' : 'd') + s.name;
    keepS.add(key);
    if (!R.stationCache.has(key)) { const m = R.buildStation(G, s); R.stationCache.set(key, m); R.netGroup.add(m); }
  }
  for (const [k, m] of R.stationCache) if (!keepS.has(k)) { R.netGroup.remove(m); R.disposeTree(m); R.stationCache.delete(k); }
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
    ballast: S(R.COL.ballast, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }),
    sleepers: S(R.COL.sleepers, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 }),
    dirt: S(0xa38c6a, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }),
    concrete: S(R.COL.concrete), deck: S(R.COL.deckSide), platform: S(R.COL.platform), canopy: S(R.COL.canopy, { metalness: 0.3, roughness: 0.6 }),
    wall: S(R.COL.stationWall), glass: S(R.COL.kiosk, { metalness: 0.4, roughness: 0.3 }), portal: S(0x8f8b83), dark: S(0x1c1d20),
    pole: S(0x6a6e72, { metalness: 0.5, roughness: 0.5 }), scaffold: S(0xd9b26a),
    embank: S(0x8b7f63),
  };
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
    if (!depth) {
      pos.push(lx, yl, lz, rx, yr, rz);
      if (i < i1) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      k += 2;
    } else {
      pos.push(lx, yl, lz, rx, yr, rz, lx, yl - depth, lz, rx, yr - depth, rz);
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

R.buildTrack = function (G, t) {
  const w = G.world, S = t.s, SM = R.sharedMats();
  const grp = new THREE.Group();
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
    piers.forEach((p, k) => { e.set(0, -heading(p[4]), 0); q.setFromEuler(e); tmpM.compose(v.set(p[0], p[1], p[2]), q, sc.set(0.0022, Math.max(0.001, p[3]), 0.0075)); m.setMatrixAt(k, tmpM); });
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
      tmpM.compose(v.set(S.x[i] + px * 0.0058, base, S.z[i] + pz * 0.0058), q, sc.set(0.0003, 0.0072, 0.0003)); m.setMatrixAt(k++, tmpM);
      tmpM.compose(v.set(S.x[i] + px * 0.0029, base + 0.0068, S.z[i] + pz * 0.0029), q, sc.set(0.00025, 0.00025, 0.0062)); m.setMatrixAt(k++, tmpM);
    }
    m.castShadow = true; m.computeBoundingSphere(); grp.add(m);
  }
  for (const i of portals) {
    const hd = heading(i);
    const mesh = new THREE.Mesh(G0.box, SM.portal); mesh.userData.sharedGeo = true; mesh.userData.sharedMat = true;
    mesh.position.set(S.x[i], S.y[i] - 0.001, S.z[i]);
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
    pts.push({ x: S.x[i], y, z: S.z[i], col: building ? [0.85, 0.8, 0.7] : rgb, dash: building ? 2 : tun ? 1 : 0 });
  }
  if ((S.n - 1) % 2) { const i = S.n - 1; pts.push({ x: S.x[i], y: S.y[i] + 0.0015, z: S.z[i], col: rgb, dash: 0 }); }
  const rg = R.ribbonGeo(pts);
  if (rg) {
    const lm = new THREE.Mesh(rg, R.lineMat || (R.lineMat = R.ribbonMat({ opacity: 0.92 })));
    lm.userData.sharedMat = true; lm.renderOrder = 6; lm.userData.mapLine = true; lm.frustumCulled = false;
    grp.add(lm);
  }
  grp.userData.track = t;
  return grp;
};

R.buildStation = function (G, s) {
  const w = G.world, SM = R.sharedMats(), G0 = R.makeGeoms();
  const grp = new THREE.Group();
  const building = s.done > G.day;
  const box = (mat, x, y, z, sx, sy, sz, rot = s.rot, shadow = true) => {
    const m = new THREE.Mesh(G0.box, mat); m.userData.sharedGeo = true; m.userData.sharedMat = true;
    m.position.set(x, y, z); m.rotation.y = -rot; m.scale.set(sx, sy, sz); m.castShadow = shadow; m.receiveShadow = true; grp.add(m); return m;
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
            tmpM.compose(v.set(p[0], p[1] + 0.0003, p[2]), q, sc.set(carLen, 0.0036, 0.003));
            R.carBody.setMatrixAt(nb, tmpM); R.carBody.setColorAt(nb, col.setHex(bodyHex));
            tmpM.compose(v.set(p[0], p[1] + 0.0016, p[2]), q, sc.set(carLen * 1.003, 0.0007, 0.00305));
            R.carBand.setMatrixAt(nb, tmpM); R.carBand.setColorAt(nb, col.setHex(bandHex));
            nb++;
          }
          if (far && k === 0 && nm < 1499) {
            e.set(0, -p[3], 0); q.setFromEuler(e);
            tmpM.compose(v.set(p[0], p[1] + 0.002, p[2]), q, sc.set(markScale * 1.8, markScale * 0.3, markScale * 0.75));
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
  const w = G.world;
  const rank = w.cities.slice().sort((a, b) => b.pop - a.pop);
  for (const c of w.cities) {
    const el = document.createElement('div');
    el.className = 'lb city ' + c.kind;
    el.innerHTML = `<b>${c.name}</b>${c.kind !== 'town' ? `<i>${U.people(c.pop)}</i>` : ''}`;
    box.appendChild(el);
    R.labelList.push({ el, x: c.x, z: c.z, y: c.baseH + 0.02, pri: c.kind === 'capital' ? 100 : c.kind === 'city' ? 60 - rank.indexOf(c) * 0.5 : 20 - rank.indexOf(c) * 0.1, kind: c.kind, maxD: c.kind === 'capital' ? 1e9 : c.kind === 'city' ? 260 : 70, minD: 0 });
  }
  for (const g of w.regions) {
    const el = document.createElement('div');
    el.className = 'lb region';
    el.textContent = g.name;
    box.appendChild(el);
    R.labelList.push({ el, x: g.cx, z: g.cz, y: 0.05, pri: 10, kind: 'region', maxD: 1e9, minD: 25 });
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
  const placed = [];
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
  c.tx = U.clamp(c.tx, -10, w.width + 10); c.tz = U.clamp(c.tz, -10, w.height + 10);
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
  cam.far = c.dist * 30 + 600;
  cam.updateProjectionMatrix();
  R.sky.position.copy(cam.position);
  R.sky.scale.setScalar(cam.far * 0.9);
  R.scene.fog.near = c.dist * 1.6 + 2;
  R.scene.fog.far = c.dist * 9 + 120;
  R.uLW.value = U.clamp(c.dist * 0.0032, 0.025, 1.1);
  // shadow box follows the view when near
  const sun = R.sun;
  const shadows = !CHEAP && R.quality === 'high' && c.dist < 9;
  sun.castShadow = shadows;
  const size = U.clamp(c.dist * 1.3, 0.4, 12);
  sun.position.set(c.tx + R.sunDir.x * size * 3, ty + R.sunDir.y * size * 3, c.tz + R.sunDir.z * size * 3);
  sun.target.position.set(c.tx, ty, c.tz);
  const sc = sun.shadow.camera;
  if (sc.right !== size) { sc.left = -size; sc.right = size; sc.top = size; sc.bottom = -size; sc.near = 0.01; sc.far = size * 8; sc.updateProjectionMatrix(); sun.shadow.normalBias = size * 0.0012; }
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
  // town detail by distance
  for (const cm of R.cityMeshes) {
    const d = U.dist(cm.c.x, cm.c.z, c.tx, c.tz);
    cm.group.visible = D < 28 && d < D * 2.2 + cm.c.R + 4;
    cm.zm.visible = R.toggles.zones;
  }
  R.zoneMat.opacity = tune.zoneOverlayOpacity;
  const treesOn = R.quality !== 'low' && !CHEAP;
  for (const ft of R.forestTiles) ft.mesh.visible = treesOn && D < 16 && U.dist(ft.t.cx, ft.t.cz, c.tx, c.tz) < D * 2 + 10;
  // map lines thicken as the camera rises; fade when close so the real track shows
  const hw = U.clamp(D * 0.0024, 0.0016, 0.9);
  const mapOp = U.smooth(0.6, 3, D) * 0.88 + 0.06;
  R.netGroup.traverse(o => { if (o.userData.mapLine) { o.material.uniforms.uHalfW.value = hw; o.material.uniforms.uOpacity.value = mapOp; o.material.uniforms.uDash.value = Math.max(0.03, D * 0.012); o.material.uniforms.uTime.value = performance.now() / 1000; } });
  for (const m of R.previewLines || []) { m.material.uniforms.uHalfW.value = Math.max(0.0035, D * 0.0035 * (m.userData.thin || 1)); m.material.uniforms.uDash.value = Math.max(0.02, D * 0.012); }
  R.previewGroup.traverse(o => { if (o.userData.dot) { const s = Math.max(0.005, D * 0.008); o.scale.set(s, 0.0005, s); } });
  if (R.hl) { R.hl.material.uniforms.uHalfW.value = hw * 1.8 + 0.002; R.hl.material.uniforms.uDash.value = Math.max(0.03, D * 0.02); R.hl.material.uniforms.uTime.value = performance.now() / 1000; }
  R.uBorders.value = R.toggles.borders ? 1 : 0;
  R.updateTrains(G);
  R.updateLabels();
  R.renderer.render(R.scene, R.camera);
};

/** Renders the scene once without a game (lobby backdrop). */

