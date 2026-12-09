// Dialogue: plays one stage of the scenario as a pixel visual novel.
// Background, character busts whose expression follows the scenario's tags (or the
// cue list for untagged lines), all standing on top of the text box: the protagonist fixed
// at the left edge, everyone else on the right, and bust-shaped silhouettes for the
// supporting cast without art. Typewriter text, BGM/SE captions, CG panels,
// directions (blackout, shake, red flash, silence, name banners), the jump into the card
// battle and back, log, auto and skip.
import { STAGE_REWARDS } from '../data/collection.js';
import { getScroll } from '../data/scrolls.js';
import { PAL } from '../art/palette.js';
import { drawBackground } from '../art/backgrounds.js';
import { drawScanlines } from '../ui/texture.js';
import { battleSceneFor } from '../duel/mode.js';
import { drawSilhouette } from '../art/silhouettes.js';
import { drawBustSilhouette } from '../art/bust-silhouettes.js';
import { Button, panel, text, wrap, measure } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';
import { DUR, roll, breath } from '../engine/motion.js';
import { option } from '../engine/save.js';
import { parseDirection, parseCg, parseBackground } from '../story/directions.js';
import { castFor, OFFSTAGE, isHero } from '../story/cast.js';
import { stageLabel, chapterName, CHAPTERS } from '../story/chapters.js';
import { drawAssembled, assembleTime } from '../ui/assemble.js';
import { cueFor } from '../story/expression-cues.js';
import { drawPortrait, expressionFor, PORTRAIT_BY_NAME, FADING_TAGS } from '../art/portraits.js';
import { ENCOUNTERS } from '../data/encounters.js';

/** The text box spans the screen, whatever its width (src/engine/screen.js). */
const BOX = { x: 16, y: 270, w: 608, h: 82 };
/** Lines of text the box shows; a longer line is cut off (tests/unit/story/line-fit.test.mjs). */
export const BOX_LINES = 3;
/** The width a line wraps to on a screen `w` wide. */
export const boxTextWidth = (w) => w - 32 - 56;
/** Everyone but the protagonist stands on the right; x is measured from the right edge. */
const LAYOUT = { 1: [120], 2: [196, 90], 3: [250, 168, 86] };
const layoutX = (n, k) => W - LAYOUT[n][k];
const FIRST_CLEAR_REWARD = 100; // 잔향석, provisional
/** Busts sit fully above the text box. */
const BUST = { bottom: BOX.y, height: 150 };
/** The protagonist's bust, fixed at the left edge. */
const HERO = { x: 78 };

/** Darkens a #rrggbb colour by a factor. */
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * f));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** Motion for an expression tag: hop, jitter or sink. */
export function exprMotion(expr, age, still = false) {
  const e = expr || '';
  // with 흔들림 off a startled bust holds still; hops and sinks are gentle and stay
  if (/당황|불안|분노/.test(e)) return still ? { x: 0, y: 0 } : { x: age < 0.5 ? Math.round(Math.sin(age * 80)) * 2 : 0, y: 0 };
  if (/밝음|웃음|미소/.test(e)) return { x: 0, y: age < 0.3 ? -Math.round(Math.sin((age / 0.3) * Math.PI) * 5) : 0 };
  if (/시무룩|힘없음|멋쩍음/.test(e)) return { x: 0, y: Math.min(4, Math.round(age * 16)) };
  return { x: 0, y: 0 };
}

/**
 * @param {{save:object, persist:Function, stages:object[]}} game
 */
/** Seconds the battle title card shows before the battle starts by itself. */
const BATTLE_CARD = 1.4;
/** Seconds the screen stays fully black between two backgrounds. */
const BLACK_HOLD = 0.5;

export function dialogueScene(game) {
  const scene = {
    buttons: [],

    exit() { if (game.sound && game.sound.silence) game.sound.silence(); },
    enter({ stageId, at = 0, back = false }) {
      this.stage = game.stages.find((s) => s.id === stageId) || game.stages[0];
      Object.assign(this, {
        i: 0, bg: { place: '검은 화면', time: 'none' }, cast: [], speaker: null, line: null, log: [],
        bgm: null, captions: [], bgSwap: null, cg: null, banner: null, wait: 0, endAfter: false,
        black: 0, blackTarget: 0, blackHold: 0, shake: 0, shakeAmp: 0, flash: 0, battle: null, ended: false,
        auto: false, skip: false, leaving: false, showLog: false, logScroll: 0, autoTimer: 0, reward: 0, run: false,
        heroFace: 'neutral', side: false, heroOn: false, heroAlpha: 0, shownAt: [],
      });
      // each scene starts quiet; its [BGM] lines bring the music in (fast-forward replays them)
      if (game.sound && game.sound.music) game.sound.music(null);
      // Fast-forward (used by ?at= for testing): replay state without stopping.
      while (this.i < Math.min(at, this.stage.commands.length)) this.apply(this.stage.commands[this.i++], true);
      this.buildHud();
      // a chapter's first stage opens on its name, assembling letter by letter (once per chapter)
      const name = at === 0 && !back && this.stage.num === 1 ? chapterName(this.stage.act) : '';
      if (name) { this.actCard = { name, place: (CHAPTERS[this.stage.act] || {}).place || '', t: 0, end: assembleTime([...name].length) + 1.6 }; this.buttons = []; return; }
      this.actCard = null;
      this.next();
    },

    buildHud() {
      const hud = [
        ['되돌리기', () => this.back(), false],
        ['로그', () => { this.showLog = !this.showLog; this.logScroll = 0; }, this.showLog],
        ['자동', () => { this.auto = !this.auto; this.skip = false; this.buildHud(); }, this.auto],
        ['스킵', () => { this.skip = !this.skip; this.auto = false; this.buildHud(); }, this.skip],
        ['나가기', () => this.director.go('story'), false],
      ];
      this.buttons = hud.map(([label, onClick, selected], k) => new Button({ x: W - hud.length * 52 - 8 + k * 52, y: 6, w: 48, h: 20, label, size: 10, onClick, selected, kind: 'text', disabled: label === '되돌리기' && !this.canBack() }));
      if (this.ended) {
        this.buttons.push(new Button({ x: W / 2 - 80, y: 218, w: 160, h: 28, label: '스토리로', kind: 'primary', onClick: () => this.director.go('story') }));
      }
    },

    canBack() { return this.shownAt.length > 1 && !this.ended && !this.battle; },

    /**
     * Steps back one line: replays the stage silently up to the line before this one and shows
     * it again, so places, cast, music and the log are as they were when it was first read.
     */
    back() {
      if (!this.canBack()) return;
      const kept = this.shownAt.slice(0, -2);
      this.enter({ stageId: this.stage.id, at: this.shownAt[this.shownAt.length - 2], back: true });
      this.shownAt = kept.concat(this.shownAt);
      this.buildHud();
    },

    /** Leaves for the card battle; winning comes back to the command after the battle. */
    startBattle() {
      if (!this.battle) return;
      if (!ENCOUNTERS[this.stage.id]) { this.battle = null; this.buildHud(); this.next(); return; }
      this.director.go(battleSceneFor(game.save), { stageId: this.stage.id, resumeAt: this.i, bg: this.bg });
    },

    /** Changes the place: the stage empties and the protagonist steps out. */
    swapBg(next, instant) {
      this.bg = next;
      this.cast = [];
      this.speaker = null;
      this.heroOn = false;
      if (instant) { this.heroAlpha = 0; this.black = 0; }
      this.blackTarget = 0;
    },

    /** Places the cast from the right edge; a newcomer slides in from a little further right. */
    relayout(newcomer) {
      const n = this.cast.length;
      this.cast.forEach((x, k) => { x.targetX = layoutX(n, k); if (x === newcomer) x.x = x.targetX + 24; });
    },

    /** The screen width changed: the box and the cast follow it. */
    layout() {
      BOX.w = W - 32;
      if (this.cast) { this.relayout(null); this.cast.forEach((x) => { x.x = x.targetX; }); }
      if (this.stage) this.buildHud();
    },

    /** Puts a speaker on stage (if drawn) and lays the stage out again. */
    enterCast(name) {
      const info = castFor(name);
      if (!info) return null;
      let c = this.cast.find((x) => x.key === info.key);
      if (!c) {
        const pid = PORTRAIT_BY_NAME[name] || null;
        c = { key: info.key, info, pid, face: pid ? expressionFor(pid, null) : null, fade: false, x: W / 2, targetX: W / 2, alpha: 0, expr: null, age: 0 };
        this.cast.push(c);
        if (this.cast.length > 3) {
          const k = this.cast.findIndex((x) => x.key !== this.speaker && x !== c);
          this.cast.splice(k, 1);
        }
        this.relayout(c);
      }
      return c;
    },

    /**
     * Applies one command. Returns true when the command stops play (waits for the player or a timer).
     * @param {boolean} silent fast-forward: change state, never stop
     */
    apply(c, silent = false) {
      switch (c.type) {
        case 'bg': {
          const next = parseBackground(c.text);
          // the first place of a stage, and fast-forward, cut straight in
          if (silent || this.i <= 1) { this.swapBg(next, silent); return false; }
          // otherwise the screen goes black for a moment and the new place fades in
          this.bgSwap = next; this.line = null; this.wait = 1.5;
          return true;
        }
        case 'bgm':
          // the bed is heard, not read: no caption for music
          if (game.sound) game.sound.ambience(c.text);
          return false;
        case 'se': {
          if (silent) return false;
          // a sound we can make is played; one we cannot is captioned instead
          const played = game.sound ? game.sound.cue(c.text) : false;
          if (!played) this.captions.push({ text: c.text, t: 2.8 });
          return false;
        }
        case 'direction': {
          const d = parseDirection(c.text);
          if (silent) return false;
          const shakeOn = game.save.settings.shake;
          if (d.shake && shakeOn) { this.shake = 0.5; this.shakeAmp = d.shake * 3; }
          if (d.run && shakeOn) { this.shake = 0.8; this.shakeAmp = 2; }
          if (d.flash && shakeOn) this.flash = 0.6;
          if (d.banner) { this.enterCast(d.banner); const info = castFor(d.banner); this.banner = { name: d.banner, title: info ? info.title : '', t: 2 }; }
          if (d.blackout) {
            this.blackTarget = 1; this.line = null; this.wait = 1.4; this.endAfter = d.end;
            return true;
          }
          if (d.wait) { this.wait = d.wait; this.line = null; return true; }
          return false;
        }
        case 'cg':
          if (silent) return false;
          this.cg = parseCg(c.text);
          this.cg.lying = ['나모'].find((n) => c.text.includes(n)) || null;
          this.line = null;
          return true;
        case 'battle':
          if (silent) return false;
          this.battle = { text: c.text, t: 0 };
          this.line = null;
          this.skip = false;
          this.buildHud();
          return true;
        case 'say': {
          const who = this.enterCast(c.name);
          this.speaker = who ? who.key : null;
          const cue = cueFor(this.stage.id, c.name, c.text);
          if (who) {
            who.expr = c.expr; who.age = 0;
            if (who.pid) { who.face = expressionFor(who.pid, cue || c.expr, who.face); who.fade = FADING_TAGS.has(c.expr); }
          }
          this.side = isHero(c.name);
          if (this.side) this.heroOn = true;
          if (this.side) this.heroFace = expressionFor('protagonist', cue || c.expr, this.heroFace);
          this.log.push({ name: c.name, expr: c.expr, text: c.text });
          if (silent) return false;
          this.shownAt.push(this.i - 1);
          const info = castFor(c.name);
          this.line = { kind: 'say', name: c.name, expr: c.expr, text: c.text, shown: 0, color: info ? info.color : (OFFSTAGE.has(c.name) ? PAL.amber : PAL.ink) };
          return true;
        }
        case 'narration': {
          this.speaker = null;
          const cue = cueFor(this.stage.id, '', c.text);
          this.side = !!cue;
          if (cue) { this.heroFace = cue; this.heroOn = true; }
          this.log.push({ name: '', text: c.text });
          if (silent) return false;
          this.shownAt.push(this.i - 1);
          this.line = { kind: 'narration', text: c.text, shown: 0 };
          return true;
        }
        default:
          return false;
      }
    },

    /** Runs commands until one stops play, or the stage ends. */
    next() {
      this.autoTimer = 0;
      const cmds = this.stage.commands;
      while (this.i < cmds.length) {
        if (this.apply(cmds[this.i++])) return;
      }
      this.finish();
    },

    finish() {
      if (this.ended) return;
      this.ended = true;
      this.endT = 0;
      this.line = null;
      this.skip = false;
      this.auto = false;
      const first = !game.save.progress.cleared[this.stage.id];
      game.save.progress.cleared[this.stage.id] = true;
      if (first) { game.save.currency.echo += FIRST_CLEAR_REWARD; this.reward = FIRST_CLEAR_REWARD; this.newCards = (STAGE_REWARDS[this.stage.id] || []).map((id) => getScroll(id).name); }
      game.persist();
      this.buildHud();
    },

    lineDone() {
      return !this.line || this.line.shown >= this.line.text.length;
    },

    /** The player's "continue" (click, space, enter). */
    advance() {
      if (this.showLog) { this.showLog = false; this.buildHud(); return; }
      if (this.battle) { if (!this.leaving) { this.leaving = true; this.startBattle(); } return; }
      if (this.ended) return;
      if (this.cg) { this.cg = null; this.next(); return; }
      if (this.wait > 0) return;
      if (!this.lineDone()) { this.line.shown = this.line.text.length; return; }
      this.next();
      if (this.shownAt.length === 2) this.buildHud(); // 되돌리기 wakes up on the second line
    },

    update(dt) {
      // the story runs straight into its battle after a short title card
      if (this.battle && !this.leaving) {
        this.battle.t += dt;
        if (this.battle.t >= BATTLE_CARD) { this.leaving = true; this.startBattle(); }
      }
      const cps = option(game.save, 'textSpeed').cps;
      if (this.line && !this.lineDone()) this.line.shown = this.skip ? this.line.text.length : Math.min(this.line.text.length, this.line.shown + cps * dt);
      for (const c of this.cast) {
        c.x += (c.targetX - c.x) * Math.min(1, dt * 10);
        c.alpha = Math.min(1, c.alpha + dt * 4);
        c.age += dt;
      }
      this.heroAlpha = this.heroOn ? Math.min(1, this.heroAlpha + dt * 4) : Math.max(0, this.heroAlpha - dt * 4);
      if (this.bgSwap) {
        // fade out fully, swap while the screen is black, then fade back in
        this.black = Math.min(1, this.black + dt * 3.2);
        if (this.black >= 1) { this.swapBg(this.bgSwap, false); this.heroAlpha = 0; this.bgSwap = null; this.black = 1; this.blackHold = BLACK_HOLD; }
      } else {
        const step = dt * 2.4;
        if (this.blackHold > 0) this.blackHold -= dt;
        else this.black = this.black < this.blackTarget ? Math.min(this.blackTarget, this.black + step) : Math.max(this.blackTarget, this.black - step);
      }
      this.captions.forEach((c) => { c.t -= dt; });
      this.captions = this.captions.filter((c) => c.t > 0);
      if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
      if (this.ended) this.endT = (this.endT || 0) + dt;
      if (this.shake > 0) this.shake -= dt;
      if (this.flash > 0) this.flash -= dt;

      if (this.actCard) {
        this.actCard.t += this.skip ? dt * 4 : dt;
        if (this.actCard.t >= this.actCard.end) { this.actCard = null; this.buildHud(); this.next(); }
        return;
      }
      if (this.wait > 0) {
        this.wait -= this.skip ? dt * 4 : dt;
        if (this.wait <= 0) {
          this.wait = 0;
          if (this.endAfter) this.finish(); else this.next();
        }
        return;
      }
      if (this.showLog || this.ended || this.battle) return;
      if (this.skip) {
        this.autoTimer += dt;
        if (this.autoTimer > 0.07) { if (this.cg) this.cg = null; this.next(); }
        return;
      }
      if (this.auto && this.lineDone() && !this.cg) {
        this.autoTimer += dt;
        const delay = option(game.save, 'autoSpeed').delay + (this.line ? this.line.text.length * 0.02 : 0);
        if (this.autoTimer > delay) this.next();
      }
    },

    draw(ctx, t) {
      ctx.save();
      if (this.shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * this.shakeAmp * 2), Math.round((Math.random() - 0.5) * this.shakeAmp * 2));
      drawBackground(ctx, this.bg, t);
      drawScanlines(ctx, -8, -8, W + 16, H + 16);
      for (const c of this.cast) {
        const speaking = c.key === this.speaker;
        const m = speaking ? exprMotion(c.expr, c.age, !game.save.settings.shake) : { x: 0, y: 0 };
        ctx.save();
        ctx.globalAlpha = c.alpha;
        const listener = !speaking && (!!this.speaker || this.side);
        const bust = c.pid && drawPortrait(ctx, c.pid, c.face, c.x + m.x, BUST.bottom + Math.min(0, m.y),
          { height: BUST.height, dim: listener, fade: c.fade });
        if (!bust) drawBustSilhouette(ctx, c.info.silhouette, listener ? shade(c.info.color, 0.45) : c.info.color, c.x + m.x, BUST.bottom + Math.min(0, m.y), { height: BUST.height - 8 });
        ctx.restore();
        if (speaking && c.expr && this.line && !c.pid) {
          const label = c.expr;
          text(ctx, label, c.x, BUST.bottom - BUST.height - 4, { size: 10, align: 'center', color: PAL.inkDim });
        }
      }
      // the protagonist, fixed at the left edge once they are in the scene
      if (this.heroAlpha > 0.01) {
        const speaking = this.side && this.line;
        drawPortrait(ctx, 'protagonist', this.heroFace, HERO.x, BUST.bottom, { height: BUST.height, dim: !speaking, alpha: this.heroAlpha });
      }
      ctx.restore();
      if (this.flash > 0) { ctx.fillStyle = `rgba(192,30,30,${Math.min(0.6, this.flash)})`; ctx.fillRect(0, 0, W, H); }
      if (this.black > 0.01) { ctx.fillStyle = `rgba(0,0,0,${this.black})`; ctx.fillRect(0, 0, W, H); }

      this.drawCaptions(ctx);
      if (this.banner) this.drawBanner(ctx);
      if (this.line) this.drawBox(ctx, t);
      if (this.cg) this.drawCg(ctx, t);
      if (this.battle) this.drawBattle(ctx);
      if (this.ended) this.drawEnd(ctx);
      if (this.actCard) this.drawActCard(ctx);
      if (this.wait > 0 && this.black < 0.5 && !this.bgSwap) text(ctx, '……', W / 2, 300, { color: PAL.inkFaint, align: 'center', alpha: 0.6 });
    },

    drawCaptions(ctx) {
      text(ctx, stageLabel(this.stage), 12, 10, { size: 10, color: PAL.inkDim });
      this.captions.forEach((c, k) => {
        const a = Math.min(1, c.t * 1.5);
        text(ctx, c.text, W / 2, 40 + k * 16, { size: 10, align: 'center', color: PAL.inkDim, alpha: a });
      });
    },

    /** The chapter card: black, the name assembling, one amber rule, the place under it. */
    drawActCard(ctx) {
      const c = this.actCard;
      const out = Math.min(1, (c.end - c.t) / 0.4);
      ctx.fillStyle = PAL.void; ctx.fillRect(0, 0, W, H);
      drawAssembled(ctx, c.name, W / 2, 140, c.t, { size: 24, color: PAL.ink, alpha: out });
      const settled = assembleTime([...c.name].length);
      const k = Math.max(0, Math.min(1, (c.t - settled) / 0.3)) * out;
      if (k > 0) {
        ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = PAL.amber; ctx.fillRect(W / 2 - 12, 178, 24, 2); ctx.restore();
        if (c.place) text(ctx, c.place, W / 2, 190, { size: 10, align: 'center', color: PAL.inkDim, alpha: k });
      }
    },

    drawBanner(ctx) {
      const a = Math.min(1, this.banner.t * 2, (2 - this.banner.t) * 4);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = PAL.veil;
      ctx.fillRect(0, 104, W, 54);
      ctx.fillStyle = PAL.amber; ctx.fillRect(W / 2 - 12, 150, 24, 2);
      ctx.restore();
      text(ctx, this.banner.name, W / 2, 112, { size: 24, bold: true, align: 'center', color: PAL.ink, alpha: a });
      if (this.banner.title) text(ctx, this.banner.title, W / 2, 136, { size: 10, align: 'center', color: PAL.inkDim, alpha: a });
    },

    drawBox(ctx, t) {
      const l = this.line;
      // quiet box: flat fill, a hairline on top, the speaker's colour only on their name
      ctx.fillStyle = PAL.surface;
      ctx.fillRect(BOX.x, BOX.y, BOX.w, BOX.h);
      ctx.fillStyle = PAL.line; ctx.fillRect(BOX.x, BOX.y, BOX.w, 1);
      const tx = BOX.x + 20;
      if (l.kind === 'say') {
        ctx.fillStyle = l.color; ctx.fillRect(BOX.x, BOX.y, 24, 1);
        text(ctx, l.name, tx, BOX.y - 18, { size: 12, bold: true, color: l.color });
        if (l.expr) text(ctx, l.expr, tx + measure(ctx, l.name, 12, true) + 8, BOX.y - 16, { size: 10, color: PAL.inkFaint });
      }
      const shown = l.text.slice(0, Math.floor(l.shown));
      const color = l.kind === 'say' ? PAL.ink : '#bdb3a2';
      wrap(ctx, shown, boxTextWidth(W), 12).slice(0, BOX_LINES).forEach((ln, k) => text(ctx, ln, tx, BOX.y + 14 + k * 20, { color }));
      // the line is done: a small amber mark that bobs 1px on the shared breath, never blinks
      if (this.lineDone()) { ctx.fillStyle = PAL.amber; ctx.fillRect(BOX.x + BOX.w - 20, BOX.y + BOX.h - 14 + Math.round(breath(t)), 6, 2); }
      if (this.auto || this.skip) text(ctx, this.skip ? '스킵 중' : '자동', BOX.x + BOX.w - 28, BOX.y + BOX.h - 18, { size: 10, color: PAL.inkFaint, align: 'right' });
    },

    drawCg(ctx, t) {
      const cg = this.cg;
      ctx.fillStyle = PAL.scrim;
      ctx.fillRect(0, 0, W, H);
      if (cg.lines.length) {
        // a document: the posting order
        const ox = W / 2 - 320;
        ctx.save(); ctx.translate(ox, 0);
        ctx.fillStyle = '#cbbd9c'; ctx.fillRect(170, 40, 300, 250);
        ctx.fillStyle = '#b3a482'; ctx.fillRect(170, 40, 300, 4); ctx.fillRect(170, 286, 300, 4);
        ctx.fillStyle = '#7a2a22'; ctx.fillRect(420, 230, 30, 30);
        text(ctx, '발 령 장', 320, 62, { size: 16, bold: true, color: '#2a1e16', align: 'center', shadow: false });
        ctx.fillStyle = '#6b5a44'; ctx.fillRect(200, 92, 240, 1);
        cg.lines.forEach((ln, k) => wrap(ctx, ln, 230, 12).forEach((w2, j) => text(ctx, w2, 206, 112 + k * 40 + j * 16, { color: '#2a1e16', shadow: false })));
        text(ctx, '로그레스 왕국 정부', 440, 266, { size: 10, color: '#4a3a2a', align: 'right', shadow: false });
        ctx.restore();
      } else {
        panel(ctx, W / 2 - 250, 34, 500, 230, { fill: '#08070b' });
        if (cg.lying) {
          const info = castFor(cg.lying);
          ctx.fillStyle = 'rgba(120,10,10,0.45)';
          ctx.beginPath(); ctx.ellipse(W / 2, 214, 110, 14, 0, 0, Math.PI * 2); ctx.fill();
          drawSilhouette(ctx, info.silhouette, shade(info.color, 0.7), W / 2, 206, 1, { lying: true });
        }
        text(ctx, cg.title, W / 2, 276, { size: 12, color: PAL.inkDim, align: 'center' });
      }
      text(ctx, '눌러서 계속', W / 2, 330, { size: 10, color: PAL.inkFaint, align: 'center', alpha: 1 - 0.5 * breath(t) });
    },

    drawBattle(ctx) {
      ctx.fillStyle = PAL.veil;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = PAL.blood; ctx.fillRect(W / 2 - 12, 96, 24, 2);
      text(ctx, '전투', W / 2, 108, { size: 24, bold: true, color: PAL.ink, align: 'center' });
      const parts = this.battle.text.split('·').map((s) => s.trim());
      parts.forEach((p, k) => text(ctx, p, W / 2, 146 + k * 18, { color: k === 0 ? PAL.ink : PAL.inkDim, align: 'center' }));
      if (ENCOUNTERS[this.stage.id]) text(ctx, `${ENCOUNTERS[this.stage.id].title}`, W / 2, 212, { size: 10, color: PAL.ink, align: 'center' });
    },

    drawEnd(ctx) {
      ctx.fillStyle = PAL.veil;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = PAL.amber; ctx.fillRect(W / 2 - 12, 116, 24, 2);
      text(ctx, '스테이지 클리어', W / 2, 128, { size: 16, bold: true, color: PAL.ink, align: 'center' });
      text(ctx, stageLabel(this.stage), W / 2, 158, { size: 10, color: PAL.inkDim, align: 'center' });
      text(ctx, this.reward ? `첫 클리어 보상 · 잔향석 ${roll(this.reward, this.endT || 0, DUR.roll, 0.3)}` : '보상은 이미 받았어요', W / 2, 186, { color: PAL.amber, align: 'center' });
      if (this.reward && this.newCards && this.newCards.length) {
        text(ctx, `새 스크롤 · ${this.newCards.join(' · ')}`, W / 2, 206, { size: 10, color: PAL.gear, align: 'center' });
        text(ctx, '로비의 덱에서 넣을 수 있어요', W / 2, 222, { size: 10, color: PAL.inkFaint, align: 'center' });
      }
    },

    drawOver(ctx) {
      if (!this.showLog) return;
      ctx.fillStyle = PAL.cover;
      ctx.fillRect(0, 30, W, H - 30);
      text(ctx, '대사 기록 · 휠로 넘기고 누르면 닫혀요', 20, 38, { size: 10, color: PAL.inkFaint });
      const rows = [];
      for (const e of this.log) {
        const body = e.text;
        // the log is read like the box: body size (TYPE.body) on 18px lines; names stay meta size
        const lines = wrap(ctx, body, W - 170, 12);
        lines.forEach((ln, k) => rows.push({ name: k === 0 ? e.name : '', ln, narr: !e.name }));
      }
      const maxRows = Math.floor((H - 70) / 18);
      const start = Math.max(0, rows.length - maxRows - this.logScroll);
      rows.slice(start, start + maxRows).forEach((r, k) => {
        const y = 56 + k * 18;
        if (r.name) text(ctx, r.name, 120, y + 1, { size: 10, color: PAL.inkDim, align: 'right' });
        text(ctx, r.ln, 132, y, { size: 12, color: r.narr ? PAL.inkDim : PAL.ink, shadow: false });
      });
    },

    click() {
      // a tap on the chapter card lets it finish settling, then moves on
      if (this.actCard) { this.actCard.t = Math.max(this.actCard.t, this.actCard.end - 0.4); return; }
      this.advance();
    },
    wheel(dy) {
      if (this.showLog) this.logScroll = Math.max(0, this.logScroll - dy * 3);
      else if (dy > 0) this.advance();
    },
    key(e) {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); this.advance(); }
      else if (e.key === 'a' || e.key === 'A') { this.auto = !this.auto; this.skip = false; this.buildHud(); }
      else if (e.key === 's' || e.key === 'S') { this.skip = !this.skip; this.auto = false; this.buildHud(); }
      else if (e.key === 'Backspace' || e.key === 'ArrowLeft') { e.preventDefault(); this.back(); }
      else if (e.key === 'l' || e.key === 'L') { this.showLog = !this.showLog; this.logScroll = 0; }
      else if (e.key === 'Escape') { if (this.showLog) this.showLog = false; else this.director.go('story'); }
    },
  };
  return scene;
}
