// Scene manager: one active scene, fade transitions, shared button handling, toasts.
import { PAL } from '../art/palette.js';
import { panel, text, measure, Button } from './draw.js';
import { W, H } from './screen.js';
import { DUR, tween } from './motion.js';
import { pick } from './touch.js';

/**
 * A scene is a plain object with any of:
 *   d.onEnter(name): optional hook run after every scene's enter (music follows it).
 *   enter(params), exit(), update(dt), draw(ctx, t), click(p), key(evt), wheel(dy), buttons: Button[]
 *   press(p), drag(p, dx, dy), release(p): optional pointer hooks for scenes that scroll by dragging
 *   (press and release only run for presses that did not land on a button).
 *   back(): the back button (Android back, browser back, Esc where a scene does not use it).
 *     Return true when handled; otherwise the director goes to the lobby, and in the lobby
 *     (or on the title) asks whether to leave the game.
 *
 * d.ask({title, sub, yes, no, onYes, onNo, sticky}) shows a two-button box over any scene; name
 * both buttons by what they do (impeccable: '나가기 / 계속하기', never a bare yes or no). A sticky
 * box (leaving the game) stays up when back is pressed again: only its buttons close it.
 */
/**
 * @param {object} screen
 * @param {{play:Function}} [sound] plays the touch sound on every press
 */
export function createDirector(screen, sound) {
  const scenes = {};
  const d = {
    current: null, name: '', fade: 0, fadeDir: 0, pending: null, time: 0,
    toast: null, pointer: { x: -1, y: -1 }, modal: null,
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

  /** Shows a yes/no box over the scene. */
  d.ask = ({ title, sub = '', yes = '확인', no = '취소', onYes, onNo, sticky = false }) => {
    const close = (fn) => () => { d.modal = null; if (fn) fn(); };
    d.modal = {
      title, sub, sticky,
      buttons: [
        new Button({ x: W / 2 - 104, y: H / 2 + 18, w: 100, h: 28, label: no, onClick: close(onNo) }),
        new Button({ x: W / 2 + 4, y: H / 2 + 18, w: 100, h: 28, label: yes, kind: 'primary', onClick: close(onYes) }),
      ],
    };
  };

  /** The game asked to close: set by the shell (src/engine/app-shell.js). */
  d.onExit = null;

  /** Asks whether to leave the game; only 예 leaves. */
  d.confirmExit = () => {
    if (d.modal) return;
    d.ask({ title: '게임을 나갈까요?', sub: '진행 상황은 저장돼요', sticky: true, yes: '나가기', no: '계속하기', onYes: () => d.onExit && d.onExit() });
  };

  /** The back button: the scene's own back, else the lobby, and in the lobby leaving the game. */
  d.back = () => {
    if (busy() || !d.current) return;
    if (d.modal) { if (!d.modal.sticky) d.modal = null; return; }
    if (d.current.back && d.current.back()) return;
    if (d.name === 'lobby' || d.name === 'title') d.confirmExit();
    else d.go('lobby');
  };

  /** Shows a short message at the bottom of the screen. */
  d.notify = (msg, secs = 2.2) => { d.toast = { msg, t: secs, secs }; };

  d.update = (dt) => {
    d.time += dt;
    if (d.fadeDir !== 0) {
      d.fade += d.fadeDir * dt / (d.fadeDir > 0 ? DUR.fadeOut : DUR.fadeIn);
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
    for (const b of (d.current && d.current.buttons) || []) if (b.down > 0) b.down -= dt;
    for (const b of (d.modal && d.modal.buttons) || []) if (b.down > 0) b.down -= dt;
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
    if (d.modal) {
      const m = d.modal;
      ctx.fillStyle = PAL.scrim;
      ctx.fillRect(0, 0, W, H);
      panel(ctx, W / 2 - 128, H / 2 - 52, 256, 116, {});
      ctx.fillStyle = PAL.amber; ctx.fillRect(W / 2 - 12, H / 2 - 52, 24, 2);
      text(ctx, m.title, W / 2, H / 2 - 32, { size: 12, bold: true, align: 'center' });
      if (m.sub) text(ctx, m.sub, W / 2, H / 2 - 8, { size: 10, color: PAL.inkDim, align: 'center' });
      for (const b of m.buttons) b.draw(ctx);
    }
    if (d.toast) {
      const w = measure(ctx, d.toast.msg) + 28;
      // fades and rises 4px in (DUR.ui), fades out over its last third of a second
      const inK = tween(d.toast.secs - d.toast.t, DUR.ui);
      const a = Math.min(1, d.toast.t * 3, inK);
      const ty = H - 46 + Math.round((1 - inK) * 4);
      panel(ctx, (W - w) / 2, ty, w, 24, { alpha: a, border: PAL.amber });
      text(ctx, d.toast.msg, W / 2, ty + 12, { align: 'center', baseline: 'middle', alpha: a });
    }
    if (d.fade > 0) {
      ctx.fillStyle = `rgba(5,5,7,${d.fade})`;
      ctx.fillRect(0, 0, W, H);
    }
  };

  const busy = () => d.fadeDir > 0;

  /**
   * Runs a button and sinks it for DUR.press so a finger sees the press. A scene that rebuilds
   * its buttons in onClick gets the press carried to the new button in the same place.
   */
  const pressButton = (btn) => {
    btn.down = DUR.press;
    const scene = d.current;
    btn.onClick();
    if (d.current !== scene) return;
    const same = (scene.buttons || []).find((b) => b !== btn && b.x === btn.x && b.y === btn.y && b.w === btn.w && b.h === btn.h);
    if (same) same.down = DUR.press;
  };
  d.pressButton = pressButton;

  // the logical width follows the device; scenes that place things from it lay out again
  if (screen.onResize) screen.onResize(() => d.current && d.current.layout && d.current.layout());

  let held = null; // the pointer press a scene is following, for drag scrolling
  screen.canvas.addEventListener('pointermove', (e) => {
    const p = screen.toLogical(e);
    if (held && d.current === held.scene && held.scene.drag) held.scene.drag(p, p.x - held.x, p.y - held.y);
    if (held) { held.x = p.x; held.y = p.y; }
    // only a mouse hovers: a finger's last spot would keep a card lifted and steal the next tap
    d.pointer = e.pointerType === 'mouse' ? p : null;
    if (d.modal) { for (const b of d.modal.buttons) b.hover = b.hit(p); return; }
    for (const b of (d.current && d.current.buttons) || []) b.hover = b.hit(p);
  });
  screen.canvas.addEventListener('pointerdown', (e) => {
    if (busy() || !d.current) return;
    const p = screen.toLogical(e);
    if (e.pointerType !== 'mouse') d.pointer = null;
    if (d.modal) {
      const mb = pick(d.modal.buttons, p);
      if (mb) { if (sound) sound.play('select'); mb.down = DUR.press; mb.onClick(); }
      return;
    }
    const btn = pick(d.current.buttons || [], p);
    if (sound) sound.play(btn ? 'select' : 'touch');
    if (btn) { pressButton(btn); return; }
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
    if (d.modal) {
      if (e.key === 'Escape' && !d.modal.sticky) d.modal = null;
      if (e.key === 'Enter') d.modal.buttons[1].onClick();
      return;
    }
    d.current.key && d.current.key(e);
  });

  return d;
}
