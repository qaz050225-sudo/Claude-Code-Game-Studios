// Access pass (ui-ux-pro-max, impeccable, hallmark): finger-sized reach, the OS reduced-motion
// wish, larger text, colour aid, safe areas, exit faster than entrance, confirm buttons that
// name their action, drawn icons instead of font glyphs, silent success.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const R = '../../../src/';
// each test imports what it needs, so one missing module fails only its own tests
const touch = () => import(`${R}engine/touch.js`);
const motion = () => import(`${R}engine/motion.js`);
const save = () => import(`${R}engine/save.js`);
const draw = () => import(`${R}engine/draw.js`);
const aid = () => import(`${R}ui/color-aid.js`);
const face = () => import(`${R}ui/card-face.js`);
const screen = () => import(`${R}engine/screen.js`);
const icons = () => import(`${R}ui/icons.js`);
const palette = () => import(`${R}art/palette.js`);

const box = (x, y, w, h, extra = {}) => ({ x, y, w, h, disabled: false, ...extra,
  hit(p) { return !this.disabled && p.x >= this.x && p.x < this.x + this.w && p.y >= this.y && p.y < this.y + this.h; } });

test('a small button reaches TOUCH.min in both directions, centred on itself', async () => {
  const { TOUCH, reach } = await touch();
  const r = reach(box(100, 100, 48, 18));
  assert.equal(r.h, TOUCH.min);
  assert.equal(r.y, 100 - (TOUCH.min - 18) / 2);
  assert.equal(r.w, 48 < TOUCH.min ? TOUCH.min : 48);
  assert.ok(TOUCH.min >= 40, 'about 44 CSS px on a phone held sideways (360 logical px tall)');
});

test('the director presses buttons through the finger-sized reach', () => {
  const src = readFileSync('src/engine/scenes.js', 'utf8');
  assert.match(src, /const btn = pick\(d\.current\.buttons/);
  assert.match(src, /const mb = pick\(d\.modal\.buttons/);
});

test('a tap just outside a small button still presses it', async () => {
  const { pick } = await touch();
  const b = box(100, 100, 48, 18);
  assert.equal(pick([b], { x: 120, y: 96 }), b);
  assert.equal(pick([b], { x: 120, y: 121 }), b);
});

test('the exact hit wins, then the nearest; disabled buttons never reach', async () => {
  const { pick } = await touch();
  const a = box(100, 100, 24, 24);
  const c = box(130, 100, 24, 24);
  assert.equal(pick([a, c], { x: 127, y: 110 }), a, '3px from a, 3px from c: first nearest');
  assert.equal(pick([a, c], { x: 129, y: 110 }), c);
  assert.equal(pick([a, c], { x: 140, y: 110 }), c);
  const off = box(100, 100, 24, 24, { disabled: true });
  assert.equal(pick([off], { x: 98, y: 110 }), null);
});

test('leaving fades faster than arriving (hallmark: exit at 60 to 75% of the entrance)', async () => {
  const { DUR } = await motion();
  assert.ok(DUR.fadeOut < DUR.fadeIn);
  const k = DUR.fadeOut / DUR.fadeIn;
  assert.ok(k >= 0.6 && k <= 0.75, `ratio ${k}`);
});

test('the OS reduced-motion wish turns shaking off on a first run', async () => {
  const { defaultSave, firstRunSettings } = await save();
  assert.equal(typeof firstRunSettings, 'function');
  const win = (reduce) => ({ matchMedia: (q) => ({ matches: reduce && q.includes('prefers-reduced-motion: reduce') }) });
  assert.equal(firstRunSettings(defaultSave().settings, win(true)).shake, false);
  assert.equal(firstRunSettings(defaultSave().settings, win(false)).shake, true);
  assert.equal(firstRunSettings(defaultSave().settings, {}).shake, true, 'no matchMedia: keep the default');
});

test('settings offer a text size and colour aid', async () => {
  const { defaultSave, OPTIONS } = await save();
  assert.ok(OPTIONS.textSize && OPTIONS.colorAid);
  const s = defaultSave().settings;
  assert.equal(s.textSize, 'normal');
  assert.equal(s.colorAid, false);
  assert.deepEqual(OPTIONS.textSize.map((o) => o.id), ['normal', 'large']);
  assert.deepEqual(OPTIONS.colorAid.map((o) => o.id), [false, true]);
});

test('large text lifts the meta step onto the body font, and back', async () => {
  const { font, setTextSize } = await draw();
  assert.equal(typeof setTextSize, 'function');
  setTextSize('large');
  assert.match(font(10), /^12px Galmuri11/);
  assert.match(font(10, false, true), /^10px Galmuri9/, 'a fixed label keeps its size');
  assert.match(font(12), /^12px Galmuri11/);
  setTextSize('normal');
  assert.match(font(10), /^10px Galmuri9/);
});

// distance in sRGB 0..255 after a colour-vision simulation
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

test('colour aid keeps kinds and heal/hurt apart for red-green colour vision', async () => {
  const { ROLE, setColorAid, simulate } = await aid();
  const { KIND_COLOR } = await face();
  const { PAL } = await palette();
  for (const type of ['protan', 'deutan']) {
    setColorAid(false);
    const before = dist(simulate(hex(KIND_COLOR.skill), type), simulate(hex(KIND_COLOR.ult), type));
    setColorAid(true);
    const kinds = [KIND_COLOR.skill, KIND_COLOR.scroll, KIND_COLOR.ult].map((c) => simulate(hex(c), type));
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) assert.ok(dist(kinds[i], kinds[j]) > 60, `${type} kinds ${i}/${j}`);
    assert.ok(dist(kinds[0], kinds[2]) > before, `${type}: skill and ult move apart`);
    assert.ok(dist(simulate(hex(ROLE.heal), type), simulate(hex(ROLE.hurt), type)) > 60, `${type} heal vs hurt`);
  }
  setColorAid(false);
  assert.equal(KIND_COLOR.skill, PAL.amber, 'off restores the house colours');
});

test('the safe rect keeps the canvas off the notch, centred in what is left', async () => {
  const { safeRect } = await screen();
  assert.equal(typeof safeRect, 'function');
  const r = safeRect(900, 400, { top: 0, right: 0, bottom: 20, left: 44 });
  assert.deepEqual(r, { w: 856, h: 380, cx: 44 + 428, cy: 190 });
  assert.deepEqual(safeRect(800, 400, {}), { w: 800, h: 400, cx: 400, cy: 200 });
});

test('confirm boxes name their action (no bare 예 / 아니오)', () => {
  const src = readFileSync('src/engine/scenes.js', 'utf8');
  assert.doesNotMatch(src, /yes = '예'|no = '아니오'/);
  assert.match(src, /confirmExit[\s\S]{0,200}yes: '나가기'/);
});

test('no font glyph stands in for an icon on a button or a marker', async () => {
  const dir = 'src/scenes';
  for (const f of readdirSync(dir)) {
    const src = readFileSync(`${dir}/${f}`, 'utf8');
    assert.doesNotMatch(src, /label: '[‹›◀▶◆◇★☆▲▼]'/, f);
    assert.doesNotMatch(src, /'[◆◇★●○]'/, f);
  }
  const { PIXEL_ICONS } = await icons();
  for (const k of ['left', 'right', 'gem', 'gemEmpty', 'star', 'dot', 'dotEmpty']) assert.ok(PIXEL_ICONS[k], k);
});

test('success the screen already shows raises no toast', () => {
  const deck = readFileSync('src/scenes/deck.js', 'utf8');
  assert.doesNotMatch(deck, /notify\('덱을 저장했어요'\)/);
  const hero = readFileSync('src/scenes/deck-hero.js', 'utf8');
  assert.doesNotMatch(hero, /다시 하기에 출전해요/);
  const lobby = readFileSync('src/scenes/lobby.js', 'utf8');
  assert.doesNotMatch(lobby, /notify\(`출석/);
});

test('the email sheet themes focus, caret and selection from the palette', () => {
  const src = readFileSync('src/engine/email-sheet.js', 'utf8');
  assert.match(src, /:focus-visible/);
  assert.match(src, /caret-color/);
  assert.match(src, /::selection/);
  assert.doesNotMatch(src, /transition:\s*all/);
});

test('a hovered card tile draws in place: one signal, no lift', () => {
  const src = readFileSync('src/ui/card-face.js', 'utf8');
  const draw = src.slice(src.indexOf('class CardTile'));
  assert.doesNotMatch(draw, /lift/);
  assert.match(draw, /this\.hover && !this\.dim\) \{ ctx\.fillStyle = PAL\.lineHi/);
});

test('the scanline texture is one family, static and within the budget', async () => {
  const { TEXTURE, drawScanlines } = await import('../../../src/ui/texture.js');
  assert.ok(TEXTURE.opacity <= 0.05, 'text may sit over it: 0.05 at most');
  const rows = [];
  const ctx = { save() {}, restore() {}, set fillStyle(v) { this.fs = v; }, fillRect(x, y, w, h) { rows.push([y, h]); } };
  drawScanlines(ctx, 0, 0, 100, 9);
  assert.deepEqual(rows, [[0, 1], [3, 1], [6, 1]]);
  for (const f of ['src/scenes/dialogue.js', 'src/scenes/gacha.js']) {
    const src = readFileSync(f, 'utf8');
    assert.match(src, /drawScanlines\(ctx/, `${f} lays the texture`);
    assert.doesNotMatch(src.slice(src.indexOf('drawScanlines(ctx')).split('\n')[0], /\bt\b/, `${f}: the texture never moves with time`);
  }
});
