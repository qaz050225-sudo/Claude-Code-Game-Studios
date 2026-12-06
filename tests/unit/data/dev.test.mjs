// Developer accounts (src/data/dev.js, design/game-brief.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyDev, isDev, DEV } from '../../../src/data/dev.js';
import { CHARACTERS } from '../../../src/data/characters.js';
import { ITEMS } from '../../../src/data/equipment.js';
import { GEAR } from '../../../src/data/gear.js';
import { GROWTH } from '../../../src/data/progression.js';
import { defaultSave } from '../../../src/engine/save.js';

test('the developer account gets endless 잔향석, everyone, every item and the top level', () => {
  const s = defaultSave();
  assert.equal(applyDev(s, { id: 'x', name: '오형택' }), true);
  assert.equal(s.currency.echo, DEV.echo);
  assert.equal(Object.keys(s.roster).length, CHARACTERS.length);
  assert.equal(s.items.length, ITEMS.length + GEAR.length);
  assert.equal(s.account.level, GROWTH.maxLevel);
  s.currency.echo -= 3000; // a pull
  applyDev(s, { name: '오형택' });
  assert.equal(s.currency.echo, DEV.echo);
  applyDev(s, { name: '오형택' });
  assert.equal(s.items.length, ITEMS.length + GEAR.length, 'no duplicates');
});

test('other accounts and guests are left alone', () => {
  const s = defaultSave();
  assert.equal(applyDev(s, { name: '아무개' }), false);
  assert.equal(applyDev(s, null), false);
  assert.equal(s.currency.echo, 0);
  assert.equal(isDev({ name: ' 오형택 ' }), true);
});
