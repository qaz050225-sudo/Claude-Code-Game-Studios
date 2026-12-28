// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명을 키워 보석을 깨는 카드 대전이 재미있는가?
// Date: 2026-12-27
// 대전판 배경을 굽는 도구. 입체로 지은 장면을 비스듬한 직교 투영으로 여러 번 비춰 빛을 쌓는다.
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export { T };
export const REG = { w: 20, h: 13.6, zc: -.2, K: 1 };
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const V = (x, y, z) => new T.Vector3(x, y, z);
const tl = new T.TextureLoader(), gl = new GLTFLoader(), tc = {};
const tex = (u, srgb) => tc[u] ??= (() => { const t = tl.load('/a/' + u); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; })();
export const canvasTex = (w, h, f, srgb = true, rep = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
/** 사진 재질. s: 텍스처 한 장이 덮는 길이 */
export const pbr = (n, { color = '#fff', rough = 1, metal = 0, nk = 1, s = 1, arm = true, tint, normal = true } = {}) => {
  const m = new T.MeshStandardMaterial({ map: tex(n + '_baseColor.jpg', true), roughnessMap: tex(n + (arm ? '_arm.jpg' : '_roughness.jpg')), color, roughness: rough, metalness: metal, side: T.DoubleSide }); if (normal) { m.normalMap = tex(n + '_normal.jpg'); m.normalScale.set(nk, nk); } m.userData.s = s;
  if (tint) m.onBeforeCompile = q => q.fragmentShader = q.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n{ float g=dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(g)*vec3(${new T.Color(tint[0]).toArray().map(x => x.toFixed(4))})*${tint[2].toFixed(2)},${tint[1].toFixed(2)}); }`); if (tint) m.customProgramCacheKey = () => tint.join(); return m;
};
/** 무늬 없는 재질. 자잘한 얼룩을 넣어 플라스틱처럼 보이지 않게 한다. */
export const flat = (color, { rough = .7, metal = 0, var: k = .12, f = 6, glow, gk = 1, map, s = 1, grain, gs = 1 } = {}) => {
  const m = new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: T.DoubleSide }); if (map) m.map = map; if (glow) { m.emissive = new T.Color(glow); m.userData.glow = gk; if (map) m.emissiveMap = map; } m.userData.s = s;
  m.onBeforeCompile = q => { q.vertexShader = 'varying vec3 vWp;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp=(modelMatrix*vec4(position,1.)).xyz;'); q.fragmentShader = 'varying vec3 vWp;\n' + NOISE + q.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n{ float n=fb(vWp*${f.toFixed(2)})*.65+n3(vWp*${(f * 9).toFixed(2)})*.35; diffuseColor.rgb*=1.+(n-.5)*${(k * 2).toFixed(3)}; ${grain ? `vec3 gp=vWp*vec3(${grain === 'x' ? '.9,20.,20.' : '20.,20.,.9'}); float wv=fb(vWp*vec3(.7,2.,2.)+3.)*5.; float g1=fb(gp+wv), g2=n3(gp*vec3(${grain === 'x' ? '2.,5.,5.' : '5.,5.,2.'})+wv); diffuseColor.rgb*=mix(1.,.72+.42*g1+.16*g2,${gs.toFixed(2)}); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.55,.48,.42),smoothstep(.62,.8,g1)*${(.5*gs).toFixed(3)});` : ''} }`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+(fb(vWp*${(f * 2).toFixed(2)})-.5)*.3,.04,1.);`); }; m.customProgramCacheKey = () => 'flat' + k + f + grain + gs; return m;
};
export const NOISE = `float hh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n3(p);p*=2.03;a*=.5;}return s;}\n`;

/** 대전판(윗면 y=0)의 크기와 판 위 자리. 게임의 배치(js/view.js의 V.R)와 같아야 한다. BACK은 판이 깊어진 만큼 풍경을 뒤로 민 거리 */
export const BOARD = { x: 7.15, z0: -4.55, z1: 4.6, mid: -.17, gem: [-6.5, 1.72, -1.72], dial: 6.75 }, BACK = -1.8;
const N = BOARD.z1 - BOARD.z0;
/** 예전 깊이(5.6)에서 n줄이던 널·타일을 지금 깊이에 맞게 늘린다 */
export const rowsOf = n => Math.round(n * N / 5.6), CORNERS = [BOARD.z0 - .1, BOARD.z1 + .1];

/* ---------- 장면: 재질별로 모아 한 번에 그린다 ---------- */
export class World {
  constructor() { this.scene = new T.Scene(); this.far = new T.Group(); this.near = new T.Group(); this.scene.add(this.far, this.near); this.far.position.z = BACK; this.into = this.far; this.b = this.bf = new Map(); this.bn = new Map(); this.mats = {}; this.m = new T.Matrix4(); this.st = []; }
  /** 대전판과 그 위의 것만 제자리에 둔다. 나머지 풍경은 판이 깊어진 만큼(BACK) 뒤로 물러난다 */
  board(f) { this.b = this.bn; this.into = this.near; f(); this.b = this.bf; this.into = this.far; }
  push(x = 0, y = 0, z = 0, ry = 0, s = 1) { this.st.push(this.m.clone()); this.m.multiply(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), typeof s === 'number' ? V(s, s, s) : V(...s))); return this; }
  pop() { this.m = this.st.pop(); return this; }
  at(x, y, z, ry, s, f) { this.push(x, y, z, ry, s); f(this); return this.pop(); }
  /** uv: true면 원래 좌표를 쓰고, 아니면 상자 투영으로 만든다 */
  add(g, mat, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], uv = false } = {}) {
    g = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.normal) g.computeVertexNormals();
    const M = new T.Matrix4().compose(V(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), V(...(typeof s === 'number' ? [s, s, s] : s))); if (!uv) { g.applyMatrix4(M); const sc = this.m.getMaxScaleOnAxis(), P = g.attributes.position, N = g.attributes.normal, U = new Float32Array(P.count * 2), k = 1 / (mat.userData.s || 1) * sc, ox = this.m.elements[12] * .37, oz = this.m.elements[14] * .61; for (let i = 0; i < P.count; i += 3) { let nx = 0, ny = 0, nz = 0; for (let j = 0; j < 3; j++) { nx += Math.abs(N.getX(i + j)); ny += Math.abs(N.getY(i + j)); nz += Math.abs(N.getZ(i + j)); } for (let j = 0; j < 3; j++) { const x = P.getX(i + j), y = P.getY(i + j), z = P.getZ(i + j), q = (i + j) * 2; if (ny >= nx && ny >= nz) { U[q] = x * k + ox; U[q + 1] = -z * k + oz; } else if (nx > nz) { U[q] = z * k + ox; U[q + 1] = y * k; } else { U[q] = x * k + ox; U[q + 1] = y * k; } } } g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.applyMatrix4(this.m); } else { if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.applyMatrix4(M).applyMatrix4(this.m); }
    if (!this.b.has(mat)) this.b.set(mat, []); this.b.get(mat).push(g); return this;
  }
  box(w, h, d, x, y, z, mat, ry = 0, rx = 0, rz = 0) { return this.add(new T.BoxGeometry(w, h, d), mat, { p: [x, y + h / 2, z], r: [rx, ry, rz] }); }
  cyl(a, b, h, x, y, z, mat, n = 16, r = [0, 0, 0]) { return this.add(new T.CylinderGeometry(a, b, h, n), mat, { p: [x, y + h / 2, z], r }); }
  lathe(pts, x, y, z, mat, n = 32, uv = false) { return this.add(new T.LatheGeometry(pts.map(a => new T.Vector2(...a)), n), mat, { p: [x, y, z], uv }); }
  tube(pts, r, mat, seg = 24, n = 6) { return this.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a => V(...a))), seg, r, n), mat); }
  bar(a, b, r, mat, n = 6) { const p = V(...a), q = V(...b), d = q.clone().sub(p), l = d.length(), g = new T.CylinderGeometry(r, r, l, n); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); const c = p.add(q).multiplyScalar(.5); return this.add(g, mat, { p: c.toArray() }); }
  /** 삼각형 목록을 바로 넣는다 */
  tri(P, mat, smooth = true, I) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); if (I) g.setIndex(I); g.computeVertexNormals(); return this.add(g, mat); }
  grid(nu, nv, f, mat, uvf) { const P = [], U = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(...f(i / nu, j / nv)); U.push(...(uvf ? uvf(i / nu, j / nv) : [i / nu, j / nv])); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; I.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return this.add(g, mat, { uv: !!uvf }); }
  shape(pts, depth, mat, o = {}, holes = []) { const s = pts instanceof T.Shape ? pts : new T.Shape(pts.map(a => new T.Vector2(...a))); s.holes.push(...holes); return this.add(new T.ExtrudeGeometry(s, { depth, bevelEnabled: !!o.bevel, bevelSize: o.bevel || 0, bevelThickness: o.bevel || 0, bevelSegments: 2, curveSegments: o.seg || 16 }), mat, o); }
  /** 불러온 모델을 놓는다 */
  model(root, { x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1, only } = {}) { const c = root.clone(true); if (only !== undefined) { const kids = []; c.traverse(o => o.isMesh && kids.push(o)); kids.forEach((k, i) => { if (![].concat(only).includes(i)) k.visible = false; else if (o1) { k.position.set(0, k.position.y, 0); } }); } const h = new T.Group(); h.add(c); h.position.set(x, y, z); h.rotation.set(rx, ry, rz); h.scale.setScalar(s); h.applyMatrix4(this.m); this.into.add(h); return h; }
  done() { for (const [b, to] of [[this.bf, this.far], [this.bn, this.near]]) for (const [m, L] of b) to.add(new T.Mesh(mergeGeometries(L), m)); this.scene.traverse(o => { if (o.isMesh || o.isInstancedMesh) { o.castShadow = o.userData.cast !== false; o.receiveShadow = true; o.frustumCulled = false; } }); }
}
const o1 = true;
/** 여러 개를 한 번에 심는다. list: [x,y,z,ry,scale,(rx),(색)] */
export const scatter = (w, geo, mat, list) => { const M = new T.InstancedMesh(geo, mat, list.length), O = new T.Object3D(); list.forEach((a, i) => { O.position.set(a[0], a[1], a[2]); O.rotation.set(a[5] || 0, a[3], a[7] || 0, 'YXZ'); O.scale.setScalar(a[4]); O.updateMatrix(); M.setMatrixAt(i, O.matrix); if (a[6]) M.setColorAt(i, a[6]); }); w.into.add(M); return M; };
export const load = n => new Promise((ok, no) => gl.load('/a/' + n + '.glb', g => { const L = []; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isMesh) { const h = o.geometry.clone().applyMatrix4(o.matrixWorld), m = o.material; if (m.alphaMode !== 'OPAQUE' && (m.transparent || m.alphaTest)) { m.transparent = false; m.alphaTest = .22; m.depthWrite = true; } m.side = T.DoubleSide; L.push({ name: o.name, geo: h, mat: m }); } }); ok({ scene: g.scene, parts: L }); }, undefined, no));
/** 모델 조각들을 여러 자리에 심는다. center면 조각의 바닥 가운데를 원점으로 */
export const plant = (w, parts, list, { center, tint } = {}) => { for (const p of parts) { let g = p.geo; if (center) { g = g.clone(); g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); } const m = tint ? tint(p) : p.mat; scatter(w, g, m, list); } };

/* ---------- 굽기 ---------- */
export const bake = async (world, o) => {
  world.done(); const { scale = 1, nsky: sky = 40, suns = 14, persp } = o, W = persp ? Math.round(persp.w * scale) : Math.round(REG.w * 128 * scale), Hh = persp ? Math.round(persp.h * scale) : Math.round(REG.h * 128 * scale), cv = document.createElement('canvas'), R = new T.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.setSize(4, 4); R.outputColorSpace = T.LinearSRGBColorSpace; R.toneMapping = T.NoToneMapping; R.getContext().getExtension('EXT_float_blend'); R.getContext().getExtension('EXT_color_buffer_float');
  const rt = new T.WebGLRenderTarget(W, Hh, { type: T.HalfFloatType, magFilter: T.NearestFilter, minFilter: T.NearestFilter, depthTexture: new T.DepthTexture(W, Hh, T.FloatType) }), acc = new T.WebGLRenderTarget(W, Hh, { type: T.FloatType, depthBuffer: false, magFilter: T.NearestFilter, minFilter: T.NearestFilter });
  const q = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), qm = new T.ShaderMaterial({ uniforms: { t: { value: rt.texture } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D t; varying vec2 v; void main(){ gl_FragColor=vec4(min(texture2D(t,v).rgb,vec3(60.)),1.); }', blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, depthTest: false, depthWrite: false }); q.add(new T.Mesh(new T.PlaneGeometry(2, 2), qm)); R.autoClear = false;
  const S = world.scene, r = rng(o.seed || 7); let cam;
  if (persp) { cam = new T.PerspectiveCamera(persp.fov, W / Hh, .3, 200); cam.position.set(...persp.pos); cam.lookAt(...persp.at); if (o.pano) cam.position.z += BACK; cam.updateMatrixWorld(); } else { cam = new T.OrthographicCamera(-REG.w / 2, REG.w / 2, REG.h / 2, -REG.h / 2, .1, 60); cam.up.set(0, 0, -1); cam.position.set(0, 30, REG.zc); cam.lookAt(0, 0, REG.zc); cam.updateMatrixWorld(); }
  cam.updateProjectionMatrix(); const P0 = cam.projectionMatrix.clone(); if (!persp) { const Sh = new T.Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, -REG.K, 1, 0, 0, 0, 0, 1); P0.multiply(cam.matrixWorldInverse).multiply(Sh).multiply(cam.matrixWorld); }
  const jit = () => { cam.projectionMatrix.copy(P0); const J = new T.Matrix4().makeTranslation((r() - .5) * 2 / W * 1.2, (r() - .5) * 2 / Hh * 1.2, 0); cam.projectionMatrix.premultiply(J); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); };
  const L = new T.DirectionalLight('#fff', 1); L.castShadow = true; L.shadow.mapSize.set(o.sm || 4096, o.sm || 4096); const sc = L.shadow.camera; sc.left = sc.bottom = -(o.sr || 12) - 1; sc.right = sc.top = (o.sr || 12) + 1; sc.near = 1; sc.far = 90; L.shadow.bias = -.0004; L.shadow.normalBias = .012; L.shadow.radius = 1.2; S.add(L, L.target); L.target.position.set(0, 0, (o.tz ?? -1) + BACK * .6);
  const glowM = new Set(); S.traverse(o => { const m = o.material; if (m?.userData?.glow !== undefined) glowM.add(m); }); const setGlow = k => glowM.forEach(m => m.emissiveIntensity = k * m.userData.glow); setGlow(0);
  const pass = k => { jit(); R.setRenderTarget(rt); R.setClearColor('#000', 1); R.clear(); R.render(S, cam); qm.uniforms.t.value = rt.texture; R.setRenderTarget(acc); R.render(q, qc); };
  R.setRenderTarget(acc); R.setClearColor('#000', 0); R.clear();
  const base = V(...o.sun.dir).normalize(), col = new T.Color(), up = V(0, 1, 0), tick = () => new Promise(k => setTimeout(k, 0));
  for (let i = 0; i < suns; i++) { const d = base.clone().add(V(r() - .5, r() - .5, r() - .5).multiplyScalar(o.sun.soft ?? .07)).normalize(); L.position.copy(L.target.position).addScaledVector(d, 40); L.color.set(o.sun.color); L.intensity = o.sun.k * Math.PI / suns; pass(); await tick(); }
  const zen = new T.Color(o.sky.zen), hor = new T.Color(o.sky.hor), sd = V(base.x, 0, base.z).normalize();
  for (let i = 0; i < sky; i++) { const u = (i + r()) / sky, y = .12 + .88 * u, a = i * 2.39996 + r() * .4, h = Math.sqrt(1 - y * y), d = V(Math.cos(a) * h, y, Math.sin(a) * h); col.copy(hor).lerp(zen, Math.pow(y, .6)); const warm = Math.max(0, d.dot(sd)); L.color.copy(col).lerp(new T.Color(o.sun.color), warm * .25); L.position.copy(L.target.position).addScaledVector(d, 40); L.intensity = o.sky.k * 2 * Math.PI / sky * (1 + warm * .4); pass(); if (i % 4 === 0) { await tick(); } }
  L.visible = false; // 반사와 반대편에서 튀어 오는 빛, 등불
  const E = new T.Scene(), sph = new T.Mesh(new T.SphereGeometry(20, 32, 16), new T.ShaderMaterial({ side: T.BackSide, uniforms: { a: { value: zen }, b: { value: hor }, c: { value: new T.Color(o.bounce || '#6a5a48') }, s: { value: base }, k: { value: new T.Color(o.sun.color) } }, vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 a,b,c,s,k; varying vec3 p; void main(){ vec3 q=normalize(p); vec3 x=q.y>0.?mix(b,a,pow(q.y,.6)):mix(b*.6,c,min(1.,-q.y*5.)); x+=k*pow(max(0.,dot(q,s)),60.)*14.; gl_FragColor=vec4(x,1.); }' })); E.add(sph);
  S.environment = new T.PMREMGenerator(R).fromScene(E, .02).texture; S.environmentIntensity = o.env ?? .22; setGlow(1); for (const l of o.lamps || []) { const p = new T.PointLight(l.c || '#ffb35c', l.k || .6, l.d || 2.6, 1.6); p.position.set(...l.p); p.position.z += BACK; S.add(p); }
  pass(); const N = new Float32Array(W * Hh * 4), Dp = new Float32Array(W * Hh * 4); R.readRenderTargetPixels(acc, 0, 0, W, Hh, N);
  const near = cam.near, far = cam.far, dm = new T.ShaderMaterial({ uniforms: { t: { value: rt.depthTexture }, n: { value: near }, f: { value: far } }, vertexShader: qm.vertexShader, fragmentShader: 'uniform sampler2D t; uniform float n,f; varying vec2 v; void main(){ float z=texture2D(t,v).r; gl_FragColor=vec4(z>=1.?999.:n*f/(f-z*(f-n)),0.,0.,1.); }', depthTest: false, depthWrite: false }); q.children[0].material = dm; R.setRenderTarget(acc); R.clear(); R.render(q, qc); R.readRenderTargetPixels(acc, 0, 0, W, Hh, Dp);
  const out = new Float32Array(W * Hh * 4); for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const a = ((Hh - 1 - y) * W + x) * 4, b = (y * W + x) * 4; out[b] = N[a]; out[b + 1] = N[a + 1]; out[b + 2] = N[a + 2]; out[b + 3] = Dp[a]; }
  await fetch(`/out?n=${o.name}&w=${W}&h=${Hh}&cam=${encodeURIComponent(JSON.stringify({ ...persp, sun: base.toArray() }))}`, { method: 'POST', body: out.buffer }); return [W, Hh, R.info.render.triangles];
};
/** 대전 화면 카메라. 게임의 카메라와 위치·각도가 똑같아야 한다(js/view.js). */
export const TABLE = { pos: [0, 9.6, 8], pitch: 50, th: .74, tv: .5 };
export const tableCam = () => { const a = TABLE.pitch * Math.PI / 180, p = TABLE.pos; return { pos: p, at: [0, p[1] - Math.sin(a), p[2] - Math.cos(a)], fov: 2 * Math.atan(TABLE.tv) * 180 / Math.PI, w: 2560, h: Math.round(2560 * TABLE.tv / TABLE.th) }; };
