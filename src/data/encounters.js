// Battles in the story: who fights, against whom, with which scroll deck.
// Enemy patterns repeat in order and are shown to the player one step ahead (the intent).
// 나모 fights only as a guest (stage 0-2 tutorial); they are not a playable character.
// Values are provisional (design/game-brief.md, Combat rules).
import { getCharacter, buildSkillDeck } from './characters.js';
import { getScroll, SCROLLS } from './scrolls.js';
import { SUPPORTING } from '../story/cast.js';

const dmg = (v, extra = {}) => ({ t: 'dmg', v, ...extra });
const st = (s, v, target = 'enemy') => ({ t: 'status', s, v, target });
const self = (s, v) => st(s, v, 'self');

/**
 * Enemy action: {name, dmg?, hits?, san? (sanity loss), guard?, heal?, status?:{s, v, target:'hero'|'self'}}
 * @type {Record<string, {name:string, title:string, hp:number, color:string, silhouette:object, pattern:object[]}>}
 */
export const ENEMIES = {
  thugA: {
    name: '패거리 A', title: '시장 패거리', hp: 24, ...pick('패거리 A'),
    pattern: [
      { name: '몽둥이질', dmg: 5 },
      { name: '위협', san: 8, status: { s: 'weak', v: 1, target: 'hero' } },
      { name: '크게 휘두르기', dmg: 8 },
    ],
  },
  thugB: {
    name: '패거리 B', title: '시장 패거리', hp: 16, ...pick('패거리 B'),
    pattern: [
      { name: '비웃음', san: 6 },
      { name: '주먹질', dmg: 3, hits: 2 },
      { name: '칼 꺼내기', dmg: 2, status: { s: 'bleed', v: 2, target: 'hero' } },
    ],
  },
  sneak: {
    name: '뒤의 사내', title: '시장 패거리', hp: 12, color: '#7a3a3a',
    silhouette: { height: 82, build: 0.9, hair: 'hood', coat: 'rags', acc: 'shortsword' },
    pattern: [
      { name: '등 뒤 찌르기', dmg: 6, san: 4 },
      { name: '숨기', guard: 5 },
    ],
  },
  thugC: {
    name: '패거리 C', title: '골목 패거리 두목', hp: 38, ...pick('패거리 C'),
    pattern: [
      { name: '방망이', dmg: 7 },
      { name: '버티기', guard: 8, status: { s: 'strength', v: 1, target: 'self' } },
      { name: '황혼 나리 놀리기', san: 10 },
      { name: '내려찍기', dmg: 12 },
    ],
  },
  thugD: {
    name: '패거리 D', title: '골목 패거리', hp: 20, color: '#94403a',
    silhouette: { height: 86, build: 1.05, hair: 'messy', coat: 'vest', acc: 'shortsword' },
    pattern: [
      { name: '칼질', dmg: 3, status: { s: 'bleed', v: 2, target: 'hero' } },
      { name: '찌르기', dmg: 6 },
      { name: '침 뱉기', san: 5, status: { s: 'vulnerable', v: 1, target: 'hero' } },
    ],
  },
  thugE: {
    name: '패거리 E', title: '골목 패거리', hp: 18, color: '#7e3832',
    silhouette: { height: 80, build: 0.9, hair: 'cap', coat: 'rags', acc: 'none' },
    pattern: [
      { name: '돌 던지기', dmg: 4 },
      { name: '휘파람', san: 6 },
      { name: '주먹질', dmg: 3, hits: 2 },
    ],
  },
};

function pick(name) {
  const s = SUPPORTING[name];
  return { color: s.color, silhouette: s.silhouette };
}

/** Guest fighters: supporting characters who fight in one scripted battle. */
export const GUESTS = {
  namo: {
    id: 'namo', name: '나모', title: '황혼 제1단속팀 단속 1조', color: '#6fb7d6',
    silhouette: SUPPORTING['나모'].silhouette,
    stats: { hp: 64, atk: 0, def: 0 },
    skills: [
      { id: 'namo_baton', name: '단속봉', cost: 1, type: 'attack', effects: [dmg(6)] },
      { id: 'namo_cover', name: '엄호', cost: 1, type: 'defense', effects: [self('guard', 6)] },
      { id: 'namo_lock', name: '제압술', cost: 2, type: 'attack', effects: [dmg(5), st('stun', 1)] },
      { id: 'namo_breath', name: '침착하게', cost: 1, type: 'support', effects: [{ t: 'sanity', v: 8 }, { t: 'draw', kind: 'skill', v: 1 }] },
      { id: 'namo_combo', name: '연속 단속', cost: 2, type: 'attack', effects: [dmg(4, { hits: 2 })] },
    ],
    soul: { name: '뒤를 맡긴다', desc: '등 뒤를 봐 주는 사람이 있으면 앞만 볼 수 있다.',
      ultimate: { id: 'namo_ult', name: '나모르게 한 방', cost: 0, type: 'attack', effects: [dmg(18), st('stun', 1)] } },
  },
};

const ids = (names) => names.map((n) => {
  const c = SCROLLS.find((s) => s.name === n);
  if (!c) throw new Error(`no scroll named ${n}`);
  return c.id;
});

/** The starter scroll deck (15) until the deck screen lets the player build one (build step 5). */
export const STARTER_SCROLLS = ids([
  '불씨', '녹슨 못', '가로등 섬광', '칼바람', '쇳물',
  '붕대', '식은 커피',
  '쇠사슬', '녹물', '깨진 유리',
  '각오', '철판',
  '쪽지', '수첩', '예비 탄창',
]);

/** Stage 0-7: 나모 and 나 조원 are beside the protagonist, so their companion cards join the deck. */
const STAGE7_SCROLLS = ids([
  '불씨', '나 조원', '가로등 섬광', '칼바람', '나모',
  '붕대', '식은 커피',
  '쇠사슬', '녹물', '깨진 유리',
  '각오', '철판',
  '쪽지', '수첩', '예비 탄창',
]);

/**
 * Coach lines for the tutorial, keyed by the moment that shows them.
 * speaker: portrait id; expr: that portrait's expression.
 */
export const TUTORIAL_NAMO = {
  start: { speaker: 'namo', expr: 'smile', text: '잘 보세요. 선 왼쪽 주황 카드가 제 스킬, 선 오른쪽 푸른 카드가 스크롤이에요.' },
  will: { speaker: 'namo', expr: 'serious', text: '카드 왼쪽 위 숫자가 의지 비용, 왼쪽 아래 구슬이 남은 의지예요. 턴마다 한 칸씩 늘어요.' },
  select: { speaker: 'namo', expr: 'serious', text: '한 번 누르면 설명, 한 번 더 누르면 사용. 적을 누르면 그 적을 노려요.' },
  played: { speaker: 'namo', expr: 'smile', text: '왼쪽 아래 구슬 테두리가 혼향이에요. 카드를 쓰거나 맞으면 차고, 가득 차면 필살기예요.' },
  scroll: { speaker: 'namo', expr: 'laugh', text: '스크롤은 저랑 상관없는 마법이에요. 덱은 마음대로 짜도 돼요.' },
  noWill: { speaker: 'namo', expr: 'awkward', text: '의지가 바닥났네요. 「턴 종료」를 누르면 상대 차례예요.' },
  intent: { speaker: 'namo', expr: 'serious', text: '상대가 뭘 할지는 아무도 몰라요. 의지가 남으면 방어막을 미리 세워 두는 게 좋아요.' },
  turn2: { speaker: 'namo', expr: 'smile', text: '턴마다 스킬 한 장, 스크롤 한 장씩 뽑아요. 손패는 종류별로 다섯 장까지예요.' },
  sanity: { speaker: 'namo', expr: 'troubled', text: '정신력은 겁을 먹으면 깎여요. 50 아래면 손이 떨려서 카드 위력이 1씩 줄어요.' },
  behind: { speaker: 'protagonist', expr: 'surprised', text: '나모 씨, 뒤에 한 명 더 옵니다!' },
  behindReply: { speaker: 'namo', expr: 'surprised', text: '…고마워요! 역시 뒤를 맡기길 잘했네요.' },
  kill: { speaker: 'namo', expr: 'smile', text: '하나 정리. 적을 쓰러뜨리면 정신력이 조금 돌아와요.' },
  ult: { speaker: 'namo', expr: 'laugh', text: '혼향이 가득 찼어요. 손패 끝에 붉은 필살 카드가 생겼죠? 지금이에요.' },
};

/**
 * Story battles by stage id.
 * reinforce: enemies that join at the start of a given turn (with an optional coach line key).
 */
export const ENCOUNTERS = {
  '0-2': {
    title: '튜토리얼 · 시장 패거리', hero: 'namo', guest: true,
    enemies: ['thugA', 'thugB'], scrolls: STARTER_SCROLLS,
    noDeath: true, tutorial: TUTORIAL_NAMO, seed: 2,
    reinforce: [{ turn: 3, enemy: 'sneak', lines: ['behind', 'behindReply'] }],
  },
  '0-7': {
    title: '골목 패거리', hero: 'protagonist',
    enemies: ['thugD', 'thugC', 'thugE'], scrolls: STAGE7_SCROLLS, seed: 7,
  },
};

/** The fighter for an encounter: a playable character, or a guest. */
export function fighterFor(id) {
  return GUESTS[id] || getCharacter(id);
}

/**
 * Builds the createBattle options for a story battle.
 * @param {string} stageId
 * @param {{seed?:number, heroId?:string}} [opt] heroId overrides the scripted fighter
 */
export function buildEncounter(stageId, opt = {}) {
  const enc = ENCOUNTERS[stageId];
  if (!enc) return null;
  const f = fighterFor(opt.heroId || enc.hero);
  return {
    hero: {
      id: f.id, name: f.name, hp: f.stats.hp, atk: f.stats.atk, def: f.stats.def,
      ultimate: f.soul.ultimate, soulHitMult: f.soul.hitMult || 1,
    },
    skillDeck: buildSkillDeck(f),
    scrollDeck: enc.scrolls.map(getScroll),
    enemies: enc.enemies.map((id) => ({ id, ...ENEMIES[id] })),
    seed: opt.seed ?? enc.seed ?? 1,
    noDeath: !!enc.noDeath,
  };
}
