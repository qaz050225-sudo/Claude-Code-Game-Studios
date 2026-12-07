// Regression: a tapped button sinks for a moment, so a finger (which never hovers) sees the press.
// Run after `npm run build`: node tests/integration/ui/press.mjs
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../../../dist/', import.meta.url).pathname;
const TYPES = { '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2', '.html': 'text/html', '.png': 'image/png', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = 'index.html';
  const f = path.join(root, u);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, hasTouch: true });
  await page.goto(`http://localhost:${srv.address().port}/?scene=settings`);
  await page.waitForTimeout(1500);
  // the text-speed option '느림' (first row); find it from the scene's own buttons
  const box = await page.evaluate(() => {
    const b = window.__camelot.director.current.buttons.find((x) => x.label === '느림');
    return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  });
  const k = 540 / 360;
  await page.touchscreen.tap(box.x * k, box.y * k);
  const down = await page.evaluate(() => {
    const b = window.__camelot.director.current.buttons.find((x) => x.label === '느림');
    return b.down || 0;
  });
  assert.ok(down > 0, `the tapped button should be pressed, down = ${down}`);
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => window.__camelot.director.current.buttons.find((x) => x.label === '느림').down || 0);
  assert.ok(after <= 0, `the press should end, down = ${after}`);
  console.log('press: ok');
} finally {
  await browser.close(); srv.close();
}
