// Installable app: which install path the settings screen offers (src/engine/app-install.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installMode } from '../../../src/engine/app-install.js';

const env = (o) => ({ standalone: false, prompt: false, ios: false, framed: false, ...o });

test('an installed app offers nothing more', () => {
  assert.equal(installMode(env({ standalone: true, prompt: true })), 'installed');
});

test('a browser with an install prompt offers the install button', () => {
  assert.equal(installMode(env({ prompt: true })), 'prompt');
});

test('iPhone Safari gets the add-to-home-screen steps', () => {
  assert.equal(installMode(env({ ios: true })), 'ios');
});

test('a page inside a frame cannot install', () => {
  assert.equal(installMode(env({ framed: true, prompt: true, ios: true })), 'none');
});

test('a browser with no prompt yet shows no button', () => {
  assert.equal(installMode(env({})), 'none');
});
