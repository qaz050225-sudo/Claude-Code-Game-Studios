// Pixel-perfect landscape screen: a fixed 640×360 logical canvas scaled by a whole
// number, so pixel art stays crisp and the pixel font stays sharp at every size.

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
    const fit = Math.max(1, Math.floor(Math.min((window.innerWidth * dpr) / W, (window.innerHeight * dpr) / H)));
    const setting = getScaleSetting();
    const wanted = setting === 'auto' ? fit : Math.min(fit, Math.max(1, Math.round(Number(setting) * dpr)));
    screen.scale = wanted;
    canvas.width = W * wanted;
    canvas.height = H * wanted;
    // Shown at the whole-number size when it fits; shrunk to fit a smaller window.
    const css = Math.min(wanted / dpr, window.innerWidth / W, window.innerHeight / H);
    canvas.style.width = `${W * css}px`;
    canvas.style.height = `${H * css}px`;
    ctx.imageSmoothingEnabled = false;
  };

  /** Converts a pointer event to logical coordinates. */
  screen.toLogical = (evt) => {
    const r = canvas.getBoundingClientRect();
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
