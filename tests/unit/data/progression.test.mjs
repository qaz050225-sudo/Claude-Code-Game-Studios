import test from 'node:test';
import assert from 'node:assert/strict';
import { GROWTH, xpToNext, ensureGrowth, addXp, fighterProfile, equipItem, holderOf, fighterForStage, awardBattle, upgradeSkill, ownedCharacters, growthOf, dropTier } from '../../../src/data/progression.js';
import { GEAR } from '../../../src/data/gear.js';
import { canWear, getItem } from '../../../src/data/items.js';
import { GACHA, pull, roll } from '../../../src/data/gacha.js';
import { getCharacter } from '../../../src/data/characters.js';
import { buildEncounter } from '../../../src/data/encounters.js';
import { defaultSave } from '../../../src/engine/save.js';

const fresh = () => ensureGrowth(defaultSave());
/** Deterministic stream: cycles through the given values. */
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };

test('a fresh save owns only the protagonist at level 1', () => {
  const s = fresh();
  assert.deepEqual(ownedCharacters(s).map((c) => c.id), ['protagonist']);
  assert.equal(growthOf(s, 'protagonist').level, 1);
});

test('every owned character shares the account level, new ones included', () => {
  const s = fresh();
  addXp(s, xpToNext(1) + xpToNext(2));
  s.roster.merlin = { awaken: 0 };
  assert.equal(growthOf(s, 'merlin').level, 3);
  assert.equal(growthOf(s, 'protagonist').level, 3);
});

test('an old save with per-character levels keeps its best level', () => {
  const s = defaultSave();
  s.roster = { protagonist: { level: 4, xp: 10, awaken: 0 }, merlin: { level: 7, xp: 0, awaken: 0 } };
  ensureGrowth(s);
  assert.equal(s.account.level, 7);
});

test('xp carries over levels and stops at the cap', () => {
  const s = fresh();
  const r = addXp(s, xpToNext(1) + xpToNext(2) + 5);
  assert.deepEqual([r.from, r.to], [1, 3]);
  assert.equal(s.account.xp, 5);
  addXp(s, 1e6);
  assert.equal(s.account.level, GROWTH.maxLevel);
});

test('levels raise stats and upgrade skills at the listed levels', () => {
  const s = fresh();
  const base = fighterProfile(s, 'protagonist');
  s.account.level = GROWTH.upgradeLevels[0];
  const p = fighterProfile(s, 'protagonist');
  assert.equal(p.stats.hp, base.stats.hp + GROWTH.hpPerLevel * (GROWTH.upgradeLevels[0] - 1));
  assert.equal(p.skills[0].name, `${base.skills[0].name}+`);
  assert.equal(p.skills[1].name, base.skills[1].name);
});

test('upgradeSkill grows damage, guard and heal but not cost', () => {
  const c = getCharacter('protagonist');
  const up = upgradeSkill(c.skills[1]);
  assert.equal(up.cost, c.skills[1].cost);
  assert.ok(up.effects.find((e) => e.s === 'guard').v > c.skills[1].effects.find((e) => e.s === 'guard').v);
});

test('set pieces fit only their owner; general gear fits its class', () => {
  const s = fresh();
  s.roster.merlin = { awaken: 0 }; s.roster.rowena = { awaken: 0 };
  s.items.push('set_dusk_weapon', 'g_mage_weapon_3', 'g_knight_weapon_3');
  assert.equal(equipItem(s, 'protagonist', 'weapon', 'set_dusk_weapon'), true);
  assert.equal(fighterProfile(s, 'protagonist').stats.atk, getCharacter('protagonist').stats.atk + 40);
  assert.equal(equipItem(s, 'merlin', 'weapon', 'set_dusk_weapon'), false, 'another owner set');
  assert.equal(equipItem(s, 'merlin', 'weapon', 'g_knight_weapon_3'), false, 'wrong class');
  assert.equal(equipItem(s, 'merlin', 'weapon', 'g_mage_weapon_3'), true);
  assert.equal(equipItem(s, 'rowena', 'weapon', 'g_mage_weapon_3'), true, 'same class can take it over');
  assert.equal(holderOf(s, 'g_mage_weapon_3'), 'rowena');
  assert.equal(s.equip.merlin.weapon, undefined);
  assert.equal(equipItem(s, 'rowena', 'head', 'g_mage_weapon_3'), false, 'wrong slot');
  assert.equal(equipItem(s, 'rowena', 'weapon', 'g_mage_weapon_5'), false, 'not owned');
});

test('general gear: 6 classes x 8 slots x 5, each wearable by its class only', () => {
  assert.equal(GEAR.length, 240);
  const knight = getCharacter('gawain');
  assert.ok(canWear(knight, getItem('g_knight_head_1')));
  assert.ok(!canWear(knight, getItem('g_rogue_head_1')));
  const t1 = getItem('g_knight_top_1'); const t5 = getItem('g_knight_top_5');
  assert.ok(t5.stats.hp > t1.stats.hp, 'higher tiers are stronger');
});

test('five set pieces swap two skills', () => {
  const s = fresh();
  const slots = ['head', 'top', 'ring', 'bottom', 'shoes'];
  for (const sl of slots) { s.items.push(`set_dusk_${sl}`); equipItem(s, 'protagonist', sl, `set_dusk_${sl}`); }
  const p = fighterProfile(s, 'protagonist');
  assert.deepEqual(p.set.combos, ['A']);
  assert.ok(p.passives.length > 0);
  assert.equal(p.skills[0].id, 'pro_baton_s');
});

test('uncleared stages use the scripted fighter, cleared ones the chosen one, guests stay', () => {
  const s = fresh();
  s.roster.merlin = { awaken: 0 };
  s.fighter = 'merlin';
  assert.equal(fighterForStage(s, '0-3'), 'protagonist');
  s.progress.cleared['0-3'] = true;
  assert.equal(fighterForStage(s, '0-3'), 'merlin');
  s.progress.cleared['0-2'] = true;
  assert.notEqual(fighterForStage(s, '0-2'), 'merlin');
});

test('from act 1 on, even an uncleared stage is fought by the chosen fighter (act 0 stays scripted)', () => {
  const s = fresh();
  s.roster.merlin = { awaken: 0 };
  s.fighter = 'merlin';
  assert.equal(fighterForStage(s, '1-2'), 'merlin');
  assert.equal(fighterForStage(s, '2-5'), 'merlin');
  assert.equal(fighterForStage(s, '0-4'), 'protagonist');
});

test('the encounter uses the profile deck and stats', () => {
  const s = fresh();
  s.account.level = 10;
  const p = fighterProfile(s, 'protagonist');
  const e = buildEncounter('0-3', { heroId: 'protagonist', profile: p });
  assert.equal(e.hero.hp, p.stats.hp);
  assert.equal(e.skillDeck.length, 20);
  assert.ok(e.skillDeck.some((c) => c.name.endsWith('+')));
});

test('battle awards: xp always, a gear drop on a first clear, echo only on replays', () => {
  const s = fresh();
  const a = awardBattle(s, '0-3', 'protagonist', seq(0.1, 0.2, 0.3));
  assert.ok(a.xp > 0); assert.equal(a.echo, 0);
  assert.ok(a.drop && a.dropNew); assert.ok(s.items.includes(a.drop.id));
  assert.equal(a.drop.tier, dropTier('0-3'));
  assert.equal(a.drop.classes[0], 'adventurer', 'favours the fighter class');
  s.progress.cleared['0-3'] = true;
  const before = s.currency.echo;
  const r = awardBattle(s, '0-3', 'protagonist', seq(0.99));
  assert.equal(r.drop, null, 'no replay drop on a high roll');
  assert.equal(r.echo, GROWTH.replayEcho);
  assert.equal(s.currency.echo, before + GROWTH.replayEcho);
});

test('drop tiers rise through the story and act 1 starts higher', () => {
  assert.equal(dropTier('0-1'), 1);
  assert.ok(dropTier('1-2') >= dropTier('0-7'));
  assert.ok(dropTier('1-7') > dropTier('0-7'));
});

test('gacha: rates map to results, pity guarantees a character', () => {
  assert.equal(roll(seq(0.01, 0)).kind, 'character');
  assert.equal(roll(seq(0.01, 0)).rarity, 5);
  assert.equal(roll(seq(0.1, 0)).rarity, 4);
  assert.equal(roll(seq(0.9, 0)).kind, 'item');
  assert.equal(roll(seq(0.9, 0.9), true).kind, 'character');
});

test('gacha: pays, refuses when short, awakens duplicates, refunds item duplicates', () => {
  const s = fresh();
  s.currency.echo = 50;
  assert.equal(pull(s, 1, seq(0.5)).ok, false);
  s.currency.echo = GACHA.multiCost;
  const r = pull(s, GACHA.multi, seq(0.9));
  assert.equal(r.results.length, GACHA.multi);
  assert.equal(s.items.length, 1, 'same item every time');
  assert.ok(getItem(s.items[0]), 'the item exists');
  assert.equal(s.currency.echo, (GACHA.multi - 1) * GACHA.dupeItemEcho);
  s.currency.echo = 1000;
  pull(s, 1, seq(0.1, 0)); pull(s, 1, seq(0.1, 0));
  const id = Object.keys(s.roster).find((k) => k !== 'protagonist');
  assert.equal(s.roster[id].awaken, 1);
});

test('gacha: the tenth pull without a character is one', () => {
  const s = fresh();
  s.currency.echo = GACHA.cost * GACHA.pity;
  const kinds = [];
  for (let i = 0; i < GACHA.pity; i++) kinds.push(pull(s, 1, seq(0.9, 0.5)).results[0].kind);
  assert.equal(kinds.indexOf('character'), GACHA.pity - 1);
});
