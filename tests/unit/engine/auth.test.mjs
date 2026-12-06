// Google sign-in through Firebase: the profile we keep and the config we read (src/engine/auth.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { profileFromUser, firebaseConfig, signInMessage } from '../../../src/engine/auth.js';
import { saveKey } from '../../../src/engine/save.js';

const docWith = (content) => ({ querySelector: (q) => (q === 'meta[name="firebase-config"]' ? { content } : null) });

test('profileFromUser keeps uid, given name, email and picture', () => {
  const p = profileFromUser({ uid: 'u7', displayName: 'Sky Park', email: 'a@b.c', photoURL: 'p' });
  assert.deepEqual(p, { id: 'u7', name: 'Sky', email: 'a@b.c', picture: 'p' });
});

test('profileFromUser keeps a Korean name whole', () => {
  assert.equal(profileFromUser({ uid: '1', displayName: '박 하늘' }).name, '박 하늘');
});

test('profileFromUser falls back to 요원 without a name and needs a uid', () => {
  assert.equal(profileFromUser({ uid: '1' }).name, '요원');
  assert.equal(profileFromUser({ displayName: 'x' }), null);
  assert.equal(profileFromUser(null), null);
});

test('firebaseConfig is null until an apiKey is set', () => {
  assert.equal(firebaseConfig(docWith('')), null);
});

test('firebaseConfig reads the page meta tag over the built-in file', () => {
  const cfg = firebaseConfig(docWith('{"apiKey":"k","authDomain":"x.firebaseapp.com","projectId":"x","appId":"1"}'));
  assert.equal(cfg.apiKey, 'k');
  assert.equal(cfg.authDomain, 'x.firebaseapp.com');
});

test('firebaseConfig ignores a broken meta tag', () => {
  assert.equal(firebaseConfig(docWith('{oops')), null);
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
