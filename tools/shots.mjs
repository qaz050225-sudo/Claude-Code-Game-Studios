// Opens the built game (dist/) in headless Chromium, visits each screen and saves a
// screenshot to production/qa/evidence/. Prints any console errors.
// Usage: npm run build && node tools/shots.mjs [step1-3|step4|step4b|step5]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { extname, join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const set = process.argv[2] || 'step4';
const out = `production/qa/evidence/${set}`;
mkdirSync(out, { recursive: true });

const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.md': 'text/plain', '.webp': 'image/webp' };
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

/** Waits until the battle is back on the player's turn (or over). */
const settle = () => page.waitForFunction(() => { const b = window.__camelot.director.current.b; return b && b.phase !== 'enemy'; }, null, { timeout: 15000 });
const battle = (code) => page.evaluate(`(() => { const sc = window.__camelot.director.current; const b = sc.b; ${code} })()`);

if (set === 'step5') {
  // Lit backgrounds (src/art/places.js), the screen width following the device, scale-1
  // fighters, smaller busts, quiet UI and the rewritten lines, on several screen shapes.
  const at = async (w, h, name, query, prep, wait) => { await page.setViewportSize({ width: w, height: h }); await shot(name, query, prep, wait); };
  await at(1280, 720, '01-title', '');
  await at(1280, 720, '02-lobby', 'scene=lobby');
  await at(1280, 720, '03-story', 'scene=story');
  await at(1280, 720, '04-settings-account', 'scene=settings');
  await at(1280, 720, '05-train', 'scene=dialogue&stage=0-1', jump('0-1', "c => c.text && c.text.includes('몸조심하십쇼')"));
  await at(1280, 720, '06-platform', 'scene=dialogue&stage=0-1', jump('0-1', "c => c.text && c.text.includes('웃는 쪽이')"));
  await at(1280, 720, '07-street-dusk', 'scene=dialogue&stage=0-1', jump('0-1', "c => c.text && c.text.includes('생각보다 평범하다')"));
  await at(1280, 720, '08-office-door', 'scene=dialogue&stage=0-1', jump('0-1', "c => c.text && c.text.includes('숨을 한 번')"));
  await at(1280, 720, '09-office-three-cast', 'scene=dialogue&stage=0-2', jump('0-2', "c => c.text && c.text.includes('피곤하면 피곤하다고')"));
  await at(1280, 720, '10-alley-thugs', 'scene=dialogue&stage=0-2', jump('0-2', "c => c.text && c.text.includes('강제로 내려놓게')"));
  await at(1280, 720, '11-market-dusk', 'scene=dialogue&stage=0-7', jump('0-7', "c => c.text && c.text.includes('비켜 주십시오')"));
  await at(1280, 720, '12-lot-night', 'scene=dialogue&stage=0-7', jump('0-7', "c => c.text && c.text.includes('왔네요')"));
  await at(1280, 720, '13-round-table', 'scene=dialogue&stage=1-1', jump('1-1', "c => c.text && c.text.includes('어떻게 알았어요')"));
  await at(1280, 720, '14-battle-0-2', 'scene=battle&stage=0-2', null, 1600);
  await at(1280, 720, '15-battle-0-7', 'scene=battle&stage=0-7', 'window.__camelot.director.current.coach = null', 1600);
  await at(844, 390, '16-phone-landscape-battle', 'scene=battle&stage=0-2', null, 1600);
  await at(390, 844, '17-phone-portrait-battle', 'scene=battle&stage=0-7', 'window.__camelot.director.current.coach = null', 1600);
  await at(844, 390, '18-phone-landscape-dialogue', 'scene=dialogue&stage=0-2', jump('0-2', "c => c.text && c.text.includes('피곤하면 피곤하다고')"));
  await at(1024, 768, '19-tablet-lobby', 'scene=lobby');
  await at(1024, 768, '20-tablet-battle', 'scene=battle&stage=0-2', null, 1600);
  await at(1720, 720, '21-ultrawide-lobby', 'scene=lobby');
  await at(1720, 720, '22-ultrawide-battle', 'scene=battle&stage=0-7', 'window.__camelot.director.current.coach = null', 1600);
  await browser.close();
  server.close();
  console.log(errors.length ? `console errors:\n${errors.join('\n')}` : 'no console errors');
  process.exit(0);
}

if (set === 'step4b') {
  // lobby without illustrations (unslop pass), dialogue busts above the box, silhouette battle
  await shot('01-lobby-street', 'scene=lobby');
  await shot('02-lobby-lancelot', 'scene=lobby', '(() => { const s = window.__camelot.director.current; for (let i = 0; i < 2; i++) s.cycle(1); })()');
  await shot('03-settings-volume', 'scene=settings');
  await shot('04-office-chief-silhouette', 'scene=dialogue&stage=0-2', jump('0-2', "c => c.text && c.text.includes('1조. 나모랑 다녀')"));
  await shot('05-office-three-cast', 'scene=dialogue&stage=0-2', jump('0-2', "c => c.text && c.text.includes('피곤하면 피곤하다고')"));
  await shot('06-protagonist-left-nervous', 'scene=dialogue&stage=0-2', jump('0-2', "c => c.text && c.text.includes('안 무섭다면')"));
  await shot('07-alley-thug-silhouettes', 'scene=dialogue&stage=0-2', jump('0-2', "c => c.text && c.text.includes('강제로 내려놓게')"));
  await shot('08-train-conductor-silhouette', 'scene=dialogue&stage=0-1', jump('0-1', "c => c.text && c.text.includes('몸조심하십쇼')"));
  await shot('09-round-table', 'scene=dialogue&stage=1-1', jump('1-1', "c => c.text && c.text.includes('어떻게 알았어요')"));

  await shot('10-battle-tutorial-start', 'scene=battle&stage=0-2', null, 1600);
  await battle('sc.nextTip(); sc.nextTip(); sc.coach = null; sc.queue = []; sc.selectCard("skill", 2); sc.director.pointer = { x: 470, y: 330 };');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/11-battle-selected-and-hover.png` }); console.log('shot 11');
  await battle('sc.director.pointer = { x: -1, y: -1 }; sc.selectCard("skill", 2); sc.coach = null; sc.queue = [];');
  await page.waitForTimeout(140);
  await page.screenshot({ path: `${out}/12-battle-hit-effect.png` }); console.log('shot 12');
  await settle();
  await battle('sc.coach = null; sc.queue = []; sc.pressEnd();');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${out}/13-battle-enemy-turn.png` }); console.log('shot 13');
  await settle();
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${out}/14-battle-cards-drawn.png` }); console.log('shot 14');
  await battle('sc.coach = null; sc.queue = []; const i = b.piles.scroll.hand.findIndex(c => c.card.effects.some(x => x.t === "heal")); b.hero.hp -= 20; b.hero.will = 9; if (i >= 0) sc.play("scroll", i, sc.target);');
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${out}/15-battle-heal-effect.png` }); console.log('shot 15');
  await battle('sc.coach = null; sc.queue = []; b.hero.soul = b.rules.soulMax - 1; b.hero.sanity = 42; b.hero.will = 9; sc.play("skill", 0, sc.target); sc.coach = null; sc.queue = []; sc.sel = null;');
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/16-battle-ult-card-shaken.png` }); console.log('shot 16');
  await battle('sc.play("ult", 0, sc.target);');
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${out}/17-battle-ult-effect.png` }); console.log('shot 17');
  await battle('b.enemies.forEach(e => { if (!e.dead) e.hp = 1; }); b.hero.will = 9; for (const e of b.enemies) if (!e.dead) { const i = b.piles.skill.hand.findIndex(c => c.card.effects.some(x => x.t === "dmg")); if (i >= 0) sc.play("skill", i, e.key); }');
  await page.waitForTimeout(1400);
  await page.screenshot({ path: `${out}/18-battle-won.png` }); console.log('shot 18');

  await shot('19-battle-stage7-dusk', 'scene=battle&stage=0-7', null, 1600);
  await shot('20-battle-stage7-debuffs', 'scene=battle&stage=0-7', '(() => { const sc = window.__camelot.director.current; sc.b.hero.will = 9; const i = sc.b.piles.scroll.hand.findIndex(c => c.card.category === "debuff"); if (i >= 0) sc.play("scroll", i, sc.target); sc.pressEnd(); })()', 1300);
  await shot('21-battle-merlin', 'scene=battle&stage=0-7&hero=merlin', null, 1600);
  await shot('22-battle-lost', 'scene=battle&stage=0-7', '(() => { const sc = window.__camelot.director.current; sc.b.hero.hp = 1; sc.pressEnd(); })()', 3500);

  // a phone held upright: the canvas turns itself
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await phone.goto(`${base}?scene=battle&stage=0-7`);
  await phone.waitForTimeout(1600);
  await phone.screenshot({ path: `${out}/23-phone-portrait-battle.png` }); console.log('shot 23');
  await phone.goto(`${base}?scene=lobby`);
  await phone.waitForTimeout(1200);
  await phone.screenshot({ path: `${out}/24-phone-portrait-lobby.png` }); console.log('shot 24');

  await browser.close();
  server.close();
  console.log(errors.length ? `console errors:\n${errors.join('\n')}` : 'no console errors');
  process.exit(0);
}

if (set === 'step4') {
  await shot('01-lobby-protagonist-bust', 'scene=lobby');
  await shot('02-lobby-gareth-bust', 'scene=lobby', '(() => { const s = window.__camelot.director.current; for (let i = 0; i < 4; i++) s.cycle(1); })()');
  await shot('03-office-namo-najo-busts', 'scene=dialogue&stage=0-2', jump('0-2', "c => c.text && c.text.includes('피곤하면 피곤하다고')"));
  await shot('04-namo-awkward', 'scene=dialogue&stage=0-2', jump('0-2', "c => c.text && c.text.includes('황급히요')"));
  await shot('05-protagonist-side-nervous', 'scene=dialogue&stage=0-2', jump('0-2', "c => c.text && c.text.includes('안 무섭다면')"));
  await shot('06-protagonist-side-serious', 'scene=dialogue&stage=0-2', jump('0-2', "c => c.text && c.text.includes('강제로 내려놓게')"));
  await shot('07-battle-stop', 'scene=dialogue&stage=0-2', jump('0-2', "c => c.type === 'battle'"));
  await shot('08-namo-fading', 'scene=dialogue&stage=0-7', jump('0-7', "c => c.text && c.text.includes('도망... 치세요')"));
  await shot('09-lancelot-unimpressed', 'scene=dialogue&stage=1-1', jump('1-1', "c => c.text && c.text.includes('약해 보이는데')"));
  await shot('10-gareth-surprised', 'scene=dialogue&stage=1-1', jump('1-1', "c => c.text && c.text.includes('어떻게 알았어요')"));
  await shot('11-mordred-sidelong', 'scene=dialogue&stage=1-1', jump('1-1', "c => c.name === '모드레드'"));

  // tutorial battle, played through by script
  await shot('12-battle-tutorial-start', 'scene=battle&stage=0-2', null, 1600);
  await battle('sc.nextTip(); sc.selectCard("skill", 0);');
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/13-battle-card-selected.png` }); console.log('shot 13');
  await battle('sc.selectCard("skill", 0); sc.coach = null; sc.queue = [];');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/14-battle-card-played.png` }); console.log('shot 14');
  await battle('sc.coach = null; sc.queue = []; sc.pressEnd();');
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/15-battle-enemy-turn.png` }); console.log('shot 15');
  await settle();
  // turn 2, then turn 3 brings the man behind
  await battle('sc.coach = null; sc.queue = []; for (let k = 0; k < 3; k++) { const i = b.piles.skill.hand.findIndex((c, j) => b.hero.will >= c.card.cost); if (i >= 0) sc.play("skill", i, sc.target); } sc.coach = null; sc.queue = []; sc.pressEnd();');
  await settle();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/16-battle-behind-you.png` }); console.log('shot 16');
  await battle('sc.coach = null; sc.queue = []; b.hero.soul = b.rules.soulMax - 1; b.hero.sanity = 42; sc.play("skill", 0, sc.target); sc.coach = null; sc.queue = []; sc.sel = null;');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/17-battle-ult-ready-shaken.png` }); console.log('shot 17');
  await battle('b.enemies.forEach(e => { if (!e.dead) e.hp = 3; }); sc.play("ult", 0, sc.target); for (const e of b.enemies) if (!e.dead) { b.hero.will = 9; const i = b.piles.skill.hand.findIndex(c => c.card.effects.some(x => x.t === "dmg")); if (i >= 0) sc.play("skill", i, e.key); }');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/18-battle-won.png` }); console.log('shot 18');
  await battle('sc.buttons.find(x => x.label.includes("계속")).onClick();');
  await page.waitForTimeout(1500);
  await page.evaluate(() => { window.__camelot.director.current.advance(); });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/19-back-to-story-after-win.png` }); console.log('shot 19');

  await shot('20-battle-stage7-protagonist', 'scene=battle&stage=0-7', 'window.__camelot.director.current.sel = { kind: "scroll", index: 0 }', 1400);
  await shot('21-battle-lost', 'scene=battle&stage=0-7', '(() => { const sc = window.__camelot.director.current; sc.b.hero.hp = 1; sc.pressEnd(); })()', 3500);
  await shot('22-battle-merlin-scrolls', 'scene=battle&stage=0-7&hero=merlin', null, 1400);
  await browser.close();
  server.close();
  console.log(errors.length ? `console errors:\n${errors.join('\n')}` : 'no console errors');
  process.exit(0);
}

await shot('01-title', '');
await shot('02-lobby', 'scene=lobby');
await shot('03-lobby-merlin', 'scene=lobby', '(() => { const s = window.__camelot.director.current; s.cycle(1); })()');
await shot('04-settings', 'scene=settings');
await shot('05-story-select', 'scene=story');
await shot('06-cg-posting-order', 'scene=dialogue&stage=0-1', jump('0-1', "c => c.type === 'cg'"));
await shot('07-train-conductor', 'scene=dialogue&stage=0-1', jump('0-1', "c => c.text && c.text.includes('몸조심하십쇼')"));
await shot('08-street-dusk-narration', 'scene=dialogue&stage=0-1', jump('0-1', "c => c.text && c.text.includes('생각보다 평범하다')"));
await shot('09-office-chief', 'scene=dialogue&stage=0-2', jump('0-2', "c => c.text && c.text.includes('1조. 나모랑 다녀')"));
await shot('10-office-three-cast', 'scene=dialogue&stage=0-2', jump('0-2', "c => c.text && c.text.includes('피곤하면 피곤하다고')"));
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
