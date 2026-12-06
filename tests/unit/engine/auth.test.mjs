// Email and Google sign-in through Firebase: the profile we keep and the config we read (src/engine/auth.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { profileFromUser, firebaseConfig, signInMessage, checkEmailForm, isNativeApp } from '../../../src/engine/auth.js';
import { saveKey } from '../../../src/engine/save.js';

const docWith = (content) => ({ querySelector: (q) => (q === 'meta[name="firebase-config"]' ? { content } : null) });

test('profileFromUser keeps uid, given name, email and picture', () => {
  const p = profileFromUser({ uid: 'u7', displayName: 'Sky Park', email: 'a@b.c', photoURL: 'p' });
  assert.deepEqual(p, { id: 'u7', name: 'Sky', email: 'a@b.c', picture: 'p' });
});

test('profileFromUser keeps a Korean name whole', () => {
  assert.equal(profileFromUser({ uid: '1', displayName: '박 하늘' }).name, '박 하늘');
});

test('profileFromUser falls back to the email name, then 요원, and needs a uid', () => {
  assert.equal(profileFromUser({ uid: '1', email: 'knight@camelot.kr' }).name, 'knight');
  assert.equal(profileFromUser({ uid: '1' }).name, '요원');
  assert.equal(profileFromUser({ displayName: 'x' }), null);
  assert.equal(profileFromUser(null), null);
});

test('firebaseConfig uses the built-in project without a meta tag', () => {
  const cfg = firebaseConfig(docWith(''));
  assert.equal(cfg.projectId, 'leeheeseong-cc0e3');
  assert.equal(cfg.authDomain, 'leeheeseong-cc0e3.firebaseapp.com');
});

test('firebaseConfig is null when the meta tag clears the apiKey', () => {
  assert.equal(firebaseConfig(docWith('{"apiKey":""}')), null);
});

test('firebaseConfig reads the page meta tag over the built-in file', () => {
  const cfg = firebaseConfig(docWith('{"apiKey":"k","authDomain":"x.firebaseapp.com","projectId":"x","appId":"1"}'));
  assert.equal(cfg.apiKey, 'k');
  assert.equal(cfg.authDomain, 'x.firebaseapp.com');
});

test('firebaseConfig ignores a broken meta tag', () => {
  assert.equal(firebaseConfig(docWith('{oops')).projectId, 'leeheeseong-cc0e3');
});

test('email form is checked before it goes to Firebase', () => {
  assert.equal(checkEmailForm('', 'x'), '이메일을 입력해 주세요');
  assert.equal(checkEmailForm('nope', 'x'), '이메일 주소 형식이 맞지 않아요');
  assert.equal(checkEmailForm('a@b.co', ''), '비밀번호를 입력해 주세요');
  assert.equal(checkEmailForm('a@b.co', '12345', { signUp: true }), '비밀번호는 6자 이상이어야 해요');
  assert.equal(checkEmailForm('a@b.co', '12345'), '');
  assert.equal(checkEmailForm(' a@b.co ', '123456', { signUp: true }), '');
});

test('email errors get plain messages', () => {
  assert.equal(signInMessage('auth/email-already-in-use'), '이미 가입된 이메일이에요. 로그인해 주세요');
  assert.equal(signInMessage('auth/invalid-credential'), '이메일이나 비밀번호가 맞지 않아요');
  assert.equal(signInMessage('auth/weak-password'), '비밀번호는 6자 이상이어야 해요');
});

test('isNativeApp is true only inside Capacitor', () => {
  assert.equal(isNativeApp({}), false);
  assert.equal(isNativeApp({ Capacitor: { isNativePlatform: () => false } }), false);
  assert.equal(isNativeApp({ Capacitor: { isNativePlatform: () => true } }), true);
});

test('sign-in errors get plain messages', () => {
  assert.equal(signInMessage('auth/popup-closed-by-user'), '로그인을 취소했어요');
  assert.equal(signInMessage('auth/unauthorized-domain'), '이 주소는 파이어베이스 승인 도메인에 없어요');
  assert.equal(signInMessage('auth/whatever'), '로그인하지 못했어요');
});

test('each account gets its own save slot, separate from the guest save', () => {
  assert.notEqual(saveKey('7'), saveKey());
  assert.notEqual(saveKey('7'), saveKey('8'));
});
