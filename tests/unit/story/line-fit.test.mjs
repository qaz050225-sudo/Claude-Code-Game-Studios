// Every spoken line fits the dialogue box's three lines on the narrowest screen: the box draws
// only three, so a fourth would be cut off unread.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseScenario } from '../../../src/story/parser.js';
import { wrap } from '../../../src/engine/draw.js';
import { W_MIN } from '../../../src/engine/screen.js';
import { BOX_LINES, boxTextWidth } from '../../../src/scenes/dialogue.js';

const stages = parseScenario(readFileSync(new URL('../../../assets/story/scenario.md', import.meta.url), 'utf8'));

// shortcut: Galmuri advances approximated (full-width glyphs = size, the rest 0.6 × size);
// swap for real font metrics if a headless canvas joins the test deps.
const ctx = {
  font: '12px', save() {}, restore() {},
  measureText(s) {
    const size = parseInt(/(\d+)px/.exec(this.font)[1], 10);
    let w = 0;
    for (const ch of s) w += ch.charCodeAt(0) > 0x2e80 ? size : size * 0.6;
    return { width: w };
  },
};

test('every line fits the dialogue box on the narrowest screen', () => {
  const long = [];
  for (const s of stages) {
    for (const c of s.commands) {
      if (c.type !== 'say' && c.type !== 'narration') continue;
      const n = wrap(ctx, c.text, boxTextWidth(W_MIN), 12).length;
      if (n > BOX_LINES) long.push(`${s.id} (${n}줄): ${c.text.slice(0, 30)}…`);
    }
  }
  assert.deepEqual(long, []);
});

test('되돌리기 shows the previous line again, and the log matches it', async () => {
  const { dialogueScene } = await import('../../../src/scenes/dialogue.js');
  const { defaultSave } = await import('../../../src/engine/save.js');
  const stage = { id: 't-1', act: 9, num: 2, commands: ['가', '나', '다'].map((text) => ({ type: 'narration', text })) };
  const sc = dialogueScene({ stages: [stage], save: defaultSave(), persist() {} });
  sc.director = { go() {} };
  sc.enter({ stageId: 't-1' });
  const read = () => { sc.advance(); sc.advance(); }; // finish typing, then the next line
  read(); read();
  assert.equal(sc.line.text, '다');
  sc.back();
  assert.equal(sc.line.text, '나');
  assert.deepEqual(sc.log.map((e) => e.text), ['가', '나']);
  sc.back();
  assert.equal(sc.line.text, '가');
  assert.equal(sc.canBack(), false);
  read();
  assert.equal(sc.line.text, '나');
});
