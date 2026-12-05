// Pixel-perfect landscape screen: a fixed 640×360 logical canvas scaled by a whole
// number, so pixel art stays crisp and the pixel font stays sharp at every size.
// On a portrait screen the canvas itself is turned 90°, so the game is always landscape
// without asking the player to rotate the device; input is turned back to match.

/** Logical width and height every scene draws in. */
export const W = 640;
export const H = 360;

/**
 * Creates the screen on a canvas element.
 * @param {HTMLCanvasElement} canvas
 * @param {() => string|number} getScaleSetting returns 'auto' or a whole number
 */
export function createScreen(canvas, getScaleSetting) {
  const ctx = canvas.getContext('2d');
  const screen = { canvas, ctx, scale: 1 };

  /** Recomputes the whole-number scale from the window and the setting. */
  screen.resize = () => {
    const dpr = window.devicePixelRatio || 1;
    screen.rotated = window.innerHeight > window.innerWidth;
    const vw = screen.rotated ? window.innerHeight : window.innerWidth;
    const vh = screen.rotated ? window.innerWidth : window.innerHeight;
    const fit = Math.max(1, Math.floor(Math.min((vw * dpr) / W, (vh * dpr) / H)));
    const setting = getScaleSetting();
    const wanted = setting === 'auto' ? fit : Math.min(fit, Math.max(1, Math.round(Number(setting) * dpr)));
    screen.scale = wanted;
    canvas.width = W * wanted;
    canvas.height = H * wanted;
    // Shown at the whole-number size when it fits; shrunk to fit a smaller window.
    const css = Math.min(wanted / dpr, vw / W, vh / H);
    canvas.style.width = `${W * css}px`;
    canvas.style.height = `${H * css}px`;
    canvas.style.position = 'fixed';
    canvas.style.left = '50%';
    canvas.style.top = '50%';
    canvas.style.transform = `translate(-50%, -50%)${screen.rotated ? ' rotate(90deg)' : ''}`;
    ctx.imageSmoothingEnabled = false;
  };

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
