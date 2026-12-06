// The Firebase app, started once and only when something needs it (sign-in or the cloud
// save), so a page that never signs in never loads the SDK.
import { FIREBASE_CONFIG } from '../data/auth.js';

/**
 * The Firebase config: the page's meta tag wins over the built-in value.
 * @param {Document} [doc]
 * @returns {object|null} null when no apiKey is set
 */
export function firebaseConfig(doc = globalThis.document) {
  let cfg = FIREBASE_CONFIG;
  const meta = doc && doc.querySelector && doc.querySelector('meta[name="firebase-config"]');
  if (meta && meta.content && meta.content.trim()) {
    try { cfg = { ...cfg, ...JSON.parse(meta.content) }; } catch { /* a broken tag falls back to the file */ }
  }
  return cfg && String(cfg.apiKey || '').trim() ? cfg : null;
}

let started = null;
/**
 * Starts Firebase once: the app, Auth and Firestore modules.
 * @returns {Promise<{app:object, A:object, F:object, auth:object, db:object}|null>} null when not configured or the SDK cannot load
 */
export function startFirebase() {
  if (started) return started;
  const cfg = firebaseConfig();
  if (!cfg) return Promise.resolve(null);
  started = Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')])
    .then(([{ initializeApp }, A, F]) => {
      const app = initializeApp(cfg);
      const auth = A.getAuth(app);
      auth.languageCode = 'ko';
      return { app, A, F, auth, db: F.getFirestore(app) };
    })
    .catch(() => { started = null; return null; });
  return started;
}
