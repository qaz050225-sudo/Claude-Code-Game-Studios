import test from 'node:test';
import assert from 'node:assert/strict';
import { GROWTH, xpToNext, ensureGrowth, addXp, fighterProfile, equipItem, holderOf, fighterForStage, awardBattle, upgradeSkill, ownedCharacters } from '../../../src/data/progression.js';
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
  assert.equal(s.roster.protagonist.level, 1);
});

test('xp carries over levels and stops at the cap', () => {
  const s = fresh();
  const r = addXp(s, 'protagonist', xpToNext(1) + xpToNext(2) + 5);
  assert.deepEqual([r.from, r.to], [1, 3]);
  assert.equal(s.roster.protagonist.xp, 5);
  addXp(s, 'protagonist', 1e6);
  assert.equal(s.roster.protagonist.level, GROWTH.maxLevel);
});

test('levels raise stats and upgrade skills at the listed levels', () => {
  const s = fresh();
  const base = fighterProfile(s, 'protagonist');
  s.roster.protagonist.level = GROWTH.upgradeLevels[0];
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

test('equipping moves an item between characters and adds its stats', () => {
  const s = fresh();
  s.roster.merlin = { level: 1, xp: 0, awaken: 0 };
  s.items.push('set_dusk_weapon');
  assert.equal(equipItem(s, 'protagonist', 'weapon', 'set_dusk_weapon'), true);
  assert.equal(fighterProfile(s, 'protagonist').stats.atk, getCharacter('protagonist').stats.atk + 4);
  assert.equal(equipItem(s, 'merlin', 'weapon', 'set_dusk_weapon'), true);
  assert.equal(holderOf(s, 'set_dusk_weapon'), 'merlin');
  assert.equal(s.equip.protagonist.weapon, undefined);
  assert.equal(equipItem(s, 'merlin', 'head', 'set_dusk_weapon'), false, 'wrong slot');
  assert.equal(equipItem(s, 'merlin', 'weapon', 'set_stage_weapon'), false, 'not owned');
});

test('five set pieces swap two skills', () => {
  const s = fresh();
  const slots = ['head', 'necklace', 'top', 'bottom', 'ring'];
  for (const sl of slots) { s.items.push(`set_dusk_${sl}`); equipItem(s, 'protagonist', sl, `set_dusk_${sl}`); }
  const p = fighterProfile(s, 'protagonist');
  assert.ok(p.set.tiers.includes(5));
  assert.equal(p.skills[0].id, 'pro_baton_s');
});

test('uncleared stages use the scripted fighter, cleared ones the chosen one, guests stay', () => {
  const s = fresh();
  s.roster.merlin = { level: 1, xp: 0, awaken: 0 };
  s.fighter = 'merlin';
  assert.equal(fighterForStage(s, '0-3'), 'protagonist');
  s.progress.cleared['0-3'] = true;
  assert.equal(fighterForStage(s, '0-3'), 'merlin');
  s.progress.cleared['0-2'] = true;
  assert.notEqual(fighterForStage(s, '0-2'), 'merlin');
});

test('the encounter uses the profile deck and stats', () => {
  const s = fresh();
  s.roster.protagonist.level = 10;
  const p = fighterProfile(s, 'protagonist');
  const e = buildEncounter('0-3', { heroId: 'protagonist', profile: p });
  assert.equal(e.hero.hp, p.stats.hp);
  assert.equal(e.skillDeck.length, 15);
  assert.ok(e.skillDeck.some((c) => c.name.endsWith('+')));
});

test('battle awards: xp always, echo only on replays', () => {
  const s = fresh();
  const a = awardBattle(s, '0-3', 'protagonist');
  assert.ok(a.xp > 0); assert.equal(a.echo, 0);
  s.progress.cleared['0-3'] = true;
  const before = s.currency.echo;
  assert.equal(awardBattle(s, '0-3', 'protagonist').echo, GROWTH.replayEcho);
  assert.equal(s.currency.echo, before + GROWTH.replayEcho);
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
  const r = pull(s, GACHA.multi, seq(0.9, 0));
  assert.equal(r.results.length, GACHA.multi);
  assert.equal(s.items.length, 1, 'same item every time');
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
