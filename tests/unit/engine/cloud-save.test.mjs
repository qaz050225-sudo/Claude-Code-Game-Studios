// Cloud save documents and which save wins on sign-in (src/engine/cloud-save.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearedCount, toDoc, fromDoc, pickSave, createCloudSave, SAVE_VERSION, PUSH_DELAY } from '../../../src/engine/cloud-save.js';
import { defaultSave } from '../../../src/engine/save.js';

const saveWith = (...ids) => { const s = defaultSave(); for (const id of ids) s.progress.cleared[id] = true; return s; };

test('clearedCount counts cleared stages only', () => {
  const s = saveWith('0-1', '0-2');
  s.progress.cleared['0-3'] = false;
  assert.equal(clearedCount(s), 2);
  assert.equal(clearedCount(null), 0);
});

test('toDoc holds exactly the fields firestore.rules allows (updatedAt added on write)', () => {
  const d = toDoc('u1', saveWith('0-1'));
  assert.deepEqual(Object.keys(d).sort(), ['cleared', 'save', 'uid', 'version']);
  assert.equal(d.uid, 'u1');
  assert.equal(d.cleared, 1);
  assert.equal(d.version, SAVE_VERSION);
  assert.equal(typeof d.save, 'string');
});

test('fromDoc round-trips a save and rejects broken documents', () => {
  const s = saveWith('1-4');
  assert.equal(fromDoc(toDoc('u', s)).progress.cleared['1-4'], true);
  assert.equal(fromDoc({ save: '{oops' }), null);
  assert.equal(fromDoc({}), null);
  assert.equal(fromDoc(null), null);
});

test('pickSave: more cleared stages win, then the newer save', () => {
  const one = saveWith('0-1');
  const two = saveWith('0-1', '0-2');
  assert.equal(pickSave({ save: one, at: 9 }, null), 'local');
  assert.equal(pickSave({ save: one, at: 9 }, { save: two, at: 1 }), 'remote');
  assert.equal(pickSave({ save: two, at: 1 }, { save: one, at: 9 }), 'local');
  assert.equal(pickSave({ save: one, at: 1 }, { save: saveWith('0-1'), at: 9 }), 'remote');
  assert.equal(pickSave({ save: one, at: 9 }, { save: saveWith('0-1'), at: 1 }), 'local');
});

test('schedule waits PUSH_DELAY and only while an account is in use', () => {
  const timers = [];
  const cs = createCloudSave({ setTimer: (fn, ms) => { timers.push(ms); return 1; }, clearTimer: () => {} });
  cs.schedule(saveWith());
  assert.equal(timers.length, 0);
  cs.use('u1');
  assert.equal(cs.status, 'idle');
  cs.schedule(saveWith());
  cs.schedule(saveWith());
  assert.deepEqual(timers, [PUSH_DELAY * 1000]);
  assert.equal(cs.status, 'pending');
  cs.use(null);
  assert.equal(cs.status, 'off');
});
