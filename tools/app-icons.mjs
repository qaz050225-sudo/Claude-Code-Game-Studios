// Renders every app icon from the lit icon scene (src/art/app-icon.js) in Chromium:
// the PWA icons (assets/app/) and the Android launcher icons (android/app/src/main/res).
// Each size is its own render at a frame that divides it, scaled by a whole number, so
// pixels stay square and sharp (pixelcore laws 1 and 10). Usage: npm run icons
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(ROOT + '/');
const { chromium } = require('playwright');

/** [file, art frame n, whole scale, round mask] */
const JOBS = [
  ['assets/app/icon-512.png', 128, 4], ['assets/app/icon-192.png', 96, 2],
  ['assets/app/icon-maskable-512.png', 128, 4], ['assets/app/apple-touch-icon.png', 90, 2],
];
const RES = 'android/app/src/main/res';
const DENS = { mdpi: [48, 1, 54, 2], hdpi: [72, 1, 81, 2], xhdpi: [48, 2, 108, 2], xxhdpi: [72, 2, 108, 3], xxxhdpi: [96, 2, 108, 4] };
if (existsSync(resolve(ROOT, RES))) {
  for (const [d, [n, k, fn, fk]] of Object.entries(DENS)) {
    JOBS.push([`${RES}/mipmap-${d}/ic_launcher.png`, n, k]);
    JOBS.push([`${RES}/mipmap-${d}/ic_launcher_round.png`, n, k, true]);
    JOBS.push([`${RES}/mipmap-${d}/ic_launcher_foreground.png`, fn, fk]);
  }
}

const bundle = await build({ entryPoints: [resolve(ROOT, 'src/art/app-icon.js')], bundle: true, format: 'iife', globalName: 'ICON', write: false });
const b = await chromium.launch();
const page = await b.newPage();
await page.setContent('<!doctype html><body></body>');
await page.addScriptTag({ content: bundle.outputFiles[0].text });
for (const [file, n, k, round] of JOBS) {
  const url = await page.evaluate(([n, k, round]) => {
    const art = window.ICON.paintAppIcon(n);
    const c = document.createElement('canvas');
    c.width = c.height = n * k;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    if (round) { g.beginPath(); g.arc(n * k / 2, n * k / 2, n * k / 2, 0, Math.PI * 2); g.clip(); }
    g.drawImage(art, 0, 0, n * k, n * k);
    return c.toDataURL('image/png');
  }, [n, k, !!round]);
  const out = resolve(ROOT, file);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
  console.log(`${file} · ${n}px ×${k}`);
}
await b.close();
// the adaptive icon's background behind the foreground layer: the dusk's darkest band
const bg = resolve(ROOT, `${RES}/values/ic_launcher_background.xml`);
if (existsSync(dirname(bg))) writeFileSync(bg, '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#120A1A</color>\n</resources>\n');
