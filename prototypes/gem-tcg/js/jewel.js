// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-29
// 판 위에 떠서 도는 보석과, 턴을 넘기는 원반. 둘 다 바깥 그림 없이 셰이더 하나의 같은 빛 안에 있다.
// 보석은 볼록한 다면체라 면 하나가 평면 하나다. 픽셀마다 시선을 안으로 꺾어 넣고 평면들 사이에서 몇 번 되비친 뒤 나가는 쪽의 빛을 읽는다. 돌면 면이 번갈아 밝아진다.
{
const T3 = THREE, J = globalThis.Jewel = {}, v3 = (x, y, z) => new T3.Vector3(x, y, z), RAD = Math.PI / 180;

/** 보석과 황동이 함께 비추는 방: 왼쪽 위의 따뜻한 큰 창, 오른쪽의 좁고 차가운 창, 등불 빛 지평선, 어두운 탁자 */
const ROOM = `
  float pane(vec3 d, vec3 c, vec3 u, vec2 s, float e){ vec3 r=cross(c,u); float z=dot(d,c); if(z<.05) return 0.; vec2 q=abs(vec2(dot(d,r),dot(d,u))/z)-s; return smoothstep(e,-e,max(q.x,q.y)); }
  vec3 room(vec3 d){
    vec3 c=mix(vec3(.10,.065,.05),vec3(.62,.44,.30),smoothstep(-.35,.1,d.y)); c=mix(c,vec3(.24,.29,.40),smoothstep(.08,.6,d.y)); c=mix(c,vec3(.55,.60,.70),smoothstep(.6,1.,d.y));
    c+=vec3(3.2,2.85,2.3)*pane(d,normalize(vec3(-.62,.62,.48)),normalize(vec3(.4,.78,-.48)),vec2(.42,.34),.05);
    c+=vec3(1.1,1.5,2.1)*pane(d,normalize(vec3(.86,.34,.38)),normalize(vec3(-.3,.94,0.)),vec2(.13,.62),.05);
    c+=vec3(1.5,1.1,.7)*pane(d,normalize(vec3(.15,.5,-.85)),normalize(vec3(0.,.86,.5)),vec2(.7,.11),.05);
    return c; }`;

/* ---------- 보석 ---------- */
/** 여섯 모로 깎은 수정의 평면들 [법선, 중심에서의 거리]. 윗면, 어깨, 허리, 허리 아래, 끝으로 모이는 긴 아랫면. 어깨 사이 면은 반 칸 돌려 깎아 빛이 잘게 갈린다 */
const PLANES = (() => { const L = [[v3(0, 1, 0), .98]], add = (el, d, off) => { for (let i = 0; i < 6; i++) { const a = (i * 60 + off) * RAD, e = el * RAD; L.push([v3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), d]); } }; add(40, 1.02, 0); add(18, .87, 30); add(0, .74, 0); add(-16, .83, 30); add(-33, .92, 0); return L; })();
/** 평면들로 둘러싸인 볼록한 몸을 면마다 다각형으로 만든다 */
const hull = L => {
  const P = [], N = [], m = new T3.Matrix3(), at = [];
  for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) for (let k = 0; k < j; k++) { const [a, b, c] = [L[i], L[j], L[k]]; m.set(a[0].x, a[0].y, a[0].z, b[0].x, b[0].y, b[0].z, c[0].x, c[0].y, c[0].z); if (Math.abs(m.determinant()) < 1e-5) continue; const p = v3(a[1], b[1], c[1]).applyMatrix3(m.invert()); if (L.every(([n, d]) => n.dot(p) <= d + 1e-5) && !at.some(q => q.distanceTo(p) < 1e-4)) at.push(p); }
  for (const [n, d] of L) { const f = at.filter(p => Math.abs(n.dot(p) - d) < 1e-4); if (f.length < 3) continue; const o = f.reduce((a, p) => a.add(p), v3(0, 0, 0)).divideScalar(f.length), u = f[0].clone().sub(o).normalize(), w = n.clone().cross(u), g = p => Math.atan2(p.clone().sub(o).dot(w), p.clone().sub(o).dot(u)); f.sort((a, b) => g(a) - g(b)); for (let i = 1; i < f.length - 1; i++) for (const p of [f[0], f[i], f[i + 1]]) { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); } }
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(N, 3)); return g;
};
const gemMat = tint => new T3.ShaderMaterial({
  uniforms: { uK: { value: 1 }, uP: { value: PLANES.map(([n, d]) => new T3.Vector4(n.x, n.y, n.z, d)) }, uC: { value: new T3.Vector3(...tint) } },
  vertexShader: 'varying vec3 p, n, e; varying mat3 M; void main(){ p=position; n=normal; mat4 m=modelMatrix; e=(inverse(m)*vec4(cameraPosition,1.)).xyz; float s=length(m[0].xyz); M=mat3(m)/s; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `precision highp float; uniform float uK; uniform vec4 uP[${PLANES.length}]; uniform vec3 uC; varying vec3 p, n, e; varying mat3 M; ${ROOM}
    void main(){ vec3 rd=normalize(p-e), N=normalize(n), o=p, w=refract(rd,N,1./1.9); float f=.09+.91*pow(1.-max(0.,-dot(rd,N)),5.), len=0.; vec3 r1=w, r2=w; vec3 c=vec3(0.); float left=1.;
      for(int b=0;b<4;b++){ float t=9.; vec3 h=vec3(0.,1.,0.); for(int i=0;i<${PLANES.length};i++){ float z=dot(uP[i].xyz,w); if(z>1e-4){ float q=(uP[i].w-dot(uP[i].xyz,o))/z; if(q>1e-4&&q<t){ t=q; h=uP[i].xyz; } } }
        len+=t; o+=w*t; vec3 g=refract(w,-h,1.9); float z=dot(w,h), T=dot(g,g)>.1?1.-pow(1.-z,3.):0.;
        if(T>0.){ /* 색마다 조금 다르게 꺾여 가장자리에 빛깔이 갈린다 */ vec3 gr=refract(w,-h,1.84), gb=refract(w,-h,1.95); if(dot(gr,gr)<.1) gr=g; if(dot(gb,gb)<.1) gb=g; vec3 x=vec3(room(M*gr).r,room(M*g).g,room(M*gb).b); c+=left*T*x*exp(-uC*len*.62); left*=1.-T; } if(left<.04) break; w=reflect(w,h); }
      c+=left*exp(-uC*len*.62)*.35; float lum=dot(c,vec3(.3,.55,.15)); c=mix(c,exp(-uC*1.15)*lum*2.7,.72)*1.55+exp(-uC*1.35)*.13; /* 바탕의 갈색이 비쳐 탁해지지 않게 제 빛깔로 당긴다 */ c=mix(c,room(M*reflect(rd,N)),f); c*=uK; c=c/(1.+max(max(c.r,c.g),c.b)*.28); gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }` });
/** 아래 판에 앉는 그림자와, 보석을 지난 빛 한 점 */
const pool = c => new T3.Mesh(new T3.PlaneGeometry(2, 2), new T3.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC: { value: new T3.Color(c) }, uA: { value: 1 }, uH: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform vec3 uC; uniform float uA,uH; varying vec2 v; void main(){ float d=length(v-vec2(.1,-.1)), s=smoothstep(.62+uH*.2,.06,d)*(.74-uH*.25), l=smoothstep(.5,0.,length(v-vec2(.2,-.16)))*.8*uA; vec3 c=mix(vec3(.004,.006,.012),uC,l); gl_FragColor=vec4(c,max(s,l*.75)); if(gl_FragColor.a<.004) discard;
  #include <colorspace_fragment>
  }` }));
/** 황동과 옻칠: 같은 방을 비추는 매끈한 면. aM: 색과 금속인 정도 */
const HULL = hull(PLANES), HEX = i => [Math.sin(i / 6 * Math.PI * 2), Math.cos(i / 6 * Math.PI * 2)];
/** 떠 있는 보석 하나. userData: {spin 도는 몸, face 보는 사람을 향한 표시, m 재질} */
J.gem = (c, tint, down) => {
  const g = new T3.Group(), lean = new T3.Group(), b = new T3.Mesh(HULL, gemMat(tint)), sh = pool(c); lean.rotation.x = -down * .42; lean.add(b); sh.rotation.x = -Math.PI / 2; sh.renderOrder = -3;
  /* 고를 수 있는 보석: 여섯 모서리 밖의 쐐기 여섯 개 */ const ag = new T3.BufferGeometry(), ap = []; for (let i = 0; i < 6; i++) { const [x, y] = HEX(i + .5), n = [-y, x]; for (const [r, s] of [[1.2, 0], [1.5, -.2], [1.5, .2]]) ap.push(x * r + n[0] * s, y * r + n[1] * s, 0); } ag.setAttribute('position', new T3.Float32BufferAttribute(ap, 3)); const aim = new T3.Mesh(ag, new T3.MeshBasicMaterial({ color: '#ff6a50', side: T3.DoubleSide, toneMapped: false })), face = new T3.Group(); aim.visible = false; face.rotation.x = -down; face.add(aim);
  g.add(sh, lean, face); g.userData = { body: b, lean, sh, aim, face, m: b.material, c, s: .5, pulse: 0, life: 1, hot: 0, y: .3 }; return g;
};
/** 한 프레임. still이면 돌지도 떠다니지도 않는다 */
J.turn = (g, time, dt, still) => { const u = g.userData, k = still ? .35 : time, h = still ? 0 : Math.sin(time * 1.5 + (u.c.length + u.c.charCodeAt(1))) * .5 + .5; u.pulse *= Math.exp(-dt * 5); u.body.rotation.y = k * .8 + u.pulse * 1.1; u.lean.position.y = (h - .5) * .2; u.lean.scale.setScalar(1 + u.pulse * .1); u.m.uniforms.uK.value = .6 + .42 * u.life + u.pulse * .9; u.sh.position.y = (.012 - g.position.y) / g.scale.y; u.sh.material.uniforms.uH.value = h * .5; u.sh.material.uniforms.uA.value = .35 + .65 * u.life; u.aim.visible = !!u.hot; };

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
}
