// Which scroll cards the player owns, and what makes a legal scroll deck.
// Owned = the starter cards + the cards each cleared stage hands out. A deck is exactly 20 owned
// scroll ids with at most 2 copies of any one card. Values are provisional.
import { SCROLLS } from './scrolls.js';
import { STARTER_SCROLLS } from './encounters.js';

/** Deck size and per-card copy limit. */
export const DECK_RULES = { size: 20, maxCopies: 2 };

const byName = (names) => names.map((n) => {
  const c = SCROLLS.find((s) => s.name === n);
  if (!c) throw new Error(`no scroll named ${n}`);
  return c.id;
});

/** Scroll cards handed out the first time each stage is cleared. */
export const STAGE_REWARDS = {
  '0-1': byName(['단속원 배지', '따뜻한 동전', '굴뚝 연기']),
  '0-2': byName(['위험수당', '우편 배달부 피아', '기적 소리']),
  '0-3': byName(['굴뚝 청소부 티비', '골목의 칼', '잔돈']),
  '0-4': byName(['녹슨 족쇄', '폐광 광부 도안', '투지']),
  '0-5': byName(['침식 표본', '성공회 성수', '수은 화살']),
  '0-6': byName(['등대지기 엘린', '묵직한 위로', '강철 외투']),
  '0-7': byName(['견습 수사 노아', '거리 악사 세렌', '새벽 교대']),
  '1-1': byName(['기사의 서약', '혼향 공명', '정보상']),
  '1-2': byName(['지하 지도', '기관사 로스', '약초 연고']),
  '1-3': byName(['연기 장막', '집중', '번개 선로']),
  '1-4': byName(['강철 창', '무쇠 의지', '진통제']),
  '1-5': byName(['아발론의 속삭임', '야간 진료소', '가속 태엽']),
  '1-6': byName(['전신 기사 이비', '숨 고르기', '기송관']),
  '1-7': byName(['공포의 소문', '분노', '증기 폭발']),
  '1-8': byName(['기절 가스', '마력 회로', '응급 수혈']),
  '1-9': byName(['사냥꾼 카델', '붉은 시장', '비상 계획']),
  '1-10': byName(['18년의 벽', '하이에나의 각오', '공장의 비명']),
  '1-11': byName(['정오의 태양', '오늘 밤을 버틴 자', '철야 근무']),
  '1-12': byName(['검은 연기', '마력 철로', '재생의 증기']),
  '1-13': byName(['사슬 감옥', '처형인의 종', '도시의 맥박']),
  '1-14': byName(['무너진 담장', '살 수 있는 도시', '화염병']),
  '1-15': byName(['원탁의 맹세', '성배의 조각', '포모르의 입김']),
  '2-1': byName(['피의 계산서']),
  '2-3': byName(['철마의 숨결']),
  '2-4': byName(['화약고']),
  '2-5': byName(['선도']),
  '2-6': byName(['겨울 굴뚝']),
  '2-7': byName(['약초꾼 오나']),
  '2-8': byName(['검은 비']),
  '2-9': byName(['대장장이 오웬']),
  '2-10': byName(['용광로 심장']),
  '2-11': byName(['척결 칙령']),
  '2-12': byName(['은퇴한 결투사 이드리스']),
  '2-13': byName(['화약 장인 바스']),
  '2-14': byName(['원탁 소집']),
  '2-15': byName(['내일 아침']),
  '2-16': byName(['포식의 기억']),
  '2-17': byName(['시계공 테스']),
  '2-18': byName(['혁명의 불꽃']),
  '2-20': byName(['녹슨 방랑 기사 에반']),
  '2-21': byName(['해방의 날']),
};

/**
 * Owned scroll ids, in catalogue order.
 * @param {{progress:{cleared:Record<string,boolean>}}} save
 * @returns {string[]}
 */
export function ownedScrolls(save) {
  const owned = new Set(STARTER_SCROLLS);
  const cleared = (save && save.progress && save.progress.cleared) || {};
  for (const [stage, ids] of Object.entries(STAGE_REWARDS)) if (cleared[stage]) ids.forEach((id) => owned.add(id));
  return SCROLLS.filter((c) => owned.has(c.id)).map((c) => c.id);
}

/** Copies of each id in a deck. */
export function countCopies(deck) {
  const n = {};
  for (const id of deck) n[id] = (n[id] || 0) + 1;
  return n;
}

/**
 * Checks a scroll deck.
 * @param {string[]} deck
 * @param {string[]} owned
 * @returns {{ok:boolean, reason:string}}
 */
export function validateDeck(deck, owned) {
  if (!Array.isArray(deck)) return { ok: false, reason: '덱이 없어요' };
  const have = new Set(owned);
  const n = countCopies(deck);
  for (const id of Object.keys(n)) {
    if (!have.has(id)) return { ok: false, reason: '가지고 있지 않은 카드가 있어요' };
    if (n[id] > DECK_RULES.maxCopies) return { ok: false, reason: `같은 카드는 ${DECK_RULES.maxCopies}장까지예요` };
  }
  if (deck.length !== DECK_RULES.size) return { ok: false, reason: `${DECK_RULES.size}장을 맞춰 주세요 (${deck.length}/${DECK_RULES.size})` };
  return { ok: true, reason: '' };
}

/** The deck the player fights with: their saved deck if it is still legal, else the starter. */
export function activeDeck(save) {
  const owned = ownedScrolls(save);
  let d = save && save.deck;
  // a deck saved when decks were 15 keeps its cards and is topped up from the starter, then owned cards
  if (Array.isArray(d) && d.length < DECK_RULES.size) d = topUp(d, owned);
  return d && validateDeck(d, owned).ok ? d.slice() : STARTER_SCROLLS.slice();
}

/** Fills a short deck to DECK_RULES.size with starter cards, then any owned card, within the copy limit. */
export function topUp(deck, owned) {
  const out = deck.slice();
  const n = countCopies(out);
  for (const id of [...STARTER_SCROLLS, ...owned, ...owned]) {
    if (out.length >= DECK_RULES.size) break;
    if (!owned.includes(id) || (n[id] || 0) >= DECK_RULES.maxCopies) continue;
    out.push(id); n[id] = (n[id] || 0) + 1;
  }
  return out;
}
