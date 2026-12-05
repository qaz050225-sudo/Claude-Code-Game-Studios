// Story: pick an act and stage. Stages come straight from the scenario file.
// Unslop: a plain list on the left, the chosen stage on the right as type on calm space,
// one primary action, hairlines instead of frames, sentence case.
import { PAL } from '../art/palette.js';
import { drawBackground } from '../art/backgrounds.js';
import { Button, text, wrap, rule } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';

const LIST_X = 24;
const LIST_W = 232;
const ROW_H = 34;
/** Rows that fit between the header and the back button; the list scrolls past that. */
const visibleRows = () => Math.max(3, Math.floor((H - 60 - 56) / ROW_H));
/** Act subtitles shown beside the tabs. */
const ACT_NAME = { 0: '범죄자의 도시', 1: '아발론으로' };

/**
 * @param {{save:object, stages:object[]}} game
 */
export function storyScene(game) {
  return {
    buttons: [],
    selected: 0,
    rows: [],
    act: null,
    enter() {
      const acts = [...new Set(game.stages.map((s) => s.act))];
      this.acts = acts;
      if (this.act === null || !acts.includes(this.act)) {
        // open on the act holding the first stage not yet cleared
        const next = game.stages.find((s) => !game.save.progress.cleared[s.id]) || game.stages[game.stages.length - 1];
        this.act = next ? next.act : acts[0];
      }
      this.buildRows();
    },
    buildRows() {
      // Build the act's list in story order, with a locked row for stages the script does not have yet.
      const rows = [];
      let prev = null;
      for (const s of game.stages.filter((x) => x.act === this.act)) {
        if (prev && prev.act === s.act && s.num > prev.num + 1) {
          rows.push({ locked: true, label: `${s.act}막 ${prev.num + 1}–${s.num - 1}`, title: '대본 준비 중' });
        }
        rows.push({ stage: s, label: `${s.act}막 ${s.num}`, title: s.title });
        prev = s;
      }
      this.rows = rows;
      this.selected = Math.max(0, rows.findIndex((r) => r.stage && !game.save.progress.cleared[r.stage.id]));
      this.scroll = 0;
      this.clampScroll();
      this.build();
    },
    layout() { if (this.rows.length) this.build(); },
    /** Keeps the selected row inside the visible window. */
    clampScroll() {
      const vis = visibleRows();
      const max = Math.max(0, this.rows.length - vis);
      if (this.scroll == null) this.scroll = 0;
      if (this.selected < this.scroll) this.scroll = this.selected;
      if (this.selected >= this.scroll + vis) this.scroll = this.selected - vis + 1;
      this.scroll = Math.max(0, Math.min(max, this.scroll));
    },
    build() {
      const vis = visibleRows();
      this.scroll = Math.max(0, Math.min(Math.max(0, this.rows.length - vis), this.scroll || 0));
      this.buttons = this.rows.map((r, i) => ({ r, i })).filter(({ i }) => i >= this.scroll && i < this.scroll + vis).map(({ r, i }) => new Button({
        x: LIST_X, y: 60 + (i - this.scroll) * ROW_H, w: LIST_W, h: ROW_H - 4, label: r.title, sub: r.label, align: 'left',
        size: 12, disabled: !!r.locked, selected: i === this.selected,
        onClick: () => { this.selected = i; this.build(); },
      }));
      const r = this.rows[this.selected];
      if (r && r.stage) {
        const cleared = !!game.save.progress.cleared[r.stage.id];
        this.buttons.push(new Button({ x: W - 24 - 152, y: H - 52, w: 152, h: 32, label: cleared ? '다시 보기' : '시작', kind: 'primary',
          onClick: () => this.director.go('dialogue', { stageId: r.stage.id }) }));
      }
      // act tabs in the header
      let tx = LIST_X + 64;
      for (const a of this.acts) {
        const on = a === this.act;
        this.buttons.push(new Button({ x: tx, y: 14, w: 44, h: 22, label: `${a}막`, kind: 'text', size: 12, selected: on,
          onClick: () => { if (!on) { this.act = a; this.buildRows(); } } }));
        tx += 48;
      }
      this.tabEnd = tx;
      this.buttons.push(new Button({ x: LIST_X - 4, y: H - 48, w: 72, h: 24, label: '로비로', kind: 'text', align: 'left', onClick: () => this.director.go('lobby') }));
    },
    draw(ctx, t) {
      drawBackground(ctx, { raw: '가로등이 켜진 큰길', time: 'night' }, t);
      ctx.fillStyle = 'rgba(5,5,7,0.74)';
      ctx.fillRect(0, 0, W, H);
      text(ctx, '스토리', LIST_X, 20, { size: 16, bold: true, color: PAL.ink });
      text(ctx, ACT_NAME[this.act] || '', (this.tabEnd || LIST_X + 160) + 8, 24, { size: 10, color: PAL.inkDim });
      rule(ctx, LIST_X, 46, W - LIST_X * 2);

      const r = this.rows[this.selected];
      if (!r || !r.stage) return;
      const s = r.stage;
      const x = LIST_X + LIST_W + 32;
      const tw = W - x - 24;
      const cleared = !!game.save.progress.cleared[s.id];
      text(ctx, `${r.label}스테이지`, x, 64, { size: 10, color: PAL.inkDim });
      text(ctx, s.title, x, 80, { size: 16, bold: true, color: PAL.ink });
      text(ctx, cleared ? '클리어' : '처음', W - 24, 66, { size: 10, color: cleared ? PAL.amber : PAL.inkFaint, align: 'right' });
      const lines = s.commands.filter((c) => c.type === 'say' || c.type === 'narration').length;
      text(ctx, `${s.hasBattle ? '이야기와 전투' : '이야기'} · 대사 ${lines}줄`, x, 106, { size: 10, color: PAL.inkDim });
      rule(ctx, x, 124, 24, PAL.amber);
      const teaser = (s.commands.find((c) => c.type === 'narration') || {}).text || '';
      wrap(ctx, teaser, tw, 12).slice(0, 4).forEach((l, i) => text(ctx, l, x, 138 + i * 20, { color: PAL.ink, shadow: false }));
      const who = [...new Set(s.commands.filter((c) => c.type === 'say' && c.name !== '???').map((c) => c.name))];
      text(ctx, '등장', x, 230, { size: 10, color: PAL.inkFaint });
      wrap(ctx, who.join(' · '), tw, 10).slice(0, 3).forEach((l, i) => text(ctx, l, x, 246 + i * 14, { size: 10, color: PAL.inkDim, shadow: false }));
    },
    drawOver(ctx) {
      // small stepped arrows when the list runs past the window
      const vis = visibleRows();
      const arrow = (y, up) => { ctx.fillStyle = PAL.inkFaint; for (let k = 0; k < 4; k++) ctx.fillRect(LIST_X + LIST_W / 2 - k, y + (up ? k : 3 - k), k * 2 + 1, 1); };
      if (this.scroll > 0) arrow(52, true);
      if (this.scroll + vis < this.rows.length) arrow(60 + vis * ROW_H - 2, false);
      this.rows.forEach((r, i) => {
        const vis = visibleRows();
        if (i < this.scroll || i >= this.scroll + vis) return;
        if (r.stage && game.save.progress.cleared[r.stage.id]) text(ctx, '클리어', LIST_X + LIST_W - 10, 60 + (i - this.scroll) * ROW_H + 10, { size: 10, color: PAL.amber, align: 'right', shadow: false });
      });
    },
    wheel(dy) {
      this.scroll = (this.scroll || 0) + (dy > 0 ? 1 : -1);
      this.build();
    },
    key(e) {
      if (e.key === 'Escape') this.director.go('lobby');
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const i = this.acts.indexOf(this.act) + (e.key === 'ArrowRight' ? 1 : -1);
        if (this.acts[i] !== undefined) { this.act = this.acts[i]; this.buildRows(); }
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const dir = e.key === 'ArrowDown' ? 1 : -1;
        let i = this.selected;
        do { i = (i + dir + this.rows.length) % this.rows.length; } while (this.rows[i].locked);
        this.selected = i; this.clampScroll(); this.build();
      }
      if (e.key === 'Enter') { const r = this.rows[this.selected]; if (r.stage) this.director.go('dialogue', { stageId: r.stage.id }); }
    },
  };
}
