// Story: pick an act and stage. Stages come straight from the scenario file.
import { PAL } from '../art/palette.js';
import { drawBackground } from '../art/backgrounds.js';
import { Button, panel, text, wrap } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';

/**
 * @param {{save:object, stages:object[]}} game
 */
export function storyScene(game) {
  return {
    buttons: [],
    selected: 0,
    rows: [],
    enter() {
      // Build the list in story order, with a locked row for stages the script does not have yet.
      const rows = [];
      let prev = null;
      for (const s of game.stages) {
        if (prev && prev.act === s.act && s.num > prev.num + 1) {
          rows.push({ locked: true, label: `${s.act}막 ${prev.num + 1}~${s.num - 1}스테이지`, title: '대본 준비 중' });
        }
        rows.push({ stage: s, label: `${s.act}막 ${s.num}스테이지`, title: s.title });
        prev = s;
      }
      this.rows = rows;
      this.selected = Math.max(0, rows.findIndex((r) => r.stage && !game.save.progress.cleared[r.stage.id]));
      this.build();
    },
    build() {
      this.buttons = this.rows.map((r, i) => new Button({
        x: 20, y: 56 + i * 40, w: 280, h: 34, label: `${r.label} · ${r.title}`,
        size: 12, disabled: !!r.locked, selected: i === this.selected,
        onClick: () => { this.selected = i; this.build(); },
      }));
      const r = this.rows[this.selected];
      if (r && r.stage) {
        this.buttons.push(new Button({ x: 470, y: 306, w: 150, h: 34, label: '▶ 시작', size: 14,
          onClick: () => this.director.go('dialogue', { stageId: r.stage.id }) }));
      }
      this.buttons.push(new Button({ x: 20, y: 316, w: 100, h: 28, label: '← 로비', onClick: () => this.director.go('lobby') }));
    },
    draw(ctx, t) {
      drawBackground(ctx, { place: '가로등이 켜진 큰길', time: 'night' }, t);
      ctx.fillStyle = 'rgba(5,5,7,0.6)';
      ctx.fillRect(0, 0, W, H);
      text(ctx, '스토리', 20, 18, { size: 16, bold: true, color: PAL.amber });
      text(ctx, '0막 · 범죄자의 도시', 90, 22, { color: PAL.inkDim });
      ctx.fillStyle = PAL.blood; ctx.fillRect(20, 44, 600, 1);

      const r = this.rows[this.selected];
      panel(ctx, 316, 56, 304, 240, { alpha: 0.94 });
      if (!r || !r.stage) return;
      const s = r.stage;
      const cleared = !!game.save.progress.cleared[s.id];
      text(ctx, r.label, 330, 68, { size: 10, color: PAL.inkDim });
      text(ctx, s.title, 330, 82, { size: 16, bold: true, color: PAL.ink });
      text(ctx, cleared ? '클리어' : '미클리어', 606, 70, { size: 10, color: cleared ? PAL.amber : PAL.inkFaint, align: 'right' });
      const lines = s.commands.filter((c) => c.type === 'say' || c.type === 'narration').length;
      const info = `${s.hasBattle ? '스토리 + 전투' : '스토리만'} · 대사 ${lines}줄`;
      text(ctx, info, 330, 106, { size: 10, color: PAL.amberHi });
      const teaser = (s.commands.find((c) => c.type === 'narration') || {}).text || '';
      wrap(ctx, `“${teaser}”`, 276, 12).slice(0, 4).forEach((l, i) => text(ctx, l, 330, 130 + i * 18, { color: PAL.inkDim, shadow: false }));
      const who = [...new Set(s.commands.filter((c) => c.type === 'say' && c.name !== '???').map((c) => c.name))];
      text(ctx, '등장', 330, 214, { size: 10, color: PAL.inkFaint });
      wrap(ctx, who.join(' · '), 276, 10).slice(0, 4).forEach((l, i) => text(ctx, l, 330, 230 + i * 13, { size: 10, color: PAL.ink, shadow: false }));
    },
    drawOver(ctx) {
      this.rows.forEach((r, i) => {
        if (r.stage && game.save.progress.cleared[r.stage.id]) text(ctx, '✓', 288, 56 + i * 40 + 11, { color: PAL.amber, align: 'right' });
      });
    },
    key(e) {
      if (e.key === 'Escape') this.director.go('lobby');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const dir = e.key === 'ArrowDown' ? 1 : -1;
        let i = this.selected;
        do { i = (i + dir + this.rows.length) % this.rows.length; } while (this.rows[i].locked);
        this.selected = i; this.build();
      }
      if (e.key === 'Enter') { const r = this.rows[this.selected]; if (r.stage) this.director.go('dialogue', { stageId: r.stage.id }); }
    },
  };
}
