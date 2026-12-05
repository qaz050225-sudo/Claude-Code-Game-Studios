// The deck screen's character tab: owned characters, the one sent into replays, their level,
// stats and set bonus, and the 8 equipment slots. Mixed into deckScene.
import { PAL } from '../art/palette.js';
import { drawBackground } from '../art/backgrounds.js';
import { drawSilhouette } from '../art/silhouettes.js';
import { Button, panel, text, rule, wrap } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';
import { getCharacter } from '../data/characters.js';
import { ITEMS, SETS } from '../data/equipment.js';
import { SLOTS, STATS } from '../data/statuses.js';
import { ownedCharacters, growthOf, xpToNext, fighterProfile, equipped, equipItem, holderOf, GROWTH } from '../data/progression.js';

const X = 24;
const TOP = 52;
const LIST_W = 112;
const ROW = 26;
const SLOT_H = 24;
const itemById = (id) => ITEMS.find((it) => it.id === id);
const fmt = (k, v) => (k === 'sanityRes' || k === 'soul' ? `${v}%` : String(v));

/**
 * @param {{save:object, persist:Function}} game
 * @returns {object} scene methods
 */
export function heroTab(game) {
  return {
    slotLayout() {
      const two = W >= 700;
      const w = two ? 132 : 112;
      const x0 = W - X - (two ? w * 2 + 6 : w);
      return { two, w, x0 };
    },
    buildHero() {
      const b = [...this.tabButtons()];
      const list = ownedCharacters(game.save);
      if (!list.some((c) => c.id === this.heroSel)) this.heroSel = list[0].id;
      list.forEach((c, i) => {
        const g = growthOf(game.save, c.id);
        b.push(new Button({ x: X, y: TOP + 20 + i * ROW, w: LIST_W, h: ROW - 4, label: c.name, sub: '', size: 12, align: 'left',
          selected: this.heroSel === c.id, onClick: () => { this.heroSel = c.id; this.picker = null; this.build(); } }));
        b[b.length - 1].lv = g.level;
      });
      const { two, w, x0 } = this.slotLayout();
      const eq = equipped(game.save, this.heroSel);
      SLOTS.forEach((sl, i) => {
        const col = two ? i % 2 : 0;
        const row = two ? Math.floor(i / 2) : i;
        const it = eq[sl.id] && itemById(eq[sl.id]);
        b.push(new Button({ x: x0 + col * (w + 6), y: TOP + 20 + row * (two ? SLOT_H * 2 + 6 : SLOT_H + 4), w, h: two ? SLOT_H * 2 : SLOT_H,
          label: two ? sl.name : `${sl.name} · ${it ? it.name : '-'}`, sub: two ? (it ? it.name : '비어 있음') : '', size: 10, align: 'left',
          selected: !!it, onClick: () => { this.picker = sl.id; this.build(); } }));
      });
      const isFighter = game.save.fighter === this.heroSel;
      b.push(new Button({ x: W - X - 132, y: H - 42, w: 132, h: 26, label: isFighter ? '출전 중' : '출전으로 정하기', kind: 'primary', disabled: isFighter,
        onClick: () => { game.save.fighter = this.heroSel; game.persist(); this.director.notify(`${getCharacter(this.heroSel).name}이(가) 다시 하기에 출전해요`); this.build(); } }));
      b.push(new Button({ x: X - 4, y: H - 40, w: 72, h: 22, label: '로비로', kind: 'text', align: 'left', onClick: () => this.leave() }));
      if (this.picker) this.buildPicker();
      else this.buttons = b;
    },
    buildPicker() {
      const slot = this.picker;
      const mine = game.save.items.filter((id) => itemById(id).slot === slot);
      const pw = 260; const px = Math.round((W - pw) / 2); const py = 64;
      const b = [];
      const cur = equipped(game.save, this.heroSel)[slot];
      mine.slice(0, 8).forEach((id, i) => {
        const it = itemById(id);
        const holder = holderOf(game.save, id);
        const set = SETS.find((s) => s.id === it.set);
        b.push(new Button({ x: px + 12, y: py + 34 + i * 24, w: pw - 24, h: 22, size: 10, align: 'left', selected: id === cur,
          label: `${it.name} · ${getCharacter(set.owner).name} 세트${holder && holder !== this.heroSel ? ` · ${getCharacter(holder).name} 착용 중` : ''}`,
          onClick: () => { equipItem(game.save, this.heroSel, slot, id); game.persist(); this.picker = null; this.build(); } }));
      });
      const by = py + 34 + Math.max(1, Math.min(8, mine.length)) * 24 + 8;
      this.pickerBox = { x: px, y: py, w: pw, h: by + 34 - py, empty: !mine.length };
      b.push(new Button({ x: px + 12, y: by, w: 110, h: 24, label: '해제', size: 10, disabled: !cur,
        onClick: () => { equipItem(game.save, this.heroSel, slot, null); game.persist(); this.picker = null; this.build(); } }));
      b.push(new Button({ x: px + pw - 122, y: by, w: 110, h: 24, label: '닫기', size: 10, onClick: () => { this.picker = null; this.build(); } }));
      this.buttons = b;
    },
    drawHero(ctx, t) {
      drawBackground(ctx, { raw: '황혼 제1단속팀 사무실', time: 'night' }, t);
      ctx.fillStyle = 'rgba(5,5,7,0.84)'; ctx.fillRect(0, 0, W, H);
      text(ctx, '덱', X, 20, { size: 16, bold: true, color: PAL.ink });
      if (W >= 640) text(ctx, '0막 첫 도전은 주인공만 · 클리어한 스테이지는 출전 캐릭터로', W - X, 25, { size: 10, color: PAL.inkFaint, align: 'right' });
      rule(ctx, X, 44, W - X * 2);
      text(ctx, `보유 ${ownedCharacters(game.save).length}명`, X, TOP + 4, { size: 10, color: PAL.inkFaint });
      // level next to each name, and who goes into replays
      for (const btn of this.picker ? [] : this.buttons) {
        if (btn.lv === undefined) continue;
        text(ctx, `Lv ${btn.lv}`, btn.x + btn.w - 8, btn.y + btn.h / 2, { size: 10, align: 'right', baseline: 'middle', color: PAL.inkFaint });
      }
      const c = getCharacter(this.heroSel);
      const g = growthOf(game.save, c.id);
      const pr = fighterProfile(game.save, c.id);
      const { x0 } = this.slotLayout();
      const mx = X + LIST_W + 16;
      const mw = x0 - 12 - mx;
      ctx.fillStyle = PAL.line; ctx.fillRect(mx - 8, TOP + 20, 1, H - 70 - TOP);
      ctx.fillStyle = PAL.line; ctx.fillRect(x0 - 8, TOP + 20, 1, H - 70 - TOP);
      // silhouette and name
      ctx.fillStyle = 'rgba(255,179,71,0.07)'; ctx.fillRect(mx, TOP + 104, 40, 4);
      drawSilhouette(ctx, c.silhouette, c.color, mx + 20, TOP + 108, 1);
      const sx = mx + 50;
      text(ctx, c.name, sx, TOP + 18, { size: 14, bold: true, color: PAL.ink });
      text(ctx, `${'★'.repeat(c.rarity)}${g.awaken ? ` · 각성 ${g.awaken}` : ''}${game.save.fighter === c.id ? ' · 출전' : ''}`, sx, TOP + 38, { size: 10, color: game.save.fighter === c.id ? PAL.amber : PAL.inkDim });
      // level and XP bar
      const atMax = g.level >= GROWTH.maxLevel;
      text(ctx, `Lv ${g.level}`, sx, TOP + 56, { size: 12, color: PAL.ink });
      const bw = Math.max(40, mw - 50 - 42);
      ctx.fillStyle = '#1a171d'; ctx.fillRect(sx + 40, TOP + 61, bw, 4);
      ctx.fillStyle = PAL.amber; ctx.fillRect(sx + 40, TOP + 61, atMax ? bw : Math.round(bw * (g.xp / xpToNext(g.level))), 4);
      text(ctx, atMax ? '최대 레벨' : `${g.xp} / ${xpToNext(g.level)}`, sx + 40, TOP + 70, { size: 10, color: PAL.inkFaint });
      // stats
      const keys = ['hp', 'atk', 'def', 'sanityRes', 'soul'];
      keys.forEach((k, i) => {
        const y = TOP + 90 + i * 15;
        text(ctx, STATS[k].replace('(%)', ''), sx, y, { size: 10, color: PAL.inkFaint });
        text(ctx, fmt(k, pr.stats[k] || 0), sx + mw - 50, y, { size: 10, align: 'right', color: PAL.ink });
      });
      // set bonus and level upgrades
      let y = TOP + 172;
      const set = SETS.find((s) => s.owner === c.id);
      if (set) {
        text(ctx, `${set.name} ${pr.set.count}/8`, mx, y, { size: 10, color: pr.set.count >= 3 ? PAL.amber : PAL.inkDim });
        y += 14;
        const tiers = [[3, set.bonus3.text], [5, set.bonus5.text.split('"')[0].trim()], [8, set.bonus8.text]];
        for (const [n, tx] of tiers) {
          const on = pr.set.tiers.includes(n);
          for (const ln of wrap(ctx, `${n}세트 ${tx}`, mw, 10).slice(0, 2)) { text(ctx, ln, mx, y, { size: 10, color: on ? PAL.ink : PAL.inkFaint }); y += 13; }
        }
      }
      const next = GROWTH.upgradeLevels.find((lv) => lv > g.level);
      if (next) wrap(ctx, `Lv ${next}에 ${c.skills[GROWTH.upgradeLevels.indexOf(next)].name} 강화`, mw, 10).slice(0, 2).forEach((ln, k) => { if (y + 4 + k * 13 < H - 56) text(ctx, ln, mx, y + 4 + k * 13, { size: 10, color: PAL.inkFaint }); });
      text(ctx, `장비 ${game.save.items.length}개 보유`, x0, TOP + 4, { size: 10, color: PAL.inkFaint });
      if (!game.save.items.length && W >= 640) text(ctx, '장비는 캐릭터 뽑기에서 나와요', x0, H - 60, { size: 10, color: PAL.inkFaint });
    },
    drawOver(ctx) {
      if (this.tab !== 'hero' || !this.picker) return;
      ctx.fillStyle = 'rgba(0,0,0,0.66)'; ctx.fillRect(0, 0, W, H);
      const bx = this.pickerBox;
      panel(ctx, bx.x, bx.y, bx.w, bx.h, {});
      const sl = SLOTS.find((s) => s.id === this.picker);
      text(ctx, `${getCharacter(this.heroSel).name} · ${sl.name}`, bx.x + 12, bx.y + 12, { size: 12, bold: true });
      if (bx.empty) text(ctx, '이 칸에 낄 장비가 아직 없어요', bx.x + 12, bx.y + 40, { size: 10, color: PAL.inkFaint });
      for (const b of this.buttons) b.draw(ctx);
    },
  };
}
