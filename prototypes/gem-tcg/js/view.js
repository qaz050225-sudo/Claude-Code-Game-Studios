// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-27
// three.js 무대. 룰은 모르고, 탁자 위에 카드와 보석을 놓고 연출만 한다.
{
const V = globalThis.View = {}, T3 = THREE, Q = new URLSearchParams(location.search), CHEAP = Q.get('render') === 'cheap';
let ren, scene, cam, stage, shake = 0, time = 0, sun; const tweens = new Set(), v3 = (x, y, z) => new T3.Vector3(x, y, z);
const CALM = matchMedia('(prefers-reduced-motion: reduce)');
const ease = V.ease = { out: t => 1 - (1 - t) ** 4, in: t => t * t * t, io: t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, lin: t => t };
const tween = V.tween = (dur, fn, e = ease.out) => new Promise(ok => { if (dur <= 0) { fn(1); ok(); } else tweens.add({ t: 0, dur, fn, e, ok }); });
V.wait = s => tween(s, () => {});
/** 판 위 자리(월드 좌표). [나, 상대] 순서다. 네 줄이다: 가운데에서 마주 보는 유닛 다섯(z), 그 뒤에서 기다리는 영웅 둘씩(hz). 전장을 굽는 도구(tools/bake/bake.py의 R)가 같은 숫자로 받침과 칸을 깎으므로 여기를 바꾸면 다시 구워야 한다. 공격과 수비에 나선 카드는 step만큼 나오며 lift만큼 떠오른다 */
const LEN = 1 / Math.sin(50 * Math.PI / 180); // 50도로 내려다보면 길이가 0.77배로 보인다. 그만큼 늘여야 눕힌 카드도 5:7로 보인다
const R = V.R = { slots: 5, deck: 1.34, z: [1.08, -1.08], hz: [2.88, -2.88], cz: 0, step: .1, lift: .34, gap: 1.74, heroX: [-1.74, 1.74], size: [1.34, 1.34], half: .48, gemAt: [[-5.72, 2], [-5.72, -.98]], gemS: .5, gemUp: .6, dialX: 5.72, deckAt: [[5.7, 3.46], [-5.7, -3]] };
const slotAt = V.slotAt = (p, i) => v3((i - (R.slots - 1) / 2) * R.gap, .05, R.z[p]), heroAt = V.heroAt = (p, i) => v3(R.heroX[i ? 1 : 0], .06, R.hz[p]);
const inset = k => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(k)) || 0;
/** 판 위 자리가 화면 어디에 보이는지 적어 둔다. 글자와 단추, 손가락 판정이 이 값을 쓴다 */
const layBattle = () => {
  const W = innerWidth, H = innerHeight; R.left = H * .16 + inset('--sl'); R.right = Math.min(H * .3, W * .16) + inset('--sr'); R.mid = W / 2;
  const at = (x, y, z) => { const q = V.project(v3(x, y, z)); return [q.x, q.y]; }; R.dial = at(R.dialX, 0, R.cz); R.dialW = V.px(depthOf(v3(R.dialX, 0, R.cz))) * 2.3; R.dial[0] = Math.min(R.dial[0], W - R.dialW * .52 - inset('--sr'));
  R.gem = R.gemAt.map(([x, z]) => { const q = at(x, 0, z), r = V.px(depthOf(v3(x, .5, z))) * R.gemS; return [q[0], q[1] - r * .1, r]; });
  V.gems?.forEach((q, p) => { q.position.copy(ground(R.gem[p][0], R.gem[p][1] - R.gem[p][2] * .5, R.gemUp)); /* 떠 있어도 고리 한가운데 위로 보이는 자리 */ q.scale.setScalar(q.userData.s = R.gemS); }); if (V.dial) { V.dial.position.copy(ground(R.dial[0], R.dial[1], .1)); V.dial.scale.setScalar(R.dialW / 2 / V.px(depthOf(V.dial.position))); } R.top = at(0, 0, R.hz[1] - R.size[1] * R.half * LEN)[1] - 4;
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
const OFF4 = () => new T3.Vector4(0, 0, 0, 0);
const BOX = `float px1(vec2 p){ return max(length(vec2(dFdx(p.x),dFdy(p.x))),1e-5); } float box(vec2 p,float r){ vec2 q=abs(p)-vec2(.5,.7)+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }`;
const blank = (() => { const t = new T3.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; })();
/** 물러난 카드가 섞여 드는 색. 전투에서는 어두워지고 메뉴에서는 바탕색에 잠긴다 */
const FOG = V.fog = { value: new T3.Color('#000') };
const faceMat = (u, line) => new T3.ShaderMaterial({ transparent: true, uniforms: Object.assign(u, { uLab: { value: blank }, uFog: FOG, uLine: { value: new T3.Color(line) }, uGray: { value: 0 }, uFlash: { value: 0 }, uDis: { value: 0 }, uDim: { value: 0 }, uMk: { value: blank }, uKind: { value: 0 }, uSeed: { value: 0 }, uFT: Finish.time, uFoil: { value: 1 }, uShard: { value: 0 }, uBurn: { value: OFF4() }, uGo: { value: new T3.Vector3(0, .3, .34) }, uLit: Finish.face }),
  vertexShader: DEF + BENDV + Finish.VERT + 'varying vec2 v; void main(){ v=position.xy; vec4 w=modelMatrix*vec4(bend(ruin(position)),1.); vW=w.xyz; vX=mat3(modelMatrix)*vec3(1.,0.,0.); vY=mat3(modelMatrix)*vec3(0.,1.,0.); gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: `uniform sampler2D uLab; uniform vec3 uLine,uFog; uniform float uGray,uFlash,uDis,uDim; varying vec2 v; ${HASH}
  ${Finish.FRAG}
  void main(){ vec4 l=texture2D(uLab,v/vec2(1.,1.4)+.5,-1.); if(l.a<.01) discard;
    vec3 c=l.rgb/l.a; if(uKind>.5) c=foil(c,v); float g=dot(c,vec3(.3,.6,.1)); c=mix(c,vec3(g)*.42,uGray); c=mix(c,uFog,uDim); c=mix(c,vec3(1.,.95,.86),uFlash);
    ${Finish.RUIN}
    gl_FragColor=vec4(c,l.a);
    #include <colorspace_fragment>
  }` });

let moved = true, awake = 2; const O = new T3.Object3D(), C = new T3.Color();
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;
/* ---------- 카드 ---------- */
const plane = () => V._pl ??= new T3.PlaneGeometry(1, 1.4, 10, 14); // 가이드대로 10x14로 나눔
/** 옆면과 그림자를 맡는 얇은 판. 종류마다 윤곽이 다르고, 뒷면만 보이는 카드는 유닛 윤곽을 쓴다 */
const body = (type = 'unit', field = false) => (V._bt ??= {})[type + field] ??= (() => { const g = new T3.ExtrudeGeometry(new T3.Shape(Plate.rim(type, field).map(([x, y]) => new T3.Vector2((x - 500) * .00098, (700 - y) * .00098))), { depth: .026, bevelEnabled: false }); g.translate(0, 0, -.03); return g; })();
const bodyMat = (color, u) => { const m = new T3.MeshStandardMaterial({ color, metalness: 0, roughness: .95, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = DEF + BENDV + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=bend(transformed);'); }; m.customProgramCacheKey = () => 'body'; const cap = m.clone(); cap.onBeforeCompile = m.onBeforeCompile; cap.customProgramCacheKey = m.customProgramCacheKey; cap.colorWrite = cap.depthWrite = false; return [cap, m]; }; // 넓은 면은 그림자만 만든다. 보이는 면은 잘게 나눈 앞면과 뒷면이 맡는다
const backMat = (field = false) => { const k = field ? '_bf' : '_bk'; if (!V[k]) { V[k] = faceMat(deformU(), '#cb953f'); const c = Relief.canvas(512, 717); Plate.back(c, field); const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 4; t.premultiplyAlpha = true; V[k].uniforms.uLab.value = t; } return V[k]; };
/** 카드 윤곽까지 거리. 좌우가 같아서 오른쪽 반의 꼭짓점 아홉 개만 쓴다 */
const EDGE = 'float edge(vec2 p){ p.x=abs(p.x); float m=9.; bool on=false; for(int i=0;i<8;i++){ vec2 a=uP[i],b=uP[i+1],q=b-a,w=p-a; m=min(m,length(w-q*clamp(dot(w,q)/max(dot(q,q),1e-6),0.,1.))); if((a.y>p.y)!=(b.y>p.y)&&p.x<a.x+q.x*(p.y-a.y)/q.y) on=!on; } return on?-m:m; }';
const edgeOf = (type, field = false) => (V._ed ??= {})[type + field] ??= (() => { const P = Plate.rim(type, field).filter(([x]) => x <= 500).map(([x, y]) => new T3.Vector2((500 - x) / 1000, (700 - y) / 1000)); if (P[0].x) P.unshift(new T3.Vector2(0, P[0].y)); while (P.length < 9) P.push(P.at(-1).clone()); return P; })();
const UP = v3(), FWD = v3();
const maps = new Map(), mapOf = (id, o, w, q) => { q = id + q; let c = maps.get(q); if (c) maps.delete(q); else c = Plate.map(id, o, w); maps.set(q, c); if (maps.size > 32) maps.delete(maps.keys().next().value); return c; };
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
  paint() { queue.delete(this); if (this.tx) { Plate.label(this.cv, this.id, this.o); this.tx.needsUpdate = true; this.finish(); } }
  /** 가공을 맞춘다. 지도는 모양이 바뀔 때만 다시 뜬다 */
  finish() { const o = this.o, k = V.foil === false ? 0 : Finish.of(this.id, o); this.u.uKind.value = k; if (!k) return; const w = this.cv.width > 500 ? 512 : 256, q = [w, !!o.field, !!o.full, !!o.hand, o.full && o.small, !!o.evolved, o.hx].join(); if (q === this.mq) return; this.mq = q; const t = new T3.CanvasTexture(mapOf(this.id, o, w, q)); t.anisotropy = 4; t.colorSpace = T3.NoColorSpace; this.mk?.dispose(); this.u.uMk.value = this.mk = t; this.u.uSeed.value = [...this.id].reduce((a, c) => a * 31 + c.charCodeAt() & 1023, 7) / 97; this.u.uLit = this.mat.uniforms.uLit = o.field ? Finish.lie : Finish.face; }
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
  dispose() { this.gone = true; this.root.removeFromParent(); this.tx?.dispose(); this.mk?.dispose(); this.mat?.dispose(); this.body.material.forEach(m => m.dispose()); this.rim?.material.dispose(); }
}
/** 탁자 위의 덱 더미. 남은 장수만큼 쌓인다. 판에 놓인 카드와 모양도 크기도 같다 */
class Pile {
  constructor(p) { this.p = p; this.n = 0; this.root = new T3.Group(); if (p) this.root.rotation.y = Math.PI; const r = rng(31 + p); this.j = [...Array(70)].map(() => [(r() - .5) * .03, (r() - .5) * .03, (r() - .5) * .045]);
    this.st = new T3.InstancedMesh(body('unit', true), new T3.MeshStandardMaterial({ color: '#8a7f6a', roughness: .95 }), 70); this.st.castShadow = this.st.receiveShadow = true; this.st.frustumCulled = false; this.st.count = 0; this.top = new Card(null); this.top.bk.material = backMat(true); this.top.body.visible = false; this.root.add(this.st, this.top.root); V.battle.add(this.root); }
  seat() { const [x, z] = R.deckAt[this.p]; this.root.position.set(x, .02, z); this.s = R.deck; this.set(this.n); }
  h(n = this.n) { return n * .013; }
  set(n) { this.n = n = Math.max(0, Math.min(70, n)); const s = this.s || R.deck; this.st.count = n; for (let i = 0; i < n; i++) { const [x, z, r] = this.j[i]; O.position.set(x, this.h(i + 1), z); O.rotation.set(-Math.PI / 2, 0, r); O.scale.set(s, s * LEN, .42); O.updateMatrix(); this.st.setMatrixAt(i, O.matrix); } this.st.instanceMatrix.needsUpdate = true; const t = this.top.root; t.visible = n > 0; if (n) { const [x, z, r] = this.j[n - 1]; t.position.set(x, this.h() + .004, z); t.rotation.set(-Math.PI / 2, 0, r); t.scale.set(s, s * LEN, s); } }
  /** 맨 위 카드의 월드 위치 */
  tip() { const v = this.root.position.clone(); v.y = this.h() + .05; return v; }
}
/** 메뉴 화면을 t초 동안 다시 그리게 한다. 메뉴에서는 바뀌는 것이 없으면 같은 그림을 되풀이해 그리지 않는다 */
V.wake = (t = 1) => { awake = Math.max(awake, t); };
V.Card = Card; V.cards = new Set();
V.addCard = (id, o, g = V.battle) => { const c = new Card(id, o); g.add(c.root); V.cards.add(c); V.wake(); return c; };
V.removeCard = c => { V.wake(); V.cards.delete(c); queue.delete(c); c.dispose(); };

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
V.seats = (list, open) => { const T = seats.to; T.fill(0); for (const [p, kind, i, h, dz] of list) { const k = seats.key(p, kind, i); if (Math.abs(seats.dz[k] - dz) > .001) { seats.I.getMatrixAt(k, O.matrix); O.matrix.elements[14] += dz - seats.dz[k]; seats.dz[k] = dz; seats.I.setMatrixAt(k, O.matrix); seats.I.instanceMatrix.needsUpdate = true; } T[k * 3] = Math.max(0, 1 - Math.max(0, h - .05) * 1.6); } if (open) for (const i of open.free) { if (i < 0 && open.back == null) continue; const k = (i < 0 ? seats.key(open.p, 'hero', open.back) : seats.key(open.p, 'unit', i)) * 3; T[k + 1] = 1; if (i === open.at) T[k + 2] = 1; } };
const build = () => {
  sun = new T3.SpotLight('#fff8ea', 620, 0, .62, .4, 2); sun.position.set(-7, 13, 5); sun.target.position.set(0, 0, 0); sun.castShadow = !CHEAP || Q.has('shadow'); sun.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches ? 1024 : 1536); sun.shadow.camera.near = 5; sun.shadow.camera.far = 30; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.radius = 2; V.sun = sun; scene.add(sun, sun.target, V.hemi = new T3.HemisphereLight('#ffffff', '#cfe4f2', .9));
  const pic = new T3.PlaneGeometry(2 * PIC.x * FAR, (PIC.t - PIC.b) * FAR * 1.5); pic.translate(0, (PIC.t + PIC.b) / 2 * FAR, 0); { const q = pic.attributes.uv; for (let i = 0; i < 4; i++) q.setY(i, q.getY(i) * 1.5 - .25); } /* 태블릿처럼 네모난 화면에서는 그림 위아래 바깥까지 보인다. 거기는 먹빛으로 잦아든다 */ const back = V.back = new T3.Mesh(pic, new T3.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uT: { value: blank }, uM: { value: blank }, uK: { value: 1 }, uS: { value: 0 }, uL: { value: lights.map(l => l.at) }, uLc: { value: lights.map(l => l.c) } }, vertexShader: 'varying vec2 v; varying vec3 vd; void main(){ v=uv; vd=(modelMatrix*vec4(position,1.)).xyz-cameraPosition; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D uT,uM; uniform float uK,uS; uniform vec4 uL[3]; uniform vec3 uLc[3]; varying vec2 v; varying vec3 vd; void main(){ vec3 m=texture2D(uM,v).rgb;
      vec2 o=m.r*vec2(sin(v.y*190.+uS*1.7)+sin(v.y*83.-v.x*61.-uS*1.1),cos(v.x*150.+uS*1.3))*.0011+m.b*vec2(sin(uS*.9+v.x*17.+v.y*9.),.5*sin(uS*1.3+v.x*31.))*.0011; /* 물은 잘게, 잎과 천은 느리게 */
      vec3 c=texture2D(uT,v+o).rgb; float h=dot(floor(v*vec2(13.,7.)),vec2(1.7,2.9)), f=sin(uS*6.1+h)*.45+sin(uS*9.7+h*1.7)*.3+sin(uS*2.3+h)*.25; c*=1.+m.g*f*.13; c+=m.r*.05*max(0.,sin(v.x*140.+v.y*220.+uS*2.1)*sin(v.x*97.-uS*1.4));
      vec2 q=(v-vec2(.5,.56))*vec2(1.4,1.3); float s=sin(v.x*5.+v.y*3.+uS*.11)*.5+sin(v.x*2.3-v.y*4.1-uS*.07)*.5; c*=(1.-.34*smoothstep(.5,1.1,length(q)))*(1.-.09*smoothstep(-.1,.9,s)); /* 가장자리를 눌러 판으로 눈을 모으고, 구름 그늘이 천천히 지나간다 */ c=mix(c,vec3(.043,.075,.114),smoothstep(-.02,.07,abs(v.y-.5)-.5+.02)); c*=uK;
      vec2 g=cameraPosition.xz-vd.xz*cameraPosition.y/min(vd.y,-.01); for(int i=0;i<3;i++) if(uL[i].w>.002){ vec2 e=(g-uL[i].xy)/uL[i].z; float a=max(0.,1.-dot(e,e)); c+=c*uLc[i]*uL[i].w*a*a; } /* 주문과 타격의 빛이 판에 비친다. 바탕 재질에 곱해지므로 흰 얼룩이 되지 않는다 */ gl_FragColor=vec4(c,1.); }` })); back.position.set(0, 0, 0); back.rotation.x = -DOWN; back.renderOrder = -10; back.frustumCulled = false; back.onAfterRender = r => r.clearDepth(); /* 판과 풍경은 늘 맨 뒤다. 손패처럼 화면 가까이 선 것이 바닥에 잘리지 않는다 */
  const B = V.battle = new T3.Group(); scene.add(B); B.add(back); const sh = new T3.Mesh(new T3.PlaneGeometry(20, 14), V.shade = new T3.ShadowMaterial({ opacity: .42, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = .001; sh.receiveShadow = true; sh.renderOrder = -8; B.add(sh);
  /* 색마다 빛을 삼키는 정도(빨강, 초록, 파랑) */ V.gems = [Jewel.gem('#2f86e0', [2.1, .62, .10], DOWN), Jewel.gem('#d8402e', [.10, 1.75, 1.6], DOWN)]; V.gems.forEach(g => B.add(g)); V.dial = Jewel.dial(DOWN); B.add(V.dial); makeSlots();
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
        c*=1.-.42*smoothstep(.24,0.,v.y)*(1.-uD.z); c=mix(c,INK,duel*.74*smoothstep(.46,.3,v.y)); /* 대전 준비의 덱 이름과 설명이 놓이는 아래쪽은 판 무늬를 가라앉힌다 */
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
/** 카드가 탄다. 한 귀퉁이에서 붙은 불이 번지고, 그을음이 앞서고, 재가 떨어진다. c: 카드. 끝나면 풀리는 약속을 준다 */
V.burnCard = (c, dur = .95) => {
  const u = c.u, B = u.uBurn.value, half = c.form ? R.half : .68, sx = Math.random() < .5 ? -1 : 1, flat = c.form; B.set(.0001, sx * .3, -half * .8, Math.random() * 40); c.busy++; c.mark(null); c.body.castShadow = false; c.body.visible = false; c.bk.visible = false; c.mat.side = T3.DoubleSide;
const kit = Finish.tinder(Math.random() * 3 | 0), m = Finish.flame(); m.uniforms.uBurn.value = B; m.uniforms.uHalf.value = half; m.uniforms.uGrid.value = kit.grid; c.mesh.geometry = kit.card; const f = new T3.Mesh(kit.fire, m); f.frustumCulled = false; f.position.set(0, 0, .1); f.renderOrder = 23; c.in.add(f); let last = 0; const w = v3(), hot = ['#ffd36a', '#ff8a2a', '#e8481c'], ash = ['#2a2422', '#4b423d', '#1b1716'];
  return tween(dur, t => { B.x = Math.max(.0001, t * (1.3 - .3 * t)); /* 끝으로 갈수록 천천히 먹어 든다 */ m.uniforms.uOut.value = Math.min(1, (1 - t) / .16); if (t - last > .045) { last = t; const r = (B.x * 1.46 - .20) * 1.4; for (let i = 0; i < 3; i++) { const a = Math.random() * Math.PI * 2; w.set(B.y + Math.cos(a) * r, B.z + Math.sin(a) * r, .05); if (Math.abs(w.x) > .5 || Math.abs(w.y) > half) continue; c.in.localToWorld(w); if (i) V.spark(w, { kind: 1, color: hot, n: 3, r: .12, pow: .5, up: 1.7, life: .9, size: .085, grav: .5, sway: .28, flow: .12 }); else V.spark(w, { kind: 0, color: ash, n: 2, r: .14, pow: .35, up: .9, life: 1.3, size: .10, grav: .1, sway: .34, flow: .2 }); } if (flat && t < .8) V.gleam(c.root.position, '#ff8a3a', .9, 1.7, .34); } }, ease.lin).then(() => { f.removeFromParent(); m.dispose(); c.busy--; });
};
/** 카드가 세모 조각으로 갈라져 떠오르며 빛으로 풀린다. go: 조각이 쏠리는 쪽(카드 좌표)과 퍼지는 정도(음수면 가운데로 모인다) */
V.fadeCard = (c, dur = .6, go) => { const u = c.u; if (go) u.uGo.value.set(...go); c.busy++; c.mark(null); c.body.castShadow = false; c.body.visible = c.bk.visible = false; c.mat.side = T3.DoubleSide; c.mesh.geometry = Finish.shards(); u.uShard.value = 1; return tween(dur, t => { u.uDis.value = Math.max(.0001, t); }, ease.lin).then(() => { c.busy--; }); };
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
V.seal = (p, nat, size = 2.6, dur = .9) => { const M = Relief.MAT[nat], r = plates(v3(p.x, .03, p.z), [M.deep, M.enamel, M.fx[0]], size * 1.15, dur, { gap: .13, open: -.8 }); /* 세 겹 모두 처음부터 띠라, 밑의 카드와 숫자를 덮지 않는다 */ r.k.renderOrder = -4; V.gleam(p, M.fx[0], 1.2, size * 1.25, dur * 1.3); return r.end; };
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
/** 카드에서 솟아올라 대상 위로 내려꽂히는 포물선. 가운데가 솟은 두 면짜리 날이라 휘는 곳마다 볕과 그늘이 갈리고, 갈수록 넓어져 어디로 가는지 보인다. 판에는 그림자가 따라간다.
 *  끝의 모양으로 뜻을 가른다: spear 날 선 촉(공격, 고르기), bar 가로막는 방패판(수비) */
const ARC = 30; class Arrow {
  constructor(color, kind = 'spear') {
    this.color = color; this.kind = kind; const g = this.g = new T3.BufferGeometry(), n = ARC * 6 * 5 + 36; for (const [k, z] of [['position', 3], ['aK', 3]]) g.setAttribute(k, new T3.BufferAttribute(new Float32Array(n * z), z).setUsage(T3.DynamicDrawUsage));
    /* aK: x 띠를 따라 온 정도, y 0 그림자 1 테 2 볕 드는 면 3 그늘진 면 */ this.m = new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.DoubleSide, uniforms: { uC: { value: new T3.Color(color) }, uO: { value: 1 }, uG: { value: 0 }, uT: { value: 0 } }, vertexShader: 'attribute vec3 aK; varying vec3 k; void main(){ k=aK; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform vec3 uC; uniform float uO,uG,uT; varying vec3 k; void main(){ if(k.x>uG) discard; float w=fract(k.x*1.15-uT*.7), run=smoothstep(.55,.8,w)*smoothstep(1.,.86,w)*step(1.5,k.y); vec3 c=k.y<.5?vec3(.002,.003,.006):k.y<1.5?vec3(.006,.008,.014):k.y<2.5?mix(uC,vec3(1.),.16):uC*.52; c=mix(c,vec3(1.),run*(k.y<2.5?.34:.12)); float a=(k.y<.5?.26:1.)*uO*smoothstep(0.,.10,k.x); if(a<.01) discard; gl_FragColor=vec4(c,a);
      #include <colorspace_fragment>
    }` }); this.root = new T3.Mesh(g, this.m); this.root.renderOrder = 29; this.root.frustumCulled = false; this.root.onBeforeRender = () => { this.m.uniforms.uT.value = CALM.matches ? 0 : time; }; V.battle.add(this.root); this.t0 = time;
  }
  fade(k) { this.m.uniforms.uO.value = k; }
  /** 처음 나타날 때 카드에서 대상까지 뻗어 나간다 */
  grow(d = .26) { this.m.uniforms.uG.value = 0; tween(d * tune.speed, t => { this.m.uniforms.uG.value = t * 1.01; }, ease.io); return this; }
  /** 포물선 위 t(0~1) 자리의 점 */
  at(t) { const { a, b, c, d } = this, q = 1 - t; return a.clone().multiplyScalar(q * q * q).addScaledVector(c, 3 * q * q * t).addScaledVector(d, 3 * q * t * t).addScaledVector(b, t * t * t); }
  /** a에서 솟아 b로 내려간다. low는 낮게 넘는 선(수비). 위아래로 마주 보면 옆으로도 조금 휘어 곧은 줄로 보이지 않는다 */
  set(a, b, low = 0) {
    this.a = a.clone(); this.b = b.clone(); const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || .01, near = Math.abs(dx) < .4 && L < 2.6 /* 바로 맞은편. 짧은 길이라 낮고 고르게 휜다 */, h = near ? .62 : (low ? .7 : 1) + Math.min(1.5, L * .3), up = Math.abs(dz) / L, bow = near ? (a.x + b.x < -.2 ? -1 : 1) * .46 : (a.x + b.x < -.2 ? -1 : 1) * up * up * Math.min(1.1, .22 + L * .17) * (Math.abs(dx) > .4 ? Math.sign(dx) * Math.sign(a.x + b.x || 1) * -.4 || .4 : 1);
    /* 맨 윗줄에서 떠나면 꼭대기가 화면 위로 나가 곧은 줄로 보인다. 화면 안에 들 때까지 높이를 낮추고(s) 그만큼 옆으로 부풀려 굽은 모양을 지킨다. 아래로 향하는 것은 처음부터 옆으로 던지듯 휜다 */
    const side = Math.abs(dx) > .4 ? Math.sign(dx) : Math.sign(bow) || 1, down = !near && dz > .6 ? 1 : 0; for (let s = down * .5; s < 1; s += .125) { const k = 1 - s * (down ? .9 : .5), o = side * s * (down ? Math.abs(dx) > .4 ? .55 : 1.1 : -.5), w = s * down; this.c = a.clone().add(v3(dx * (.16 + .7 * w) + bow + o, h * k, dz * (.2 - .22 * w))); this.d = a.clone().add(v3(dx * (.84 + .3 * w) + bow + o, h * k * 1.12, dz * (.92 - .42 * w))); let top = 1e9; for (let t = .1; t < .9; t += .1) top = Math.min(top, V.project(this.at(t)).y); if (top > innerHeight * (down ? .07 : .012)) break; } if (!this.shown) { this.shown = true; this.m.uniforms.uG.value = 1.01; }
    const P = this.g.attributes.position.array, K = this.g.attributes.aK.array; let i = 0; const put = (p, t, k) => { P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z; K[i * 3] = t; K[i * 3 + 1] = k; i++; }, tri = (A, B, C, t, k) => { put(A, t, k); put(B, t, k); put(C, t, k); };
    const eye = p => base.clone().sub(p).normalize(), pts = [], stop = this.kind === 'bar' ? .12 : .26; let cut = 1; while (cut > .6 && this.at(cut).distanceTo(this.b) < stop) cut -= .01; for (let j = 0; j <= ARC; j++) pts.push(this.at(j / ARC * cut)); const frame = j => { const t = pts[Math.min(ARC, j + 1)].clone().sub(pts[Math.max(0, j - 1)]).normalize(), e = eye(pts[j]), s = t.clone().cross(e).normalize(); return [t, s, e]; }, F = pts.map((_, j) => frame(j)), wide = j => .032 + .062 * (j / ARC) ** 1.3;
    const strip = (f, k) => { for (let j = 0; j < ARC; j++) { const [A, B] = f(j), [C, D] = f(j + 1), t = j / ARC * .9, u = (j + 1) / ARC * .9; put(A, t, k); put(B, t, k); put(D, u, k); put(A, t, k); put(D, u, k); put(C, u, k); } };
    strip(j => { const p = pts[j], y = .13, w = wide(j) * 1.5; const g = v3(p.x + (p.y - y) * .16, y, p.z + (p.y - y) * .12), t = F[j][0], s = v3(-t.z, 0, t.x); s.lengthSq() < .01 ? s.set(1, 0, 0) : s.normalize(); return [g.clone().addScaledVector(s, w), g.clone().addScaledVector(s, -w)]; }, 0);
    strip(j => { const [, s] = F[j], w = wide(j) + .026; return [pts[j].clone().addScaledVector(s, w), pts[j].clone().addScaledVector(s, -w)]; }, 1);
    strip(j => { const [, s, e] = F[j]; return [pts[j].clone().addScaledVector(s, -wide(j)).addScaledVector(e, .01), pts[j].clone().addScaledVector(e, .012)]; }, 2); strip(j => { const [, s, e] = F[j]; return [pts[j].clone().addScaledVector(e, .012), pts[j].clone().addScaledVector(s, wide(j)).addScaledVector(e, .01)]; }, 3);
    /* 촉은 늘 보는 사람을 향해 펴진다. 내려꽂히는 각도 때문에 짧아 보이지 않게 */ const tip = this.b, e = eye(tip), l = this.at(1).sub(this.at(cut)); l.addScaledVector(e, -l.dot(e)).normalize(); const s = l.clone().cross(e).normalize(), q = (f, w, z) => tip.clone().addScaledVector(l, f).addScaledVector(s, w).addScaledVector(e, z);
    if (this.kind === 'bar') { const H = [[-.16, -.3], [.04, -.3], [.17, 0], [.04, .3], [-.16, .3]], o = H.map(([f, w]) => [f * 1.3 + (f < 0 ? -.01 : .02), w * 1.16]); for (const [Q, z, k] of [[o, .02, 1], [H, .03, 0]]) for (let j = 1; j < 4; j++) { const [A, B, C] = [Q[0], Q[j], Q[j + 1]]; tri(q(...A, z), q(...B, z), q(...C, z), 1, k || (j < 2 ? 2 : 3)); } }
    else { const H = .42, W = .23; tri(q(.07, 0, .02), q(-H - .05, -W - .06, .02), q(-H * .72, 0, .02), 1, 1); tri(q(.07, 0, .02), q(-H * .72, 0, .02), q(-H - .05, W + .06, .02), 1, 1); tri(q(0, 0, .03), q(-H, -W, .03), q(-H * .74, 0, .03), 1, 2); tri(q(0, 0, .03), q(-H * .74, 0, .03), q(-H, W, .03), 1, 3); }
    this.g.setDrawRange(0, i); this.g.attributes.position.needsUpdate = this.g.attributes.aK.needsUpdate = true; return this;
  }
  shatter() { if (this.a) for (let i = 1; i <= 9; i++) V.burst(this.at(i / 9), 4, this.color, 1.8, .8); this.remove(); }
  remove() { this.root.removeFromParent(); this.g.dispose(); this.m.dispose(); }
}
V.arrow = (c, kind) => new Arrow(c, kind);

/* ---------- 카메라 ---------- */
const base = v3(), look = v3(); let ratio = 1;
/** 그릴 픽셀 수. 화면 배율을 따르되 600만 픽셀을 넘지 않고, 기기가 느리면 한 단계씩 낮춘다. */
const quality = () => { const n = innerWidth * innerHeight; return CHEAP ? 1 : Math.max(Math.min(1, devicePixelRatio), Math.min(devicePixelRatio, 3, Math.sqrt(6e6 / n)) * ratio); };
const fit = V.fit = () => {
  const w = innerWidth, h = innerHeight; ren.setPixelRatio(quality()); ren.setSize(w, h); cam.aspect = w / h; look.set(0, 0, 0);
  if (stage === 'battle') {
    const a = w / h, y = Math.min(Math.max(PIC.t - PIC.b, .905 / a), 2 * PIC.x / a, Math.max(.525, .98 / a)), x = y * a / 2, lo = Math.max(PIC.b - Math.max(0, y - PIC.t + PIC.b) * .7, -.191 - (y - .336) * .79), n = cam.near; /* 네 줄이 차지하는 높이는 .336. 남는 자리의 여덟을 아래 손패에, 둘을 위에 준다 */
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
V.veil = (k, z = -6.2) => { if (!V._vl) { V._vl = new T3.Mesh(new T3.PlaneGeometry(60, 60), new T3.MeshBasicMaterial({ color: '#0d1722', transparent: true, opacity: 0, toneMapped: false, depthWrite: false })); V._vl.renderOrder = 60; cam.add(V._vl); } V._vl.position.z = z; const m = V._vl.material, o = m.opacity, id = V._vn = (V._vn || 0) + 1; tween(.2 * tune.speed, t => { if (id !== V._vn) return; /* 나중에 시킨 막만 움직인다 */ m.opacity = o + (k - o) * t; V._vl.visible = m.opacity > .01; }); };
/** 2초 평균이 45프레임을 밑돌면 그리는 픽셀을 줄인다 */
V.lull = 60; let rest = 0, slow = 0, frames = 0; const pace = dt => { if (CHEAP || V.manual || document.hidden || stage !== 'battle' && awake < 0) return; frames++; slow += dt; if (slow < 2) return; const f = frames / slow; slow = frames = 0; if (f < 45 && ratio > .55) { ratio *= .85; fit(); if (stage === 'battle') globalThis.Battle?.relayout(); } }; V.fps = () => ratio;
V.frame = dt => { paintSome();
  time += dt; Finish.tick(time, cam, CALM.matches); const d2 = dt * tune.speed; for (const w of [...tweens]) { w.t += d2; const k = Math.min(1, w.t / w.dur); w.fn(w.e(k)); if (k >= 1) { tweens.delete(w); w.ok(); } }
  if (stage === 'battle') { const A = seats.st.array, T = seats.to, f = 1 - Math.exp(-dt * 14); let d = false; for (let i = 0; i < A.length; i++) { const x = T[i] - A[i]; if (Math.abs(x) > .002) { A[i] += x * f; d = true; } } if (d) seats.st.needsUpdate = true; }
  for (const c of V.cards) c.tick(dt); if (stage === 'battle' && spot && !CALM.matches && (moteT += dt * spot.mote[3] * V.calm()) > 1) { moteT = 0; const [k, c, z, , v] = spot.mote; V.spark(v3((Math.random() - .5) * 16, .4 + Math.random() * 2, -4.5 + Math.random() * 7), { kind: k, color: c, n: 1 / Math.max(.4, V.calm()), size: z, life: 6, pow: .5, up: v * 1.4, grav: v * .06, drag: .12, sway: .16 }); }
  /* 로비와 대전 준비에도 그 전장의 잎과 꽃잎이 떠다닌다 */ if ((stage === 'lobby' || stage === 'duel') && V.mote && !CALM.matches && (moteT += dt * V.mote.mote[3] * V.calm() * .8) > 1) { moteT = 0; const [k, c, z, , v] = V.mote.mote; V.spark(V.screen(Math.random() * 2.2 - .9, v < 0 ? 1.05 : Math.random() * 1.6 - 1, 8.5 + Math.random() * 5), { kind: k, color: c, n: 1 / Math.max(.4, V.calm()), size: z * .8, life: 8, pow: .3, up: v * 1.2, grav: v * .05, drag: .1, sway: .16 }); }
  for (const l of lights) if (l.t < l.d) { l.t += d2; const x = Math.min(1, l.t / l.d); l.at.w = l.k * Math.min(1, x / .14) * (1 - x) ** 1.7; }
  if (stage === 'battle') { for (const g of V.gems) Jewel.turn(g, time, dt, CALM.matches); V.dial.tick(time, dt, CALM.matches); }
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
