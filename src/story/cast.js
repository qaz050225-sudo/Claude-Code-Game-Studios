// Who appears on screen for each speaker name in the scenario.
// Playable characters come from the character data; the supporting cast is defined here.
import { CHARACTERS } from '../data/characters.js';

/** Supporting cast (not playable). Silhouette recipes and rim colours. */
export const SUPPORTING = {
  '나모': { title: '황혼 제1단속팀 단속 1조', color: '#6fb7d6', silhouette: { height: 84, build: 0.95, hair: 'neat', coat: 'jacket', acc: 'none' } },
  '가 팀장': { title: '황혼 제1단속팀 팀장', color: '#9a8f80', silhouette: { height: 90, build: 1.15, hair: 'messy', coat: 'longcoat', acc: 'cup' } },
  '나 조원': { title: '황혼 제1단속팀 단속 2조', color: '#c2a35a', silhouette: { height: 87, build: 1.1, hair: 'cap', coat: 'jacket', acc: 'none' } },
  '2조 조원': { title: '황혼 제1단속팀 단속 2조', color: '#8c8070', silhouette: { height: 85, build: 1.0, hair: 'short', coat: 'jacket', acc: 'baton' } },
  '차장': { title: '증기기관차 차장', color: '#a08a6a', silhouette: { height: 82, build: 1.2, hair: 'cap', coat: 'vest', acc: 'papers' } },
  '패거리 A': { title: '시장 패거리', color: '#a0443a', silhouette: { height: 88, build: 1.25, hair: 'bald', coat: 'vest', acc: 'bat' } },
  '패거리 B': { title: '시장 패거리', color: '#8a3a34', silhouette: { height: 83, build: 0.95, hair: 'spiky', coat: 'rags', acc: 'none' } },
  '패거리 C': { title: '골목 패거리', color: '#a0443a', silhouette: { height: 90, build: 1.3, hair: 'short', coat: 'vest', acc: 'bat' } },
  '소매치기 아이': { title: '시장 소매치기', color: '#b08a5a', silhouette: { height: 58, build: 0.75, hair: 'messy', coat: 'rags', acc: 'bag' } },
  '칼잡이': { title: '칼잡이 패거리 두목', color: '#a8463c', silhouette: { height: 88, build: 1.1, hair: 'spiky', coat: 'vest', acc: 'shortsword' } },
  '감독관': { title: '카얼리온 노역 감독관', color: '#b89a5a', silhouette: { height: 88, build: 1.0, hair: 'neat', coat: 'tailcoat', acc: 'cane' } },
  '도망친 노예': { title: '계약이 끝난 노예', color: '#8a8070', silhouette: { height: 80, build: 0.85, hair: 'messy', coat: 'rags', acc: 'none' } },
  '용병': { title: '카이어웬트 용병단', color: '#9a5a3a', silhouette: { height: 94, build: 1.35, hair: 'short', coat: 'armor', acc: 'sword' } },
  '주정뱅이': { title: '술집 손님', color: '#8a7a68', silhouette: { height: 82, build: 1.2, hair: 'bald', coat: 'vest', acc: 'cup' } },
  '루키우스 티베리우스': { title: '제3관문의 문지기', color: '#c8b07a', silhouette: { height: 98, build: 1.7, hair: 'bald', coat: 'armor', acc: 'none' } },
  '어반': { title: '카사르 원장 대리인', color: '#9a9aa6', silhouette: { height: 88, build: 0.95, hair: 'neat', coat: 'tailcoat', acc: 'papers' } },
  '현상금 사냥꾼': { title: '카멜롯 현상금 사냥꾼', color: '#a07a4a', silhouette: { height: 88, build: 1.1, hair: 'hood', coat: 'longcoat', acc: 'crossbow' } },
  '카얼리온 경비병': { title: '카얼리온 본부 경비대', color: '#8a7448', silhouette: { height: 90, build: 1.15, hair: 'cap', coat: 'armor', acc: 'spear' } },
  '터퀸 경': { title: '카얼리온 부단장', color: '#b04a3a', silhouette: { height: 96, build: 1.3, hair: 'short', coat: 'armor', acc: 'sword' } },
  '제2단속팀 조원': { title: '황혼 제2단속팀', color: '#8a8478', silhouette: { height: 85, build: 1.05, hair: 'cap', coat: 'jacket', acc: 'baton' } },
  '제4단속팀 조원': { title: '황혼 제4단속팀', color: '#7a8a7a', silhouette: { height: 83, build: 0.95, hair: 'short', coat: 'jacket', acc: 'none' } },
  '제5단속팀 조원': { title: '황혼 제5단속팀', color: '#8a7a8a', silhouette: { height: 87, build: 1.0, hair: 'messy', coat: 'jacket', acc: 'none' } },
  '카얼리온 처형병': { title: '카얼리온 처형대', color: '#7a3a34', silhouette: { height: 92, build: 1.2, hair: 'hood', coat: 'armor', acc: 'sword' } },
  '제3단속팀 조원': { title: '황혼 제3단속팀', color: '#7a8aa0', silhouette: { height: 86, build: 1.0, hair: 'short', coat: 'jacket', acc: 'baton' } },
  '다 팀장': { title: '황혼 제3단속팀 팀장', color: '#7aa0c8', silhouette: { height: 92, build: 1.05, hair: 'ponytail', coat: 'longcoat', acc: 'baton' } },
  '카라도스 경': { title: '카얼리온 정문의 문지기', color: '#9aa0a8', silhouette: { height: 100, build: 1.7, hair: 'bald', coat: 'armor', acc: 'none' } },
  '국밥집 주인': { title: '시장 국밥집', color: '#a8906a', silhouette: { height: 80, build: 1.15, hair: 'cap', coat: 'overalls', acc: 'none' } },
};

/** Speaker names for the player character: '당신' until Merlin names him, then '아서'. */
export const HERO_NAMES = new Set(['당신', '아서']);

/** True when a scenario speaker is the player character. */
export const isHero = (name) => HERO_NAMES.has(name);

/** Speakers never drawn on stage (first person, or a voice behind a door). */
export const OFFSTAGE = new Set([...HERO_NAMES, '???']);

/**
 * Finds how a speaker looks.
 * @param {string} name speaker name as written in the scenario
 * @returns {{key:string, name:string, title:string, color:string, silhouette:object}|null}
 */
export function castFor(name) {
  if (!name || OFFSTAGE.has(name)) return null;
  const c = CHARACTERS.find((x) => x.name === name);
  if (c) return { key: c.id, name: c.name, title: c.title, color: c.color, silhouette: c.silhouette };
  const s = SUPPORTING[name];
  if (s) return { key: name, name, ...s };
  return { key: name, name, title: '', color: '#6d6873', silhouette: { height: 84, build: 1, hair: 'short', coat: 'jacket', acc: 'none' } };
}
