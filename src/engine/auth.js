// Google sign-in through Firebase Authentication.
//
// How it works: Firebase opens Google's sign-in popup (or, where popups are blocked, sends
// the page to Google and back), then keeps the session itself and reports the signed-in
// user. We keep the public profile (Firebase uid, name, email, picture); the uid picks a
// separate save slot in this browser, so each Google account keeps its own progress here.
//
// Setup (once, in the Firebase console):
//   1. Create a project and add a Web app; copy its config into src/data/auth.js
//      (or <meta name="firebase-config" content='{…}'> in index.html).
//   2. Authentication → Sign-in method → enable Google.
//   3. Authentication → Settings → Authorized domains → add the domain the game is served
//      from (localhost and the Firebase Hosting domains are there by default).
import { FIREBASE_CONFIG } from '../data/auth.js';

const ACCOUNT_KEY = 'camelot.account.v1';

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

/**
 * The profile we keep from a Firebase user.
 * @param {{uid?:string, displayName?:string, email?:string, photoURL?:string}|null} user
 * @returns {{id:string, name:string, email:string, picture:string}|null}
 */
export function profileFromUser(user) {
  if (!user || !user.uid) return null;
  const full = String(user.displayName || '').trim();
  return {
    id: String(user.uid),
    // Korean names keep the whole name; "Given Family" keeps the given name
    name: full ? (/[가-힣]/.test(full) ? full : full.split(/\s+/)[0]) : '요원',
    email: String(user.email || ''),
    picture: String(user.photoURL || ''),
  };
}

/** Error codes worth a plain message; anything else gets the generic one. */
export function signInMessage(code) {
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request': return '로그인을 취소했어요';
    case 'auth/unauthorized-domain': return '이 주소는 파이어베이스 승인 도메인에 없어요';
    case 'auth/operation-not-allowed': return '파이어베이스에서 구글 로그인이 꺼져 있어요';
    case 'auth/network-request-failed': return '네트워크에 연결할 수 없어요';
    default: return '로그인하지 못했어요';
  }
}

/**
 * Creates the account service. The Firebase SDK loads on first use, so a page with no
 * config never starts it.
 * @param {{onChange:(account:object|null)=>void, isRotated?:()=>boolean}} hooks
 */
export function createAuth({ onChange }) {
  const auth = { account: null, status: 'idle', message: '' };
  try { auth.account = JSON.parse(localStorage.getItem(ACCOUNT_KEY) || 'null'); } catch { auth.account = null; }

  const set = (account) => {
    const same = (auth.account && auth.account.id) === (account && account.id);
    auth.account = account;
    try {
      if (account) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
      else localStorage.removeItem(ACCOUNT_KEY);
    } catch { /* this browser forgets on reload */ }
    if (!same) onChange(account);
  };

  let fb = null;
  /** Starts Firebase once; resolves null with a message when it cannot. */
  const start = async () => {
    if (fb) return fb;
    const cfg = firebaseConfig();
    if (!cfg) { auth.message = '파이어베이스 설정이 아직 없어요'; return null; }
    try {
      const [{ initializeApp }, A] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
      const app = initializeApp(cfg);
      const a = A.getAuth(app);
      a.languageCode = 'ko';
      fb = { A, a };
      // a redirect sign-in comes back here; afterwards Firebase reports every change
      A.getRedirectResult(a).catch((e) => { auth.message = signInMessage(e && e.code); });
      A.onAuthStateChanged(a, (user) => set(profileFromUser(user)));
      return fb;
    } catch {
      auth.message = '이 페이지에서는 파이어베이스를 불러올 수 없어요';
      return null;
    }
  };
  // a returning player: let Firebase confirm (or end) the remembered session
  if (auth.account && firebaseConfig()) start();

  /** Starts sign-in. Resolves true once signed in, false with auth.message otherwise. */
  auth.signIn = async () => {
    auth.status = 'loading';
    const f = await start();
    if (!f) { auth.status = 'error'; return false; }
    const provider = new f.A.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      const res = await f.A.signInWithPopup(f.a, provider);
      auth.status = 'idle';
      set(profileFromUser(res.user));
      return true;
    } catch (e) {
      const code = e && e.code;
      // popups blocked (in-app browsers, installed apps on some phones): go by redirect
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        try { await f.A.signInWithRedirect(f.a, provider); return true; } catch (e2) { auth.message = signInMessage(e2 && e2.code); }
      } else auth.message = signInMessage(code);
      auth.status = 'error';
      return false;
    }
  };

  /** Signs out; the guest save takes over again. */
  auth.signOut = () => {
    if (fb) fb.A.signOut(fb.a).catch(() => {});
    set(null);
  };

  return auth;
}
