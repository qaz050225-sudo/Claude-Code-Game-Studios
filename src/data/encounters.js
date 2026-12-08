// Battles in the story: who fights, against whom, with which scroll deck.
// Enemy patterns repeat in order; the player never sees them ahead (no intents).
// 나모 fights only as a guest (stage 0-2 tutorial); they are not a playable character.
// Values are provisional (design/game-brief.md, Combat rules).
import { getCharacter, buildSkillDeck, SKILL_COPIES } from './characters.js';
import { BATTLE_RULES } from './statuses.js';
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
/**
 * opening: buffs every enemy starts with from stage `openingFrom` on; bossOpening: what a
 * boss (an enemy with phase2) starts with, again on entering phase two.
 */
export const DIFFICULTY = {
  0: { hp: 1.15, dmg: 1.1 },
  1: { hp: 2.3, dmg: 2.6, ramp: 0.01, openingFrom: 8, opening: [{ s: 'scent', v: 1 }], bossOpening: [{ s: 'joy', v: 3 }] },
  2: { hp: 2.6, dmg: 2.2, ramp: 0.05, openingFrom: 1, opening: [{ s: 'scent', v: 1 }, { s: 'joy', v: 2 }], bossOpening: [{ s: 'joy', v: 5 }, { s: 'scent', v: 2 }] },
  // act 3 is fought at the level cap (20) in tier-5 gear, so it climbs gently; tuned with tools/balance-sim.mjs
  3: { hp: 3.0, dmg: 2.4, ramp: 0.01, openingFrom: 1, opening: [{ s: 'scent', v: 1 }, { s: 'joy', v: 2 }], bossOpening: [{ s: 'joy', v: 5 }, { s: 'scent', v: 2 }] },
};

/** An enemy with its act's difficulty applied. Tutorials (noDeath) stay as written. */
export function scaledEnemy(def, stageId, enc, flat = false) {
  const [act, num] = String(stageId).split('-').map(Number);
  const base = enc && enc.noDeath ? { hp: 1, dmg: 1 } : DIFFICULTY[act || 0] || DIFFICULTY[2];
  // within an act the stages climb as the shared level does (a boss is tuned on its own)
  const r = def.phase2 || flat ? 1 : 1 + (base.ramp || 0) * Math.max(0, (num || 1) - 1);
  const d = { hp: base.hp * r, dmg: base.dmg * r };
  const pat = (list) => list.map((a) => (a.dmg ? { ...a, dmg: Math.round(a.dmg * d.dmg) } : a));
  const out = { ...def, hp: Math.round(def.hp * d.hp), pattern: pat(def.pattern) };
  const opening = def.phase2 ? base.bossOpening : (num || 1) >= (base.openingFrom || Infinity) ? base.opening : null;
  if (opening && !(enc && enc.noDeath)) out.opening = opening;
  if (def.phase2) {
    out.phase2 = {
      ...def.phase2,
      hp: Math.round(def.phase2.hp * d.hp),
      pattern: pat(def.phase2.pattern),
      opening: out.opening,
      summon: (def.phase2.summon || []).map((id) => ({ id, ...scaledEnemy(ENEMIES[id], stageId, enc, true) })),
    };
  }
  return out;
}

export const ENEMIES = {
  thugA: {
    name: '패거리 A', title: '시장 패거리', human: true, hp: 240, ...pick('패거리 A'),
    pattern: [
      { name: '몽둥이질', dmg: 50 },
      { name: '위협', san: 8, status: { s: 'regret', v: 1, target: 'hero' } },
      { name: '크게 휘두르기', dmg: 80 },
    ],
  },
  thugB: {
    name: '패거리 B', title: '시장 패거리', human: true, hp: 160, ...pick('패거리 B'),
    pattern: [
      { name: '비웃음', san: 6 },
      { name: '주먹질', dmg: 30, hits: 2 },
      { name: '칼 꺼내기', dmg: 20, status: { s: 'disillusion', v: 1, target: 'hero' } },
    ],
  },
  sneak: {
    name: '뒤의 사내', title: '시장 패거리', human: true, hp: 120, color: '#7a3a3a',
    silhouette: { height: 82, build: 0.9, hair: 'hood', coat: 'rags', acc: 'shortsword' },
    pattern: [
      { name: '등 뒤 찌르기', dmg: 60, san: 4 },
      { name: '숨기', guard: 50 },
    ],
  },
  thugC: {
    name: '패거리 C', title: '골목 패거리 두목', human: true, hp: 380, ...pick('패거리 C'),
    pattern: [
      { name: '방망이', dmg: 70 },
      { name: '버티기', guard: 80, status: { s: 'joy', v: 2, target: 'self' } },
      { name: '황혼 나리 놀리기', san: 10 },
      { name: '내려찍기', dmg: 120 },
    ],
  },
  thugD: {
    name: '패거리 D', title: '골목 패거리', human: true, hp: 200, color: '#94403a',
    silhouette: { height: 86, build: 1.05, hair: 'messy', coat: 'vest', acc: 'shortsword' },
    pattern: [
      { name: '칼질', dmg: 30, status: { s: 'disillusion', v: 1, target: 'hero' } },
      { name: '찌르기', dmg: 60 },
      { name: '침 뱉기', san: 5, status: { s: 'despair', v: 2, target: 'hero' } },
    ],
  },
  thugE: {
    name: '패거리 E', title: '골목 패거리', human: true, hp: 180, color: '#7e3832',
    silhouette: { height: 80, build: 0.9, hair: 'cap', coat: 'rags', acc: 'none' },
    pattern: [
      { name: '돌 던지기', dmg: 40 },
      { name: '휘파람', san: 6 },
      { name: '주먹질', dmg: 30, hits: 2 },
    ],
  },
  // 0-3 · the knife gang that sends a child out to pick pockets (disillusion from stage 3)
  knifeBoss: {
    name: '칼잡이', title: '칼잡이 패거리 두목', human: true, hp: 340, ...pick('칼잡이'),
    pattern: [
      { name: '긋기', dmg: 40, status: { s: 'disillusion', v: 1, target: 'hero' } },
      { name: '칼 돌리기', guard: 60 },
      { name: '깊게 찌르기', dmg: 90 },
      { name: '피 냄새', san: 8, status: { s: 'joy', v: 2, target: 'self' } },
    ],
  },
  knifeA: {
    name: '칼잡이 졸개', title: '칼잡이 패거리', human: true, hp: 160, color: '#8e3e36',
    silhouette: { height: 82, build: 0.9, hair: 'hood', coat: 'rags', acc: 'shortsword' },
    pattern: [
      { name: '스치듯 베기', dmg: 20, status: { s: 'disillusion', v: 1, target: 'hero' } },
      { name: '찌르기', dmg: 50 },
    ],
  },
  // 0-4 · the Caerleon overseer and his guards (stun from stage 4)
  overseer: {
    name: '감독관', title: '카얼리온 노역 감독관', human: true, hp: 300, ...pick('감독관'),
    pattern: [
      { name: '허가증 흔들기', san: 10 },
      { name: '지팡이 내려치기', dmg: 60, status: { s: 'stun', v: 1, target: 'hero' } },
      { name: '명령', guard: 60, status: { s: 'joy', v: 2, target: 'self' } },
      { name: '지팡이 찌르기', dmg: 70 },
    ],
  },
  guardA: {
    name: '감독관 하수인', title: '카얼리온 노역장', human: true, hp: 220, color: '#9a8250',
    silhouette: { height: 90, build: 1.25, hair: 'bald', coat: 'overalls', acc: 'baton' },
    pattern: [
      { name: '몽둥이', dmg: 60 },
      { name: '어깨로 밀기', dmg: 30, status: { s: 'stun', v: 1, target: 'hero' } },
      { name: '버티기', guard: 70 },
    ],
  },
  guardB: {
    name: '사슬꾼', title: '카얼리온 노역장', human: true, hp: 200, color: '#8a7448',
    silhouette: { height: 86, build: 1.1, hair: 'cap', coat: 'vest', acc: 'none' },
    pattern: [
      { name: '사슬 휘두르기', dmg: 40, hits: 2 },
      { name: '사슬 감기', dmg: 20, status: { s: 'regret', v: 2, target: 'hero' } },
    ],
  },
  // 0-5 · a small Fomor seeping out of a drain (fear and erosion)
  seep: {
    name: '새어 나온 포모르', title: '하수구의 포모르', hp: 400, color: '#5a7a6a',
    silhouette: { height: 54, build: 1.6, hair: 'bald', coat: 'cloak', acc: 'none' },
    pattern: [
      { name: '질척이며 다가오기', san: 12 },
      { name: '휘감기', dmg: 60, status: { s: 'erosion', v: 1, target: 'hero' } },
      { name: '갈라지기', guard: 80 },
      { name: '덮치기', dmg: 100, san: 6 },
    ],
  },
  seepling: {
    name: '포모르 조각', title: '하수구의 포모르', hp: 120, color: '#4e6a5e',
    silhouette: { height: 34, build: 1.4, hair: 'bald', coat: 'cloak', acc: 'none' },
    pattern: [
      { name: '달라붙기', dmg: 30, san: 4 },
      { name: '꿈틀대기', san: 6 },
    ],
  },
  // 0-6 · a drunk Caerwent mercenary outside the tavern
  merc: {
    name: '용병', title: '카이어웬트 용병단', human: true, hp: 700, ...pick('용병'),
    pattern: [
      { name: '대검 휘두르기', dmg: 90 },
      { name: '술병 던지기', dmg: 40, status: { s: 'stun', v: 1, target: 'hero' } },
      { name: '용병단 자랑', san: 10, status: { s: 'joy', v: 3, target: 'self' } },
      { name: '갑옷으로 버티기', guard: 100 },
      { name: '내려베기', dmg: 130, status: { s: 'disillusion', v: 1, target: 'hero' } },
    ],
  },
  // ---- Act 1 · the Fomor of Avalon (five kinds) and the gatekeeper ----
  // 질척이: a blob that melts what it touches (erosion)
  mud: {
    name: '질척이', title: '아발론의 포모르', hp: 260, color: '#5f8a6a',
    silhouette: { shape: 'slime', height: 30 },
    pattern: [
      { name: '스며들기', dmg: 40, status: { s: 'erosion', v: 1, target: 'hero' } },
      { name: '부풀기', guard: 80 },
      { name: '덮치기', dmg: 80, san: 4 },
    ],
  },
  // 벽타기: drops from the ceiling, many legs (disillusion)
  crawler: {
    name: '벽타기', title: '아발론의 포모르', hp: 180, color: '#8a8a5a',
    silhouette: { shape: 'crawler', height: 30 },
    pattern: [
      { name: '떨어지기', dmg: 60, san: 4 },
      { name: '물기', dmg: 30, hits: 2, status: { s: 'disillusion', v: 1, target: 'hero' } },
      { name: '다리 긁는 소리', san: 8 },
    ],
  },
  // 울음꾼: a hanging thing whose scream scrapes the mind (sanity, fear, regret)
  screamer: {
    name: '울음꾼', title: '아발론의 포모르', hp: 200, color: '#8a7aa0',
    silhouette: { shape: 'screamer', height: 56 },
    pattern: [
      { name: '비명', san: 12, status: { s: 'fear', v: 2, target: 'hero' } },
      { name: '할퀴기', dmg: 50 },
      { name: '날갯짓', guard: 50, status: { s: 'regret', v: 2, target: 'hero' } },
    ],
  },
  // 껍질쟁이: an armoured dome that shuts and waits (guard, scent, stun)
  shell: {
    name: '껍질쟁이', title: '아발론의 포모르', hp: 300, color: '#7a8a6a',
    silhouette: { shape: 'shell', height: 44 },
    pattern: [
      { name: '껍질 닫기', guard: 120, status: { s: 'scent', v: 1, target: 'self' } },
      { name: '집게', dmg: 70 },
      { name: '박치기', dmg: 50, status: { s: 'stun', v: 1, target: 'hero' } },
    ],
  },
  // 사람을 닮은 포모르: long arms, a borrowed voice (fear, despair, erosion)
  mimic: {
    name: '사람 닮은 것', title: '아발론의 포모르', hp: 300, color: '#9ab0a0',
    silhouette: { height: 92, build: 0.85, hair: 'bald', coat: 'rags', acc: 'claws' },
    pattern: [
      { name: '목소리 흉내', san: 14, status: { s: 'fear', v: 2, target: 'hero' } },
      { name: '긴 팔 할퀴기', dmg: 40, hits: 2, status: { s: 'despair', v: 2, target: 'hero' } },
      { name: '침식의 손', dmg: 60, status: { s: 'erosion', v: 2, target: 'hero' } },
    ],
  },
  // 루키우스 티베리우스: the third gate's keeper. Phase two has less HP, its three blows
  // grow stronger, a fourth heavy blow joins them, and two Fomor answer its call.
  // 공포의 포효 and 관문의 심판 hit and load the hero with fear.
  lucius: {
    name: '루키우스 티베리우스', title: '제3관문의 문지기', hp: 760, color: '#c8b07a',
    silhouette: { shape: 'boss', height: 140, hw: 48 },
    pattern: [
      { name: '철퇴 내려치기', dmg: 95 },
      { name: '어깨 들이받기', dmg: 55, status: { s: 'stun', v: 1, target: 'hero' } },
      { name: '휩쓸기', dmg: 40, hits: 2 },
      { name: '공포의 포효', dmg: 60, san: 6, status: { s: 'fear', v: 3, target: 'hero' } },
    ],
    phase2: {
      hp: 460, color: '#8ad0a0',
      silhouette: { shape: 'boss', height: 140, hw: 48, broken: true },
      summon: ['mimic', 'shell'],
      pattern: [
        { name: '갈라진 철퇴', dmg: 125, status: { s: 'erosion', v: 1, target: 'hero' } },
        { name: '침식된 돌진', dmg: 80, status: { s: 'stun', v: 1, target: 'hero' } },
        { name: '피의 휩쓸기', dmg: 55, hits: 2, status: { s: 'regret', v: 2, target: 'hero' } },
        { name: '관문의 심판', dmg: 200, san: 15, status: { s: 'fear', v: 4, target: 'hero' } },
      ],
    },
  },
  // ── Act 2 · 지명수배 ──
  bountyA: {
    name: '현상금 사냥꾼', title: '카멜롯 현상금 사냥꾼', human: true, hp: 260, ...pick('현상금 사냥꾼'),
    pattern: [
      { name: '석궁 사격', dmg: 70 },
      { name: '수배서 흔들기', san: 8, status: { s: 'regret', v: 1, target: 'hero' } },
      { name: '조준 사격', dmg: 100 },
    ],
  },
  bountyB: {
    name: '사냥꾼 졸개', title: '카멜롯 현상금 사냥꾼', human: true, hp: 200, color: '#8a6a42',
    silhouette: { height: 84, build: 1.0, hair: 'messy', coat: 'vest', acc: 'shortsword' },
    pattern: [
      { name: '칼질', dmg: 40, hits: 2 },
      { name: '덫 놓기', dmg: 30, status: { s: 'stun', v: 1, target: 'hero' } },
    ],
  },
  bountyC: {
    name: '사슬 사냥꾼', title: '카멜롯 현상금 사냥꾼', human: true, hp: 280, color: '#9a7a52',
    silhouette: { height: 92, build: 1.3, hair: 'bald', coat: 'longcoat', acc: 'none' },
    pattern: [
      { name: '사슬 휘감기', dmg: 50, status: { s: 'disillusion', v: 2, target: 'hero' } },
      { name: '버티기', guard: 90 },
      { name: '사슬 내려치기', dmg: 90 },
    ],
  },
  cGuard: {
    name: '카얼리온 경비병', title: '카얼리온 본부 경비대', human: true, hp: 280, ...pick('카얼리온 경비병'),
    pattern: [
      { name: '창 찌르기', dmg: 70 },
      { name: '방패 세우기', guard: 90 },
      { name: '밀어붙이기', dmg: 50, status: { s: 'stun', v: 1, target: 'hero' } },
    ],
  },
  cGunner: {
    name: '카얼리온 사수', title: '카얼리온 본부 경비대', human: true, hp: 220, color: '#7a6a44',
    silhouette: { height: 86, build: 1.0, hair: 'cap', coat: 'jacket', acc: 'crossbow' },
    pattern: [
      { name: '연사', dmg: 30, hits: 3 },
      { name: '조준', status: { s: 'joy', v: 2, target: 'self' } },
      { name: '관통 사격', dmg: 110 },
    ],
  },
  gaLead: {
    name: '가 팀장', title: '황혼 제1단속팀 팀장', human: true, hp: 520, ...pick('가 팀장'),
    pattern: [
      { name: '……', san: 10 },
      { name: '제압', dmg: 60, status: { s: 'stun', v: 1, target: 'hero' } },
      { name: '단속봉', dmg: 90 },
      { name: '버티기', guard: 100 },
    ],
  },
  naMember: {
    name: '나 조원', title: '황혼 제1단속팀 단속 2조', human: true, hp: 380, ...pick('나 조원'),
    pattern: [
      { name: '연속 단속', dmg: 45, hits: 2 },
      { name: '나모 몫', dmg: 80, status: { s: 'regret', v: 2, target: 'hero' } },
      { name: '고함', san: 12 },
    ],
  },
  duskB: {
    name: '2조 조원', title: '황혼 제1단속팀 단속 2조', human: true, hp: 240, ...pick('2조 조원'),
    pattern: [
      { name: '단속봉', dmg: 50 },
      { name: '엄호', guard: 70 },
    ],
  },
  execA: {
    name: '처형대원', title: '카얼리온 처형대', human: true, hp: 300, color: '#5a4a52',
    silhouette: { height: 92, build: 1.2, hair: 'hood', coat: 'armor', acc: 'sword' },
    pattern: [
      { name: '목 베기', dmg: 100 },
      { name: '피 냄새', san: 10, status: { s: 'joy', v: 2, target: 'self' } },
      { name: '난도질', dmg: 40, hits: 3 },
    ],
  },
  execB: {
    name: '처형 창병', title: '카얼리온 처형대', human: true, hp: 280, color: '#4e4248',
    silhouette: { height: 94, build: 1.15, hair: 'hood', coat: 'armor', acc: 'spear' },
    pattern: [
      { name: '등 꿰뚫기', dmg: 90, status: { s: 'despair', v: 1, target: 'hero' } },
      { name: '창벽', guard: 100 },
      { name: '찌르기', dmg: 60 },
    ],
  },
  thirdA: {
    name: '제3단속팀 조원', title: '황혼 제3단속팀', human: true, hp: 280, ...pick('제3단속팀 조원'),
    pattern: [
      { name: '단속봉', dmg: 60 },
      { name: '포위', status: { s: 'regret', v: 2, target: 'hero' } },
      { name: '제압술', dmg: 50, status: { s: 'stun', v: 1, target: 'hero' } },
    ],
  },
  thirdB: {
    name: '제3단속팀 사수', title: '황혼 제3단속팀', human: true, hp: 230, color: '#6a7a90',
    silhouette: { height: 84, build: 0.95, hair: 'cap', coat: 'jacket', acc: 'crossbow' },
    pattern: [
      { name: '경고 사격', dmg: 40, san: 6 },
      { name: '조준 사격', dmg: 90 },
    ],
  },
  // 2-12 · mid-boss: the third team's leader
  daLead: {
    name: '다 팀장', title: '황혼 제3단속팀 팀장', human: true, hp: 640, ...pick('다 팀장'),
    pattern: [
      { name: '쌍곤봉', dmg: 50, hits: 2 },
      { name: '사수의 가르침', guard: 100, status: { s: 'joy', v: 2, target: 'self' } },
      { name: '내려찍기', dmg: 110, status: { s: 'stun', v: 1, target: 'hero' } },
      { name: '분노', san: 12, status: { s: 'regret', v: 2, target: 'hero' } },
    ],
    phase2: {
      hp: 380, color: '#9ac0e8',
      silhouette: { height: 92, build: 1.05, hair: 'ponytail', coat: 'longcoat', acc: 'baton' },
      summon: ['thirdA'],
      pattern: [
        { name: '가 선배 몫', dmg: 140, status: { s: 'despair', v: 2, target: 'hero' } },
        { name: '연타', dmg: 45, hits: 3 },
        { name: '포위망', guard: 120, status: { s: 'regret', v: 2, target: 'hero' } },
        { name: '체포', dmg: 90, status: { s: 'stun', v: 1, target: 'hero' } },
      ],
    },
  },
  scout: {
    name: '카얼리온 탐색병', title: '카얼리온 탐색대', human: true, hp: 240, color: '#8a7a50',
    silhouette: { height: 86, build: 0.95, hair: 'hood', coat: 'cloak', acc: 'lantern' },
    pattern: [
      { name: '갈고리', dmg: 60, status: { s: 'disillusion', v: 1, target: 'hero' } },
      { name: '횃불', dmg: 40, san: 6 },
      { name: '신호', status: { s: 'joy', v: 2, target: 'self' } },
    ],
  },
  tail: {
    name: '미행꾼', title: '카얼리온 미행조', human: true, hp: 220, color: '#5a5a62',
    silhouette: { height: 84, build: 0.9, hair: 'hood', coat: 'longcoat', acc: 'shortsword' },
    pattern: [
      { name: '그림자 찌르기', dmg: 70, san: 4 },
      { name: '숨기', guard: 70 },
      { name: '독 바른 칼', dmg: 30, status: { s: 'despair', v: 2, target: 'hero' } },
    ],
  },
  // 2-16 on: Caerleon soldiers changed with iron and Avalon (the second kind of Fomor)
  husk: {
    name: '카얼리온 병사', title: '말 없는 병사', hp: 320, color: '#7a8a7a',
    silhouette: { height: 92, build: 1.3, hair: 'bald', coat: 'armor', acc: 'claws' },
    pattern: [
      { name: '쉬익', san: 12, status: { s: 'fear', v: 1, target: 'hero' } },
      { name: '쇠막대 휘두르기', dmg: 80 },
      { name: '물어뜯기', dmg: 50, status: { s: 'erosion', v: 1, target: 'hero' } },
    ],
  },
  brute: {
    name: '부푼 병사', title: '말 없는 병사', hp: 460, color: '#6a7a6a',
    silhouette: { height: 104, build: 1.7, hair: 'bald', coat: 'rags', acc: 'fists' },
    pattern: [
      { name: '짓누르기', dmg: 110 },
      { name: '부풀기', guard: 130 },
      { name: '팔 휘두르기', dmg: 50, hits: 2, status: { s: 'stun', v: 1, target: 'hero' } },
    ],
  },
  // 2-20 · boss: the gatekeeper of Caerleon's main gate, Turquine's brother
  carados: {
    name: '카라도스 경', title: '카얼리온 정문의 문지기', hp: 820, color: '#9aa0a8',
    silhouette: { shape: 'boss', height: 140, hw: 50 },
    pattern: [
      { name: '쇠주먹', dmg: 100 },
      { name: '증기 분출', dmg: 50, san: 6, status: { s: 'regret', v: 2, target: 'hero' } },
      { name: '정문 막기', guard: 150, status: { s: 'joy', v: 2, target: 'self' } },
      { name: '어깨 돌진', dmg: 70, status: { s: 'stun', v: 1, target: 'hero' } },
    ],
    phase2: {
      hp: 500, color: '#7a8a7a',
      silhouette: { shape: 'boss', height: 140, hw: 50, broken: true },
      summon: ['husk', 'brute'],
      pattern: [
        { name: '터진 파이프', dmg: 60, hits: 2, status: { s: 'erosion', v: 1, target: 'hero' } },
        { name: '검은 증기', san: 15, status: { s: 'fear', v: 3, target: 'hero' } },
        { name: '쇠문 내려치기', dmg: 150 },
        { name: '선도의 문', dmg: 210, status: { s: 'despair', v: 2, target: 'hero' } },
      ],
    },
  },
  // ── Act 3 · 80층 ── (Fomor of two kinds: born in Avalon, and people changed by Caerleon)
  // 3-9 · mid-boss: a giant changed in the lab, hooks where its hands were
  hook: {
    name: '갈고리손', title: '개조된 포모르', hp: 1020, color: '#8a9a8a',
    silhouette: { height: 104, build: 1.9, hair: 'bald', coat: 'rags', acc: 'claws' },
    pattern: [
      { name: '갈고리 내려찍기', dmg: 110 },
      { name: '끌어당기기', dmg: 60, status: { s: 'stun', v: 1, target: 'hero' } },
      { name: '쇠사슬 휘두르기', dmg: 45, hits: 2, status: { s: 'regret', v: 1, target: 'hero' } },
      { name: '쇳소리 비명', san: 12, status: { s: 'fear', v: 2, target: 'hero' } },
    ],
    phase2: {
      hp: 640, color: '#7a8a6a',
      silhouette: { height: 104, build: 2.0, hair: 'bald', coat: 'rags', acc: 'claws' },
      summon: ['husk'],
      pattern: [
        { name: '갈고리 난도질', dmg: 50, hits: 3, status: { s: 'despair', v: 1, target: 'hero' } },
        { name: '파고드는 갈고리', dmg: 140, status: { s: 'erosion', v: 1, target: 'hero' } },
        { name: '뜯어낸 사슬', guard: 140, status: { s: 'joy', v: 2, target: 'self' } },
      ],
    },
  },
  // 3-14 on: what got out of the lab's broken tanks
  specimen: {
    name: '실험체', title: '연구소의 실험체', hp: 340, color: '#8ab08a',
    silhouette: { height: 86, build: 1.1, hair: 'bald', coat: 'rags', acc: 'claws' },
    pattern: [
      { name: '초록 물 뿌리기', dmg: 40, status: { s: 'erosion', v: 1, target: 'hero' } },
      { name: '발작', dmg: 30, hits: 3 },
      { name: '흐느낌', san: 10, status: { s: 'despair', v: 1, target: 'hero' } },
    ],
  },
  // 3-17 · mid-boss: about ten people fused into one body
  flesh: {
    name: '합쳐진 것', title: '연구소의 실험체', hp: 1000, color: '#b07a6a',
    silhouette: { shape: 'flesh', height: 120, hw: 50 },
    pattern: [
      { name: '열 개의 팔', dmg: 30, hits: 4 },
      { name: '열 사람의 신음', san: 16, status: { s: 'fear', v: 3, target: 'hero' } },
      { name: '짓뭉개기', dmg: 130, status: { s: 'stun', v: 1, target: 'hero' } },
      { name: '살덩이 벽', guard: 160, status: { s: 'joy', v: 2, target: 'self' } },
    ],
    phase2: {
      hp: 580, color: '#c06a5a',
      silhouette: { shape: 'flesh', height: 120, hw: 50, broken: true },
      summon: ['specimen'],
      pattern: [
        { name: '뜯겨 나간 팔', dmg: 45, hits: 3, status: { s: 'erosion', v: 1, target: 'hero' } },
        { name: '한꺼번에 우는 얼굴', san: 20, status: { s: 'despair', v: 2, target: 'hero' } },
        { name: '덮쳐 누르기', dmg: 190, status: { s: 'regret', v: 2, target: 'hero' } },
      ],
    },
  },
  // 3-24 · boss: Caerleon's vice-leader, who ordered the plaza massacre
  turquine: {
    name: '터퀸 경', title: '카얼리온 부단장', human: true, hp: 950, ...pick('터퀸 경'),
    pattern: [
      { name: '대검 베기', dmg: 110 },
      { name: '명령서', san: 12, status: { s: 'regret', v: 2, target: 'hero' } },
      { name: '자세 잡기', guard: 150, status: { s: 'joy', v: 2, target: 'self' } },
      { name: '어깨 치기', dmg: 70, status: { s: 'stun', v: 1, target: 'hero' } },
    ],
    phase2: {
      hp: 580, color: '#d05a40',
      silhouette: { height: 96, build: 1.3, hair: 'short', coat: 'armor', acc: 'sword' },
      summon: ['cGuard'],
      pattern: [
        { name: '연속 베기', dmg: 55, hits: 3, status: { s: 'despair', v: 1, target: 'hero' } },
        { name: '처형 명령', san: 16, status: { s: 'fear', v: 3, target: 'hero' } },
        { name: '산 채로', dmg: 100, status: { s: 'stun', v: 1, target: 'hero' } },
        { name: '카얼리온의 땅', dmg: 220, status: { s: 'regret', v: 2, target: 'hero' } },
      ],
    },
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
    stats: { hp: 640, atk: 0, def: 0 },
    skills: [
      { id: 'namo_baton', name: '단속봉', cost: 1, type: 'attack', effects: [dmg(60)] },
      { id: 'namo_cover', name: '엄호', cost: 1, type: 'defense', effects: [self('guard', 60)] },
      { id: 'namo_lock', name: '제압술', cost: 2, type: 'attack', effects: [dmg(50), st('stun', 1)] },
      { id: 'namo_breath', name: '침착하게', cost: 1, type: 'support', effects: [{ t: 'sanity', v: 8 }, { t: 'draw', kind: 'skill', v: 1 }] },
      { id: 'namo_combo', name: '연속 단속', cost: 2, type: 'attack', effects: [dmg(40, { hits: 2 })] },
    ],
    soul: { name: '뒤를 맡긴다', desc: '등 뒤를 봐 주는 사람이 있으면 앞만 볼 수 있다.',
      ultimate: { id: 'namo_ult', name: '나모르게 한 방', cost: 0, type: 'attack', effects: [dmg(180), st('stun', 1)] } },
  },
};

const ids = (names) => names.map((n) => {
  const c = SCROLLS.find((s) => s.name === n);
  if (!c) throw new Error(`no scroll named ${n}`);
  return c.id;
});

/** The starter scroll deck (20: 15 cards, five of them twice) for a player who has built none. */
export const STARTER_SCROLLS = ids([
  '불씨', '녹슨 못', '가로등 섬광', '칼바람', '쇳물',
  '붕대', '식은 커피',
  '쇠사슬', '녹물', '깨진 유리',
  '각오', '철판',
  '쪽지', '수첩', '예비 탄창',
  '불씨', '칼바람', '붕대', '각오', '쪽지',
]);

/** Stage 0-7: the starter deck with two companion cards in it, so the field fights are seen early. */
const STAGE7_SCROLLS = ids([
  '불씨', '대장장이 오웬', '가로등 섬광', '칼바람', '약초꾼 오나',
  '붕대', '식은 커피',
  '쇠사슬', '녹물', '깨진 유리',
  '각오', '철판',
  '쪽지', '수첩', '예비 탄창',
  '불씨', '칼바람', '붕대', '각오', '쪽지',
]);

/**
 * Coach lines for the tutorial, keyed by the moment that shows them.
 * speaker: portrait id; expr: that portrait's expression.
 */
export const TUTORIAL_NAMO = {
  start: { speaker: 'namo', expr: 'smile', text: '자, 잘 봐요. 선 왼쪽 주황색이 제 스킬, 오른쪽 파란색이 스크롤이에요.' },
  will: { speaker: 'namo', expr: 'serious', text: '카드 왼쪽 위 숫자가 의지 비용이고 왼쪽 아래 구슬이 남은 의지예요. 턴마다 한 칸씩 늘어나요.' },
  select: { speaker: 'namo', expr: 'serious', text: '한 번 누르면 설명, 한 번 더 누르면 사용이에요. 적을 누르면 그쪽을 노리고요.' },
  played: { speaker: 'namo', expr: 'smile', text: '구슬 테두리가 혼향이에요. 카드를 쓰거나 맞으면 차오르고 꽉 차면 필살기 나가요.' },
  scroll: { speaker: 'namo', expr: 'laugh', text: '스크롤은 누가 써도 되는 마법이에요. 덱은 취향껏 짜면 돼요.' },
  noWill: { speaker: 'namo', expr: 'awkward', text: '의지 다 썼네요. 턴 종료를 누르면 저쪽 차례예요.' },
  intent: { speaker: 'namo', expr: 'serious', text: '저쪽이 뭘 할지는 아무도 몰라요. 의지가 남으면 방어부터 깔아 두는 게 마음 편해요.' },
  turn2: { speaker: 'namo', expr: 'smile', text: '턴마다 스킬 한 장, 스크롤 한 장씩 들어와요. 손패는 종류별로 다섯 장까지고요.' },
  sanity: { speaker: 'namo', expr: 'troubled', text: '겁먹으면 정신력이 깎여요. 70 이하면 힘이 빠지고 50 밑이면 손이 떨리고 30 이하면 뭔가 터져요. 조심해요.' },
  behind: { speaker: 'protagonist', expr: 'surprised', text: '나모 씨, 뒤에 한 명 더 있습니다.' },
  behindReply: { speaker: 'namo', expr: 'surprised', text: '…고마워요. 등 뒤 맡기길 잘했네요.' },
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
    title: '칼잡이 패거리', hero: 'protagonist',
    enemies: ['knifeA', 'knifeBoss'], scrolls: STARTER_SCROLLS, seed: 3,
  },
  '0-4': {
    title: '카얼리온 감독관 일행', hero: 'protagonist',
    enemies: ['guardA', 'overseer', 'guardB'], scrolls: STARTER_SCROLLS, seed: 4,
  },
  '0-5': {
    title: '새어 나온 포모르', hero: 'protagonist',
    enemies: ['seep'], scrolls: STARTER_SCROLLS, seed: 5,
    reinforce: [{ turn: 3, enemy: 'seepling' }, { turn: 5, enemy: 'seepling' }],
  },
  '0-6': {
    title: '술 취한 용병', hero: 'protagonist',
    enemies: ['merc'], scrolls: STARTER_SCROLLS, seed: 6,
  },
  '0-7': {
    title: '골목 패거리', hero: 'protagonist',
    enemies: ['thugD', 'thugC', 'thugE'], scrolls: STAGE7_SCROLLS, seed: 7,
  },
  '1-2': {
    title: '갱도의 포모르', hero: 'protagonist',
    enemies: ['mud', 'crawler', 'mud'], scrolls: STARTER_SCROLLS, seed: 102,
  },
  '1-3': {
    title: '벽타기 무리', hero: 'protagonist',
    enemies: ['crawler', 'crawler', 'mud'], scrolls: STARTER_SCROLLS, seed: 103,
    reinforce: [{ turn: 3, enemy: 'crawler' }],
  },
  '1-4': {
    title: '관문의 껍질쟁이', hero: 'protagonist',
    enemies: ['mud', 'shell'], scrolls: STARTER_SCROLLS, seed: 104,
  },
  '1-5': {
    title: '동굴의 울음꾼', hero: 'protagonist',
    enemies: ['screamer', 'mud', 'screamer'], scrolls: STARTER_SCROLLS, seed: 105,
  },
  '1-7': {
    title: '사람을 닮은 포모르', hero: 'protagonist',
    enemies: ['mimic'], scrolls: STARTER_SCROLLS, seed: 107,
    reinforce: [{ turn: 2, enemy: 'screamer' }, { turn: 4, enemy: 'crawler' }],
  },
  '1-8': {
    title: '다리 밑의 둥지', hero: 'protagonist',
    enemies: ['crawler', 'shell', 'screamer'], scrolls: STARTER_SCROLLS, seed: 108,
  },
  '1-9': {
    title: '야영지의 포모르', hero: 'protagonist',
    enemies: ['mimic', 'mud', 'mimic'], scrolls: STARTER_SCROLLS, seed: 109,
  },
  '1-10': {
    title: '길목의 포모르', hero: 'protagonist',
    enemies: ['shell', 'screamer', 'shell'], scrolls: STARTER_SCROLLS, seed: 110,
  },
  '1-12': {
    title: '벽 너머의 포모르', hero: 'protagonist',
    enemies: ['mimic', 'shell', 'mimic'], scrolls: STARTER_SCROLLS, seed: 112,
  },
  '1-13': {
    title: '문지기의 졸개들', hero: 'protagonist',
    enemies: ['screamer', 'mimic', 'screamer'], scrolls: STARTER_SCROLLS, seed: 113,
    reinforce: [{ turn: 3, enemy: 'shell' }],
  },
  '1-14': {
    title: '문지기의 근위대', hero: 'protagonist',
    enemies: ['shell', 'mimic', 'shell'], scrolls: STARTER_SCROLLS, seed: 114,
    reinforce: [{ turn: 3, enemy: 'screamer' }],
  },
  '1-15': {
    title: '문지기 루키우스 티베리우스', hero: 'protagonist',
    enemies: ['lucius'], scrolls: STARTER_SCROLLS, seed: 115,
  },
  '2-2': {
    title: '갱도의 포모르', hero: 'protagonist',
    enemies: ['mud', 'crawler', 'shell'], scrolls: STARTER_SCROLLS, seed: 202,
  },
  '2-3': {
    title: '현상금 사냥꾼', hero: 'protagonist',
    enemies: ['bountyB', 'bountyA', 'bountyB'], scrolls: STARTER_SCROLLS, seed: 203,
  },
  '2-4': {
    title: '사냥꾼 패거리', hero: 'protagonist',
    enemies: ['bountyB', 'bountyC', 'bountyA'], scrolls: STARTER_SCROLLS, seed: 204,
  },
  '2-5': {
    title: '카얼리온 경비병', hero: 'protagonist',
    enemies: ['cGuard', 'cGunner', 'cGuard'], scrolls: STARTER_SCROLLS, seed: 205,
  },
  '2-6': {
    title: '수로의 포모르', hero: 'protagonist',
    enemies: ['mud', 'screamer', 'mud'], scrolls: STARTER_SCROLLS, seed: 206,
    reinforce: [{ turn: 3, enemy: 'crawler' }],
  },
  '2-7': {
    title: '뒷문 경비대', hero: 'protagonist',
    enemies: ['cGuard', 'cGuard'], scrolls: STARTER_SCROLLS, seed: 207,
    reinforce: [{ turn: 2, enemy: 'cGunner' }],
  },
  '2-8': {
    title: '황혼 제1단속팀', hero: 'protagonist',
    enemies: ['duskB', 'gaLead', 'naMember'], scrolls: STARTER_SCROLLS, seed: 208,
  },
  '2-9': {
    title: '카얼리온 처형대', hero: 'protagonist',
    enemies: ['execB', 'execA', 'execB'], scrolls: STARTER_SCROLLS, seed: 209,
  },
  '2-10': {
    title: '카얼리온 추격대', hero: 'protagonist',
    enemies: ['cGuard', 'execA', 'cGunner'], scrolls: STARTER_SCROLLS, seed: 210,
  },
  '2-11': {
    title: '제3단속팀 추격조', hero: 'protagonist',
    enemies: ['thirdA', 'thirdB', 'thirdA'], scrolls: STARTER_SCROLLS, seed: 211,
  },
  '2-12': {
    title: '제3단속팀 팀장 다 팀장', hero: 'protagonist',
    enemies: ['daLead'], scrolls: STARTER_SCROLLS, seed: 212,
  },
  '2-13': {
    title: '카얼리온 탐색대', hero: 'protagonist',
    enemies: ['scout', 'cGuard', 'scout'], scrolls: STARTER_SCROLLS, seed: 213,
  },
  '2-14': {
    title: '카얼리온 미행조', hero: 'protagonist',
    enemies: ['tail', 'tail', 'tail'], scrolls: STARTER_SCROLLS, seed: 214,
  },
  '2-15': {
    title: '보급창 경비대', hero: 'protagonist',
    enemies: ['cGuard', 'cGunner', 'cGuard'], scrolls: STARTER_SCROLLS, seed: 215,
    reinforce: [{ turn: 3, enemy: 'scout' }],
  },
  '2-16': {
    title: '말 없는 병사', hero: 'protagonist',
    enemies: ['husk', 'husk', 'husk'], scrolls: STARTER_SCROLLS, seed: 216,
  },
  '2-17': {
    title: '초소 수비대', hero: 'protagonist',
    enemies: ['husk', 'cGunner', 'husk'], scrolls: STARTER_SCROLLS, seed: 217,
  },
  '2-18': {
    title: '화물역 병사', hero: 'protagonist',
    enemies: ['husk', 'brute', 'cGunner'], scrolls: STARTER_SCROLLS, seed: 218,
  },
  '2-19': {
    title: '정문 방어선', hero: 'protagonist',
    enemies: ['brute', 'husk', 'brute'], scrolls: STARTER_SCROLLS, seed: 219,
  },
  '2-20': {
    title: '정문의 문지기 카라도스 경', hero: 'protagonist',
    enemies: ['carados'], scrolls: STARTER_SCROLLS, seed: 220,
  },
  '2-21': {
    title: '본부의 개조병', hero: 'protagonist',
    enemies: ['husk', 'brute', 'husk'], scrolls: STARTER_SCROLLS, seed: 221,
    reinforce: [{ turn: 3, enemy: 'husk' }],
  },
  '3-3': {
    title: '5층의 개조병', hero: 'protagonist',
    enemies: ['husk', 'crawler', 'husk'], scrolls: STARTER_SCROLLS, seed: 303,
  },
  '3-4': {
    title: '사무실의 포모르', hero: 'protagonist',
    enemies: ['mud', 'screamer', 'mud'], scrolls: STARTER_SCROLLS, seed: 304,
  },
  '3-5': {
    title: '계단참의 개조병', hero: 'protagonist',
    enemies: ['husk', 'husk'], scrolls: STARTER_SCROLLS, seed: 305,
    reinforce: [{ turn: 3, enemy: 'brute' }],
  },
  '3-6': {
    title: '창고 앞의 개조병', hero: 'protagonist',
    enemies: ['husk', 'brute', 'husk'], scrolls: STARTER_SCROLLS, seed: 306,
  },
  '3-7': {
    title: '26층의 포모르', hero: 'protagonist',
    enemies: ['crawler', 'shell', 'screamer'], scrolls: STARTER_SCROLLS, seed: 307,
  },
  '3-8': {
    title: '30층의 개조병', hero: 'protagonist',
    enemies: ['brute', 'husk', 'husk'], scrolls: STARTER_SCROLLS, seed: 308,
  },
  '3-9': {
    title: '35층의 갈고리손', hero: 'protagonist',
    enemies: ['hook'], scrolls: STARTER_SCROLLS, seed: 309,
  },
  '3-10': {
    title: '계단의 개조병', hero: 'protagonist',
    enemies: ['husk', 'husk', 'husk'], scrolls: STARTER_SCROLLS, seed: 310,
  },
  '3-11': {
    title: '42층의 포모르', hero: 'protagonist',
    enemies: ['shell', 'screamer', 'mimic'], scrolls: STARTER_SCROLLS, seed: 311,
  },
  '3-12': {
    title: '45층의 개조병', hero: 'protagonist',
    enemies: ['brute', 'husk', 'brute'], scrolls: STARTER_SCROLLS, seed: 312,
  },
  '3-13': {
    title: '49층의 포모르', hero: 'protagonist',
    enemies: ['mimic', 'shell', 'crawler'], scrolls: STARTER_SCROLLS, seed: 313,
  },
  '3-14': {
    title: '연구소의 실험체', hero: 'protagonist',
    enemies: ['specimen', 'mud', 'specimen'], scrolls: STARTER_SCROLLS, seed: 314,
  },
  '3-15': {
    title: '깨진 우리의 실험체', hero: 'protagonist',
    enemies: ['specimen', 'shell', 'specimen'], scrolls: STARTER_SCROLLS, seed: 315,
  },
  '3-16': {
    title: '도망친 실험체', hero: 'protagonist',
    enemies: ['specimen', 'screamer', 'specimen'], scrolls: STARTER_SCROLLS, seed: 316,
    reinforce: [{ turn: 3, enemy: 'specimen' }],
  },
  '3-17': {
    title: '합쳐진 것', hero: 'protagonist',
    enemies: ['flesh'], scrolls: STARTER_SCROLLS, seed: 317,
  },
  '3-18': {
    title: '58층의 개조병', hero: 'protagonist',
    enemies: ['husk', 'brute', 'husk'], scrolls: STARTER_SCROLLS, seed: 318,
  },
  '3-19': {
    title: '62층의 개조병', hero: 'protagonist',
    enemies: ['brute', 'husk', 'brute'], scrolls: STARTER_SCROLLS, seed: 319,
  },
  '3-20': {
    title: '66층의 포모르', hero: 'protagonist',
    enemies: ['mimic', 'screamer', 'shell'], scrolls: STARTER_SCROLLS, seed: 320,
  },
  '3-21': {
    title: '70층의 개조병', hero: 'protagonist',
    enemies: ['husk', 'brute', 'husk'], scrolls: STARTER_SCROLLS, seed: 321,
    reinforce: [{ turn: 3, enemy: 'husk' }],
  },
  '3-22': {
    title: '카얼리온 최후의 경비대', hero: 'protagonist',
    enemies: ['cGuard', 'cGunner', 'cGuard'], scrolls: STARTER_SCROLLS, seed: 322,
  },
  '3-23': {
    title: '부단장실 앞의 개조병', hero: 'protagonist',
    enemies: ['brute', 'specimen', 'husk'], scrolls: STARTER_SCROLLS, seed: 323,
  },
  '3-24': {
    title: '부단장 터퀸 경', hero: 'protagonist',
    enemies: ['turquine'], scrolls: STARTER_SCROLLS, seed: 324,
  },
};

/**
 * The scroll deck for a battle: the player's deck (deck screen) when there is one, else the
 * encounter's. A guest fighter keeps the scripted deck. Companion cards are never forced in:
 * the people of the story do not fight as cards (design/game-brief.md, Companions).
 * @param {object} enc
 * @param {string[]} [playerDeck] scroll ids
 */
export function scrollDeckFor(enc, playerDeck) {
  return !enc.guest && playerDeck && playerDeck.length === BATTLE_RULES.deckScroll ? [...playerDeck] : [...enc.scrolls];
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
  return buildBattleOptions({
    hero: opt.heroId || enc.hero, scrolls: scrollDeckFor(enc, opt.deck),
    enemies: enc.enemies.map((id) => ({ id, ...scaledEnemy(ENEMIES[id], stageId, enc) })),
    seed: opt.seed ?? enc.seed ?? 1, noDeath: !!enc.noDeath, profile: opt.profile,
  });
}

/**
 * createBattle options from parts: used by story battles and by 탐색 and 단속 (src/data/modes.js).
 * @param {{hero:string, scrolls:string[], enemies:object[], seed?:number, noDeath?:boolean, profile?:object}} o
 *   enemies are full definitions with an id; profile as in buildEncounter
 */
export function buildBattleOptions(o) {
  const f = fighterFor(o.hero);
  const pr = !GUESTS[f.id] && o.profile;
  const st = pr ? pr.stats : f.stats;
  return {
    hero: {
      id: f.id, name: f.name, hp: st.hp, atk: st.atk, def: st.def,
      ultimate: pr ? pr.ultimate : f.soul.ultimate, soulHitMult: f.soul.hitMult || 1,
      sanityRes: (pr && st.sanityRes) || 0, soulMult: 1 + ((pr && st.soul) || 0) / 100,
      passives: (pr && pr.passives) || [],
    },
    skillDeck: pr ? pr.skills.flatMap((s) => Array(SKILL_COPIES).fill(s)) : buildSkillDeck(f),
    scrollDeck: o.scrolls.map(getScroll),
    enemies: o.enemies,
    seed: o.seed ?? 1,
    noDeath: !!o.noDeath,
  };
}

/**
 * Battle options for a party fight (the many-part raid boss): every member as buildBattleOptions
 * would make the hero, with its own 15-card skill deck; one shared scroll deck.
 * @param {{party:string[], profiles:Record<string,object>, scrolls:string[], enemies:object[], seed?:number, rules?:object}} o
 */
export function buildPartyOptions(o) {
  const party = o.party.map((id) => {
    const one = buildBattleOptions({ hero: id, profile: o.profiles[id], scrolls: [], enemies: [] });
    return { ...one.hero, skillDeck: one.skillDeck };
  });
  return {
    hero: party[0], party, skillDeck: [], scrollDeck: o.scrolls.map(getScroll),
    enemies: o.enemies, seed: o.seed ?? 1, rules: o.rules,
  };
}
