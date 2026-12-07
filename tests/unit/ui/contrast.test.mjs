// Unslop / taste-skill: text people read stays legible on every panel ground.
// ink and inkDim carry reading text (7:1 and 4.5:1); inkFaint carries labels and meta (4.5:1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { PAL } from '../../../src/art/palette.js';

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const GROUNDS = ['void', 'panel', 'panelHi', 'panelSel'];

for (const [role, min] of [['ink', 7], ['inkDim', 4.5], ['inkFaint', 4.5], ['amber', 4.5], ['bloodHi', 4.5], ['gear', 4.5]]) {
  test(`${role} reads at ${min}:1 or more on every panel ground`, () => {
    assert.ok(PAL[role], `${role} is a palette token`);
    for (const g of GROUNDS) {
      const r = ratio(PAL[role], PAL[g]);
      assert.ok(r >= min, `${role} on ${g} is ${r.toFixed(2)}:1`);
    }
  });
}

test('the label on a primary button reads at 4.5:1 or more', () => {
  assert.ok(ratio(PAL.onAccent, PAL.amber) >= 4.5);
  assert.ok(ratio(PAL.onAccent, PAL.amberHi) >= 4.5);
});
