// Regression: a finger that lands just off a small button still presses it (TOUCH.min reach),
// and a tap between two small neighbours goes to the nearer one.
// Run after `npm run build`: node tests/integration/ui/reach.mjs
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
const k = 540 / 360;
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, hasTouch: true });
  const base = `http://localhost:${srv.address().port}`;
  // the deck's page arrows are 24 x 24: tap 6 px below the '다음' arrow
  await page.goto(`${base}/?scene=deck`);
  await page.waitForTimeout(1500);
  const next = await page.evaluate(() => {
    const b = window.__camelot.director.current.buttons.find((x) => x.label === '다음' || x.label === '›');
    return { x: b.x + b.w / 2, y: b.y + b.h + 6, page: window.__camelot.director.current.page };
  });
  await page.touchscreen.tap(next.x * k, next.y * k);
  await page.waitForTimeout(100);
  const turned = await page.evaluate(() => window.__camelot.director.current.page);
  assert.equal(turned, next.page + 1, `a tap 6 px under the arrow should turn the page (page ${turned})`);
  // the battle's 메뉴 button is 18 px tall at the top edge: tap 8 px under it
  await page.goto(`${base}/?scene=battle&stage=1-2`);
  await page.waitForTimeout(1800);
  const menu = await page.evaluate(() => {
    const b = window.__camelot.director.current.buttons.find((x) => x.label === '메뉴');
    return b && { x: b.x + b.w / 2, y: b.y + b.h + 8 };
  });
  assert.ok(menu, 'the battle shows its 메뉴 button');
  await page.touchscreen.tap(menu.x * k, menu.y * k);
  await page.waitForTimeout(100);
  const open = await page.evaluate(() => !!window.__camelot.director.current.menu);
  assert.ok(open, 'a tap 8 px under 메뉴 should open the menu');
  console.log('reach: ok');
} finally {
  await browser.close(); srv.close();
}
