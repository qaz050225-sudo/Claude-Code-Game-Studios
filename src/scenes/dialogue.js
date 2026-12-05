// Dialogue: plays one stage of the scenario as a pixel visual novel.
// Background, character busts whose expression follows the scenario's tags (or the
// cue list for untagged lines), all standing on top of the text box: the protagonist fixed
// at the left edge, everyone else on the right, and bust-shaped silhouettes for the
// supporting cast without art. Typewriter text, BGM/SE captions, CG panels,
// directions (blackout, shake, red flash, silence, name banners), the jump into the card
// battle and back, log, auto and skip.
import { PAL } from '../art/palette.js';
import { drawBackground } from '../art/backgrounds.js';
import { drawSilhouette } from '../art/silhouettes.js';
import { drawBustSilhouette } from '../art/bust-silhouettes.js';
import { Button, panel, text, wrap, measure } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';
import { option } from '../engine/save.js';
import { parseDirection, parseCg, parseBackground } from '../story/directions.js';
import { castFor, OFFSTAGE } from '../story/cast.js';
import { cueFor } from '../story/expression-cues.js';
import { drawPortrait, expressionFor, PORTRAIT_BY_NAME, FADING_TAGS } from '../art/portraits.js';
import { ENCOUNTERS } from '../data/encounters.js';

const BOX = { x: 16, y: 262, w: 608, h: 90 };
/** Everyone but the protagonist stands on the right half. */
const LAYOUT = { 1: [492], 2: [404, 540], 3: [356, 462, 566] };
const FIRST_CLEAR_REWARD = 100; // 잔향석, provisional
/** Busts sit fully above the text box. */
const BUST = { bottom: BOX.y, height: 236 };
/** The protagonist's bust, fixed at the left edge. */
const HERO = { x: 108 };

/** Darkens a #rrggbb colour by a factor. */
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * f));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** Motion for an expression tag: hop, jitter or sink. */
function exprMotion(expr, age) {
  const e = expr || '';
  if (/당황|불안|분노/.test(e)) return { x: age < 0.5 ? Math.round(Math.sin(age * 80)) * 2 : 0, y: 0 };
  if (/밝음|웃음|미소/.test(e)) return { x: 0, y: age < 0.3 ? -Math.round(Math.sin((age / 0.3) * Math.PI) * 5) : 0 };
  if (/시무룩|힘없음|멋쩍음/.test(e)) return { x: 0, y: Math.min(4, Math.round(age * 16)) };
  return { x: 0, y: 0 };
}

/**
 * @param {{save:object, persist:Function, stages:object[]}} game
 */
export function dialogueScene(game) {
  const scene = {
    buttons: [],

    enter({ stageId, at = 0 }) {
      this.stage = game.stages.find((s) => s.id === stageId) || game.stages[0];
      Object.assign(this, {
        i: 0, bg: { place: '검은 화면', time: 'none' }, cast: [], speaker: null, line: null, log: [],
        bgm: null, captions: [], cg: null, banner: null, wait: 0, endAfter: false,
        black: 0, blackTarget: 0, shake: 0, shakeAmp: 0, flash: 0, battle: null, ended: false,
        auto: false, skip: false, showLog: false, logScroll: 0, autoTimer: 0, reward: 0, run: false,
        heroFace: 'neutral', side: false, heroOn: false, heroAlpha: 0,
      });
      // Fast-forward (used by ?at= for testing): replay state without stopping.
      while (this.i < Math.min(at, this.stage.commands.length)) this.apply(this.stage.commands[this.i++], true);
      this.buildHud();
      this.next();
    },

    buildHud() {
      const hud = [
        ['로그', () => { this.showLog = !this.showLog; this.logScroll = 0; }, this.showLog],
        ['자동', () => { this.auto = !this.auto; this.skip = false; this.buildHud(); }, this.auto],
        ['스킵', () => { this.skip = !this.skip; this.auto = false; this.buildHud(); }, this.skip],
        ['나가기', () => this.director.go('story'), false],
      ];
      this.buttons = hud.map(([label, onClick, selected], k) => new Button({ x: 400 + k * 58, y: 6, w: 54, h: 20, label, size: 10, onClick, selected }));
      if (this.battle) {
        this.buttons.push(new Button({ x: 235, y: 236, w: 170, h: 30, label: '전투 시작', size: 12, accent: PAL.blood,
          onClick: () => this.startBattle() }));
      }
      if (this.ended) {
        this.buttons.push(new Button({ x: 245, y: 222, w: 150, h: 30, label: '스토리로 ▶', size: 12, onClick: () => this.director.go('story') }));
      }
    },

    /** Leaves for the card battle; winning comes back to the command after the battle. */
    startBattle() {
      if (!this.battle) return;
      if (!ENCOUNTERS[this.stage.id]) { this.battle = null; this.buildHud(); this.next(); return; }
      this.director.go('battle', { stageId: this.stage.id, resumeAt: this.i, bg: this.bg });
    },

    /** Puts a speaker on stage (if drawn) and lays the stage out again. */
    enterCast(name) {
      const info = castFor(name);
      if (!info) return null;
      let c = this.cast.find((x) => x.key === info.key);
      if (!c) {
        const pid = PORTRAIT_BY_NAME[name] || null;
        c = { key: info.key, info, pid, face: pid ? expressionFor(pid, null) : null, fade: false, x: 320, targetX: 320, alpha: 0, expr: null, age: 0 };
        this.cast.push(c);
        if (this.cast.length > 3) {
          const k = this.cast.findIndex((x) => x.key !== this.speaker && x !== c);
          this.cast.splice(k, 1);
        }
        const xs = LAYOUT[this.cast.length];
        this.cast.forEach((x, n) => { x.targetX = xs[n]; if (x === c) x.x = xs[n] + 24; });
      }
      return c;
    },

    /**
     * Applies one command. Returns true when the command stops play (waits for the player or a timer).
     * @param {boolean} silent fast-forward: change state, never stop
     */
    apply(c, silent = false) {
      switch (c.type) {
        case 'bg':
          this.bg = parseBackground(c.text);
          this.cast = [];
          this.heroOn = false;
          if (silent) this.heroAlpha = 0;
          this.blackTarget = 0;
          if (silent) this.black = 0;
          return false;
        case 'bgm':
          this.bgm = { text: c.text, t: silent ? 0 : 4 };
          return false;
        case 'se':
          if (!silent) this.captions.push({ text: c.text, t: 2.8 });
          return false;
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
          this.battle = { text: c.text };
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
          this.side = c.name === '주인공';
          if (this.side) this.heroOn = true;
          if (this.side) this.heroFace = expressionFor('protagonist', cue || c.expr, this.heroFace);
          this.log.push({ name: c.name, expr: c.expr, text: c.text });
          if (silent) return false;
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
      this.line = null;
      this.skip = false;
      this.auto = false;
      const first = !game.save.progress.cleared[this.stage.id];
      game.save.progress.cleared[this.stage.id] = true;
      if (first) { game.save.currency.echo += FIRST_CLEAR_REWARD; this.reward = FIRST_CLEAR_REWARD; }
      game.persist();
      this.buildHud();
    },

    lineDone() {
      return !this.line || this.line.shown >= this.line.text.length;
    },

    /** The player's "continue" (click, space, enter). */
    advance() {
      if (this.showLog) { this.showLog = false; this.buildHud(); return; }
      if (this.battle) { this.startBattle(); return; }
      if (this.ended) return;
      if (this.cg) { this.cg = null; this.next(); return; }
      if (this.wait > 0) return;
      if (!this.lineDone()) { this.line.shown = this.line.text.length; return; }
      this.next();
    },

    update(dt) {
      const cps = option(game.save, 'textSpeed').cps;
      if (this.line && !this.lineDone()) this.line.shown = this.skip ? this.line.text.length : Math.min(this.line.text.length, this.line.shown + cps * dt);
      for (const c of this.cast) {
        c.x += (c.targetX - c.x) * Math.min(1, dt * 10);
        c.alpha = Math.min(1, c.alpha + dt * 4);
        c.age += dt;
      }
      this.heroAlpha = this.heroOn ? Math.min(1, this.heroAlpha + dt * 4) : Math.max(0, this.heroAlpha - dt * 4);
      this.black += (this.blackTarget - this.black) * Math.min(1, dt * 3);
      if (this.bgm && this.bgm.t > 0) this.bgm.t -= dt;
      this.captions.forEach((c) => { c.t -= dt; });
      this.captions = this.captions.filter((c) => c.t > 0);
      if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
      if (this.shake > 0) this.shake -= dt;
      if (this.flash > 0) this.flash -= dt;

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
      for (const c of this.cast) {
        const speaking = c.key === this.speaker;
        const m = speaking ? exprMotion(c.expr, c.age) : { x: 0, y: 0 };
        ctx.save();
        ctx.globalAlpha = c.alpha;
        const listener = !speaking && (!!this.speaker || this.side);
        const bust = c.pid && drawPortrait(ctx, c.pid, c.face, c.x + m.x, BUST.bottom + Math.min(0, m.y),
          { height: BUST.height, dim: listener, fade: c.fade });
        if (!bust) drawBustSilhouette(ctx, c.info.silhouette, listener ? shade(c.info.color, 0.45) : c.info.color, c.x + m.x, BUST.bottom + Math.min(0, m.y));
        ctx.restore();
        if (speaking && c.expr && this.line && !c.pid) {
          const label = c.expr;
          const w = measure(ctx, label, 10) + 12;
          panel(ctx, c.x - w / 2 + 40, 40, w, 18, { border: c.info.color });
          text(ctx, label, c.x + 40, 49, { size: 10, align: 'center', baseline: 'middle', color: PAL.ink });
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
      if (this.wait > 0 && this.black < 0.5) text(ctx, '……', W / 2, 300, { color: PAL.inkFaint, align: 'center', alpha: 0.6 });
    },

    drawCaptions(ctx) {
      text(ctx, `${this.stage.act}막 ${this.stage.num}스테이지 · ${this.stage.title}`, 12, 10, { size: 10, color: PAL.inkDim });
      if (this.bgm && this.bgm.t > 0) {
        const a = Math.min(1, this.bgm.t);
        text(ctx, `♪ ${this.bgm.text}`, 12, 26, { size: 10, color: PAL.amber, alpha: a });
      }
      this.captions.forEach((c, k) => {
        const a = Math.min(1, c.t * 1.5);
        const w = measure(ctx, c.text, 10) + 30;
        panel(ctx, W / 2 - w / 2, 44 + k * 24, w, 20, { alpha: a * 0.9, border: PAL.smoke });
        text(ctx, `[SE] ${c.text}`, W / 2, 54 + k * 24, { size: 10, align: 'center', baseline: 'middle', color: PAL.inkDim, alpha: a });
      });
    },

    drawBanner(ctx) {
      const a = Math.min(1, this.banner.t * 2, (2 - this.banner.t) * 4);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(5,5,7,0.82)';
      ctx.fillRect(0, 104, W, 54);
      ctx.fillStyle = PAL.blood; ctx.fillRect(0, 104, W, 1); ctx.fillRect(0, 157, W, 1);
      ctx.restore();
      text(ctx, this.banner.name, W / 2, 112, { size: 24, bold: true, align: 'center', color: PAL.amberHi, alpha: a });
      if (this.banner.title) text(ctx, this.banner.title, W / 2, 140, { size: 10, align: 'center', color: PAL.inkDim, alpha: a });
    },

    drawBox(ctx, t) {
      const l = this.line;
      panel(ctx, BOX.x, BOX.y, BOX.w, BOX.h, { fill: 'rgba(12,11,16,0.94)', alpha: 1 });
      const tx = BOX.x + 20;
      if (l.kind === 'say') {
        const label = l.expr ? `${l.name}  · ${l.expr}` : l.name;
        const w = Math.max(70, measure(ctx, label, 12, true) + 24);
        const nx = BOX.x + 10;
        panel(ctx, nx, BOX.y - 18, w, 22, { border: l.color });
        text(ctx, l.name, nx + 12, BOX.y - 12, { size: 12, bold: true, color: l.color });
        if (l.expr) text(ctx, `· ${l.expr}`, nx + 16 + measure(ctx, l.name, 12, true), BOX.y - 12, { size: 12, color: PAL.inkDim });
      }
      const shown = l.kind === 'say' ? `「${l.text.slice(0, Math.floor(l.shown))}${l.shown >= l.text.length ? '」' : ''}` : l.text.slice(0, Math.floor(l.shown));
      const color = l.kind === 'say' ? PAL.ink : '#cfc4b0';
      wrap(ctx, shown, BOX.x + BOX.w - 20 - tx, 12).slice(0, 4).forEach((ln, k) => text(ctx, ln, tx, BOX.y + 14 + k * 18, { color }));
      if (this.lineDone() && Math.floor(t * 2.5) % 2 === 0) text(ctx, '▼', BOX.x + BOX.w - 18, BOX.y + BOX.h - 18, { size: 10, color: PAL.amber });
      if (this.auto || this.skip) text(ctx, this.skip ? '스킵 중' : '자동', BOX.x + BOX.w - 30, BOX.y + BOX.h - 18, { size: 10, color: PAL.inkFaint, align: 'right' });
    },

    drawCg(ctx, t) {
      const cg = this.cg;
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(0, 0, W, H);
      if (cg.lines.length) {
        // a document: the posting order
        ctx.fillStyle = '#cbbd9c'; ctx.fillRect(170, 40, 300, 250);
        ctx.fillStyle = '#b3a482'; ctx.fillRect(170, 40, 300, 4); ctx.fillRect(170, 286, 300, 4);
        ctx.fillStyle = '#7a2a22'; ctx.fillRect(420, 230, 30, 30);
        text(ctx, '발 령 장', W / 2, 62, { size: 16, bold: true, color: '#2a1e16', align: 'center', shadow: false });
        ctx.fillStyle = '#6b5a44'; ctx.fillRect(200, 92, 240, 1);
        cg.lines.forEach((ln, k) => wrap(ctx, ln, 230, 12).forEach((w2, j) => text(ctx, w2, 206, 112 + k * 40 + j * 16, { color: '#2a1e16', shadow: false })));
        text(ctx, '로그레스 왕국 정부', 440, 266, { size: 10, color: '#4a3a2a', align: 'right', shadow: false });
      } else {
        panel(ctx, 70, 34, 500, 230, { fill: '#08070b', border: PAL.blood });
        if (cg.lying) {
          const info = castFor(cg.lying);
          ctx.fillStyle = 'rgba(120,10,10,0.45)';
          ctx.beginPath(); ctx.ellipse(320, 214, 110, 14, 0, 0, Math.PI * 2); ctx.fill();
          drawSilhouette(ctx, info.silhouette, shade(info.color, 0.7), 320, 206, 2, { lying: true });
        }
        text(ctx, `— ${cg.title} —`, W / 2, 276, { size: 12, color: PAL.inkDim, align: 'center' });
      }
      if (Math.floor(t * 2.5) % 2 === 0) text(ctx, '클릭하여 계속', W / 2, 330, { size: 10, color: PAL.inkFaint, align: 'center' });
    },

    drawBattle(ctx) {
      ctx.fillStyle = 'rgba(30,4,4,0.7)';
      ctx.fillRect(0, 0, W, H);
      panel(ctx, 150, 90, 340, 190, { border: PAL.blood });
      text(ctx, '전투 돌입', W / 2, 106, { size: 24, bold: true, color: PAL.bloodHi, align: 'center' });
      const parts = this.battle.text.split('·').map((s) => s.trim());
      parts.forEach((p, k) => text(ctx, p, W / 2, 146 + k * 18, { color: k === 0 ? PAL.ink : PAL.inkDim, align: 'center' }));
      if (ENCOUNTERS[this.stage.id]) text(ctx, `${ENCOUNTERS[this.stage.id].title}`, W / 2, 212, { size: 10, color: PAL.amber, align: 'center' });
    },

    drawEnd(ctx) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, W, H);
      panel(ctx, 190, 110, 260, 156, { border: PAL.amber });
      text(ctx, '스테이지 클리어', W / 2, 128, { size: 16, bold: true, color: PAL.amber, align: 'center' });
      text(ctx, `${this.stage.act}막 ${this.stage.num}스테이지 · ${this.stage.title}`, W / 2, 158, { size: 10, color: PAL.inkDim, align: 'center' });
      text(ctx, this.reward ? `첫 클리어 보상  잔향석 +${this.reward}` : '보상은 이미 받았어요', W / 2, 186, { color: PAL.amberHi, align: 'center' });
    },

    drawOver(ctx) {
      if (!this.showLog) return;
      ctx.fillStyle = 'rgba(5,5,7,0.92)';
      ctx.fillRect(0, 30, W, H - 30);
      text(ctx, '대사 로그 (휠로 스크롤, 클릭하여 닫기)', 20, 38, { size: 10, color: PAL.inkFaint });
      const rows = [];
      for (const e of this.log) {
        const body = e.name ? `「${e.text}」` : e.text;
        const lines = wrap(ctx, body, 470, 10);
        lines.forEach((ln, k) => rows.push({ name: k === 0 ? e.name : '', ln, narr: !e.name }));
      }
      const maxRows = Math.floor((H - 70) / 14);
      const start = Math.max(0, rows.length - maxRows - this.logScroll);
      rows.slice(start, start + maxRows).forEach((r, k) => {
        const y = 56 + k * 14;
        if (r.name) text(ctx, r.name, 120, y, { size: 10, color: PAL.amber, align: 'right' });
        text(ctx, r.ln, 132, y, { size: 10, color: r.narr ? PAL.inkDim : PAL.ink, shadow: false });
      });
    },

    click() { this.advance(); },
    wheel(dy) {
      if (this.showLog) this.logScroll = Math.max(0, this.logScroll - dy * 3);
      else if (dy > 0) this.advance();
    },
    key(e) {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); this.advance(); }
      else if (e.key === 'a' || e.key === 'A') { this.auto = !this.auto; this.skip = false; this.buildHud(); }
      else if (e.key === 's' || e.key === 'S') { this.skip = !this.skip; this.auto = false; this.buildHud(); }
      else if (e.key === 'l' || e.key === 'L') { this.showLog = !this.showLog; this.logScroll = 0; }
      else if (e.key === 'Escape') { if (this.showLog) this.showLog = false; else this.director.go('story'); }
    },
  };
  return scene;
}
