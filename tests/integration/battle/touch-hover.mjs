// Regression (Playwright, run after `npm run build`): on a touch screen a finger's last
// position used to count as a mouse hover, so the card left under it stayed lifted and
// stole the next tap (a card "would not play"). Run: npm run test:touch
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../dist');
const T = { '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2', '.html': 'text/html', '.png': 'image/png', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = 'index.html'; const f = path.join(root, u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
const base = `http://localhost:${srv.address().port}`;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 960, height: 540 }, hasTouch: true });
await p.goto(base + '/?scene=title'); await p.waitForTimeout(1000);
await p.evaluate(() => { const g = window.__camelot.game; g.auth.account = { id: 'devtest', name: '오형택' }; g.persist(); window.__camelot.director.go('battle', { stageId: '1-3' }, true); });
await p.waitForTimeout(1500);
const k = await p.evaluate(() => document.querySelector('canvas').getBoundingClientRect().height / 360);
const info = await p.evaluate(() => { const s = window.__camelot.director.current; s.coach = null; s.queue = []; s.b.hero.will = 6;
  const sl = s.handSlots().filter((x) => x.kind === 'skill'); return sl.map((x) => ({ i: x.index, c: s.cardCenter(x.kind, x.index), n: s.b.piles.skill.hand[x.index].card.name })); });

const wig = (x, y) => p.evaluate(([x, y]) => { document.querySelector('canvas').dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerType: 'touch', bubbles: true })); }, [x, y]);
const A = info[0];
// play A with two taps, the finger wiggling a pixel each time
await p.touchscreen.tap(A.c.x * k, A.c.y * k); await wig(A.c.x * k + 1, A.c.y * k); await p.waitForTimeout(150);
const selA = await p.evaluate(() => window.__camelot.director.current.sel);
const at = await p.evaluate(() => { const s = window.__camelot.director.current; const sl = s.handSlots().find((x) => x.kind === s.sel.kind && x.index === s.sel.index); return s.placed(sl); });
await p.touchscreen.tap(at.x * k, (at.y - 20) * k); await wig(at.x * k + 1, (at.y - 20) * k); await p.waitForTimeout(1200);
const mid = await p.evaluate(() => { const s = window.__camelot.director.current; s.b.hero.will = 6; return { played: s.b.cardsPlayed, hand: s.handSlots().filter((x) => x.kind === 'skill').map((x) => ({ i: x.index, c: s.cardCenter(x.kind, x.index) })) }; });
// now tap the second skill card near its left edge
const B = mid.hand[1];
await p.touchscreen.tap((B.c.x - 14) * k, (B.c.y + 10) * k); await p.waitForTimeout(200);
const st = await p.evaluate(() => window.__camelot.director.current.sel);
const ok = st && st.index === B.i;
console.log(ok ? 'PASS touch tap selects the card under the finger' : `FAIL tap went to ${JSON.stringify(st)}, expected skill ${B.i}`);
process.exitCode = ok ? 0 : 1;
await b.close(); srv.close();
