// Opens the built game (dist/) in headless Chromium, visits each screen and saves a
// screenshot to production/qa/evidence/. Prints any console errors.
// Usage: npm run build && node tools/shots.mjs [outDir]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { extname, join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = process.argv[2] || 'production/qa/evidence/step1-3';
mkdirSync(out, { recursive: true });

const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.md': 'text/plain' };
const server = createServer((req, res) => {
  const path = join('dist', decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!existsSync(path)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' });
  res.end(readFileSync(path));
}).listen(0);
const base = `http://localhost:${server.address().port}/`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

async function shot(name, query, prep, wait = 900) {
  await page.goto(`${base}?${query}`);
  await page.waitForFunction(() => window.__camelot);
  await page.evaluate(() => { window.__camelot.game.save.settings.textSpeed = 'instant'; });
  if (prep) await page.evaluate(prep);
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log('shot', name);
}

/** Jumps the dialogue to the first command matching a test, then plays it. */
const jump = (stageId, test, extra = 0) => `(() => {
  const g = window.__camelot; const s = g.game.stages.find(x => x.id === '${stageId}');
  const i = s.commands.findIndex(${test});
  g.director.go('dialogue', { stageId: '${stageId}', at: Math.max(0, i - ${extra}) }, true);
})()`;

await shot('01-title', '');
await shot('02-lobby', 'scene=lobby');
await shot('03-lobby-merlin', 'scene=lobby', '(() => { const s = window.__camelot.director.current; s.cycle(1); })()');
await shot('04-settings', 'scene=settings');
await shot('05-story-select', 'scene=story');
await shot('06-cg-posting-order', 'scene=dialogue&stage=0-1', jump('0-1', "c => c.type === 'cg'"));
await shot('07-train-conductor', 'scene=dialogue&stage=0-1', jump('0-1', "c => c.text && c.text.includes('몸조심하십쇼')"));
await shot('08-street-dusk-narration', 'scene=dialogue&stage=0-1', jump('0-1', "c => c.text && c.text.includes('생각보다 평범하다')"));
await shot('09-office-chief', 'scene=dialogue&stage=0-2', jump('0-2', "c => c.text && c.text.includes('1조. 나모랑 다녀')"));
await shot('10-office-three-cast', 'scene=dialogue&stage=0-2', jump('0-2', "c => c.text && c.text.includes('귀찮으면 귀찮다고')"));
await shot('11-alley-thugs', 'scene=dialogue&stage=0-2', jump('0-2', "c => c.text && c.text.includes('강제로 내려놓게')"));
await shot('12-battle-stop', 'scene=dialogue&stage=0-2', jump('0-2', "c => c.type === 'battle'"));
await shot('13-cg-fallen', 'scene=dialogue&stage=0-7', jump('0-7', "c => c.type === 'cg'"));
await shot('14-merlin-banner', 'scene=dialogue&stage=1-1', `${jump('1-1', "c => c.type === 'direction' && c.text.includes('멀린 등장')")}; setTimeout(()=>{}, 0)`);
await shot('15-round-table', 'scene=dialogue&stage=1-1', jump('1-1', "c => c.text && c.text.includes('어떻게 알았어요')"));
await shot('16-log', 'scene=dialogue&stage=0-2', `${jump('0-2', "c => c.text && c.text.includes('조금 많습니다')")}; window.__camelot.director.current.showLog = true`);
await shot('17-stage-clear', 'scene=dialogue&stage=0-1', `${jump('0-1', "c => c.type === 'direction' && c.text.includes('끝')")}`, 2600);

await browser.close();
server.close();
console.log(errors.length ? `console errors:\n${errors.join('\n')}` : 'no console errors');
