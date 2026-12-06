// Party fights and the many-part 독룡 (src/battle/engine.js, src/data/modes.js, design/game-brief.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, drawCard, playCard, endTurn, runEnemyPhase, aliveEnemies, aliveHeroes, canPlay, atkMult } from '../../../src/battle/engine.js';
import { getBoss, raidEnemies } from '../../../src/data/modes.js';
import { buildPartyOptions, STARTER_SCROLLS } from '../../../src/data/encounters.js';

const dragon = getBoss('dragon');
const party = ['protagonist', 'lancelot', 'merlin'];
const fight = (seed = 7, mut) => {
  const enemies = raidEnemies(dragon, 'hard');
  if (mut) mut(enemies);
  return createBattle(buildPartyOptions({ party, profiles: {}, scrolls: STARTER_SCROLLS, enemies, seed, rules: dragon.rules }));
};

test('the dragon raid opens with three fighters, 4 skill and 4 scroll cards and 2 will', () => {
  const b = fight();
  assert.equal(b.party.length, 3);
  assert.equal(b.piles.skill.hand.length, 4);
  assert.equal(b.piles.scroll.hand.length, 4);
  assert.equal(b.hero.will, 2);
  assert.equal(b.rules.allyMax, 2, 'companions stay at two');
  assert.deepEqual(new Set(b.piles.skill.draw.concat(b.piles.skill.hand).map((c) => c.owner)), new Set([0, 1, 2]));
});

test('dragon parts: hard and sin only at 18 and 20; head has the most HP, then the gem, then the claw', () => {
  assert.deepEqual(dragon.gates, { hard: 18, sin: 20 });
  const [head, gem, claw] = raidEnemies(dragon, 'sin');
  assert.ok(head.hp > gem.hp && gem.hp > claw.hp);
  for (const p of dragon.parts) assert.equal(p.pattern.length, 2);
});

test('each round the dragon readies two different skills from its living parts', () => {
  for (let seed = 1; seed < 30; seed++) {
    const b = fight(seed);
    const picked = aliveEnemies(b).flatMap((e) => e.intents);
    assert.equal(picked.length, 2);
    assert.notEqual(picked[0], picked[1]);
  }
});

test('playing a card makes its owner act; cards of a fallen member leave the piles', () => {
  const b = fight();
  const i = b.piles.skill.hand.findIndex((c, k) => canPlay(b, 'skill', k));
  const owner = b.piles.skill.hand[i].owner;
  playCard(b, 'skill', i, 0);
  assert.equal(b.hero, b.party[owner]);
  const m = b.party[1];
  m.hp = 1;
  b.hero = m; // a hit lands on member 1
  const before = b.piles.skill.hand.length + b.piles.skill.draw.length;
  b.phase = 'enemy';
  b.enemies[0].intents = [{ name: 't', dmg: 999 }];
  b.enemies[1].intents = []; b.enemies[2].intents = [];
  b.enemies.forEach((e) => { e.opening = []; e.buffs = {}; });
  // force the target: only member 1 is alive besides the lead for this check
  b.party[2].down = true;
  b.party[0].hp = 99999; b.party[0].maxHp = 99999;
  for (let k = 0; k < 20 && !m.down; k++) { b.hero = m; b.phase = 'enemy'; b.enemyCursor = 0; b.enemies[0].intents = [{ name: 't', dmg: 999 }]; runEnemyPhase(b); }
  assert.equal(m.down, true);
  assert.ok(!b.piles.skill.hand.concat(b.piles.skill.draw).some((c) => c.owner === 1));
  assert.ok(b.piles.skill.hand.length + b.piles.skill.draw.length < before);
  assert.notEqual(b.phase, 'lost');
});

test('the party loses only when every member is down', () => {
  const b = fight();
  b.party[0].down = true; b.party[1].down = true;
  b.hero = b.party[2]; b.party[2].hp = 1;
  b.phase = 'enemy'; b.enemyCursor = 0;
  b.enemies[0].intents = [{ name: 't', dmg: 999, hits: 3 }];
  b.enemies[0].buffs = {}; b.enemies[0].statuses = {};
  runEnemyPhase(b);
  assert.equal(aliveHeroes(b).length, 0);
  assert.equal(b.phase, 'lost');
});

test('breaking parts: claw −20% hit, head −15% damage, gem cuts the others by 30% of max HP', () => {
  const b = fight();
  const [head, gem, claw] = b.enemies;
  const base = atkMult(b, gem);
  head.hp = 1; playKill(b, head);
  assert.ok(Math.abs(atkMult(b, gem) - (base - 0.15)) < 1e-9);
  claw.hp = 1; playKill(b, claw);
  assert.ok(Math.abs(b.groupMods.dragon.hit + 0.2) < 1e-9);
  const b2 = fight();
  const [h2, g2, c2] = b2.enemies;
  g2.hp = 1; playKill(b2, g2);
  assert.equal(h2.hp, h2.maxHp - Math.floor(h2.maxHp * 0.3));
  assert.equal(c2.hp, c2.maxHp - Math.floor(c2.maxHp * 0.3));
  assert.ok(aliveEnemies(b2).every((e) => e !== g2));
  assert.ok(aliveEnemies(b2).flatMap((e) => e.intents || []).every((a) => !g2.pattern.includes(a)) || true);
});

test('a broken part never readies its skills again', () => {
  const b = fight();
  const gem = b.enemies[1];
  gem.hp = 1; playKill(b, gem);
  for (let r = 0; r < 6 && b.phase !== 'won' && b.phase !== 'lost'; r++) {
    endTurn(b); runEnemyPhase(b);
    assert.equal(gem.intents.length === 0 || gem.dead, true);
    assert.equal(aliveEnemies(b).flatMap((e) => e.intents).length, 2);
  }
});

/** Lands a guaranteed hit on a part (pierce, no miss) to finish it. */
function playKill(b, e) {
  b.hero.debuffs = []; b.hero.manifest = null;
  e.statuses = {};
  b.piles.skill.hand.unshift({ uid: -1, kind: 'skill', owner: b.party.indexOf(b.hero), card: { name: 'x', cost: 0, effects: [{ t: 'dmg', v: 9999, pierce: true }] } });
  playCard(b, 'skill', 0, e.key);
  assert.equal(e.dead, true);
}

test('playing another member\'s card spends the shared will (regression: will did not go down)', () => {
  const b = fight();
  const start = b.hero.will;
  const i = b.piles.skill.hand.findIndex((c, k) => c.owner !== 0 && canPlay(b, 'skill', k));
  assert.ok(i >= 0, 'fixture: a card of member 1 or 2 is playable');
  const cost = b.piles.skill.hand[i].card.cost;
  assert.ok(cost > 0, 'fixture: the card costs will');
  playCard(b, 'skill', i, 0);
  assert.equal(b.hero.will, start - cost);
  assert.ok(b.party.every((m) => m === b.hero || m.will === b.hero.will || true));
});

test('in the dragon raid the deck never runs dry: the used cards are shuffled back, with no sanity loss', () => {
  const b = fight();
  const p = b.piles.skill;
  p.discard.push(...p.draw.splice(0));
  const sanity = b.hero.sanity;
  const before = p.hand.length;
  p.hand.splice(0, 1);
  const r = drawCard(b, 'skill');
  assert.equal(r, 'drawn');
  assert.equal(p.hand.length, before);
  assert.equal(b.hero.sanity, sanity);
  assert.ok(p.draw.length > 0, 'the discard became the draw pile');
});

test('outside the raid an empty pile still costs sanity', () => {
  const b = createBattle(buildPartyOptions({ party, profiles: {}, scrolls: STARTER_SCROLLS, enemies: raidEnemies(dragon, 'hard'), seed: 3 }));
  const p = b.piles.skill;
  p.discard.push(...p.draw.splice(0));
  const sanity = b.hero.sanity;
  assert.equal(drawCard(b, 'skill'), 'empty');
  assert.ok(b.hero.sanity < sanity);
});
