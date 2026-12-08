// Haptics: a short buzz on card play, being hit and a 5-star pull, behind the 진동 setting,
// which a reduced-motion first run starts with off.
import test from 'node:test';
import assert from 'node:assert/strict';

const nav = () => { const calls = []; return { calls, vibrate(p) { calls.push(p); return true; } }; };

test('buzz vibrates only when the setting is on and the device can', async () => {
  const { buzz, HAPTIC } = await import('../../../src/engine/haptics.js');
  const { defaultSave } = await import('../../../src/engine/save.js');
  const s = defaultSave();
  const n = nav();
  assert.equal(buzz(s, 'card', n), true);
  assert.deepEqual(n.calls, [HAPTIC.card]);
  s.settings.vibrate = false;
  assert.equal(buzz(s, 'hit', n), false);
  assert.equal(n.calls.length, 1);
  s.settings.vibrate = true;
  assert.equal(buzz(s, 'pull', {}), false, 'no vibrate API: nothing happens');
});

test('a reduced-motion first run starts with 진동 off', async () => {
  const { defaultSave, firstRunSettings, OPTIONS } = await import('../../../src/engine/save.js');
  const win = (m) => ({ matchMedia: () => ({ matches: m }) });
  assert.ok(OPTIONS.vibrate);
  assert.equal(firstRunSettings(defaultSave().settings, win(true)).vibrate, false);
  assert.equal(firstRunSettings(defaultSave().settings, win(false)).vibrate, true);
});

test('the game buzzes at the three moments, and Android may vibrate', async () => {
  const { readFileSync } = await import('node:fs');
  const src = (p) => readFileSync(new URL(`../../../${p}`, import.meta.url), 'utf8');
  assert.match(src('src/scenes/battle.js'), /buzz\(game\.save, 'card'\)/);
  assert.match(src('src/scenes/battle.js'), /buzz\(game\.save, 'hit'\)/);
  assert.match(src('src/scenes/gacha.js'), /buzz\(game\.save, 'pull'\)/);
  assert.match(src('android/app/src/main/AndroidManifest.xml'), /android\.permission\.VIBRATE/);
});
