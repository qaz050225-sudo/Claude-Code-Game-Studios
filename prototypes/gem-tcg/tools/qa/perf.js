// PROTOTYPE - NOT FOR PRODUCTION
// 로딩과 프레임을 잰다. node tools/qa/perf.js [게임폴더] [WxH]
// 그래픽 장치가 없는 컴퓨터에서는 CPU로 그리므로 초당 프레임은 실제 기기의 값이 아니다. 같은 컴퓨터에서 앞뒤를 견줄 때만 쓴다.
// '계산'은 그리기를 뺀 화면 갱신 한 번의 자바스크립트 시간이라 실제 기기와 가장 비슷한 값이다.
const { chromium } = require('playwright'), path = require('path'); const [root = path.join(__dirname, '../..'), size = '1280x720'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] }), p = await b.newPage({ viewport: { width: w, height: h } }), t0 = Date.now();
  await p.goto('file://' + path.resolve(root, 'index.html')); await p.waitForSelector('body[data-ready]'); const load = Date.now() - t0; await p.waitForTimeout(2500);
  const run = (name, sec) => p.evaluate(async ([name, sec]) => {
    const V = View, T = [], J = []; let last = performance.now(); const end = last + sec * 1000;
    await new Promise(r => { const f = t => { T.push(t - last); last = t; t < end ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(t => { last = t; requestAnimationFrame(f); }); });
    const i = V.ren.info, draws = i.render.calls, tris = i.render.triangles, o = V.ren.render; V.manual = true; V.ren.render = (s, c) => { s.updateMatrixWorld(); c.updateMatrixWorld(); }; for (let k = 0; k < 400; k++) { const a = performance.now(); V.frame(1 / 60); J.push(performance.now() - a); } V.ren.render = o; V.manual = false;
    const q = (L, x) => [...L].sort((a, b) => a - b)[Math.floor(L.length * x)].toFixed(2), av = L => (L.reduce((a, b) => a + b, 0) / L.length).toFixed(2);
    return `${name.padEnd(6)} 프레임 평균 ${av(T)}ms 느린5% ${q(T, .95)}ms  계산 평균 ${av(J)}ms 느린1% ${q(J, .99)}ms  그리기 호출 ${draws}  삼각형 ${tris}  텍스처 ${i.memory.textures}`;
  }, [name, sec]);
  console.log(size, '로딩', load + 'ms'); console.log(await run('로비', 6));
  const t1 = Date.now(); await p.evaluate(() => { CONFIG.speed.value = 12; Battle.arena = 'hanok'; const st = Battle.start; Battle.start = (a, b, l) => st(a, b, l, 7); App.go('ready'); document.querySelector('#quick').click(); }); await p.waitForFunction(() => /이대로/.test(document.querySelector('#main').textContent) && !document.querySelector('#main').disabled, null, { timeout: 60000 }); console.log('대전 열기', Date.now() - t1 + 'ms');
  await p.evaluate(async () => { let s; for (let k = 11; k < 60; k++) { s = Engine.create({ decks: [STARTERS[0], STARTERS[1]], seed: k, first: 0 }); s.quiet = true; for (const q of [0, 1]) Engine.act(s, q, { type: 'mulligan', uids: [] }); for (let i = 0; i < 900 && s.winner === null && !(s.round >= 7 && s.phase === 'main' && s.turn === 0 && s.P[0].field.length > 2); i++) { Engine.act(s, s.turn, aiAct(s, s.turn, 2)); s.ev = []; } if (s.winner === null) break; } s.quiet = false; await Battle.load(s); }); await p.waitForTimeout(1500);
  console.log(await run('전장', 6)); await b.close();
})();
