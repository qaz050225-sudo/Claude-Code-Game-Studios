// Battles in the story: who fights, against whom, with which scroll deck.
// Enemy patterns repeat in order; the player never sees them ahead (no intents).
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
/**
 * Difficulty per act, applied to every enemy of a story battle (reinforcements too).
 * Act 0 assumes no equipment, only the level the act's own battles give; from act 1 the
 * player is expected to wear general gear of the stage's drop tier. Provisional.
 */
export const DIFFICULTY = {
  0: { hp: 1.15, dmg: 1.1 },
  1: { hp: 2.0, dmg: 1.8 },
  2: { hp: 2.6, dmg: 2.2 },
};

/** An enemy with its act's difficulty applied. Tutorials (noDeath) stay as written. */
export function scaledEnemy(def, stageId, enc) {
  const act = Number(String(stageId).split('-')[0]) || 0;
  const d = enc && enc.noDeath ? { hp: 1, dmg: 1 } : DIFFICULTY[act] || DIFFICULTY[2];
  return {
    ...def,
    hp: Math.round(def.hp * d.hp),
    pattern: def.pattern.map((a) => (a.dmg ? { ...a, dmg: Math.round(a.dmg * d.dmg) } : a)),
  };
}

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
  // 0-3 · the knife gang that sends a child out to pick pockets (bleed from stage 3)
  knifeBoss: {
    name: '칼잡이', title: '칼잡이 패거리 두목', hp: 34, ...pick('칼잡이'),
    pattern: [
      { name: '긋기', dmg: 4, status: { s: 'bleed', v: 2, target: 'hero' } },
      { name: '칼 돌리기', guard: 6 },
      { name: '깊게 찌르기', dmg: 9 },
      { name: '피 냄새', san: 8, status: { s: 'strength', v: 1, target: 'self' } },
    ],
  },
  knifeA: {
    name: '칼잡이 졸개', title: '칼잡이 패거리', hp: 16, color: '#8e3e36',
    silhouette: { height: 82, build: 0.9, hair: 'hood', coat: 'rags', acc: 'shortsword' },
    pattern: [
      { name: '스치듯 베기', dmg: 2, status: { s: 'bleed', v: 2, target: 'hero' } },
      { name: '찌르기', dmg: 5 },
    ],
  },
  // 0-4 · the Caerleon overseer and his guards (stun from stage 4)
  overseer: {
    name: '감독관', title: '카얼리온 노역 감독관', hp: 30, ...pick('감독관'),
    pattern: [
      { name: '허가증 흔들기', san: 10 },
      { name: '지팡이 내려치기', dmg: 6, status: { s: 'stun', v: 1, target: 'hero' } },
      { name: '명령', guard: 6, status: { s: 'strength', v: 1, target: 'self' } },
      { name: '지팡이 찌르기', dmg: 7 },
    ],
  },
  guardA: {
    name: '감독관 하수인', title: '카얼리온 노역장', hp: 22, color: '#9a8250',
    silhouette: { height: 90, build: 1.25, hair: 'bald', coat: 'overalls', acc: 'baton' },
    pattern: [
      { name: '몽둥이', dmg: 6 },
      { name: '어깨로 밀기', dmg: 3, status: { s: 'stun', v: 1, target: 'hero' } },
      { name: '버티기', guard: 7 },
    ],
  },
  guardB: {
    name: '사슬꾼', title: '카얼리온 노역장', hp: 20, color: '#8a7448',
    silhouette: { height: 86, build: 1.1, hair: 'cap', coat: 'vest', acc: 'none' },
    pattern: [
      { name: '사슬 휘두르기', dmg: 4, hits: 2 },
      { name: '사슬 감기', dmg: 2, status: { s: 'weak', v: 2, target: 'hero' } },
    ],
  },
  // 0-5 · a small Fomor seeping out of a drain (fear and erosion)
  seep: {
    name: '새어 나온 포모르', title: '하수구의 포모르', hp: 40, color: '#5a7a6a',
    silhouette: { height: 54, build: 1.6, hair: 'bald', coat: 'cloak', acc: 'none' },
    pattern: [
      { name: '질척이며 다가오기', san: 12 },
      { name: '휘감기', dmg: 6, status: { s: 'erosion', v: 1, target: 'hero' } },
      { name: '갈라지기', guard: 8 },
      { name: '덮치기', dmg: 10, san: 6 },
    ],
  },
  seepling: {
    name: '포모르 조각', title: '하수구의 포모르', hp: 12, color: '#4e6a5e',
    silhouette: { height: 34, build: 1.4, hair: 'bald', coat: 'cloak', acc: 'none' },
    pattern: [
      { name: '달라붙기', dmg: 3, san: 4 },
      { name: '꿈틀대기', san: 6 },
    ],
  },
  // 0-6 · a drunk Caerwent mercenary outside the tavern
  merc: {
    name: '용병', title: '카이어웬트 용병단', hp: 70, ...pick('용병'),
    pattern: [
      { name: '대검 휘두르기', dmg: 9 },
      { name: '술병 던지기', dmg: 4, status: { s: 'stun', v: 1, target: 'hero' } },
      { name: '용병단 자랑', san: 10, status: { s: 'strength', v: 1, target: 'self' } },
      { name: '갑옷으로 버티기', guard: 10 },
      { name: '내려베기', dmg: 13, status: { s: 'bleed', v: 2, target: 'hero' } },
    ],
  },
  // 1-2 · the first descent: Fomor in the Avalon gate tunnel
  slime: {
    name: '갱도 슬라임', title: '아발론의 포모르', hp: 26, color: '#5f8a6a',
    silhouette: { height: 46, build: 1.7, hair: 'bald', coat: 'cloak', acc: 'none' },
    pattern: [
      { name: '스며들기', dmg: 4, status: { s: 'erosion', v: 1, target: 'hero' } },
      { name: '부풀기', guard: 8 },
      { name: '덮치기', dmg: 8, san: 4 },
    ],
  },
  crawler: {
    name: '천장 벌레', title: '아발론의 포모르', hp: 18, color: '#6a6a4a',
    silhouette: { height: 40, build: 1.5, hair: 'spiky', coat: 'rags', acc: 'none' },
    pattern: [
      { name: '떨어지기', dmg: 6, san: 4 },
      { name: '다리 긁는 소리', san: 8 },
      { name: '물기', dmg: 3, hits: 2, status: { s: 'bleed', v: 1, target: 'hero' } },
    ],
  },
  // 1-3 · the Caerleon vanguard camp
  vanChief: {
    name: '선도대 조장', title: '카얼리온 선도대 조장', hp: 44, ...pick('선도대 조장'),
    pattern: [
      { name: '채찍', dmg: 5, status: { s: 'bleed', v: 2, target: 'hero' } },
      { name: '앞으로 가라', san: 10, status: { s: 'strength', v: 1, target: 'self' } },
      { name: '방패 들기', guard: 10 },
      { name: '내리치기', dmg: 11 },
    ],
  },
  vanA: {
    name: '선도대원', title: '카얼리온 선도대', hp: 22, color: '#9a5636',
    silhouette: { height: 88, build: 1.1, hair: 'cap', coat: 'armor', acc: 'sword' },
    pattern: [
      { name: '찌르기', dmg: 6 },
      { name: '어깨로 밀기', dmg: 3, status: { s: 'stun', v: 1, target: 'hero' } },
      { name: '버티기', guard: 6 },
    ],
  },
  vanB: {
    name: '선도대 석궁수', title: '카얼리온 선도대', hp: 16, color: '#8a4c30',
    silhouette: { height: 84, build: 0.95, hair: 'hood', coat: 'vest', acc: 'none' },
    pattern: [
      { name: '석궁', dmg: 7 },
      { name: '조준', status: { s: 'vulnerable', v: 1, target: 'hero' }, san: 4 },
    ],
  },
  // 1-4 · Rowena's tampered prototype and the ceiling turrets
  proto: {
    name: '폭주한 3호', title: '카이어웬트 시제품', hp: 70, color: '#6fa8d6',
    silhouette: { height: 96, build: 1.5, hair: 'bald', coat: 'armor', acc: 'none' },
    pattern: [
      { name: '여섯 다리 짓밟기', dmg: 9 },
      { name: '증기 분사', dmg: 4, status: { s: 'weak', v: 1, target: 'hero' } },
      { name: '장갑 닫기', guard: 12 },
      { name: '과열', status: { s: 'strength', v: 2, target: 'self' }, san: 6 },
      { name: '들이받기', dmg: 13, status: { s: 'stun', v: 1, target: 'hero' } },
    ],
  },
  turret: {
    name: '천장 포탑', title: '카이어웬트 정비창', hp: 14, color: '#7a8a9a',
    silhouette: { height: 44, build: 1.1, hair: 'cap', coat: 'armor', acc: 'none' },
    pattern: [
      { name: '연사', dmg: 2, hits: 2 },
      { name: '재장전', guard: 4 },
    ],
  },
  // 1-5 · masked arsonists in the Kasar tower archive
  maskA: {
    name: '가면 쓴 하수인', title: '???', hp: 34, color: '#b8b0c0',
    silhouette: { height: 86, build: 1.0, hair: 'hood', coat: 'longcoat', acc: 'shortsword' },
    pattern: [
      { name: '단검', dmg: 5, status: { s: 'bleed', v: 2, target: 'hero' } },
      { name: '향수 뿌리기', san: 10 },
      { name: '그림자로', guard: 8 },
      { name: '목 노리기', dmg: 12 },
    ],
  },
  maskB: {
    name: '방화범', title: '???', hp: 22, color: '#a89aa8',
    silhouette: { height: 82, build: 0.95, hair: 'hood', coat: 'rags', acc: 'bag' },
    pattern: [
      { name: '기름병', dmg: 3, status: { s: 'burn', v: 3, target: 'hero' } },
      { name: '불씨 던지기', dmg: 6 },
      { name: '숨기', guard: 6 },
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
  start: { speaker: 'namo', expr: 'smile', text: '자, 잘 봐요. 선 왼쪽 주황색이 제 스킬, 오른쪽 파란색이 스크롤이에요.' },
  will: { speaker: 'namo', expr: 'serious', text: '카드 왼쪽 위 숫자가 의지 비용이고, 왼쪽 아래 구슬이 남은 의지예요. 턴마다 한 칸씩 늘어나요.' },
  select: { speaker: 'namo', expr: 'serious', text: '한 번 누르면 설명, 한 번 더 누르면 사용이에요. 적을 누르면 그쪽을 노리고요.' },
  played: { speaker: 'namo', expr: 'smile', text: '구슬 테두리가 혼향이에요. 카드를 쓰거나 맞으면 차오르고, 꽉 차면 필살기 나가요.' },
  scroll: { speaker: 'namo', expr: 'laugh', text: '스크롤은 누가 써도 되는 마법이에요. 덱은 취향껏 짜면 돼요.' },
  noWill: { speaker: 'namo', expr: 'awkward', text: '의지 다 썼네요. 턴 종료를 누르면 저쪽 차례예요.' },
  intent: { speaker: 'namo', expr: 'serious', text: '저쪽이 뭘 할지는 아무도 몰라요. 의지가 남으면 방어부터 깔아 두는 게 마음 편해요.' },
  turn2: { speaker: 'namo', expr: 'smile', text: '턴마다 스킬 한 장, 스크롤 한 장씩 들어와요. 손패는 종류별로 다섯 장까지고요.' },
  sanity: { speaker: 'namo', expr: 'troubled', text: '겁먹으면 정신력이 깎여요. 50 밑으로 내려가면 손이 떨려서 카드 위력이 1씩 줄어요.' },
  behind: { speaker: 'protagonist', expr: 'surprised', text: '나모 씨, 뒤에 한 명 더 있습니다.' },
  behindReply: { speaker: 'namo', expr: 'surprised', text: '…땡큐예요. 등 뒤 맡기길 잘했네.' },
  kill: { speaker: 'namo', expr: 'smile', text: '하나 정리. 적을 쓰러뜨리면 정신력이 조금 돌아와요.' },
  ult: { speaker: 'namo', expr: 'laugh', text: '혼향 꽉 찼다. 손패 끝에 빨간 카드 생겼죠? 지금이에요.' },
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
  '0-3': {
    title: '칼잡이 패거리', hero: 'protagonist', companions: ['나모'],
    enemies: ['knifeA', 'knifeBoss'], scrolls: STARTER_SCROLLS, seed: 3,
  },
  '0-4': {
    title: '카얼리온 감독관 일행', hero: 'protagonist', companions: ['나모'],
    enemies: ['guardA', 'overseer', 'guardB'], scrolls: STARTER_SCROLLS, seed: 4,
  },
  '0-5': {
    title: '새어 나온 포모르', hero: 'protagonist', companions: ['나모'],
    enemies: ['seep'], scrolls: STARTER_SCROLLS, seed: 5,
    reinforce: [{ turn: 3, enemy: 'seepling' }, { turn: 5, enemy: 'seepling' }],
  },
  '0-6': {
    title: '술 취한 용병', hero: 'protagonist', companions: ['나모'],
    enemies: ['merc'], scrolls: STARTER_SCROLLS, seed: 6,
  },
  '0-7': {
    title: '골목 패거리', hero: 'protagonist', companions: ['나모', '나 조원'],
    enemies: ['thugD', 'thugC', 'thugE'], scrolls: STAGE7_SCROLLS, seed: 7,
  },
  '1-2': {
    title: '갱도의 포모르', hero: 'protagonist',
    enemies: ['slime', 'crawler', 'slime'], scrolls: STARTER_SCROLLS, seed: 12,
  },
  '1-3': {
    title: '카얼리온 선도대', hero: 'protagonist',
    enemies: ['vanA', 'vanChief', 'vanB'], scrolls: STARTER_SCROLLS, seed: 13,
  },
  '1-4': {
    title: '폭주한 시제품', hero: 'protagonist', companions: ['카이어웬트 정비공'],
    enemies: ['turret', 'proto', 'turret'], scrolls: STARTER_SCROLLS, seed: 14,
  },
  '1-5': {
    title: '가면 쓴 하수인', hero: 'protagonist', companions: ['카사르 서기관'],
    enemies: ['maskB', 'maskA'], scrolls: STARTER_SCROLLS, seed: 15,
    reinforce: [{ turn: 3, enemy: 'maskA' }],
  },
};

/**
 * The scroll deck for a battle: the player's deck (deck screen) when there is one, with
 * the encounter's companions swapped in for the last cards so the people beside the
 * protagonist in the story are in the hand too. A guest fighter keeps the scripted deck.
 * @param {object} enc
 * @param {string[]} [playerDeck] scroll ids
 */
export function scrollDeckFor(enc, playerDeck) {
  const base = !enc.guest && playerDeck && playerDeck.length === 15 ? [...playerDeck] : [...enc.scrolls];
  const want = ids(enc.companions || []).filter((id) => !base.includes(id));
  // replace from the end, never a companion card already in the deck
  for (let k = base.length - 1; k >= 0 && want.length; k--) {
    if (getScroll(base[k]).category !== 'companion') base[k] = want.shift();
  }
  return base;
}

/** The fighter for an encounter: a playable character, or a guest. */
export function fighterFor(id) {
  return GUESTS[id] || getCharacter(id);
}

/**
 * Builds the createBattle options for a story battle.
 * @param {string} stageId
 * @param {{seed?:number, heroId?:string, deck?:string[], profile?:{stats:object, skills:object[], ultimate:object}}} [opt]
 *   heroId overrides the scripted fighter; deck is the player's scroll deck; profile carries
 *   level and equipment (from progression.fighterProfile) and is ignored for guests
 */
export function buildEncounter(stageId, opt = {}) {
  const enc = ENCOUNTERS[stageId];
  if (!enc) return null;
  const f = fighterFor(opt.heroId || enc.hero);
  const pr = !GUESTS[f.id] && opt.profile;
  const st = pr ? pr.stats : f.stats;
  return {
    hero: {
      id: f.id, name: f.name, hp: st.hp, atk: st.atk, def: st.def,
      ultimate: pr ? pr.ultimate : f.soul.ultimate, soulHitMult: f.soul.hitMult || 1,
      sanityRes: (pr && st.sanityRes) || 0, soulMult: 1 + ((pr && st.soul) || 0) / 100,
      passives: (pr && pr.passives) || [],
    },
    skillDeck: pr ? pr.skills.flatMap((s) => [s, s, s]) : buildSkillDeck(f),
    scrollDeck: scrollDeckFor(enc, opt.deck).map(getScroll),
    enemies: enc.enemies.map((id) => ({ id, ...scaledEnemy(ENEMIES[id], stageId, enc) })),
    seed: opt.seed ?? enc.seed ?? 1,
    noDeath: !!enc.noDeath,
  };
}
