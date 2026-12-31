// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-29
// 판에 놓인 두 기구: 턴을 넘기는 원반과, 공격 포인트를 세는 판. 바깥 그림 없이 셰이더 하나의 같은 빛 안에 있다.
{
const T3 = THREE, J = globalThis.Jewel = {}, v3 = (x, y, z) => new T3.Vector3(x, y, z), RAD = Math.PI / 180;

/** 황동과 옻칠이 함께 비추는 방: 왼쪽 위의 따뜻한 큰 창, 오른쪽의 좁고 차가운 창, 등불 빛 지평선, 어두운 탁자 */
const ROOM = `
  float pane(vec3 d, vec3 c, vec3 u, vec2 s, float e){ vec3 r=cross(c,u); float z=dot(d,c); if(z<.05) return 0.; vec2 q=abs(vec2(dot(d,r),dot(d,u))/z)-s; return smoothstep(e,-e,max(q.x,q.y)); }
  vec3 room(vec3 d){
    vec3 c=mix(vec3(.10,.065,.05),vec3(.62,.44,.30),smoothstep(-.35,.1,d.y)); c=mix(c,vec3(.24,.29,.40),smoothstep(.08,.6,d.y)); c=mix(c,vec3(.55,.60,.70),smoothstep(.6,1.,d.y));
    c+=vec3(3.2,2.85,2.3)*pane(d,normalize(vec3(-.62,.62,.48)),normalize(vec3(.4,.78,-.48)),vec2(.42,.34),.05);
    c+=vec3(1.1,1.5,2.1)*pane(d,normalize(vec3(.86,.34,.38)),normalize(vec3(-.3,.94,0.)),vec2(.13,.62),.05);
    c+=vec3(1.5,1.1,.7)*pane(d,normalize(vec3(.15,.5,-.85)),normalize(vec3(0.,.86,.5)),vec2(.7,.11),.05);
    return c; }`;

/** 아래 판에 앉는 그림자 */
const pool = c => new T3.Mesh(new T3.PlaneGeometry(2, 2), new T3.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC: { value: new T3.Color(c) }, uA: { value: 1 }, uH: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform vec3 uC; uniform float uA,uH; varying vec2 v; void main(){ float d=length(v-vec2(.1,-.1)), s=smoothstep(.62+uH*.2,.06,d)*(.74-uH*.25), l=smoothstep(.5,0.,length(v-vec2(.2,-.16)))*.8*uA; vec3 c=mix(vec3(.004,.006,.012),uC,l); gl_FragColor=vec4(c,max(s,l*.75)); if(gl_FragColor.a<.004) discard;
  #include <colorspace_fragment>
  }` }));
/** 황동과 옻칠: 같은 방을 비추는 매끈한 면. aM: 색과 금속인 정도 */
/* ---------- 턴 원반: 가운데는 누르는 알, 둘레는 정신 스무 칸(위 상대, 아래 나), 맨 바깥은 황동 테 ---------- */
const LATHE = (pts, n = 72) => { const g = new T3.LatheGeometry(pts.map(([r, z]) => new T3.Vector2(r, z)), n); g.rotateX(Math.PI / 2); return g; };
const metal = u => new T3.ShaderMaterial({ side: T3.DoubleSide, uniforms: { uT: { value: 0 }, uGo: { value: 0 }, uBusy: { value: 0 }, uTeam: { value: new T3.Color('#6fb6f2') }, ...u }, vertexShader: 'attribute vec3 aC; attribute float aM; varying vec3 c, n, w, l; varying float m; void main(){ c=aC; m=aM; l=position; n=normalize(mat3(modelMatrix)*normal); vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }',
  fragmentShader: `precision highp float; uniform float uT,uGo,uBusy; uniform vec3 uTeam; varying vec3 c,n,w,l; varying float m; ${ROOM}
    void main(){ vec3 N=normalize(n), V=normalize(w-cameraPosition); if(dot(N,V)>0.) N=-N; vec3 R=reflect(V,N); float f=pow(1.-max(0.,-dot(V,N)),5.);
      /* 살짝 거친 면: 둘레 몇 방향을 섞어 번지게 한다 */ vec3 r=(room(R)*2.+room(normalize(R+vec3(.14,.05,.1)))+room(normalize(R+vec3(-.12,.12,-.06)))+room(normalize(R+vec3(.02,-.15,.08))))/5.;
      float d=max(0.,dot(N,normalize(vec3(-.5,.75,.45)))); vec3 a=mix(c*(.34+.8*d)+r*(.035+.5*f),r*c*1.25+c*.1,m);
      float g=atan(l.x,l.y); a+=uTeam*uGo*step(.9,m)*smoothstep(.97,1.,length(l.xy))*(.35+.12*sin(uT*2.2)); a+=vec3(1.,.8,.5)*uBusy*step(.9,m)*pow(max(0.,cos((g+uT*2.6)*.5)),10.)*.9;
      a=a/(1.+max(max(a.r,a.g),a.b)*.22); gl_FragColor=vec4(a,1.);
      #include <colorspace_fragment>
    }` });
const paint = (g, c, m) => { const n = g.attributes.position.count, k = new T3.Color(c); g.setAttribute('aC', new T3.Float32BufferAttribute(Array(n).fill([k.r, k.g, k.b]).flat(), 3)); g.setAttribute('aM', new T3.Float32BufferAttribute(Array(n).fill(m), 1)); return g; };
const join = L => { const o = new T3.BufferGeometry(); L = L.map(g => g.index ? g.toNonIndexed() : g); for (const k of ['position', 'normal', 'aC', 'aM']) { const s = L[0].attributes[k].itemSize; o.setAttribute(k, new T3.Float32BufferAttribute(L.flatMap(g => [...g.attributes[k].array]), s)); } return o; };
/** 가운데 알: 열두 모로 깎은 납작한 면. 글이 놓이는 윗면은 넓고 평평하다 */
const DOME = { r: .665, top: .54, h: .13 }, dome = () => { const P = [], n = 12, q = (r, z, i) => v3(Math.sin((i + .5) / n * Math.PI * 2) * r, Math.cos((i + .5) / n * Math.PI * 2) * r, z), t = (a, b, c) => { const N = b.clone().sub(a).cross(c.clone().sub(a)); P.push(...(N.z < 0 ? [a, c, b] : [a, b, c])); }; for (let i = 0; i < n; i++) { const a = q(DOME.r, 0, i), b = q(DOME.r, 0, i + 1), c = q(DOME.top, DOME.h, i), d = q(DOME.top, DOME.h, i + 1); t(a, b, c); t(b, d, c); t(c, d, v3(0, 0, DOME.h)); } const g = new T3.BufferGeometry().setFromPoints(P); g.computeVertexNormals(); return g; };
/** 정신 한 칸의 자리(각도). 위쪽 반은 상대, 아래쪽 반은 나. 가운데는 숫자가 앉도록 비운다 */
const PIP = (p, i) => { const a = i < 5 ? -76 + i * 13.5 : 22 + (i - 5) * 13.5; return (p ? a : 180 - a) * RAD; };
/** 원반. 반지름 1이 바깥 테다. set({tone, press, go, busy, blade}), mind([나 [지금, 최대], 상대 [지금, 최대]]) */
J.dial = down => {
  const g = new T3.Group(), face = new T3.Group(), brass = '#c9a056', ink = '#0f1a26', M = metal({}), base = new T3.Mesh(join([
    paint(LATHE([[1, -.06], [1, .05], [.985, .075], [.965, .075], [.95, .05]]), brass, 1), paint(LATHE([[.95, .05], [.935, .02], [.74, .02], [.725, .05]]), ink, .12), paint(LATHE([[.725, .05], [.715, .068], [.695, .068], [.685, .04], [.68, -.02]]), brass, 1), paint(LATHE([[.68, -.02], [0, -.02]]), '#070c13', 0)]), M);
  const egg = metal({ uFace: { value: new T3.Color('#1f5f9f') } }); egg.fragmentShader = egg.fragmentShader.replace('uniform vec3 uTeam;', 'uniform vec3 uTeam,uFace;').replace('mix(c*(.34+.8*d)+r*(.035+.5*f),r*c*1.25+c*.1,m)', '/* 윗면은 글이 놓이므로 고르게, 둘레 면은 방의 빛을 또렷하게 비춘다 */ uFace*(l.z>' + (DOME.h - .004).toFixed(3) + '?1.+.10*(l.y-l.x):.42+1.05*d)+(l.z>' + (DOME.h - .004).toFixed(3) + '?vec3(0.):r*.10)');
  const top = new T3.Mesh(paint(dome(), '#ffffff', 0), egg);
  /* 공격을 고르면 둘레로 날 넷이 나온다. 색을 못 가려도 모양으로 안다 */ const bl = []; for (const a of [45, 135, 225, 315]) { const s = Math.sin(a * RAD), c = Math.cos(a * RAD), q = (r, t, z) => v3(s * r + c * t, c * r - s * t, z), A = q(.93, -.13, 0), B = q(.93, .13, 0), C = q(1.24, 0, 0), D = q(.96, 0, .07); bl.push(A, C, D, B, D, C); } const bg = new T3.BufferGeometry().setFromPoints(bl); bg.computeVertexNormals(); const blade = new T3.Mesh(paint(bg, '#f0c98a', 1), M);
  /* 정신 칸 */ const cg = (() => { const P = [], a = [v3(0, .078, 0), v3(.066, 0, 0), v3(0, -.078, 0), v3(-.066, 0, 0)], t = v3(0, 0, .055); for (let i = 0; i < 4; i++) P.push(a[(i + 1) % 4], a[i], t); const q = new T3.BufferGeometry().setFromPoints(P); q.computeVertexNormals(); return q; })(), cm = new T3.ShaderMaterial({ side: T3.DoubleSide, vertexShader: 'attribute vec3 aV; varying vec3 n, v, w; void main(){ v=aV; n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal); vec4 q=modelMatrix*instanceMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }', fragmentShader: `precision highp float; varying vec3 n,v,w; ${ROOM} void main(){ vec3 N=normalize(n), V=normalize(w-cameraPosition); if(dot(N,V)>0.) N=-N; float d=max(0.,dot(N,normalize(vec3(-.5,.75,.45)))); vec3 c=mix(vec3(.34,.78,1.),vec3(1.,.32,.22),v.y); vec3 on=c*(.42+1.1*d)+room(reflect(V,N))*.16, off=mix(vec3(.030,.042,.058),vec3(.075,.10,.135),v.z)*(.55+.9*d); vec3 a=mix(off,on,v.x); gl_FragColor=vec4(a/(1.+max(max(a.r,a.g),a.b)*.2),1.);
    #include <colorspace_fragment>
    }` }), I = new T3.InstancedMesh(cg, cm, 20), A = new T3.InstancedBufferAttribute(new Float32Array(60), 3); cg.setAttribute('aV', A); const O = new T3.Object3D(); for (const p of [0, 1]) for (let i = 0; i < 10; i++) { const a = PIP(p, i); O.position.set(Math.sin(a) * .837, Math.cos(a) * .837, .03); O.rotation.set(0, 0, -a); O.updateMatrix(); I.setMatrixAt(p * 10 + i, O.matrix); A.setXYZ(p * 10 + i, 0, p, 0); } I.frustumCulled = false;
  const sh = pool('#000000'); sh.material.uniforms.uA.value = 0; sh.rotation.x = -Math.PI / 2; sh.position.y = -.1; sh.scale.set(1.75, 1.75, 1); sh.renderOrder = -3;
  face.rotation.x = -down; for (const m of [M, egg, cm]) m.transparent = true; for (const m of [base, top, blade, I]) m.renderOrder = -2; /* 원반은 기울어 있어 밑 그림자보다 늦게 그려야 그늘이 알 위로 올라오지 않는다 */ face.add(base, top, blade, I); g.add(sh, face); blade.visible = false;
  const st = { tone: new T3.Color('#1f5f9f'), press: 0, go: 0, busy: 0, blade: 0 }, to = []; for (let i = 0; i < 20; i++) to.push(0);
  g.set = o => { if (o.tone) st.tone.set(o.tone); for (const k of ['press', 'go', 'busy', 'blade']) if (k in o) st[k] = o[k]; if (o.team) M.uniforms.uTeam.value.set(o.team); };
  /** 채운 칸은 쓸 수 있는 정신, 밝은 빈 칸은 이번 라운드에 받아서 쓴 정신, 어두운 빈 칸은 아직 받지 않은 정신 */
  g.mind = L => { L.forEach(([n, max], p) => { for (let i = 0; i < 10; i++) { to[p * 10 + i] = i < n ? 1 : 0; A.array[(p * 10 + i) * 3 + 2] = i < max ? 1 : 0; } }); A.needsUpdate = true; }; g.lit = p => to.slice(p * 10, p * 10 + 10).reduce((a, b) => a + b, 0); g.got = p => [...A.array].filter((x, i) => i % 3 === 2 && (i / 30 | 0) === p && x).length;
  let now = 0; const ease = (a, b, k) => Math.abs(b - a) < .002 ? b : a + (b - a) * k;
  g.tick = (time, dt, still) => { const k = 1 - Math.exp(-dt * 11); for (let i = 0; i < 20; i++) { const x = A.array[i * 3]; if (x !== to[i]) { A.array[i * 3] = ease(x, to[i], k); A.needsUpdate = true; } } egg.uniforms.uFace.value.lerp(st.tone, k); M.uniforms.uT.value = still ? 0 : time; M.uniforms.uGo.value = ease(M.uniforms.uGo.value, st.go, k); M.uniforms.uBusy.value = ease(M.uniforms.uBusy.value, still ? 0 : st.busy, k); now = ease(now, st.press, 1 - Math.exp(-dt * 26)); top.position.z = -.075 * now; const b = blade.visible ? blade.scale.x : .8, q = ease(b, st.blade ? 1 : .8, k); blade.visible = st.blade || q > .81; blade.scale.set(q, q, 1); };
  return g;
};

/* ---------- 포인트 판: 한 줄에 날 다섯 개씩 세 줄. 아래 두 줄(10)이 차면 굵은 금까지 닿아 공격권을 얻을 수 있다 ---------- */
/** 네 귀를 친 얇은 판. w, h는 반 폭과 반 높이, c는 귀, z0~z1은 두께 */
const SLAB = (w, h, c, z0, z1) => { const s = new T3.Shape([[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]].map(p => new T3.Vector2(...p))), g = new T3.ExtrudeGeometry(s, { depth: z1 - z0 - .02, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 1, bevelOffset: -.02 }); g.translate(0, 0, z0); return g; };
const ROWS = [-.33, -.045, .335], PAD = .62;
/** side: 테의 색. 반 폭이 1이다. set(포인트, {can 살 수 있음, blade 공격권을 얻었거나 쓰는 중}) */
J.tally = (down, side) => {
  const g = new T3.Group(), face = new T3.Group(), brass = '#c9a056', M = metal({}), base = new T3.Mesh(join([paint(SLAB(1, PAD, .17, -.07, .03), brass, 1), paint(SLAB(.955, PAD - .045, .15, .02, .045), side, .12), paint(SLAB(.885, PAD - .115, .12, .035, .06), brass, 1), paint(SLAB(.862, PAD - .138, .11, .045, .066), '#0b131d', .05), paint(SLAB(.80, .021, .012, .055, .10).translate(0, .145, 0), brass, 1)]), M);
  const cg = (() => { const P = [], a = [v3(0, .125, 0), v3(.1, -.02, 0), v3(.062, -.115, 0), v3(-.062, -.115, 0), v3(-.1, -.02, 0)], t = v3(0, -.01, .06); a.forEach((p, i) => P.push(a[(i + 1) % 5], p, t)); const q = new T3.BufferGeometry().setFromPoints(P); q.computeVertexNormals(); return q; })();
  const cm = new T3.ShaderMaterial({ side: T3.DoubleSide, uniforms: { uCan: { value: 0 }, uT: { value: 0 } }, vertexShader: 'attribute vec2 aV; varying vec2 v; varying vec3 n, w; void main(){ v=aV; n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal); vec4 q=modelMatrix*instanceMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }',
    /* v.x 찬 정도, v.y 1이면 아래 두 줄. 살 수 있게 되면 아래 두 줄이 밝아지고 빛이 왼쪽에서 오른쪽으로 천천히 지난다 */
    fragmentShader: `precision highp float; uniform float uCan,uT; varying vec2 v; varying vec3 n,w; ${ROOM} void main(){ vec3 N=normalize(n), V=normalize(w-cameraPosition); if(dot(N,V)>0.) N=-N; float d=max(0.,dot(N,normalize(vec3(-.5,.75,.45)))); float hot=uCan*v.y; vec3 c=mix(vec3(.93,.52,.16),vec3(1.,.78,.36),hot); vec3 on=c*(.42+1.05*d)+room(reflect(V,N))*.14+c*hot*.35*pow(max(0.,sin(uT*1.6-w.x*2.2)),8.); vec3 off=vec3(.075,.095,.125)*(.5+1.1*d); gl_FragColor=vec4(mix(off,on,v.x),1.);
    #include <colorspace_fragment>
    }` }), I = new T3.InstancedMesh(cg, cm, 15), A = new T3.InstancedBufferAttribute(new Float32Array(30), 2), O = new T3.Object3D(), to = Array(15).fill(0); cg.setAttribute('aV', A); for (let i = 0; i < 15; i++) { O.position.set((i % 5 - 2) * .325, ROWS[i / 5 | 0], .066); O.updateMatrix(); I.setMatrixAt(i, O.matrix); A.setY(i, i < 10 ? 1 : 0); } I.frustumCulled = false;
  /* 공격권: 판 양옆으로 칼끝이 둘씩 나온다. 색을 못 가려도 모양으로 안다 */ const bl = []; for (const s of [-1, 1]) for (const y of [-.24, .24]) { const a = v3(s * .93, y - .15, 0), b = v3(s * .93, y + .15, 0), c = v3(s * 1.27, y * .8, 0), k = v3(s * .97, y, .08); bl.push(a, c, k, b, k, c); } const bg = new T3.BufferGeometry().setFromPoints(bl); bg.computeVertexNormals(); const blade = new T3.Mesh(paint(bg, '#f0c98a', 1), M);
  const sh = pool('#000000'); sh.material.uniforms.uA.value = 0; sh.rotation.x = -Math.PI / 2; sh.position.y = -.1; sh.scale.set(1.8, 1.4, 1); sh.renderOrder = -3; face.rotation.x = -down; for (const m of [M, cm]) m.transparent = true; for (const m of [base, blade, I]) m.renderOrder = -2; face.add(blade, base, I); g.add(sh, face); blade.visible = false; const st = { can: 0, blade: 0 }, ease = (a, b, k) => Math.abs(b - a) < .002 ? b : a + (b - a) * k;
  g.set = (n, o = {}) => { for (let i = 0; i < 15; i++) to[i] = i < n ? 1 : 0; Object.assign(st, o); }; g.lit = () => to.reduce((a, b) => a + b, 0); g.armed = () => !!st.blade;
  g.tick = (time, dt, still) => { const k = 1 - Math.exp(-dt * 9); for (let i = 0; i < 15; i++) { const x = A.getX(i); if (x !== to[i]) { A.setX(i, ease(x, to[i], k)); A.needsUpdate = true; } } cm.uniforms.uT.value = still ? 0 : time; cm.uniforms.uCan.value = ease(cm.uniforms.uCan.value, st.can ? 1 : 0, k); const q = ease(blade.visible ? blade.scale.x : .74, st.blade ? 1 : .74, k); blade.visible = !!st.blade || q > .75; blade.scale.set(q, 1, 1); };
  return g;
};
}
