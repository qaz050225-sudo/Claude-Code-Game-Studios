// Minimal canvas stand-ins so src/duel/core.js loads under node:test. The rules never draw in these
// tests; card faces are painted into these dummies at import and thrown away.
globalThis.ImageData ??= class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } };
const ctx = new Proxy({}, { get: (t, k) => (k === 'getImageData' || k === 'createImageData' ? (x, y, w, h) => new ImageData(w || 1, h || 1) : k === 'measureText' ? () => ({ width: 1 }) : () => {}), set: () => true });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }), addEventListener() {} };
