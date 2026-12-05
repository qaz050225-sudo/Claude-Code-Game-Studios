// Google sign-in: reading the profile out of an ID token (src/engine/auth.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeJwt, profileFrom } from '../../../src/engine/auth.js';
import { saveKey } from '../../../src/engine/save.js';

const b64url = (o) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const token = (payload) => `${b64url({ alg: 'RS256' })}.${b64url(payload)}.sig`;

test('decodeJwt reads a base64url payload, Korean names included', () => {
  const p = decodeJwt(token({ sub: '42', name: '김요원' }));
  assert.equal(p.sub, '42');
  assert.equal(p.name, '김요원');
});

test('decodeJwt returns null for garbage', () => {
  assert.equal(decodeJwt('not-a-token'), null);
  assert.equal(decodeJwt(''), null);
});

test('profileFrom keeps id, first name, email and picture', () => {
  const p = profileFrom({ sub: '7', given_name: '하늘', name: '하늘 박', email: 'a@b.c', picture: 'p' });
  assert.deepEqual(p, { id: '7', name: '하늘', email: 'a@b.c', picture: 'p' });
});

test('profileFrom needs an account id', () => {
  assert.equal(profileFrom({ name: 'x' }), null);
  assert.equal(profileFrom(null), null);
});

test('each account gets its own save slot, separate from the guest save', () => {
  assert.notEqual(saveKey('7'), saveKey());
  assert.notEqual(saveKey('7'), saveKey('8'));
});
