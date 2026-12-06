// Battle modes beyond the story: 탐색 (endless XP runs), 단속 (boss raids), the 행동력 that all
// three modes spend, and the 21-day attendance rewards. Every number lives here so it can be
// tuned in one place (design/game-brief.md, 전투 · 행동력 · 출석).
import { ENEMIES } from './encounters.js';

// ---------- 행동력 ----------

/** 행동력 tuning. */
export const STAMINA = {
  /** Maximum at level 1, and how much each level adds. */
  base: 56, perLevel: 2,
  /** Points that come back each hour while below the maximum. */
  perHour: 2,
  /** A story stage with a battle; stages that are only dialogue are free. */
  storyBattle: 6,
  /** 탐색: entering pays for rounds 1-4; from round `roundFrom` each round costs `perRound`. */
  exploreEntry: 10, roundFrom: 5, perRound: 6,
};

/** Today's date in this device's time zone, YYYY-MM-DD. */
export function today(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** The maximum for an account level. */
export function maxStamina(level) {
  return STAMINA.base + STAMINA.perLevel * (Math.max(1, level) - 1);
}

/** Milliseconds for one point to come back. */
export const STAMINA_STEP_MS = 3600000 / STAMINA.perHour;

/**
 * The save's 행동력, refilled at STAMINA.perHour points an hour up to the maximum.
 * `nextIn` is the milliseconds until the next point (0 when full).
 * @returns {{value:number, max:number, nextIn:number}}
 */
export function stamina(save, now = new Date()) {
  const lv = (save.account && save.account.level) || 1;
  const max = maxStamina(lv);
  const t = +now;
  // older saves kept a daily refill ({value, day, max}); they start counting from now
  if (!save.stamina || typeof save.stamina.at !== 'number') save.stamina = { value: save.stamina ? Math.min(save.stamina.value ?? max, max) : max, at: t, max };
  const s = save.stamina;
  // a developer save never runs low
  if (save.dev) { s.value = max; s.max = max; s.at = t; return { value: max, max, nextIn: 0 }; }
  // a level-up raises the cap and gives the new points at once
  if (s.max !== max) { s.value += Math.max(0, max - (s.max || max)); s.max = max; }
  if (s.value >= max || t < s.at) s.at = t;
  else {
    const gained = Math.floor((t - s.at) / STAMINA_STEP_MS);
    if (gained > 0) { s.value = Math.min(max, s.value + gained); s.at = s.value >= max ? t : s.at + gained * STAMINA_STEP_MS; }
  }
  return { value: s.value, max, nextIn: s.value >= max ? 0 : STAMINA_STEP_MS - (t - s.at) };
}

/**
 * Spends 행동력. Returns false (and spends nothing) when there is not enough.
 * @param {object} save
 * @param {number} cost
 */
export function spendStamina(save, cost, now = new Date()) {
  const s = stamina(save, now);
  if (s.value < cost) return false;
  if (!save.dev) save.stamina.value -= cost;
  return true;
}

/** What a 탐색 round costs before it starts: 0 for rounds covered by the entry. */
export function roundCost(round) {
  return round >= STAMINA.roundFrom ? STAMINA.perRound : 0;
}

// ---------- 탐색 ----------

/**
 * Five XP dungeons. Rounds go on until the player stops (or loses); every `bossEvery`-th
 * round is a boss worth `bossXp` times the XP. `rec` is the level the first rounds are tuned
 * for; each round adds `perRound` to the enemies' power.
 */
export const EXPLORE = {
  bossEvery: 5, bossXp: 3, perRound: 0.8,
  /** XP for a round: base + perRec × rec + perRoundXp × round. */
  xpBase: 24, xpPerRec: 6, xpPerRound: 3,
  /** 잔향석 for a boss round. */
  bossEcho: 20,
};

export const DUNGEONS = [
  { id: 'alley', name: '시장 뒷골목', rec: 1, bg: { raw: '시장 뒷골목 · 밤', time: 'night' },
    desc: '패거리가 남은 골목. 처음 레벨을 올리기 좋아요',
    pool: ['thugA', 'thugB', 'thugD', 'thugE', 'sneak'], boss: ['knifeBoss', 'knifeA'] },
  { id: 'works', name: '감독관의 공방', rec: 4, bg: { raw: '감독관의 공방 · 밤', time: 'night' },
    desc: '사슬과 몽둥이를 든 하수인들',
    pool: ['guardA', 'guardB', 'knifeA', 'thugC'], boss: ['overseer', 'guardA'] },
  { id: 'mine', name: '무너진 갱도', rec: 8, bg: { raw: '무너진 갱도', time: 'night' },
    desc: '침식에서 새어 나온 것들이 기어 다녀요',
    pool: ['mud', 'crawler', 'screamer', 'shell', 'seepling'], boss: ['seep', 'seepling'] },
  { id: 'station', name: '버려진 승강장', rec: 12, bg: { raw: '버려진 승강장 · 밤', time: 'night' },
    desc: '현상금 사냥꾼과 미행꾼의 은신처',
    pool: ['bountyA', 'bountyB', 'bountyC', 'tail', 'scout'], boss: ['merc', 'bountyB'] },
  { id: 'outskirts', name: '카얼리온 외곽', rec: 16, bg: { raw: '카얼리온 외곽 큰길 · 밤', time: 'night' },
    desc: '말 없는 병사들이 지키는 길',
    pool: ['cGuard', 'cGunner', 'husk', 'scout'], boss: ['brute', 'husk'] },
];

/** A dungeon by id. */
export function getDungeon(id) { return DUNGEONS.find((d) => d.id === id) || null; }

/** True on boss rounds. */
export function isBossRound(round) { return round % EXPLORE.bossEvery === 0; }

/** XP for clearing a round. */
export function exploreXp(dungeon, round) {
  const xp = EXPLORE.xpBase + EXPLORE.xpPerRec * dungeon.rec + EXPLORE.xpPerRound * round;
  return isBossRound(round) ? xp * EXPLORE.bossXp : xp;
}

/** A small seeded random (rounds are the same each time, like story battles). */
function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/** Enemy ids for a round: two at first, three from round 3, a boss and its guard on boss rounds. */
export function exploreEnemies(dungeon, round) {
  if (isBossRound(round)) return [...dungeon.boss];
  const r = seeded(DUNGEONS.indexOf(dungeon) * 1000 + round * 7 + 3);
  const n = round >= 3 ? 3 : 2;
  return Array.from({ length: n }, () => dungeon.pool[Math.floor(r() * dungeon.pool.length)]);
}

/** Power of a round: the level its enemies are tuned for. */
export function explorePower(dungeon, round) {
  return dungeon.rec + EXPLORE.perRound * (round - 1);
}

// ---------- scaling ----------

/** How enemies grow with power (the level they are tuned for). */
export const POWER = { hpPer: 0.12, dmgPer: 0.1 };

/**
 * An enemy definition scaled to a power level.
 * @param {object} def from ENEMIES or RAID_BOSSES
 * @param {number} power
 * @param {{phase2?:boolean, opening?:object[], hp?:number, dmg?:number}} [o] phase2: keep the second phase;
 *   opening: starting buffs; hp, dmg: extra multipliers (a raid difficulty's)
 */
export function scaleTo(def, power, o = {}) {
  const hp = (1 + POWER.hpPer * Math.max(0, power - 1)) * (o.hp || 1);
  const dm = (1 + POWER.dmgPer * Math.max(0, power - 1)) * (o.dmg || 1);
  const pat = (list) => list.map((a) => (a.dmg ? { ...a, dmg: Math.round(a.dmg * dm) } : a));
  const out = { ...def, hp: Math.round(def.hp * hp), pattern: pat(def.pattern) };
  delete out.phase2;
  if (o.opening) out.opening = o.opening;
  if (def.phase2 && o.phase2 !== false) {
    out.phase2 = {
      ...def.phase2,
      hp: Math.round(def.phase2.hp * hp),
      pattern: pat(def.phase2.pattern),
      opening: o.opening,
      summon: (def.phase2.summon || []).map((id) => ({ id, ...scaleTo(ENEMIES[id] || RAID_MINIONS[id], power, { phase2: false, hp: o.hp, dmg: o.dmg }) })),
    };
  }
  return out;
}

// ---------- 단속 ----------

/** Difficulty names, order and what each changes. */
export const DIFFS = {
  easy: { name: 'Easy', power: 0, hp: 0.9, dmg: 0.9, phase2: false, xp: 1, echo: 1 },
  medium: { name: 'Medium', power: 2, hp: 1.1, dmg: 1.05, phase2: false, xp: 1.5, echo: 1.6 },
  hard: { name: 'Hard', power: 3, hp: 1.15, dmg: 1.1, phase2: true, xp: 2.2, echo: 2.6, opening: [{ s: 'joy', v: 2 }] },
  sin: { name: 'Sin', power: 5, hp: 1.25, dmg: 1.2, phase2: true, xp: 3.2, echo: 4, opening: [{ s: 'joy', v: 5 }, { s: 'scent', v: 2 }] },
};
export const DIFF_ORDER = ['easy', 'medium', 'hard', 'sin'];

/** Raid rewards: base XP and 잔향석 for a boss, times its difficulty's multiplier. */
export const RAID = { xpBase: 90, xpPerBoss: 25, echoBase: 30, echoPerBoss: 10, maxPower: 20 };

const sil = (o) => ({ build: 1.1, ...o });

/** Guards the raid bosses call in (their second phase). */
export const RAID_MINIONS = {
  retainer: { name: '애델프리드의 창병', title: '이다의 전사', hp: 220, color: '#7a6a5a',
    silhouette: sil({ height: 90, hair: 'short', coat: 'armor', acc: 'spear' }),
    pattern: [{ name: '창 찌르기', dmg: 50 }, { name: '방패 세우기', guard: 60 }] },
  shade: { name: '그림자', title: '숨겨진 자의 분신', hp: 160, color: '#3a3a4a',
    silhouette: sil({ height: 84, build: 0.9, hair: 'hood', coat: 'cloak', acc: 'shortsword' }),
    pattern: [{ name: '그림자 베기', dmg: 40, san: 4 }, { name: '스며들기', guard: 40 }] },
  wight: { name: '와이트 병사', title: '섬의 망자', hp: 240, color: '#8a9a9a',
    silhouette: sil({ height: 92, build: 1.2, hair: 'bald', coat: 'rags', acc: 'sword' }),
    pattern: [{ name: '녹슨 칼', dmg: 50, status: { s: 'erosion', v: 1, target: 'hero' } }, { name: '서늘한 숨', san: 8 }] },
  oathless: { name: '등 돌린 기사', title: '엘라를 버린 자', hp: 260, color: '#6a5a6a',
    silhouette: sil({ height: 92, hair: 'neat', coat: 'armor', acc: 'sword' }),
    pattern: [{ name: '내리치기', dmg: 60 }, { name: '비웃음', san: 6, status: { s: 'regret', v: 1, target: 'hero' } }] },
  acolyte: { name: '마지막 신도', title: '헹기스트의 그림자', hp: 280, color: '#5a4a3a',
    silhouette: sil({ height: 86, build: 0.95, hair: 'hood', coat: 'robe', acc: 'lantern' }),
    pattern: [{ name: '기도', heal: 40, status: { s: 'joy', v: 1, target: 'self' } }, { name: '불씨 던지기', dmg: 50, san: 6 }] },
};

/**
 * The raid bosses, easiest first (the many-part 독룡 last). `gates`: the level each difficulty opens at (a
 * missing difficulty does not exist for that boss); `cost`: 행동력 per entry (10-50); the
 * boss is tuned for its gate level plus the difficulty's power.
 */
export const RAID_BOSSES = [
  {
    id: 'aethelfrith', name: '애델프리드', title: '이다의 손자', bg: { raw: '카멜롯 큰길 · 밤', time: 'night' },
    desc: '할아버지의 이름을 칼끝에 걸고 다니는 젊은 전사',
    gates: { easy: 1, medium: 4, hard: 8, sin: 12 }, cost: { easy: 10, medium: 15, hard: 20, sin: 30 },
    enemy: {
      name: '애델프리드', title: '이다의 손자', hp: 560, color: '#a87a4a',
      silhouette: sil({ height: 104, build: 1.25, hair: 'long', coat: 'cape', acc: 'sword', hw: 44 }),
      pattern: [
        { name: '큰칼 휘두르기', dmg: 70 },
        { name: '할아버지의 이름', status: { s: 'joy', v: 2, target: 'self' }, guard: 60 },
        { name: '두 번 베기', dmg: 40, hits: 2 },
        { name: '짓밟기', dmg: 50, status: { s: 'regret', v: 1, target: 'hero' } },
      ],
      phase2: {
        hp: 360, summon: ['retainer'],
        pattern: [
          { name: '피의 맹세', status: { s: 'joy', v: 3, target: 'self' } },
          { name: '왕의 일격', dmg: 130 },
          { name: '연속 베기', dmg: 45, hits: 3 },
        ],
      },
    },
  },
  {
    id: 'icel', name: '이켈', title: '숨겨진 자', bg: { raw: '시장 뒷골목 · 밤', time: 'night' },
    desc: '보이지 않는 곳에서 먼저 찌르는 자',
    gates: { easy: 3, medium: 6, hard: 10, sin: 14 }, cost: { easy: 10, medium: 16, hard: 22, sin: 32 },
    enemy: {
      name: '이켈', title: '숨겨진 자', hp: 480, color: '#4a4a5a',
      silhouette: sil({ height: 96, build: 0.95, hair: 'hood', coat: 'cloak', acc: 'shortsword', hw: 44 }),
      pattern: [
        { name: '숨기', guard: 120 },
        { name: '등 뒤에서', dmg: 90, san: 8 },
        { name: '독 묻은 칼', dmg: 40, status: { s: 'erosion', v: 2, target: 'hero' } },
        { name: '속삭임', san: 12, status: { s: 'fear', v: 2, target: 'hero' } },
      ],
      phase2: {
        hp: 320, summon: ['shade', 'shade'],
        pattern: [
          { name: '어둠 속으로', guard: 160 },
          { name: '목을 노린다', dmg: 150, san: 10 },
          { name: '그림자 난도질', dmg: 35, hits: 4 },
        ],
      },
    },
  },
  {
    id: 'wihha', name: '위하', title: '나그네', bg: { raw: '버려진 승강장 · 밤', time: 'night' },
    desc: '어디에도 머물지 않는 떠돌이. 지친 쪽은 늘 상대예요',
    gates: { easy: 5, medium: 8, hard: 12, sin: 16 }, cost: { easy: 12, medium: 18, hard: 25, sin: 35 },
    enemy: {
      name: '위하', title: '나그네', hp: 620, color: '#8a7a5a',
      silhouette: sil({ height: 100, build: 1, hair: 'messy', coat: 'cloak', acc: 'staff', hw: 44 }),
      pattern: [
        { name: '지팡이 치기', dmg: 60 },
        { name: '먼 길의 피로', san: 10, status: { s: 'despair', v: 2, target: 'hero' } },
        { name: '쉬어 가기', heal: 90 },
        { name: '돌풍', dmg: 35, hits: 2, status: { s: 'stun', v: 1, target: 'hero' } },
      ],
      phase2: {
        hp: 400,
        pattern: [
          { name: '길 잃은 자의 노래', san: 16, status: { s: 'despair', v: 3, target: 'hero' } },
          { name: '모래 폭풍', dmg: 50, hits: 3 },
          { name: '긴 휴식', heal: 160, guard: 80 },
        ],
      },
    },
  },
  {
    id: 'cerdic', name: '체르디치', title: '와이트의', bg: { raw: '무너진 갱도', time: 'night' },
    desc: '섬의 망자들을 거느린 군주. 쓰러뜨려도 다시 일어나요',
    gates: { easy: 7, medium: 10, hard: 14, sin: 17 }, cost: { easy: 14, medium: 20, hard: 28, sin: 38 },
    enemy: {
      name: '체르디치', title: '와이트의 군주', hp: 600, color: '#9aaaaa',
      silhouette: sil({ height: 108, build: 1.3, hair: 'bald', coat: 'armor', acc: 'spear', hw: 46 }),
      pattern: [
        { name: '망자의 창', dmg: 80 },
        { name: '차가운 손', dmg: 40, status: { s: 'disillusion', v: 1, target: 'hero' } },
        { name: '무덤 방패', guard: 140 },
        { name: '망령의 외침', san: 14, status: { s: 'fear', v: 2, target: 'hero' } },
      ],
      phase2: {
        hp: 380, summon: ['wight', 'wight'],
        pattern: [
          { name: '되살아남', heal: 80, status: { s: 'rise', v: 1, target: 'self' } },
          { name: '섬의 저주', dmg: 60, status: { s: 'disillusion', v: 2, target: 'hero' } },
          { name: '창의 비', dmg: 40, hits: 3 },
        ],
      },
    },
  },
  {
    id: 'ella', name: '엘라', title: '패배자', bg: { raw: '카얼리온 외곽 큰길 · 밤', time: 'night' },
    desc: '모든 싸움에서 졌고, 그래서 더는 질 것이 없는 사람',
    gates: { easy: 9, medium: 12, hard: 15, sin: 18 }, cost: { easy: 15, medium: 22, hard: 30, sin: 40 },
    enemy: {
      name: '엘라', title: '패배자', hp: 640, color: '#7a5a6a',
      silhouette: sil({ height: 100, build: 1, hair: 'long', coat: 'rags', acc: 'scythe', hw: 44 }),
      pattern: [
        { name: '낫 휘두르기', dmg: 50, hits: 2 },
        { name: '패배의 기억', san: 12, status: { s: 'regret', v: 2, target: 'hero' } },
        { name: '버티기', guard: 150 },
        { name: '물귀신', dmg: 90, status: { s: 'despair', v: 1, target: 'hero' } },
      ],
      phase2: {
        hp: 400, summon: ['oathless'],
        pattern: [
          { name: '잃을 것 없는 자', status: { s: 'joy', v: 4, target: 'self' }, heal: 80 },
          { name: '끝없는 낫질', dmg: 40, hits: 4 },
          { name: '함께 무너지자', dmg: 140, status: { s: 'regret', v: 2, target: 'hero' } },
        ],
      },
    },
  },
  {
    id: 'sledd', name: '슬레드', title: '쇠망치', bg: { raw: '감독관의 공방 · 밤', time: 'night' },
    desc: '말 대신 망치로 대답하는 거구',
    gates: { easy: 11, medium: 14, hard: 17, sin: 19 }, cost: { easy: 16, medium: 24, hard: 34, sin: 45 },
    enemy: {
      name: '슬레드', title: '쇠망치', hp: 700, color: '#6a6a7a',
      silhouette: sil({ height: 116, build: 1.8, hair: 'bald', coat: 'overalls', acc: 'fists', hw: 48 }),
      pattern: [
        { name: '망치 내려치기', dmg: 100 },
        { name: '땅 울리기', dmg: 50, status: { s: 'stun', v: 1, target: 'hero' } },
        { name: '쇠 몸', guard: 200 },
        { name: '어깨 들이받기', dmg: 70, hits: 2 },
      ],
      phase2: {
        hp: 440,
        pattern: [
          { name: '분노', status: { s: 'joy', v: 5, target: 'self' } },
          { name: '대지 부수기', dmg: 160, status: { s: 'stun', v: 1, target: 'hero' } },
          { name: '연타', dmg: 60, hits: 3 },
        ],
      },
    },
  },
  {
    id: 'hengist', name: '헹기스트', title: '혼자 남은 사제', bg: { raw: '카멜롯의 탑', time: 'night' },
    desc: '신도가 모두 떠난 뒤에도 혼자 제단을 지키는 사제. 가장 위험해요',
    gates: { hard: 16, sin: 20 }, cost: { hard: 40, sin: 50 },
    enemy: {
      name: '헹기스트', title: '혼자 남은 사제', hp: 560, color: '#c8a868',
      silhouette: sil({ height: 120, build: 1.1, hair: 'hood', coat: 'robe', acc: 'staff', hw: 50 }),
      pattern: [
        { name: '불의 기도', dmg: 90, san: 10 },
        { name: '침묵의 서약', status: { s: 'eclipse', v: 1, target: 'self' }, guard: 160 },
        { name: '심판', dmg: 50, hits: 3, status: { s: 'despair', v: 1, target: 'hero' } },
        { name: '홀로 부르는 찬송', san: 18, status: { s: 'fear', v: 3, target: 'hero' } },
      ],
      phase2: {
        hp: 340, summon: ['acolyte', 'acolyte'],
        pattern: [
          { name: '마지막 설교', san: 18, status: { s: 'disillusion', v: 2, target: 'hero' } },
          { name: '불타는 제단', dmg: 55, hits: 3, status: { s: 'erosion', v: 1, target: 'hero' } },
          { name: '신 없는 기적', heal: 130, status: { s: 'joy', v: 3, target: 'self' } },
          { name: '종말의 종', dmg: 180 },
        ],
      },
    },
  },
  {
    id: 'dragon', name: '트리스탄의 독룡', title: '독을 품은 용', bg: { raw: '무너진 갱도', time: 'night' },
    desc: '트리스탄이 길들이지 못한 거대한 독룡. 머리·가슴 보석·앞발을 따로 부숴야 해요',
    gates: { hard: 18, sin: 20 }, cost: { hard: 45, sin: 50 },
    // three fighters go in together; companions stay at two; a bigger opening hand and 의지 2
    party: 3,
    rules: { startHandSkill: 4, startHandScroll: 4, willStart: 2, endlessDraw: true },
    color: '#6fae5a',
    /**
     * One boss in three parts, each with its own HP (head > gem > claw) and two skills. Each
     * round the dragon uses two different skills drawn from its living parts (picks).
     * Breaking a part takes its skills away and onBreak applies to the whole dragon.
     */
    parts: [
      {
        part: 'head', name: '독룡의 머리', hp: 540, color: '#7fbe6a',
        silhouette: { height: 70, hw: 46 },
        pattern: [
          { name: '독룡의 숨결', dmg: 42, all: true, status: { s: 'erosion', v: 1, target: 'hero' } },
          { name: '포효', san: 16, status: { s: 'fear', v: 2, target: 'hero' } },
        ],
        onBreak: { atk: -0.15, label: '머리 파괴 · 공격력 −15%' },
      },
      {
        part: 'gem', name: '가슴 보석', hp: 420, color: '#c86ad6',
        silhouette: { height: 44, hw: 30 },
        pattern: [
          { name: '독빛 맥동', healAll: 90 },
          { name: '저주의 빛', dmg: 50, san: 10, status: { s: 'despair', v: 2, target: 'hero' } },
        ],
        onBreak: { cut: 0.3, label: '보석 파괴 · 모든 부위 체력 −30%' },
      },
      {
        part: 'claw', name: '독룡의 앞발', hp: 320, color: '#5a9a4a',
        silhouette: { height: 60, hw: 44 },
        pattern: [
          { name: '할퀴기', dmg: 40, hits: 2 },
          { name: '짓밟기', dmg: 80, status: { s: 'stun', v: 1, target: 'hero' } },
        ],
        onBreak: { hit: -0.2, label: '앞발 파괴 · 명중률 −20%' },
      },
    ],
  },
];

/** A raid boss by id. */
export function getBoss(id) { return RAID_BOSSES.find((b) => b.id === id) || null; }

/** The difficulties a boss has, in order. */
export function bossDiffs(boss) { return DIFF_ORDER.filter((d) => boss.gates[d] != null); }

/** Whether a level may enter a boss at a difficulty. */
export function canEnter(boss, diff, level) {
  return boss.gates[diff] != null && level >= boss.gates[diff];
}

/** Rewards for clearing a boss at a difficulty. */
export function raidReward(boss, diff) {
  const i = RAID_BOSSES.indexOf(boss);
  const d = DIFFS[diff];
  return {
    xp: Math.round((RAID.xpBase + RAID.xpPerBoss * i) * d.xp),
    echo: Math.round((RAID.echoBase + RAID.echoPerBoss * i) * d.echo),
  };
}

/** Enemy definitions for a raid: the boss at its tuned power (a many-part boss: one unit per part). */
export function raidEnemies(boss, diff) {
  const d = DIFFS[diff];
  // the level cap is 20, so the top bosses stop growing past RAID.maxPower
  const power = Math.min(RAID.maxPower, boss.gates[diff] + d.power);
  if (boss.parts) {
    const hpMult = (1 + POWER.hpPer * Math.max(0, power - 1)) * d.hp;
    return boss.parts.map((p) => {
      const e = { id: `${boss.id}_${p.part}`, group: boss.id, picks: 2, ...scaleTo(p, power, { phase2: false, opening: d.opening, hp: d.hp, dmg: d.dmg }) };
      e.pattern = e.pattern.map((a) => (a.healAll ? { ...a, healAll: Math.round(a.healAll * hpMult) } : a));
      return e;
    });
  }
  return [{ id: boss.id, ...scaleTo(boss.enemy, power, { phase2: d.phase2, opening: d.opening, hp: d.hp, dmg: d.dmg }) }];
}

/** Enemy definitions for a 탐색 round. */
export function roundEnemies(dungeon, round) {
  const power = explorePower(dungeon, round);
  const boss = isBossRound(round);
  return exploreEnemies(dungeon, round).map((id, k) => ({
    id, ...scaleTo(ENEMIES[id], power + (boss && k === 0 ? 2 : 0), { phase2: false, opening: boss && k === 0 ? [{ s: 'joy', v: 2 }] : undefined }),
  }));
}

// ---------- 출석 ----------

/** 21 days of 잔향석: every 7th day is 500, the last day 1000, the rest `daily`. */
export const ATTENDANCE = { days: 21, daily: 100, weekly: 500, last: 1000 };

/** 잔향석 for attendance day n (1-based). */
export function attendanceReward(n) {
  if (n === ATTENDANCE.days) return ATTENDANCE.last;
  if (n % 7 === 0) return ATTENDANCE.weekly;
  return ATTENDANCE.daily;
}

/**
 * Attendance state: how many days are stamped, whether today is still open, and which
 * day today's stamp would be. After day 21 a new card starts.
 */
export function attendance(save, now = new Date()) {
  const a = save.attendance || { count: 0, last: '' };
  const d = today(now);
  const done = a.last === d;
  const count = a.count >= ATTENDANCE.days && !done ? 0 : a.count;
  return { count, done, next: done ? null : count + 1 };
}

/**
 * Stamps today and pays its 잔향석. Returns {day, echo} or null when already stamped.
 */
export function checkIn(save, now = new Date()) {
  const st = attendance(save, now);
  if (st.done) return null;
  const day = st.next;
  const echo = attendanceReward(day);
  save.attendance = { count: day, last: today(now) };
  save.currency.echo = (save.currency.echo || 0) + echo;
  return { day, echo };
}
