// Sign-in through Firebase Authentication: email/password and Google.
//
// Browsers: Google opens in a popup (or, where popups are blocked, the page goes to Google
// and back). The Android app (Capacitor) cannot use the popup inside its web view, so it
// asks the native Google sign-in for an ID token and hands that to Firebase.
// We keep the public profile (Firebase uid, name, email, picture); the uid picks a separate
// save slot in this browser and the cloud save in Firestore (src/engine/cloud-save.js).
//
// Project setup lives in firebase.json (auth providers, deployed with
// `npx -y firebase-tools@latest deploy --only auth`) and src/data/auth.js (web config).
import { startFirebase, firebaseConfig } from './firebase.js';

export { firebaseConfig };

const ACCOUNT_KEY = 'camelot.account.v1';

/**
 * The profile we keep from a Firebase user.
 * @param {{uid?:string, displayName?:string, email?:string, photoURL?:string}|null} user
 * @returns {{id:string, name:string, email:string, picture:string}|null}
 */
export function profileFromUser(user) {
  if (!user || !user.uid) return null;
  const full = String(user.displayName || '').trim();
  const fromEmail = String(user.email || '').split('@')[0];
  return {
    id: String(user.uid),
    // Korean names keep the whole name; "Given Family" keeps the given name; email users
    // without a name go by the part before @
    name: full ? (/[가-힣]/.test(full) ? full : full.split(/\s+/)[0]) : (fromEmail || '요원'),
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
    case 'auth/operation-not-allowed': return '파이어베이스에서 이 로그인 방법이 꺼져 있어요';
    case 'auth/network-request-failed': return '네트워크에 연결할 수 없어요';
    case 'auth/invalid-email': return '이메일 주소 형식이 맞지 않아요';
    case 'auth/missing-password': return '비밀번호를 입력해 주세요';
    case 'auth/weak-password': return '비밀번호는 6자 이상이어야 해요';
    case 'auth/email-already-in-use': return '이미 가입된 이메일이에요. 로그인해 주세요';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found': return '이메일이나 비밀번호가 맞지 않아요';
    case 'auth/too-many-requests': return '시도가 너무 많아요. 잠시 뒤에 다시 해 주세요';
    case 'auth/user-disabled': return '사용이 정지된 계정이에요';
    default: return '로그인하지 못했어요';
  }
}

/**
 * Checks an email/password form before it goes to Firebase.
 * @returns {string} '' when fine, else the message to show
 */
export function checkEmailForm(email, password, { signUp = false } = {}) {
  const e = String(email || '').trim();
  if (!e) return '이메일을 입력해 주세요';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return '이메일 주소 형식이 맞지 않아요';
  if (!password) return '비밀번호를 입력해 주세요';
  if (signUp && String(password).length < 6) return '비밀번호는 6자 이상이어야 해요';
  return '';
}

/** True inside the Capacitor Android/iOS app. */
export function isNativeApp(w = globalThis.window) {
  return !!(w && w.Capacitor && typeof w.Capacitor.isNativePlatform === 'function' && w.Capacitor.isNativePlatform());
}

/**
 * Creates the account service.
 * @param {{onChange:(account:object|null)=>void}} hooks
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

  let watching = false;
  /** Starts Firebase and listens for the session once; null with a message when it cannot. */
  const start = async () => {
    if (!firebaseConfig()) { auth.message = '파이어베이스 설정이 아직 없어요'; return null; }
    const fb = await startFirebase();
    if (!fb) { auth.message = '이 페이지에서는 파이어베이스를 불러올 수 없어요'; return null; }
    if (!watching) {
      watching = true;
      // a redirect sign-in comes back here; afterwards Firebase reports every change
      fb.A.getRedirectResult(fb.auth).catch((e) => { auth.message = signInMessage(e && e.code); });
      fb.A.onAuthStateChanged(fb.auth, (user) => set(profileFromUser(user)));
    }
    return fb;
  };
  // a returning player: let Firebase confirm (or end) the remembered session
  if (auth.account && firebaseConfig()) start();

  /** Runs a sign-in call; true once signed in, false with auth.message otherwise. */
  const attempt = async (fn) => {
    auth.status = 'loading';
    const fb = await start();
    if (!fb) { auth.status = 'error'; return false; }
    try {
      const res = await fn(fb);
      auth.status = 'idle';
      if (res && res.user) set(profileFromUser(res.user));
      return true;
    } catch (e) {
      auth.status = 'error';
      auth.message = signInMessage(e && e.code);
      return false;
    }
  };

  /** Google sign-in: native on the Android app, popup (or redirect) in browsers. */
  auth.signIn = () => attempt(async ({ A, auth: a }) => {
    if (isNativeApp()) {
      const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
      const r = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true });
      const idToken = r && r.credential && r.credential.idToken;
      if (!idToken) throw Object.assign(new Error('no id token'), { code: 'auth/popup-closed-by-user' });
      return A.signInWithCredential(a, A.GoogleAuthProvider.credential(idToken));
    }
    const provider = new A.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      return await A.signInWithPopup(a, provider);
    } catch (e) {
      // popups blocked (in-app browsers, installed apps on some phones): go by redirect
      if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) {
        await A.signInWithRedirect(a, provider);
        return null;
      }
      throw e;
    }
  });

  /** Email sign-in. */
  auth.signInEmail = (email, password) => {
    const bad = checkEmailForm(email, password);
    if (bad) { auth.message = bad; return Promise.resolve(false); }
    return attempt(({ A, auth: a }) => A.signInWithEmailAndPassword(a, String(email).trim(), password));
  };

  /** Email sign-up; the account is signed in straight away. */
  auth.signUpEmail = (email, password) => {
    const bad = checkEmailForm(email, password, { signUp: true });
    if (bad) { auth.message = bad; return Promise.resolve(false); }
    return attempt(({ A, auth: a }) => A.createUserWithEmailAndPassword(a, String(email).trim(), password));
  };

  /** Sends a password reset email. Resolves true when sent. */
  auth.resetPassword = async (email) => {
    const bad = checkEmailForm(email, 'x');
    if (bad) { auth.message = bad; return false; }
    const fb = await start();
    if (!fb) return false;
    try { await fb.A.sendPasswordResetEmail(fb.auth, String(email).trim()); return true; } catch (e) { auth.message = signInMessage(e && e.code); return false; }
  };

  /** The signed-in user's ID token (for Firestore through the SDK it is not needed). */
  auth.currentUser = async () => { const fb = await startFirebase(); return fb ? fb.auth.currentUser : null; };

  /** Signs out; the guest save takes over again. */
  auth.signOut = async () => {
    const fb = await startFirebase();
    if (fb) await fb.A.signOut(fb.auth).catch(() => {});
    if (isNativeApp()) import('@capacitor-firebase/authentication').then((m) => m.FirebaseAuthentication.signOut()).catch(() => {});
    set(null);
  };

  return auth;
}
