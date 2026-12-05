// Battle: the card battle screen. Rules live in src/battle/engine.js; this file draws the
// state, turns clicks into engine calls and animates what the engine records in `events`.
//
// Layout (640×360): hero bust on the left, enemies on the right with HP and intent under
// their feet, hero bars and will under the bust, the hand along the bottom (skill cards
// left, scroll cards right), 턴 종료 at the far right. A selected card shows its text over
// the bust. In the tutorial a coach bubble sits along the top.
import { PAL } from '../art/palette.js';
import { drawBackground } from '../art/backgrounds.js';
import { drawSilhouette } from '../art/silhouettes.js';
import { drawPortrait, PORTRAITS } from '../art/portraits.js';
import { Button, panel, text, wrap, measure } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';
import { STATUSES, BATTLE_RULES } from '../data/statuses.js';
import { describeEffects } from '../data/describe.js';
import { CATEGORY } from '../data/scrolls.js';
import { ENCOUNTERS, ENEMIES, buildEncounter, fighterFor } from '../data/encounters.js';
import {
  createBattle, playCard, playUltimate, endTurn, stepEnemy, canPlay, cardCost, needsTarget,
  aliveEnemies, isShaken, enemyHitDamage, addEnemy,
} from '../battle/engine.js';

const CARD = { w: 54, h: 80, y: 274, step: 56, skillX: 8, scrollX: 296 };
const END_BTN = { x: 582, y: 274, w: 52, h: 80 };
const ENEMY_FOOT = 226;
const ENEMY_X = { 1: [490], 2: [430, 556], 3: [380, 482, 584], 4: [360, 446, 532, 610] };
const HERO_POS = { x: 112, y: 150 };
const ENEMY_STEP_DELAY = 0.7;
/** Enemy intents stay hidden: design/game-brief.md, Out of scope ("적 행동 예고 · 넣지 않음"). */
const SHOW_INTENT = false;
const KIND_COLOR = { skill: PAL.amber, scroll: '#6fa8d6', ult: PAL.bloodHi };

/** Short Korean label for an enemy's next action. */
function intentLabel(b, e) {
  const a = e.intent;
  if (!a) return '';
  const parts = [];
  if (a.dmg) parts.push(`공격 ${enemyHitDamage(b, e, a)}${a.hits > 1 ? `×${a.hits}` : ''}`);
  if (a.san) parts.push(`공포 ${a.san}`);
  if (a.guard) parts.push(`방어 ${a.guard}`);
  if (a.status) parts.push(a.status.target === 'self' ? '강화' : STATUSES[a.status.s].name);
  return parts.join(' · ') || '대기';
}

function statusChips(ctx, statuses, x, y, maxW, align = 'left') {
  const items = Object.entries(statuses).filter(([, v]) => v > 0);
  let cx = x;
  const widths = items.map(([s, v]) => measure(ctx, `${STATUSES[s] ? STATUSES[s].name : s}${v}`, 10) + 8);
  const total = widths.reduce((a, w) => a + w + 2, 0);
  if (align === 'center') cx = x - Math.min(total, maxW) / 2;
  items.forEach(([s, v], k) => {
    const w = widths[k];
    if (cx + w > x + maxW && align === 'left') return;
    const buff = STATUSES[s] && STATUSES[s].kind === 'buff';
    panel(ctx, cx, y, w, 14, { fill: buff ? '#14202a' : '#2a1414', border: buff ? '#3c6a88' : '#7a2a24' });
    text(ctx, `${STATUSES[s] ? STATUSES[s].name : s}${v}`, cx + w / 2, y + 7, { size: 10, align: 'center', baseline: 'middle', color: PAL.ink, shadow: false });
    cx += w + 2;
  });
}

function bar(ctx, x, y, w, h, frac, color, back = '#1a1418') {
  ctx.fillStyle = '#000'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = back; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color; ctx.fillRect(x, y, Math.round(w * Math.max(0, Math.min(1, frac))), h);
}

/**
 * @param {{save:object, persist:Function}} game
 */
export function battleScene(game) {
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
      this.bg = bg || { place: '시장 뒷골목', time: 'night', raw: '시장 뒷골목 · 밤' };
      this.heroId = heroId;
      this.start();
    },

    start() {
      const opt = buildEncounter(this.stageId, { heroId: this.heroId });
      this.b = createBattle(opt);
      this.fighter = fighterFor(this.heroId || this.enc.hero);
      Object.assign(this, {
        sel: null, target: aliveEnemies(this.b)[0].key, floaters: [], shake: 0, flashHero: 0,
        enemyTimer: 0, heroMood: 'idle', moodT: 0, coach: null, seen: new Set(), queue: [],
        anim: {}, joined: new Set(), banner: { text: `${this.b.turn}턴`, t: 1.2 }, resultShown: false, lastPhase: 'player',
      });
      this.layoutEnemies();
      this.drainEvents();
      this.tip('start');
      this.buildButtons();
    },

    layoutEnemies() {
      const xs = ENEMY_X[Math.min(4, this.b.enemies.length)];
      this.b.enemies.forEach((e, k) => { e.x = xs[k]; if (this.anim[e.key] == null) this.anim[e.key] = { hit: 0, act: 0, fade: 1 }; });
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

    mood(m, secs = 0.9) { this.heroMood = m; this.moodT = secs; },

    heroExpr() {
      const p = PORTRAITS[this.fighter.id];
      if (!p) return null;
      if (this.coach && this.coach.speaker === this.fighter.id) return this.coach.expr;
      const b = this.b;
      if (b.phase === 'won') return p.battle.win;
      if (this.moodT > 0) return p.battle[this.heroMood] || p.battle.idle;
      if (isShaken(b) || b.hero.panic) return p.battle.shaken;
      return p.battle.idle;
    },

    buildButtons() {
      const b = this.b;
      this.buttons = [new Button({ x: 576, y: 3, w: 58, h: 18, label: '포기', size: 10, onClick: () => this.giveUp() })];
      if (b.phase === 'won') {
        this.buttons.push(new Button({ x: 250, y: 214, w: 140, h: 30, label: '계속 ▶', size: 12,
          onClick: () => this.director.go('dialogue', { stageId: this.stageId, at: this.resumeAt }) }));
      } else if (b.phase === 'lost') {
        this.buttons.push(new Button({ x: 200, y: 214, w: 110, h: 30, label: '재도전', size: 12, onClick: () => this.start() }));
        this.buttons.push(new Button({ x: 330, y: 214, w: 110, h: 30, label: '스토리로', size: 12, onClick: () => this.director.go('story') }));
      }
    },

    giveUp() {
      if (this.b.phase === 'won') return;
      this.director.go('story');
    },

    /** Turns engine events into floating numbers, shakes and coach lines. */
    drainEvents() {
      const b = this.b;
      for (const ev of b.events) {
        const pos = ev.target === 'hero' ? HERO_POS : (b.enemies[ev.target] ? { x: b.enemies[ev.target].x, y: 120 } : null);
        switch (ev.type) {
          case 'dmg':
            if (pos) this.float(pos, ev.v ? `-${ev.v}` : (ev.blocked ? '막음' : '0'), ev.target === 'hero' ? PAL.bloodHi : PAL.ink);
            if (ev.blocked && ev.v) this.float({ x: pos.x, y: pos.y + 14 }, `방어 ${ev.blocked}`, '#6fa8d6');
            if (ev.target === 'hero') {
              if (ev.v > 0) { this.mood('hurt'); this.flashHero = 0.3; if (game.save.settings.shake) this.shake = 0.25; }
            } else if (this.anim[ev.target]) this.anim[ev.target].hit = 0.3;
            break;
          case 'heal': if (pos) this.float(pos, `+${ev.v}`, '#7fd68a'); break;
          case 'sanity':
            this.float({ x: HERO_POS.x + 40, y: HERO_POS.y + 30 }, `정신력 ${ev.v > 0 ? '+' : ''}${ev.v}`, ev.v > 0 ? '#b6a6e6' : '#9a6ad6');
            if (ev.v < 0 && b.hero.sanity < 85) this.tip('sanity');
            break;
          case 'status': if (pos) this.float({ x: pos.x, y: pos.y - 16 }, `${STATUSES[ev.s] ? STATUSES[ev.s].name : ev.s} ${ev.v > 0 ? '+' : ''}${ev.v}`, STATUSES[ev.s] && STATUSES[ev.s].kind === 'buff' ? '#8ac6e6' : '#e6a06a'); break;
          case 'miss': if (pos) this.float(pos, ev.reason === 'stun' ? '기절!' : '겁먹음!', PAL.amberHi); break;
          case 'act': if (this.anim[ev.target]) this.anim[ev.target].act = 0.35; break;
          case 'kill': this.tip('kill'); break;
          case 'panic': this.float(HERO_POS, '공황!', PAL.bloodHi); break;
          case 'burn': this.director.notify(`손패가 가득 차서 「${ev.name}」이(가) 불탔어요`); break;
          case 'emptyDeck': this.director.notify(`${ev.kind === 'skill' ? '스킬' : '스크롤'} 덱이 비었어요 · 정신력 −${BATTLE_RULES.emptyDeckSanityLoss}`); break;
          case 'ultReady': this.tip('ult'); this.float(HERO_POS, '혼향 가득!', PAL.amberHi); break;
          case 'allyAct': this.float({ x: HERO_POS.x + 70, y: 90 }, ev.name, '#8ac6e6'); break;
          case 'turn': this.banner = { text: `${ev.turn}턴`, t: 1.1 }; break;
          default: break;
        }
      }
      b.events.length = 0;
    },

    float(pos, str, color) {
      const n = this.floaters.filter((f) => Math.abs(f.x - pos.x) < 30 && f.t > 0.6).length;
      this.floaters.push({ x: pos.x, y: pos.y - n * 12, str, color, t: 1.1 });
    },

    afterAction() {
      this.drainEvents();
      const b = this.b;
      this.layoutEnemies();
      if (!aliveEnemies(b).some((e) => e.key === this.target)) this.target = aliveEnemies(b)[0] ? aliveEnemies(b)[0].key : 0;
      if (b.phase !== this.lastPhase) {
        this.lastPhase = b.phase;
        if (b.phase === 'won' || b.phase === 'lost') { this.sel = null; this.coach = null; this.queue = []; }
        this.buildButtons();
      }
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
          this.layoutEnemies();
          (r.lines || []).forEach((k) => this.tip(k));
        }
      }
      if (b.turn === 2) this.tip('turn2');
      this.afterAction();
    },

    selectCard(kind, index) {
      const b = this.b;
      if (b.phase !== 'player' || !b.piles[kind].hand[index]) return;
      const same = this.sel && this.sel.kind === kind && this.sel.index === index;
      if (!same) {
        this.sel = { kind, index };
        this.tip('select');
        return;
      }
      this.play(kind, index, this.target);
    },

    play(kind, index, targetKey) {
      const b = this.b;
      const c = kind === 'ult' ? { card: b.hero.ultimate } : b.piles[kind].hand[index];
      const ok = kind === 'ult' ? playUltimate(b, targetKey) : playCard(b, kind, index, targetKey);
      if (!ok) {
        this.director.notify(b.hero.panicTurn ? '공황 상태라 이번 턴엔 카드를 못 써요' : '의지가 모자라요');
        return;
      }
      this.sel = null;
      const attack = c.card.effects.some((e) => e.t === 'dmg');
      this.mood(kind === 'ult' ? 'ult' : attack ? 'attack' : 'idle', kind === 'ult' ? 1.4 : 0.8);
      if (kind === 'ult' && game.save.settings.shake) this.shake = 0.5;
      this.tip('played');
      if (kind === 'scroll') this.tip('scroll');
      this.afterAction();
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
      this.floaters.forEach((f) => { f.t -= dt; f.y -= dt * 18; });
      this.floaters = this.floaters.filter((f) => f.t > 0);
      if (this.shake > 0) this.shake -= dt;
      if (this.flashHero > 0) this.flashHero -= dt;
      if (this.moodT > 0) this.moodT -= dt;
      if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
      if (this.coach) this.coach.t += dt;
      for (const a of Object.values(this.anim)) {
        a.hit = Math.max(0, a.hit - dt);
        a.act = Math.max(0, a.act - dt);
      }
      for (const e of b.enemies) if (e.dead) this.anim[e.key].fade = Math.max(0, this.anim[e.key].fade - dt * 1.5);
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

    // ---------- drawing ----------

    draw(ctx, t) {
      const b = this.b;
      ctx.save();
      if (this.shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * 6), Math.round((Math.random() - 0.5) * 6));
      drawBackground(ctx, this.bg, t);
      ctx.fillStyle = 'rgba(8,4,6,0.35)';
      ctx.fillRect(0, 0, W, H);
      this.drawEnemies(ctx, t);
      this.drawHero(ctx, t);
      ctx.restore();
      this.drawTopBar(ctx);
      this.drawHeroBars(ctx, t);
      this.drawHand(ctx, t);
      if (this.sel) this.drawDetail(ctx);
      for (const f of this.floaters) {
        text(ctx, f.str, f.x, f.y, { size: 12, bold: true, align: 'center', color: f.color, alpha: Math.min(1, f.t * 2) });
      }
      if (this.banner && b.phase === 'player') {
        const a = Math.min(1, this.banner.t * 3);
        text(ctx, this.banner.text, 470, 60, { size: 24, bold: true, align: 'center', color: PAL.amberHi, alpha: a });
      }
      if (b.phase === 'enemy') text(ctx, '상대 차례…', 470, 60, { size: 12, align: 'center', color: PAL.bloodHi });
      if (this.coach) this.drawCoach(ctx, t);
      if (b.phase === 'won' || b.phase === 'lost') this.drawResult(ctx);
    },

    drawTopBar(ctx) {
      ctx.fillStyle = 'rgba(5,5,7,0.82)';
      ctx.fillRect(0, 0, W, 24);
      ctx.fillStyle = PAL.blood; ctx.fillRect(0, 24, W, 1);
      text(ctx, `전투 · ${this.enc.title}`, 10, 6, { size: 10, color: PAL.inkDim });
      text(ctx, `${this.b.turn}턴`, 300, 5, { size: 12, bold: true, color: PAL.amber, align: 'center' });
      const sk = this.b.piles.skill.draw.length;
      const sc = this.b.piles.scroll.draw.length;
      text(ctx, `덱  스킬 ${sk} · 스크롤 ${sc}`, 566, 6, { size: 10, color: PAL.inkFaint, align: 'right' });
    },

    drawHero(ctx, t) {
      const b = this.b;
      const expr = this.heroExpr();
      const bob = Math.round(Math.sin(t * 1.6) * 1.5);
      const lunge = this.heroMood === 'attack' || this.heroMood === 'ult' ? Math.max(0, this.moodT - 0.4) * 30 : 0;
      const hurt = this.flashHero > 0 ? Math.round(Math.sin(this.flashHero * 60) * 3) : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.ellipse(110, 234, 90, 6, 0, 0, Math.PI * 2); ctx.fill();
      const drawn = expr && drawPortrait(ctx, this.fighter.id, expr, 112 + lunge + hurt, 238 + bob, { height: 214, fade: b.hero.panic });
      if (!drawn) drawSilhouette(ctx, this.fighter.silhouette || { height: 86, build: 1, hair: 'short', coat: 'jacket', acc: 'none' }, this.fighter.color, 112 + lunge + hurt, 236, 2);
      if (this.flashHero > 0) {
        ctx.fillStyle = `rgba(190,30,30,${this.flashHero})`;
        ctx.fillRect(0, 25, 230, 212);
      }
      statusChips(ctx, b.hero.statuses, 8, 30, 220);
      b.allies.forEach((a, k) => {
        const label = `${a.kind === 'turret' ? '포탑' : '동행'} ${a.name} ${a.turns}`;
        const w = measure(ctx, label, 10) + 10;
        panel(ctx, 8, 48 + k * 16, w, 14, { fill: '#142018', border: '#3c7a52' });
        text(ctx, label, 13, 55 + k * 16, { size: 10, baseline: 'middle', color: PAL.ink, shadow: false });
      });
    },

    drawEnemies(ctx, t) {
      const b = this.b;
      for (const e of b.enemies) {
        const a = this.anim[e.key];
        if (!a || a.fade <= 0) continue;
        const targeted = e.key === this.target && !e.dead && b.phase === 'player';
        const lunge = a.act > 0 ? -Math.round(Math.sin((a.act / 0.35) * Math.PI) * 14) : 0;
        const jit = a.hit > 0 ? Math.round(Math.sin(a.hit * 70) * 3) : 0;
        ctx.save();
        ctx.globalAlpha = a.fade;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.beginPath(); ctx.ellipse(e.x, ENEMY_FOOT, 34, 5, 0, 0, Math.PI * 2); ctx.fill();
        if (targeted) {
          ctx.fillStyle = 'rgba(232,180,106,0.12)';
          ctx.fillRect(e.x - 46, 40, 92, ENEMY_FOOT - 36);
        }
        const rim = a.hit > 0 ? '#ffffff' : e.dead ? '#3a3036' : e.color;
        drawSilhouette(ctx, e.silhouette, rim, e.x + lunge + jit, ENEMY_FOOT, 2, { flip: true });
        ctx.restore();
        if (e.dead) continue;
        // name, HP, intent, statuses under the feet
        const bw = 84;
        text(ctx, e.name, e.x, ENEMY_FOOT + 3, { size: 10, align: 'center', color: targeted ? PAL.amberHi : PAL.ink });
        bar(ctx, e.x - bw / 2, ENEMY_FOOT + 16, bw, 5, e.hp / e.maxHp, PAL.bloodHi);
        text(ctx, `${e.hp}/${e.maxHp}${e.statuses.guard ? ` ▣${e.statuses.guard}` : ''}`, e.x, ENEMY_FOOT + 23, { size: 10, align: 'center', color: PAL.inkDim });
        const intent = intentLabel(b, e);
        if (SHOW_INTENT && b.phase !== 'won') {
          const iw = measure(ctx, intent, 10) + 10;
          panel(ctx, e.x - iw / 2, 30, iw, 15, { fill: '#1e1012', border: e.intent && e.intent.dmg ? PAL.blood : '#6a5a3a' });
          text(ctx, intent, e.x, 38, { size: 10, align: 'center', baseline: 'middle', color: PAL.ink, shadow: false });
        }
        const others = { ...e.statuses };
        delete others.guard;
        statusChips(ctx, others, e.x, 47, 100, 'center');
      }
    },

    drawHeroBars(ctx, t) {
      const h = this.b.hero;
      const r = this.b.rules;
      ctx.fillStyle = 'rgba(5,5,7,0.78)';
      ctx.fillRect(0, 238, 340, 34);
      text(ctx, h.name, 8, 241, { size: 10, bold: true, color: this.fighter.color });
      const rows = [
        ['체력', h.hp / h.maxHp, PAL.bloodHi, `${h.hp}/${h.maxHp}`],
        ['정신력', h.sanity / r.sanityMax, h.sanity < r.sanityShaken ? '#9a6ad6' : '#b6a6e6', `${h.sanity}${h.panic ? ' 공황' : h.sanity < r.sanityShaken ? ' 동요' : ''}`],
      ];
      rows.forEach(([label, frac, color, num], k) => {
        const y = 253 + k * 10;
        text(ctx, label, 8, y - 2, { size: 10, color: PAL.inkDim, shadow: false });
        bar(ctx, 46, y, 110, 5, frac, color);
        text(ctx, num, 160, y - 2, { size: 10, color: PAL.ink, shadow: false });
      });
      // soul
      text(ctx, '혼향', 50, 240, { size: 10, color: PAL.inkDim, shadow: false });
      bar(ctx, 76, 243, 80, 4, h.soul / r.soulMax, h.ultReady && Math.floor(t * 4) % 2 ? PAL.lamp : PAL.amber);
      // will pips
      text(ctx, '의지', 214, 241, { size: 10, color: PAL.inkDim, shadow: false });
      const pips = Math.max(h.willCap, h.will);
      for (let i = 0; i < pips; i++) {
        const x = 240 + i * 13;
        ctx.fillStyle = '#000'; ctx.fillRect(x - 1, 240, 11, 11);
        ctx.fillStyle = i < h.will ? PAL.amberHi : '#2a2420';
        ctx.fillRect(x, 241, 9, 9);
      }
      text(ctx, `${h.will}/${h.willCap}`, 240 + pips * 13 + 4, 241, { size: 10, color: PAL.amberHi, shadow: false });
      // ultimate
      if (h.ultReady && this.b.phase === 'player') {
        const on = Math.floor(t * 3) % 2 === 0;
        panel(ctx, 214, 254, 120, 16, { fill: on ? '#3a1612' : '#2a1210', border: PAL.bloodHi });
        text(ctx, '혼향 해방!', 274, 262, { size: 10, align: 'center', baseline: 'middle', color: PAL.amberHi, shadow: false });
      } else if (h.panicTurn) {
        text(ctx, '공황: 이번 턴은 아무것도 못 해요', 214, 258, { size: 10, color: PAL.bloodHi });
      }
    },

    cardRect(kind, index) {
      const x0 = kind === 'skill' ? CARD.skillX : CARD.scrollX;
      return { x: x0 + index * CARD.step, y: CARD.y, w: CARD.w, h: CARD.h };
    },

    drawCard(ctx, c, r, { playable, selected, kind }) {
      const color = KIND_COLOR[kind];
      const y = r.y - (selected ? 10 : 0);
      panel(ctx, r.x, y, r.w, r.h, { fill: kind === 'scroll' ? '#121822' : '#1e1610', border: selected ? PAL.lamp : playable ? color : '#3a3430' });
      const cost = cardCost(this.b, c);
      ctx.fillStyle = '#000'; ctx.fillRect(r.x + 3, y + 3, 14, 14);
      ctx.fillStyle = playable ? color : '#4a4440'; ctx.fillRect(r.x + 4, y + 4, 12, 12);
      text(ctx, String(cost), r.x + 10, y + 10, { size: 10, bold: true, align: 'center', baseline: 'middle', color: '#120e0c', shadow: false });
      const lines = wrap(ctx, c.name, r.w - 6, 10).slice(0, 2);
      lines.forEach((ln, k) => text(ctx, ln, r.x + r.w / 2, y + 20 + k * 11, { size: 10, align: 'center', color: playable ? PAL.ink : PAL.inkFaint, shadow: false }));
      const tag = kind === 'scroll' ? (CATEGORY[c.category] || '스크롤') : kind === 'ult' ? '필살' : ({ attack: '공격', defense: '방어', support: '보조' }[c.type] || '스킬');
      text(ctx, tag, r.x + r.w / 2, y + r.h - 14, { size: 10, align: 'center', color: color, alpha: playable ? 1 : 0.5, shadow: false });
      // tiny effect hint
      const hint = this.cardHint(c);
      if (hint) text(ctx, hint, r.x + r.w / 2, y + 46, { size: 10, align: 'center', color: PAL.amberHi, alpha: playable ? 0.9 : 0.4, shadow: false });
    },

    /** One short number for the card face: damage, guard or heal. */
    cardHint(c) {
      const d = c.effects.find((e) => e.t === 'dmg' && e.v);
      if (d) return `피해 ${d.v}${d.hits > 1 ? `×${d.hits}` : ''}`;
      const g = c.effects.find((e) => e.t === 'status' && e.s === 'guard');
      if (g) return `▣${g.v}`;
      const h = c.effects.find((e) => e.t === 'heal');
      if (h) return `+${h.v}`;
      return '';
    },

    drawHand(ctx) {
      const b = this.b;
      ctx.fillStyle = 'rgba(5,5,7,0.6)';
      ctx.fillRect(0, 272, W, 88);
      for (const kind of ['skill', 'scroll']) {
        const hand = b.piles[kind].hand;
        for (let i = 0; i < b.rules.handLimitPerKind; i++) {
          const r = this.cardRect(kind, i);
          if (!hand[i]) {
            ctx.strokeStyle = '#2a2420'; ctx.lineWidth = 1;
            ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
            continue;
          }
          const selected = this.sel && this.sel.kind === kind && this.sel.index === i;
          this.drawCard(ctx, hand[i].card, r, { playable: canPlay(b, kind, i), selected, kind });
        }
      }
      const on = b.phase === 'player';
      panel(ctx, END_BTN.x, END_BTN.y, END_BTN.w, END_BTN.h, { fill: on ? '#2a1210' : PAL.panel, border: on ? PAL.bloodHi : '#3a3430' });
      text(ctx, '턴', END_BTN.x + END_BTN.w / 2, END_BTN.y + 30, { size: 12, bold: true, align: 'center', baseline: 'middle', color: on ? PAL.ink : PAL.inkFaint });
      text(ctx, '종료', END_BTN.x + END_BTN.w / 2, END_BTN.y + 48, { size: 12, bold: true, align: 'center', baseline: 'middle', color: on ? PAL.ink : PAL.inkFaint });
    },

    drawDetail(ctx) {
      const b = this.b;
      const c = this.sel.kind === 'ult' ? b.hero.ultimate : (b.piles[this.sel.kind].hand[this.sel.index] || {}).card;
      if (!c) return;
      const kind = this.sel.kind;
      const x = 8; const w = 226;
      const body = wrap(ctx, describeEffects(c.effects), w - 20, 10);
      const flavor = c.flavor ? wrap(ctx, c.flavor, w - 20, 10) : [];
      const h = 50 + body.length * 13 + (flavor.length ? 6 + flavor.length * 12 : 0) + 16;
      const y = 236 - h;
      panel(ctx, x, y, w, h, { fill: 'rgba(14,12,18,0.96)', border: KIND_COLOR[kind] });
      text(ctx, c.name, x + 10, y + 8, { size: 12, bold: true, color: KIND_COLOR[kind] });
      text(ctx, `의지 ${cardCost(b, c)} · ${kind === 'scroll' ? `스크롤 · ${CATEGORY[c.category] || ''}` : kind === 'ult' ? '혼향 필살기' : '스킬'}`, x + 10, y + 26, { size: 10, color: PAL.inkDim });
      body.forEach((ln, k) => text(ctx, ln, x + 10, y + 42 + k * 13, { size: 10, color: PAL.ink }));
      flavor.forEach((ln, k) => text(ctx, ln, x + 10, y + 48 + body.length * 13 + k * 12, { size: 10, color: PAL.inkFaint, shadow: false }));
      const t = this.enc && this.target != null && needsTarget(c) && aliveEnemies(b).length > 1 ? '다시 누르기: 표시된 적 · 적 누르기: 그 적' : '한 번 더 누르면 사용';
      text(ctx, t, x + 10, y + h - 14, { size: 10, color: PAL.amber, shadow: false });
    },

    drawCoach(ctx, t) {
      const c = this.coach;
      const x = 238; const y = 64; const w = 338;
      const lines = wrap(ctx, c.text, w - 64, 10);
      const h = Math.max(46, 22 + lines.length * 13);
      panel(ctx, x, y, w, h, { fill: 'rgba(14,16,22,0.95)', border: c.speaker === 'namo' ? '#6fb7d6' : PAL.amber });
      // small face crop of the speaker
      ctx.save();
      ctx.beginPath(); ctx.rect(x + 4, y + 4, 44, h - 8); ctx.clip();
      if (!drawPortrait(ctx, c.speaker, c.expr, x + 26, y + 104, { height: 120 })) {
        ctx.fillStyle = '#222'; ctx.fillRect(x + 4, y + 4, 44, h - 8);
      }
      ctx.restore();
      const name = PORTRAITS[c.speaker] ? PORTRAITS[c.speaker].name : '';
      text(ctx, name, x + 56, y + 6, { size: 10, bold: true, color: c.speaker === 'namo' ? '#6fb7d6' : PAL.amber });
      const shown = Math.floor(c.t * 40);
      let left = shown;
      lines.forEach((ln, k) => {
        const part = ln.slice(0, Math.max(0, left));
        left -= ln.length;
        text(ctx, part, x + 56, y + 20 + k * 13, { size: 10, color: PAL.ink });
      });
      if (Math.floor(t * 2.5) % 2 === 0) text(ctx, this.queue.length ? '▶ 다음' : '✕ 닫기', x + w - 8, y + h - 14, { size: 10, align: 'right', color: PAL.inkFaint });
    },

    drawResult(ctx) {
      const won = this.b.phase === 'won';
      ctx.fillStyle = won ? 'rgba(10,8,4,0.6)' : 'rgba(30,4,4,0.7)';
      ctx.fillRect(0, 0, W, H);
      panel(ctx, 180, 112, 280, 146, { border: won ? PAL.amber : PAL.blood });
      text(ctx, won ? '전투 승리' : '전투 패배', W / 2, 128, { size: 24, bold: true, align: 'center', color: won ? PAL.amberHi : PAL.bloodHi });
      const sub = won ? `${this.b.turn}턴 · 카드 ${this.b.cardsPlayed}장 · 쓰러뜨린 적 ${this.b.kills}` : '다시 도전하거나 스토리로 돌아가요';
      text(ctx, sub, W / 2, 166, { size: 10, align: 'center', color: PAL.inkDim });
      if (won) text(ctx, '이야기가 이어져요', W / 2, 186, { size: 10, align: 'center', color: PAL.ink });
    },

    // ---------- input ----------

    click(p) {
      const b = this.b;
      if (this.coach && p.x >= 238 && p.x < 576 && p.y >= 64 && p.y < 124) { this.nextTip(); return; }
      if (b.phase === 'won' || b.phase === 'lost') return;
      if (b.phase !== 'player') return;
      // ultimate button
      if (b.hero.ultReady && p.x >= 214 && p.x < 334 && p.y >= 254 && p.y < 270) {
        if (this.sel && this.sel.kind === 'ult') this.play('ult', 0, this.target);
        else this.sel = { kind: 'ult', index: 0 };
        return;
      }
      if (p.x >= END_BTN.x && p.y >= END_BTN.y && p.y < END_BTN.y + END_BTN.h) { this.pressEnd(); return; }
      for (const kind of ['skill', 'scroll']) {
        for (let i = 0; i < b.piles[kind].hand.length; i++) {
          const r = this.cardRect(kind, i);
          if (p.x >= r.x && p.x < r.x + r.w && p.y >= r.y - 10 && p.y < r.y + r.h) { this.selectCard(kind, i); return; }
        }
      }
      for (const e of aliveEnemies(b)) {
        if (Math.abs(p.x - e.x) < 46 && p.y > 30 && p.y < ENEMY_FOOT + 30) {
          this.target = e.key;
          if (this.sel) this.play(this.sel.kind, this.sel.index, e.key);
          return;
        }
      }
      this.sel = null;
      if (this.coach) this.nextTip();
    },

    key(e) {
      const b = this.b;
      if (e.key === 'Escape') { if (this.sel) this.sel = null; else if (this.coach) this.nextTip(); return; }
      if (b.phase !== 'player') return;
      if (e.key === 'e' || e.key === 'E') this.pressEnd();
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
