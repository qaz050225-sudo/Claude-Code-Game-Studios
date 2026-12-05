// Scene manager: one active scene, fade transitions, shared button handling, toasts.
import { PAL } from '../art/palette.js';
import { panel, text, measure } from './draw.js';
import { W, H } from './screen.js';

/**
 * A scene is a plain object with any of:
 *   d.onEnter(name): optional hook run after every scene's enter (music follows it).
 *   enter(params), exit(), update(dt), draw(ctx, t), click(p), key(evt), wheel(dy), buttons: Button[]
 *   press(p), drag(p, dx, dy), release(p): optional pointer hooks for scenes that scroll by dragging
 *   (press and release only run for presses that did not land on a button).
 */
/**
 * @param {object} screen
 * @param {{play:Function}} [sound] plays the touch sound on every press
 */
export function createDirector(screen, sound) {
  const scenes = {};
  const d = {
    current: null, name: '', fade: 0, fadeDir: 0, pending: null, time: 0,
    toast: null, pointer: { x: -1, y: -1 },
  };

  /** Registers a scene under a name. */
  d.add = (name, scene) => { scenes[name] = scene; scene.director = d; };

  /** Switches scenes with a short fade (instant when `instant`). */
  d.go = (name, params = {}, instant = false) => {
    if (instant || !d.current) {
      if (d.current && d.current.exit) d.current.exit();
      d.name = name;
      d.current = scenes[name];
      d.current.enter && d.current.enter(params);
      if (d.onEnter) d.onEnter(name);
      d.current.layout && d.current.layout();
      d.fade = instant ? 0 : 1;
      d.fadeDir = instant ? 0 : -1;
      return;
    }
    d.pending = { name, params };
    d.fadeDir = 1;
  };

  /** Shows a short message at the bottom of the screen. */
  d.notify = (msg, secs = 2.2) => { d.toast = { msg, t: secs }; };

  d.update = (dt) => {
    d.time += dt;
    if (d.fadeDir !== 0) {
      d.fade += d.fadeDir * dt * 4;
      if (d.fadeDir > 0 && d.fade >= 1) {
        d.fade = 1;
        const { name, params } = d.pending;
        d.pending = null;
        if (d.current && d.current.exit) d.current.exit();
        d.name = name;
        d.current = scenes[name];
        d.current.enter && d.current.enter(params);
        if (d.onEnter) d.onEnter(name);
        d.current.layout && d.current.layout();
        d.fadeDir = -1;
      } else if (d.fadeDir < 0 && d.fade <= 0) {
        d.fade = 0;
        d.fadeDir = 0;
      }
    }
    if (d.toast) { d.toast.t -= dt; if (d.toast.t <= 0) d.toast = null; }
    d.current && d.current.update && d.current.update(dt);
  };

  d.draw = () => {
    const ctx = screen.ctx;
    screen.begin();
    ctx.fillStyle = PAL.void;
    ctx.fillRect(0, 0, W, H);
    if (d.current) {
      d.current.draw(ctx, d.time);
      for (const b of d.current.buttons || []) b.draw(ctx);
      d.current.drawOver && d.current.drawOver(ctx, d.time);
    }
    if (d.toast) {
      const w = measure(ctx, d.toast.msg) + 28;
      const a = Math.min(1, d.toast.t * 3);
      panel(ctx, (W - w) / 2, H - 46, w, 24, { alpha: a, border: PAL.amber });
      text(ctx, d.toast.msg, W / 2, H - 34, { align: 'center', baseline: 'middle', alpha: a });
    }
    if (d.fade > 0) {
      ctx.fillStyle = `rgba(5,5,7,${d.fade})`;
      ctx.fillRect(0, 0, W, H);
    }
  };

  const busy = () => d.fadeDir > 0;

  // the logical width follows the device; scenes that place things from it lay out again
  if (screen.onResize) screen.onResize(() => d.current && d.current.layout && d.current.layout());

  let held = null; // the pointer press a scene is following, for drag scrolling
  screen.canvas.addEventListener('pointermove', (e) => {
    const p = screen.toLogical(e);
    if (held && d.current === held.scene && held.scene.drag) held.scene.drag(p, p.x - held.x, p.y - held.y);
    if (held) { held.x = p.x; held.y = p.y; }
    d.pointer = p;
    for (const b of (d.current && d.current.buttons) || []) b.hover = b.hit(p);
  });
  screen.canvas.addEventListener('pointerdown', (e) => {
    if (busy() || !d.current) return;
    const p = screen.toLogical(e);
    const btn = (d.current.buttons || []).find((b) => b.hit(p));
    if (sound) sound.play(btn ? 'select' : 'touch');
    if (btn) { btn.onClick(); return; }
    if (d.current.press) {
      held = { scene: d.current, x: p.x, y: p.y };
      d.current.press(p);
      try { screen.canvas.setPointerCapture(e.pointerId); } catch (err) { /* not every browser captures */ }
    }
    d.current.click && d.current.click(p);
  });
  const letGo = (e) => {
    if (!held) return;
    const scene = held.scene;
    held = null;
    if (d.current === scene && scene.release) scene.release(screen.toLogical(e));
  };
  screen.canvas.addEventListener('pointerup', letGo);
  screen.canvas.addEventListener('pointercancel', letGo);
  screen.canvas.addEventListener('wheel', (e) => {
    if (d.current && d.current.wheel) { d.current.wheel(Math.sign(e.deltaY)); e.preventDefault(); }
  }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if (busy() || !d.current) return;
    d.current.key && d.current.key(e);
  });

  return d;
}
