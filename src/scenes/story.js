// Story: every stage as a node on one hand-drawn path, top to bottom, chapter after chapter.
// Drag (or wheel, or arrow keys) scrolls the path; tapping a node shows it on the right.
// Unslop: one amber accent for what is done and what is next, hairlines, sentence case.
import { STAMINA, spendStamina } from '../data/modes.js';
import { drawStamina } from '../ui/stamina.js';
import { PAL } from '../art/palette.js';
import { drawBackground } from '../art/backgrounds.js';
import { Button, text, wrap, rule, measure, leading } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';
import { breath } from '../engine/motion.js';
import { chapterName, CHAPTERS } from '../story/chapters.js';

/** Path layout: where the column sits and how far apart things are. */
const PATH_X = 16;
const VIEW_TOP = 50;
const NODE_GAP = 58;
const CHAPTER_GAP = 52;
const NODE_R = 12;
const BOSS_R = 16;
const SWAY = 24;
const TAP_SLOP = 6;

const pathW = () => Math.max(220, Math.min(320, Math.round(W * 0.44)));
const viewBottom = () => H - 6;

/** Sideways offset of node i: a slow, uneven wobble like a line drawn by hand. */
const wobble = (i) => Math.round(Math.sin(i * 1.7 + 0.4) * SWAY * 0.8 + Math.sin(i * 0.6) * SWAY * 0.3);

/** Fills a pixel disc (no anti-aliasing) at integer centre. */
function disc(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  for (let y = -r; y <= r; y++) {
    const w = Math.floor(Math.sqrt(r * r - y * y + r * 0.8));
    ctx.fillRect(cx - w, cy + y, w * 2 + 1, 1);
  }
}

/** Draws a pixel ring `thick` pixels wide. */
function ring(ctx, cx, cy, r, color, thick = 2) {
  ctx.fillStyle = color;
  for (let y = -r; y <= r; y++) {
    const outer = Math.floor(Math.sqrt(r * r - y * y + r * 0.8));
    const ri = r - thick;
    const inner = Math.abs(y) <= ri ? Math.floor(Math.sqrt(ri * ri - y * y + ri * 0.8)) : -1;
    if (inner < 0) { ctx.fillRect(cx - outer, cy + y, outer * 2 + 1, 1); continue; }
    ctx.fillRect(cx - outer, cy + y, outer - inner, 1);
    ctx.fillRect(cx + inner + 1, cy + y, outer - inner, 1);
  }
}

/**
 * The wavy link between two nodes: a 2px line that sways a little, drawn as pixel steps.
 * @param {number} seed keeps each link's sway its own
 */
function link(ctx, a, b, color, seed) {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.max(2, Math.ceil(len / 2));
  ctx.fillStyle = color;
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const sway = Math.sin(t * Math.PI * 2 + seed) * 3 * Math.sin(t * Math.PI);
    const x = Math.round(a.x + (b.x - a.x) * t + sway);
    const y = Math.round(a.y + (b.y - a.y) * t);
    ctx.fillRect(x - 1, y, 2, 2);
  }
}

/**
 * @param {{save:object, stages:object[]}} game
 */
export function storyScene(game) {
  return {
    buttons: [],
    selected: 0,
    scroll: 0,
    vel: 0,
    nodes: [],
    heads: [],
    contentH: 0,
    enter() {
      this.layoutPath();
      const next = this.nodes.findIndex((n) => n.stage && !this.cleared(n));
      this.selected = next >= 0 ? next : this.nodes.length - 1;
      this.vel = 0;
      this.centerOn(this.selected);
      this.build();
    },
    layout() { this.layoutPath(); this.clamp(); this.build(); },
    cleared(n) { return !!(n.stage && game.save.progress.cleared[n.stage.id]); },

    /** Lays every chapter's nodes down one column, with a placeholder where the script has a gap. */
    layoutPath() {
      const cx = PATH_X + Math.round(pathW() / 2);
      const nodes = [];
      const heads = [];
      let y = 0;
      let i = 0;
      const acts = [...new Set(game.stages.map((s) => s.act))];
      for (const act of acts) {
        y += nodes.length ? CHAPTER_GAP : 8;
        heads.push({ act, y });
        y += 32 + NODE_R + 20;
        const list = game.stages.filter((s) => s.act === act);
        let prev = null;
        const lastBattle = list.reduce((at, s, k) => (s.hasBattle ? k : at), -1);
        list.forEach((s, k) => {
          if (prev && s.num > prev.num + 1) {
            nodes.push({ gap: true, act, label: `${prev.num + 1}–${s.num - 1}`, x: cx + wobble(i), y, r: NODE_R - 2 });
            i++; y += NODE_GAP;
          }
          const boss = k === lastBattle && act > 0;
          nodes.push({ stage: s, act, x: cx + wobble(i), y, r: boss ? BOSS_R : (s.hasBattle ? NODE_R : NODE_R - 2), boss });
          prev = s; i++; y += NODE_GAP;
        });
        y -= NODE_GAP - 2 * NODE_R;
      }
      this.cx = cx;
      this.nodes = nodes;
      this.heads = heads;
      this.contentH = y + 40;
    },
    viewH() { return viewBottom() - VIEW_TOP; },
    maxScroll() { return Math.max(0, this.contentH - this.viewH()); },
    clamp() { this.scroll = Math.max(0, Math.min(this.maxScroll(), this.scroll)); },
    /** Screen y of a content y. */
    sy(y) { return VIEW_TOP + 16 + y - Math.round(this.scroll); },
    centerOn(i) {
      const n = this.nodes[i];
      if (!n) return;
      this.scroll = n.y - this.viewH() / 2 + 16;
      this.clamp();
    },
    /** Scrolls just enough to keep node i on screen. */
    keepVisible(i) {
      const n = this.nodes[i];
      const top = this.sy(n.y) - n.r - 30;
      const bottom = this.sy(n.y) + n.r + 30;
      if (top < VIEW_TOP) this.scroll -= VIEW_TOP - top;
      if (bottom > viewBottom()) this.scroll += bottom - viewBottom();
      this.clamp();
    },
    select(i) {
      if (!this.nodes[i] || this.nodes[i].gap) return;
      this.selected = i;
      this.keepVisible(i);
      this.build();
    },

    /** Starts a stage, paying 행동력 when it has a battle. */
    startStage(stage) {
      const cost = stage.hasBattle ? STAMINA.storyBattle : 0;
      if (cost && !spendStamina(game.save, cost)) { this.director.notify(`행동력이 모자라요 · 필요 ${cost}`); return; }
      if (cost) game.persist();
      this.director.go('dialogue', { stageId: stage.id });
    },

    build() {
      const b = [];
      const n = this.nodes[this.selected];
      if (n && n.stage) {
        const cost = n.stage.hasBattle ? STAMINA.storyBattle : 0;
        b.push(new Button({ x: W - 24 - 152, y: H - 52, w: 152, h: 32, label: this.cleared(n) ? '다시 보기' : '시작', kind: 'primary',
          sub: cost ? `행동력 ${cost}` : '', onClick: () => this.startStage(n.stage) }));
      }
      b.push(new Button({ x: W - 24 - 72, y: 12, w: 72, h: 24, label: '전투로', kind: 'text', onClick: () => this.director.go('fight') }));
      this.buttons = b;
    },

    // pointer: drag scrolls, a press that hardly moved picks the node under it
    press(p) { this.drag0 = { x: p.x, y: p.y, moved: 0, inPath: p.x < PATH_X + pathW() + 8 && p.y > VIEW_TOP }; this.vel = 0; },
    drag(p, dx, dy) {
      if (!this.drag0 || !this.drag0.inPath) return;
      this.drag0.moved += Math.abs(dy) + Math.abs(dx);
      this.scroll -= dy;
      this.clamp();
      this.vel = -dy * 60;
    },
    release(p) {
      const d = this.drag0;
      this.drag0 = null;
      if (!d || !d.inPath) return;
      if (d.moved > TAP_SLOP) return;
      this.vel = 0;
      const hit = this.nodes.findIndex((n) => !n.gap && Math.hypot(p.x - n.x, p.y - this.sy(n.y)) <= n.r + 8);
      if (hit >= 0) this.select(hit);
    },
    update(dt) {
      if (this.drag0 || Math.abs(this.vel) < 4) { if (!this.drag0) this.vel = 0; return; }
      this.scroll += this.vel * dt;
      this.vel *= Math.pow(0.04, dt);
      const before = this.scroll;
      this.clamp();
      if (this.scroll !== before) this.vel = 0;
    },
    wheel(dy) { this.vel = 0; this.scroll += dy * 44; this.clamp(); },

    draw(ctx, t) {
      drawBackground(ctx, { raw: '가로등이 켜진 큰길', time: 'night' }, t);
      ctx.fillStyle = PAL.veil;
      ctx.fillRect(0, 0, W, H);
      text(ctx, '스토리', 24, 18, { size: 16, bold: true, color: PAL.ink });
      const sel = this.nodes[this.selected];
      if (sel) text(ctx, chapterName(sel.act), 24 + measure(ctx, '스토리', 16, true) + 12, 22, { size: 10, color: PAL.inkDim });
      drawStamina(ctx, game.save, W - 112, 18);
      rule(ctx, 24, 44, W - 48);
      this.drawPath(ctx, t);
      this.drawDetail(ctx);
    },

    drawPath(ctx, t) {
      const pw = pathW();
      ctx.save();
      ctx.beginPath();
      ctx.rect(PATH_X - 4, VIEW_TOP, pw + 8, this.viewH());
      ctx.clip();
      const next = this.nodes.findIndex((n) => n.stage && !this.cleared(n));
      // links first, so nodes sit on top of them
      for (let i = 1; i < this.nodes.length; i++) {
        const a = this.nodes[i - 1];
        const b = this.nodes[i];
        const pa = { x: a.x, y: this.sy(a.y) + a.r - 1 };
        const pb = { x: b.x, y: this.sy(b.y) - b.r + 1 };
        if (pb.y < VIEW_TOP - 80 || pa.y > viewBottom() + 80) continue;
        const done = this.cleared(a);
        if (a.act !== b.act) {
          // a chapter break: a dotted link that passes the chapter title
          ctx.fillStyle = done ? PAL.amber : PAL.inkFaint;
          for (let y = pa.y + 4; y < pb.y - 4; y += 6) ctx.fillRect(Math.round(pa.x + (pb.x - pa.x) * ((y - pa.y) / (pb.y - pa.y))) - 1, y, 2, 2);
          continue;
        }
        link(ctx, pa, pb, done ? PAL.amber : PAL.inkFaint, i * 1.9);
      }
      for (const h of this.heads) {
        const y = this.sy(h.y);
        if (y < VIEW_TOP - 30 || y > viewBottom()) continue;
        const name = chapterName(h.act);
        const place = (CHAPTERS[h.act] && CHAPTERS[h.act].place) || '';
        const w = Math.max(measure(ctx, name, 12, true), measure(ctx, place, 10)) + 20;
        ctx.fillStyle = PAL.cover;
        ctx.fillRect(this.cx - w / 2, y - 2, w, 32);
        text(ctx, name, this.cx, y, { size: 12, bold: true, align: 'center', color: PAL.ink, shadow: false });
        text(ctx, place, this.cx, y + 16, { size: 10, align: 'center', color: PAL.inkFaint, shadow: false });
      }
      this.nodes.forEach((n, i) => {
        const y = this.sy(n.y);
        if (y < VIEW_TOP - 40 || y > viewBottom() + 40) return;
        const done = this.cleared(n);
        const isNext = i === next;
        const r = n.r;
        if (n.gap) {
          ring(ctx, n.x, y, r, PAL.inkFaint, 1);
          text(ctx, '…', n.x, y, { size: 10, align: 'center', baseline: 'middle', color: PAL.inkFaint, shadow: false });
          text(ctx, '대본 준비 중', n.x + r + 8, y - 6, { size: 10, color: PAL.inkFaint, shadow: false });
          return;
        }
        if (isNext) {
          const pulse = breath(t);
          ctx.globalAlpha = 0.25 + 0.35 * pulse;
          ring(ctx, n.x, y, r + 4 + Math.round(pulse * 2), PAL.amber, 1);
          ctx.globalAlpha = 1;
        }
        disc(ctx, n.x, y, r, PAL.void);
        if (done) disc(ctx, n.x, y, r, n.boss ? PAL.blood : PAL.amber);
        else ring(ctx, n.x, y, r, isNext ? PAL.amber : (n.boss ? PAL.blood : PAL.inkDim), 2);
        if (n.boss) ring(ctx, n.x, y, r + 3, done ? PAL.blood : PAL.inkFaint, 1);
        const numColor = done ? PAL.void : (isNext ? PAL.amberHi : PAL.inkDim);
        text(ctx, String(n.stage.num), n.x, y + 1, { size: n.stage.num >= 10 ? 10 : 12, bold: true, align: 'center', baseline: 'middle', color: numColor, shadow: false });
        if (i === this.selected) {
          // corner brackets around the chosen node
          ctx.fillStyle = PAL.amberHi;
          const e = r + 6;
          for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            ctx.fillRect(n.x + sx * e - (sx > 0 ? 3 : 0), y + sy * e - (sy > 0 ? 0 : 0), 4, 1);
            ctx.fillRect(n.x + sx * e - (sx > 0 ? 0 : 0), y + sy * e - (sy > 0 ? 3 : 0), 1, 4);
          }
        }
        // the title beside the node, on the side away from the path's centre line
        const right = n.x <= this.cx;
        const tx = right ? n.x + r + 10 : n.x - r - 10;
        const col = i === this.selected ? PAL.ink : (done || isNext ? PAL.inkDim : PAL.inkFaint);
        text(ctx, n.stage.title, tx, y - 6, { size: 10, align: right ? 'left' : 'right', color: col, shadow: false });
      });
      ctx.restore();
      // soft fades at the scroll edges
      const fade = (y0, up) => {
        const g = ctx.createLinearGradient(0, y0, 0, y0 + (up ? 18 : -18));
        g.addColorStop(0, 'rgba(5,5,7,0.9)');
        g.addColorStop(1, 'rgba(5,5,7,0)');
        ctx.fillStyle = g;
        ctx.fillRect(PATH_X - 4, up ? y0 : y0 - 18, pw + 8, 18);
      };
      if (this.scroll > 1) fade(VIEW_TOP, true);
      if (this.scroll < this.maxScroll() - 1) fade(viewBottom(), false);
      // a thin scroll bar
      if (this.maxScroll() > 0) {
        const vh = this.viewH();
        const bh = Math.max(16, Math.round(vh * vh / this.contentH));
        const by = VIEW_TOP + Math.round((vh - bh) * (this.scroll / this.maxScroll()));
        ctx.fillStyle = PAL.line || PAL.inkFaint;
        ctx.fillRect(PATH_X + pw + 6, VIEW_TOP, 1, vh);
        ctx.fillStyle = PAL.inkDim;
        ctx.fillRect(PATH_X + pw + 5, by, 3, bh);
      }
    },

    drawDetail(ctx) {
      const n = this.nodes[this.selected];
      if (!n || !n.stage) return;
      const s = n.stage;
      const x = PATH_X + pathW() + 28;
      const tw = W - x - 24;
      const cleared = this.cleared(n);
      text(ctx, `${chapterName(s.act)} · ${s.num}`, x, 62, { size: 10, color: PAL.inkDim });
      text(ctx, cleared ? '클리어' : '처음', W - 24, 62, { size: 10, color: cleared ? PAL.amber : PAL.inkFaint, align: 'right' });
      text(ctx, s.title, x, 78, { size: 16, bold: true, color: PAL.ink });
      const lines = s.commands.filter((c) => c.type === 'say' || c.type === 'narration').length;
      text(ctx, lines === 0 && s.hasBattle ? '전투' : `${n.boss ? '이야기와 보스전' : (s.hasBattle ? '이야기와 전투' : '이야기')} · 대사 ${lines}줄`, x, 104, { size: 10, color: PAL.inkDim });
      rule(ctx, x, 122, 24, PAL.amber);
      const teaser = (s.commands.find((c) => c.type === 'narration') || {}).text || '';
      wrap(ctx, teaser, tw, 12).slice(0, 4).forEach((l, i) => text(ctx, l, x, 136 + i * 20, { color: PAL.ink, shadow: false }));
      const who = [...new Set(s.commands.filter((c) => c.type === 'say' && c.name !== '???' && c.name !== '당신' && c.name !== '아서').map((c) => c.name))];
      text(ctx, '등장', x, 228, { size: 10, color: PAL.inkFaint });
      wrap(ctx, who.join(' · '), tw, 10).slice(0, 3).forEach((l, i) => text(ctx, l, x, 244 + i * leading(10, 14), { size: 10, color: PAL.inkDim, shadow: false }));
    },

    key(e) {
      if (e.key === 'Escape') this.director.go('lobby');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const dir = e.key === 'ArrowDown' ? 1 : -1;
        let i = this.selected;
        do { i += dir; } while (this.nodes[i] && this.nodes[i].gap);
        if (this.nodes[i]) this.select(i);
      }
      if (e.key === 'Enter') { const n = this.nodes[this.selected]; if (n && n.stage) this.startStage(n.stage); }
    },
  };
}
