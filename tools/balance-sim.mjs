// Monte Carlo balance lab (from godot-monte-carlo-balancer, cut to what this game needs).
// Plays every story battle and every 단속 difficulty many times with two bot play styles on the
// real engine and data, and writes win rates with 95% Wilson intervals to production/qa/.
//   node tools/balance-sim.mjs [runs=200]
// Story level is the level a player reaches by clearing the story once, in order. Gear follows
// the design's own assumption (src/data/encounters.js DIFFICULTY): none in act 0, then a full
// set of the stage's drop tier of the fighter's class. 단속 is fought at each difficulty's gate
// level with the gear of the last story stage.
// shortcut: no 탐색 (endless, no win/lose band) and no party raid AI choices beyond play order.
import { writeFileSync } from 'node:fs';
import { createBattle, playCard, playUltimate, endTurn, runEnemyPhase, canPlay, needsTarget, aliveEnemies, seededRandom } from '../src/battle/engine.js';
import { ENCOUNTERS, buildEncounter, buildBattleOptions, buildPartyOptions, scrollDeckFor, STARTER_SCROLLS } from '../src/data/encounters.js';
import { defaultSave } from '../src/engine/save.js';
import { ensureGrowth, awardBattle, fighterForStage, fighterProfile, equipItem, raidParty, dropTier } from '../src/data/progression.js';
import { GEAR } from '../src/data/gear.js';
import { getCharacter } from '../src/data/characters.js';
import { RAID_BOSSES, DIFF_ORDER, raidEnemies } from '../src/data/modes.js';
import { GACHA } from '../src/data/gacha.js';

/** Turns after which a fight counts as lost (a stall is a design failure too). */
export const TURN_CAP = 40;
/** The band a stage's win rate should sit in, per play style. */
export const TARGET = { casual: [0.5, 1], focused: [0.8, 1] };

/** 95% Wilson score interval for k wins in n runs. */
export function wilson(k, n, z = 1.96) {
  if (!n) return [0, 1];
  const p = k / n;
  const d = 1 + (z * z) / n;
  const c = p + (z * z) / (2 * n);
  const r = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [Math.max(0, (c - r) / d), Math.min(1, (c + r) / d)];
}

const hpOf = (e) => e.hp;
/**
 * Bot play styles. casual: any playable card, in random order, the ultimate whenever ready.
 * focused: the ultimate first, then the dearest card it can pay for, aimed at the weakest enemy.
 */
const STYLES = {
  casual: (b, rnd) => {
    const opts = playable(b);
    return opts.length ? opts[Math.floor(rnd() * opts.length)] : null;
  },
  focused: (b) => playable(b).sort((x, y) => y.cost - x.cost)[0] || null,
};

function playable(b) {
  const out = [];
  for (const kind of ['skill', 'scroll']) {
    b.piles[kind].hand.forEach((c, i) => { if (canPlay(b, kind, i)) out.push({ kind, i, cost: c.card.cost || 0, card: c.card }); });
  }
  return out;
}

/** Plays one battle to the end. @returns {{won:boolean, turns:number}} */
export function playOut(opt, style, seed) {
  const b = createBattle({ ...opt, seed });
  const rnd = seededRandom(seed * 7 + 1);
  const pick = STYLES[style];
  while (b.phase !== 'won' && b.phase !== 'lost' && b.turn <= TURN_CAP) {
    const target = () => {
      const alive = aliveEnemies(b);
      return (style === 'focused' ? alive.slice().sort((a, z) => hpOf(a) - hpOf(z)) : alive)[0];
    };
    if (b.hero.ultReady && b.hero.ultimate && target()) playUltimate(b, target().key);
    let guard = 30;
    while (b.phase === 'player' && guard-- > 0) {
      const m = pick(b, rnd);
      if (!m || !target()) break;
      playCard(b, m.kind, m.i, needsTarget(m.card) ? target().key : undefined);
    }
    if (b.phase !== 'player') break;
    endTurn(b);
    runEnemyPhase(b);
  }
  return { won: b.phase === 'won', turns: b.turn };
}

/** Puts a full set of one gear tier of each owned character's class on them. */
function wearTier(save, tier) {
  for (const id of Object.keys(save.roster)) {
    const cls = getCharacter(id).cls;
    for (const g of GEAR) if (g.tier === tier && g.classes[0] === cls) { if (!save.items.includes(g.id)) save.items.push(g.id); equipItem(save, id, g.slot, g.id); }
  }
}

/** Every fight the lab runs, with the save state a story-only player has when they reach it. */
export function fights() {
  const save = defaultSave();
  ensureGrowth(save);
  const list = [];
  for (const id of Object.keys(ENCOUNTERS)) {
    const enc = ENCOUNTERS[id];
    if (enc.noDeath) continue; // the tutorial cannot be lost
    if (!id.startsWith('0-')) wearTier(save, dropTier(id));
    const heroId = fighterForStage(save, id);
    const profile = getCharacter(heroId) ? fighterProfile(save, heroId) : null;
    list.push({ name: `스토리 ${id}`, level: profile ? profile.level : '-', opt: buildEncounter(id, { heroId, profile }) });
    awardBattle(save, id, heroId, seededRandom(id.length * 31));
    save.progress.cleared[id] = true;
  }
  const at = (lv) => { const s = structuredClone(save); s.account = { level: lv, xp: 0 }; return s; };
  for (const boss of RAID_BOSSES) {
    for (const d of DIFF_ORDER) {
      if (boss.gates[d] == null) continue;
      const s = at(boss.gates[d]);
      const scrolls = scrollDeckFor({ scrolls: STARTER_SCROLLS }, null);
      const opt = boss.parts
        ? buildPartyOptions({ party: raidParty(s, boss.party), profiles: Object.fromEntries(raidParty(s, boss.party).map((id) => [id, fighterProfile(s, id)])), scrolls, enemies: raidEnemies(boss, d), rules: boss.rules })
        : buildBattleOptions({ hero: s.fighter, profile: fighterProfile(s, s.fighter), scrolls, enemies: raidEnemies(boss, d) });
      list.push({ name: `단속 ${boss.name} ${d}`, level: boss.gates[d], opt });
    }
  }
  return { list, save };
}

/** Runs every fight `runs` times per style. */
export function simulate(runs = 200) {
  const { list, save } = fights();
  const rows = list.map((f) => {
    const out = { name: f.name, level: f.level };
    for (const style of Object.keys(STYLES)) {
      let won = 0; let turns = 0;
      for (let s = 1; s <= runs; s++) { const r = playOut(f.opt, style, s); won += r.won; turns += r.turns; }
      const [lo, hi] = wilson(won, runs);
      const [min, max] = TARGET[style];
      out[style] = { rate: won / runs, lo, hi, turns: turns / runs, verdict: hi < min ? '어려움' : lo > max ? '쉬움' : 'ok' };
    }
    return out;
  });
  return { rows, endLevel: save.account.level };
}

const pct = (v) => `${Math.round(v * 100)}%`;
if (import.meta.url === `file://${process.argv[1]}`) {
  const runs = Number(process.argv[2]) || 200;
  const { rows, endLevel } = simulate(runs);
  const day = new Date().toISOString().slice(0, 10);
  const flagged = rows.filter((r) => r.casual.verdict !== 'ok' || r.focused.verdict !== 'ok');
  const md = [
    `# 밸런스 시뮬레이션 ${day}`, '',
    `\`node tools/balance-sim.mjs ${runs}\`: 싸움마다 ${runs}판 × 플레이 스타일 2개, 실제 엔진과 데이터. 95% Wilson 구간.`,
    `- casual: 낼 수 있는 카드를 아무거나. 목표 승률 ${pct(TARGET.casual[0])} 이상.`,
    `- focused: 궁극기 먼저, 가장 비싼 카드부터, 가장 약한 적에게. 목표 승률 ${pct(TARGET.focused[0])} 이상.`,
    `- 스토리 레벨: 스토리만 순서대로 한 번 깬 플레이어. 장비는 설계 가정대로 0장 없음, 1장부터 그 스테이지 드롭 등급 일반 장비 한 벌. 스토리 끝 레벨 ${endLevel}. 단속은 난이도 입장 레벨에서.`,
    `- 뽑기 1회 ${GACHA.cost} 잔향석.`, '',
    `## 목표를 벗어난 싸움 ${flagged.length}개`, '',
    ...(flagged.length ? flagged.map((r) => `- ${r.name} (Lv ${r.level}): casual ${pct(r.casual.rate)} ${r.casual.verdict}, focused ${pct(r.focused.rate)} ${r.focused.verdict}`) : ['없음']), '',
    '## 전체', '',
    '| 싸움 | Lv | casual 승률 (구간) | focused 승률 (구간) | 평균 턴 (focused) |',
    '|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.name} | ${r.level} | ${pct(r.casual.rate)} (${pct(r.casual.lo)}–${pct(r.casual.hi)}) ${r.casual.verdict === 'ok' ? '' : r.casual.verdict} | ${pct(r.focused.rate)} (${pct(r.focused.lo)}–${pct(r.focused.hi)}) ${r.focused.verdict === 'ok' ? '' : r.focused.verdict} | ${r.focused.turns.toFixed(1)} |`),
    '',
  ].join('\n');
  const path = `production/qa/balance-${day}.md`;
  writeFileSync(path, md);
  console.log(`${path}: ${rows.length} fights, ${flagged.length} off target`);
}
