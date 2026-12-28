// PROTOTYPE - NOT FOR PRODUCTION
// AI끼리 대전을 잇달아 열고 로비로 돌아오기를 되풀이하며 메모리와 그래픽 자원을 잰다. node tools/qa/soak.js 대전수 [게임폴더]
// 재는 값: 쓰레기 수집 뒤의 JS 힙(MB), three.js가 들고 있는 도형과 텍스처 수, 화면 요소 수, 남은 카드 수. 첫 줄은 대전 전 로비다.
const { chromium } = require('playwright'), path = require('path'); const [n = 6, root = path.join(__dirname, '../..')] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } }), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(root, 'index.html')); await p.waitForSelector('body[data-ready]'); const c = await p.context().newCDPSession(p); await c.send('HeapProfiler.enable'); await c.send('Performance.enable');
  // 그림은 열 장면에 한 번만 그린다. 자원을 올리고 내리는 것은 그대로다
  await p.evaluate(() => { CONFIG.speed.value = 14; const r = View.ren.render.bind(View.ren); let k = 0; View.ren.render = (s, c) => ++k % 10 ? (s.updateMatrixWorld(), c.updateMatrixWorld()) : r(s, c); });
  const row = async t => { await p.waitForTimeout(700); await c.send('HeapProfiler.collectGarbage'); const m = Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value])), g = await p.evaluate(() => ({ geo: View.ren.info.memory.geometries, tex: View.ren.info.memory.textures, cards: View.cards.size, shaders: View.ren.info.programs.length })); console.log(t.padEnd(26), 'JS힙', (m.JSHeapUsedSize / 1048576).toFixed(1), '도형', g.geo, '텍스처', g.tex, '셰이더', g.shaders, '화면요소', m.Nodes, '듣개', m.JSEventListeners, '카드', g.cards); };
  await row('시작 로비');
  for (let i = 0; i < n; i++) {
    const t0 = Date.now(); await p.evaluate(i => { Battle.auto = true; Battle.arena = ['hanok', 'sakura', 'paris', 'fleet', 'azure', 'apadana'][i % 6]; const L = App.save.decks.length; App.save.deck = i % L; App.save.foe = (i * 3 + 1) % STARTERS.length; const st = Battle.start; Battle.start = (a, b, l) => st(a, b, l, 100 + i); App.go('ready'); document.querySelector('#quick').click(); Battle.start = st; }, i);
    try { await p.waitForSelector('#sheet.result', { timeout: 120000 }); } catch { console.log('멈춤', await p.evaluate(() => [game.state?.round, game.state?.phase, document.querySelector('#main').textContent])); break; }
    const r = await p.evaluate(() => `${game.state.round}라운드 ${game.state.winner ? '패' : '승'}`); await p.evaluate(() => [...document.querySelectorAll('#sheet button')].find(b => b.textContent === '로비로').click()); await row(`${i + 1}번째 ${r} ${((Date.now() - t0) / 1000).toFixed(0)}초`);
  }
  console.log('오류', errs.length, errs[0] || ''); await b.close(); process.exit(errs.length ? 1 : 0);
})();
