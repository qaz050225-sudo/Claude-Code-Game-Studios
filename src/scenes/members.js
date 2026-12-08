// 멤버: every character the player owns, with their information (class, rarity, role,
// affiliation, level, awakening, battle stats with equipment, set progress, bio) and their
// skills (the five skill cards and the 혼향 ultimate, as they play right now).
// Unslop: a quiet list on the left, the character in the middle, the skills as text rows.
import { PAL } from '../art/palette.js';
import { drawBackground } from '../art/backgrounds.js';
import { drawSilhouette } from '../art/silhouettes.js';
import { Button, text, rule, wrap, leading } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';
import { getCharacter, CLASSES } from '../data/characters.js';
import { ownedCharacters, growthOf, fighterProfile, GROWTH } from '../data/progression.js';
import { drawCardDetail } from '../ui/card-detail.js';
import { drawIconRow, drawPixelIcon } from '../ui/icons.js';

const X = 24;
const TOP = 52;
const LIST_W = 92;
const ROW = 26;
const RARITY_COLOR = { 5: '#ffd894', 4: '#b48cff', 3: PAL.gear };
const STAT_ROWS = [['hp', '체력'], ['atk', '공격'], ['def', '방어'], ['sanityRes', '정신 저항'], ['soul', '혼향']];

/** Column positions for the current width. */
function columns() {
  const mx = X + LIST_W + 14;
  const rest = W - mx - X;
  const mw = Math.round(rest * 0.44);
  return { mx, mw, rx: mx + mw + 14, rw: rest - mw - 14 };
}

/**
 * The 멤버 screen.
 * @param {{save:object}} game
 */
export function membersScene(game) {
  return {
    buttons: [],
    sel: null,
    skill: 0,
    enter(p = {}) {
      const list = ownedCharacters(game.save);
      this.sel = p.id || (list.some((c) => c.id === this.sel) ? this.sel : (list.find((c) => c.id === game.save.lobbyCharacter) || list[0]).id);
      this.skill = 0;
      this.build();
    },
    layout() { this.build(); },
    build() {
      const b = [];
      const list = ownedCharacters(game.save);
      list.forEach((c, i) => {
        b.push(new Button({ x: X, y: TOP + i * ROW, w: LIST_W, h: ROW - 4, label: c.name, size: 12, align: 'left',
          selected: this.sel === c.id, onClick: () => { this.sel = c.id; this.skill = 0; this.build(); } }));
      });
      const { rx, rw } = columns();
      const pr = fighterProfile(game.save, this.sel);
      [...pr.skills, pr.ultimate].forEach((s, i) => {
        const ult = i === pr.skills.length;
        b.push(new Button({ x: rx, y: TOP + 16 + i * 22, w: rw, h: 20, label: `${ult ? '혼향' : `의지 ${s.cost}`} · ${s.name}`, size: 10, align: 'left',
          selected: this.skill === i, accent: ult ? PAL.bloodHi : undefined, onClick: () => { this.skill = i; this.build(); } }));
      });
      b.push(new Button({ x: X - 4, y: H - 40, w: 72, h: 24, label: '로비로', kind: 'text', align: 'left', onClick: () => this.director.go('lobby') }));
      this.buttons = b;
    },
    step(d) {
      const list = ownedCharacters(game.save);
      const i = list.findIndex((c) => c.id === this.sel);
      this.sel = list[(i + d + list.length) % list.length].id;
      this.skill = 0;
      this.build();
    },
    wheel(dy) { this.step(dy > 0 ? 1 : -1); },
    draw(ctx, t) {
      drawBackground(ctx, { raw: '황혼 제1단속팀 사무실', time: 'night' }, t);
      ctx.fillStyle = PAL.veil; ctx.fillRect(0, 0, W, H);
      text(ctx, '멤버', X, 20, { size: 16, bold: true, color: PAL.ink });
      const owned = ownedCharacters(game.save).length;
      text(ctx, `보유 ${owned}명 · 레벨은 계정과 같아요`, W - X, 24, { size: 10, color: PAL.inkFaint, align: 'right' });
      rule(ctx, X, 44, W - X * 2);

      const c = getCharacter(this.sel);
      const g = growthOf(game.save, this.sel);
      const pr = fighterProfile(game.save, this.sel);
      const { mx, mw, rx, rw } = columns();

      // the character: silhouette, then who they are
      const sil = c.silhouette;
      const foot = TOP + 104;
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(mx + 30 - 22, foot - 2, 44, 3);
      drawSilhouette(ctx, sil, c.color, mx + 30, foot + 4 - (Math.floor(t * 1.6) % 2), 1, {});
      const ix = mx + 70;
      const iw = mw - 70;
      drawIconRow(ctx, 'star', c.rarity, ix, TOP + 4, RARITY_COLOR[c.rarity] || PAL.inkDim);
      text(ctx, c.name, ix, TOP + 16, { size: 16, bold: true, color: c.color });
      let yy = TOP + 38;
      for (const ln of wrap(ctx, c.title, iw, 10)) { text(ctx, ln, ix, yy, { size: 10, color: PAL.ink }); yy += leading(10, 13); }
      for (const ln of wrap(ctx, `${CLASSES[c.cls].name} · ${c.role}`, iw, 10)) { text(ctx, ln, ix, yy, { size: 10, color: PAL.inkDim }); yy += leading(10, 13); }
      for (const ln of wrap(ctx, c.affiliation, iw, 10)) { text(ctx, ln, ix, yy, { size: 10, color: PAL.inkFaint }); yy += leading(10, 13); }

      // growth and stats
      let sy = foot + 14;
      rule(ctx, mx, sy - 4, mw);
      text(ctx, `Lv ${g.level}`, mx, sy + 2, { size: 12, bold: true, color: PAL.ink });
      { // 각성: filled gems for each step taken, hollow for the rest, drawn on the pixel grid
        const gw = GROWTH.maxAwaken * 8 - 1;
        for (let k = 0; k < GROWTH.maxAwaken; k++) drawPixelIcon(ctx, k < g.awaken ? 'gem' : 'gemEmpty', mx + mw - gw + k * 8, sy + 5, k < g.awaken ? PAL.amber : PAL.inkFaint);
        text(ctx, '각성', mx + mw - gw - 4, sy + 4, { size: 10, color: PAL.inkDim, align: 'right' });
      }
      sy += 20;
      const half = Math.floor(mw / 2);
      STAT_ROWS.forEach(([k, label], i) => {
        const x = mx + (i % 2) * half;
        const y = sy + Math.floor(i / 2) * 14;
        const v = pr.stats[k] || 0;
        text(ctx, label, x, y, { size: 10, color: PAL.inkDim });
        text(ctx, k === 'sanityRes' || k === 'soul' ? `${v}%` : String(v), x + half - 18, y, { size: 10, color: PAL.ink, align: 'right' }); // gutter > label gap (SPACE-GUTTER)
      });
      sy += 46;
      const set = pr.set;
      if (set.set) {
        text(ctx, `세트 「${set.set.name}」 ${set.count}/8${set.combos.length ? ` · 조합 ${set.combos.length}` : ''}`, mx, sy, { size: 10, color: set.count ? PAL.amber : PAL.inkFaint });
        sy += 16;
      }
      for (const ln of wrap(ctx, c.bio, mw, 10).slice(0, Math.max(1, Math.floor((H - 48 - sy) / leading(10, 13))))) { text(ctx, ln, mx, sy, { size: 10, color: PAL.inkFaint }); sy += leading(10, 13); }

      // skills: rows (buttons) and the chosen one's text
      ctx.fillStyle = PAL.line; ctx.fillRect(rx - 8, TOP, 1, H - 44 - TOP);
      text(ctx, `스킬 · 혼향 「${c.soul.name}」`, rx, TOP, { size: 10, color: PAL.inkDim });
      const skills = [...pr.skills, pr.ultimate];
      const i = Math.min(this.skill, skills.length - 1);
      const ult = i === pr.skills.length;
      const card = skills[i];
      const base = ult ? null : c.skills[i];
      const note = ult ? c.soul.desc : card !== base ? (card.id.endsWith('_s') ? '세트로 바뀜' : '레벨로 강화됨') : '덱에 4장';
      drawCardDetail(ctx, { card, kind: ult ? 'ult' : 'skill', owner: ult ? '' : note }, rx, TOP + 16 + skills.length * 22 + 8, rw);
      if (ult && c.soul.desc) {
        const lines = wrap(ctx, c.soul.desc, rw, 10);
        let uy = H - 46 - lines.length * leading(10, 13);
        for (const ln of lines) { text(ctx, ln, rx, uy, { size: 10, color: PAL.inkFaint }); uy += leading(10, 13); }
      }
    },
    key(e) {
      if (e.key === 'Escape') this.director.go('lobby');
      if (e.key === 'ArrowDown') this.step(1);
      if (e.key === 'ArrowUp') this.step(-1);
    },
  };
}
