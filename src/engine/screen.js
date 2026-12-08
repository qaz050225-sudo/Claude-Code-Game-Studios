// Pixel-perfect landscape screen that fits the device: the logical height is always 360 and
// the logical width follows the screen's own aspect (480–864), so a phone, a tablet and a
// wide monitor all fill edge to edge with no bars. The backing store is a whole-number
// multiple of the logical size, so pixel art stays crisp and the pixel font stays sharp.
// On a portrait screen the canvas itself is turned 90°, so the game is always landscape
// without asking the player to rotate the device; input is turned back to match.

/** Logical width (follows the device aspect) and height every scene draws in. */
export let W = 640;
export const H = 360;
export const W_MIN = 480;
export const W_MAX = 864;

/** Logical width for a viewport of vw × vh CSS px (landscape orientation). */
export function widthFor(vw, vh) {
  const w = Math.round((H * vw) / Math.max(1, vh));
  return Math.max(W_MIN, Math.min(W_MAX, w)) & ~1;
}

/**
 * The part of the window clear of notches and rounded corners (ui-ux-pro-max safe areas):
 * its size and centre, in CSS px of the window as it is held.
 * @param {{top?:number,right?:number,bottom?:number,left?:number}} inset env(safe-area-inset-*)
 */
export function safeRect(vw, vh, inset = {}) {
  const t = inset.top || 0; const r = inset.right || 0; const b = inset.bottom || 0; const l = inset.left || 0;
  const w = Math.max(1, vw - l - r);
  const h = Math.max(1, vh - t - b);
  return { w, h, cx: l + w / 2, cy: t + h / 2 };
}

/** Reads env(safe-area-inset-*) through a probe element (0 where the browser has none). */
function readInsets() {
  if (typeof document === 'undefined' || !document.body) return {};
  let probe = document.getElementById('safe-probe');
  if (!probe) {
    probe = document.createElement('div');
    probe.id = 'safe-probe';
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.appendChild(probe);
  }
  const cs = getComputedStyle(probe);
  return { top: parseFloat(cs.paddingTop) || 0, right: parseFloat(cs.paddingRight) || 0, bottom: parseFloat(cs.paddingBottom) || 0, left: parseFloat(cs.paddingLeft) || 0 };
}

/**
 * Creates the screen on a canvas element.
 * @param {HTMLCanvasElement} canvas
 * @param {() => string|number} [getScaleSetting] unused; kept for old saves
 */
export function createScreen(canvas) {
  const ctx = canvas.getContext('2d');
  const screen = { canvas, ctx, scale: 1, listeners: [] };

  /** Recomputes the logical width and the whole-number backing scale from the window. */
  screen.resize = () => {
    const dpr = window.devicePixelRatio || 1;
    screen.rotated = window.innerHeight > window.innerWidth;
    // fit inside the safe area, so a notch or a rounded corner never covers a button
    const safe = safeRect(window.innerWidth, window.innerHeight, readInsets());
    const vw = screen.rotated ? safe.h : safe.w;
    const vh = screen.rotated ? safe.w : safe.h;
    const before = W;
    W = widthFor(vw, vh);
    screen.scale = Math.max(1, Math.ceil((vh * dpr) / H));
    canvas.width = W * screen.scale;
    canvas.height = H * screen.scale;
    // fills the viewport; any leftover from rounding W is a px or two, letterboxed
    const css = Math.min(vw / W, vh / H);
    canvas.style.width = `${W * css}px`;
    canvas.style.height = `${H * css}px`;
    canvas.style.position = 'fixed';
    canvas.style.left = `${safe.cx}px`;
    canvas.style.top = `${safe.cy}px`;
    canvas.style.transform = `translate(-50%, -50%)${screen.rotated ? ' rotate(90deg)' : ''}`;
    ctx.imageSmoothingEnabled = false;
    if (W !== before) screen.listeners.forEach((f) => f(W));
  };

  /** Calls f(width) whenever the logical width changes. */
  screen.onResize = (f) => screen.listeners.push(f);

  /** Converts a pointer event to logical coordinates. */
  screen.toLogical = (evt) => {
    const r = canvas.getBoundingClientRect();
    if (screen.rotated) {
      // turned clockwise: logical right points down the screen, logical down points left
      return {
        x: ((evt.clientY - r.top) / r.height) * W,
        y: ((r.right - evt.clientX) / r.width) * H,
      };
    }
    return {
      x: ((evt.clientX - r.left) / r.width) * W,
      y: ((evt.clientY - r.top) / r.height) * H,
    };
  };

  /** Starts a frame: resets the transform to logical units. */
  screen.begin = () => {
    ctx.setTransform(screen.scale, 0, 0, screen.scale, 0, 0);
    ctx.imageSmoothingEnabled = false;
  };

  window.addEventListener('resize', screen.resize);
  screen.resize();
  return screen;
}
