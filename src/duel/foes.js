// Turns the old battle's enemy groups (story encounters, 탐색 rounds, 단속 bosses) into a duel
// opponent: the toughest enemy becomes the foe champion, every enemy becomes a tribe-'적' ally
// card, and the rest of the deck comes from the duel pool. Rates are DUEL_TUNE's foe_* knobs.
import { E, DEFS, ally, skill } from './cards.js';
import './cards-more.js';
import { DUEL_TUNE } from './config.js';

const tune = (k) => DUEL_TUNE[k].value;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- generic foe skills (터퀸 경 keeps his own t_* skills from cards.js) ----------------------
skill('f_strike', '일격', 1, '적 동료나 적 챔피언 하나에게 2 피해', 'enemyAny', (c) => E.hit(c.t, 2), { text: '3 피해', play: (c) => E.hit(c.t, 3) });
DEFS.f_strike.dmg = 2;
skill('f_rally', '호령', 2, '내 동료 전체 +1/+0', null, (c) => E.allies(c.s).forEach((o) => E.buff(o, 1, 0)),
  { text: '내 동료 전체 +1/+1', play: (c) => E.allies(c.s).forEach((o) => E.buff(o, 1, 1)) });
DEFS.f_rally.ai = (s) => s.field.length >= 2;
skill('f_guard', '버티기', 2, '내 챔피언 체력 +4', null, (c) => E.healChamp(c.s, 4), { text: '내 챔피언 체력 +6', play: (c) => E.healChamp(c.s, 6) });
DEFS.f_guard.ai = (s) => s.champ.hp <= s.champ.max - 4;
skill('f_call', '부르기', 3, '부하 하나를 소환', null, (c) => c.s.minion && E.summon(c.s, c.s.minion),
  { text: '부하 둘을 소환', play: (c) => { if (c.s.minion) { E.summon(c.s, c.s.minion); E.summon(c.s, c.s.minion); } } });
skill('f_crush', '짓누르기', 4, '적 동료 하나 4 피해', 'enemyAlly', (c) => E.hit(c.t, 4), { text: '적 동료 하나 6 피해', play: (c) => E.hit(c.t, 6) });
DEFS.f_crush.dmg = 4;
const FOE_SKILLS = ['f_strike', 'f_rally', 'f_guard', 'f_call', 'f_crush'];
const TURQUINE_SKILLS = ['t_spear', 't_writ', 't_march', 't_mail', 't_assault'];
// 터퀸 경's own deck from the prototype (prototypes/duel/cards.js)
const TURQUINE_DECK = [['peter', 2], ['loren', 2], ['luka', 2], ['hain', 2], ['eller', 2], ['os', 1], ['sela', 2], ['nora', 1], ['derek', 1], ['born', 1], ['bartol', 1], ['percy', 1], ['glen', 1], ['baros', 1],
  ['shields', 2], ['rank', 2], ['horn', 2], ['banner', 2], ['gauntlet', 2], ['ember', 3], ['molten', 2], ['bandage', 2], ['note', 2], ['chain', 1]];
const NEUTRAL_SCROLLS = [['ember', 3], ['nail', 2], ['molten', 2], ['bandage', 2], ['note', 2], ['smoke', 1], ['chain', 1], ['coin', 1], ['resolve', 2], ['painkiller', 1], ['memo', 1]];

/** A personality read from an enemy's attack pattern. */
function personality(def) {
  const p = def.pattern || [];
  if (p.some((a) => a.guard)) return '낯가림';
  if (p.some((a) => (a.hits || 1) > 1)) return '도전';
  if (p.some((a) => a.status && a.status.target === 'self')) return '꼼꼼함';
  if (!p.some((a) => a.dmg)) return '차분함';
  return def.human ? '급함' : '평범함';
}
/** The ally card for one enemy (registered once per enemy id), from its unscaled numbers. */
export function foeCard(id, def) {
  const cid = `foe_${id}`;
  if (DEFS[cid]) return cid;
  const hit = Math.max(0, ...(def.pattern || []).map((a) => (a.dmg || 0) * (a.hits || 1)));
  const atk = clamp(Math.round(hit / tune('foe_atk_div')), 1, 8);
  const hp = clamp(Math.round(def.hp / tune('foe_unit_hp_div')), 1, 9);
  ally(cid, def.name, '적', clamp(Math.round((atk + hp - 1) / 2), 1, 8), atk, hp, personality(def), '', { figOf: id, look: { sil: def.silhouette, color: def.color }, foe: true });
  return cid;
}

/** Ally cards the foe fills its deck with, strongest allowed by the stage. */
function fillerAllies(maxCost, n, seed) {
  const pool = Object.values(DEFS).filter((d) => d.kind === 'ally' && !d.token && !d.fused && !d.foe && d.cost <= maxCost && ['중립', '검사', '기사', '격투가', '도적'].includes(d.tribe));
  pool.sort((p, q) => ((p.id.length * 31 + seed) % 7) - ((q.id.length * 31 + seed) % 7) || q.cost - p.cost || (p.id < q.id ? -1 : 1));
  const out = [];
  for (let i = 0; out.length < n && pool.length; i++) out.push(pool[i % pool.length].id);
  return out;
}
const expand = (list) => list.flatMap(([id, n]) => Array(n).fill(id));

/**
 * The foe side for a group of enemies (full, scaled definitions with ids, as the old battle took).
 * @param {object[]} enemies
 * @param {{act?:number, boss?:boolean, seed?:number}} [o]
 */
export function foeSide(enemies, o = {}) {
  const list = enemies.filter(Boolean);
  const leader = list.slice().sort((p, q) => q.hp - p.hp)[0];
  const total = list.reduce((n, e) => n + e.hp + (e.phase2 ? e.phase2.hp : 0), 0);
  const hp = clamp(Math.round(tune('foe_hp_min') + tune('foe_hp_log') * Math.log2(Math.max(1, total / tune('foe_hp_ref')))), tune('foe_hp_min'), tune('foe_hp_max'));
  // shortcut: one flat cut for every boss; per-boss tuning if one stands out
  const champHp = o.boss ? Math.max(tune('foe_hp_min'), hp - tune('foe_boss_hp_cut')) : hp;
  const name = leader.name;
  const look = { sil: leader.silhouette, color: leader.color };
  if (leader.id === 'turquine') {
    return { name, hp, deck: [...expand(TURQUINE_DECK), ...TURQUINE_SKILLS], skills: TURQUINE_SKILLS, look,
      P: { turnStart: (s) => { if (s.field.length) { const a = s.field[Math.floor(E.rng() * s.field.length)]; a.atk += 1; E.float(a, '명령서 +1', '#e3c26b'); } } },
      info: { title: `${name} — ${leader.title || '적'}`, passive: '명령서: 내 턴 시작에 내 동료 하나 +1/+0', rule: '' } };
  }
  const cards = list.map((e) => foeCard(e.id, e));
  const minors = list.filter((e) => e !== leader).map((e) => `foe_${e.id}`);
  const act = o.act || 0;
  const maxCost = act <= 0 ? 3 : act === 1 ? 5 : 8;
  const own = cards.flatMap((id) => Array(3).fill(id));
  const fill = fillerAllies(maxCost, Math.max(0, tune('foe_deck_allies') - own.length), o.seed || 1);
  const pool = expand(NEUTRAL_SCROLLS), need = tune('deck_size') - own.length - fill.length;
  const scrolls = Array.from({ length: Math.max(0, need) }, (_, i) => pool[i % pool.length]);
  const side = {
    name, hp: champHp, deck: [...own, ...fill, ...scrolls, ...FOE_SKILLS], skills: FOE_SKILLS, look,
    P: o.boss ? { turnStart: (s) => { s.bossTick = (s.bossTick || 0) + 1; const a = s.field[0]; if (a && s.bossTick % 2 === 0) { a.atk += 1; E.float(a, '+1공', '#e3c26b'); } }, duelStart: (s) => { s.minion = minors[0] || cards[0]; } }
      : { duelStart: (s) => { s.minion = minors[0] || cards[0]; } },
    info: { title: `${name} — ${leader.title || '적'}`, passive: o.boss ? '우두머리: 두 턴마다 턴 시작에 맨 앞 동료 +1/+0' : '패시브 없음', rule: '' },
  };
  return side;
}
