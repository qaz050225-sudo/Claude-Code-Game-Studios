// Battle: the card battle screen. Rules live in src/battle/engine.js; this file draws the
// state, turns clicks into engine calls and animates what the engine records in `events`.
//
// Layout (640×360), after the reference the player sent (design/game-brief.md, Look):
//   top bar      fighter, ♥ HP, stage and turn, 포기
//   stage        layered street (src/art/battle-stage.js); every fighter is a silhouette:
//                the hero on the left, enemies on the right with HP and statuses under the feet
//   bottom left  will orb (ring = 혼향), skill and scroll draw piles
//   bottom       the hand as a fan: skill cards, a dividing line, scroll cards, then the red
//                필살 card when 혼향 is full
//   bottom right 턴 종료 and the discard pile
// Effects are pixelfx (src/battle/fx.js); sounds are pixelcore synth recipes (src/engine/sound.js).
// Portrait illustrations are never used here: they belong to dialogue only.
import { PAL } from '../art/palette.js';
import { createBattleStage, FLOOR_Y } from '../art/battle-stage.js';
import { drawSilhouette } from '../art/silhouettes.js';
import { Button, panel, text, wrap, measure } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';
import { STATUSES, BATTLE_RULES } from '../data/statuses.js';
import { describeEffects } from '../data/describe.js';
import { CATEGORY } from '../data/scrolls.js';
import { ENCOUNTERS, ENEMIES, buildEncounter, fighterFor } from '../data/encounters.js';
import { createBattleFx, STATUS_FX } from '../battle/fx.js';
import {
  createBattle, playCard, playUltimate, endTurn, stepEnemy, canPlay, cardCost, needsTarget,
  aliveEnemies, isShaken, enemyHitDamage, addEnemy,
} from '../battle/engine.js';

/** Fighters are drawn at one art pixel per logical pixel, the same scale as the effects. */
const SCALE = 1;
/** Where the fighters stand, laid out from the screen width (layoutStage). */
let HERO_X = 160;
const ENEMY_GAP = 76;
const ENEMY_OFFSETS = { 1: [0], 2: [-0.5, 0.5], 3: [-1, 0, 1], 4: [-1.5, -0.5, 0.5, 1.5] };
let ENEMY_CX = 448;
const ENEMY_STEP_DELAY = 0.7;
/** Enemy intents stay hidden: design/game-brief.md, Out of scope ("적 행동 예고 · 넣지 않음"). */
const SHOW_INTENT = false;
const KIND_COLOR = { skill: PAL.amber, scroll: '#6fa8d6', ult: PAL.bloodHi };
const KIND_FILL = { skill: '#1e1610', scroll: '#111823', ult: '#2a0e0c' };
const CARD_W = 56;
const CARD_H = 84;
/** The fan: centre line, spread and how far the edge cards dip and turn. */
const FAN = { cx: 322, y: 306, maxStep: 44, span: 400, groupGap: 24, tilt: 0.001, dip: 0.00045, lift: 1.3 };
const ORB = { x: 44, y: 290, r: 21 };
const PILES = { skill: { x: 10, y: 320 }, scroll: { x: 38, y: 320 }, discard: { x: 606, y: 320 } };
const COACH = { x: 150, y: 24, w: 340 };

/** Places everything that hangs off the screen edges for the current width. */
function layoutStage() {
  HERO_X = Math.round(W * 0.25);
  ENEMY_CX = Math.round(W * 0.7);
  FAN.cx = Math.round(W / 2) + 2;
  FAN.span = Math.min(W - 240, 460);
  PILES.discard.x = W - 34;
  COACH.x = Math.round(W / 2 - COACH.w / 2);
}
const DRAW_TIME = 0.32;
const DEFAULT_SIL = { height: 86, build: 1, hair: 'short', coat: 'jacket', acc: 'none' };

/** 12×12 pixel icons for the card art window, by skill type or scroll category. */
const ICONS = {
  attack: ['..........##', '.........###', '........###.', '.......###..', '..#...###...', '..##.###....', '...####.....', '....##......', '...####.....', '..##..##....', '.##.........', '##..........'],
  defense: ['..########..', '.##########.', '.##########.', '.####..####.', '.###....###.', '.####..####.', '.##########.', '..########..', '..########..', '...######...', '....####....', '.....##.....'],
  support: ['.....##.....', '.....##.....', '..#..##..#..', '...#.##.#...', '....####....', '############', '############', '....####....', '...#.##.#...', '..#..##..#..', '.....##.....', '.....##.....'],
  fire: ['.....#......', '.....##.....', '....###.....', '....####....', '...#####.#..', '..#######...', '..########..', '.####..###..', '.###....###.', '.###....###.', '..###..###..', '...######...'],
  heal: ['....####....', '....####....', '....####....', '....####....', '############', '############', '############', '############', '....####....', '....####....', '....####....', '....####....'],
  debuff: ['....####....', '..########..', '.###....###.', '##...##...##', '#...####...#', '#...####...#', '##...##...##', '.###....###.', '..########..', '....####....', '..#..#..#...', '.#..#..#....'],
  buff: ['.....##.....', '....####....', '...######...', '..########..', '.####..####.', '####.##.####', '....####....', '....####....', '....####....', '....####....', '....####....', '....####....'],
  utility: ['.########...', '.#......##..', '.#.####.###.', '.#........#.', '.#.######.#.', '.#........#.', '.#.######.#.', '.#........#.', '.#.#####..#.', '.#........#.', '.##########.', '............'],
  companion: ['..##....##..', '.####..####.', '.####..####.', '..##....##..', '............', '.####..####.', '######.#####', '######.#####', '######.#####', '............', '............', '............'],
};
const SCROLL_ICON = { attack: 'fire', heal: 'heal', debuff: 'debuff', buff: 'buff', utility: 'utility', companion: 'companion' };

const ease = (k) => 1 - (1 - k) ** 3;

function statusChips(ctx, statuses, x, y, maxW, align = 'left') {
  const items = Object.entries(statuses).filter(([, v]) => v > 0);
  const label = ([s, v]) => `${STATUSES[s] ? STATUSES[s].name : s}${v}`;
  const widths = items.map((it) => measure(ctx, label(it), 10) + 8);
  const total = widths.reduce((a, w) => a + w + 2, 0);
  let cx = align === 'center' ? x - Math.min(total, maxW) / 2 : x;
  const right = align === 'center' ? x + maxW / 2 : x + maxW;
  items.forEach((it, k) => {
    const w = widths[k];
    if (cx + w > right) return;
    const buff = STATUSES[it[0]] && STATUSES[it[0]].kind === 'buff';
    panel(ctx, cx, y, w, 14, { fill: buff ? '#14202a' : '#2a1414', border: buff ? '#3c6a88' : '#7a2a24' });
    text(ctx, label(it), cx + w / 2, y + 7, { size: 10, align: 'center', baseline: 'middle', color: PAL.ink, shadow: false });
    cx += w + 2;
  });
}

function bar(ctx, x, y, w, h, frac, color, back = '#1a1418') {
  ctx.fillStyle = '#000'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = back; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color; ctx.fillRect(x, y, Math.round(w * Math.max(0, Math.min(1, frac))), h);
}

function drawIcon(g, rows, x, y, px, color) {
  g.fillStyle = color;
  rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') g.fillRect(x + i * px, y + j * px, px, px); });
}

/** Short Korean label for an enemy's next action (only used if intents are ever shown). */
function intentLabel(b, e) {
  const a = e.intent;
  if (!a) return '';
  const parts = [];
  if (a.dmg) parts.push(`공격 ${enemyHitDamage(b, e, a)}${a.hits > 1 ? `×${a.hits}` : ''}`);
  if (a.san) parts.push(`공포 ${a.san}`);
  if (a.guard) parts.push(`방어 ${a.guard}`);
  return parts.join(' · ') || '대기';
}

/**
 * @param {{save:object, persist:Function, screen?:object, sound?:{play:Function}}} game
 */
export function battleScene(game) {
  const faces = new Map();
  const sfx = (name, o) => game.sound && game.sound.play(name, o);

  const scene = {
    buttons: [],

    /**
     * @param {{stageId:string, resumeAt?:number, bg?:object, heroId?:string}} params
     */
    enter({ stageId, resumeAt = 0, bg, heroId }) {
      this.stageId = ENCOUNTERS[stageId] ? stageId : '0-2';
      this.enc = ENCOUNTERS[this.stageId];
      // Without a resume point (opened directly), come back right after the stage's battle command.
      const stage = game.stages && game.stages.find((x) => x.id === this.stageId);
      this.resumeAt = resumeAt || (stage ? stage.commands.findIndex((c) => c.type === 'battle') + 1 : 0);
      this.bg = bg || { place: '시장 뒷골목', time: this.stageId === '0-7' ? 'dusk' : 'night', raw: '시장 뒷골목 · 밤' };
      this.heroId = heroId;
      this.stage = createBattleStage(this.bg);
      if (!this.fx) this.fx = createBattleFx();
      this.start();
    },

    /** The screen width changed: fighters, fan, piles and buttons follow it. */
    layout() {
      layoutStage();
      if (this.b) { this.layoutEnemies(); this.buildButtons(); }
    },

    start() {
      layoutStage();
      const opt = buildEncounter(this.stageId, { heroId: this.heroId });
      this.b = createBattle(opt);
      this.fighter = fighterFor(this.heroId || this.enc.hero);
      this.fx.clear();
      Object.assign(this, {
        sel: null, hover: null, target: aliveEnemies(this.b)[0].key, floaters: [], shake: 0, shakeAmp: 0,
        enemyTimer: 0, coach: null, seen: new Set(), queue: [], anim: { hero: { hit: 0, lunge: 0, flash: 0 } },
        joined: new Set(), banner: { text: `${this.b.turn}턴`, t: 1.2 }, lastPhase: 'player',
        arrivals: new Map(), known: new Set(), flying: [], drawDelay: 0, playedUlt: false, t: 0,
      });
      this.layoutEnemies();
      this.drainEvents();
      this.tip('start');
      this.buildButtons();
      sfx('turn');
    },

    layoutEnemies() {
      const xs = ENEMY_OFFSETS[Math.min(4, this.b.enemies.length)];
      this.b.enemies.forEach((e, k) => {
        e.x = Math.round(ENEMY_CX + xs[Math.min(k, xs.length - 1)] * ENEMY_GAP);
        if (this.anim[e.key] == null) this.anim[e.key] = { hit: 0, act: 0, fade: 1, flash: 0, join: e.joinedLate ? 1 : 0 };
      });
    },

    /** Shows a tutorial line once. */
    tip(key) {
      const lines = this.enc.tutorial;
      if (!lines || !lines[key] || this.seen.has(key)) return;
      this.seen.add(key);
      if (this.coach) this.queue.push(lines[key]);
      else this.coach = { ...lines[key], t: 0 };
    },

    nextTip() {
      this.coach = this.queue.length ? { ...this.queue.shift(), t: 0 } : null;
    },

    buildButtons() {
      const b = this.b;
      this.endBtn = null;
      this.buttons = [new Button({ x: W - 52, y: 2, w: 48, h: 18, label: '포기', size: 10, kind: 'text', onClick: () => this.giveUp() })];
      if (b.phase === 'won') {
        this.buttons.push(new Button({ x: W / 2 - 70, y: 214, w: 140, h: 28, label: '계속', kind: 'primary',
          onClick: () => this.director.go('dialogue', { stageId: this.stageId, at: this.resumeAt }) }));
      } else if (b.phase === 'lost') {
        this.buttons.push(new Button({ x: W / 2 - 114, y: 214, w: 110, h: 28, label: '다시 하기', kind: 'primary', onClick: () => this.start() }));
        this.buttons.push(new Button({ x: W / 2 + 4, y: 214, w: 110, h: 28, label: '스토리로', onClick: () => this.director.go('story') }));
      } else {
        this.endBtn = new Button({ x: W - 88, y: W < 600 ? 238 : 270, w: 82, h: 26, label: '턴 종료', size: 12, kind: 'primary', onClick: () => this.pressEnd() });
        this.buttons.push(this.endBtn);
      }
    },

    giveUp() {
      if (this.b.phase === 'won') return;
      this.director.go('story');
    },

    // ---------- where things are ----------

    heroFoot() { return { x: HERO_X, y: FLOOR_Y, h: (this.fighter.silhouette || DEFAULT_SIL).height * SCALE }; },

    unitPos(target) {
      if (target === 'hero') return this.heroFoot();
      const e = this.b.enemies[target];
      return e ? { x: e.x, y: FLOOR_Y, h: e.silhouette.height * SCALE } : null;
    },

    /** The cards in the fan, in draw order, with their resting place. */
    handSlots() {
      const b = this.b;
      const items = [];
      for (const kind of ['skill', 'scroll']) b.piles[kind].hand.forEach((it, i) => items.push({ kind, index: i, card: it.card, uid: it.uid }));
      if (b.hero.ultReady && b.phase === 'player') items.push({ kind: 'ult', index: 0, card: b.hero.ultimate, uid: 'ult' });
      const n = items.length;
      if (!n) return [];
      const gaps = items.reduce((g, it, k) => g + (k && it.kind !== items[k - 1].kind ? FAN.groupGap : 0), 0);
      const step = n > 1 ? Math.min(FAN.maxStep, (FAN.span - gaps) / (n - 1)) : 0;
      const total = step * (n - 1) + gaps;
      let x = FAN.cx - total / 2;
      items.forEach((it, k) => {
        if (k) x += step + (it.kind !== items[k - 1].kind ? FAN.groupGap : 0);
        const dx = x - FAN.cx;
        Object.assign(it, { x, y: FAN.y + dx * dx * FAN.dip, rot: dx * FAN.tilt, z: k });
      });
      return items;
    },

    /** Where a hand card is drawn this frame: raised and straight when hovered or selected. */
    placed(slot) {
      const isSel = this.sel && this.sel.kind === slot.kind && this.sel.index === slot.index;
      const isHover = this.hover && this.hover.kind === slot.kind && this.hover.index === slot.index;
      if (isSel || isHover) return { x: Math.max(40, Math.min(W - 120, slot.x)), y: 296, rot: 0, s: FAN.lift, up: true, sel: isSel };
      return { x: slot.x, y: slot.y, rot: slot.rot, s: 1, up: false, sel: false };
    },

    /** Topmost hand card under a point. */
    cardAt(p) {
      const order = this.handSlots().map((s) => ({ s, at: this.placed(s) })).sort((a, b) => (b.at.up - a.at.up) || (b.s.z - a.s.z));
      for (const { s, at } of order) {
        const dx = p.x - at.x; const dy = p.y - at.y;
        const c = Math.cos(-at.rot); const si = Math.sin(-at.rot);
        const lx = dx * c - dy * si; const ly = dx * si + dy * c;
        if (Math.abs(lx) <= (CARD_W * at.s) / 2 && ly >= (-CARD_H * at.s) / 2 && ly <= H) return s;
      }
      return null;
    },

    /** Centre of a hand card, for scripts and the click-through bot. */
    cardCenter(kind, index) {
      const s = this.handSlots().find((x) => x.kind === kind && x.index === index);
      return s ? { x: Math.round(s.x), y: Math.round(s.y) } : null;
    },

    // ---------- events → feedback ----------

    /** Turns engine events into effects, sounds, floating numbers, shakes and coach lines. */
    drainEvents() {
      const b = this.b;
      for (const ev of b.events) {
        const pos = ev.target != null ? this.unitPos(ev.target) : null;
        const head = pos ? { x: pos.x, y: pos.y - pos.h - 6 } : null;
        switch (ev.type) {
          case 'dmg': {
            if (!pos) break;
            const heroHit = ev.target === 'hero';
            this.float(head, ev.v ? `-${ev.v}` : (ev.blocked ? '막음' : '0'), heroHit ? PAL.bloodHi : PAL.ink, ev.v >= 14);
            if (ev.blocked && ev.v) this.float({ x: head.x, y: head.y + 14 }, `방어 ${ev.blocked}`, '#6fa8d6');
            const flip = !heroHit;
            if (!ev.v && ev.blocked) { this.fx.spawn('block', pos.x, pos.y, { height: pos.h, flip }); sfx('block'); break; }
            const kind = this.playedUlt || ev.v >= 14 ? 'crit' : ev.v >= 7 ? 'hit' : 'spark';
            this.fx.spawn(kind, pos.x, pos.y, { height: pos.h, flip });
            if (heroHit) {
              this.anim.hero.hit = 0.32; this.anim.hero.flash = 0.2;
              sfx('hurt'); this.kick(0.25, 3);
            } else {
              const a = this.anim[ev.target];
              if (a) { a.hit = 0.32; a.flash = 0.18; }
              sfx(kind === 'spark' ? 'hit' : 'heavy', { pitch: 0.95 + (ev.target % 3) * 0.05 });
              if (kind === 'crit') this.kick(0.3, 4);
            }
            break;
          }
          case 'heal':
            if (pos) { this.float(head, `+${ev.v}`, '#7fd68a'); this.fx.spawn('heal', pos.x, pos.y, { height: pos.h }); sfx('heal'); }
            break;
          case 'sanity': {
            const hp = this.heroFoot();
            this.float({ x: hp.x + 34, y: hp.y - hp.h + 10 }, `정신력 ${ev.v > 0 ? '+' : ''}${ev.v}`, ev.v > 0 ? '#b6a6e6' : '#9a6ad6');
            if (ev.v < 0) { sfx('sanity'); this.fx.spawn('fear', hp.x, hp.y, { height: hp.h }); if (b.hero.sanity < 85) this.tip('sanity'); }
            break;
          }
          case 'status': {
            if (!pos) break;
            const st = STATUSES[ev.s];
            const buff = st && st.kind === 'buff';
            this.float({ x: head.x, y: head.y - 14 }, `${st ? st.name : ev.s} ${ev.v > 0 ? '+' : ''}${ev.v}`, buff ? '#8ac6e6' : '#e6a06a');
            if (ev.v > 0 && STATUS_FX[ev.s]) {
              this.fx.spawn(STATUS_FX[ev.s], pos.x, pos.y, { height: pos.h, flip: ev.target !== 'hero' });
              sfx(ev.s === 'guard' ? 'block' : buff ? 'buff' : 'debuff');
            }
            break;
          }
          case 'miss': if (head) this.float(head, ev.reason === 'stun' ? '기절' : '겁먹음', PAL.amberHi); break;
          case 'act': if (this.anim[ev.target]) this.anim[ev.target].act = 0.38; break;
          case 'kill':
            if (pos) this.fx.spawn('kill', pos.x, pos.y, { height: pos.h });
            sfx('kill'); this.tip('kill');
            break;
          case 'panic': { const hp = this.heroFoot(); this.float({ x: hp.x, y: hp.y - hp.h - 20 }, '공황', PAL.bloodHi); sfx('debuff'); break; }
          case 'calm': { const hp = this.heroFoot(); this.float({ x: hp.x, y: hp.y - hp.h - 20 }, '평정', '#8ac6e6'); break; }
          case 'cleanse': { const hp = this.heroFoot(); this.fx.spawn('buff', hp.x, hp.y, { height: hp.h }); break; }
          case 'burn': this.director.notify(`손패가 가득 차서 「${ev.name}」이(가) 불탔어요`); break;
          case 'emptyDeck': this.director.notify(`${ev.kind === 'skill' ? '스킬' : '스크롤'} 덱이 비었어요 · 정신력 −${BATTLE_RULES.emptyDeckSanityLoss}`); break;
          case 'ultReady': { const hp = this.heroFoot(); this.tip('ult'); this.float({ x: hp.x, y: hp.y - hp.h - 20 }, '혼향 가득', PAL.amberHi); sfx('buff', { pitch: 0.8 }); break; }
          case 'ally': case 'allyAct': { const hp = this.heroFoot(); this.float({ x: hp.x + 56, y: hp.y - hp.h + 20 }, ev.name, '#8ac6e6'); break; }
          case 'turn': this.banner = { text: `${ev.turn}턴`, t: 1.1 }; sfx('turn'); break;
          case 'won': sfx('win'); break;
          case 'lost': sfx('lose'); break;
          default: break;
        }
      }
      b.events.length = 0;
    },

    /** Camera shake (honours the shake setting). */
    kick(secs, amp) {
      if (!game.save.settings.shake) return;
      this.shake = Math.max(this.shake, secs);
      this.shakeAmp = Math.max(this.shakeAmp, amp);
    },

    float(pos, str, color, big = false) {
      const n = this.floaters.filter((f) => Math.abs(f.x - pos.x) < 30 && f.t > 0.6).length;
      this.floaters.push({ x: pos.x, y: pos.y - n * 12, str, color, t: 1.1, big });
    },

    afterAction() {
      this.drainEvents();
      const b = this.b;
      this.layoutEnemies();
      if (!aliveEnemies(b).some((e) => e.key === this.target)) this.target = aliveEnemies(b)[0] ? aliveEnemies(b)[0].key : 0;
      if (b.phase !== this.lastPhase) {
        this.lastPhase = b.phase;
        if (b.phase === 'won' || b.phase === 'lost') { this.sel = null; this.coach = null; this.queue = []; this.buildButtons(); }
      }
      if (this.endBtn) this.endBtn.disabled = b.phase !== 'player';
      if (b.phase === 'player') {
        const anyPlayable = ['skill', 'scroll'].some((k) => b.piles[k].hand.some((_, i) => canPlay(b, k, i))) || b.hero.ultReady;
        if (!anyPlayable && b.cardsPlayed > 0) this.tip('noWill');
      }
    },

    /** Begins the hero's turn bits the engine leaves to the story: reinforcements and tips. */
    onTurnStart() {
      const b = this.b;
      for (const r of this.enc.reinforce || []) {
        if (r.turn === b.turn && !this.joined.has(r)) {
          this.joined.add(r);
          addEnemy(b, { id: r.enemy, ...ENEMIES[r.enemy] });
          const e = b.enemies[b.enemies.length - 1];
          e.joinedLate = true;
          this.layoutEnemies();
          this.fx.spawn('kill', e.x, FLOOR_Y, { height: 160 });
          sfx('debuff', { pitch: 0.8 });
          (r.lines || []).forEach((k) => this.tip(k));
        }
      }
      if (b.turn === 2) this.tip('turn2');
      this.afterAction();
    },

    selectCard(kind, index) {
      const b = this.b;
      if (b.phase !== 'player') return;
      if (kind !== 'ult' && !b.piles[kind].hand[index]) return;
      if (kind === 'ult' && !b.hero.ultReady) return;
      const same = this.sel && this.sel.kind === kind && this.sel.index === index;
      if (!same) {
        this.sel = { kind, index };
        sfx('select');
        this.tip('select');
        return;
      }
      this.play(kind, index, this.target);
    },

    play(kind, index, targetKey) {
      const b = this.b;
      const slot = this.handSlots().find((s) => s.kind === kind && s.index === index);
      const c = kind === 'ult' ? { card: b.hero.ultimate } : b.piles[kind].hand[index];
      if (!c) return;
      const from = slot ? this.placed(slot) : { x: FAN.cx, y: FAN.y, rot: 0, s: 1 };
      this.playedUlt = kind === 'ult';
      const ok = kind === 'ult' ? playUltimate(b, targetKey) : playCard(b, kind, index, targetKey);
      if (!ok) {
        this.playedUlt = false;
        sfx('back');
        this.director.notify(b.hero.panicTurn ? '공황 상태라 이번 턴엔 카드를 못 써요' : '의지가 모자라요');
        return;
      }
      const attack = c.card.effects.some((e) => e.t === 'dmg');
      const tgt = attack && needsTarget(c.card) ? this.unitPos(targetKey) : null;
      this.flying.push({ face: this.face(c.card, kind, true), x: from.x, y: from.y, rot: from.rot, s: from.s,
        to: tgt ? { x: tgt.x, y: tgt.y - tgt.h / 2 } : { x: from.x, y: from.y - 90 }, t: 0 });
      this.sel = null;
      this.hover = null;
      if (attack) this.anim.hero.lunge = 0.36;
      if (kind === 'ult') {
        const hp = this.heroFoot();
        this.fx.spawn('ult', hp.x, hp.y, { height: hp.h });
        sfx('ult'); this.kick(0.5, 5);
      }
      this.tip('played');
      if (kind === 'scroll') this.tip('scroll');
      this.afterAction();
      this.playedUlt = false;
    },

    pressEnd() {
      const b = this.b;
      if (b.phase !== 'player') return;
      this.sel = null;
      this.tip('intent');
      endTurn(b);
      this.enemyTimer = 0.45;
      this.afterAction();
    },

    update(dt) {
      const b = this.b;
      this.t += dt;
      this.fx.update(dt);
      this.floaters.forEach((f) => { f.t -= dt; f.y -= dt * 18; });
      this.floaters = this.floaters.filter((f) => f.t > 0);
      this.flying.forEach((f) => { f.t += dt; });
      this.flying = this.flying.filter((f) => f.t < 0.34);
      if (this.shake > 0) { this.shake -= dt; if (this.shake <= 0) this.shakeAmp = 0; }
      if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
      if (this.coach) this.coach.t += dt;
      for (const a of Object.values(this.anim)) {
        for (const k of ['hit', 'act', 'lunge', 'flash']) if (a[k]) a[k] = Math.max(0, a[k] - dt);
        if (a.join) a.join = Math.max(0, a.join - dt * 2.5);
      }
      for (const e of b.enemies) if (e.dead) this.anim[e.key].fade = Math.max(0, this.anim[e.key].fade - dt * 1.4);
      this.trackDraws(dt);
      // hover follows the pointer (touch screens simply never hover)
      const p = this.director && this.director.pointer;
      this.hover = p && b.phase === 'player' && p.y > 250 ? this.cardAt(p) : null;
      if (b.phase === 'enemy') {
        this.enemyTimer -= dt;
        if (this.enemyTimer <= 0) {
          stepEnemy(b);
          this.enemyTimer = ENEMY_STEP_DELAY;
          const backToPlayer = b.phase === 'player';
          this.afterAction();
          if (backToPlayer) this.onTurnStart();
        }
      }
    },

    /** New cards in hand fly in from their draw pile, one after another. */
    trackDraws(dt) {
      const b = this.b;
      this.drawDelay = Math.max(0, this.drawDelay - dt);
      const now = new Set();
      for (const kind of ['skill', 'scroll']) {
        for (const it of b.piles[kind].hand) {
          now.add(it.uid);
          if (!this.known.has(it.uid)) {
            this.known.add(it.uid);
            this.arrivals.set(it.uid, { t: -this.drawDelay, kind });
            this.drawDelay += 0.09;
          }
        }
      }
      for (const [uid, a] of this.arrivals) {
        if (!now.has(uid)) { this.arrivals.delete(uid); continue; }
        const before = a.t;
        a.t += dt;
        if (before <= 0 && a.t > 0) sfx('draw', { pitch: a.kind === 'scroll' ? 1.2 : 1 });
        if (a.t >= DRAW_TIME) {
          const s = this.handSlots().find((x) => x.uid === uid);
          if (s) this.fx.spawn('draw', s.x, s.y - 30);
          this.arrivals.delete(uid);
        }
      }
    },

    // ---------- drawing ----------

    draw(ctx, t) {
      const b = this.b;
      const sx = this.shake > 0 ? Math.round((Math.random() - 0.5) * 2 * this.shakeAmp) : 0;
      const sy = this.shake > 0 ? Math.round((Math.random() - 0.5) * 2 * this.shakeAmp) : 0;
      this.stage.draw(ctx, t, sx, sy);
      ctx.save();
      ctx.translate(sx, sy);
      this.drawEnemies(ctx, t);
      this.drawHero(ctx, t);
      this.fx.draw(ctx);
      ctx.restore();
      this.stage.drawFront(ctx, t, sx);
      // darkness rises under the HUD so the cards read
      for (let y = 266; y < H; y += 2) { ctx.fillStyle = `rgba(4,3,6,${(0.1 + ((y - 266) / (H - 266)) * 0.55).toFixed(3)})`; ctx.fillRect(0, y, W, 2); }
      this.drawUnitBars(ctx, t);
      this.drawTopBar(ctx);
      this.drawOrb(ctx, t);
      this.drawPiles(ctx);
      this.drawHand(ctx, t);
      for (const f of this.flying) {
        const k = ease(f.t / 0.34);
        this.drawFace(ctx, f.face, f.x + (f.to.x - f.x) * k, f.y + (f.to.y - f.y) * k, f.rot * (1 - k), f.s * (1 - 0.5 * k), 1 - k * 0.9);
      }
      if (this.sel) this.drawDetail(ctx);
      for (const f of this.floaters) {
        text(ctx, f.str, f.x, f.y, { size: f.big ? 16 : 12, bold: true, align: 'center', color: f.color, alpha: Math.min(1, f.t * 2) });
      }
      if (this.banner && b.phase === 'player') {
        const a = Math.min(1, this.banner.t * 3);
        text(ctx, this.banner.text, W / 2, 104, { size: 24, bold: true, align: 'center', color: PAL.amberHi, alpha: a });
      }
      if (b.phase === 'enemy') text(ctx, '상대 차례', W / 2, 104, { size: 16, bold: true, align: 'center', color: PAL.bloodHi });
      if (this.coach) this.drawCoach(ctx, t);
      if (b.phase === 'won' || b.phase === 'lost') this.drawResult(ctx);
    },

    drawTopBar(ctx) {
      const h = this.b.hero;
      ctx.fillStyle = 'rgba(5,5,7,0.86)';
      ctx.fillRect(0, 0, W, 20);
      ctx.fillStyle = '#2a2228'; ctx.fillRect(0, 20, W, 1);
      text(ctx, h.name, 8, 4, { size: 12, bold: true, color: this.fighter.color || PAL.ink });
      const nw = measure(ctx, h.name, 12, true);
      text(ctx, this.fighter.title || '', 14 + nw, 6, { size: 10, color: PAL.inkFaint, shadow: false });
      const hx = 196;
      drawIcon(ctx, ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'], hx, 7, 1, PAL.bloodHi);
      text(ctx, `${h.hp}/${h.maxHp}`, hx + 11, 4, { size: 12, color: PAL.bloodHi });
      text(ctx, `${this.enc.title} · ${this.b.turn}턴`, W - 64, 5, { size: 10, align: 'right', color: PAL.inkDim, shadow: false });
      // companions and turrets ride along under the bar
      this.b.allies.forEach((a, k) => {
        const label = `${a.kind === 'turret' ? '포탑' : '동행'} ${a.name} ${a.turns}`;
        const w = measure(ctx, label, 10) + 10;
        panel(ctx, 6, 24 + k * 16, w, 14, { fill: '#142018', border: '#3c7a52' });
        text(ctx, label, 11, 31 + k * 16, { size: 10, baseline: 'middle', color: PAL.ink, shadow: false });
      });
    },

    /** Idle breath in held whole-pixel steps (pixelcore: motion in whole px), offset per fighter. */
    bob(t, phase) { return Math.floor((t * 1.6 + phase) % 2) ? SCALE : 0; },

    drawHero(ctx, t) {
      const b = this.b;
      const a = this.anim.hero;
      const rec = this.fighter.silhouette || DEFAULT_SIL;
      const lunge = a.lunge > 0 ? Math.round(Math.sin((1 - a.lunge / 0.36) * Math.PI) * 13) * SCALE : 0;
      const knock = a.hit > 0 ? -Math.round((a.hit / 0.32) * 4) * SCALE : 0;
      const shakeP = b.hero.panic ? Math.round(Math.sin(t * 40)) * SCALE : 0;
      const x = HERO_X + lunge + knock + shakeP;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x - 30, FLOOR_Y - 2, 60, 3); ctx.fillRect(x - 22, FLOOR_Y - 3, 44, 5);
      const rim = a.flash > 0 ? '#ffffff' : b.hero.panic ? '#9a6ad6' : (this.fighter.color || PAL.amber);
      const won = b.phase === 'won' ? -SCALE : 0;
      drawSilhouette(ctx, rec, rim, x, FLOOR_Y + 4 - this.bob(t, 0) + won, SCALE);
      if (a.flash > 0) { ctx.fillStyle = `rgba(200,30,30,${(a.flash * 1.5).toFixed(2)})`; ctx.fillRect(x - 24, FLOOR_Y - rec.height * SCALE - 4, 48, rec.height * SCALE + 4); }
    },

    drawEnemies(ctx, t) {
      const b = this.b;
      for (const e of b.enemies) {
        const a = this.anim[e.key];
        if (!a || a.fade <= 0) continue;
        const targeted = e.key === this.target && !e.dead && b.phase === 'player' && aliveEnemies(b).length > 1;
        const lunge = a.act > 0 ? -Math.round(Math.sin((1 - a.act / 0.38) * Math.PI) * 11) * SCALE : 0;
        const knock = a.hit > 0 ? Math.round((a.hit / 0.32) * 4) * SCALE : 0;
        const enter = a.join ? Math.round(a.join * 45) * SCALE : 0;
        const sink = e.dead ? Math.round((1 - a.fade) * 7) * SCALE : 0;
        const x = e.x + lunge + knock + enter;
        ctx.save();
        ctx.globalAlpha = e.dead ? a.fade : Math.min(1, 1 - a.join);
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(x - 26, FLOOR_Y - 2, 52, 3); ctx.fillRect(x - 18, FLOOR_Y - 3, 36, 5);
        if (targeted) this.drawReticle(ctx, x, e, t);
        const rim = a.flash > 0 ? '#ffffff' : e.dead ? '#3a3036' : e.color;
        ctx.beginPath(); ctx.rect(0, 0, W, FLOOR_Y + 4); ctx.clip();
        drawSilhouette(ctx, e.silhouette, rim, x, FLOOR_Y + 4 - this.bob(t, 0.7 + e.key * 0.6) + sink, SCALE, { flip: true });
        ctx.restore();
      }
    },

    drawReticle(ctx, x, e, t) {
      const top = FLOOR_Y - e.silhouette.height * SCALE - 8;
      const l = x - 34; const r = x + 34; const bt = FLOOR_Y + 2;
      const o = Math.floor(t * 3) % 2;
      ctx.fillStyle = PAL.amber;
      for (const [px, py, dx, dy] of [[l, top, 1, 1], [r, top, -1, 1], [l, bt, 1, -1], [r, bt, -1, -1]]) {
        ctx.fillRect(px - (dx < 0 ? 8 : 0) + dx * o, py - (dy < 0 ? 2 : 0) + dy * o, 8, 2);
        ctx.fillRect(px - (dx < 0 ? 2 : 0) + dx * o, py - (dy < 0 ? 8 : 0) + dy * o, 2, 8);
      }
    },

    /** HP under every fighter's feet; the hero's sanity just below it. */
    drawUnitBars(ctx) {
      const b = this.b;
      const h = b.hero;
      const r = b.rules;
      const hx = HERO_X - 40;
      if (h.statuses.guard) this.guardBadge(ctx, hx - 16, FLOOR_Y + 5, h.statuses.guard);
      bar(ctx, hx, FLOOR_Y + 8, 80, 6, h.hp / h.maxHp, PAL.bloodHi);
      text(ctx, `${h.hp}/${h.maxHp}`, HERO_X, FLOOR_Y + 6, { size: 10, align: 'center', color: PAL.ink });
      bar(ctx, hx, FLOOR_Y + 18, 80, 3, h.sanity / r.sanityMax, h.sanity < r.sanityShaken ? '#9a6ad6' : '#b6a6e6');
      const sanLabel = `정신력 ${h.sanity}${h.panic ? ' 공황' : isShaken(b) ? ' 동요' : ''}`;
      text(ctx, sanLabel, hx, FLOOR_Y + 23, { size: 10, color: isShaken(b) ? '#b68ae6' : PAL.inkDim });
      const mine = { ...h.statuses }; delete mine.guard;
      statusChips(ctx, mine, hx + measure(ctx, sanLabel, 10) + 6, FLOOR_Y + 22, 150);
      for (const e of b.enemies) {
        const a = this.anim[e.key];
        if (e.dead || !a || a.join > 0.2) continue;
        const bw = 56;
        if (e.statuses.guard) this.guardBadge(ctx, e.x - bw / 2 - 16, FLOOR_Y + 5, e.statuses.guard);
        bar(ctx, e.x - bw / 2, FLOOR_Y + 8, bw, 6, e.hp / e.maxHp, PAL.bloodHi);
        text(ctx, `${e.hp}/${e.maxHp}`, e.x, FLOOR_Y + 6, { size: 10, align: 'center', color: PAL.ink });
        const targeted = e.key === this.target && b.phase === 'player';
        text(ctx, e.name, e.x, FLOOR_Y + 17, { size: 10, align: 'center', color: targeted ? PAL.amberHi : PAL.inkDim });
        const others = { ...e.statuses }; delete others.guard;
        statusChips(ctx, others, e.x, FLOOR_Y + 29, 72, 'center');
        if (SHOW_INTENT) text(ctx, intentLabel(b, e), e.x, FLOOR_Y - e.silhouette.height * SCALE - 18, { size: 10, align: 'center' });
      }
    },

    guardBadge(ctx, x, y, v) {
      drawIcon(ctx, ICONS.defense, x, y, 1, '#6fa8d6');
      text(ctx, String(v), x + 6, y + 5, { size: 10, align: 'center', baseline: 'middle', color: '#ffffff', bold: true });
    },

    /** Will orb with the 혼향 ring around it. */
    drawOrb(ctx, t) {
      const h = this.b.hero;
      const r = this.b.rules;
      const { x, y } = ORB;
      const beads = 24;
      const lit = Math.floor((h.soul / r.soulMax) * beads);
      const flash = h.ultReady && Math.floor(t * 4) % 2;
      for (let i = 0; i < beads; i++) {
        const ang = -Math.PI / 2 + (i / beads) * Math.PI * 2;
        const bx = Math.round(x + Math.cos(ang) * (ORB.r + 4)); const by = Math.round(y + Math.sin(ang) * (ORB.r + 4));
        ctx.fillStyle = i < lit ? (flash ? PAL.bloodHi : PAL.lamp) : '#2a2026';
        ctx.fillRect(bx - 1, by - 1, 3, 3);
      }
      const on = h.will > 0;
      ctx.fillStyle = '#000';
      ctx.beginPath(); ctx.arc(x, y, ORB.r + 1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = on ? '#8a4a1a' : '#2a2224';
      ctx.beginPath(); ctx.arc(x, y, ORB.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = on ? '#c87a2a' : '#3a3034';
      ctx.beginPath(); ctx.arc(x - 3, y - 3, ORB.r - 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = on ? '#ffd08a' : '#4a4044';
      ctx.fillRect(x - 10, y - 13, 5, 3);
      text(ctx, `${h.will}/${h.willCap}`, x, y + 1, { size: 12, bold: true, align: 'center', baseline: 'middle', color: on ? '#fff6e0' : PAL.inkFaint });
      if (h.panicTurn) text(ctx, '공황: 이번 턴은 쉬어요', x + 34, y - 30, { size: 10, color: PAL.bloodHi });
    },

    drawPiles(ctx) {
      const b = this.b;
      const pile = (p, color, n, label) => {
        panel(ctx, p.x + 2, p.y - 2, 20, 26, { fill: '#18141a', border: '#2a2226' });
        panel(ctx, p.x, p.y, 20, 26, { fill: '#1a1418', border: color });
        text(ctx, String(n), p.x + 10, p.y + 13, { size: 12, bold: true, align: 'center', baseline: 'middle', color: PAL.ink });
        text(ctx, label, p.x + 10, p.y + 28, { size: 10, align: 'center', color: PAL.inkFaint, shadow: false });
      };
      pile(PILES.skill, KIND_COLOR.skill, b.piles.skill.draw.length, '스킬');
      pile(PILES.scroll, KIND_COLOR.scroll, b.piles.scroll.draw.length, '스크롤');
      pile(PILES.discard, '#5a5058', b.piles.skill.discard.length + b.piles.scroll.discard.length, '버림');
    },

    /** One short number for the card face: damage, guard, heal or the status it gives. */
    cardHint(c) {
      const d = c.effects.find((e) => e.t === 'dmg' && e.v);
      if (d) return `피해 ${d.v}${d.hits > 1 ? `×${d.hits}` : ''}`;
      const g = c.effects.find((e) => e.t === 'status' && e.s === 'guard');
      if (g) return `방어 ${g.v}`;
      const h = c.effects.find((e) => e.t === 'heal');
      if (h) return `회복 ${h.v}`;
      const s = c.effects.find((e) => e.t === 'status');
      if (s && STATUSES[s.s]) return `${STATUSES[s.s].name} ${s.v}`;
      return '';
    },

    /**
     * A card face, painted once at the screen's pixel density and cached.
     * @returns {HTMLCanvasElement}
     */
    face(c, kind, playable) {
      const S = (game.screen && game.screen.scale) || 2;
      const cost = kind === 'ult' ? 0 : cardCost(this.b, c);
      const key = `${c.id || c.name}|${kind}|${playable}|${cost}|${S}`;
      if (faces.has(key)) return faces.get(key);
      const cv = document.createElement('canvas');
      cv.width = CARD_W * S; cv.height = CARD_H * S;
      const g = cv.getContext('2d');
      g.setTransform(S, 0, 0, S, 0, 0);
      g.imageSmoothingEnabled = false;
      const color = KIND_COLOR[kind];
      const dim = !playable;
      panel(g, 0, 0, CARD_W, CARD_H, { fill: KIND_FILL[kind], border: dim ? '#3a3430' : color, hi: dim ? '#201c1e' : '#2e2630' });
      // art window
      g.fillStyle = '#07060a'; g.fillRect(5, 14, CARD_W - 10, 26);
      g.fillStyle = kind === 'scroll' ? '#16202e' : kind === 'ult' ? '#3a1210' : '#2a1c12';
      for (let y = 15; y < 39; y += 2) g.fillRect(6, y, CARD_W - 12, 1);
      const icon = kind === 'scroll' ? ICONS[SCROLL_ICON[c.category]] || ICONS.utility : kind === 'ult' ? ICONS.support : ICONS[c.type] || ICONS.support;
      drawIcon(g, icon, CARD_W / 2 - 12 + 1, 15 + 1, 2, '#000');
      drawIcon(g, icon, CARD_W / 2 - 12, 15, 2, dim ? '#5a524c' : kind === 'ult' ? PAL.lamp : color);
      // cost gem
      g.fillStyle = '#000'; g.fillRect(1, 1, 15, 15);
      g.fillStyle = dim ? '#4a4440' : color; g.fillRect(2, 2, 13, 13);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(3, 3, 4, 2);
      text(g, String(cost), 8.5, 9, { size: 10, bold: true, align: 'center', baseline: 'middle', color: '#140e0a', shadow: false });
      // name and number
      const lines = wrap(g, c.name, CARD_W - 8, 10).slice(0, 2);
      lines.forEach((ln, k) => text(g, ln, CARD_W / 2, 42 + k * 10, { size: 10, align: 'center', color: dim ? PAL.inkFaint : PAL.ink, shadow: false }));
      const hint = this.cardHint(c);
      if (hint) text(g, hint, CARD_W / 2, 63, { size: 10, align: 'center', color: dim ? '#6a5a40' : PAL.amberHi, shadow: false });
      // type strip
      const tag = kind === 'scroll' ? (CATEGORY[c.category] || '스크롤') : kind === 'ult' ? '필살' : ({ attack: '공격', defense: '방어', support: '보조' }[c.type] || '스킬');
      g.fillStyle = dim ? '#2a2624' : color; g.fillRect(4, CARD_H - 10, CARD_W - 8, 7);
      text(g, tag, CARD_W / 2, CARD_H - 6.5, { size: 10, align: 'center', baseline: 'middle', color: '#140e0a', shadow: false });
      faces.set(key, cv);
      return cv;
    },

    drawFace(ctx, cv, x, y, rot, s, alpha = 1) {
      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.translate(x, y);
      if (rot) { ctx.rotate(rot); ctx.imageSmoothingEnabled = true; }
      const w = CARD_W * s; const h = CARD_H * s;
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(-w / 2 + 2, -h / 2 + 3, w, h);
      ctx.drawImage(cv, -w / 2, -h / 2, w, h);
      ctx.restore();
    },

    drawHand(ctx, t) {
      const b = this.b;
      const slots = this.handSlots();
      // the line between skill and scroll cards, tilted with the fan
      const lastSkill = slots.filter((s) => s.kind === 'skill').pop();
      const firstScroll = slots.find((s) => s.kind === 'scroll');
      const lineAt = lastSkill && firstScroll ? (lastSkill.x + firstScroll.x) / 2 : lastSkill ? lastSkill.x + 34 : firstScroll ? firstScroll.x - 34 : FAN.cx;
      const dx = lineAt - FAN.cx;
      const ly = FAN.y + dx * dx * FAN.dip;

      const drawOne = (s) => {
        const at = this.placed(s);
        const arr = this.arrivals.get(s.uid);
        if (arr && arr.t < 0) return;
        const playable = s.kind === 'ult' ? b.phase === 'player' : canPlay(b, s.kind, s.index);
        let { x, y, rot, s: sc } = at;
        if (arr) {
          const k = ease(Math.min(1, arr.t / DRAW_TIME));
          const from = PILES[s.kind] || PILES.skill;
          x = from.x + 10 + (x - from.x - 10) * k; y = from.y + 14 + (y - from.y - 14) * k;
          rot = rot * k + (1 - k) * -0.6; sc = 0.4 + 0.6 * k;
        }
        if (s.kind === 'ult' && Math.floor(t * 3) % 2) {
          ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
          ctx.fillStyle = 'rgba(229,83,63,0.3)'; ctx.fillRect(-CARD_W * sc / 2 - 3, -CARD_H * sc / 2 - 3, CARD_W * sc + 6, CARD_H * sc + 6);
          ctx.restore();
        }
        this.drawFace(ctx, this.face(s.card, s.kind, playable), x, y, rot, sc);
        if (at.sel) {
          const w = CARD_W * sc; const h = CARD_H * sc;
          ctx.strokeStyle = PAL.lamp; ctx.lineWidth = 1;
          ctx.strokeRect(Math.round(x - w / 2) - 1.5, Math.round(y - h / 2) - 1.5, Math.round(w) + 3, Math.round(h) + 3);
        }
      };
      const raised = [];
      for (const s of slots) { if (this.placed(s).up) raised.push(s); else drawOne(s); }
      // the divider sits above the resting cards so it always shows, under any raised card
      if (lastSkill || firstScroll) {
        ctx.save();
        ctx.translate(Math.round(lineAt), Math.round(ly));
        ctx.rotate(dx * FAN.tilt);
        ctx.fillStyle = '#000'; ctx.fillRect(-2, -50, 5, 104);
        ctx.fillStyle = PAL.amber; ctx.fillRect(-1, -48, 1, 100);
        ctx.fillStyle = PAL.ink; ctx.fillRect(0, -48, 1, 100);
        ctx.fillStyle = '#6fa8d6'; ctx.fillRect(1, -48, 1, 100);
        ctx.fillStyle = PAL.ink; ctx.fillRect(-2, -53, 5, 5);
        ctx.restore();
      }
      raised.forEach(drawOne);
    },

    drawDetail(ctx) {
      const b = this.b;
      const kind = this.sel.kind;
      const c = kind === 'ult' ? b.hero.ultimate : (b.piles[kind].hand[this.sel.index] || {}).card;
      if (!c) return;
      const slot = this.handSlots().find((s) => s.kind === kind && s.index === this.sel.index);
      const w = 200;
      const body = wrap(ctx, describeEffects(c.effects), w - 20, 10);
      const flavor = c.flavor ? wrap(ctx, c.flavor, w - 20, 10) : [];
      const h = 46 + body.length * 13 + (flavor.length ? 6 + flavor.length * 12 : 0) + 16;
      const at = slot ? this.placed(slot) : { x: W / 2 };
      // beside the raised card, on the side with more room
      const right = at.x < W / 2;
      const x = Math.round(right ? at.x + (CARD_W * FAN.lift) / 2 + 6 : at.x - (CARD_W * FAN.lift) / 2 - 6 - w);
      const y = Math.max(24, 300 - h);
      panel(ctx, x, y, w, h, { fill: 'rgba(14,12,18,0.96)', border: KIND_COLOR[kind] });
      text(ctx, c.name, x + 10, y + 8, { size: 12, bold: true, color: KIND_COLOR[kind] });
      text(ctx, `의지 ${kind === 'ult' ? 0 : cardCost(b, c)} · ${kind === 'scroll' ? `스크롤 · ${CATEGORY[c.category] || ''}` : kind === 'ult' ? '혼향 필살기' : '스킬'}`, x + 10, y + 24, { size: 10, color: PAL.inkDim });
      body.forEach((ln, k) => text(ctx, ln, x + 10, y + 40 + k * 13, { size: 10, color: PAL.ink }));
      flavor.forEach((ln, k) => text(ctx, ln, x + 10, y + 46 + body.length * 13 + k * 12, { size: 10, color: PAL.inkFaint, shadow: false }));
      const tip = needsTarget(c) && aliveEnemies(b).length > 1 ? '다시 누르기: 표시된 적 · 적 누르기: 그 적' : '한 번 더 누르면 사용';
      text(ctx, tip, x + 10, y + h - 14, { size: 10, color: PAL.amber, shadow: false });
    },

    /** Tutorial coach: words only (illustrations stay in dialogue). */
    drawCoach(ctx, t) {
      const c = this.coach;
      const { x, y, w } = COACH;
      const lines = wrap(ctx, c.text, w - 20, 10);
      const h = 26 + lines.length * 13;
      const accent = c.speaker === 'namo' ? '#6fb7d6' : PAL.amber;
      panel(ctx, x, y, w, h, { fill: 'rgba(10,9,13,0.92)' });
      ctx.fillStyle = accent; ctx.fillRect(x, y, 24, 1);
      text(ctx, c.speaker === 'namo' ? '나모' : '주인공', x + 12, y + 5, { size: 10, bold: true, color: accent });
      let left = Math.floor(c.t * 40);
      lines.forEach((ln, k) => {
        text(ctx, ln.slice(0, Math.max(0, left)), x + 12, y + 19 + k * 13, { size: 10, color: PAL.ink });
        left -= ln.length;
      });
      if (Math.floor(t * 2.5) % 2 === 0) text(ctx, this.queue.length ? '다음' : '닫기', x + w - 8, y + 5, { size: 10, align: 'right', color: PAL.inkFaint, shadow: false });
      this.coachH = h;
    },

    drawResult(ctx) {
      const won = this.b.phase === 'won';
      ctx.fillStyle = 'rgba(5,5,7,0.78)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = won ? PAL.amber : PAL.blood; ctx.fillRect(W / 2 - 12, 116, 24, 2);
      text(ctx, won ? '승리' : '패배', W / 2, 128, { size: 24, bold: true, align: 'center', color: PAL.ink });
      const sub = won ? `${this.b.turn}턴 · 카드 ${this.b.cardsPlayed}장 · 쓰러뜨린 적 ${this.b.kills}` : '다시 하거나 스토리로 돌아가요';
      text(ctx, sub, W / 2, 166, { size: 10, align: 'center', color: PAL.inkDim });
      if (won) text(ctx, '이야기가 이어져요', W / 2, 186, { size: 10, align: 'center', color: PAL.ink });
    },

    // ---------- input ----------

    click(p) {
      const b = this.b;
      if (this.coach && p.x >= COACH.x && p.x < COACH.x + COACH.w && p.y >= COACH.y && p.y < COACH.y + (this.coachH || 50)) { this.nextTip(); return; }
      if (b.phase !== 'player') return;
      const card = this.cardAt(p);
      if (card) { this.selectCard(card.kind, card.index); return; }
      for (const e of aliveEnemies(b)) {
        if (Math.abs(p.x - e.x) < 32 && p.y > FLOOR_Y - e.silhouette.height * SCALE - 10 && p.y < FLOOR_Y + 40) {
          this.target = e.key;
          if (this.sel) this.play(this.sel.kind, this.sel.index, e.key);
          return;
        }
      }
      if (this.sel) sfx('back');
      this.sel = null;
      if (this.coach) this.nextTip();
    },

    key(e) {
      const b = this.b;
      if (e.key === 'Escape') { if (this.sel) this.sel = null; else if (this.coach) this.nextTip(); return; }
      if (b.phase !== 'player') return;
      if (e.key === 'e' || e.key === 'E') this.pressEnd();
      else if (e.key === 'u' || e.key === 'U') this.selectCard('ult', 0);
      else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (this.coach) this.nextTip();
        else if (this.sel) this.play(this.sel.kind, this.sel.index, this.target);
      } else if (/^[1-5]$/.test(e.key)) this.selectCard('skill', Number(e.key) - 1);
      else if (/^[6-9]$|^0$/.test(e.key)) this.selectCard('scroll', e.key === '0' ? 4 : Number(e.key) - 6);
    },
  };
  return scene;
}
