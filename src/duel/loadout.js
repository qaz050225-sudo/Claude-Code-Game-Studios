// A champion's duel loadout from the save: which combo its gear turns on (design/gdd/duel.md 3.6,
// duel-champions.md), the 40-card deck it brings and the rules that deck must meet (duel.md 3.2).
import { DEFS } from './cards.js';
import './cards-more.js';
import { CHAMPS, COMBO_KEYS } from './champions.js';
import { DUEL_TUNE } from './config.js';
import { SETS } from '../data/equipment.js';
import { getCharacter } from '../data/characters.js';

const tune = (k) => DUEL_TUNE[k].value;
const isAlly = (d) => d.kind === 'ally';
/** Slots of each set combo. γ is per champion, read from its piece names in the doc. */
const SLOT_A = ['head', 'top', 'bottom'];
const SLOT_B = ['ring', 'shoes', 'weapon'];
const GAMMA = {
  protagonist: ['인식표 목걸이', '가죽 장갑', '단속모', '서약 반지', '단속봉'],
  merlin: ['별사슬 목걸이', '비단 장갑', '무대 베일', '계약의 반지', '굽 높은 부츠'],
  rowena: ['압력계 목걸이', '절연 장갑', '보안경', '기술자 작업복', '마도 철포'],
  lancelot: ['쇠고리 목걸이', '너클 건틀릿', '철모', '누빈 갑옷', '강철 장화'],
  tilda: ['끊어진 족쇄 목걸이', '사슬 감은 장갑', '낡은 두건', '해진 바지', '사슬 낫'],
  gawain: ['성공회 묵주', '기도 장갑', '태양관', '흰 성의', '순례자 신발'],
  gareth: ['존경의 휘장', '낡은 장갑', '깃털 모자', '견습 기사복', '형님의 반지'],
  galahad: ['잔 모양 펜던트', '순백 건틀릿', '은빛 투구', '순례자 갑옷', '은 장화'],
  bas: ['탑 문장 목걸이', '흰 장갑', '감찰관 모자', '감찰관 정장', '인장 반지'],
  mordred: ['가시 목걸이', '철사 장갑', '그림자 두건', '그림자 망토', '소음 신발'],
};
/** 일반 조합 slots per champion (duel-champions.md 일반 조합 table). */
const GENERAL = {
  protagonist: ['head', 'shoes', 'weapon'], merlin: ['necklace', 'ring', 'weapon'], rowena: ['head', 'gloves', 'weapon'],
  lancelot: ['top', 'bottom', 'weapon'], tilda: ['gloves', 'shoes', 'weapon'], gawain: ['top', 'necklace', 'weapon'],
  gareth: ['head', 'bottom', 'weapon'], galahad: ['necklace', 'top', 'weapon'], bas: ['ring', 'gloves', 'weapon'], mordred: ['bottom', 'shoes', 'weapon'],
};

/**
 * The slots each combo of a champion needs, with the item id that fills each (null for 일반:
 * any general item in that slot).
 * @returns {Record<'a'|'b'|'g'|'n', {slot:string, item:string|null}[]>}
 */
export function comboSlots(champId) {
  const set = SETS.find((s) => s.owner === champId);
  const bySlot = (slot) => ({ slot, item: set ? `${set.id}_${slot}` : null });
  const g = (GAMMA[champId] || []).map((name) => { const it = set && set.items.find((i) => i.name === name); return it ? { slot: it.slot, item: it.id } : null; }).filter(Boolean);
  return { a: SLOT_A.map(bySlot), b: SLOT_B.map(bySlot), g, n: (GENERAL[champId] || []).map((slot) => ({ slot, item: null })) };
}
const filled = (eq, need) => need.length > 0 && need.every(({ slot, item }) => (item ? eq[slot] === item : typeof eq[slot] === 'string' && eq[slot].startsWith('g_')));

/** Every combo the equipped items complete (the gear screen allows only one at a time). */
export function combosOn(champId, eq) {
  const need = comboSlots(champId);
  return COMBO_KEYS.filter((k) => filled(eq || {}, need[k]));
}
/** The one combo in effect: γ before α before β before 일반, or null for the base kit. */
export function comboOf(champId, eq) {
  const on = combosOn(champId, eq);
  return ['g', 'a', 'b', 'n'].find((k) => on.includes(k)) || null;
}
/**
 * Whether putting item into slot would complete a second combo while another stays on.
 * @returns {string|null} the name of the combo that would clash, or null when it is fine
 */
export function comboClash(champId, eq, slot, itemId) {
  const before = combosOn(champId, eq);
  const after = combosOn(champId, { ...eq, [slot]: itemId });
  if (after.length < 2) return null;
  const champ = CHAMPS[champId];
  const keep = before.find((k) => after.includes(k)) || after[0];
  return champ ? champ.combos[keep].name : keep;
}

/** The champion's kit with a combo applied: hp, passive text, P hooks, five skills, rule. */
export function kitOf(champId, combo) {
  const ch = CHAMPS[champId] || CHAMPS.protagonist;
  const cb = combo && ch.combos[combo];
  const skills = cb && cb.skills ? cb.skills.slice() : ch.skills.map((id) => (cb && cb.swap[id]) || id); // a combo may bring its own list (copies count)
  return { champ: ch, combo: cb || null, comboKey: cb ? combo : null, hp: cb ? cb.hp : ch.hp, passive: cb ? cb.passive : ch.passive,
    P: cb ? cb.P : ch.P, skills, rule: cb ? cb.rule : `동료 최대 ${tune('deck_allies_max')}장` };
}

/** Cards a champion may put in its deck: its tribes' allies, neutral and class scrolls. */
export function cardPool(champId) {
  const ch = CHAMPS[champId] || CHAMPS.protagonist;
  return Object.values(DEFS).filter((d) => !d.token && !d.fused && (
    (isAlly(d) && ch.tribes.includes(d.tribe) && (!d.cls || d.cls === ch.cls)) || (d.kind === 'scroll' && (d.cls === '중립' || d.cls === ch.cls))) &&
    !(d.set !== 'v2' && (d.tribe === '중립' || d.cls === '중립'))).map((d) => d.id); // the user's neutral set replaced the old neutral cards
}
const copiesOf = (cb, d) => Math.max(tune('deck_copies'), (cb && cb.copies && cb.copies(d)) || 0);
const alliesCap = (cb) => (cb && cb.alliesMax) || tune('deck_allies_max');

/**
 * Problems with a deck for a champion and combo (empty when the deck can be used).
 * @param {string[]} ids the 40 normal cards (skills are added by the duel)
 * @returns {string[]}
 */
export function deckProblems(champId, combo, ids) {
  const k = kitOf(champId, combo), out = [], pool = new Set(cardPool(champId));
  if (ids.length !== tune('deck_size')) out.push(`카드 ${ids.length}/${tune('deck_size')}장`);
  const allies = ids.filter((id) => isAlly(DEFS[id])).length;
  if (allies > alliesCap(k.combo)) out.push(`동료 ${allies}/${alliesCap(k.combo)}장`);
  const n = {};
  for (const id of ids) n[id] = (n[id] || 0) + 1;
  for (const [id, c] of Object.entries(n)) {
    if (!DEFS[id] || !pool.has(id)) out.push(`${DEFS[id] ? DEFS[id].name : id}: 이 챔피언은 넣을 수 없음`);
    else if (c > copiesOf(k.combo, DEFS[id])) out.push(`${DEFS[id].name} ${c}장 (최대 ${copiesOf(k.combo, DEFS[id])}장)`);
  }
  const rule = k.combo && k.combo.check && k.combo.check(ids);
  if (rule) out.push(rule);
  return out;
}

/** A playable 40-card deck built from the pool, leaning to what the combo wants. */
export function defaultDeck(champId, combo) {
  const k = kitOf(champId, combo), focus = (k.combo ? k.combo.focus : k.champ.focus) || (() => 0);
  const score = (d) => focus(d) + (d.kws && d.kws.length ? 0.5 : 0) - Math.abs(d.cost - 3) * 0.15 + (d.cost <= 3 ? 0.3 : 0);
  const pool = cardPool(champId).map((id) => DEFS[id]).filter((d) => focus(d) > -50).sort((p, q) => score(q) - score(p) || p.cost - q.cost || (p.id < q.id ? -1 : 1));
  const out = [], cap = alliesCap(k.combo), lim = k.combo && k.combo.cap;
  const fits = (d) => !lim || !lim.f(d) || out.filter((id) => lim.f(DEFS[id])).length < lim.n;
  // a mana curve: allies first up to the cap (two copies, three for what the combo wants), then scrolls
  const allyTarget = k.combo && k.combo.aggro ? cap : Math.min(cap, Math.max(10, Math.round(cap * 0.85)));
  const wantOf = (d) => Math.min(copiesOf(k.combo, d), (k.combo && k.combo.want && k.combo.want(d)) || (focus(d) > 0 ? 3 : 2)); // a combo may ask for fewer copies to keep a curve
  for (const d of pool.filter(isAlly)) {
    const want = wantOf(d);
    for (let i = 0; i < want && out.filter((id) => isAlly(DEFS[id])).length < allyTarget && fits(d); i++) out.push(d.id);
  }
  for (const d of pool.filter((x) => x.kind === 'scroll')) {
    const want = Math.min(copiesOf(k.combo, d), focus(d) > 0 ? 3 : 2);
    for (let i = 0; i < want && out.length < tune('deck_size') && fits(d); i++) out.push(d.id);
  }
  for (const d of pool) { // top up with third copies if still short
    while (out.length < tune('deck_size') && out.filter((id) => id === d.id).length < copiesOf(k.combo, d) && fits(d) && (!isAlly(d) || out.filter((id) => isAlly(DEFS[id])).length < cap)) out.push(d.id);
  }
  return out.slice(0, tune('deck_size'));
}

/** The deck saved for a champion and combo, or the default one when none is saved or it breaks the rules. */
export function deckFor(save, champId, combo) {
  const saved = save && save.duel && save.duel.decks && save.duel.decks[champId] && save.duel.decks[champId][combo || 'base'];
  if (saved && !deckProblems(champId, combo, saved).length) return saved.slice();
  return defaultDeck(champId, combo);
}
/** Saves a deck for a champion and combo. */
export function saveDeck(save, champId, combo, ids) {
  save.duel = save.duel || {};
  save.duel.decks = save.duel.decks || {};
  (save.duel.decks[champId] = save.duel.decks[champId] || {})[combo || 'base'] = ids.slice();
}

/**
 * The duel side for a character: what startGame reads for 'me'.
 * @param {object} save
 * @param {string} charId a champion id; a guest (나모) borrows 아서's kit with its own look
 * @param {Record<string,string>} eq equipped items by slot
 */
export function sideFor(save, charId, eq) {
  const champId = CHAMPS[charId] ? charId : 'protagonist';
  const combo = CHAMPS[charId] ? comboOf(champId, eq) : null;
  const k = kitOf(champId, combo);
  const ch = getCharacter(charId) || {};
  const deck = [...deckFor(save, champId, combo), ...k.skills];
  return {
    name: ch.name || k.champ.name, hp: k.hp, deck, skills: k.skills, P: k.P,
    look: { sil: ch.silhouette, color: ch.color },
    info: { title: `${ch.name || k.champ.name} — ${k.combo ? `${k.combo.name} (${k.combo.sub})` : `${k.champ.cls} · 조합 없음`}`, passive: k.passive, rule: k.rule },
    champId, combo,
  };
}
