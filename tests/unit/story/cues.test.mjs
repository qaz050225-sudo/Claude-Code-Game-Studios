import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseScenario } from '../../../src/story/parser.js';
import { EXPRESSION_CUES, cueFor } from '../../../src/story/expression-cues.js';
import { PORTRAITS, PORTRAIT_BY_NAME, expressionFor } from '../../../src/art/portraits.js';

const stages = parseScenario(readFileSync(new URL('../../../assets/story/scenario.md', import.meta.url), 'utf8'));

function linesOf(stageId, name) {
  const st = stages.find((s) => s.id === stageId);
  return st.commands.filter((c) => (name ? c.type === 'say' && c.name === name : c.type === 'narration')).map((c) => c.text);
}

test('every expression cue finds exactly one line in its stage', () => {
  for (const c of EXPRESSION_CUES) {
    const hits = linesOf(c.stage, c.name).filter((t) => t.includes(c.match));
    assert.equal(hits.length, 1, `${c.stage} ${c.name || '(narration)'} "${c.match}" → ${hits.length}`);
  }
});

test('every cue names an expression its portrait has', () => {
  for (const c of EXPRESSION_CUES) {
    const id = c.name ? PORTRAIT_BY_NAME[c.name] : 'protagonist';
    assert.ok(id, c.name);
    assert.ok(PORTRAITS[id].expressions.includes(c.expr), `${id} ${c.expr}`);
  }
});

test('a cue is found by speaker and line text', () => {
  assert.equal(cueFor('1-1', '랜슬롯', '…약해 보이는데.'), 'unimpressed');
  assert.equal(cueFor('1-1', '가레스', '…약해 보이는데.'), null);
});

test('scenario tags map to portrait expressions and unknown tags keep the last one', () => {
  assert.equal(expressionFor('namo', '멋쩍음'), 'awkward');
  assert.equal(expressionFor('galahad', '미소'), 'smile');
  assert.equal(expressionFor('namo', '없는태그', 'serious'), 'serious');
  assert.equal(expressionFor('namo', null), PORTRAITS.namo.base);
});

test('every tag used on a portrait character in the scenario has a mapping', () => {
  const missing = [];
  for (const st of stages) {
    for (const c of st.commands) {
      if (c.type !== 'say' || !c.expr) continue;
      const id = PORTRAIT_BY_NAME[c.name];
      if (id && !PORTRAITS[id].tags[c.expr] && !PORTRAITS[id].expressions.includes(c.expr)) missing.push(`${c.name}:${c.expr}`);
    }
  }
  assert.deepEqual([...new Set(missing)], []);
});
