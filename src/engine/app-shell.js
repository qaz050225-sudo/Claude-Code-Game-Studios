// The app around the canvas: the back button, leaving the game, and what happens when the
// game leaves the screen.
//
// Back: Android's back button or gesture (Capacitor App plugin), the browser's back button
// (a history entry we keep pushing back) and nothing else go to director.back(), which
// routes per scene (src/engine/scenes.js): the lobby asks before leaving, battle opens its
// menu, every other screen returns to the lobby. An open email sheet closes first.
//
// Leaving: the Android app closes for good (App.exitApp), so no music keeps playing. When it
// goes to the background (home button, another app, screen off) it saves and closes too,
// except while the Google account picker is up. In a browser the sound pauses while the tab
// is hidden, and 예 on the leave box returns to the title screen silently.
import { isNativeApp } from './auth.js';

/**
 * Wires the shell. Call once after the director exists.
 * @param {{director:object, sound:object, persist:Function, auth?:object, win?:Window}} o
 */
export function startAppShell({ director, sound, persist, auth, win = globalThis.window }) {
  const native = isNativeApp(win);
  let app = null;
  const plugin = native ? import('@capacitor/app').then((m) => { app = m.App; return app; }).catch(() => null) : Promise.resolve(null);

  /** Closes the game: the Android app exits, a browser tab goes quiet on the title. */
  const exit = () => {
    try { persist(); } catch { /* storage may be gone */ }
    sound.pause();
    if (native) { plugin.then((a) => (a ? a.exitApp() : win.close())); return; }
    sound.music(null);
    director.go('title');
    setTimeout(() => sound.resume(), 400);
  };
  director.onExit = exit;

  /** The back press: an open HTML sheet closes first. */
  const back = () => {
    const sheet = win.document.querySelector('.cm-sheet');
    if (sheet) { win.document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return; }
    director.back();
  };

  /** True while an outside screen we asked for is up (Google account picker). */
  const away = () => !!(auth && auth.status === 'loading');

  if (native) {
    plugin.then((a) => {
      if (!a) return;
      a.addListener('backButton', back);
      a.addListener('appStateChange', ({ isActive }) => {
        if (isActive) { sound.resume(); return; }
        if (away()) return;
        exit();
      });
    });
  } else if (win.self === win.top) {
    // browser back (not inside a frame, where it would trap the host page's own back): keep one entry ahead so back lands here instead of leaving the page
    try {
      win.history.pushState({ camelot: 1 }, '');
      win.addEventListener('popstate', () => { win.history.pushState({ camelot: 1 }, ''); back(); });
    } catch { /* framed pages may refuse history */ }
  }
  win.document.addEventListener('visibilitychange', () => {
    if (win.document.hidden) { try { persist(); } catch { /* ignore */ } sound.pause(); } else sound.resume();
  });

  return { exit, back };
}
