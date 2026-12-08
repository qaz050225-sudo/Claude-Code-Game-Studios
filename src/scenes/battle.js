// Battle: the card battle screen. Rules live in src/battle/engine.js; this file draws the
// state, turns clicks into engine calls and animates what the engine records in `events`.
//
// Layout (640×360), after the reference the player sent (design/game-brief.md, Look):
//   top bar      fighter, ♥ HP, stage and turn, 메뉴 (설정 · 전투에서 나가기; also the back button)
//   stage        layered street (src/art/battle-stage.js); every fighter is a silhouette:
//                the hero on the left, enemies on the right with HP and statuses under the feet
//   bottom left  will orb (ring = 혼향), skill and scroll draw piles
//   bottom       the hand as a fan: skill cards, a dividing line, scroll cards, then the red
//                필살 card when 혼향 is full
//   bottom right 턴 종료 and the discard pile
// Effects are pixelfx (src/battle/fx.js); sounds are pixelcore synth recipes (src/engine/sound.js).
// Portrait illustrations are never used here: they belong to dialogue only.
import { PAL } from '../art/palette.js';
import { buzz } from '../engine/haptics.js';
import { createBattleStage, FLOOR_Y } from '../art/battle-stage.js';
import {
  drawSilhouette, attackLunge, ATTACK_FRAMES, FRAME_TIME, IMPACT_FRAME, LAND_FRAMES,
} from '../art/silhouettes.js';
import { Button, panel, text, wrap, measure, leading } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';
import { EASE as ease, DUR, roll, breath } from '../engine/motion.js';
import { STATUSES, BATTLE_RULES } from '../data/statuses.js';
import { describeEffects, statusGlossary } from '../data/describe.js';
import { CATEGORY } from '../data/scrolls.js';
import { ENCOUNTERS, ENEMIES, buildEncounter, buildBattleOptions, buildPartyOptions, scrollDeckFor, STARTER_SCROLLS, fighterFor, scaledEnemy } from '../data/encounters.js';
import { drawDragon, DRAGON_PARTS, DRAGON_W } from '../art/dragon.js';
import { getDungeon, getBoss, roundEnemies, raidEnemies, isBossRound, exploreXp, EXPLORE, raidReward, roundCost, spendStamina, DIFFS } from '../data/modes.js';
import { createBattleFx, STATUS_FX } from '../battle/fx.js';
import { battleTrack, BOSS_MUSIC } from '../engine/music.js';
import { activeDeck } from '../data/collection.js';
import { getCharacter } from '../data/characters.js';
import { fighterForStage, fighterProfile, awardBattle, addXp, ensureGrowth, raidParty } from '../data/progression.js';
import { ROLE } from '../ui/color-aid.js';
import { drawPixelIcon, ARROW_W } from '../ui/icons.js';
import { CARD_W, CARD_H, KIND_COLOR, ICONS, drawIcon, paintCardFace, cardHint } from '../ui/card-face.js';
import {
  createBattle, playCard, playUltimate, endTurn, stepEnemy, canPlay, cardCost, needsTarget,
  aliveEnemies, isShaken, enemyHitDamage, addEnemy, stepAlly, nextAllySkill, allyKey, fieldFull, summons,
  aliveHeroes, setLead, cardOwner,
} from '../battle/engine.js';

/** True for an event target that is one of the player's fighters ('hero', or 'h0'..'h2' in a party). */
const isHeroKey = (k) => k === 'hero' || (typeof k === 'string' && /^h\d$/.test(k));

/** Fighters are drawn at one art pixel per logical pixel, the same scale as the effects. */
const SCALE = 1;
/** Where the fighters stand, laid out from the screen width (layoutStage). */
let HERO_X = 160;
const ENEMY_GAP = 76;
const ENEMY_OFFSETS = { 1: [0], 2: [-0.5, 0.5], 3: [-1, 0, 1], 4: [-1.5, -0.5, 0.5, 1.5] };
let ENEMY_CX = 448;
/** Space between party members (a party fight: three fighters stand in a row). */
let PARTY_DX = 58;
const ENEMY_STEP_DELAY = 0.7;
/** Enemy intents stay hidden: design/game-brief.md, Out of scope ("적 행동 예고 · 넣지 않음"). */
const SHOW_INTENT = false;
/** The fan: centre line, spread and how far the edge cards dip and turn. */
const FAN = { cx: 322, y: 306, maxStep: 44, span: 400, groupGap: 24, tilt: 0.001, dip: 0.00045, lift: 1.3 };
const ORB = { x: 44, y: 290, r: 21 };
const PILES = { skill: { x: 10, y: 320 }, scroll: { x: 38, y: 320 }, discard: { x: 606, y: 320 } };
const COACH = { x: 150, y: 24, w: 340 };

/** Places everything that hangs off the screen edges for the current width. */
function layoutStage() {
  HERO_X = Math.round(W * 0.25);
  PARTY_DX = Math.min(58, Math.round(W * 0.09));
  ENEMY_CX = Math.round(W * 0.7);
  FAN.cx = Math.round(W / 2) + 2;
  FAN.span = Math.min(W - 240, 460);
  PILES.discard.x = W - 34;
  COACH.x = Math.round(W / 2 - COACH.w / 2);
}
const DRAW_TIME = DUR.enter;
/** One attack (9 frames) and the moment in it the blow lands, when its numbers show. */
const ATK_TIME = ATTACK_FRAMES * FRAME_TIME;
const HIT_DELAY = IMPACT_FRAME * FRAME_TIME;
/** Companions stand this far right (slot 0) or left (slot 1) of the hero. */
const ALLY_DX = 76;
const ALLY_STEP_DELAY = 0.75;
/**
 * A companion's entrance: it dives in from the air leaving afterimages (dash), lands in a
 * superhero kneel and holds it (kneel), then stands up over LAND_FRAMES - 1 frames (rise each).
 */
const SUMMON = { dash: 0.3, kneel: 0.42, rise: 0.08, fromX: -70, fromY: -170, trail: 5, trailGap: 0.035 };
const SUMMON_TIME = SUMMON.dash + SUMMON.kneel + SUMMON.rise * (LAND_FRAMES - 1);
const DEFAULT_SIL = { height: 86, build: 1, hair: 'short', coat: 'jacket', acc: 'none' };


const CHIP = {
  buff: { fill: '#14202a', get border() { return ROLE.buff; }, arrow: 'up' },
  debuff: { fill: '#2a1414', get border() { return ROLE.debuff; }, arrow: 'down' },
  manifest: { fill: '#2a1430', border: '#b05ad6' },
  plain: { fill: '#1e1a1e', border: '#5a5058' },
};

/**
 * Chips for everything on a unit except guard: plain statuses, a broken mind, debuffs
 * (stacks · turns), the manifestation, buffs. Sits above `bottom` (over the fighter's head),
 * wrapping upward to a second row when it runs out of room.
 * @returns {{x:number, y:number, w:number, h:number}|null} the area used, for tapping
 */
function statusChips(ctx, u, x, bottom, maxW, align = 'left') {
  const name = (s) => (STATUSES[s] ? STATUSES[s].name : s);
  const items = [];
  if (u.broken) items.push({ main: '넋 나감', kind: 'manifest' });
  for (const [s, v] of Object.entries(u.statuses)) if (s !== 'guard' && v > 0) items.push({ main: `${name(s)}${v}`, kind: 'plain' });
  if (u.manifest) {
    const s = u.manifest.s === 'fear5' ? 'fear' : u.manifest.s;
    items.push({ main: `발현 ${name(s)}${u.manifest.s === 'fear5' ? '5' : ''}`, sub: u.manifest.turns, kind: 'manifest' });
  }
  for (const d of u.debuffs || []) items.push({ main: `${name(d.s)}${d.stacks}`, sub: d.turns, kind: 'debuff' });
  for (const [s, e] of Object.entries(u.buffs || {})) items.push({ main: `${name(s)}${e.stacks}`, sub: e.turns, kind: 'buff' });
  if (!items.length) return null;
  // a buff or debuff chip leads with a drawn arrow, so its meaning never rests on colour alone
  const lead = (it) => (CHIP[it.kind].arrow ? ARROW_W : 0);
  const widths = items.map((it) => measure(ctx, it.main, 10) + (it.sub != null ? measure(ctx, String(it.sub), 10) + 4 : 0) + 8 + lead(it));
  const rows = [[]];
  let used = 0;
  items.forEach((it, k) => {
    if (used + widths[k] > maxW && rows[rows.length - 1].length) { rows.push([]); used = 0; }
    rows[rows.length - 1].push(k);
    used += widths[k] + 2;
  });
  const nRows = Math.min(2, rows.length);
  const y = bottom - nRows * 16;
  rows.slice(0, 2).forEach((row, r) => {
    const total = row.reduce((a, k) => a + widths[k] + 2, -2);
    let cx = align === 'center' ? x - total / 2 : x;
    for (const k of row) {
      const it = items[k];
      const w = widths[k];
      const c = CHIP[it.kind];
      panel(ctx, cx, y + r * 16, w, 14, { fill: c.fill, border: c.border });
      if (c.arrow) drawPixelIcon(ctx, c.arrow, cx + 3, y + r * 16 + 4, it.kind === 'buff' ? '#8ac6e6' : '#e6a06a');
      text(ctx, it.main, cx + 4 + lead(it), y + r * 16 + 7, { size: 10, baseline: 'middle', color: PAL.ink, shadow: false });
      if (it.sub != null) text(ctx, String(it.sub), cx + w - 4, y + r * 16 + 7, { size: 10, align: 'right', baseline: 'middle', color: PAL.inkFaint, shadow: false });
      cx += w + 2;
    }
  });
  const h = nRows * 16;
  return { x: align === 'center' ? x - maxW / 2 : x, y, w: maxW, h };
}

/** Glossary lines for every status on a unit (the tap-to-read panel). */
function unitGlossary(u) {
  const keys = new Set();
  for (const [s, v] of Object.entries(u.statuses)) if (v > 0) keys.add(s);
  for (const d of u.debuffs || []) keys.add(d.s);
  if (u.manifest) keys.add(u.manifest.s === 'fear5' ? 'fear' : u.manifest.s);
  for (const s of Object.keys(u.buffs || {})) keys.add(s);
  return statusGlossary([...keys].map((s) => ({ t: 'status', s, v: 1 })));
}

function bar(ctx, x, y, w, h, frac, color, back = '#1a1418') {
  ctx.fillStyle = '#000'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = back; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color; ctx.fillRect(x, y, Math.round(w * Math.max(0, Math.min(1, frac))), h);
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
/** Seconds the victory and its rewards stay up before the story continues by itself. */
const WIN_HOLD = 2.6;

export function battleScene(game) {
  const faces = new Map();
  const sfx = (name, o) => game.sound && game.sound.play(name, o);

  const scene = {
    buttons: [],

    exit() { if (game.sound && game.sound.silence) game.sound.silence(); },
    /**
     * @param {{stageId?:string, resumeAt?:number, bg?:object, heroId?:string, mode?:'explore'|'raid', dungeonId?:string, round?:number, bossId?:string, diff?:string, resume?:boolean}} params
     *   a story battle by stageId; 탐색 by mode 'explore' + dungeonId (+ round); 단속 by mode
     *   'raid' + bossId + diff; resume returns from the menu's 설정 to the same fight
     */
    enter({ stageId, resumeAt = 0, bg, heroId, mode, dungeonId, round = 1, bossId, diff, resume, party }) {
      if (resume && this.b) { this.menu = false; this.playMusic(); this.buildButtons(); return; }
      this.menu = false;
      this.mode = null;
      if (mode === 'explore' && getDungeon(dungeonId)) this.mode = { kind: 'explore', dungeon: getDungeon(dungeonId), round, xp: 0, echo: 0, best: 0 };
      if (mode === 'raid' && getBoss(bossId) && DIFFS[diff]) this.mode = { kind: 'raid', boss: getBoss(bossId), diff, party: party || null };
      if (this.mode) {
        const m = this.mode;
        this.stageId = null;
        this.enc = { title: '', enemies: [], reinforce: [], hero: game.save.fighter || 'protagonist', scrolls: STARTER_SCROLLS };
        this.resumeAt = 0;
        this.bg = m.kind === 'explore' ? m.dungeon.bg : m.boss.bg;
        this.heroId = heroId;
        this.stage = createBattleStage(this.bg);
        if (!this.fx) this.fx = createBattleFx();
        this.start();
        this.playMusic();
        return;
      }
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
      this.playMusic();
    },

    /** A low, uneasy bed under every fight, and battle music (a boss's own piece, per phase). */
    playMusic() {
      const m = this.mode;
      const boss = m ? m.kind === 'raid' || isBossRound(m.round) : (this.enc.enemies || []).some((id) => ENEMIES[id] && ENEMIES[id].phase2);
      if (game.sound && game.sound.ambience) { game.sound.ambience('긴장감', { music: false }); game.sound.music(battleTrack(this.b ? this.b.enemies : this.enc.enemies, boss)); }
    },

    /** The mode's title for the top bar. */
    title() {
      const m = this.mode;
      if (!m) return this.enc.title;
      if (m.kind === 'explore') return `${m.dungeon.name} · ${m.round}라운드${isBossRound(m.round) ? ' 보스' : ''}`;
      return `${m.boss.name} · ${DIFFS[m.diff].name}`;
    },

    /** The screen width changed: fighters, fan, piles and buttons follow it. */
    layout() {
      layoutStage();
      if (this.b) { this.layoutEnemies(); this.buildButtons(); }
    },

    start() {
      layoutStage();
      const m = this.mode;
      ensureGrowth(game.save);
      // a many-part boss takes a party of up to three
      const partyIds = m && m.kind === 'raid' && m.boss.parts ? (m.party && m.party.length ? m.party : raidParty(game.save, m.boss.party)) : null;
      const heroId = partyIds ? partyIds[0] : this.heroId || (m ? game.save.fighter : fighterForStage(game.save, this.stageId)) || this.enc.hero;
      const profile = getCharacter(heroId) ? fighterProfile(game.save, heroId) : null;
      const opt = partyIds
        ? buildPartyOptions({
          party: partyIds, profiles: Object.fromEntries(partyIds.map((id) => [id, fighterProfile(game.save, id)])),
          scrolls: scrollDeckFor({ scrolls: STARTER_SCROLLS }, activeDeck(game.save)),
          enemies: raidEnemies(m.boss, m.diff), seed: 900 + m.boss.id.length * 7, rules: m.boss.rules,
        })
        : m
        ? buildBattleOptions({
          hero: heroId, profile, scrolls: scrollDeckFor({ scrolls: STARTER_SCROLLS }, activeDeck(game.save)),
          enemies: m.kind === 'explore' ? roundEnemies(m.dungeon, m.round) : raidEnemies(m.boss, m.diff),
          seed: m.kind === 'explore' ? 500 + m.round * 13 : 900 + m.boss.id.length * 7,
        })
        : buildEncounter(this.stageId, { heroId, deck: activeDeck(game.save), profile });
      this.b = createBattle(opt);
      this.fighter = fighterFor(heroId);
      this.fighters = partyIds ? partyIds.map((id) => fighterFor(id)) : null;
      this.fighterId = heroId;
      this.award = null;
      this.fx.clear();
      Object.assign(this, {
        sel: null, hover: null, target: aliveEnemies(this.b)[0].key, floaters: [], shake: 0, shakeAmp: 0,
        enemyTimer: 0, coach: null, seen: new Set(), queue: [],
        anim: Object.fromEntries((this.b.party ? this.b.party.map((x) => x.who) : ['hero']).map((k) => [k, { hit: 0, flash: 0, atk: -1 }])),
        allyTimer: 0, allyWindup: false, enemyWindup: false, holdDrain: 0, pendingUlt: false, allyObjs: new Map(), ghosts: [],
        joined: new Set(), banner: { text: `${this.b.turn}턴`, t: 1.2 }, lastPhase: 'player',
        arrivals: new Map(), known: new Set(), flying: [], drawDelay: 0, playedUlt: false, t: 0, wonT: 0, returning: false,
      });
      this.layoutEnemies();
      this.drainEvents();
      this.tip('start');
      this.buildButtons();
      sfx('turn');
    },

    layoutEnemies() {
      // a many-part boss fills the right of the screen; its parts sit where the art puts them
      this.dragonX = W - DRAGON_W;
      for (const e of this.b.enemies) {
        if (!e.group) continue;
        const p = DRAGON_PARTS[e.part];
        e.x = this.dragonX + p.x; e.y = FLOOR_Y + p.y;
        e.silhouette = { ...e.silhouette, height: p.h, hw: p.hw };
        if (this.anim[e.key] == null) this.anim[e.key] = { hit: 0, act: 0, fade: 1, flash: 0, atk: -1, join: 0 };
      }
      if (this.b.enemies.every((e) => e.group)) return;
      const xs = ENEMY_OFFSETS[Math.min(4, this.b.enemies.length)];
      // a boss (wide silhouette) holds the middle; the rest stand to either side of it
      const big = this.b.enemies.find((e) => !e.group && (e.silhouette.hw || 0) > 40);
      let side = 0;
      this.b.enemies.forEach((e, k) => {
        if (e.group) return;
        if (big) {
          if (e === big) e.x = ENEMY_CX;
          else { const n = side++; e.x = Math.round(ENEMY_CX + (n % 2 ? 1 : -1) * (1.3 + Math.floor(n / 2) * 0.9) * ENEMY_GAP); }
        } else e.x = Math.round(ENEMY_CX + xs[Math.min(k, xs.length - 1)] * ENEMY_GAP);
        if (this.anim[e.key] == null) this.anim[e.key] = { hit: 0, act: 0, fade: 1, flash: 0, atk: -1, join: e.joinedLate ? 1 : 0 };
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
      if (this.menu) {
        // the menu: keep going, settings (then back to this fight), or leave the fight
        this.buttons = [
          new Button({ x: W / 2 - 80, y: 142, w: 160, h: 28, label: '계속하기', kind: 'primary', onClick: () => this.toggleMenu(false) }),
          new Button({ x: W / 2 - 80, y: 178, w: 160, h: 28, label: '설정', onClick: () => this.director.go('settings', { from: 'battle' }) }),
          new Button({ x: W / 2 - 80, y: 214, w: 160, h: 28, label: '전투에서 나가기', accent: PAL.blood, onClick: () => this.leave() }),
        ];
        return;
      }
      this.buttons = [new Button({ x: W - 52, y: 2, w: 48, h: 18, label: '메뉴', size: 10, kind: 'text', onClick: () => this.toggleMenu(true) })];
      const m = this.mode;
      if (m && (b.phase === 'won' || b.phase === 'lost')) {
        const won = b.phase === 'won';
        if (m.kind === 'explore' && won) {
          const cost = roundCost(m.round + 1);
          this.buttons.push(new Button({ x: W / 2 - 124, y: 232, w: 120, h: 28, label: '그만하기', onClick: () => this.leave() }));
          this.buttons.push(new Button({ x: W / 2 + 4, y: 232, w: 120, h: 28, label: '계속 탐색', sub: cost ? `행동력 ${cost}` : '', kind: 'primary', onClick: () => this.nextRound() }));
        } else if (m.kind === 'explore') {
          this.buttons.push(new Button({ x: W / 2 - 60, y: 232, w: 120, h: 28, label: '탐색으로', kind: 'primary', onClick: () => this.leave() }));
        } else {
          const cost = m.boss.cost[m.diff];
          this.buttons.push(new Button({ x: W / 2 - 124, y: 232, w: 120, h: 28, label: '단속으로', onClick: () => this.leave() }));
          this.buttons.push(new Button({ x: W / 2 + 4, y: 232, w: 120, h: 28, label: '다시 도전', sub: `행동력 ${cost}`, kind: won ? 'ghost' : 'primary', onClick: () => this.retryRaid() }));
        }
      } else if (b.phase === 'won') {
        // no button: the story picks up by itself, or at once on a tap
      } else if (b.phase === 'lost') {
        this.buttons.push(new Button({ x: W / 2 - 114, y: 214, w: 110, h: 28, label: '다시 하기', kind: 'primary', onClick: () => this.start() }));
        this.buttons.push(new Button({ x: W / 2 + 4, y: 214, w: 110, h: 28, label: '스토리로', onClick: () => this.director.go('story') }));
      } else {
        this.endBtn = new Button({ x: W - 88, y: W < 600 ? 238 : 270, w: 82, h: 26, label: '턴 종료', size: 12, kind: 'primary', onClick: () => this.pressEnd() });
        this.buttons.push(this.endBtn);
      }
    },

    /** Opens or closes the menu (the fight waits while it is open). */
    toggleMenu(on = !this.menu) {
      if (on && this.b.phase !== 'player' && this.b.phase !== 'enemy') return;
      this.menu = on;
      this.sel = null;
      this.buildButtons();
    },

    /** The back button: the menu opens, or closes when open. After the fight it leaves. */
    back() {
      const b = this.b;
      if (b.phase === 'won' || b.phase === 'lost') { if (this.mode || b.phase === 'lost') this.leave(); else this.returnToStory(); return true; }
      this.toggleMenu();
      return true;
    },

    /** Leaves the fight for where it came from: the story, 탐색 or 단속. */
    leave() {
      const m = this.mode;
      if (m && m.kind === 'explore') {
        if (m.xp) this.director.notify(`탐색 종료 · ${m.best}라운드까지 · 경험치 +${m.xp}${m.echo ? ` · 잔향석 +${m.echo}` : ''}`, 3);
        this.director.go('explore');
      } else if (m) this.director.go('raid', { bossId: m.boss.id });
      else this.director.go('story');
    },

    /** 탐색: the next round, after paying for it. */
    nextRound() {
      const m = this.mode;
      const cost = roundCost(m.round + 1);
      if (cost && !spendStamina(game.save, cost)) { this.director.notify('행동력이 모자라요'); return; }
      game.persist();
      m.round += 1;
      this.start();
      this.playMusic();
    },

    /** 단속: the same boss again, after paying for it. */
    retryRaid() {
      const m = this.mode;
      if (!spendStamina(game.save, m.boss.cost[m.diff])) { this.director.notify('행동력이 모자라요'); return; }
      game.persist();
      this.start();
      this.playMusic();
    },

    // ---------- where things are ----------

    /** The fighter's look for a hero key ('hero' or a party member's 'h0'..'h2'). */
    fighterOf(who) { return this.fighters && isHeroKey(who) && who !== 'hero' ? this.fighters[+who.slice(1)] : this.fighter; },

    /** Where a fighter stands: the lone hero at HERO_X; a party in a row, member 0 in front. */
    heroX(who) { return this.b.party && who && who !== 'hero' ? HERO_X + (1 - +who.slice(1)) * PARTY_DX : HERO_X; },

    /** A fighter's feet and height (default: whoever is acting now). */
    heroFoot(who = this.b.hero.who) { return { x: this.heroX(who), y: FLOOR_Y, h: (this.fighterOf(who).silhouette || DEFAULT_SIL).height * SCALE }; },

    /** Where a companion in a field slot stands (beyond the party's row in a party fight). */
    allyX(slot) { const d = this.b && this.b.party ? PARTY_DX * 2 : ALLY_DX; return HERO_X + (slot === 0 ? d : -d); },

    unitPos(target) {
      if (isHeroKey(target)) return this.heroFoot(target);
      if (typeof target === 'string' && target[0] === 'a') {
        const a = this.allyObjs.get(target);
        return a ? { x: this.allyX(a.slot), y: FLOOR_Y, h: a.silhouette.height * SCALE } : null;
      }
      const e = this.b.enemies[target];
      return e ? { x: e.x, y: e.group ? e.y : FLOOR_Y, h: e.silhouette.height * SCALE } : null;
    },

    /** The cards in the fan, in draw order, with their resting place. */
    handSlots() {
      const b = this.b;
      const items = [];
      for (const kind of ['skill', 'scroll']) b.piles[kind].hand.forEach((it, i) => items.push({ kind, index: i, card: it.card, uid: it.uid }));
      if (b.phase === 'player') {
        if (b.party) b.party.forEach((m, i) => { if (!m.down && m.ultReady) items.push({ kind: 'ult', index: i, card: m.ultimate, uid: `ult${i}` }); });
        else if (b.hero.ultReady) items.push({ kind: 'ult', index: 0, card: b.hero.ultimate, uid: 'ult' });
      }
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
            const heroHit = isHeroKey(ev.target);
            const allyHit = typeof ev.target === 'string' && ev.target[0] === 'a';
            this.float(head, ev.v ? `-${ev.v}` : (ev.blocked ? '막음' : '0'), heroHit || allyHit ? ROLE.hurt : PAL.ink, ev.v >= 14);
            if (ev.blocked && ev.v) this.float({ x: head.x, y: head.y + 14 }, `방어 ${ev.blocked}`, PAL.gear);
            const flip = !heroHit && !allyHit;
            if (!ev.v && ev.blocked) { this.fx.spawn('block', pos.x, pos.y, { height: pos.h, flip }); sfx('block'); break; }
            const kind = this.playedUlt || ev.v >= 14 ? 'crit' : ev.v >= 7 ? 'hit' : 'spark';
            this.fx.spawn(kind, pos.x, pos.y, { height: pos.h, flip });
            if (heroHit) {
              const ha = this.anim[ev.target];
              if (ha) { ha.hit = 0.32; ha.flash = 0.2; }
              sfx('hurt'); this.kick(0.25, 3); buzz(game.save, 'hit');
            } else if (allyHit) {
              const a = this.anim[ev.target];
              if (a) { a.hit = 0.32; a.flash = 0.2; }
              sfx('hurt', { pitch: 1.15 });
            } else {
              const a = this.anim[ev.target];
              if (a) { a.hit = 0.32; a.flash = 0.18; }
              sfx(kind === 'spark' ? 'hit' : 'heavy', { pitch: 0.95 + (ev.target % 3) * 0.05 });
              if (kind === 'crit') this.kick(0.3, 4);
            }
            break;
          }
          case 'heal':
            if (pos) { this.float(head, `+${ev.v}`, ROLE.heal); this.fx.spawn('heal', pos.x, pos.y, { height: pos.h }); sfx('heal'); }
            break;
          case 'sanity': {
            const hp = this.heroFoot(ev.hw);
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
              this.fx.spawn(STATUS_FX[ev.s], pos.x, pos.y, { height: pos.h, flip: !isHeroKey(ev.target) });
              sfx(ev.s === 'guard' ? 'block' : buff ? 'buff' : 'debuff');
            }
            break;
          }
          case 'miss': if (head) this.float(head, { stun: '기절', mind: '넋 나감', miss: '빗나감' }[ev.reason] || '빗나감', PAL.amberHi); break;
          case 'manifest': {
            if (!pos) break;
            const nm = STATUSES[ev.s === 'fear5' ? 'fear' : ev.s];
            this.float({ x: head.x, y: head.y - 28 }, `발현 · ${nm ? nm.name : ev.s}${ev.s === 'fear5' ? ' 5' : ''}`, '#d68af0', true);
            this.fx.spawn('bleed', pos.x, pos.y, { height: pos.h, flip: !isHeroKey(ev.target) });
            sfx('debuff', { pitch: 0.7 }); this.kick(0.3, 3);
            break;
          }
          case 'manifestEnd': if (head) this.float({ x: head.x, y: head.y - 14 }, '발현 끝', PAL.inkDim); break;
          case 'blocked': if (head) this.float({ x: head.x, y: head.y - 14 }, '발현 중 · 안 걸림', PAL.inkDim); break;
          case 'evict': if (head) this.float({ x: head.x, y: head.y - 2 }, `${STATUSES[ev.s] ? STATUSES[ev.s].name : ev.s} 밀려남`, PAL.inkDim); break;
          case 'buffFull': if (head) { this.float({ x: head.x, y: head.y - 28 }, `${STATUSES[ev.s] ? STATUSES[ev.s].name : ev.s} 가득`, '#8ac6e6', true); sfx('buff', { pitch: 1.2 }); } break;
          case 'mind': if (head) this.float({ x: head.x + 26, y: head.y + 10 }, `정신력 ${ev.v}`, '#9a6ad6'); break;
          case 'mindBreak': if (head) { this.float({ x: head.x, y: head.y - 28 }, '넋이 나갔다', '#d68af0', true); sfx('sanity'); } break;
          case 'mindRestore': if (head) this.float({ x: head.x, y: head.y - 14 }, '정신 차림', '#b6a6e6'); break;
          case 'dazed': { const hp = this.heroFoot(ev.hw); this.float({ x: hp.x, y: hp.y - hp.h - 34 }, '멍함 · 공격력 −30%', '#9a6ad6'); break; }
          case 'act': { const a = this.anim[ev.target]; if (a && a.atk < 0) a.act = 0.38; break; }
          case 'phase': {
            // the boss rises again: new look, summons step in beside it
            this.b.enemies.forEach((x) => { if (this.anim[x.key] == null) x.joinedLate = true; });
            this.layoutEnemies();
            const np = this.unitPos(ev.target);
            if (np) this.fx.spawn('kill', np.x, np.y, { height: np.h });
            this.banner = { text: `${ev.name} · 2페이즈`, t: 1.6 };
            sfx('ult'); this.kick(0.6, 6);
            { const risen = this.b.enemies.find((x) => x.key === ev.target); if (risen && BOSS_MUSIC[risen.id] && game.sound) game.sound.music(BOSS_MUSIC[risen.id][1]); }
            break;
          }
          case 'join':
            this.b.enemies.forEach((x) => { if (this.anim[x.key] == null) x.joinedLate = true; });
            this.layoutEnemies();
            break;
          case 'kill':
            if (pos) this.fx.spawn('kill', pos.x, pos.y, { height: pos.h });
            sfx('kill'); this.tip('kill');
            break;
          case 'panic': { const hp = this.heroFoot(ev.hw); this.float({ x: hp.x, y: hp.y - hp.h - 20 }, '공황', PAL.bloodHi); sfx('debuff'); break; }
          case 'cleanse': { const hp = this.heroFoot(ev.hw); this.fx.spawn('buff', hp.x, hp.y, { height: hp.h }); break; }
          case 'burn': this.director.notify(`손패가 가득 차서 「${ev.name}」이(가) 불탔어요`); break;
          case 'emptyDeck': this.director.notify(`${ev.kind === 'skill' ? '스킬' : '스크롤'} 덱이 비었어요 · 정신력 −${BATTLE_RULES.emptyDeckSanityLoss}`); break;
          case 'reshuffle': this.director.notify(`쓴 ${ev.kind === 'skill' ? '스킬' : '스크롤'} 카드를 다시 섞어 덱에 넣었어요`); break;
          case 'ultReady': { const hp = this.heroFoot(ev.hw); this.tip('ult'); this.float({ x: hp.x, y: hp.y - hp.h - 20 }, '혼향 가득', PAL.amberHi); sfx('buff', { pitch: 0.8 }); break; }
          case 'turret': case 'turretAct': { const hp = this.heroFoot(ev.hw); this.float({ x: hp.x + 56, y: hp.y - hp.h + 20 }, ev.name, '#8ac6e6'); break; }
          case 'ally': {
            const a = b.allies.find((x) => allyKey(x) === ev.target);
            if (a) this.allyObjs.set(ev.target, a);
            this.anim[ev.target] = { hit: 0, act: 0, flash: 0, atk: -1, summon: 0, landed: false };
            sfx('summon');
            break;
          }
          case 'allyAct': {
            const a = this.allyObjs.get(ev.target);
            if (head && a) this.float({ x: head.x, y: head.y - 10 }, ev.final ? `강화 · ${ev.skill}` : ev.skill, ev.final ? PAL.amberHi : a.color, ev.final);
            if (ev.final) sfx('buff', { pitch: 1.3 });
            break;
          }
          case 'taunt': if (head) this.float({ x: head.x, y: head.y - 24 }, '도발', '#e6a64a'); break;
          case 'allyDown': case 'allyLeave': {
            const a = this.allyObjs.get(ev.target);
            if (!a) break;
            if (head) this.float({ x: head.x, y: head.y - 10 }, ev.type === 'allyDown' ? '쓰러졌다' : '임무 끝', ev.type === 'allyDown' ? PAL.bloodHi : PAL.inkDim);
            this.ghosts.push({ key: ev.target, ally: a, kind: ev.type, t: 0 });
            if (ev.type === 'allyDown') sfx('kill', { pitch: 1.2 });
            break;
          }
          case 'heroDown':
            if (head) this.float({ x: head.x, y: head.y - 10 }, `${ev.name} 쓰러짐`, PAL.bloodHi, true);
            if (pos) this.fx.spawn('kill', pos.x, pos.y, { height: pos.h });
            sfx('kill', { pitch: 0.8 }); this.kick(0.4, 4);
            break;
          case 'partBreak':
            if (head) this.float({ x: head.x, y: head.y - 24 }, ev.text || `${ev.name} 파괴`, PAL.amberHi, true);
            this.banner = { text: ev.text || `${ev.name} 파괴`, t: 1.6 };
            sfx('ult', { pitch: 0.7 }); this.kick(0.6, 6);
            break;
          case 'turn': this.banner = { text: `${ev.turn}턴`, t: 1.1 }; sfx('turn'); break;
          case 'won': sfx('win'); this.giveAward(); break;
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
        const anyPlayable = ['skill', 'scroll'].some((k) => b.piles[k].hand.some((_, i) => canPlay(b, k, i))) || aliveHeroes(b).some((x) => x.ultReady);
        if (!anyPlayable && b.cardsPlayed > 0) this.tip('noWill');
      }
    },

    /** Begins the hero's turn bits the engine leaves to the story: reinforcements and tips. */
    onTurnStart() {
      const b = this.b;
      for (const r of this.enc.reinforce || []) {
        if (r.turn === b.turn && !this.joined.has(r)) {
          this.joined.add(r);
          addEnemy(b, { id: r.enemy, ...scaledEnemy(ENEMIES[r.enemy], this.stageId, this.enc) });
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
      if (kind === 'ult' && !this.ultHero(index).ultReady) return;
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
      const c = kind === 'ult' ? { card: this.ultHero(index).ultimate } : b.piles[kind].hand[index];
      if (!c) return;
      const from = slot ? this.placed(slot) : { x: FAN.cx, y: FAN.y, rot: 0, s: 1 };
      this.playedUlt = kind === 'ult';
      const ok = kind === 'ult' ? playUltimate(b, targetKey, b.party ? index : undefined) : playCard(b, kind, index, targetKey);
      if (!ok) {
        this.playedUlt = false;
        sfx('back');
        const full = kind !== 'ult' && summons(c.card) && fieldFull(b);
        const who = kind === 'ult' ? this.ultHero(index) : cardOwner(b, c);
        this.director.notify(who && who.panicTurn ? `${b.party ? `${who.name}은(는) ` : ''}공황 상태라 이번 턴엔 카드를 못 써요`
          : full ? `동료는 필드에 ${b.rules.allyMax}명까지만 설 수 있어요` : '의지가 모자라요');
        return;
      }
      const attack = c.card.effects.some((e) => e.t === 'dmg');
      const tgt = attack && needsTarget(c.card) ? this.unitPos(targetKey) : null;
      this.flying.push({ face: this.face(c.card, kind, true), x: from.x, y: from.y, rot: from.rot, s: from.s,
        to: tgt ? { x: tgt.x, y: tgt.y - tgt.h / 2 } : { x: from.x, y: from.y - 90 }, t: 0 });
      this.sel = null;
      this.hover = null;
      if (attack) this.startAttack(b.hero.who);
      if (kind === 'ult') {
        const hp = this.heroFoot();
        this.fx.spawn('ult', hp.x, hp.y, { height: hp.h });
        sfx('ult'); this.kick(0.5, 5);
      }
      buzz(game.save, 'card');
      this.tip('played');
      if (kind === 'scroll') this.tip('scroll');
      // an attack's numbers wait for the frame the blow lands on
      if (attack) { this.holdDrain = HIT_DELAY; this.pendingUlt = kind === 'ult'; } else this.afterAction();
      this.playedUlt = false;
    },

    /** Whose 혼향 ultimate an 'ult' hand slot is: a party member by index, else the hero. */
    ultHero(index) { return this.b.party ? this.b.party[index] || this.b.hero : this.b.hero; },

    /** Starts a fighter's 9-frame attack (hero, enemy key or companion key). */
    startAttack(key) {
      const a = this.anim[key];
      if (a) { a.atk = 0; a.act = 0; }
    },

    /** The attack frame a fighter shows now, or null when it is not attacking. */
    attackFrame(a) { return a && a.atk >= 0 ? Math.min(ATTACK_FRAMES - 1, Math.floor(a.atk / FRAME_TIME)) : null; },

    /** The next living enemy to act, and whether its action is a blow it can land. */
    nextEnemy() {
      const b = this.b;
      for (let k = b.enemyCursor; k < b.enemies.length; k++) {
        const e = b.enemies[k];
        if (e.dead || (e.group && !(e.intents && e.intents.length))) continue;
        const acts = e.group ? e.intents : [e.intent];
        return { e, strikes: acts.some((a) => a && a.dmg) && !e.statuses.stun && e.broken !== 1 };
      }
      return null;
    },

    /** Seconds until the last companion's entrance is over. */
    summonLeft() {
      let left = 0;
      for (const a of this.b.allies) { const an = this.anim[allyKey(a)]; if (an) left = Math.max(left, SUMMON_TIME - an.summon); }
      return left;
    },

    pressEnd() {
      const b = this.b;
      if (b.phase !== 'player') return;
      this.sel = null;
      this.tip('intent');
      this.holdDrain = 0;
      endTurn(b);
      // companions go first, once they have finished landing
      this.allyTimer = Math.max(0.45, this.summonLeft() + 0.35);
      this.allyWindup = false;
      this.enemyTimer = 0.45;
      this.enemyWindup = false;
      this.afterAction();
    },

    /** Back to the story right after the battle's beat. */
    returnToStory() {
      if (this.returning) return;
      this.returning = true;
      this.director.go('dialogue', { stageId: this.stageId, at: this.resumeAt });
    },

    update(dt) {
      const b = this.b;
      this.t += dt;
      if (this.menu) return;
      if (b.phase === 'won') { this.wonT += dt; if (!this.mode && this.wonT >= WIN_HOLD) this.returnToStory(); }
      this.fx.update(dt);
      this.floaters.forEach((f) => { f.t -= dt; f.y -= dt * 18; });
      this.floaters = this.floaters.filter((f) => f.t > 0);
      this.flying.forEach((f) => { f.t += dt; });
      this.flying = this.flying.filter((f) => f.t < 0.34);
      if (this.shake > 0) { this.shake -= dt; if (this.shake <= 0) this.shakeAmp = 0; }
      if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
      if (this.coach) this.coach.t += dt;
      if (this.holdDrain > 0) {
        this.holdDrain -= dt;
        if (this.holdDrain <= 0) { this.playedUlt = this.pendingUlt; this.afterAction(); this.playedUlt = false; }
      }
      for (const [key, a] of Object.entries(this.anim)) {
        for (const k of ['hit', 'act', 'flash']) if (a[k]) a[k] = Math.max(0, a[k] - dt);
        if (a.join) a.join = Math.max(0, a.join - dt * 2.5);
        if (a.atk >= 0) { a.atk += dt; if (a.atk >= ATK_TIME) a.atk = -1; }
        if (a.summon != null && a.summon < SUMMON_TIME) {
          a.summon += dt;
          if (!a.landed && a.summon >= SUMMON.dash) {
            a.landed = true;
            const pos = this.unitPos(key);
            if (pos) this.fx.spawn('kill', pos.x, pos.y, { height: 24 });
            sfx('land'); this.kick(0.22, 3);
          }
        }
      }
      this.ghosts.forEach((g) => { g.t += dt; });
      this.ghosts = this.ghosts.filter((g) => g.t < 0.7);
      for (const e of b.enemies) if (e.dead) this.anim[e.key].fade = Math.max(0, this.anim[e.key].fade - dt * 1.4);
      this.trackDraws(dt);
      // hover follows the pointer (touch screens simply never hover)
      const p = this.director && this.director.pointer;
      this.hover = p && b.phase === 'player' && p.y > 250 ? this.cardAt(p) : null;
      if (b.phase === 'ally') {
        this.allyTimer -= dt;
        const a = b.allies[b.allyCursor];
        if (!this.allyWindup && this.allyTimer <= HIT_DELAY && a) {
          this.allyWindup = true;
          if (nextAllySkill(b, a).effects.some((e) => e.t === 'dmg')) this.startAttack(allyKey(a));
          else if (this.anim[allyKey(a)]) this.anim[allyKey(a)].act = 0.38;
        }
        if (this.allyTimer <= 0) {
          this.allyWindup = false;
          stepAlly(b);
          this.allyTimer = ALLY_STEP_DELAY;
          this.enemyTimer = ENEMY_STEP_DELAY * 0.6;
          this.enemyWindup = false;
          this.afterAction();
        }
      }
      if (b.phase === 'enemy') {
        this.enemyTimer -= dt;
        if (!this.enemyWindup && this.enemyTimer <= HIT_DELAY) {
          this.enemyWindup = true;
          const n = this.nextEnemy();
          if (n && n.strikes) this.startAttack(n.e.key);
        }
        if (this.enemyTimer <= 0) {
          this.enemyWindup = false;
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
      this.drawAllies(ctx, t);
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
        const k = ease(Math.min(1, f.t / DUR.enter));
        this.drawFace(ctx, f.face, f.x + (f.to.x - f.x) * k, f.y + (f.to.y - f.y) * k, f.rot * (1 - k), f.s * (1 - 0.5 * k), 1 - k * 0.9);
      }
      if (this.sel) this.drawDetail(ctx);
      if (this.info) this.drawInfo(ctx);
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
      if (this.menu) {
        ctx.fillStyle = PAL.scrim;
        ctx.fillRect(0, 0, W, H);
        panel(ctx, W / 2 - 100, 100, 200, 156, {});
        ctx.fillStyle = PAL.amber; ctx.fillRect(W / 2 - 12, 100, 24, 2);
        text(ctx, '메뉴', W / 2, 116, { size: 12, bold: true, align: 'center' });
      }
    },

    drawTopBar(ctx) {
      const h = this.b.hero;
      const f = this.fighterOf(h.who);
      ctx.fillStyle = PAL.veil;
      ctx.fillRect(0, 0, W, 20);
      ctx.fillStyle = '#2a2228'; ctx.fillRect(0, 20, W, 1);
      text(ctx, h.name, 8, 4, { size: 12, bold: true, color: f.color || PAL.ink });
      const nw = measure(ctx, h.name, 12, true);
      text(ctx, this.b.party ? '파티 대표' : f.title || '', 14 + nw, 6, { size: 10, color: PAL.inkFaint, shadow: false });
      const hx = 196;
      drawIcon(ctx, ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'], hx, 7, 1, PAL.bloodHi);
      text(ctx, `${h.hp}/${h.maxHp}`, hx + 11, 4, { size: 12, color: PAL.bloodHi });
      text(ctx, `${this.title()} · ${this.b.turn}턴`, W - 64, 5, { size: 10, align: 'right', color: PAL.inkDim, shadow: false });
      // turrets ride along under the bar (companions stand on the field)
      this.b.turrets.forEach((a, k) => {
        const label = `포탑 ${a.name} ${a.turns}`;
        const w = measure(ctx, label, 10) + 10;
        panel(ctx, 6, 24 + k * 16, w, 14, { fill: '#142018', border: '#3c7a52' });
        text(ctx, label, 11, 31 + k * 16, { size: 10, baseline: 'middle', color: PAL.ink, shadow: false });
      });
    },

    /** Idle breath in held whole-pixel steps (pixelcore: motion in whole px), offset per fighter. */
    bob(t, phase) { return Math.floor((t * 1.6 + phase) % 2) ? SCALE : 0; },

    drawHero(ctx, t) {
      const b = this.b;
      // a party draws back to front: the last member furthest back
      const list = b.party ? b.party.slice().reverse() : [b.hero];
      for (const h of list) this.drawOneHero(ctx, t, h);
    },

    drawOneHero(ctx, t, h) {
      const b = this.b;
      const who = h.who;
      const a = this.anim[who] || { hit: 0, flash: 0, atk: -1 };
      const f = this.fighterOf(who);
      const rec = f.silhouette || DEFAULT_SIL;
      const hx = this.heroX(who);
      if (h.down) {
        ctx.save(); ctx.globalAlpha *= 0.45;
        drawSilhouette(ctx, rec, '#3a3036', hx, FLOOR_Y + 2, SCALE, { lying: true });
        ctx.restore();
        return;
      }
      const frame = this.attackFrame(a);
      const lunge = frame != null ? attackLunge(rec, frame) * SCALE : 0;
      const knock = a.hit > 0 ? -Math.round((a.hit / 0.32) * 4) * SCALE : 0;
      const shakeP = h.panic ? Math.round(Math.sin(t * 40)) * SCALE : 0;
      const x = hx + lunge + knock + shakeP;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x - 30, FLOOR_Y - 2, 60, 3); ctx.fillRect(x - 22, FLOOR_Y - 3, 44, 5);
      const rim = a.flash > 0 ? '#ffffff' : h.panic ? '#9a6ad6' : (f.color || PAL.amber);
      const won = b.phase === 'won' ? -SCALE : 0;
      const phase = b.party ? b.party.indexOf(h) * 0.5 : 0;
      drawSilhouette(ctx, rec, rim, x, FLOOR_Y + 4 - (frame != null ? 0 : this.bob(t, phase)) + won, SCALE, { frame });
      if (a.flash > 0 && game.save.settings.shake) { ctx.fillStyle = `rgba(200,30,30,${(a.flash * 1.5).toFixed(2)})`; ctx.fillRect(x - 24, FLOOR_Y - rec.height * SCALE - 4, 48, rec.height * SCALE + 4); }
    },

    /** Companions on the field (and ones fading away), with their entrance when new. */
    drawAllies(ctx, t) {
      const b = this.b;
      const list = [
        ...b.allies.map((a) => ({ a, key: allyKey(a), fade: 1 })),
        ...this.ghosts.map((g) => ({ a: g.ally, key: g.key, fade: 1 - g.t / 0.7, kind: g.kind })),
      ];
      for (const { a, key, fade, kind } of list) {
        const an = this.anim[key] || {};
        const rec = a.silhouette;
        const hx = this.allyX(a.slot);
        const s = an.summon == null ? SUMMON_TIME : an.summon;
        ctx.save();
        ctx.globalAlpha = Math.max(0, fade);
        if (s < SUMMON.dash) {
          // the dive: a straight line in from high up, faster as it falls, afterimages behind
          const at = (u) => { const k = Math.max(0, u) / SUMMON.dash; const e = k * k; return { x: hx + SUMMON.fromX * (1 - e), y: FLOOR_Y + 4 + SUMMON.fromY * (1 - e) }; };
          for (let j = SUMMON.trail; j >= 1; j--) {
            const p = at(s - j * SUMMON.trailGap);
            ctx.globalAlpha = 0.45 * (1 - j / (SUMMON.trail + 1));
            drawSilhouette(ctx, rec, a.color, p.x, p.y, SCALE, { frame: 3 });
          }
          const p = at(s);
          const tail = at(s - SUMMON.trail * SUMMON.trailGap);
          ctx.globalAlpha = 0.5;
          ctx.strokeStyle = a.color; ctx.lineWidth = 1;
          for (const dx of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(tail.x + dx, tail.y - rec.height); ctx.lineTo(p.x + dx, p.y - rec.height * 0.6); ctx.stroke(); }
          ctx.globalAlpha = 1;
          drawSilhouette(ctx, rec, '#ffffff', p.x, p.y, SCALE, { frame: 3 });
          ctx.restore();
          continue;
        }
        const frame = this.attackFrame(an);
        const lunge = frame != null ? attackLunge(rec, frame) * SCALE
          : an.act > 0 ? Math.round(Math.sin((1 - an.act / 0.38) * Math.PI) * 8) * SCALE : 0;
        const knock = an.hit > 0 ? -Math.round((an.hit / 0.32) * 4) * SCALE : 0;
        const sink = kind === 'allyDown' ? Math.round((1 - fade) * 8) : kind === 'allyLeave' ? -Math.round((1 - fade) * 10) : 0;
        const x = hx + lunge + knock;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(x - 22, FLOOR_Y - 2, 44, 3); ctx.fillRect(x - 16, FLOOR_Y - 3, 32, 5);
        const rim = an.flash > 0 ? '#ffffff' : a.color;
        const foot = FLOOR_Y + 4 + sink;
        if (s < SUMMON_TIME) {
          const k = s - SUMMON.dash;
          const lf = k < SUMMON.kneel ? 0 : Math.min(LAND_FRAMES - 1, 1 + Math.floor((k - SUMMON.kneel) / SUMMON.rise));
          drawSilhouette(ctx, rec, rim, x, foot, SCALE, { pose: 'land', frame: lf });
        } else {
          drawSilhouette(ctx, rec, rim, x, foot - (frame != null || kind ? 0 : this.bob(t, 0.3 + a.slot)), SCALE, { frame });
        }
        ctx.restore();
      }
    },

    /** The many-part boss: one drawing, each part flashing, flinching and lunging on its own. */
    drawDragonBoss(ctx, t) {
      const b = this.b;
      const parts = b.enemies.filter((e) => e.group);
      if (!parts.length) return;
      const broken = {}; const flash = {}; const nudge = {};
      for (const e of parts) {
        const a = this.anim[e.key] || {};
        const frame = this.attackFrame(a);
        broken[e.part] = e.dead;
        flash[e.part] = a.flash || 0;
        const lunge = frame != null ? -Math.round(Math.sin((frame / (ATTACK_FRAMES - 1)) * Math.PI) * 14) : a.act > 0 ? -Math.round(Math.sin((1 - a.act / 0.38) * Math.PI) * 8) : 0;
        nudge[e.part] = lunge + (a.hit > 0 ? Math.round((a.hit / 0.32) * 4) : 0);
      }
      drawDragon(ctx, this.dragonX, FLOOR_Y + 4, { t, broken, flash, nudge });
      const tgt = parts.find((e) => e.key === this.target && !e.dead);
      if (tgt && b.phase === 'player' && aliveEnemies(b).length > 1) this.drawReticle(ctx, tgt.x, tgt, t, tgt.y);
    },

    drawEnemies(ctx, t) {
      const b = this.b;
      this.drawDragonBoss(ctx, t);
      for (const e of b.enemies) {
        const a = this.anim[e.key];
        if (e.group || !a || a.fade <= 0) continue;
        const targeted = e.key === this.target && !e.dead && b.phase === 'player' && aliveEnemies(b).length > 1;
        const frame = this.attackFrame(a);
        const lunge = frame != null ? -attackLunge(e.silhouette, frame) * SCALE
          : a.act > 0 ? -Math.round(Math.sin((1 - a.act / 0.38) * Math.PI) * 11) * SCALE : 0;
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
        drawSilhouette(ctx, e.silhouette, rim, x, FLOOR_Y + 4 - (frame != null ? 0 : this.bob(t, 0.7 + e.key * 0.6)) + sink, SCALE, { flip: true, frame });
        ctx.restore();
      }
    },

    drawReticle(ctx, x, e, t, floor = FLOOR_Y) {
      const top = floor - e.silhouette.height * SCALE - 8;
      const half = e.group ? e.silhouette.hw : 34;
      const l = x - half; const r = x + half; const bt = floor + 2;
      const o = breath(t) >= 0.5 ? 1 : 0; // the target brackets step in and out on the shared breath
      ctx.fillStyle = PAL.amber;
      for (const [px, py, dx, dy] of [[l, top, 1, 1], [r, top, -1, 1], [l, bt, 1, -1], [r, bt, -1, -1]]) {
        ctx.fillRect(px - (dx < 0 ? 8 : 0) + dx * o, py - (dy < 0 ? 2 : 0) + dy * o, 8, 2);
        ctx.fillRect(px - (dx < 0 ? 2 : 0) + dx * o, py - (dy < 0 ? 8 : 0) + dy * o, 2, 8);
      }
    },

    /** HP under every fighter's feet; the hero's sanity just below it. */
    drawUnitBars(ctx) {
      const b = this.b;
      const r = b.rules;
      this.chipZones = [];
      if (b.party) this.drawPartyBars(ctx);
      else {
        const h = b.hero;
        const hx = HERO_X - 40;
        if (h.statuses.guard) this.guardBadge(ctx, hx - 16, FLOOR_Y + 5, h.statuses.guard);
        bar(ctx, hx, FLOOR_Y + 8, 80, 6, h.hp / h.maxHp, PAL.bloodHi);
        text(ctx, `${h.hp}/${h.maxHp}`, HERO_X, FLOOR_Y + 6, { size: 10, align: 'center', color: PAL.ink });
        bar(ctx, hx, FLOOR_Y + 18, 80, 3, h.sanity / r.sanityMax, h.sanity < r.sanityShaken ? '#9a6ad6' : '#b6a6e6');
        const mood = h.panic ? ' 공황' : isShaken(b) ? ' 동요' : h.sanity <= r.sanityDazed ? ' 멍함' : '';
        const sanLabel = `정신력 ${h.sanity}${mood}`;
        text(ctx, sanLabel, hx, FLOOR_Y + 23, { size: 10, color: mood ? '#b68ae6' : PAL.inkDim });
        const hp = this.heroFoot();
        const hz = statusChips(ctx, h, HERO_X, hp.y - hp.h - 8, 170, 'center');
        if (hz) this.chipZones.push({ ...hz, unit: h });
      }
      for (const al of b.allies) {
        const an = this.anim[allyKey(al)];
        if (an && an.summon != null && an.summon < SUMMON.dash) continue;
        const x = this.allyX(al.slot);
        const bw = 40;
        bar(ctx, x - bw / 2, FLOOR_Y + 8, bw, 4, al.hp / al.maxHp, ROLE.allyHp);
        text(ctx, al.name, x, FLOOR_Y + 13, { size: 10, align: 'center', color: al.taunt ? '#e6a64a' : al.color });
        // one pip per turn left; the last one (the enhanced turn) in amber
        const left = al.turns - al.acts;
        for (let k = 0; k < al.turns; k++) {
          ctx.fillStyle = k >= left ? '#2a2226' : k === left - 1 && left === 1 ? PAL.amberHi : '#8ac6e6';
          ctx.fillRect(x - (al.turns * 6) / 2 + k * 6 + 1, FLOOR_Y + 26, 4, 3);
        }
      }
      for (const e of b.enemies) {
        const a = this.anim[e.key];
        if (e.dead || !a || a.join > 0.2) continue;
        const bw = 56;
        const fy = e.group ? e.y : FLOOR_Y;
        if (e.statuses.guard) this.guardBadge(ctx, e.x - bw / 2 - 16, fy + 5, e.statuses.guard);
        bar(ctx, e.x - bw / 2, fy + 8, bw, 6, e.hp / e.maxHp, PAL.bloodHi);
        text(ctx, `${e.hp}/${e.maxHp}`, e.x, fy + 6, { size: 10, align: 'center', color: PAL.ink });
        const targeted = e.key === this.target && b.phase === 'player';
        if (e.sanity != null) bar(ctx, e.x - bw / 2, fy + 15, bw, 2, e.sanity / e.sanityMax, e.broken ? '#d68af0' : '#9a7ad0');
        text(ctx, e.name, e.x, fy + 19, { size: 10, align: 'center', color: targeted ? PAL.amberHi : PAL.inkDim });
        // a boss part up in the air keeps its chips under its name (the top bar is above it)
        const below = e.group && fy < FLOOR_Y - 20;
        const ez = statusChips(ctx, e, e.x, below ? fy + 30 + 32 : fy - e.silhouette.height * SCALE - 8, 110, 'center');
        if (ez) this.chipZones.push({ ...ez, unit: e });
        if (SHOW_INTENT) text(ctx, intentLabel(b, e), e.x, fy - e.silhouette.height * SCALE - 18, { size: 10, align: 'center' });
      }
    },

    /** A party's bars: HP and sanity under each member, a marker under whoever acts now. */
    drawPartyBars(ctx) {
      const b = this.b;
      const r = b.rules;
      const bw = Math.min(50, PARTY_DX - 6);
      for (const h of b.party) {
        const x = this.heroX(h.who);
        const f = this.fighterOf(h.who);
        if (h.down) { text(ctx, `${h.name} · 쓰러짐`, x, FLOOR_Y + 8, { size: 10, align: 'center', color: PAL.inkFaint }); continue; }
        const acting = h === b.hero && b.phase === 'player';
        if (acting) { ctx.fillStyle = PAL.amber; ctx.fillRect(x - 4, FLOOR_Y + 30, 8, 2); }
        if (h.statuses.guard) this.guardBadge(ctx, x - bw / 2 - 14, FLOOR_Y + 4, h.statuses.guard);
        bar(ctx, x - bw / 2, FLOOR_Y + 8, bw, 5, h.hp / h.maxHp, PAL.bloodHi);
        text(ctx, String(h.hp), x, FLOOR_Y + 5, { size: 10, align: 'center', color: PAL.ink });
        bar(ctx, x - bw / 2, FLOOR_Y + 16, bw, 2, h.sanity / r.sanityMax, h.sanity < r.sanityShaken ? '#9a6ad6' : '#b6a6e6');
        text(ctx, h.panic ? `${h.name} 공황` : h.name, x, FLOOR_Y + 19, { size: 10, align: 'center', color: h.panic ? '#b68ae6' : acting ? PAL.amberHi : f.color || PAL.inkDim });
        if (h.ultReady) text(ctx, '혼향', x + bw / 2 + 2, FLOOR_Y + 8, { size: 10, color: PAL.bloodHi });
        const hp = this.heroFoot(h.who);
        const hz = statusChips(ctx, h, x, hp.y - hp.h - 8 - (b.party.indexOf(h) % 2) * 16, PARTY_DX * 2 - 8, 'center');
        if (hz) this.chipZones.push({ ...hz, unit: h });
      }
    },

    guardBadge(ctx, x, y, v) {
      drawIcon(ctx, ICONS.defense, x, y, 1, PAL.gear);
      text(ctx, String(v), x + 6, y + 5, { size: 10, align: 'center', baseline: 'middle', color: '#ffffff', bold: true });
    },

    /** Will orb with the 혼향 ring around it. */
    drawOrb(ctx, t) {
      const h = this.b.hero;
      const r = this.b.rules;
      const { x, y } = ORB;
      const beads = 24;
      const lit = Math.floor((h.soul / r.soulMax) * beads);
      // the ready orb turns red on the shared breath; with 흔들림 off it holds steady
      const flash = h.ultReady && (game.save.settings.shake ? breath(t) >= 0.5 : 1);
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
    cardHint(c) { return cardHint(c); },

    /**
     * A card face, painted once at the screen's pixel density and cached.
     * @returns {HTMLCanvasElement}
     */
    face(c, kind, playable) {
      const S = (game.screen && game.screen.scale) || 2;
      const cost = kind === 'ult' ? 0 : cardCost(this.b, c);
      const key = `${c.id || c.name}|${kind}|${playable}|${cost}|${S}`;
      if (faces.has(key)) return faces.get(key);
      const cv = paintCardFace(c, kind, { cost, dim: !playable, scale: S });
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
        if (s.kind === 'ult') {
          // the ready ultimate breathes on the shared clock (DUR.loop); steady with 흔들림 off
          const g = game.save.settings.shake ? breath(t) : 0.6;
          ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
          ctx.fillStyle = `rgba(229,83,63,${(0.12 + 0.28 * g).toFixed(2)})`; ctx.fillRect(-CARD_W * sc / 2 - 3, -CARD_H * sc / 2 - 3, CARD_W * sc + 6, CARD_H * sc + 6);
          ctx.restore();
        }
        this.drawFace(ctx, this.face(s.card, s.kind, playable), x, y, rot, sc);
        if (b.party && s.kind === 'skill') {
          // whose card it is: a strip in the owner's colour, and the name when raised
          const it = b.piles.skill.hand[s.index];
          const f = it && this.fighters[it.owner];
          if (f) {
            ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
            ctx.fillStyle = '#000'; ctx.fillRect(-CARD_W * sc / 2, -CARD_H * sc / 2 - 4, CARD_W * sc, 4);
            ctx.fillStyle = f.color || PAL.amber; ctx.fillRect(-CARD_W * sc / 2 + 1, -CARD_H * sc / 2 - 3, CARD_W * sc - 2, 2);
            ctx.restore();
            if (at.up) text(ctx, f.name, x, y - (CARD_H * sc) / 2 - 16, { size: 10, bold: true, align: 'center', color: f.color || PAL.ink });
          }
        }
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
        ctx.fillStyle = PAL.gear; ctx.fillRect(1, -48, 1, 100);
        ctx.fillStyle = PAL.ink; ctx.fillRect(-2, -53, 5, 5);
        ctx.restore();
      }
      raised.forEach(drawOne);
    },

    /** The tap-to-read panel: what every status on one fighter does. */
    drawInfo(ctx) {
      const u = this.info;
      const w = 280;
      const lines = unitGlossary(u).flatMap((g) => wrap(ctx, g, w - 20, 10).concat(['']));
      if (!lines.length || (u.dead)) { this.info = null; return; }
      const LI = leading(10, 12);
      const h = 28 + lines.length * LI;
      const x = Math.round(W / 2 - w / 2);
      const y = Math.max(24, 250 - h);
      panel(ctx, x, y, w, h, { fill: PAL.surface, border: '#5a5058' });
      text(ctx, u.name, x + 10, y + 8, { size: 12, bold: true, color: PAL.ink });
      lines.forEach((ln, k) => text(ctx, ln, x + 10, y + 26 + k * LI, { size: 10, color: PAL.inkDim, shadow: false }));
    },

    drawDetail(ctx) {
      const b = this.b;
      const kind = this.sel.kind;
      const c = kind === 'ult' ? this.ultHero(this.sel.index).ultimate : (b.piles[kind].hand[this.sel.index] || {}).card;
      if (!c) return;
      const slot = this.handSlots().find((s) => s.kind === kind && s.index === this.sel.index);
      const w = 236;
      // the rules text is what the player reads before playing: body size (TYPE.body), 16px lines
      const body = wrap(ctx, describeEffects(c.effects), w - 20, 12);
      // what the card's statuses do takes the flavour line's place
      const gloss = statusGlossary(c.effects).flatMap((g) => wrap(ctx, g, w - 20, 10));
      const flavor = gloss.length ? gloss : c.flavor ? wrap(ctx, c.flavor, w - 20, 10) : [];
      const LF = leading(10, 12);
      const h = 46 + body.length * 16 + (flavor.length ? 6 + flavor.length * LF : 0) + 16;
      const at = slot ? this.placed(slot) : { x: W / 2 };
      // beside the raised card, on the side with more room
      const right = at.x < W / 2;
      const x = Math.round(right ? at.x + (CARD_W * FAN.lift) / 2 + 6 : at.x - (CARD_W * FAN.lift) / 2 - 6 - w);
      const y = Math.max(24, 300 - h);
      panel(ctx, x, y, w, h, { fill: PAL.surface, border: KIND_COLOR[kind] });
      text(ctx, c.name, x + 10, y + 8, { size: 12, bold: true, color: KIND_COLOR[kind] });
      text(ctx, `의지 ${kind === 'ult' ? 0 : cardCost(b, c)} · ${kind === 'scroll' ? `스크롤 · ${CATEGORY[c.category] || ''}` : kind === 'ult' ? '혼향 필살기' : '스킬'}`, x + 10, y + 24, { size: 10, color: PAL.inkDim });
      body.forEach((ln, k) => text(ctx, ln, x + 10, y + 40 + k * 16, { size: 12, color: PAL.ink }));
      flavor.forEach((ln, k) => text(ctx, ln, x + 10, y + 46 + body.length * 16 + k * LF, { size: 10, color: PAL.inkFaint, shadow: false }));
      const tip = needsTarget(c) && aliveEnemies(b).length > 1 ? '다시 누르기: 표시된 적 · 적 누르기: 그 적' : '한 번 더 누르면 사용';
      text(ctx, tip, x + 10, y + h - 14, { size: 10, color: PAL.inkDim, shadow: false });
    },

    /** Tutorial coach: words only (illustrations stay in dialogue). */
    drawCoach(ctx, t) {
      const c = this.coach;
      const { x, y, w } = COACH;
      const lines = wrap(ctx, c.text, w - 20, 10);
      const LT = leading(10, 13);
      const h = 26 + lines.length * LT;
      const accent = c.speaker === 'namo' ? '#6fb7d6' : PAL.amber;
      panel(ctx, x, y, w, h, { fill: PAL.surface });
      ctx.fillStyle = accent; ctx.fillRect(x, y, 24, 1);
      text(ctx, c.speaker === 'namo' ? '나모' : '당신', x + 12, y + 5, { size: 10, bold: true, color: accent });
      let left = Math.floor(c.t * 40);
      lines.forEach((ln, k) => {
        text(ctx, ln.slice(0, Math.max(0, left)), x + 12, y + 19 + k * LT, { size: 10, color: PAL.ink });
        left -= ln.length;
      });
      text(ctx, this.queue.length ? '다음' : '닫기', x + w - 8, y + 5, { size: 10, align: 'right', color: PAL.inkFaint, shadow: false, alpha: 1 - 0.5 * breath(t) });
      this.coachH = h;
    },

    /** Battle rewards, once per win: XP for the fighter, 잔향석 on replays. */
    giveAward() {
      if (this.award) return;
      const m = this.mode;
      if (m && m.kind === 'explore') {
        const xp = exploreXp(m.dungeon, m.round);
        const echo = isBossRound(m.round) ? EXPLORE.bossEcho : 0;
        game.save.currency.echo = (game.save.currency.echo || 0) + echo;
        const r = addXp(game.save, xp);
        m.xp += xp; m.echo += echo; m.best = Math.max(m.best, m.round);
        this.award = { xp, echo, from: r.from, to: r.to, drop: null };
      } else if (m) {
        const rw = raidReward(m.boss, m.diff);
        game.save.currency.echo = (game.save.currency.echo || 0) + rw.echo;
        const r = addXp(game.save, rw.xp);
        game.save.raids = game.save.raids || {};
        game.save.raids[`${m.boss.id}.${m.diff}`] = (game.save.raids[`${m.boss.id}.${m.diff}`] || 0) + 1;
        this.award = { xp: rw.xp, echo: rw.echo, from: r.from, to: r.to, drop: null };
      } else {
        this.award = awardBattle(game.save, this.stageId, this.fighterId);
      }
      game.persist();
    },

    drawResult(ctx) {
      const won = this.b.phase === 'won';
      ctx.fillStyle = PAL.veil;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = won ? PAL.amber : PAL.blood; ctx.fillRect(W / 2 - 12, 116, 24, 2);
      text(ctx, won ? '승리' : '패배', W / 2, 128, { size: 24, bold: true, align: 'center', color: PAL.ink });
      const m = this.mode;
      const lostSub = !m ? '다시 하거나 스토리로 돌아가요' : m.kind === 'explore' ? `${m.round}라운드에서 탐색이 끝났어요 · 모은 경험치 ${m.xp}` : '다시 도전하거나 단속으로 돌아가요';
      const sub = won ? `${this.b.turn}턴 · 카드 ${this.b.cardsPlayed}장 · 쓰러뜨린 적 ${this.b.kills}` : lostSub;
      text(ctx, sub, W / 2, 166, { size: 10, align: 'center', color: PAL.inkDim });
      if (won) {
        const a = this.award;
        const parts = [];
        // rewards count up once the banner has settled (motion tokens: DUR.roll)
        const t = this.wonT;
        if (a && a.xp) parts.push(`경험치 +${roll(a.xp, t, DUR.roll, 0.2)}${a.to > a.from && t > 0.2 + DUR.roll ? ` · 계정 Lv ${a.to} 달성` : ''}`);
        if (a && a.echo) parts.push(`잔향석 +${roll(a.echo, t, DUR.roll, 0.35)}`);
        text(ctx, parts.length ? parts.join(' · ') : '이야기가 이어져요', W / 2, 186, { size: 10, align: 'center', color: a && a.to > a.from ? PAL.amberHi : PAL.ink });
        if (a && a.drop) text(ctx, `장비 · ${a.drop.name}${a.dropNew ? '' : ' (중복 · 잔향석으로)'}`, W / 2, 204, { size: 10, align: 'center', color: PAL.gear });
        if (!m) text(ctx, '이야기로 돌아가요', W / 2, 232, { size: 10, align: 'center', color: PAL.inkFaint });
        else if (m.kind === 'explore') {
          const next = m.round + 1;
          text(ctx, `이번 탐색 · 경험치 ${m.xp}${m.echo ? ` · 잔향석 ${m.echo}` : ''} · 다음은 ${next}라운드${isBossRound(next) ? ' (보스)' : ''}`, W / 2, 210, { size: 10, align: 'center', color: PAL.inkDim });
        }
      }
    },

    // ---------- input ----------

    click(p) {
      const b = this.b;
      if (this.menu) return;
      if (this.coach && p.x >= COACH.x && p.x < COACH.x + COACH.w && p.y >= COACH.y && p.y < COACH.y + (this.coachH || 50)) { this.nextTip(); return; }
      if (b.phase === 'won' && !this.mode && this.wonT > 0.6) { this.returnToStory(); return; }
      if (this.info) { this.info = null; return; }
      const zone = (this.chipZones || []).find((z) => p.x >= z.x && p.x < z.x + z.w && p.y >= z.y - 2 && p.y < z.y + z.h + 2);
      if (zone) { this.info = zone.unit; this.sel = null; return; }
      if (b.phase !== 'player') return;
      const card = this.cardAt(p);
      if (card) { this.selectCard(card.kind, card.index); return; }
      if (b.party) {
        for (const h of b.party) {
          const f = this.heroFoot(h.who);
          if (!h.down && Math.abs(p.x - f.x) < PARTY_DX / 2 && p.y > f.y - f.h - 6 && p.y < f.y + 30) {
            if (setLead(b, b.party.indexOf(h))) { sfx('select'); this.sel = null; }
            return;
          }
        }
      }
      // many-part boss parts first (they overlap the dragon's body), smallest box first
      const order = aliveEnemies(b).slice().sort((x, y) => (x.group ? x.silhouette.hw : 99) - (y.group ? y.silhouette.hw : 99));
      for (const e of order) {
        const fy = e.group ? e.y : FLOOR_Y;
        if (Math.abs(p.x - e.x) < (e.silhouette.hw || 32) && p.y > fy - e.silhouette.height * SCALE - 10 && p.y < fy + (e.group ? 24 : 40)) {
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
      if (e.key === 'Escape') { if (this.sel) this.sel = null; else if (this.coach) this.nextTip(); else this.back(); return; }
      if (this.menu) return;
      if (b.phase !== 'player') return;
      if (e.key === 'e' || e.key === 'E') this.pressEnd();
      else if (e.key === 'u' || e.key === 'U') this.selectCard('ult', b.party ? b.party.indexOf(b.hero) : 0);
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
