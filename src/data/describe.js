// Writes the Korean rules text of a card from its effect list, so the text the player
// reads and the numbers the battle uses can never disagree.
//
// Effect shapes (all optional fields shown):
//   {t:'dmg', v, target:'enemy'|'all'|'random', hits, pierce, if, bonus, scale:{status, per, on:'self'|'target'} | {debuffKinds, per} | {lostHpPct} | {scrollsUsed, per}}
//   {t:'status', s, v, target:'enemy'|'all'|'self'}  {t:'mind', v, target:'enemy'|'all'} (사람인 적의 정신력)
//   {t:'heal', v} {t:'healFull'} {t:'sanity', v} {t:'cleanse', s?} {t:'selfDmg', v}
//   {t:'draw', kind:'skill'|'scroll', v} {t:'will', v} {t:'willNext', v} {t:'soul', v}
//   {t:'summon', ally}  {t:'turret', turns, each:[effects]}
//   companion skills only: {t:'mend', v} (heal every companion) {t:'taunt'}
// Conditions (`if`): 'sanityBelow50' | 'scrollThisTurn' | 'targetManifest' | 'targetDebuffed' | 'hpBelow50' | 'guardUp'
import { STATUSES, BATTLE_RULES } from './statuses.js';
import { enhancedEffects } from './allies.js';

const TARGET = { enemy: '', all: '모든 적에게 ', random: '무작위 적에게 ' };
const COND = {
  sanityBelow50: '정신력 50 미만이면',
  scrollThisTurn: '이번 턴 스크롤을 썼다면',
  targetManifest: '대상이 발현 중이면',
  targetDebuffed: '대상에게 디버프가 있으면',
  hpBelow50: '체력 50% 이하이면',
  guardUp: '방어막이 있으면',
};

function statusName(s) {
  return STATUSES[s] ? STATUSES[s].name : s;
}

function describeDmg(e) {
  const who = TARGET[e.target || 'enemy'] ?? '';
  let amount;
  if (e.scale && e.scale.status) {
    const src = e.scale.on === 'target' ? '대상의 ' : '';
    amount = `${e.v ? `${e.v} + ` : ''}${src}${statusName(e.scale.status)} × ${e.scale.per}`;
  } else if (e.scale && e.scale.debuffKinds) {
    amount = `${e.v ? `${e.v} + ` : ''}대상의 디버프 종류 수 × ${e.scale.per}`;
  } else if (e.scale && e.scale.lostHpPct) {
    amount = `잃은 체력의 ${Math.round(e.scale.lostHpPct * 100)}%`;
  } else if (e.scale && e.scale.scrollsUsed) {
    amount = `${e.v} + 이번 전투에서 쓴 스크롤 수 × ${e.scale.per}`;
  } else {
    amount = `${e.v}`;
  }
  let s = `${who}피해 ${amount}${e.hits > 1 ? ` × ${e.hits}` : ''}`;
  if (e.pierce) s += ' (방어막 무시)';
  if (e.if && e.bonus) s += `. ${COND[e.if]} 피해 +${e.bonus}`;
  return s;
}

function describeStatus(e) {
  const n = statusName(e.s);
  if (e.target === 'self') return `자신에게 ${n} ${e.v}`;
  if (e.target === 'all') return `모든 적에게 ${n} ${e.v}`;
  return `${n} ${e.v} 부여`;
}

/**
 * Describes one effect in Korean.
 * @param {object} e effect
 * @returns {string}
 */
export function describeEffect(e) {
  switch (e.t) {
    case 'dmg': return describeDmg(e);
    case 'status': return describeStatus(e);
    case 'mind': return `${e.target === 'all' ? '모든 적의 ' : ''}정신력 ${e.v} 감소 (사람만)`;
    case 'heal': return `체력 ${e.v} 회복`;
    case 'healFull': return '체력 전부 회복';
    case 'sanity': return e.v >= 0 ? `정신력 ${e.v} 회복` : `정신력 ${-e.v} 감소`;
    case 'cleanse': return e.s ? `자신의 ${statusName(e.s)} 해제` : '자신의 디버프 모두 해제';
    case 'selfDmg': return `체력 ${e.v} 잃음`;
    case 'draw': return `${e.kind === 'skill' ? '스킬' : '스크롤'} ${e.v}장 드로우`;
    case 'will': return `의지 ${e.v} 회복`;
    case 'willNext': return `다음 턴 의지 +${e.v}`;
    case 'soul': return `혼향 ${e.v} 충전`;
    case 'summon': return `동료 소환 · 체력 ${e.ally.hp} · ${BATTLE_RULES.allyTurns}턴 동안 함께 싸움`;
    case 'mend': return `동료 모두 체력 ${e.v} 회복`;
    case 'taunt': return '다음 적 차례 동안 모든 공격을 대신 받음';
    case 'turret': return `설치 ${e.turns}턴: 매 턴 ${describeEffects(e.each)}`;
    default: return '';
  }
}

/**
 * Describes an effect list, joined with ", ".
 * @param {object[]} effects
 * @returns {string}
 */
export function describeEffects(effects) {
  return effects.map(describeEffect).filter(Boolean).join(', ');
}

/** 은 or 는 after a Korean word. */
function topic(word) {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c < 11172 && c % 28 ? '은' : '는';
}

/** One companion skill's text: 'self' and the healing go to the fielded character. */
function describeAllyEffects(list) {
  return describeEffects(list)
    .replace(/자신에게 /g, '캐릭터에게 ')
    .replace(/(^|, )체력 (\d+) 회복/g, '$1캐릭터 체력 $2 회복')
    .replace(/(^|, )정신력 (\d+) 회복/g, '$1캐릭터 정신력 $2 회복')
    .replace('자신의 디버프 모두 해제', '캐릭터의 디버프 모두 해제');
}

/**
 * The lines that explain a companion card: its three skills in the order it uses them and
 * the enhanced last turn.
 * @param {{skills:{name:string, fx:object[], up?:object[]}[]}} ally
 * @returns {string[]}
 */
export function allySkillLines(ally) {
  const n = BATTLE_RULES.allyTurns;
  const lines = ally.skills.map((sk, i) => `${'①②③'[i]} ${sk.name} — ${describeAllyEffects(sk.fx)}`);
  const order = Array.from({ length: n }, (_, k) => (k % 3) + 1).join('→');
  const last = ally.skills[(n - 1) % 3];
  lines.push(`턴 종료 시 적보다 먼저 ${order} 순서로 쓴다. ${n}턴째 ${last.name}${topic(last.name)} 강화: ${describeAllyEffects(enhancedEffects(last, BATTLE_RULES))}`);
  return lines;
}

/**
 * One line per buff, debuff or status a card uses (companions and turrets included), for the
 * glossary under the rules text: "환멸 — 1스택당 …".
 * @param {object[]} effects
 * @returns {string[]}
 */
export function statusGlossary(effects) {
  const seen = new Set();
  const walk = (list) => {
    for (const e of list || []) {
      if (e.t === 'status' && e.s !== 'guard') seen.add(e.s);
      if (e.t === 'mind') seen.add('mind');
      if (e.each) walk(e.each);
      if (e.ally) e.ally.skills.forEach((sk) => walk(sk.fx));
      if (e.scale && e.scale.status) seen.add(e.scale.status);
    }
  };
  walk(effects);
  const summon = (effects || []).find((e) => e.t === 'summon');
  return [...(summon ? allySkillLines(summon.ally) : []), ...[...seen].map((s) => (s === 'mind'
    ? '정신력 — 사람인 적만 가진다(최대 50). 70% 이하가 되면 다음 행동을 못 하고 받는 피해 10% 증가, 그다음 행동에 다시 찬다.'
    : STATUSES[s] ? `${STATUSES[s].name} — ${STATUSES[s].desc}` : '')).filter(Boolean)];
}
