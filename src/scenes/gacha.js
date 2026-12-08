// Character draw. Unslop: one lit altar in the dark, the price on the one primary action,
// rates in plain small text, results revealed one by one as silhouettes or gear.
import { buzz } from '../engine/haptics.js';
import { PAL } from '../art/palette.js';
import { drawEchoGem } from '../art/echo-gem.js';
import { breath } from '../engine/motion.js';
import { drawBackground } from '../art/backgrounds.js';
import { drawScanlines } from '../ui/texture.js';
import { drawSilhouette } from '../art/silhouettes.js';
import { Button, panel, text, rule, wrap, leading } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';
import { getCharacter, CHARACTERS } from '../data/characters.js';
import { ITEMS } from '../data/equipment.js';
import { GEAR } from '../data/gear.js';
import { getItem, wearLabel, gradeLabel } from '../data/items.js';
import { drawGearIcon } from '../ui/gear-icons.js';
import { itemColor } from './deck-hero.js';
import { SLOTS } from '../data/statuses.js';
import { GACHA, pull } from '../data/gacha.js';
import { ensureGrowth } from '../data/progression.js';
import { drawIconRow } from '../ui/icons.js';

const X = 24;
const RARITY_COLOR = { 5: '#ffd894', 4: '#b48cff', 3: PAL.gear };
const SLOT_NAME = Object.fromEntries(SLOTS.map((s) => [s.id, s.name]));
const TILE_W = 76;
const TILE_H = 136;
const STAGGER = 0.35;

/**
 * @param {{save:object, persist:Function, sound?:object}} game
 * @param {() => number} [rnd] injected for tests
 */
export function gachaScene(game, rnd = Math.random) {
  return {
    buttons: [],
    results: null,
    t: 0,
    enter() { ensureGrowth(game.save); this.results = null; this.build(); },
    layout() { this.build(); },
    build() {
      const echo = game.save.currency.echo || 0;
      if (this.results) {
        const done = this.t >= this.results.length * STAGGER;
        this.buttons = done ? [new Button({ x: W / 2 - 70, y: H - 52, w: 140, h: 28, label: '확인', kind: 'primary', onClick: () => { this.results = null; this.build(); } })] : [];
        return;
      }
      const by = H - 92;
      this.buttons = [
        new Button({ x: X, y: by, w: 152, h: 36, label: `1회 뽑기`, sub: `잔향석 ${GACHA.cost}`, kind: 'primary', disabled: echo < GACHA.cost, onClick: () => this.doPull(1) }),
        new Button({ x: X + 158, y: by, w: 152, h: 36, label: `${GACHA.multi}회 뽑기`, sub: `잔향석 ${GACHA.multiCost}`, disabled: echo < GACHA.multiCost, onClick: () => this.doPull(GACHA.multi) }),
        new Button({ x: X - 4, y: H - 40, w: 72, h: 24, label: '로비로', kind: 'text', align: 'left', onClick: () => this.director.go('lobby') }),
      ];
    },
    doPull(n) {
      const r = pull(game.save, n, rnd);
      if (!r.ok) { this.director.notify(r.reason); return; }
      game.persist();
      this.results = r.results;
      this.t = 0;
      this.revealed = 0;
      this.build();
    },
    update(dt) {
      if (!this.results) return;
      const before = Math.floor(this.t / STAGGER);
      this.t += dt;
      const now = Math.floor(this.t / STAGGER);
      if (now > before && now <= this.results.length) {
        const res = this.results[now - 1];
        if (game.sound) game.sound.play(res.kind === 'character' ? 'reveal' : 'draw');
        if (res.rarity >= 5) buzz(game.save, 'pull');
        if (now === this.results.length) this.build();
      }
    },
    click() {
      // a tap skips the reveal
      if (this.results && this.t < this.results.length * STAGGER) { this.t = this.results.length * STAGGER; this.build(); }
    },
    draw(ctx, t) {
      drawBackground(ctx, { raw: '원탁 본거지 · 어두운 지하실', time: 'night' }, t);
      ctx.fillStyle = PAL.scrim; ctx.fillRect(0, 0, W, H);
      drawScanlines(ctx, 0, 0, W, H);
      text(ctx, '캐릭터 뽑기', X, 20, { size: 16, bold: true, color: PAL.ink });
      text(ctx, `잔향석 ${game.save.currency.echo || 0}`, W - X, 24, { size: 12, color: PAL.amber, align: 'right' });
      rule(ctx, X, 46, W - X * 2);
      if (this.results) { this.drawResults(ctx, t); return; }
      // the altar: a pool of lamp light, and the silhouettes still waiting in it
      const cx = Math.max(Math.round(W * 0.66), W - 110);
      const floor = 236;
      for (let r = 6; r >= 1; r--) {
        ctx.fillStyle = `rgba(255,179,71,${(0.035 * (7 - r)).toFixed(3)})`;
        ctx.fillRect(cx - r * 26, floor - r * 4, r * 52, r * 8);
      }
      const waiting = CHARACTERS.filter((c) => !c.starter && !game.save.roster[c.id]);
      const shown = waiting.slice(0, 5);
      shown.forEach((c, i) => {
        const step = Math.min(44, ((W - 18 - cx) * 2) / Math.max(1, shown.length - 1));
        const x = cx + (i - (shown.length - 1) / 2) * step;
        const bob = Math.floor((t * 1.1 + i * 0.37) % 2) ? 1 : 0;
        drawSilhouette(ctx, c.silhouette, '#2a2430', x, floor - bob, 1);
      });
      // the 잔향석 you spend turns over the altar: the screen's one moment (taste-skill)
      drawEchoGem(ctx, cx, 104 + Math.round(breath(t) * 2), t);
      text(ctx, waiting.length ? `아직 만나지 못한 원탁 ${waiting.length}명` : '모든 캐릭터를 만났어요', cx, floor + 14, { size: 10, align: 'center', color: PAL.inkFaint });
      // plain rules on the left
      const owned = CHARACTERS.filter((c) => game.save.roster[c.id]).length;
      const lines = [
        ['캐릭터', `${owned} / ${CHARACTERS.length}명`],
        ['장비', `${game.save.items.length} / ${ITEMS.length + GEAR.length}개`],
        ['확률', `5성 ${Math.round(GACHA.rate5 * 100)}% · 4성 ${Math.round(GACHA.rate4 * 100)}% · 장비 ${Math.round((1 - GACHA.rate5 - GACHA.rate4) * 100)}% (전용 세트 ${Math.round((1 - GACHA.rate5 - GACHA.rate4) * GACHA.setShare * 100)}%)`],
        ['확정', `${GACHA.pity - game.save.gacha.pity}회 안에 캐릭터 1명`],
      ];
      lines.forEach(([k, v], i) => {
        text(ctx, k, X, 66 + i * 22, { size: 10, color: PAL.inkFaint });
        text(ctx, v, X + 48, 66 + i * 22, { size: 10, color: PAL.ink });
      });
      wrap(ctx, `중복 캐릭터는 각성(최대 5)으로 체력과 혼향 충전이 올라요. 중복 장비는 잔향석 ${GACHA.dupeItemEcho}로 돌아와요.`, Math.min(300, cx - 110 - X), 12)
        .forEach((ln, i) => text(ctx, ln, X, 160 + i * 18, { size: 12, color: PAL.inkDim }));
      text(ctx, '잔향석은 스테이지 첫 클리어와 다시 하기 승리로 모여요', X, H - 112, { size: 10, color: PAL.inkDim });
    },
    drawResults(ctx, t) {
      const n = this.results.length;
      const gap = 10;
      const total = n * TILE_W + (n - 1) * gap;
      const x0 = Math.round((W - total) / 2);
      const y = 70;
      this.results.forEach((r, i) => {
        const x = x0 + i * (TILE_W + gap);
        const age = this.t - (i + 1) * STAGGER;
        if (age < 0) {
          panel(ctx, x, y, TILE_W, TILE_H, { fill: '#0c0b10', border: PAL.line });
          text(ctx, '?', x + TILE_W / 2, y + TILE_H / 2, { size: 16, align: 'center', baseline: 'middle', color: PAL.inkFaint });
          return;
        }
        const color = RARITY_COLOR[r.rarity];
        const border = r.kind === 'item' ? itemColor(getItem(r.id)).body : color;
        panel(ctx, x, y, TILE_W, TILE_H, { fill: r.kind === 'character' ? '#1a1410' : '#101620', border });
        if (age < 0.2) { ctx.fillStyle = `rgba(255,240,210,${(1 - age / 0.2) * 0.8})`; ctx.fillRect(x, y, TILE_W, TILE_H); }
        if (r.kind === 'character') {
          const c = getCharacter(r.id);
          for (let k = 0; k < 3; k++) { ctx.fillStyle = `rgba(255,216,148,${0.05 + k * 0.03})`; ctx.fillRect(x + 10 + k * 6, y + 98 - k * 2, TILE_W - 20 - k * 12, 6); }
          drawSilhouette(ctx, c.silhouette, c.color, x + TILE_W / 2, y + 104, 1);
          drawIconRow(ctx, 'star', r.rarity, x + TILE_W / 2, y + 6, color, { align: 'center' });
          text(ctx, c.name, x + TILE_W / 2, y + 106, { size: 12, bold: true, align: 'center', color: PAL.ink });
        } else {
          const it = getItem(r.id);
          const ic = itemColor(it);
          text(ctx, SLOT_NAME[it.slot], x + TILE_W / 2, y + 8, { size: 10, align: 'center', color: ic.body });
          drawGearIcon(ctx, it.slot, x + TILE_W / 2 - 18, y + 24, 3, ic);
          wrap(ctx, it.name, TILE_W - 8, 10).slice(0, 2).forEach((ln, k) => text(ctx, ln, x + TILE_W / 2, y + 66 + k * leading(10, 12), { size: 10, align: 'center', color: PAL.ink }));
          text(ctx, wearLabel(it, (id) => getCharacter(id).name), x + TILE_W / 2, y + 96, { size: 10, align: 'center', color: PAL.inkFaint });
          text(ctx, it.owner ? '세트' : gradeLabel(it), x + TILE_W / 2, y + 108, { size: 10, align: 'center', color: ic.body });
        }
        text(ctx, r.note, x + TILE_W / 2, y + TILE_H - 14, { size: 10, align: 'center', color: r.isNew ? PAL.amberHi : PAL.inkDim });
      });
      if (this.t < n * STAGGER) text(ctx, '누르면 한 번에 열어요', W / 2, H - 40, { size: 10, align: 'center', color: PAL.inkFaint });
    },
    key(e) {
      if (e.key === 'Escape') { if (this.results) { this.results = null; this.build(); } else this.director.go('lobby'); }
    },
  };
}
