// PROTOTYPE - NOT FOR PRODUCTION
// Question: 영웅 2명의 자리를 바꿔 가며 상대 영웅 2명을 쓰러뜨리는 카드 대전이 재미있는가?
// Date: 2026-12-30
// 카드 가공. 홀로그램, 프리즘, 영웅의 금속, 그리고 카드가 타거나 부서져 사라지는 셰이더 조각.
// 그림 색은 plate.js가 찍은 그대로 두고 그 위에 빛만 더한다. 무지개를 칠하지 않는다. 홈의 방향과 간격, 빛과 시선의 각도에서 파장이 정해진다(회절격자).
// 규칙과 카드 데이터는 읽기만 한다.
{
const F = globalThis.Finish = {};
F.NONE = 0; F.HOLO = 1; F.PRISM = 2; F.METAL = 3; F.CROWN = 4;
F.NAME = ['', '홀로그램', '프리즘', '금속', '금속과 프리즘'];
/** 어떤 가공을 쓰는지. 비용이 큰 카드일수록 귀하다: 유닛 5~6과 주문 4는 홀로그램, 유닛 7 이상과 주문 5 이상은 프리즘. 영웅은 금속이고 진화하면 배경이 프리즘이 된다 */
F.of = (id, o = {}) => { const d = DEFS[id]; if (!d) return 0; if (d.type === 'hero') return o.dead ? 0 : o.evolved ? F.CROWN : F.METAL; const n = d.cost + (d.type === 'spell' ? 1 : 0); return d.fixed ? 0 : n >= (d.type === 'spell' ? 6 : 7) ? F.PRISM : n >= 5 ? F.HOLO : 0; };
/** 빛. 판에 누운 카드(lie)와 눈앞에 선 카드(face)는 비추는 등이 다르다. 둘 다 거울 방향에서 조금 비켜 천천히 오간다 */
F.lie = { value: null }; F.face = { value: null }; F.time = { value: 0 };
F.tick = (t, cam, calm) => { const a = calm ? 0 : Math.sin(t * .42) * .16, b = calm ? 0 : Math.cos(t * .31) * .09; F.time.value = t; F.lie.value ??= new THREE.Vector3(); F.face.value ??= new THREE.Vector3(); F.lie.value.set(-.36 + a, .82, -.36 + b).normalize(); F.face.value.set(-.34 + a, .42 + b, 1).normalize().applyQuaternion(cam.quaternion); };

F.VERT = `uniform vec4 uBurn; uniform float uShard,uDis; uniform vec3 uGo; attribute vec3 aC,aB; attribute vec2 aT; varying vec3 vW,vX,vY,vB; varying float vS,vF,vG,vR;
  float front(vec2 p,float n){ return uBurn.x*1.46-.20-(length((p-uBurn.yz)*vec2(1.,.82))/1.45+n); }
  vec3 ruin(vec3 p){ vS=0.; vB=aB; vR=aC.z; vF=vG=-1.;
    if(uBurn.x>0.){ vF=front(p.xy,aT.x); vG=front(aC.xy,aT.y); float k=smoothstep(-.10,.30,vF); p.z+=k*(.05+.10*aT.x*3.); p.xy*=1.-.05*k; } /* 탄 자리는 오그라들며 말려 오른다 */
    if(uShard>.5&&uDis>0.){ float o=(length(aC.xy*vec2(1.,.7))*.7+aC.z*.55), t=clamp((uDis*1.9-o)/.85,0.,1.); if(t<=0.) return p; /* 아직 멀쩡한 조각은 제자리 그대로 */ t=.10+.90*t; float e=t*t*(3.-2.*t); /* 금은 한 번에 쩍 벌어진다 */ vS=t; vec2 q=p.xy-aC.xy; float r=(aC.z-.5)*5.*e, c=cos(r), s=sin(r); float ax=aC.z*19., ca=cos(ax), sa=sin(ax); q=mat2(ca,-sa,sa,ca)*q; q.x*=mix(1.,cos(e*4.7*(aC.z+.4)),step(.001,t)); q=mat2(ca,sa,-sa,ca)*q; q=mat2(c,-s,s,c)*q*(1.-pow(e,aC.y<-.18?1.1:2.))*(t>0.?.94:1.); p.xy=aC.xy*(1.+uGo.z*e)+vec2(sin(aC.z*40.)*.09*e,.06*e*e)+uGo.xy*e*e*(.5+.5*aC.z)+q; p.z+=(.18+.5*aC.z)*e; }
    return p; }
`;
F.FRAG = `uniform sampler2D uMk; uniform float uKind,uSeed,uFT,uFoil,uShard; uniform vec3 uLit; uniform vec4 uBurn; varying vec3 vW,vX,vY,vB; varying float vS,vF,vG,vR;
  float h1(float n){ return fract(sin(n*127.1+uSeed)*43758.5453); }
  float lum(vec3 c){ return dot(c,vec3(.3,.6,.1)); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+1.),f.x),f.y); }
  /* 색상환을 따라 돌린다. 밝기는 거의 그대로다 */
  vec3 turn(vec3 c,float a){ vec3 k=vec3(.57735); return max(c*cos(a)+cross(k,c)*sin(a)+k*dot(k,c)*(1.-cos(a)),0.); }
  /* 어두운 노랑은 겨자색이 된다. 어두울수록 주홍과 분홍 쪽으로 보낸다 */
  vec3 ripe(vec3 c,float bl){ float m=max(0.,min(c.r,c.g)-c.b), k=1.-smoothstep(.45,.95,lum(c)); return c+vec3(.05,-.34,bl)*m*k; }
  /* 파장(nm)을 색으로. 눈의 세 감도를 종 모양 셋으로 줄였다 */
  vec3 spec(float l){ vec3 x=(vec3(l)-vec3(604.,545.,456.))/vec3(38.,37.,28.); vec3 c=exp(-.5*x*x); c.r+=.22*exp(-.5*pow((l-432.)/18.,2.)); return c; }
  /* 반사 회절격자: q는 빛과 시선을 더한 벡터의 접선 성분. 홈을 가로지르는 몫이 파장을, 홈을 따르는 몫이 세기를 정한다 */
  vec3 grate(vec2 q,float an,float pitch,float sig){ vec2 T=vec2(cos(an),sin(an)); float a=abs(dot(q,T)), b=dot(q,vec2(-T.y,T.x)); return (spec(pitch*a)+spec(pitch*a*.5)*.52+spec(pitch*a*.3333)*.24)*exp(-.5*b*b/(sig*sig)); }
  /* 서로 다른 각도의 금 세 벌이 만드는 조각. xy: 조각의 난수 둘, z: 가장 가까운 금까지의 거리(화면 픽셀), w: 셋째 난수. 금의 간격은 고르지 않다 */
  vec4 cutg(vec2 p){ float id=0.,m=9.; for(int i=0;i<3;i++){ float f=float(i), an=.36+f*1.09+h1(f)*.35, k=3.0+f*.5, c=dot(p,vec2(cos(an),sin(an)))*k+h1(f+4.)*7., fw=length(vec2(dFdx(c),dFdy(c)))+1e-5, n=floor(c), j=(h1(n+f*31.)-.5)*.6, r=c-n; if(r<.5+j) { m=min(m,min(r+.5-(h1(n-1.+f*31.)-.5)*.6,.5+j-r)/fw); id+=n*(17.3+f*23.7); } else { m=min(m,min(r-.5-j,1.5+(h1(n+1.+f*31.)-.5)*.6-r)/fw); id+=(n+1.)*(17.3+f*23.7); } } return vec4(h21(vec2(id,uSeed+3.)),h21(vec2(uSeed+9.,id*1.7)),m,h21(vec2(id*.7,uSeed+21.))); }
  /* 금: 밝기 하나로 청동에서 노란 흰빛까지 */
  vec3 gild(float l,float pale){ vec3 a=mix(vec3(.085,.032,.008),vec3(.56,.285,.05),smoothstep(.0,.30,l)); a=mix(a,mix(vec3(1.,.67,.17),vec3(.98,.74,.34),pale),smoothstep(.24,.62,l)); return mix(a,vec3(1.,.95,.72),smoothstep(.62,1.15,l)); }
  vec3 foil(vec3 c,vec2 v){
    vec2 uv=v/vec2(1.,1.4)+.5; vec4 k=texture2D(uMk,vec2(uv.x*.5,uv.y)), nn=texture2D(uMk,vec2(uv.x*.5+.5,uv.y));
    vec3 X=normalize(vX),Y=normalize(vY),N=normalize(cross(X,Y)),V=normalize(cameraPosition-vW),L=uLit; vec2 wo=vec2(dot(V,X),dot(V,Y)),wi=vec2(dot(L,X),dot(L,Y)),q=wo+wi; float nl=max(0.,dot(N,L)), px=length(vec2(dFdx(v.y),dFdy(v.y))), tiny=smoothstep(.0062,.0105,px); /* 전투판의 작은 카드 */
    float bg=smoothstep(.62,.95,k.r), met=k.g, l0=lum(c); vec3 a=vec3(0.), base=c; bool prism=(uKind>1.5&&uKind<2.5)||uKind>3.5;
    if(uKind<1.5){ vec2 q0=q; q=vec2(-.14,.17)+q*.58; /* 홈이 성긴 박: 기울여도 띠가 천천히 흐르고 꺼지지 않는다 */ /* 홀로그램: 인물 뒤 배경만 박이다. 무지개는 비스듬한 색면으로 또박또박 끊기고, 깎은 마름모가 더 깊은 곳에 떠 있다 */
      vec2 p1=v-wo*.12, p2=v-wo*.34; float c1=dot(p1,vec2(.86,.51))*8.5, n1=floor(c1), j=(h1(n1)-.5)*.6; float st=c1-n1<.5+j?n1:n1+1., pos=st/8.5; vec3 g=grate(q+vec2(-.63,.78)*(pos*.62),2.25,1000.,.95);
      float fl=.80+.40*h1(st+17.); float hx=dot(q,vec2(-.63,.78))+pos*.62-.12, cr=abs(c1-n1-.5-j)/8.5; a=(ripe(g,.26)*1.04+vec3(.20,.21,.24)*exp(-hx*hx*18.))*fl*bg; float rn=h1(st+n1+61.); a+=vec3(.85,.90,1.)*(1.-smoothstep(px*.6+.004*rn,px*1.4+.0016+.0065*rn,cr))*step(.58,rn)*exp(-hx*hx*5.)*.60*bg*(1.-tiny); /* 띠의 꺾인 자리만 은빛으로 선다 */
      vec2 h=p2*vec2(5.2,3.9); h.x+=.5*mod(floor(h.y),2.); vec2 ce=floor(h), f=fract(h)-.5; float rr=h21(ce+uSeed), sz=.20+.24*h21(ce+uSeed+5.), dm=abs(f.x)*1.25+abs(f.y); float on=step(.52,rr)*step(dm,sz); float fc=f.x<0.?(f.y>0.?1.25:.75):(f.y>0.?.95:.45); if(dm<sz*.42) fc=1.45;
      a+=(grate(q+vec2(rr-.5,.5-rr)*.35,2.25+(rr-.75)*1.6,1040.,.8)*1.25+.10)*fc*on*bg*(1.-tiny);
      a+=grate(q+(nn.xy-.5)*.9,2.25,1000.,.8)*met*.42; }
    if(prism){ /* 프리즘: 깎은 유리. 조각마다 홈의 방향과 간격이 달라 제 색 둘레의 다른 빛으로 꺾이고, 각도가 맞은 몇 조각만 하얗게 번쩍인다 */
      vec2 p=v-wo*.07; vec4 s=cutg(p); float T=s.w*3.1416, ph=abs(fract((900.+620.*s.x)*abs(dot(q,vec2(cos(T),sin(T))))/520.+s.y+dot(p,vec2(cos(T),sin(T)))*.30)*2.-1.)*2.-1.; float warm=smoothstep(-.02,.14,c.r-c.b), an=ph*(ph>0.?mix(.95,.26,warm):mix(.95,.40,warm))*mix(1.,.20,tiny);
      vec3 t=turn(c,an); float lt=lum(t); t=ripe(max(mix(vec3(lt),t,1.28-.16*warm),0.),.04); t.b=mix(t.b,min(t.b,t.r*.055+t.g*.62),warm*.92); /* 붉은 배경은 진분홍이 아니라 진홍에 머문다 */ float val=mix(.70,1.42,smoothstep(-1.,1.,sin(dot(q,vec2(cos(T*2.),sin(T*2.)))*6.+s.x*6.283))); t*=l0/max(lt,.02)*val; t+=spec(470.+150.*s.x)*.045*val;
      vec2 d=fract(q*1.15+s.xy)-.5; float gl=exp(-dot(d,d)*26.)*(s.w>.78?.62:.94), /* 밝기는 조각마다 한 값이다 */ edge=1.-smoothstep(.5,1.8,s.z); vec3 fire=spec(445.+215.*fract(dot(p,vec2(cos(T),sin(T)))*2.6+s.y));
      t=mix(t,t*.7+fire*.62+vec3(.24),smoothstep(.12,.55,gl)*(1.-.45*tiny)); t=mix(t,vec3(1.,.99,.96),smoothstep(.55,.95,gl)*mix(.52,.30,tiny)); t+=(fire*.5+.25)*edge*smoothstep(.08,.5,gl)+vec3(.045)*edge*(1.-tiny);
      c=mix(c,t,bg); if(uKind<2.5) a+=grate(q+(nn.xy-.5)*1.1,2.25+1.2*v.y,1060.,.75)*met*.85; }
    if(uKind>2.5){ /* 영웅의 틀: 결을 낸 금. 색면이 바라보는 쪽마다 비치는 것이 다르고, 좁은 빛줄기 하나가 틀을 타고 지난다 */
      vec2 n=(nn.xy-.502)*1.5; float nl2=length(n); vec3 Nn=normalize(vec3(n,1.)), Vt=vec3(wo,max(.05,dot(V,N))), Rf=reflect(-Vt,Nn); float acr=nl2>.1?dot(v,n/nl2):v.y, alo=nl2>.1?dot(v,vec2(-n.y,n.x)/nl2):v.x, kg=1.-smoothstep(.35,1.1,px*210.); float gr=(vn(vec2(alo*1.3,acr*210.))-.5)*kg;
      float en=smoothstep(-.55,.85,Rf.y+.45*Rf.x+dot(wi,vec2(.5,.3))), pale=step(3.5,uKind), z=(v.x*.80+v.y*.46+q.x*.95+q.y*.55)/mix(1.35,.92,pale); z=fract(z)-.5; z*=mix(1.35,.92,pale); float ray=exp(-z*z/.0011)+.30*exp(-z*z/.012);
      float l=l0*mix(.62,1.42,en)*(1.+gr*.30)+ray*(.40+.55*l0)*(1.+gr*.5); c=mix(c,mix(c,gild(l,pale),.86),met*uFoil); a+=vec3(1.,.95,.85)*k.b*exp(-dot(q-.1,q-.1)*9.)*.5;
      if(pale<.5){ vec2 p=v-wo*.05; vec4 s=cutg(p); vec2 d=fract(q*1.0+s.xy)-.5; float gl=smoothstep(.10,.9,exp(-dot(d,d)*22.)); c=mix(c,c*1.25+vec3(.09,.040,.008),bg*gl*.75); c*=1.+(s.w-.5)*.12*bg; } } /* 바탕의 금박 결 */
    a*=uFoil*mix(1.,.62,tiny); float cv=min(1.,max(a.r,max(a.g,a.b))); vec3 r=c*(1.-.34*cv)+a*(.26+c*.95); /* 잉크 아래 은박이 비친다 */
    float m=max(r.r,max(r.g,r.b)); if(m>1.) r=mix(r/m,vec3(1.),min(.55,(m-1.)*.35)); float cap=(l0*1.14+.012)/max(lum(r),.001); return mix(base,r*mix(1.,min(1.,cap),tiny*bg),uFoil); }
`;
/** 불탄 자리의 색. 앞면 셰이더의 main에서 부른다. 타는 모양은 세모 격자를 따라 꺾이고, 그을음도 세모 하나씩 어두워진다 */
F.RUIN = `if(uBurn.x>0.){ float eat=.21+.05*vR; float gr=length(vec2(dFdx(vF),dFdy(vF)))+1e-5, d=(eat-vF)/gr*length(vec2(dFdx(v.y),dFdy(v.y))), px=length(vec2(dFdx(v.y),dFdy(v.y))); if(d<-px*.6) discard; l.a*=clamp(d/px+.6,0.,1.); float g1=step(-.10+.05*vR,vG), g2=step(-.02+.04*vR,vG), g3=step(.06,vG);
      c=mix(c,c*vec3(.72,.50,.33),g1); c=mix(c,c*vec3(.42,.26,.16)+vec3(.030,.010,.002),g2); float ash=.6+.9*vR; c=mix(c,vec3(.034,.022,.017)*ash+vec3(.016)*step(.8,vR),g3);
      float w=min(vB.x,min(vB.y,vB.z)), e=length(vec2(dFdx(w),dFdy(w))); c+=vec3(.95,.19,.02)*(1.-smoothstep(e*.5,e*1.6,w))*g3*smoothstep(.20,.06,vG)*step(.35,vR)*mix(.8,.22,smoothstep(.0062,.0105,px)); /* 작은 카드에서는 금 간 선을 죽인다 */ c=mix(c,mix(vec3(1.,.30,.03),vec3(.42,.05,.01),smoothstep(.06,.15,vG)),g3*step(.86,vR)*smoothstep(.19,.08,vG));
      c=mix(c,vec3(.93,.17,.02),g3*smoothstep(.024+px,.022,d)); c=mix(c,vec3(1.,.72,.25),g3*smoothstep(.010+px,.009,d)); }
    if(vS>0.){ vec3 sp=spec(430.+230.*fract(vS*.9+v.x*.35+v.y*.4))*.9+.12; float lit=.72+.5*vR; vec3 fx=mix(uLine,vec3(1.),.35*lit)*lit; c=mix(c*(1.+.9*vS*smoothstep(.62,.95,abs(sin(vS*5.+vR*9.)))),uKind>.5?mix(fx,sp,.62):fx,smoothstep(.30,.95,vS)*.46); }`;
/** 불길. 혀의 뿌리는 늘 지금 타는 선 위에 있고(각도마다 선까지의 거리를 푼다) 선과 함께 옮겨 간다. 한 겹은 한 색이라 이웃한 혀가 한 덩어리로 이어진다. 밝은 심은 큰 혀에만 있다 */
F.flame = () => new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, transparent: true, side: THREE.DoubleSide, uniforms: { uBurn: { value: null }, uFT: F.time, uHalf: { value: .66 }, uGrid: { value: null }, uOut: { value: 1 } },
  vertexShader: `uniform vec4 uBurn; uniform float uFT,uHalf,uGrid[30],uOut; attribute vec4 aO; attribute float aL; varying float vL; float h(float n){ return fract(sin(n*91.7+3.1)*47453.5); }
    float at(int a,int b){ return uGrid[clamp(b,0,5)*5+clamp(a,0,4)]; }
    float wave(vec2 p){ vec2 q=clamp(vec2(p.x+.5,p.y/1.4+.5),0.,1.)*vec2(3.99,4.99), i=floor(q), f=q-i; int a=int(i.x), b=int(i.y); return (mix(mix(at(a,b),at(a+1,b),f.x),mix(at(a,b+1),at(a+1,b+1),f.x),f.y)-.5)*.42; }
    void main(){ float cyc=uFT*(1.9+1.1*aO.y)+aO.z*7., id=floor(cyc), ph=cyc-id, r=h(id+aO.x*13.), an=aO.x+(h(id*1.7+aO.z*31.)-.5)*.30; vec2 dir=vec2(cos(an),sin(an)/.82), c; float f=uBurn.x*1.46-.20, d=max(0.,f-.15)*1.45; for(int i=0;i<5;i++){ c=uBurn.yz+dir*d; d=mix(d,max(0.,(f-.15-wave(c))*1.45),.7); } c=uBurn.yz+dir*d;
      float in1=(1.-smoothstep(.44,.51,abs(c.x)))*(1.-smoothstep(uHalf-.03,uHalf+.03,c.y))*smoothstep(-uHalf-.01,-uHalf+.05,c.y), big=mix(.42,1.30,r*r*r+.18*step(.80,aO.w)), g=smoothstep(0.,.30,ph)*(1.-smoothstep(.55,1.,ph)); g=.30+.70*g; g*=in1*smoothstep(.0,.35,f+.10)*mix(.55,1.,smoothstep(-.35,.45,dir.y))*uOut; big*=1.-.35*smoothstep(uHalf-.36,uHalf,c.y);
      vec2 p=position.xy; p.x*=fract(aO.z*13.7+id*.5)<.5?-1.:1.; float sc=aL<.5?1.:aL<1.5?.64:.34*step(.92,big); p.y=(p.y+.30)*sc-.30; p.x*=aL<.5?1.:aL<1.5?.70:.40; float y=max(p.y,0.); p.x+=y*y*(sin(uFT*9.+aO.z*40.)*.30+.14*sin(uFT*21.+aO.y*9.))+y*(aO.y-.5)*.55; p*=vec2(.235,.385)*big*vec2((.55+.45*g)*smoothstep(0.,.10,g),g); /* 꺼진 혀는 너비도 없앤다 */ vL=aL; gl_Position=projectionMatrix*modelViewMatrix*vec4(p+c,.02,1.); }`,
  fragmentShader: `varying float vL; void main(){ vec3 c=vL<.5?vec3(.80,.085,.012):vL<1.5?vec3(1.,.33,.026):vec3(1.,.74,.27); gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }` });
/** 타는 카드와 불길의 모양. 어긋난 세모 격자 하나에서 둘 다 나온다. 세 벌을 돌려 쓴다 */
F.tinder = (() => { const all = []; return i => all[i] ??= (() => { let s = 911 + i * 7919; const r = () => (s = s * 16807 % 2147483647) / 2147483647, nx = 11, ny = 15, P = []; r();
  const grid = [...Array(5 * 6)].map(r), wave = (x, y) => { const u = x * 3.99, v = y * 4.99, a = u | 0, b = v | 0, f = u - a, g = v - b, at = (p, q) => grid[q * 5 + p]; return (at(a, b) * (1 - f) + at(a + 1, b) * f) * (1 - g) + (at(a, b + 1) * (1 - f) + at(a + 1, b + 1) * f) * g; };
  for (let j = 0; j <= ny; j++) for (let k = 0; k <= nx; k++) { const x = k / nx, y = j / ny; P.push([x - .5 + (k % nx ? (r() - .5) * .062 + (j % 2 ? .02 : -.02) : 0), (y - .5) * 1.4 + (j % ny ? (r() - .5) * .062 : 0), (wave(x, y) - .5) * .42 + (r() - .5) * .10]); }
  const at = (k, j) => P[j * (nx + 1) + k], pos = [], uv = [], ac = [], ab = [], tt = []; for (let j = 0; j < ny; j++) for (let k = 0; k < nx; k++) { const a = at(k, j), b = at(k + 1, j), c = at(k + 1, j + 1), d = at(k, j + 1); for (const t of ((k + j) % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]])) { const m = [0, 1, 2].map(z => (t[0][z] + t[1][z] + t[2][z]) / 3), q = r(); t.forEach(([x, y, n], z) => { pos.push(x, y, 0); uv.push(x + .5, y / 1.4 + .5); ac.push(m[0], m[1], q); ab.push(+(z === 0), +(z === 1), +(z === 2)); tt.push(n, m[2]); }); } }
  const A = (g, n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)), card = new THREE.BufferGeometry(), fire = new THREE.BufferGeometry(); A(card, 'position', pos, 3); A(card, 'uv', uv, 2); A(card, 'aC', ac, 3); A(card, 'aB', ab, 3); A(card, 'aT', tt, 2);
  /* 혀의 윤곽 네 가지: 외갈래, 두 갈래, 낮고 넓은 것, 휜 것. 밑은 쐐기라 타는 선에 박힌다 */
  const S = [[[0, -.34], [-.20, .02], [-.27, .30], [-.13, .56], [.10, 1.28], [.07, .62], [.22, .30], [.18, .0]], [[0, -.34], [-.32, .03], [-.44, .30], [-.38, .82], [-.15, .44], [.13, 1.06], [.17, .55], [.42, .42], [.32, .04]], [[0, -.26], [-.52, .04], [-.68, .44], [-.36, .28], [-.12, .70], [.06, .32], [.36, .54], [.38, .22], [.64, .08]], [[0, -.34], [-.27, .0], [-.38, .38], [-.10, .64], [-.26, 1.04], [.17, .72], [.33, .36], [.24, .02]]], fp = [], fo = [], fl = [], N = 104, up = 82, /* 불은 아래 귀퉁이에서 붙으므로 혀는 거의 위쪽 반에 둔다 */ seeds = [...Array(N)].map((_, i) => [i < up ? -.25 + (i + r()) / up * (Math.PI + .5) : Math.PI + .25 + (i - up + r()) / (N - up) * (Math.PI - .5), r(), r(), r()]);
  for (let L = 0; L < 3; L++) seeds.forEach((q, i) => { const s = S[(i * 5 + (i >> 2)) % 4]; for (let z = 0; z < s.length; z++) for (const [x, y] of [[0, .12], s[z], s[(z + 1) % s.length]]) { fp.push(x, y, 0); fo.push(...q); fl.push(L); } }); A(fire, 'position', fp, 3); A(fire, 'aO', fo, 4); A(fire, 'aL', fl, 1);
  return { card, fire, grid }; })(); })();
/** 조각나 흩어지는 카드의 모양: 어긋난 격자를 세모로 나눈다. aC: 세모의 가운데와 난수 */
F.shards = (() => { let g; return () => g ??= (() => { let s = 77; const r = () => (s = s * 16807 % 2147483647) / 2147483647, nx = 7, ny = 10, P = [], pos = [], uv = [], ac = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) P.push([(i / nx - .5) + (i % nx ? (r() - .5) * .10 : 0), (j / ny - .5) * 1.4 + (j % ny ? (r() - .5) * .10 : 0)]); const at = (i, j) => P[j * (nx + 1) + i]; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); for (const t of (r() < .5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]])) { const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3, k = r(); for (const [x, y] of t) { pos.push(x, y, 0); uv.push(x + .5, y / 1.4 + .5); ac.push(cx, cy, k); } } } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setAttribute('aC', new THREE.Float32BufferAttribute(ac, 3)); return G; })(); })();
}
