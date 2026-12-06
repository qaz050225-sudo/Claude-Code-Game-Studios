// Installable app: registers the service worker and keeps the browser's install prompt.
//
// Chrome, Edge and Android hand the page a `beforeinstallprompt` event once it qualifies
// (manifest, icons, a service worker, served over HTTPS); we keep it so the settings screen
// can show its own "앱으로 설치" button. iPhone Safari has no such event: there the button
// explains Share → 홈 화면에 추가. Inside an iframe (a preview page) there is nothing to do.

/**
 * How the page can be installed, from what the browser reports.
 * @param {{standalone:boolean, prompt:boolean, ios:boolean, framed:boolean}} env
 * @returns {'installed'|'prompt'|'ios'|'none'}
 */
export function installMode({ standalone, prompt, ios, framed }) {
  if (standalone) return 'installed';
  if (framed) return 'none';
  if (prompt) return 'prompt';
  if (ios) return 'ios';
  return 'none';
}

/**
 * Starts the install service.
 * @param {{onChange?:()=>void}} [hooks]
 */
export function createInstaller({ onChange } = {}) {
  const w = globalThis.window;
  const inst = { deferred: null, onChange };
  const framed = (() => { try { return w.self !== w.top; } catch { return true; } })();
  // the Android app (Capacitor) is already installed and ships its files inside the APK
  const native = !!(w.Capacitor && typeof w.Capacitor.isNativePlatform === 'function' && w.Capacitor.isNativePlatform());
  const env = () => ({
    standalone: native || !!(w.matchMedia && w.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches) || w.navigator.standalone === true,
    prompt: !!inst.deferred,
    ios: /iphone|ipad|ipod/i.test(w.navigator.userAgent) || (w.navigator.platform === 'MacIntel' && w.navigator.maxTouchPoints > 1),
    framed,
  });
  inst.mode = () => installMode(env());

  if (!framed && !native && 'serviceWorker' in w.navigator && /^https?:$/.test(w.location.protocol)) {
    w.addEventListener('load', () => { w.navigator.serviceWorker.register('sw.js').catch(() => { /* plays online only */ }); });
  }
  w.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); inst.deferred = e; if (inst.onChange) inst.onChange(); });
  w.addEventListener('appinstalled', () => { inst.deferred = null; if (inst.onChange) inst.onChange(); });

  /** Shows the browser's install dialog. Resolves 'accepted', 'dismissed' or 'unavailable'. */
  inst.install = async () => {
    if (!inst.deferred) return 'unavailable';
    const e = inst.deferred;
    inst.deferred = null;
    await e.prompt();
    const { outcome } = await e.userChoice;
    if (inst.onChange) inst.onChange();
    return outcome;
  };
  return inst;
}
