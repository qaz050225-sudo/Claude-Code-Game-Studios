// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명을 키워 보석을 깨는 카드 대전이 재미있는가?
// Date: 2026-12-27
// three.js 무대. 룰은 모르고, 탁자 위에 카드와 보석을 놓고 연출만 한다.
{
const V = globalThis.View = {}, T3 = THREE, Q = new URLSearchParams(location.search), CHEAP = Q.get('render') === 'cheap';
let ren, scene, cam, stage, shake = 0, time = 0, sun; const tweens = new Set(), v3 = (x, y, z) => new T3.Vector3(x, y, z);
const CALM = matchMedia('(prefers-reduced-motion: reduce)');
const ease = V.ease = { out: t => 1 - (1 - t) ** 4, in: t => t * t * t, io: t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, lin: t => t };
const tween = V.tween = (dur, fn, e = ease.out) => new Promise(ok => { if (dur <= 0) { fn(1); ok(); } else tweens.add({ t: 0, dur, fn, e, ok }); });
V.wait = s => tween(s, () => {});
/** 판 위 자리(월드 좌표). [나, 상대] 순서다. 네 줄이다: 유닛 다섯(z), 가운데에서 마주 보는 영웅 둘씩(hz). 전장을 굽는 도구(tools/bake/bake.py의 R)가 같은 숫자로 받침과 칸을 깎으므로 여기를 바꾸면 다시 구워야 한다. 공격과 수비에 나선 카드는 step만큼 나오며 lift만큼 떠오른다 */
const LEN = 1 / Math.sin(50 * Math.PI / 180); // 50도로 내려다보면 길이가 0.77배로 보인다. 그만큼 늘여야 눕힌 카드도 5:7로 보인다
const R = V.R = { slots: 5, deck: .72, z: [2.82, -2.82], hz: [1, -1], cz: 0, step: .1, lift: .34, gap: 1.74, heroX: [-1.74, 1.74], size: [1.34, 1.34], half: .48, gemAt: [[-5.72, 1.62], [-5.72, -1.5]], gemS: .5, dialX: 5.72, deckAt: [[5.72, 3.72], [-5.72, -3.3]] };
const slotAt = V.slotAt = (p, i) => v3((i - (R.slots - 1) / 2) * R.gap, .05, R.z[p]), heroAt = V.heroAt = (p, i) => v3(R.heroX[i ? 1 : 0], .06, R.hz[p]);
const inset = k => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(k)) || 0;
/** 판 위 자리가 화면 어디에 보이는지 적어 둔다. 글자와 단추, 손가락 판정이 이 값을 쓴다 */
const layBattle = () => {
  const W = innerWidth, H = innerHeight; R.left = H * .16 + inset('--sl'); R.right = Math.min(H * .3, W * .16) + inset('--sr'); R.mid = W / 2;
  const at = (x, y, z) => { const q = V.project(v3(x, y, z)); return [q.x, q.y]; }; R.dial = at(R.dialX, 0, R.cz); R.dialW = V.px(depthOf(v3(R.dialX, 0, R.cz))) * 2.3; R.dial[0] = Math.min(R.dial[0], W - R.dialW * .52 - inset('--sr'));
  R.gem = R.gemAt.map(([x, z]) => { const q = at(x, 0, z), r = V.px(depthOf(v3(x, .5, z))) * R.gemS; return [q[0], q[1] - r * .1, r]; });
  V.gems?.forEach((q, p) => { q.position.copy(ground(R.gem[p][0], R.gem[p][1], .3)); q.scale.setScalar(q.userData.s = R.gemS); }); /* 떠 있어도 고리 한가운데로 보이는 자리 */ R.top = at(0, 0, R.z[1] - R.size[1] * R.half * LEN)[1] - 4;
  V.decks?.forEach(d => d.seat()); slots?.();
};
const ground = (x, y, h = 0) => { aim(x, y); return ray.ray.intersectPlane(new T3.Plane(v3(0, 1, 0), -h), v3()) || v3(); };
/** 카메라에서 앞으로 잰 거리 */
const depthOf = V.depthOf = p => p.clone().sub(base).dot(v3(0, 0, -1).applyQuaternion(cam.quaternion));

const tex = (w, h, f, srgb = true) => { const c = Relief.canvas(w, h); f(c.getContext('2d'), w, h); const t = new T3.CanvasTexture(c); if (srgb) t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 4; return t; };
const soft = () => V._sf ??= tex(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.5, 'rgba(255,255,255,.4)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });

/* ---------- 카드 재질: 빛을 계산하지 않고 plate.js가 그린 그림을 그대로 보여 준다. 윤곽도 그림의 투명한 곳을 따른다 ---------- */
const DEF = 'uniform vec2 uDir; uniform float uAlong,uAcross,uBend;\n';
const BENDV = `vec3 bend(vec3 p){ vec2 q=vec2(-uDir.y,uDir.x); float a=dot(p.xy,uDir), b=dot(p.xy,q); p.xy=uDir*a*uAlong+q*b*uAcross; p.z+=uBend*(a*a*1.5+b*b*.4); return p; }\n`;
const deformU = () => ({ uDir: { value: new T3.Vector2(0, 1) }, uAlong: { value: 1 }, uAcross: { value: 1 }, uBend: { value: 0 } });
const HASH = 'float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}';
/** px1: 화면 한 픽셀이 카드 위에서 차지하는 길이. 거리값으로 재면 대각선에서 0이 되어 픽셀이 빠진다 */
const BOX = `float px1(vec2 p){ return max(length(vec2(dFdx(p.x),dFdy(p.x))),1e-5); } float box(vec2 p,float r){ vec2 q=abs(p)-vec2(.5,.7)+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }`;
const blank = (() => { const t = new T3.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; })();
/** 물러난 카드가 섞여 드는 색. 전투에서는 어두워지고 메뉴에서는 바탕색에 잠긴다 */
const FOG = V.fog = { value: new T3.Color('#000') };
const faceMat = (u, line) => new T3.ShaderMaterial({ transparent: true, uniforms: Object.assign(u, { uLab: { value: blank }, uFog: FOG, uLine: { value: new T3.Color(line) }, uGray: { value: 0 }, uFlash: { value: 0 }, uDis: { value: 0 }, uDim: { value: 0 } }),
  vertexShader: DEF + BENDV + 'varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(bend(position),1.); }',
  fragmentShader: `uniform sampler2D uLab; uniform vec3 uLine,uFog; uniform float uGray,uFlash,uDis,uDim; varying vec2 v; ${HASH}
  void main(){ vec4 l=texture2D(uLab,v/vec2(1.,1.4)+.5,-1.); if(l.a<.01) discard; float ds=0.; if(uDis>0.){ vec2 g=v*4.6, cl=floor(g), fr=fract(g); fr.x=mix(fr.x,1.-fr.x,step(.5,h21(cl+7.))); ds=h21(cl+vec2(step(fr.x,fr.y)*.37,.11))*.72+(v.y+.7)*.2; if(ds<uDis) discard; } /* 카드가 세모 조각으로 떨어져 나간다 */
    vec3 c=l.rgb/l.a; float g=dot(c,vec3(.3,.6,.1)); c=mix(c,vec3(g)*.42,uGray); c=mix(c,uFog,uDim); c=mix(c,vec3(1.,.95,.86),uFlash);
    if(uDis>0.) c=mix(c,uLine,step(ds-uDis,.1)*.7); gl_FragColor=vec4(c,l.a);
    #include <colorspace_fragment>
  }` });

let moved = true, awake = 2; const O = new T3.Object3D(), C = new T3.Color();
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;
/* ---------- 카드 ---------- */
const plane = () => V._pl ??= new T3.PlaneGeometry(1, 1.4, 10, 14); // 가이드대로 10x14로 나눔
/** 옆면과 그림자를 맡는 얇은 판. 종류마다 윤곽이 다르고, 뒷면만 보이는 카드는 유닛 윤곽을 쓴다 */
const body = (type = 'unit', field = false) => (V._bt ??= {})[type + field] ??= (() => { const g = new T3.ExtrudeGeometry(new T3.Shape(Plate.rim(type, field).map(([x, y]) => new T3.Vector2((x - 500) * .00098, (700 - y) * .00098))), { depth: .026, bevelEnabled: false }); g.translate(0, 0, -.03); return g; })();
const bodyMat = (color, u) => { const m = new T3.MeshStandardMaterial({ color, metalness: 0, roughness: .95, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = DEF + BENDV + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=bend(transformed);'); }; m.customProgramCacheKey = () => 'body'; const cap = m.clone(); cap.onBeforeCompile = m.onBeforeCompile; cap.customProgramCacheKey = m.customProgramCacheKey; cap.colorWrite = cap.depthWrite = false; return [cap, m]; }; // 넓은 면은 그림자만 만든다. 보이는 면은 잘게 나눈 앞면과 뒷면이 맡는다
const backMat = () => { if (!V._bk) { V._bk = faceMat(deformU(), '#cb953f'); const c = Relief.canvas(512, 717); Plate.back(c); const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 4; t.premultiplyAlpha = true; V._bk.uniforms.uLab.value = t; } return V._bk; };
/** 카드 윤곽까지 거리. 좌우가 같아서 오른쪽 반의 꼭짓점 아홉 개만 쓴다 */
const EDGE = 'float edge(vec2 p){ p.x=abs(p.x); float m=9.; bool on=false; for(int i=0;i<8;i++){ vec2 a=uP[i],b=uP[i+1],q=b-a,w=p-a; m=min(m,length(w-q*clamp(dot(w,q)/max(dot(q,q),1e-6),0.,1.))); if((a.y>p.y)!=(b.y>p.y)&&p.x<a.x+q.x*(p.y-a.y)/q.y) on=!on; } return on?-m:m; }';
const edgeOf = (type, field = false) => (V._ed ??= {})[type + field] ??= (() => { const P = Plate.rim(type, field).filter(([x]) => x <= 500).map(([x, y]) => new T3.Vector2((500 - x) / 1000, (700 - y) / 1000)); if (P[0].x) P.unshift(new T3.Vector2(0, P[0].y)); while (P.length < 9) P.push(P.at(-1).clone()); return P; })();
const UP = v3(), FWD = v3();
/** 그릴 차례를 기다리는 카드. 한 프레임에 7ms까지만, 그래도 한 장은 그린다 */
const queue = new Set(), paintSome = () => { if (!queue.size) return; const t = performance.now(); for (const c of queue) { c.paint(); if (performance.now() - t > 7) break; } };
class Card {
  constructor(id, o = {}) {
    this.id = id; this.o = o; this.busy = 0; this.k = 12; this.root = new T3.Group(); this.root.add(this.in = new T3.Group()); this.to = { p: v3(), q: new T3.Quaternion(), s: 1 };
    const d = id ? DEFS[id] : null, m = d ? Relief.MAT[d.nat] : null, u = this.d = deformU();
    this.body = new T3.Mesh(body(d?.type), bodyMat(m ? m.deep : '#0d1722', u)); this.body.castShadow = true; this.in.add(this.body);
    const back = new T3.Mesh(plane(), backMat()); if (d) { back.rotation.y = Math.PI; back.position.z = -.032; } this.in.add(back); this.bk = back;
    if (d) { this.mat = faceMat(u, m.fx[0]); this.u = this.mat.uniforms; this.mesh = new T3.Mesh(plane(), this.mat); this.mesh.raycast = (r, L) => { const n = L.length; T3.Mesh.prototype.raycast.call(this.mesh, r, L); if (this.o.field) for (let i = L.length - 1; i >= n; i--) if (Math.abs(L[i].uv.y - .5) * 1.4 > R.half) L.splice(i, 1); }; /* 판 위 카드는 위아래가 비어 있다 */ this.in.add(this.mesh); this.cv = Relief.canvas(4, 4); this.set(o); }
    else { this.mesh = back; this.mat = null; this.u = { uDim: { value: 0 }, uFlash: { value: 0 }, uDis: { value: 0 } }; }
    this.mesh.userData.card = this;
  }
  /** 화면에 보이는 폭(기기 픽셀)에 맞는 그림과 글자를 준비한다 */
  sharp(px) {
    if (!this.mat) return; const small = px < 230; if (small !== this.o.small) { this.o.small = small; if (this.o.full) this.set({}); } px *= ren.getPixelRatio();
    const w = Math.max(64, Math.min(1400, Math.ceil(px * 1.5 / 96) * 96)); if (this.tx && (w === this.cv.width || (w < this.cv.width && w > this.cv.width * .55))) return; this.cv.width = w; this.cv.height = Math.round(w * 1.4); this.tx?.dispose(); this.tx = new T3.CanvasTexture(this.cv); this.tx.colorSpace = T3.SRGBColorSpace; this.tx.anisotropy = 4; this.tx.premultiplyAlpha = true; this.u.uLab.value = this.tx; this.draw();
  }
  /** later가 켜진 카드(카드 벽)는 줄을 서서 프레임마다 조금씩 그린다. 그리기 전에는 보이지 않는다 */
  draw() { if (!this.tx) return; this.key = JSON.stringify(this.o); if (this.later) queue.add(this); else this.paint(); }
  paint() { queue.delete(this); if (this.tx) { Plate.label(this.cv, this.id, this.o); this.tx.needsUpdate = true; } }
  /** o: Plate.label이 읽는 값과 {field, full, dead, evolved} */
  set(o) {
    Object.assign(this.o, o); if (!!this.o.field !== !!this.form) { this.form = !!this.o.field; const t = DEFS[this.id].type; this.body.geometry = body(t, this.form); if (this.rim) { const u = this.rim.material.uniforms; u.uP.value = edgeOf(t, this.form); u.uH.value = this.form ? R.half : .7; } } this.u.uGray.value = this.o.dead ? 1 : 0; if (JSON.stringify(this.o) !== this.key) this.draw();
  }
  /** 카드 둘레의 표시. 색뿐 아니라 모양이 다르다: ready 네 귀퉁이만(쓸 수 있음), pick 카드에서 띄운 굵은 테 한 바퀴(고름), aim 위아래 쐐기와 꺾쇠(고를 수 있는 대상). 번지거나 깜박이지 않는다 */
  mark(kind, c = '#efe3c8') {
    if (!kind) { if (this.rim) this.rim.visible = false; return; }
    if (!this.rim) { this.rim = new T3.Mesh(V._rim ??= new T3.PlaneGeometry(1.4, 1.8), new T3.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC: { value: new T3.Color() }, uM: { value: 0 }, uP: { value: edgeOf(DEFS[this.id].type, this.form) }, uH: { value: this.form ? R.half : .7 } }, vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 uC; uniform float uH; uniform int uM; uniform vec2 uP[9]; varying vec2 v; ${BOX} ${EDGE}
      float seg(float d,float a,float b,float e){ return smoothstep(a-e,a+e,d)*smoothstep(b+e,b-e,d); }
      void main(){ float d=edge(v),e=px1(v)*.6; if(d<-.03) discard; vec2 q=abs(v); float L=step(.27,q.x)*step(uH-.25,q.y), a=0., k=0.;
        if(uM==1) a=L*seg(d,-.04,.03,e);
        else if(uM==2){ a=seg(d,-.04,.052,e); k=seg(d,-.04,.014,e); }
        else { a=L*seg(d,.012,.05,e); float y=q.y-uH, w=smoothstep(e,-e,q.x-(y+.012)*1.25); a=max(a,w*step(-.01,y)*smoothstep(.105+e,.105-e,y)); k=(1.-a)*seg(d,-.04,.012,e); a=max(a,k); }
        if(a<.01) discard; gl_FragColor=vec4(mix(uC,vec3(.004,.006,.011),clamp(k,0.,1.)),a);
        #include <colorspace_fragment>
      }` })); this.rim.position.z = -.034; this.in.add(this.rim); }
    this.rim.visible = true; const u = this.rim.material.uniforms; u.uC.value.set(c); u.uM.value = kind === 'ready' ? 1 : kind === 'pick' ? 2 : 3; this.rim.kind = kind; moved = true; }
  place(p, q, s, snap) { this.to.p.copy(p); if (q) this.to.q.copy(q); if (s) this.to.s = s; if (snap) { this.root.position.copy(p); if (q) this.root.quaternion.copy(q); this.root.scale.setScalar(this.to.s); this.keep(); } if (this.mat) { const w = this.to.s * V.px(Math.max(.5, depthOf(this.to.p))); this.sharp(w); } return this; }
  /** 눕는 만큼 길이를 늘여 어느 자세에서도 화면에서 5:7을 지킨다 */
  keep() { const u = UP.set(0, 1, 0).applyQuaternion(this.root.quaternion).dot(FWD.set(0, 0, -1).applyQuaternion(cam.quaternion)); this.in.scale.y = Math.min(LEN, 1 / Math.sqrt(Math.max(.1, 1 - u * u))); }
  tick(dt) { this.keep(); if (this.busy) { moved = true; return; } const f = 1 - Math.exp(-dt * this.k), r = this.root; r.position.lerp(this.to.p, f); r.quaternion.slerp(this.to.q, f); r.scale.setScalar(r.scale.x + (this.to.s - r.scale.x) * f); if (r.position.distanceToSquared(this.to.p) > 1e-6) moved = true; }
  /** 겹쳐 쌓인 장수 표시 */
  stack(n) { for (const m of this.pile || []) m.removeFromParent(); this.pile = []; for (let i = 1; i < n; i++) { const m = new T3.Mesh(this.body.geometry, this.body.material[1]); m.position.set(.03 * i, -.036 * i, -.034 * i); this.in.add(m); this.pile.push(m); } return this; }
  dispose() { this.gone = true; this.root.removeFromParent(); this.tx?.dispose(); this.mat?.dispose(); this.body.material.forEach(m => m.dispose()); this.rim?.material.dispose(); }
}
/** 탁자 위의 덱 더미. 남은 장수만큼 쌓인다. */
class Pile {
  constructor(p) { this.p = p; this.n = 0; this.root = new T3.Group(); if (p) this.root.rotation.y = Math.PI; const r = rng(31 + p); this.j = [...Array(70)].map(() => [(r() - .5) * .03, (r() - .5) * .03, (r() - .5) * .045]);
    this.st = new T3.InstancedMesh(body(), new T3.MeshStandardMaterial({ color: '#8a7f6a', roughness: .95 }), 70); this.st.castShadow = this.st.receiveShadow = true; this.st.frustumCulled = false; this.st.count = 0; this.top = new Card(null); this.top.body.visible = false; this.root.add(this.st, this.top.root); V.battle.add(this.root); }
  seat() { const [x, z] = R.deckAt[this.p]; this.root.position.set(x, .02, z); this.s = R.deck; this.set(this.n); }
  h(n = this.n) { return n * .013; }
  set(n) { this.n = n = Math.max(0, Math.min(70, n)); const s = this.s || .72; this.st.count = n; for (let i = 0; i < n; i++) { const [x, z, r] = this.j[i]; O.position.set(x, this.h(i + 1), z); O.rotation.set(-Math.PI / 2, 0, r); O.scale.set(s, s * LEN, .42); O.updateMatrix(); this.st.setMatrixAt(i, O.matrix); } this.st.instanceMatrix.needsUpdate = true; const t = this.top.root; t.visible = n > 0; if (n) { const [x, z, r] = this.j[n - 1]; t.position.set(x, this.h() + .004, z); t.rotation.set(-Math.PI / 2, 0, r); t.scale.set(s, s * LEN, s); } }
  /** 맨 위 카드의 월드 위치 */
  tip() { const v = this.root.position.clone(); v.y = this.h() + .05; return v; }
}
/** 메뉴 화면을 t초 동안 다시 그리게 한다. 메뉴에서는 바뀌는 것이 없으면 같은 그림을 되풀이해 그리지 않는다 */
V.wake = (t = 1) => { awake = Math.max(awake, t); };
V.Card = Card; V.cards = new Set();
V.addCard = (id, o, g = V.battle) => { const c = new Card(id, o); g.add(c.root); V.cards.add(c); V.wake(); return c; };
V.removeCard = c => { V.wake(); V.cards.delete(c); queue.delete(c); c.dispose(); };

/* ---------- 보석: 육각으로 깎은 수정을 황동 받침에 물렸다. 넓은 윗면이 보는 사람을 향하고, 그 위에 체력 숫자가 놓인다 ---------- */
const HEX = i => [Math.sin(i / 6 * Math.PI * 2), Math.cos(i / 6 * Math.PI * 2)];
const gemGeo = c => {
  const P = [], K = [], base = new T3.Color(c), pale = new T3.Color('#eaf6ff'), dark = base.clone().multiplyScalar(.2), L = v3(-.5, .62, .6).normalize();
  const tri = (a, b, d, k, flat) => { const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize(); if (n.z < 0) { [b, d] = [d, b]; n.negate(); } const l = flat ? k : n.dot(L) - .42 + k, q = base.clone(); l > 0 ? q.lerp(pale, Math.min(.8, l * .95)) : q.lerp(dark, Math.min(.9, -l * 1.25)); for (const p of [a, b, d]) { P.push(p.x, p.y, p.z); K.push(q.r, q.g, q.b); } };
  const ring = (r, z) => [...Array(6)].map((_, i) => { const [x, y] = HEX(i); return v3(x * r, y * r * 1.06, z); }), out = ring(1, 0), tab = ring(.68, .3), inn = ring(.36, .3), o = v3(0, 0, .3);
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, m = out[i].clone().add(out[j]).multiplyScalar(.5), w = [.04, -.2, -.1, -.26, -.14, .1][i]; tri(out[i], m, tab[i], .1); tri(m, tab[j], tab[i], 0); tri(m, out[j], tab[j], -.1); tri(tab[i], tab[j], inn[j], w, 1); tri(tab[i], inn[j], inn[i], w, 1); tri(inn[i], inn[j], o, -.16 - w * .5, 1); }
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(K, 3)); g.computeVertexNormals(); return g;
};
/** 육각 고리(받침) */
const collar = (r, w, h, b) => { const s = new T3.Shape(HEX6(r + w)), k = new T3.Path(HEX6(r)); s.holes.push(k); return new T3.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1 }); }, HEX6 = r => [...Array(6)].map((_, i) => { const [x, y] = HEX(i); return new T3.Vector2(x * r, y * r * 1.06); });
const makeGem = c => {
  const g = new T3.Group(), spin = new T3.Group(), m = new T3.ShaderMaterial({ vertexColors: true, uniforms: { uK: { value: 1 } }, vertexShader: 'varying vec3 c; void main(){ c=color; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float uK; varying vec3 c; void main(){ gl_FragColor=vec4(c*uK,1.);\n#include <colorspace_fragment>\n}' });
  const b = new T3.Mesh(gemGeo(c), m), brass = new T3.MeshStandardMaterial({ color: '#94794a', roughness: 1, metalness: 0, flatShading: true }), k = new T3.Mesh(collar(1, .17, .16, .03), brass), pit = new T3.Mesh(new T3.CircleGeometry(1.1, 6, Math.PI / 2), new T3.MeshBasicMaterial({ color: '#0a1018' })); k.position.z = -.08; pit.position.z = -.06;
  /* 고를 수 있는 보석: 여섯 모서리 밖의 쐐기 여섯 개 */ const ag = new T3.BufferGeometry(), ap = []; for (let i = 0; i < 6; i++) { const [x, y] = HEX(i + .5), n = [-y, x]; for (const [r, s] of [[1.26, 0], [1.56, -.2], [1.56, .2]]) ap.push(x * r + n[0] * s, y * r * 1.06 + n[1] * s, .1); } ag.setAttribute('position', new T3.Float32BufferAttribute(ap, 3)); const aim = new T3.Mesh(ag, new T3.MeshBasicMaterial({ color: '#ff6a50', side: T3.DoubleSide, toneMapped: false })); aim.visible = false;
  k.castShadow = k.receiveShadow = b.castShadow = true; spin.add(pit, k, b, aim); g.add(spin); spin.rotation.x = -DOWN; g.userData = { spin, m, brass, aim, s: .5, c, pulse: 0, life: 1, hot: 0 }; return g; };

/* ---------- 무대 만들기 ---------- */
/** 카메라: 자리와 각도는 늘 같고, 화면 비율에 따라 화각만 바뀐다. PIC은 구운 그림이 담은 창(접선 값). bake.py의 camera와 같아야 한다 */
const DOWN = 50 * Math.PI / 180, FAR = 17, EYE = v3(0, FAR * Math.sin(DOWN), FAR * Math.cos(DOWN)), PIC = { x: .6, b: -.365, t: .25 };
/** 카드 자리 열 칸과 영웅 네 칸. aS: x 놓인 카드의 그림자, y 놓을 수 있음, z 여기에 놓임 */
let slots, seats; const makeSlots = () => {
  const n = R.slots * 2 + 4, g = new T3.PlaneGeometry(1.5, 1.9), st = new T3.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(T3.DynamicDrawUsage); g.setAttribute('aS', st);
  const m = new T3.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uL: { value: new T3.Vector2(.035, -.032) } }, vertexShader: 'attribute vec3 aS; varying vec2 v; varying vec3 s; void main(){ v=position.xy; s=aS; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: `uniform vec2 uL; varying vec2 v; varying vec3 s; ${BOX}
    float cut(vec2 p){ p=abs(p); return max(max(p.x-.478,p.y-.462),(p.x+p.y-.85)*.7071); }
    void main(){ float d=cut(v), e=px1(v)*.7, sh=smoothstep(e,-e,cut(v-uL))*.5*s.x, in1=smoothstep(e,-e,d);
      vec2 c=abs(v)-vec2(.478,.462); float cor=step(-.2,c.x)*step(-.2,c.y), on=max(s.y,s.z), l=smoothstep(e,-e,abs(d+.026)-.013-.011*s.z)*mix(cor,1.,step(.5,s.z));
      float f=in1*(.16*s.y+.2*s.z); vec3 col=mix(vec3(.003,.004,.009),vec3(.86,.76,.57),step(.01,on)*max(l,step(sh,f))); float a=max(sh,max(f,l*on)); if(a<.004) discard; gl_FragColor=vec4(col,a);
      #include <colorspace_fragment>
    }` });
  const I = new T3.InstancedMesh(g, m, n); I.frustumCulled = false; I.renderOrder = -5; V.battle.add(I); seats = { m, st, I, dz: new Float32Array(n), to: new Float32Array(n * 3), key: (p, kind, i) => kind === 'hero' ? R.slots * 2 + p * 2 + i : p * R.slots + i };
  slots = () => { O.rotation.set(-Math.PI / 2, 0, 0); O.scale.set(R.size[0], R.size[0] * LEN, 1); const put = (k, q) => { O.position.copy(q).setY(.006); seats.dz[k] = 0; O.updateMatrix(); I.setMatrixAt(k, O.matrix); }; for (const p of [0, 1]) { for (let i = 0; i < R.slots; i++) put(p * R.slots + i, slotAt(p, i)); for (const i of [0, 1]) put(R.slots * 2 + p * 2 + i, heroAt(p, i)); } I.instanceMatrix.needsUpdate = true; O.scale.setScalar(1); };
};
/** 자리의 상태를 정한다. list: 놓인 카드 [p, kind, i, 바닥에서 뜬 높이, 앞으로 나온 거리], open: {p, free: [빈 칸], at: 놓일 칸} */
V.seats = (list, open) => { const T = seats.to; T.fill(0); for (const [p, kind, i, h, dz] of list) { const k = seats.key(p, kind, i); if (Math.abs(seats.dz[k] - dz) > .001) { seats.I.getMatrixAt(k, O.matrix); O.matrix.elements[14] += dz - seats.dz[k]; seats.dz[k] = dz; seats.I.setMatrixAt(k, O.matrix); seats.I.instanceMatrix.needsUpdate = true; } T[k * 3] = Math.max(0, 1 - Math.max(0, h - .05) * 1.6); } if (open) for (const i of open.free) { const k = seats.key(open.p, 'unit', i) * 3; T[k + 1] = 1; if (i === open.at) T[k + 2] = 1; } };
const build = () => {
  sun = new T3.SpotLight('#fff8ea', 620, 0, .62, .4, 2); sun.position.set(-7, 13, 5); sun.target.position.set(0, 0, 0); sun.castShadow = !CHEAP || Q.has('shadow'); sun.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches ? 1024 : 1536); sun.shadow.camera.near = 5; sun.shadow.camera.far = 30; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.radius = 2; V.sun = sun; scene.add(sun, sun.target, V.hemi = new T3.HemisphereLight('#ffffff', '#cfe4f2', .9));
  const pic = new T3.PlaneGeometry(2 * PIC.x * FAR, (PIC.t - PIC.b) * FAR * 1.5); pic.translate(0, (PIC.t + PIC.b) / 2 * FAR, 0); { const q = pic.attributes.uv; for (let i = 0; i < 4; i++) q.setY(i, q.getY(i) * 1.5 - .25); } /* 태블릿처럼 네모난 화면에서는 그림 위아래 바깥까지 보인다. 거기는 먹빛으로 잦아든다 */ const back = V.back = new T3.Mesh(pic, new T3.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uT: { value: blank }, uM: { value: blank }, uK: { value: 1 }, uS: { value: 0 }, uL: { value: lights.map(l => l.at) }, uLc: { value: lights.map(l => l.c) } }, vertexShader: 'varying vec2 v; varying vec3 vd; void main(){ v=uv; vd=(modelMatrix*vec4(position,1.)).xyz-cameraPosition; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D uT,uM; uniform float uK,uS; uniform vec4 uL[3]; uniform vec3 uLc[3]; varying vec2 v; varying vec3 vd; void main(){ vec3 m=texture2D(uM,v).rgb;
      vec2 o=m.r*vec2(sin(v.y*190.+uS*1.7)+sin(v.y*83.-v.x*61.-uS*1.1),cos(v.x*150.+uS*1.3))*.0011+m.b*vec2(sin(uS*.9+v.x*17.+v.y*9.),.5*sin(uS*1.3+v.x*31.))*.0011; /* 물은 잘게, 잎과 천은 느리게 */
      vec3 c=texture2D(uT,v+o).rgb; float h=dot(floor(v*vec2(13.,7.)),vec2(1.7,2.9)), f=sin(uS*6.1+h)*.45+sin(uS*9.7+h*1.7)*.3+sin(uS*2.3+h)*.25; c*=1.+m.g*f*.13; c+=m.r*.05*max(0.,sin(v.x*140.+v.y*220.+uS*2.1)*sin(v.x*97.-uS*1.4));
      vec2 q=(v-vec2(.5,.56))*vec2(1.4,1.3); float s=sin(v.x*5.+v.y*3.+uS*.11)*.5+sin(v.x*2.3-v.y*4.1-uS*.07)*.5; c*=(1.-.34*smoothstep(.5,1.1,length(q)))*(1.-.09*smoothstep(-.1,.9,s)); /* 가장자리를 눌러 판으로 눈을 모으고, 구름 그늘이 천천히 지나간다 */ c=mix(c,vec3(.043,.075,.114),smoothstep(-.02,.07,abs(v.y-.5)-.5+.02)); c*=uK;
      vec2 g=cameraPosition.xz-vd.xz*cameraPosition.y/min(vd.y,-.01); for(int i=0;i<3;i++) if(uL[i].w>.002){ vec2 e=(g-uL[i].xy)/uL[i].z; float a=max(0.,1.-dot(e,e)); c+=c*uLc[i]*uL[i].w*a*a; } /* 주문과 타격의 빛이 판에 비친다. 바탕 재질에 곱해지므로 흰 얼룩이 되지 않는다 */ gl_FragColor=vec4(c,1.); }` })); back.position.set(0, 0, 0); back.rotation.x = -DOWN; back.renderOrder = -10; back.frustumCulled = false; back.onAfterRender = r => r.clearDepth(); /* 판과 풍경은 늘 맨 뒤다. 손패처럼 화면 가까이 선 것이 바닥에 잘리지 않는다 */
  const B = V.battle = new T3.Group(); scene.add(B); B.add(back); const sh = new T3.Mesh(new T3.PlaneGeometry(20, 14), V.shade = new T3.ShadowMaterial({ opacity: .42, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = .001; sh.receiveShadow = true; sh.renderOrder = -8; B.add(sh);
  V.gems = [makeGem('#2468b4'), makeGem('#b0362c')]; V.gems.forEach(g => B.add(g)); makeSlots();
  V.decks = [0, 1].map(i => new Pile(i)); V.lobby = new T3.Group(); scene.add(V.lobby); V.tray = new T3.Group(); scene.add(V.tray);
  // 메뉴 바탕: 고른 덱이 싸울 전장의 풍경. 대전 준비에서는 상대 전장과 비스듬히 나란히 놓인다. 왼쪽 글 자리는 먹빛으로 가라앉힌다
  V.wash = new T3.Mesh(new T3.PlaneGeometry(2, 2), new T3.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uA: { value: blank }, uO: { value: blank }, uB: { value: blank }, uF: { value: 1 }, uG: { value: 0 }, uR: { value: new T3.Vector2(1, 1) }, uX: { value: new T3.Vector2(250, 1e5) }, uD: { value: new T3.Vector3(0, 0, 0) }, uP: { value: 1 }, uS: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
    /* uD: x 전체를 가라앉히는 정도, y 흐림, z 글 자리를 판으로 가를지 */
    fragmentShader: `uniform sampler2D uA,uO,uB; uniform float uF,uG,uP,uS; uniform vec2 uR,uX; uniform vec3 uD; varying vec2 v; const vec3 INK=vec3(.043,.075,.114);
      vec2 at(vec2 p, float c, float z){ float w=max(uR.x,uR.y*2.222)*z, h=w/2.222, x=clamp(c-w*.5,uR.x-w,0.); return vec2((p.x-x)/w, .5+(p.y-uR.y*.5)/h); }
      vec3 tap(sampler2D t, vec2 u){ if(uD.y<.01) return texture2D(t,u).rgb; float b=uD.y; vec2 d=vec2(1.,2.222)*b*.0032; vec3 c=texture2D(t,u,b).rgb*2.; for(int i=0;i<6;i++){ float a=float(i)*1.0472+.4; c+=texture2D(t,u+d*vec2(cos(a),sin(a)),b).rgb; } return c/8.; }
      void main(){ vec2 p=v*uR; float mid=uX.x+(uR.x-uX.x)*.5, sl=(p.y-uR.y*.5)*.16, duel=step(uX.y,9e4), e=p.x-uX.y-sl, z=1.07+.012*sin(uS*.13);
        float ca=mix(mid,(uX.x+uX.y)*.5,duel), cb=(uX.y+uR.x)*.5; vec2 dr=vec2(sin(uS*.09)*4.,cos(uS*.07)*2.);
        vec3 c=mix(tap(uO,at(p+dr,ca,z)),tap(uA,at(p+dr,ca,z)),uF); if(duel>.5){ c=mix(c,tap(uB,at(p-dr,cb,z))*uG,smoothstep(-.7,.7,e)); }
        vec2 q=(v-vec2(.62,.5))*vec2(1.15,1.25); c*=1.08-.4*smoothstep(.38,1.,length(q)); c=mix(c,INK,uD.x);
        float side=mix(.93*(1.-smoothstep(uX.x*.55,uX.x*1.42,p.x)), .965*(1.-smoothstep(-.6,.6,p.x-uX.x)), uD.z); c=mix(c,INK*(1.+.35*v.y),side);
        c*=1.-.42*smoothstep(.24,0.,v.y)*(1.-uD.z);
        vec3 brass=vec3(.78,.62,.37); c=mix(c,brass*.8,uD.z*(1.-smoothstep(.4,1.2,abs(p.x-uX.x)))*(.35+.65*smoothstep(.5,0.,abs(v.y-.5)))); c=mix(c,brass,duel*(1.-smoothstep(.8,1.8,abs(e)))); c*=mix(1.,.55,duel*smoothstep(26.,0.,abs(e))*(1.-step(abs(e),1.8)));
        gl_FragColor=vec4(c*uP,1.); }` })); V.wash.renderOrder = -10; V.wash.frustumCulled = false; scene.add(V.wash);
  V.felt = new T3.Mesh(new T3.PlaneGeometry(40, 24), new T3.ShadowMaterial({ opacity: .3, depthWrite: false })); V.felt.receiveShadow = true; V.felt.renderOrder = -9; scene.add(V.felt);
};


/* ---------- 파편, 먼지, 충격파 ---------- */
const N = 260, chips = []; let inst; 
const initFx = () => { inst = new T3.InstancedMesh(new T3.TetrahedronGeometry(.07), new T3.MeshStandardMaterial({ roughness: .95, metalness: 0, flatShading: true }), N); inst.frustumCulled = false; inst.castShadow = true; for (let i = 0; i < N; i++) { O.scale.setScalar(0); O.updateMatrix(); inst.setMatrixAt(i, O.matrix); inst.setColorAt(i, C.set('#fff')); } scene.add(inst); initPts(); };
/** 조각이 튄다. 바닥에 떨어져 구르다 사라진다. */
/* 판에 비치는 빛 셋. 켜질 때 빠르고 꺼질 때 천천히. 화면 전체를 번쩍이지 않고, 카드의 그림과 숫자에는 닿지 않는다 */
const lights = [0, 1, 2].map(() => ({ at: new T3.Vector4(0, 0, 1, 0), c: new T3.Color(), t: 9, d: 1, k: 0 }));
V.gleam = (p, color, k = 1, rad = 2.6, d = .7) => { const l = lights.reduce((a, b) => a.t / a.d > b.t / b.d ? a : b); l.at.set(p.x, p.z, rad, 0); l.c.set(color); const m = Math.max(l.c.r, l.c.g, l.c.b, .01); l.c.multiplyScalar(1 / m); l.t = 0; l.d = d; l.k = Math.min(1.5, k) * V.calm(); V.wake(d); };
V.burst = (p, n = 16, color = '#cfcabb', pow = 3, size = 1) => { for (let i = 0; i < n; i++) { if (chips.length >= N) chips.shift(); const a = Math.random() * 6.28, e = Math.random(), v = pow * (.35 + Math.random()); chips.push({ p: v3(p.x, p.y + .1, p.z), v: v3(Math.cos(a) * v * (1 - e * .5), 1 + e * v, Math.sin(a) * v * (1 - e * .5)), r: Math.random() * 6, w: 6 + Math.random() * 12, l: 0, m: .7 + Math.random() * .6, s: size * (.45 + Math.random()), c: color }); } };
const fxMesh = (geo, m, p) => { const k = new T3.Mesh(geo, m); k.position.copy(p); k.renderOrder = 20; V.battle.add(k); return k; };
/** 색면 조각. 모양 0 흙덩이, 1 불티, 2 꽃잎, 3 세모 파편, 4 잎. 번짐 없이 두 면으로 접힌 단색 조각이고, 옅어지는 대신 작아지며 사라진다. 움직임은 전부 GPU에서 계산한다. */
const PN = 2600; let pts, pi = 0;
const initPts = () => {
  const g = new T3.BufferGeometry(); for (const [n, k] of [['position', 3], ['aV', 3], ['aT', 4], ['aC', 4], ['aK', 4]]) g.setAttribute(n, new T3.BufferAttribute(new Float32Array(PN * k), k).setUsage(T3.DynamicDrawUsage));
  const m = new T3.ShaderMaterial({ transparent: true, depthWrite: false, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneMinusSrcAlphaFactor, uniforms: { uT: { value: 0 }, uPx: { value: 1 }, uFloor: { value: .03 } },
    vertexShader: `uniform float uT,uPx,uFloor; attribute vec3 aV; attribute vec4 aT,aC,aK; varying vec4 vC; varying float vK,vR; void main(){ float t=uT-aT.x,l=t/aT.y; if(t<0.||l>1.){ gl_Position=vec4(9.,9.,9.,1.); gl_PointSize=0.; return; }
      float dr=aK.z; vec3 p=position+aV*(1.-exp(-dr*t))/dr; p.y+=aK.y*t*t*.5; float q=aT.w*7.; p.xz+=vec2(sin(t*2.6+q),cos(t*2.1+q))*aK.w*t; p.y=max(p.y,uFloor); vec4 v=viewMatrix*modelMatrix*vec4(p,1.); gl_Position=projectionMatrix*v;
      float f=smoothstep(0.,.1,l)*(1.-smoothstep(.5,1.,l)); gl_PointSize=min(90.,aT.z*(.12+.88*f)*uPx*projectionMatrix[1][1]/-v.z); vC=aC; vK=aK.x; vR=aT.w*6.28+t*(aT.w-.5)*7.; }`,
    fragmentShader: `varying vec4 vC; varying float vK,vR; void main(){ vec2 p=gl_PointCoord*2.-1.; float c=cos(vR),s=sin(vR); vec2 q=mat2(c,-s,s,c)*p; q.x/=max(.38,abs(cos(vR*1.7))); vec2 b=abs(q); float d;
      if(vK<.5) d=max(b.x*.86+b.y*.5,b.y)-.6; else if(vK<1.5) d=b.x*1.7+b.y-.82; else if(vK<2.5) d=b.x*1.5+(q.y>.25?(q.y-.25)*1.6:(.25-q.y)*.85)-.9; else if(vK<3.5) d=max(b.x*.866+q.y*.5,-q.y)-.44; else d=b.x*2.5+b.y-.9;
      float e=max(fwidth(d),1e-4), a=smoothstep(e*.6,-e*.6,d); if(a<.02) discard; vec3 col=vC.rgb*(q.x+q.y*.18<0.?.68:1.); gl_FragColor=vec4(col*a,a);
      #include <colorspace_fragment>
    }` });
  pts = new T3.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 24; scene.add(pts);
};
const KIND = { u: 3, p: 1, a: 1, b: 3, f: 2, h: 2, c: 4 }, cc = {}; const col = c => cc[c] ??= new T3.Color(c);
/** o: {kind,color(배열),n,pow,up,life,size,grav,drag,sway,r(시작 반경),rim(둘레에서만),swirl} */
V.spark = (p, o) => {
  const A = pts.geometry.attributes, n = Math.round((o.n || 20) * V.calm()), cs = [].concat(o.color || '#fff');
  for (let i = 0; i < n; i++) {
    const k = pi = (pi + 1) % PN, a = Math.random() * 6.283, u = Math.random(), v = (o.pow ?? 2) * (.35 + .75 * Math.random()), r = (o.r || 0) * (o.rim ? .92 + .16 * Math.random() : Math.sqrt(Math.random())), /* rim: 카드 그림 위가 아니라 둘레에서 인다 */ c = col(cs[Math.random() * cs.length | 0]), sw = o.swirl || 0;
    A.position.setXYZ(k, p.x + Math.cos(a) * r, p.y + (o.h || 0) * Math.random(), p.z + Math.sin(a) * r);
    A.aV.setXYZ(k, (o.flow || 0) * (.7 + .6 * u) + Math.cos(a) * v * (1 - u * .4) - Math.sin(a) * sw, (o.up ?? 1.5) * (.3 + u), Math.sin(a) * v * (1 - u * .4) + Math.cos(a) * sw);
    A.aT.setXYZW(k, time + Math.random() * (o.spread || 0), (o.life || .8) * (.6 + .6 * Math.random()), (o.size || .2) * (.6 + .8 * Math.random()), Math.random()); A.aC.setXYZW(k, c.r, c.g, c.b, 1); A.aK.setXYZW(k, o.kind || 0, o.grav ?? -2, o.drag ?? 2.4, o.sway || 0);
  }
  for (const x of Object.values(A)) { const a = pi - n + 1; x.clearUpdateRanges(); if (a >= 0 && !x.dirty) x.addUpdateRange(a * x.itemSize, n * x.itemSize); x.dirty = true; x.needsUpdate = true; x.onUpload(() => { x.dirty = false; }); }
};
/** 세력 고유의 조각을 뿌린다: 불티, 파편, 꽃잎, 잎 */
V.motes = (p, nat, n = 26, o = {}) => V.spark(p, { kind: KIND[nat] ?? 0, color: Relief.MAT[nat].fx, n, size: nat === 'f' || nat === 'h' ? .2 : nat === 'c' ? .22 : .16, sway: nat === 'a' ? .1 : .3, grav: nat === 'a' ? .6 : -1.1, life: 1.1, ...o });
V.calm = () => (tune.fx ?? 1) * (CALM.matches ? .4 : 1);
V.dust = (p, s = 1) => V.spark(v3(p.x, .08, p.z), { kind: 0, color: '#5c5244', n: 10, pow: 2.6 * s, up: .25, size: .22 * s, life: .5, grav: 0, r: .75 });
/** 바닥에 놓이는 여덟모 색판. 겹마다 차례로 벌어지고 안쪽부터 비어 사라진다. 투명도나 번짐은 쓰지 않는다 */
const plates = (p, cols, size, dur, { gap = .2, open = .12 } = {}) => {
  const L = [0, 1, 2].map(i => new T3.Color(cols[Math.min(i, cols.length - 1)])), m = new T3.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uT: { value: 0 }, uN: { value: cols.length }, uG: { value: gap }, uO: { value: open }, a: { value: L[0] }, b: { value: L[1] }, c: { value: L[2] } }, vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uT,uN,uG,uO; uniform vec3 a,b,c; varying vec2 v; void main(){ vec2 q=abs(v); float g=(q.x+q.y)*.7071, r=max(max(q.x,q.y),g), e=max(fwidth(r),1e-5), A=0.; vec3 k=vec3(0.);
      float lit=(r==g?(v.x*v.y<0.?(v.y>0.?1.:.72):.84):q.x>q.y?(v.x<0.?.94:.76):(v.y>0.?1.:.7));
      for(int i=0;i<3;i++){ float f=float(i); if(f>=uN) break; float t=clamp((uT-f*.07)/.72,0.,1.), R=(.98-f*uG)*(1.-pow(1.-t,3.)), I=uO<0.?R*mix(-uO,1.,t*t):R*smoothstep(uO,1.,t), l=smoothstep(e,-e,max(r-R,I-r)); k=mix(k,(i==0?a:i==1?b:c)*(i==2?1.:lit),l); A=mix(A,1.,l); }
      if(A<.01) discard; gl_FragColor=vec4(k,A);
      #include <colorspace_fragment>
    }` });
  const k = fxMesh(V._sq ??= new T3.PlaneGeometry(1, 1), m, v3(p.x, Math.max(.03, p.y), p.z)); k.rotation.x = -Math.PI / 2; k.scale.setScalar(size); return { k, end: tween(dur, t => { m.uniforms.uT.value = t; }, ease.lin).then(() => { k.removeFromParent(); m.dispose(); }) };
};
/** 부딪친 자리에서 한 겹이 벌어진다 */
V.ring = (p, color = '#ffe9c4', size = 2.2, dur = .42) => plates(v3(p.x, Math.max(.08, p.y), p.z), [color], size * 1.8, dur * 1.2, { open: -.84 }).end; /* 처음부터 가는 띠라 카드를 덮지 않는다 */
/** 세력 빛깔 세 겹. 카드가 놓이거나 주문이 풀릴 때 카드 밑에 깔린다 */
V.seal = (p, nat, size = 2.6, dur = .9) => { const M = Relief.MAT[nat], r = plates(v3(p.x, .03, p.z), [M.deep, M.enamel, M.fx[0]], size * 1.15, dur); r.k.renderOrder = -4; V.gleam(p, M.fx[0], 1.2, size * 1.25, dur * 1.3); return r.end; };
const ribbon = (color, n) => { const P = new Float32Array(n * 6), g = new T3.BufferGeometry(), I = []; g.setAttribute('position', new T3.BufferAttribute(P, 3)); for (let i = 0; i < n - 1; i++) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } g.setIndex(I); const m = new T3.MeshBasicMaterial({ color, side: T3.DoubleSide, transparent: true, depthTest: false, toneMapped: false }), k = fxMesh(g, m, v3()); k.frustumCulled = false; k.renderOrder = 26; return { P, m, up: () => g.attributes.position.needsUpdate = true, end: () => { k.removeFromParent(); g.dispose(); m.dispose(); } }; };
/** 주문이 날아가는 꼬리. 지나간 자리에 세력 입자를 흘린다. */
V.streak = (a, b, nat, { dur = .34, arc = 1.1, w = .13 } = {}) => {
  const n = 18, f = Relief.MAT[nat].fx, out = ribbon(f[2], n), r = ribbon(f[1], n), dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; let last = 0;
  const at = t => { const p = a.clone().lerp(b, t); p.y += Math.sin(t * Math.PI) * arc; return p; };
  return tween(dur, t => { for (const [q, k] of [[r, 1], [out, 2.3]]) { for (let i = 0; i < n; i++) { const u = Math.max(0, t - (1 - i / (n - 1)) * .45), p = at(u), s = w * k * (i / (n - 1)) ** 1.3; q.P.set([p.x - dz / l * s, p.y, p.z + dx / l * s, p.x + dz / l * s, p.y, p.z - dx / l * s], i * 6); } q.up(); } if (t - last > .12) { last = t; V.motes(at(t), nat, 5, { pow: .7, up: .4, life: .7, size: .16 }); } }, ease.io).then(() => { r.end(); out.end(); });
};
/** 번개. 한 번 내리꽂히고 부드럽게 옅어진다(깜박이지 않는다). */
V.bolt = (a, b, nat = 'b', dur = .5) => {
  const f = Relief.MAT[nat].fx, n = 13, mk = (k, j) => { const r = ribbon(k ? f[1] : f[0], n); for (let i = 0; i < n; i++) { const t = i / (n - 1), p = a.clone().lerp(b, t), o = Math.sin(t * Math.PI); p.x += j[i][0] * o; p.z += j[i][1] * o; const w = (k ? .04 : .13) * (1.2 - t * .5); r.P.set([p.x - w, p.y, p.z, p.x + w, p.y, p.z], i * 6); } r.up(); return r; };
  const R = []; for (let q = 0; q < 2; q++) { const j = [...Array(n)].map(() => [(Math.random() - .5) * .7, (Math.random() - .5) * .5]); R.push([mk(0, j), .4 / (q + 1)], [mk(1, j), 1 / (q + 1)]); }
  V.gleam(b, f[1], 1.4, 3, dur * 1.5); return tween(dur, t => R.forEach(([r, o]) => r.m.opacity = o * (1 - t) ** 1.6), ease.lin).then(() => R.forEach(([r]) => r.end()));
};
/** 면마다 단색인 도형. L: [빛깔 배수, x, y, z, x, y, z, x, y, z] */
const facets = L => { const P = [], K = []; for (const [k, ...q] of L) { P.push(...q); for (let i = 0; i < 9; i++) K.push(k); } const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new T3.BufferAttribute(new Float32Array(K), 3)); return g; };
const flat = color => new T3.MeshBasicMaterial({ color, vertexColors: true, side: T3.DoubleSide, toneMapped: false });
/** 베기: 날 두 면이 한 번 지나가고, 얇아지며 사라진다 */
V.slash = (p, rot = .7, nat = 'a', size = 1.5) => { const g = V._sl ??= (() => { const o = [[-1.15, -.3], [-.5, .16], [.3, .24], [1.2, -.12]], n = [[-1.15, -.3], [-.42, .02], [.28, .08], [1.2, -.12]], L = []; for (let i = 0; i < 3; i++) L.push([1, ...o[i], 0, ...o[i + 1], 0, ...n[i + 1], 0], [.7, ...o[i], 0, ...n[i + 1], 0, ...n[i], 0]); return facets(L); })(), m = flat(Relief.MAT[nat].fx[1]); m.depthTest = false; const k = fxMesh(g, m, v3(p.x, .5, p.z)); k.rotation.set(-Math.PI / 2, 0, rot); return tween(.3, t => { k.rotation.z = rot + .8 - t * 1.3; k.scale.set(size * (.75 + t * .4), size * 1.2 * (1 - t) ** .8 + .001, 1); }).then(() => { k.removeFromParent(); m.dispose(); }); };
/** 막기: 카드 둘레에 방패판 여덟 장이 섰다가 접힌다. 카드의 그림과 숫자는 가리지 않는다 */
V.dome = (p, nat = 'c') => { V.gleam(p, Relief.MAT[nat].fx[0], .8, 2, .8); const M = Relief.MAT[nat], g = V._dm ??= (() => { const w = .66, h = .92, c = .2, o = [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]], T = [.72, .62, .7, .92, 1, .9, 1.05, .86], L = []; o.forEach((a, i) => { const b = o[(i + 1) % 8], u = [a[0] * 1.14, a[1] * 1.1], v = [b[0] * 1.14, b[1] * 1.1], k = T[i]; L.push([k, a[0], 0, a[1], b[0], 0, b[1], v[0], .34, v[1]], [k, a[0], 0, a[1], v[0], .34, v[1], u[0], .34, u[1]]); const U = [a[0] * 1.24, a[1] * 1.17], W = [b[0] * 1.24, b[1] * 1.17]; L.push([1.25, ...[u[0], .34, u[1]], ...[v[0], .34, v[1]], ...[W[0], .34, W[1]]], [1.25, u[0], .34, u[1], W[0], .34, W[1], U[0], .34, U[1]]); }); return facets(L); })(), m = flat(M.fx[0]), k = fxMesh(g, m, v3(p.x, .01, p.z)); return tween(.8, t => { const u = Math.min(1, t * 5), d = Math.max(0, (t - .7) / .3); k.scale.set(1.3 - .3 * ease.out(u), Math.max(.001, ease.out(u) * (1 - d)), 1.3 - .3 * ease.out(u)).multiplyScalar(R.size[0]); k.scale.z *= .8; }, ease.lin).then(() => { k.removeFromParent(); m.dispose(); }); };
/** 분위기. 배경을 잠깐 낮춰 주인공이 보이게 한다. 0 평소, 1 어둡게 */
const mood = { dim: 0, to: 0, dusk: 0, dto: 0 }, NOON = new T3.Color('#fff3e2'), DUSK = new T3.Color('#ffd8a4');
V.dim = k => mood.to = k; V.dusk = k => mood.dto = k ? 1 : 0;
V.shake = k => { if (!CALM.matches) shake = Math.max(shake, Math.min(.09, k * tune.shake * V.calm())); };

/* ---------- 화살표 ---------- */
/** 판 위에 눕는 각진 띠. 꺾이는 곳은 모서리를 비스듬히 자르고, 끝의 모양으로 뜻을 가른다: spear 날 선 촉(공격, 고르기), bar 가로막는 판(수비) */
class Arrow {
  constructor(color, kind = 'spear') { this.color = color; this.kind = kind; const c = new T3.Color(color), g = this.g = new T3.BufferGeometry(); this.lit = c.toArray(); this.shade = c.clone().multiplyScalar(.6).toArray(); this.root = new T3.Mesh(g, new T3.MeshBasicMaterial({ vertexColors: true, side: T3.DoubleSide, depthWrite: false, transparent: true, toneMapped: false })); this.root.renderOrder = 29; this.root.frustumCulled = false; V.battle.add(this.root); }
  /** 띠를 따라 t(0~1) 자리의 점 */
  at(t) { const L = this.way, D = L.map((p, i) => i ? p.distanceTo(L[i - 1]) : 0); let d = t * D.reduce((a, b) => a + b, 0); for (let i = 1; i < L.length; i++) { if (d <= D[i] || i === L.length - 1) return L[i - 1].clone().lerp(L[i], D[i] ? Math.min(1, d / D[i]) : 1); d -= D[i]; } }
  set(a, b, via = []) {
    this.a = a.clone(); this.b = b.clone(); const raw = [a, ...via, b], way = [raw[0].clone()]; for (let i = 1; i < raw.length - 1; i++) { const p = raw[i], u = raw[i - 1].clone().sub(p), w = raw[i + 1].clone().sub(p), c = Math.min(.16, u.length() * .45, w.length() * .45); way.push(p.clone().addScaledVector(u.normalize(), c), p.clone().addScaledVector(w.normalize(), c)); } way.push(raw.at(-1).clone()); this.way = way;
    const pos = [], col = [], tri = (A, B, C, k) => { for (const p of [A, B, C]) { pos.push(p.x, p.y, p.z); col.push(...k); } }, n = way.length, H = this.kind === 'bar' ? .07 : .3, last = way[n - 1].clone().sub(way[n - 2]), len = last.length() || 1; last.divideScalar(len);
    const ribbon = (w, y, k, cut) => { const P = way.map(p => p.clone()); P[n - 1].addScaledVector(last, -Math.min(cut, len * .9)); const N = P.map((p, i) => { const d0 = i ? p.clone().sub(P[i - 1]).normalize() : null, d1 = i < n - 1 ? P[i + 1].clone().sub(p).normalize() : null, d = (d0 && d1 ? d0.clone().add(d1) : d0 || d1).normalize(), m = d0 && d1 ? 1 / Math.max(.6, d.dot(d1)) : 1; return v3(-d.z, 0, d.x).multiplyScalar(w * m); }); for (let i = 0; i < n - 1; i++) { const q = [P[i].clone().add(N[i]), P[i].clone().sub(N[i]), P[i + 1].clone().sub(N[i + 1]), P[i + 1].clone().add(N[i + 1])]; for (const p of q) p.y += y; tri(q[0], q[1], q[2], k); tri(q[0], q[2], q[3], k); } };
    const side = v3(-last.z, 0, last.x), tip = way[n - 1], dark = [.006, .008, .014], at = (f, s, y) => tip.clone().addScaledVector(last, f).addScaledVector(side, s).setY(tip.y + y);
    ribbon(.085, 0, dark, H * .8); if (this.kind === 'bar') { tri(at(.05, -.4, .001), at(.05, .4, .001), at(-.13, .4, .001), dark); tri(at(.05, -.4, .001), at(-.13, .4, .001), at(-.13, -.4, .001), dark); } else tri(at(.07, 0, .001), at(-H - .05, .27, .001), at(-H - .05, -.27, .001), dark);
    ribbon(.045, .004, this.lit, H * .8); if (this.kind === 'bar') { tri(at(.01, -.36, .006), at(.01, .36, .006), at(-.045, .36, .006), this.lit); tri(at(.01, -.36, .006), at(-.045, .36, .006), at(-.045, -.36, .006), this.lit); tri(at(-.045, -.36, .006), at(-.045, .36, .006), at(-.09, .36, .006), this.shade); tri(at(-.045, -.36, .006), at(-.09, .36, .006), at(-.09, -.36, .006), this.shade); } else { tri(at(0, 0, .006), at(-H, .2, .006), at(-H * .86, 0, .006), this.lit); tri(at(0, 0, .006), at(-H * .86, 0, .006), at(-H, -.2, .006), this.shade); }
    this.g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); this.g.setAttribute('color', new T3.Float32BufferAttribute(col, 3)); return this;
  }
  shatter() { if (this.a) for (let i = 1; i <= 9; i++) V.burst(this.at(i / 9), 4, this.color, 1.8, .8); this.remove(); }
  remove() { this.root.removeFromParent(); this.g.dispose(); this.root.material.dispose(); }
}
V.arrow = (c, kind) => new Arrow(c, kind);

/* ---------- 카메라 ---------- */
const base = v3(), look = v3(); let ratio = 1;
/** 그릴 픽셀 수. 화면 배율을 따르되 600만 픽셀을 넘지 않고, 기기가 느리면 한 단계씩 낮춘다. */
const quality = () => { const n = innerWidth * innerHeight; return CHEAP ? 1 : Math.max(Math.min(1, devicePixelRatio), Math.min(devicePixelRatio, 3, Math.sqrt(6e6 / n)) * ratio); };
const fit = V.fit = () => {
  const w = innerWidth, h = innerHeight; ren.setPixelRatio(quality()); ren.setSize(w, h); cam.aspect = w / h; look.set(0, 0, 0);
  if (stage === 'battle') {
    const a = w / h, y = Math.min(Math.max(PIC.t - PIC.b, .862 / a), 2 * PIC.x / a, Math.max(.525, .98 / a)), x = y * a / 2, lo = Math.max(PIC.b - Math.max(0, y - PIC.t + PIC.b) * .7, -.191 - (y - .336) * .79), n = cam.near; /* 네 줄이 차지하는 높이는 .336. 남는 자리의 여덟을 아래 손패에, 둘을 위에 준다 */
    cam.position.copy(EYE); cam.rotation.set(-DOWN, 0, 0); cam.projectionMatrix.makePerspective(-x * n, x * n, (lo + y) * n, lo * n, n, cam.far); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  } else { cam.fov = 26; cam.position.set(0, 0, 14); cam.lookAt(look); cam.updateProjectionMatrix(); }
  V.wash.material.uniforms.uR.value.set(w, h);
  base.copy(cam.position); cam.updateMatrixWorld(); if (stage === 'battle') layBattle(); moved = true; V.wake(); V.onfit?.();
};
/** 화면 좌표(-1..1)를 카메라 앞 depth 거리의 월드 위치로 */
V.screen = (x, y, depth) => { const e = cam.projectionMatrix.elements; return cam.localToWorld(v3((x + e[8]) * depth / e[0], (y + e[9]) * depth / e[5], -depth)); };
V.depth = () => cam.position.distanceTo(v3());
V.px = depth => cam.projectionMatrix.elements[5] / depth * innerHeight / 2; // 월드 1칸이 몇 픽셀인지
V.project = p => { const q = p.clone().project(cam); return { x: (q.x + 1) / 2 * innerWidth, y: (1 - q.y) / 2 * innerHeight }; };
const ray = new T3.Raycaster(), gp = new T3.Plane(v3(0, 1, 0), -.2), aim = (x, y) => ray.setFromCamera(new T3.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam);
V.ground = (x, y) => { aim(x, y); return ray.ray.intersectPlane(gp, v3()) || v3(); }; V.groundAt = ground;
V.hit = (x, y, objs) => { aim(x, y); return ray.intersectObjects(objs, false)[0]?.object; };
V.camQ = () => cam.quaternion.clone();
/** 카메라를 마주 본 채 rz만큼 기울인 자세 */
V.faceQ = (rz = 0) => cam.quaternion.clone().multiply(new T3.Quaternion().setFromAxisAngle(v3(0, 0, 1), rz));
V.lieQ = () => new T3.Quaternion().setFromEuler(new T3.Euler(-Math.PI / 2, 0, 0));
let sunI = 640, spot = null, moteT = 0; const LAMP = { sun: [-.5, .8, .4], light: '#fff3e2', sky: '#dfe6ee', k: 1 };
/** 전장을 바꾼다. 색면으로 지은 판과 풍경, 빛깔, 떠다니는 것이 함께 바뀐다. */
const texOf = im => { const t = new T3.Texture(im); t.colorSpace = T3.NoColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.needsUpdate = true; return t; };
const swap = (u, t) => { if (u.value !== blank) u.value.dispose(); u.value = t; };
V.setArena = async id => { spot = Arena.LIST[id]; if (V.arena?.id !== id) { V.arena = { id }; const im = await Arena.image(id, 'board'), mk = await Arena.image(id, 'mask').catch(() => null); if (V.arena.id !== id) return; const u = V.back.material.uniforms; swap(u.uT, texOf(im)); swap(u.uM, mk ? texOf(mk) : blank); } lamp(); moved = true; };
/** 풍경 그림은 메뉴를 오가는 동안 다시 쓰고, 셋이 넘으면 가장 오래 안 쓴 것을 버린다 */
const vistas = new Map(), vista = id => { let t = vistas.get(id); if (t) { vistas.delete(id); vistas.set(id, t); return t; } t = Arena.image(id, 'vista').then(texOf); t.catch(() => vistas.delete(id)); vistas.set(id, t); if (vistas.size > 4) { const [k, old] = vistas.entries().next().value; vistas.delete(k); old.then(x => { const u = V.wash.material.uniforms; if (![u.uA, u.uO, u.uB].some(q => q.value === x)) x.dispose(); }, () => {}); } return t; };
let wid = 0; const LOOK = { lobby: [0, 0, 0], duel: [.1, 0, 0], tray: [.6, 3.2, 1], detail: [.56, 3.4, 0] };
/** 메뉴 바탕. a 내 덱의 전장, b 상대 덱의 전장. x는 글 자리의 오른쪽 끝, split은 두 풍경이 갈리는 곳(화면 픽셀) */
V.setWash = async ({ a, b, x = 0, split = 1e5, look = stage }, now) => {
  const u = V.wash.material.uniforms, me = ++wid; V.mote = Arena.LIST[a]; u.uX.value.set(x, split); const D = new T3.Vector3(...(LOOK[look] || LOOK.tray)), D0 = u.uD.value.clone(); if (now) u.uD.value.copy(D); else tween(.35, t => { if (me === wid) u.uD.value.lerpVectors(D0, D, t); }, ease.io); moved = true;
  if (V.view !== a) { V.view = a; const t = await vista(a).catch(() => null); if (!t || V.view !== a) return; if (u.uA.value !== t) { u.uO.value = u.uA.value; u.uA.value = t; u.uF.value = 0; const k = V.view; tween(.55, q => { if (V.view === k) u.uF.value = q; }, ease.io); } }
  if (b && V.viewB !== b) { V.viewB = b; const t = await vista(b).catch(() => null); if (!t || V.viewB !== b) return; u.uB.value = t; u.uG.value = 0; tween(.4, q => { u.uG.value = q; }, ease.io); } moved = true;
};
const lamp = () => { const a = stage === 'battle' && spot || LAMP; sun.position.set(...(stage === 'battle' ? Arena.SUN : a.sun)).normalize().multiplyScalar(17); if (stage !== 'battle') sun.position.set(-3.6, 7.5, 14.5); NOON.set(a.light); V.hemi.color.set(a.sky); sunI = 560 * a.k; hemiI = 1.5 * a.k; }; let hemiI = 1.5;
V.setStage = s => { V.wake(); stage = s; pts.material.uniforms.uFloor.value = s === 'battle' ? .03 : -99; V.battle.visible = s === 'battle'; V.lobby.visible = V.tray.visible = s !== 'battle'; V.wash.visible = V.felt.visible = s !== 'battle'; document.body.classList.toggle('battle', s === 'battle'); if (s === 'battle') FOG.value.set('#000'); mood.dim = mood.to = 0; if (s !== 'battle') mood.dusk = mood.dto = 0; lamp(); fit(); };
/** 뒤를 가리는 막. 카드 상세를 볼 때 쓴다. */
V.veil = (k, z = -6.2) => { if (!V._vl) { V._vl = new T3.Mesh(new T3.PlaneGeometry(60, 60), new T3.MeshBasicMaterial({ color: '#0d1722', transparent: true, opacity: 0, toneMapped: false, depthWrite: false })); V._vl.renderOrder = 60; cam.add(V._vl); } V._vl.position.z = z; const m = V._vl.material, o = m.opacity; tween(.2 * tune.speed, t => { m.opacity = o + (k - o) * t; V._vl.visible = m.opacity > .01; }); };
/** 2초 평균이 45프레임을 밑돌면 그리는 픽셀을 줄인다 */
V.lull = 60; let rest = 0, slow = 0, frames = 0; const pace = dt => { if (CHEAP || V.manual || document.hidden || stage !== 'battle' && awake < 0) return; frames++; slow += dt; if (slow < 2) return; const f = frames / slow; slow = frames = 0; if (f < 45 && ratio > .55) { ratio *= .85; fit(); if (stage === 'battle') globalThis.Battle?.relayout(); } }; V.fps = () => ratio;
V.frame = dt => { paintSome();
  time += dt; const d2 = dt * tune.speed; for (const w of [...tweens]) { w.t += d2; const k = Math.min(1, w.t / w.dur); w.fn(w.e(k)); if (k >= 1) { tweens.delete(w); w.ok(); } }
  if (stage === 'battle') { const A = seats.st.array, T = seats.to, f = 1 - Math.exp(-dt * 14); let d = false; for (let i = 0; i < A.length; i++) { const x = T[i] - A[i]; if (Math.abs(x) > .002) { A[i] += x * f; d = true; } } if (d) seats.st.needsUpdate = true; }
  for (const c of V.cards) c.tick(dt); if (stage === 'battle' && spot && !CALM.matches && (moteT += dt * spot.mote[3] * V.calm()) > 1) { moteT = 0; const [k, c, z, , v] = spot.mote; V.spark(v3((Math.random() - .5) * 16, .4 + Math.random() * 2, -4.5 + Math.random() * 7), { kind: k, color: c, n: 1 / Math.max(.4, V.calm()), size: z, life: 6, pow: .5, up: v * 1.4, grav: v * .06, drag: .12, sway: .16 }); }
  /* 로비와 대전 준비에도 그 전장의 잎과 꽃잎이 떠다닌다 */ if ((stage === 'lobby' || stage === 'duel') && V.mote && !CALM.matches && (moteT += dt * V.mote.mote[3] * V.calm() * .8) > 1) { moteT = 0; const [k, c, z, , v] = V.mote.mote; V.spark(V.screen(Math.random() * 2.2 - .9, v < 0 ? 1.05 : Math.random() * 1.6 - 1, 8.5 + Math.random() * 5), { kind: k, color: c, n: 1 / Math.max(.4, V.calm()), size: z * .8, life: 8, pow: .3, up: v * 1.2, grav: v * .05, drag: .1, sway: .16 }); }
  for (const l of lights) if (l.t < l.d) { l.t += d2; const x = Math.min(1, l.t / l.d); l.at.w = l.k * Math.min(1, x / .14) * (1 - x) ** 1.7; }
  for (const g of V.gems) { const u = g.userData; u.pulse *= Math.exp(-dt * 5); u.m.uniforms.uK.value = .62 + .38 * u.life + u.pulse * .8; u.aim.visible = !!u.hot; u.spin.scale.setScalar(1 + u.pulse * .08); }
  mood.dim += (mood.to - mood.dim) * (1 - Math.exp(-dt * 7)); mood.dusk += (mood.dto - mood.dusk) * (1 - Math.exp(-dt * 1.2)); sun.color.copy(NOON).lerp(DUSK, mood.dusk * .35); sun.intensity = sunI * (1 - mood.dim * .24) * (1 - mood.dusk * .12); V.hemi.intensity = hemiI * (1 - mood.dim * .2); V.back.material.uniforms.uK.value = (1 - mood.dim * .5) * (1 - mood.dusk * .06); V.back.material.uniforms.uS.value = V.wash.material.uniforms.uS.value = CALM.matches ? 0 : time; pts.material.uniforms.uT.value = time; pts.material.uniforms.uPx.value = ren.domElement.height / 2;
  if (chips.length || inst.userData.live) { inst.userData.live = chips.length; let i = 0; for (let k = chips.length - 1; k >= 0; k--) { const c = chips[k]; c.l += dt; if (c.l > c.m) { chips.splice(k, 1); continue; } c.v.y -= 13 * dt; c.p.addScaledVector(c.v, dt); if (c.p.y < .04) { c.p.y = .04; c.v.y *= -.35; c.v.x *= .6; c.v.z *= .6; c.w *= .5; } c.r += c.w * dt; O.position.copy(c.p); O.rotation.set(c.r, c.r * .7, c.r * .3); O.scale.setScalar(c.s * Math.min(1, (c.m - c.l) * 5)); O.updateMatrix(); inst.setMatrixAt(i, O.matrix); inst.setColorAt(i++, C.set(c.c)); } inst.count = Math.max(1, i); if (!i) { O.scale.setScalar(0); O.updateMatrix(); inst.setMatrixAt(0, O.matrix); } inst.instanceMatrix.needsUpdate = inst.instanceColor.needsUpdate = true; }
  shake *= Math.exp(-dt * 10); cam.position.copy(base); if (stage === 'battle' && shake > .003) { cam.position.x += (Math.sin(time * 71) + Math.sin(time * 43 + 2)) * .25 * shake; cam.position.y += (Math.sin(time * 59 + 1) + Math.sin(time * 37 + 4)) * .25 * shake; } /* 프레임마다 튀는 난수 대신 이어지는 물결로 흔든다. 폭은 그대로다 */
  if (moved || tweens.size || queue.size || chips.length) V.wake(.4); awake -= dt; if (stage !== 'battle' && !V.manual && awake < 0) { if (stage === 'tray' || CALM.matches || awake < -V.lull || (rest += dt) < .032) return; rest = 0; } /* 덱과 카드 화면은 가만히 있으면 그리지 않는다. 로비와 대전 준비는 풍경이 살아 있어 초당 서른 번만 그리다가, 손을 대지 않은 채 1분이 지나면 배터리를 아끼려고 쉰다 */
  if (moved || chips.length) { sun.shadow.needsUpdate = true; moved = false; } ren.render(scene, cam); pace(dt);
};
V.init = el => {
  ren = V.ren = new T3.WebGLRenderer({ canvas: el, antialias: !CHEAP, powerPreference: 'high-performance' }); ren.toneMapping = T3.NoToneMapping; ren.shadowMap.enabled = !CHEAP || Q.has('shadow'); ren.shadowMap.type = T3.PCFShadowMap;
  let last = performance.now(); scene = V.scene = new T3.Scene(); scene.background = new T3.Color('#14202e'); cam = V.cam = new T3.PerspectiveCamera(30, 1, .5, 90); scene.add(cam); build(); sun.shadow.autoUpdate = false; initFx(); V.setStage('lobby'); addEventListener('resize', fit); el.addEventListener('webglcontextlost', e => { e.preventDefault(); V.lost?.(true); }); el.addEventListener('webglcontextrestored', () => { moved = true; V.lost?.(false); }); document.addEventListener('visibilitychange', () => last = performance.now());
  for (const e of ['pointerdown', 'pointermove', 'pointerup', 'keydown', 'wheel', 'scroll', 'focus', 'visibilitychange']) addEventListener(e, () => V.wake(), { capture: true, passive: true });
  const loop = t => { requestAnimationFrame(loop); if (V.manual) return; const dt = Math.min(.05, Math.max(0, t - last) / 1000); last = t; V.frame(dt); V.ontick?.(dt); }; requestAnimationFrame(loop);
};
}
