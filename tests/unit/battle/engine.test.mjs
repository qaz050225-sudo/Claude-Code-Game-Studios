import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createBattle, playCard, playUltimate, endTurn, runEnemyPhase, stepEnemy, drawCard,
  heroHitDamage, enemyHitDamage, cardCost, addEnemy, aliveEnemies,
} from '../../../src/battle/engine.js';
import { BATTLE_RULES } from '../../../src/data/statuses.js';
import { buildEncounter, ENCOUNTERS, STARTER_SCROLLS } from '../../../src/data/encounters.js';
import { getScroll } from '../../../src/data/scrolls.js';

// Factories: plain cards and enemies, so each test states only what it is about.
const card = (name, cost, effects) => ({ id: name, name, cost, effects });
const hit = (v, extra = {}) => card(`hit${v}`, 1, [{ t: 'dmg', v, ...extra }]);
const idle = (hp = 50, pattern = [{ name: 'wait' }]) => ({ id: 'dummy', name: 'dummy', hp, pattern });
const deck = (c, n = 15) => Array.from({ length: n }, () => c);

function battle(over = {}) {
  return createBattle({
    hero: { id: 'h', name: 'hero', hp: 60, ultimate: card('ult', 0, [{ t: 'dmg', v: 30 }]) },
    skillDeck: deck(hit(6)),
    scrollDeck: deck(card('pad', 0, [])),
    enemies: [idle()],
    shuffle: false,
    ...over,
  });
}

test('the opening hand is three skill cards and three scroll cards', () => {
  const b = battle();
  assert.equal(b.piles.skill.hand.length, BATTLE_RULES.startHandSkill);
  assert.equal(b.piles.scroll.hand.length, BATTLE_RULES.startHandScroll);
  assert.equal(b.turn, 1);
  assert.equal(b.hero.will, BATTLE_RULES.willStart);
});

test('each new turn draws one of each kind and will grows by one', () => {
  const b = battle();
  endTurn(b);
  runEnemyPhase(b);
  assert.equal(b.turn, 2);
  assert.equal(b.piles.skill.hand.length, 4);
  assert.equal(b.piles.scroll.hand.length, 4);
  assert.equal(b.hero.will, BATTLE_RULES.willStart + BATTLE_RULES.willGrowth);
});

test('will stops growing at the maximum', () => {
  const b = battle();
  for (let i = 0; i < 12; i++) { endTurn(b); runEnemyPhase(b); }
  assert.equal(b.hero.willCap, BATTLE_RULES.willMax);
});

test('a card drawn into a full hand of its kind is burned', () => {
  const b = battle();
  b.piles.scroll.hand.push(...b.piles.scroll.draw.splice(0, 2));
  assert.equal(b.piles.scroll.hand.length, BATTLE_RULES.handLimitPerKind);
  assert.equal(drawCard(b, 'scroll'), 'burned');
  assert.equal(b.piles.scroll.hand.length, BATTLE_RULES.handLimitPerKind);
  assert.equal(b.piles.scroll.discard.length, 1);
});

test('drawing from an empty pile costs sanity', () => {
  const b = battle({ scrollDeck: deck(card('pad', 0, []), 3) });
  assert.equal(drawCard(b, 'scroll'), 'empty');
  assert.equal(b.hero.sanity, BATTLE_RULES.sanityMax - BATTLE_RULES.emptyDeckSanityLoss);
});

test('playing a card spends will and deals its damage', () => {
  const b = battle();
  assert.ok(playCard(b, 'skill', 0, 0));
  assert.equal(b.hero.will, 0);
  assert.equal(b.enemies[0].hp, 50 - 6);
  assert.equal(b.hero.soul, BATTLE_RULES.soulPerCard);
});

test('a card costing more than the current will cannot be played', () => {
  const b = battle({ skillDeck: deck(card('big', 3, [{ t: 'dmg', v: 20 }])) });
  assert.equal(playCard(b, 'skill', 0, 0), false);
  assert.equal(b.enemies[0].hp, 50);
});

test('strength, weak, vulnerable and focus change the hit', () => {
  const b = battle();
  const e = b.enemies[0];
  const eff = { t: 'dmg', v: 8 };
  b.hero.statuses.strength = 2;
  assert.equal(heroHitDamage(b, eff, e), 10);
  e.statuses.vulnerable = 1;
  assert.equal(heroHitDamage(b, eff, e), Math.floor(10 * BATTLE_RULES.vulnerableMult));
  b.hero.statuses.weak = 1;
  assert.equal(heroHitDamage(b, eff, e), Math.floor(10 * BATTLE_RULES.weakMult * BATTLE_RULES.vulnerableMult));
  delete b.hero.statuses.weak;
  delete e.statuses.vulnerable;
  assert.equal(heroHitDamage(b, eff, e, { focus: true }), 20);
});

test('being shaken lowers card damage by the penalty', () => {
  const b = battle();
  b.hero.sanity = BATTLE_RULES.sanityShaken - 1;
  assert.equal(heroHitDamage(b, { t: 'dmg', v: 6 }, b.enemies[0]), 6 - BATTLE_RULES.shakenPowerPenalty);
});

test('conditional bonus applies only when its condition holds', () => {
  const b = battle();
  const e = b.enemies[0];
  const eff = { t: 'dmg', v: 10, if: 'targetBleeding', bonus: 5 };
  assert.equal(heroHitDamage(b, eff, e), 10);
  e.statuses.bleed = 1;
  assert.equal(heroHitDamage(b, eff, e), 15);
});

test('damage can scale with debuff kinds and lost health', () => {
  const b = battle();
  const e = b.enemies[0];
  e.statuses.weak = 1; e.statuses.bleed = 2; e.statuses.guard = 3;
  assert.equal(heroHitDamage(b, { t: 'dmg', v: 0, scale: { debuffKinds: true, per: 8 } }, e), 16);
  b.hero.hp = 40;
  assert.equal(heroHitDamage(b, { t: 'dmg', v: 0, scale: { lostHpPct: 0.5 } }, e), 10);
});

test('guard absorbs enemy damage and drops at the start of the next turn', () => {
  const b = battle({
    skillDeck: deck(card('wall', 1, [{ t: 'status', s: 'guard', v: 5, target: 'self' }])),
    enemies: [idle(50, [{ name: 'hit', dmg: 8 }])],
  });
  playCard(b, 'skill', 0);
  endTurn(b);
  runEnemyPhase(b);
  assert.equal(b.hero.hp, 60 - 3);
  assert.equal(b.hero.statuses.guard, undefined);
});

test('enemy hits cost sanity and charge the soul gauge', () => {
  const b = battle({ enemies: [idle(50, [{ name: 'scare', dmg: 2, san: 7 }])] });
  endTurn(b);
  runEnemyPhase(b);
  assert.equal(b.hero.sanity, BATTLE_RULES.sanityMax - 7);
  assert.equal(b.hero.soul, BATTLE_RULES.soulPerHit);
});

test('calm cancels one sanity loss', () => {
  const b = battle({ enemies: [idle(50, [{ name: 'scare', san: 20 }])] });
  b.hero.statuses.calm = 1;
  endTurn(b);
  runEnemyPhase(b);
  assert.equal(b.hero.sanity, BATTLE_RULES.sanityMax);
});

test('sanity at zero causes panic: the next turn cannot play, then sanity recovers', () => {
  const b = battle({ enemies: [idle(50, [{ name: 'horror', san: 200 }])] });
  endTurn(b);
  runEnemyPhase(b);
  assert.equal(b.hero.sanity, 0);
  assert.equal(b.hero.panicTurn, true);
  assert.equal(playCard(b, 'skill', 0, 0), false);
  endTurn(b);
  assert.equal(b.hero.sanity, BATTLE_RULES.panicRecoverTo);
  assert.equal(b.hero.panic, false);
});

test('a stunned enemy loses its action', () => {
  const b = battle({ enemies: [idle(50, [{ name: 'hit', dmg: 10 }])] });
  b.enemies[0].statuses.stun = 1;
  endTurn(b);
  runEnemyPhase(b);
  assert.equal(b.hero.hp, 60);
  assert.equal(b.enemies[0].statuses.stun, undefined);
});

test('a bleeding enemy takes damage when it acts and bleed decays each round', () => {
  const b = battle();
  b.enemies[0].statuses.bleed = 3;
  endTurn(b);
  runEnemyPhase(b);
  assert.equal(b.enemies[0].hp, 47);
  assert.equal(b.enemies[0].statuses.bleed, 2);
});

test('killing every enemy wins and each kill restores sanity', () => {
  const b = battle({ enemies: [idle(5)] });
  b.hero.sanity = 50;
  playCard(b, 'skill', 0, 0);
  assert.equal(b.phase, 'won');
  assert.equal(b.hero.sanity, 50 + BATTLE_RULES.killSanity);
});

test('the hero at zero health loses, unless the battle forbids death', () => {
  const lose = battle({ enemies: [idle(50, [{ name: 'crush', dmg: 999 }])] });
  endTurn(lose);
  runEnemyPhase(lose);
  assert.equal(lose.phase, 'lost');
  const safe = battle({ enemies: [idle(50, [{ name: 'crush', dmg: 999 }])], noDeath: true });
  endTurn(safe);
  runEnemyPhase(safe);
  assert.equal(safe.hero.hp, 1);
  assert.equal(safe.phase, 'player');
});

test('a full soul gauge readies the ultimate, which costs no will', () => {
  const b = battle({ enemies: [idle(100)] });
  b.hero.soul = BATTLE_RULES.soulMax - BATTLE_RULES.soulPerCard;
  playCard(b, 'skill', 0, 0);
  assert.equal(b.hero.ultReady, true);
  assert.equal(b.hero.will, 0);
  assert.ok(playUltimate(b, 0));
  assert.equal(b.enemies[0].hp, 100 - 6 - 30);
  assert.equal(b.hero.soul, 0);
  assert.equal(b.hero.ultReady, false);
});

test('a companion acts at the end of each hero turn for its turns', () => {
  const b = battle({ scrollDeck: deck(card('friend', 0, [{ t: 'companion', turns: 2, each: [{ t: 'dmg', v: 4 }] }])) });
  playCard(b, 'scroll', 0);
  endTurn(b); runEnemyPhase(b);
  endTurn(b); runEnemyPhase(b);
  endTurn(b); runEnemyPhase(b);
  assert.equal(b.enemies[0].hp, 50 - 8);
  assert.equal(b.allies.length, 0);
});

test('haste lowers the next card cost by one', () => {
  const b = battle({ skillDeck: deck(card('two', 2, [{ t: 'dmg', v: 1 }])) });
  b.hero.statuses.haste = 1;
  assert.equal(cardCost(b, b.piles.skill.hand[0].card), 1);
  assert.ok(playCard(b, 'skill', 0, 0));
  assert.equal(b.hero.statuses.haste, undefined);
});

test('enemy intent damage includes the hero being vulnerable', () => {
  const b = battle();
  b.hero.statuses.vulnerable = 1;
  assert.equal(enemyHitDamage(b, b.enemies[0], { dmg: 8 }), 10);
});

test('enemies act one step at a time', () => {
  const b = battle({ enemies: [idle(50, [{ name: 'a', dmg: 1 }]), idle(50, [{ name: 'b', dmg: 1 }])] });
  endTurn(b);
  assert.equal(stepEnemy(b), true);
  assert.equal(b.hero.hp, 59);
  assert.equal(stepEnemy(b), false);
  assert.equal(b.hero.hp, 58);
  assert.equal(b.phase, 'player');
});

test('reinforcements join and keep the battle going', () => {
  const b = battle({ enemies: [idle(5)] });
  addEnemy(b, idle(10));
  playCard(b, 'skill', 0, 0);
  assert.equal(b.phase, 'player');
  assert.equal(aliveEnemies(b).length, 1);
});

test('the same seed gives the same shuffled hand', () => {
  const a = createBattle(buildEncounter('0-7'));
  const c = createBattle(buildEncounter('0-7'));
  assert.deepEqual(a.piles.scroll.hand.map((x) => x.card.id), c.piles.scroll.hand.map((x) => x.card.id));
});

test('story encounters build fifteen and fifteen card decks', () => {
  for (const id of Object.keys(ENCOUNTERS)) {
    const o = buildEncounter(id);
    assert.equal(o.skillDeck.length, BATTLE_RULES.deckSkill, id);
    assert.equal(o.scrollDeck.length, BATTLE_RULES.deckScroll, id);
    assert.ok(o.scrollDeck.every(Boolean), id);
    assert.ok(o.enemies.every((e) => e.hp > 0 && e.pattern.length > 0), id);
  }
});

test('the tutorial deck does not hold the companion card of its own fighter', () => {
  const names = STARTER_SCROLLS.map((id) => getScroll(id).name);
  assert.ok(!names.includes('나모'));
  assert.equal(ENCOUNTERS['0-2'].hero, 'namo');
});
