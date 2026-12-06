// 행동력, 탐색, 단속 and attendance (src/data/modes.js, design/game-brief.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STAMINA, maxStamina, stamina, spendStamina, roundCost, DUNGEONS, isBossRound, exploreXp, exploreEnemies, roundEnemies,
  RAID_BOSSES, bossDiffs, canEnter, raidEnemies, raidReward, DIFF_ORDER, RAID_MINIONS, attendanceReward, attendance, checkIn, today, ATTENDANCE,
} from '../../../src/data/modes.js';
import { ENEMIES, buildBattleOptions, STARTER_SCROLLS } from '../../../src/data/encounters.js';
import { createBattle } from '../../../src/battle/engine.js';
import { defaultSave } from '../../../src/engine/save.js';

const day = (d) => new Date(2026, 11, d, 12);
const saveAt = (level) => ({ ...defaultSave(), account: { level, xp: 0 } });

test('max 행동력 is 56 at level 1 and grows by 2 a level', () => {
  assert.equal(maxStamina(1), 56);
  assert.equal(maxStamina(2), 58);
  assert.equal(maxStamina(20), 94);
});

const at = (h, m = 0) => new Date(2026, 11, 1, h, m);

test('행동력 comes back 2 an hour and is spent only when there is enough', () => {
  const s = saveAt(1);
  assert.equal(stamina(s, at(9)).value, 56);
  assert.equal(spendStamina(s, 50, at(9)), true);
  assert.equal(spendStamina(s, 10, at(9)), false);
  assert.equal(stamina(s, at(9, 29)).value, 6);
  assert.equal(stamina(s, at(9, 30)).value, 7);
  assert.equal(stamina(s, at(12)).value, 12);
  assert.equal(stamina(s, at(12, 10)).nextIn, 20 * 60000);
});

test('행동력 stops at the maximum and a full bar does not bank time', () => {
  const s = saveAt(1);
  stamina(s, at(1));
  spendStamina(s, 4, at(20)); // full for 19 hours, then spent
  assert.equal(stamina(s, at(20, 59)).value, 53);
  assert.equal(stamina(s, at(21)).value, 54);
  assert.deepEqual(stamina(s, at(23, 30)), { value: 56, max: 56, nextIn: 0 });
});

test('a level-up raises the cap and gives the new points at once', () => {
  const s = saveAt(1);
  spendStamina(s, 20, at(3));
  s.account.level = 3;
  assert.equal(stamina(s, at(3)).value, 40);
  assert.equal(stamina(s, at(3)).max, 60);
});

test('an older daily-refill save carries its value over and starts counting', () => {
  const s = { ...saveAt(1), stamina: { value: 30, day: '2026-11-30', max: 56 } };
  assert.equal(stamina(s, at(8)).value, 30);
  assert.equal(stamina(s, at(9)).value, 32);
});

test('탐색 rounds cost 6 from round 5; rounds 1-4 are covered by the entry', () => {
  assert.equal(STAMINA.exploreEntry, 10);
  for (const r of [1, 2, 3, 4]) assert.equal(roundCost(r), 0);
  for (const r of [5, 6, 12]) assert.equal(roundCost(r), 6);
});

test('five dungeons, a boss every fifth round worth more XP', () => {
  assert.equal(DUNGEONS.length, 5);
  for (const d of DUNGEONS) {
    for (const id of [...d.pool, ...d.boss]) assert.ok(ENEMIES[id], `${d.id} ${id}`);
    assert.ok(isBossRound(5) && isBossRound(10) && !isBossRound(4));
    assert.ok(exploreXp(d, 5) > exploreXp(d, 6), 'boss round pays more than the next');
    assert.deepEqual(exploreEnemies(d, 5), d.boss);
    assert.deepEqual(exploreEnemies(d, 3), exploreEnemies(d, 3), 'rounds are the same each time');
    assert.ok(roundEnemies(d, 12)[0].hp > roundEnemies(d, 2)[0].hp || roundEnemies(d, 12).length >= roundEnemies(d, 2).length);
  }
});

test('eight bosses in order; 헹기스트 and 트리스탄의 독룡 have only Hard and Sin', () => {
  assert.deepEqual(RAID_BOSSES.map((b) => b.name), ['애델프리드', '이켈', '위하', '체르디치', '엘라', '슬레드', '헹기스트', '트리스탄의 독룡']);
  assert.deepEqual(bossDiffs(RAID_BOSSES[6]), ['hard', 'sin']);
  assert.deepEqual(bossDiffs(RAID_BOSSES[7]), ['hard', 'sin']);
  for (const b of RAID_BOSSES.slice(0, 6)) assert.deepEqual(bossDiffs(b), DIFF_ORDER);
});

test('every entry costs 10-50 행동력, harder costs more and opens later', () => {
  for (const b of RAID_BOSSES) {
    const ds = bossDiffs(b);
    ds.forEach((d, k) => {
      assert.ok(b.cost[d] >= 10 && b.cost[d] <= 50, `${b.id} ${d}`);
      if (k) { assert.ok(b.cost[d] > b.cost[ds[k - 1]]); assert.ok(b.gates[d] > b.gates[ds[k - 1]]); }
    });
  }
  assert.equal(Math.max(...RAID_BOSSES.flatMap((b) => Object.values(b.cost))), 50);
  assert.equal(Math.min(...RAID_BOSSES.flatMap((b) => Object.values(b.cost))), 10);
});

test('level gates decide who may enter', () => {
  const a = RAID_BOSSES[0];
  assert.equal(canEnter(a, 'easy', 1), true);
  assert.equal(canEnter(a, 'sin', 11), false);
  assert.equal(canEnter(a, 'sin', 12), true);
  assert.equal(canEnter(RAID_BOSSES[6], 'easy', 20), false);
});

test('Easy and Medium have no second phase; Hard and Sin do, Sin the toughest', () => {
  for (const b of RAID_BOSSES.filter((x) => !x.parts)) {
    const ds = bossDiffs(b);
    for (const d of ds) {
      const [e] = raidEnemies(b, d);
      assert.equal(!!e.phase2, d === 'hard' || d === 'sin', `${b.id} ${d}`);
      for (const id of (b.enemy.phase2.summon || [])) assert.ok(RAID_MINIONS[id] || ENEMIES[id], id);
    }
    const hp = ds.map((d) => raidEnemies(b, d)[0].hp);
    hp.forEach((v, k) => { if (k) assert.ok(v > hp[k - 1], `${b.id} hp rises`); });
    const r = ds.map((d) => raidReward(b, d));
    r.forEach((v, k) => { if (k) assert.ok(v.xp > r[k - 1].xp && v.echo > r[k - 1].echo); });
  }
});

test('every raid and dungeon round builds a battle', () => {
  const hero = (enemies) => createBattle(buildBattleOptions({ hero: 'protagonist', scrolls: STARTER_SCROLLS, enemies, seed: 3 }));
  for (const b of RAID_BOSSES) for (const d of bossDiffs(b)) assert.equal(hero(raidEnemies(b, d)).phase, 'player');
  for (const d of DUNGEONS) for (const r of [1, 5]) assert.equal(hero(roundEnemies(d, r)).phase, 'player');
});

test('attendance: 21 days, 500 every 7th, 1000 on the last', () => {
  assert.equal(ATTENDANCE.days, 21);
  assert.equal(attendanceReward(1), 100);
  assert.equal(attendanceReward(7), 500);
  assert.equal(attendanceReward(14), 500);
  assert.equal(attendanceReward(21), 1000);
  const total = Array.from({ length: 21 }, (_, i) => attendanceReward(i + 1)).reduce((a, b) => a + b, 0);
  assert.equal(total, 18 * 100 + 2 * 500 + 1000);
});

test('one stamp a day; after day 21 a new card starts', () => {
  const s = defaultSave();
  assert.deepEqual(checkIn(s, day(1)), { day: 1, echo: 100 });
  assert.equal(checkIn(s, day(1)), null, 'twice in a day');
  assert.equal(attendance(s, day(1)).done, true);
  assert.equal(attendance(s, day(2)).done, false);
  s.attendance = { count: 21, last: today(day(3)) };
  assert.equal(attendance(s, day(4)).next, 1);
  assert.equal(s.currency.echo, 100);
});
