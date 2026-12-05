// Builds the game into dist/: one bundled script, the page, the pixel fonts and the portraits.
// `node tools/build.mjs` builds once; `--serve` rebuilds on change and serves dist/.
import * as esbuild from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';

const serve = process.argv.includes('--serve');
const out = 'dist';

rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/fonts`, { recursive: true });
cpSync('src/index.html', `${out}/index.html`);
for (const f of ['Galmuri11.woff2', 'Galmuri11-Bold.woff2', 'Galmuri9.woff2', 'OFL.md']) {
  cpSync(`assets/fonts/${f}`, `${out}/fonts/${f}`);
}
cpSync('assets/portraits', `${out}/portraits`, { recursive: true });

const options = {
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  outfile: `${out}/game.js`,
  loader: { '.md': 'text' },
  logLevel: 'info',
};

if (serve) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  const { port } = await ctx.serve({ servedir: out, port: 8080 });
  console.log(`카멜롯: http://localhost:${port}/`);
} else {
  await esbuild.build(options);
}
