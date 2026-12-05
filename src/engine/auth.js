// Google sign-in with Google Identity Services (GIS), no server of our own.
//
// How it works: the official "Sign in with Google" button is shown in a small HTML sheet
// over the canvas; Google hands back an ID token (a signed JWT), and we read the public
// profile from it (account id, name, picture). The account id picks a separate save slot
// in this browser, so each Google account keeps its own progress on this device.
// There is no backend, so the token is not verified and nothing syncs between devices.
//
// Setup: create an OAuth client ID (type "Web application") in Google Cloud Console,
// add the page's origin to "Authorised JavaScript origins", and put the ID in
// <meta name="google-client-id" content="…"> in index.html (or src/data/auth.js).
import { GOOGLE_CLIENT_ID } from '../data/auth.js';

const GIS_SRC = 'https://accounts.google.com/gsi/client';
const ACCOUNT_KEY = 'camelot.account.v1';

/**
 * Decodes the payload of a JWT (base64url JSON) without verifying it.
 * @param {string} jwt
 * @returns {object|null}
 */
export function decodeJwt(jwt) {
  try {
    const part = String(jwt).split('.')[1];
    if (!part) return null;
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
    const bin = typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary');
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

/**
 * The profile we keep from a Google ID token payload.
 * @param {object} payload
 * @returns {{id:string, name:string, email:string, picture:string}|null}
 */
export function profileFrom(payload) {
  if (!payload || !payload.sub) return null;
  return {
    id: String(payload.sub),
    name: String(payload.given_name || payload.name || '요원'),
    email: String(payload.email || ''),
    picture: String(payload.picture || ''),
  };
}

/** The client ID: the page's meta tag wins over the built-in value. */
export function clientId(doc = globalThis.document) {
  const meta = doc && doc.querySelector && doc.querySelector('meta[name="google-client-id"]');
  return ((meta && meta.content) || GOOGLE_CLIENT_ID || '').trim();
}

let gisPromise = null;
/** Loads the GIS script once; resolves false when the page cannot load it (blocked or offline). */
function loadGis() {
  if (globalThis.google && google.accounts && google.accounts.id) return Promise.resolve(true);
  if (gisPromise) return gisPromise;
  gisPromise = new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = GIS_SRC; s.async = true;
    s.onload = () => resolve(!!(globalThis.google && google.accounts && google.accounts.id));
    s.onerror = () => { gisPromise = null; resolve(false); };
    setTimeout(() => resolve(!!(globalThis.google && google.accounts)), 6000);
    document.head.appendChild(s);
  });
  return gisPromise;
}

/**
 * Creates the account service.
 * @param {{onChange:(account:object|null)=>void, isRotated:()=>boolean}} hooks
 */
export function createAuth({ onChange, isRotated }) {
  const auth = { account: null, status: 'idle', message: '' };
  try { auth.account = JSON.parse(localStorage.getItem(ACCOUNT_KEY) || 'null'); } catch { auth.account = null; }

  const set = (account) => {
    auth.account = account;
    try {
      if (account) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
      else localStorage.removeItem(ACCOUNT_KEY);
    } catch { /* this browser forgets on reload */ }
    onChange(account);
  };

  let sheet = null;
  const closeSheet = () => { if (sheet) { sheet.remove(); sheet = null; } };

  /** The HTML sheet holding Google's own button; turned with the canvas on portrait screens. */
  const openSheet = (render) => {
    closeSheet();
    sheet = document.createElement('div');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', '구글 로그인');
    sheet.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;background:rgba(5,5,7,.72);z-index:10;font:14px/1.5 Galmuri11,sans-serif;color:#ece4d6';
    const box = document.createElement('div');
    box.style.cssText = `background:#14121a;border:1px solid #2e2a30;padding:20px 24px;display:grid;gap:14px;justify-items:center;min-width:260px;${isRotated() ? 'transform:rotate(90deg);' : ''}`;
    const title = document.createElement('div');
    title.textContent = '구글 계정으로 이어하기';
    const slot = document.createElement('div');
    const cancel = document.createElement('button');
    cancel.textContent = '닫기';
    cancel.style.cssText = 'background:none;border:0;color:#a39a8c;font:inherit;cursor:pointer;padding:6px 12px';
    cancel.onclick = () => { closeSheet(); auth.status = 'idle'; };
    sheet.onclick = (e) => { if (e.target === sheet) cancel.onclick(); };
    box.append(title, slot, cancel);
    sheet.appendChild(box);
    document.body.appendChild(sheet);
    render(slot);
  };

  /** Starts sign-in. Resolves once the sheet is up, or with a reason it cannot be. */
  auth.signIn = async () => {
    const id = clientId();
    if (!id) { auth.status = 'error'; auth.message = '구글 클라이언트 ID가 설정되지 않았어요'; return false; }
    auth.status = 'loading';
    const ok = await loadGis();
    if (!ok) { auth.status = 'error'; auth.message = '이 페이지에서는 구글 로그인을 불러올 수 없어요'; return false; }
    google.accounts.id.initialize({
      client_id: id,
      callback: (resp) => {
        const p = profileFrom(decodeJwt(resp && resp.credential));
        closeSheet();
        if (p) { auth.status = 'idle'; set(p); } else { auth.status = 'error'; auth.message = '로그인 정보를 읽지 못했어요'; }
      },
      ux_mode: 'popup',
      auto_select: false,
    });
    openSheet((slot) => google.accounts.id.renderButton(slot, { theme: 'filled_black', size: 'large', text: 'signin_with', shape: 'rectangular', locale: 'ko' }));
    auth.status = 'idle';
    return true;
  };

  /** Signs out; the guest save takes over again. */
  auth.signOut = () => {
    try { if (globalThis.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); } catch { /* ignore */ }
    set(null);
  };

  return auth;
}
