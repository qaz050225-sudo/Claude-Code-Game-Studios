// Cloud save in Firestore: one document per signed-in player, saves/{uid}.
//
// The document holds the whole save as JSON plus two numbers used to pick a winner on
// sign-in (firestore.rules checks the schema and that only the owner reads or writes):
//   { uid, save: JSON string, cleared: stages cleared, version: SAVE_VERSION, updatedAt }
// On sign-in the save with more cleared stages wins; on a tie the newer one does.
// While signed in every persist is pushed, at most once per PUSH_DELAY seconds.
import { startFirebase } from './firebase.js';
import { mergeSave } from './save.js';

/** Save format version stored with each cloud save. */
export const SAVE_VERSION = 1;
/** Seconds between pushes while playing. */
export const PUSH_DELAY = 4;

/** Stages cleared in a save. */
export function clearedCount(save) {
  return Object.values((save && save.progress && save.progress.cleared) || {}).filter(Boolean).length;
}

/**
 * The Firestore document for a save (updatedAt is set by the caller to serverTimestamp()).
 * @param {string} uid
 * @param {object} save
 */
export function toDoc(uid, save) {
  return { uid, save: JSON.stringify(save), cleared: clearedCount(save), version: SAVE_VERSION };
}

/**
 * A save from a Firestore document, or null when it is missing or broken.
 * @param {{save?:string}|null|undefined} doc
 */
export function fromDoc(doc) {
  if (!doc || typeof doc.save !== 'string') return null;
  try { return mergeSave(JSON.parse(doc.save)); } catch { return null; }
}

/**
 * Which save to keep on sign-in.
 * @param {{save:object, at:number}} local this device's save and when it last changed (ms)
 * @param {{save:object, at:number}|null} remote the cloud save and its updatedAt (ms)
 * @returns {'local'|'remote'}
 */
export function pickSave(local, remote) {
  if (!remote || !remote.save) return 'local';
  const a = clearedCount(local.save);
  const b = clearedCount(remote.save);
  if (a !== b) return a > b ? 'local' : 'remote';
  return (remote.at || 0) > (local.at || 0) ? 'remote' : 'local';
}

/**
 * Creates the cloud save service.
 * @param {{onError?:(message:string)=>void, setTimer?:Function, clearTimer?:Function}} [opt]
 */
export function createCloudSave({ onError, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  const cs = { uid: null, status: 'off', lastPush: 0 };
  let timer = null;
  let pending = null;

  const ref = (fb, uid) => fb.F.doc(fb.db, 'saves', uid);
  /** Firebase, once its session is known and belongs to uid; else null (rules would refuse). */
  const ready = async (uid) => {
    const fb = await startFirebase();
    if (!fb || !uid) return null;
    if (fb.auth.authStateReady) await fb.auth.authStateReady();
    return fb.auth.currentUser && fb.auth.currentUser.uid === uid ? fb : null;
  };

  /** Reads the player's cloud save: {save, at} or null. */
  cs.pull = async (uid) => {
    const fb = await ready(uid);
    if (!fb) return null;
    try {
      const snap = await fb.F.getDoc(ref(fb, uid));
      if (!snap.exists()) return null;
      const d = snap.data();
      const save = fromDoc(d);
      return save ? { save, at: d.updatedAt && d.updatedAt.toMillis ? d.updatedAt.toMillis() : 0 } : null;
    } catch {
      cs.status = 'error';
      if (onError) onError('클라우드 저장을 불러오지 못했어요');
      return null;
    }
  };

  /** Writes a save now. Resolves true when stored. */
  cs.pushNow = async (uid, save) => {
    const fb = await ready(uid);
    if (!fb) return false;
    try {
      await fb.F.setDoc(ref(fb, uid), { ...toDoc(uid, save), updatedAt: fb.F.serverTimestamp() });
      cs.status = 'synced';
      cs.lastPush = Date.now();
      return true;
    } catch {
      cs.status = 'error';
      if (onError) onError('클라우드에 저장하지 못했어요');
      return false;
    }
  };

  /** Queues a push of the latest save for the signed-in player. */
  cs.schedule = (save) => {
    if (!cs.uid) return;
    pending = save;
    if (timer) return;
    cs.status = 'pending';
    timer = setTimer(() => { timer = null; const s = pending; pending = null; cs.pushNow(cs.uid, s); }, PUSH_DELAY * 1000);
  };

  /** Starts syncing for an account (null stops). */
  cs.use = (uid) => {
    if (timer) { clearTimer(timer); timer = null; }
    pending = null;
    cs.uid = uid || null;
    cs.status = uid ? 'idle' : 'off';
  };

  return cs;
}
