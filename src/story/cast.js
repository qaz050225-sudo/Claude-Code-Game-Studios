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
};

/** Speakers never drawn on stage (first person, or a voice behind a door). */
export const OFFSTAGE = new Set(['주인공', '???']);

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
