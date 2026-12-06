import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createBattle, playCard, playUltimate, endTurn, runEnemyPhase, stepEnemy, drawCard,
  heroHitDamage, enemyHitDamage, cardCost, addEnemy, aliveEnemies, atkMult, takenMult,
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

test('being shaken lowers card damage by the penalty', () => {
  const b = battle();
  b.hero.sanity = BATTLE_RULES.sanityShaken - 1;
  b.hero.dazed = false;
  assert.equal(heroHitDamage(b, { t: 'dmg', v: 60 }, b.enemies[0]), 60 - BATTLE_RULES.shakenPowerPenalty);
});

test('conditional bonus applies only when its condition holds', () => {
  const b = battle();
  const e = b.enemies[0];
  const eff = { t: 'dmg', v: 10, if: 'targetDebuffed', bonus: 5 };
  assert.equal(heroHitDamage(b, eff, e), 10);
  e.debuffs.push({ s: 'fear', stacks: 1, turns: 3 });
  assert.equal(heroHitDamage(b, eff, e), 15);
});

test('damage can scale with debuff kinds and lost health', () => {
  const b = battle();
  const e = b.enemies[0];
  e.debuffs.push({ s: 'fear', stacks: 1, turns: 3 }, { s: 'regret', stacks: 0, turns: 3 });
  e.statuses.guard = 3;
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

// A companion that hits for 10, 20 and 30 in turn, so each action can be told apart.
const pal = (over = {}) => ({
  id: 'pal', name: 'pal', title: 't', hp: 100, color: '#fff', silhouette: {},
  skills: [
    { name: 's1', fx: [{ t: 'dmg', v: 10 }] },
    { name: 's2', fx: [{ t: 'dmg', v: 20 }] },
    { name: 's3', fx: [{ t: 'dmg', v: 30 }] },
  ],
  ...over,
});
const summon = (ally = pal()) => card('call', 0, [{ t: 'summon', ally }]);
const fullTurn = (b) => { endTurn(b); runEnemyPhase(b); };

test('a companion uses its skills 1, 2, 3, 1 and an enhanced 2, then leaves', () => {
  const b = battle({ scrollDeck: deck(summon()), enemies: [idle(1000)] });
  playCard(b, 'scroll', 0);
  for (let k = 0; k < 5; k++) fullTurn(b);
  // 10 + 20 + 30 + 10 + 20 × 1.5
  assert.equal(b.enemies[0].hp, 1000 - (10 + 20 + 30 + 10 + 30));
  assert.equal(b.allies.length, 0);
});

test('companions act before the enemies when the turn ends', () => {
  const b = battle({ scrollDeck: deck(summon()), enemies: [idle(1000, [{ name: 'hit', dmg: 1 }])] });
  playCard(b, 'scroll', 0);
  b.events.length = 0;
  fullTurn(b);
  const order = b.events.filter((e) => e.type === 'allyAct' || e.type === 'act').map((e) => e.type);
  assert.deepEqual(order, ['allyAct', 'act']);
});

test('the first companion stands right of the hero, the second left, then any free slot', () => {
  const frail = pal({ hp: 1 });
  const b = battle({ scrollDeck: deck(summon(frail)), enemies: [idle(1000)] });
  playCard(b, 'scroll', 0);
  playCard(b, 'scroll', 0);
  assert.deepEqual(b.allies.map((a) => a.slot), [0, 1]);
  b.allies = b.allies.filter((a) => a.slot === 1); // the right one is gone
  playCard(b, 'scroll', 0);
  assert.deepEqual(b.allies.map((a) => a.slot), [0, 1]);
});

test('no more than two companions take the field', () => {
  const b = battle({ scrollDeck: deck(summon()), enemies: [idle(1000)] });
  assert.ok(playCard(b, 'scroll', 0));
  assert.ok(playCard(b, 'scroll', 0));
  assert.equal(playCard(b, 'scroll', 0), false);
  assert.equal(b.allies.length, BATTLE_RULES.allyMax);
});

test('a companion at zero HP leaves the field', () => {
  const b = battle({
    scrollDeck: deck(summon(pal({ hp: 5, skills: [{ name: 'a', fx: [{ t: 'taunt' }] }, { name: 'b', fx: [] }, { name: 'c', fx: [] }] }))),
    enemies: [idle(1000, [{ name: 'hit', dmg: 9 }])],
  });
  playCard(b, 'scroll', 0);
  fullTurn(b);
  assert.equal(b.allies.length, 0);
  assert.equal(b.hero.hp, 60, 'the taunting companion took the hit');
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

test('joy raises and regret lowers the damage a hit deals', () => {
  const b = battle();
  const e = b.enemies[0];
  const eff = { t: 'dmg', v: 100 };
  playCard(b, 'scroll', 0);
  b.hero.buffs.joy = { stacks: 5, turns: 5 };
  assert.equal(heroHitDamage(b, eff, e), 108);
  b.hero.buffs = {};
  b.hero.debuffs = [{ s: 'regret', stacks: 5, turns: 3 }];
  assert.equal(heroHitDamage(b, eff, e), 90);
});

test('a dazed hero deals thirty percent less', () => {
  const b = battle();
  b.hero.dazed = true;
  assert.equal(atkMult(b, b.hero), 1 + BATTLE_RULES.dazedAtk);
  assert.equal(heroHitDamage(b, { t: 'dmg', v: 100 }, b.enemies[0]), 70);
});

test('sanity at seventy or less dazes the next turn', () => {
  const b = battle({ enemies: [idle(500, [{ name: 'scare', san: 30 }])] });
  endTurn(b);
  runEnemyPhase(b);
  assert.equal(b.hero.sanity, 70);
  assert.equal(b.hero.dazed, true);
});

test('sanity at thirty or less brings a random manifestation on the next turn', () => {
  const b = battle({ enemies: [idle(500, [{ name: 'horror', san: 70 }])] });
  endTurn(b);
  runEnemyPhase(b);
  assert.ok(b.hero.manifest, 'manifested');
});

test('the hero being in despair manifest takes fifteen percent more from enemies', () => {
  const b = battle();
  b.hero.manifest = { s: 'despair', turns: 3 };
  assert.ok(Math.abs(takenMult(b, b.hero) - 1.15) < 1e-9);
  assert.equal(enemyHitDamage(b, b.enemies[0], { dmg: 100 }), 115);
});

test('a stunned hero spends the next card for nothing', () => {
  const b = battle();
  b.hero.statuses.stun = 1;
  assert.ok(playCard(b, 'skill', 0, 0));
  assert.equal(b.enemies[0].hp, 50);
  assert.equal(b.hero.statuses.stun, undefined);
});

test('a human enemy whose sanity drops to seventy percent skips its next action, then refills', () => {
  const man = { ...idle(500, [{ name: 'hit', dmg: 10 }]), human: true };
  const b = battle({ enemies: [man], skillDeck: deck(card('taunt', 0, [{ t: 'mind', v: 15 }])) });
  const e = b.enemies[0];
  assert.equal(e.sanity, BATTLE_RULES.enemySanityMax);
  playCard(b, 'skill', 0, 0);
  assert.equal(e.sanity, 35);
  assert.equal(e.broken, 1);
  assert.equal(takenMult(b, e), 1 + BATTLE_RULES.enemyBrokenTaken);
  endTurn(b); runEnemyPhase(b);
  assert.equal(b.hero.hp, 60, 'stunned by its own fear');
  endTurn(b); runEnemyPhase(b);
  assert.equal(e.sanity, BATTLE_RULES.enemySanityMax);
  assert.equal(e.broken, 0);
  assert.equal(b.hero.hp, 50);
});

test('fomor have no sanity and ignore mind damage', () => {
  const b = battle({ skillDeck: deck(card('taunt', 0, [{ t: 'mind', v: 15 }])) });
  playCard(b, 'skill', 0, 0);
  assert.equal(b.enemies[0].sanity, undefined);
  assert.equal(b.enemies[0].broken, 0);
});

test('an enemy debuff on the hero lasts three hero turns', () => {
  const b = battle({ enemies: [idle(500, [{ name: 'curse', status: { s: 'regret', v: 1, target: 'hero' } }, { name: 'wait' }, { name: 'wait' }, { name: 'wait' }])] });
  endTurn(b); runEnemyPhase(b);
  for (let t = 0; t < 3; t++) {
    assert.equal(b.hero.debuffs.length, 1, `hero turn ${t + 1}`);
    endTurn(b); runEnemyPhase(b);
  }
  assert.equal(b.hero.debuffs.length, 0);
});

test('the boss starts with its opening buffs on story difficulty', () => {
  const b = createBattle(buildEncounter('1-15'));
  assert.ok(b.enemies[0].buffs.joy, 'joy at start');
});
