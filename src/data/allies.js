// Companions (동료): people who never appear in the story. A companion card brings one onto
// the field beside the hero for BATTLE_RULES.allyTurns turns or until its HP runs out.
// At the end of the hero's turn each companion acts before the enemies, using its three
// skills in turn (1, 2, 3, 1, 2); on its last turn the skill it uses is enhanced
// (numbers × BATTLE_RULES.allyFinalMult, statuses + allyFinalStacks), unless the skill
// lists its own `up` effects.
//
// Effects are the card effects of describe.js, read from the companion's side:
//   dmg / status / mind hit enemies; heal, sanity and 'self' statuses go to the hero;
//   {t:'mend', v} heals every companion on the field; {t:'taunt'} draws every enemy
//   attack to this companion until the enemies' next turn ends.

const dmg = (v, extra = {}) => ({ t: 'dmg', v, ...extra });
const all = (v, extra = {}) => dmg(v, { target: 'all', ...extra });
const st = (s, v, target = 'enemy') => ({ t: 'status', s, v, target });
const hero = (s, v) => st(s, v, 'self');
const heal = (v) => ({ t: 'heal', v });
const san = (v) => ({ t: 'sanity', v });
const mind = (v, target = 'enemy') => ({ t: 'mind', v, target });
const draw = (kind, v) => ({ t: 'draw', kind, v });
const will = (v) => ({ t: 'will', v });
const mend = (v) => ({ t: 'mend', v });
const taunt = () => ({ t: 'taunt' });
const sk = (name, fx, up) => (up ? { name, fx, up } : { name, fx });

/**
 * @type {Record<string, {id:string, name:string, title:string, hp:number, color:string,
 *   silhouette:object, skills:{name:string, fx:object[], up?:object[]}[]}>}
 */
export const ALLIES = {
  tibby: {
    name: '티비', title: '굴뚝 청소부', hp: 200, color: '#b8a48a',
    silhouette: { height: 74, build: 0.85, hair: 'cap', coat: 'rags', acc: 'broom' },
    skills: [sk('빗자루 털기', [dmg(30, { hits: 2 })]), sk('검댕 뿌리기', [st('regret', 1, 'all')]), sk('지붕 타기', [dmg(50, { target: 'random' })])],
  },
  pia: {
    name: '피아', title: '우편 배달부', hp: 210, color: '#d6b46a',
    silhouette: { height: 78, build: 0.9, hair: 'ponytail', coat: 'jacket', acc: 'bag' },
    skills: [sk('속달', [dmg(50)]), sk('급한 편지', [draw('scroll', 1)]), sk('반가운 소식', [san(6)])],
  },
  doan: {
    name: '도안', title: '폐광 광부', hp: 300, color: '#a89a7a',
    silhouette: { height: 84, build: 1.3, hair: 'goggles', coat: 'overalls', acc: 'pickaxe' },
    skills: [sk('곡괭이질', [dmg(60)]), sk('갱도 버팀목', [hero('guard', 50)]), sk('낙석', [all(30)])],
  },
  elin: {
    name: '엘린', title: '등대지기', hp: 220, color: '#e6d28a',
    silhouette: { height: 82, build: 0.95, hair: 'hood', coat: 'cloak', acc: 'lantern' },
    skills: [sk('등불 비추기', [st('fear', 2), mind(10)]), sk('뱃길 신호', [hero('joy', 1)]), sk('밤바다 이야기', [san(8)])],
  },
  ona: {
    name: '오나', title: '약초꾼', hp: 200, color: '#8ac68a',
    silhouette: { height: 80, build: 0.9, hair: 'long', coat: 'robe', acc: 'cane' },
    skills: [sk('약초 붕대', [heal(40)]), sk('쓴 차', [san(6)]), sk('독초 가루', [st('despair', 1)])],
  },
  noah: {
    name: '노아', title: '견습 수사', hp: 230, color: '#c6c0e6',
    silhouette: { height: 80, build: 0.95, hair: 'bald', coat: 'robe', acc: 'book' },
    skills: [sk('짧은 기도', [heal(30), san(4)]), sk('정화', [{ t: 'cleanse' }]), sk('성수 뿌리기', [dmg(40)])],
  },
  owen: {
    name: '오웬', title: '대장장이', hp: 380, color: '#e68a4a',
    silhouette: { height: 90, build: 1.4, hair: 'bald', coat: 'vest', acc: 'hammer' },
    skills: [sk('망치질', [dmg(80)]), sk('달군 쇠', [dmg(50), st('regret', 2)]), sk('모루 막기', [taunt(), mend(40)])],
  },
  ross: {
    name: '로스', title: '기관사', hp: 300, color: '#9ab6c6',
    silhouette: { height: 86, build: 1.15, hair: 'goggles', coat: 'overalls', acc: 'wrench' },
    skills: [sk('증기 분사', [all(40)]), sk('렌치 한 방', [dmg(70)]), sk('압력 조절', [will(1)])],
  },
  kadel: {
    name: '카델', title: '사냥꾼', hp: 260, color: '#8aa66a',
    silhouette: { height: 88, build: 1.0, hair: 'hood', coat: 'cloak', acc: 'bow' },
    skills: [sk('겨눈 화살', [dmg(90, { pierce: true })]), sk('올무', [st('stun', 1)]), sk('연사', [dmg(30, { target: 'random', hits: 3 })])],
  },
  seren: {
    name: '세렌', title: '거리 악사', hp: 220, color: '#d68ab6',
    silhouette: { height: 82, build: 0.9, hair: 'long', coat: 'tailcoat', acc: 'lute' },
    skills: [sk('행진곡', [hero('joy', 2)]), sk('불협화음', [mind(15, 'all')]), sk('위로의 노래', [san(10), heal(30)])],
  },
  bas: {
    name: '바스', title: '화약 장인', hp: 240, color: '#e6644a',
    silhouette: { height: 82, build: 1.05, hair: 'messy', coat: 'jacket', acc: 'cannon' },
    skills: [sk('던지기', [all(50)]), sk('도화선', [dmg(40), st('disillusion', 2)]), sk('큰 거', [all(70)])],
  },
  ivy: {
    name: '이비', title: '전신 기사', hp: 210, color: '#6ac6c6',
    silhouette: { height: 80, build: 0.9, hair: 'neat', coat: 'vest', acc: 'papers' },
    skills: [sk('암호 해독', [draw('skill', 1)]), sk('타전', [will(1)]), sk('교란 신호', [st('regret', 1, 'all'), mind(10, 'all')])],
  },
  idris: {
    name: '이드리스', title: '은퇴한 결투사', hp: 340, color: '#c6c6d6',
    silhouette: { height: 92, build: 1.05, hair: 'ponytail', coat: 'longcoat', acc: 'sword' },
    skills: [sk('찌르기', [dmg(100)]), sk('받아치기', [taunt(), hero('guard', 40)]), sk('연속 베기', [dmg(50, { hits: 3 })])],
  },
  tess: {
    name: '테스', title: '시계공', hp: 260, color: '#d6c66a',
    silhouette: { height: 84, build: 0.95, hair: 'tophat', coat: 'tailcoat', acc: 'staff' },
    skills: [sk('멈춘 초침', [st('stun', 1)]), sk('태엽 감기', [will(2)]), sk('되감기', [heal(60), san(8)])],
  },
  evan: {
    name: '에반', title: '녹슨 방랑 기사', hp: 480, color: '#c69a6a',
    silhouette: { height: 94, build: 1.35, hair: 'neat', coat: 'armor', acc: 'spear' },
    skills: [
      sk('돌격', [dmg(150)]),
      sk('방패벽', [taunt(), hero('guard', 100), mend(60)]),
      sk('마지막 창', [all(100), st('despair', 2, 'all')]),
    ],
  },
};
for (const [id, a] of Object.entries(ALLIES)) a.id = id;

/** Looks a companion up by id. */
export function getAlly(id) { return ALLIES[id] || null; }

/** Which of an ally's skills it uses on its nth action (0-based): 1, 2, 3, 1, 2. */
export function allySkillIndex(n) { return n % 3; }

/**
 * The effects of a skill on its enhanced (last-turn) use.
 * @param {{fx:object[], up?:object[]}} skill
 * @param {{allyFinalMult:number, allyFinalStacks:number}} rules
 */
export function enhancedEffects(skill, rules) {
  if (skill.up) return skill.up;
  return skill.fx.map((e) => {
    if (e.t === 'status') return { ...e, v: e.s === 'guard' ? Math.round(e.v * rules.allyFinalMult) : e.v + rules.allyFinalStacks };
    if (e.t === 'draw' || e.t === 'will') return { ...e, v: e.v + 1 };
    if (typeof e.v === 'number') return { ...e, v: Math.round(e.v * rules.allyFinalMult) };
    return e;
  });
}
