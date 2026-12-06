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

test('the developer account never runs out of 행동력, and loses it when another account signs in', async () => {
  const { stamina, spendStamina } = await import('../../../src/data/modes.js');
  const s = defaultSave();
  applyDev(s, { name: '오형택' });
  const full = stamina(s).max;
  for (let i = 0; i < 50; i++) assert.equal(spendStamina(s, 10), true);
  assert.equal(stamina(s).value, full);
  applyDev(s, { name: '아무개' });
  assert.equal(s.dev, undefined);
  spendStamina(s, 10);
  assert.equal(stamina(s).value, full - 10);
});

test('the raid party is who the player picked, without refilling Arthur (regression)', async () => {
  const { raidParty } = await import('../../../src/data/progression.js');
  const s = defaultSave();
  applyDev(s, { name: '오형택' });
  s.fighter = 'protagonist';
  s.raidParty = ['gawain', 'merlin'];
  assert.deepEqual(raidParty(s, 3), ['gawain', 'merlin']);
  delete s.raidParty;
  assert.equal(raidParty(s, 3)[0], 'protagonist', 'with nothing saved: the chosen fighter leads');
});
