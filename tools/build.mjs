// Builds the game into dist/: one bundled script, the page, the pixel fonts, the portraits and the music.
// `node tools/build.mjs` builds once; `--serve` rebuilds on change and serves dist/.
import * as esbuild from 'esbuild';
import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';

const serve = process.argv.includes('--serve');
const out = 'dist';

rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/fonts`, { recursive: true });
cpSync('src/index.html', `${out}/index.html`);
for (const f of ['Galmuri11.woff2', 'Galmuri11-Bold.woff2', 'Galmuri9.woff2', 'OFL.md']) {
  cpSync(`assets/fonts/${f}`, `${out}/fonts/${f}`);
}
cpSync('assets/portraits', `${out}/portraits`, { recursive: true });
cpSync('assets/music', `${out}/music`, { recursive: true });
// installable app: manifest and icons (the service worker is written after the bundle)
cpSync('src/manifest.webmanifest', `${out}/manifest.webmanifest`);
cpSync('assets/app', `${out}/app`, { recursive: true });

/** Every file under dist/, as page-relative paths (the service worker caches them). */
function listFiles(dir, base = '') {
  return readdirSync(dir).flatMap((f) => {
    const p = `${dir}/${f}`;
    return statSync(p).isDirectory() ? listFiles(p, `${base}${f}/`) : [`${base}${f}`];
  });
}
/** Writes dist/sw.js with the file list and a version hashed from their bytes. */
function writeServiceWorker() {
  const files = listFiles(out).filter((f) => f !== 'sw.js' && !f.endsWith('.md'));
  const h = createHash('sha1');
  for (const f of files.sort()) h.update(f).update(readFileSync(`${out}/${f}`));
  const sw = readFileSync('src/sw.js', 'utf8')
    .replace('__VERSION__', h.digest('hex').slice(0, 12))
    .replace('__FILES__', JSON.stringify(['./', ...files]));
  writeFileSync(`${out}/sw.js`, sw);
}

const options = {
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  outfile: `${out}/game.js`,
  loader: { '.md': 'text' },
  logLevel: 'info',
  minify: !serve,
};

if (serve) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  const { port } = await ctx.serve({ servedir: out, port: 8080 });
  console.log(`카멜롯: http://localhost:${port}/`);
} else {
  await esbuild.build(options);
  writeServiceWorker();
}
