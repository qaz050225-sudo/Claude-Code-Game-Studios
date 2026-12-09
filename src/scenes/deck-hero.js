// The deck screen's character tab: owned characters (all at the shared account level), the one
// sent into replays, stats, the set's two combinations, and the 8 equipment slots with a
// picker that offers only what this character's class (or own set) may wear.
import { PAL } from '../art/palette.js';
import { drawBackground } from '../art/backgrounds.js';
import { drawSilhouette } from '../art/silhouettes.js';
import { Button, panel, text, rule, wrap, measure, leading } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';
import { getCharacter, CLASSES } from '../data/characters.js';
import { SETS, COMBOS } from '../data/equipment.js';
import { SLOTS, STATS } from '../data/statuses.js';
import { getItem, canWear, gradeLabel } from '../data/items.js';
import { ownedCharacters, growthOf, xpToNext, fighterProfile, equipped, equipItem, holderOf, GROWTH } from '../data/progression.js';
import { drawGearIcon } from '../ui/gear-icons.js';
import { drawIconRow, drawPixelIcon } from '../ui/icons.js';
import { CHAMPS } from '../duel/champions.js';
import { DEFS } from '../duel/cards.js';
import { comboOf, comboSlots, comboClash, kitOf } from '../duel/loadout.js';

const duelOn = (save) => !(save.settings && save.settings.battleMode === 'classic');
const champOf = (id) => (CHAMPS[id] ? id : 'protagonist');
/** The duel combos an item is part of for a champion, as short names ('α', '일반'). */
function combosOfItem(champId, it) {
  const need = comboSlots(champId), ch = CHAMPS[champId];
  return Object.entries(need).filter(([, list]) => list.some(({ slot, item }) => slot === it.slot && (item ? item === it.id : it.id.startsWith('g_'))))
    .map(([k]) => ch.combos[k].name.split(' ')[0]);
}

const X = 24;
const TOP = 52;
const LIST_W = 112;
const ROW = 26;
const SLOT_H = 24;
const SHORT = { hp: '체력', atk: '공격', def: '방어', sanityRes: '정신 저항', soul: '혼향' };
const fmt = (k, v) => (k === 'sanityRes' || k === 'soul' ? `${v}%` : String(v));
/** Colour of an item: amber for a character's own set, blue to gold by gear tier. */
export function itemColor(it) {
  if (it.owner) return { body: '#e8b46a', hi: '#ffe2b0', detail: '#fff4dc' };
  return [
    { body: '#7d776f', hi: '#a8a199', detail: '#c9c2b8' },
    { body: '#8fa3b3', hi: '#c9d6e0', detail: '#e8eef4' },
    { body: PAL.gear, hi: '#b8dcf6', detail: '#e8b46a' },
    { body: '#b48cff', hi: '#ddcbff', detail: '#ffd894' },
    { body: '#ffd894', hi: '#fff4dc', detail: '#e5533f' },
  ][it.tier - 1];
}
const statLine = (stats) => Object.entries(stats).map(([k, v]) => `${SHORT[k]} +${fmt(k, v)}`).join(' · ');

/**
 * @param {{save:object, persist:Function}} game
 * @returns {object} scene methods mixed into deckScene
 */
export function heroTab(game) {
  return {
    slotLayout() {
      const two = W >= 700;
      const w = two ? 140 : 116;
      const x0 = W - X - (two ? w * 2 + 6 : w);
      return { two, w, x0 };
    },
    buildHero() {
      const b = [...this.tabButtons()];
      const list = ownedCharacters(game.save);
      if (!list.some((c) => c.id === this.heroSel)) this.heroSel = list[0].id;
      list.forEach((c, i) => {
        b.push(new Button({ x: X, y: TOP + 20 + i * ROW, w: LIST_W, h: ROW - 4, label: c.name, size: 12, align: 'left',
          selected: this.heroSel === c.id, onClick: () => { this.heroSel = c.id; this.picker = null; this.build(); } }));
        b[b.length - 1].cls = CLASSES[c.cls].name;
      });
      const { two, w, x0 } = this.slotLayout();
      const eq = equipped(game.save, this.heroSel);
      this.slotBtns = [];
      SLOTS.forEach((sl, i) => {
        const col = two ? i % 2 : 0;
        const row = two ? Math.floor(i / 2) : i;
        const it = eq[sl.id] && getItem(eq[sl.id]);
        const btn = new Button({ x: x0 + col * (w + 6), y: TOP + 20 + row * (two ? SLOT_H * 2 + 6 : SLOT_H + 4), w, h: two ? SLOT_H * 2 : SLOT_H,
          label: it ? it.name : `${sl.name} · 비어 있음`, sub: two ? (it ? gradeLabel(it) : '') : '', size: 10, align: 'left', padLeft: two ? 32 : 24,
          selected: !!it, onClick: () => { this.picker = sl.id; this.pickPage = 0; this.build(); } });
        btn.slot = sl.id; btn.item = it;
        this.slotBtns.push(btn);
        b.push(btn);
      });
      const isFighter = game.save.fighter === this.heroSel;
      b.push(new Button({ x: W - X - 132, y: H - 44, w: 132, h: 28, label: isFighter ? '출전 중' : '출전으로 정하기', kind: 'primary', disabled: isFighter,
        onClick: () => { game.save.fighter = this.heroSel; game.persist(); this.build(); } }));
      b.push(new Button({ x: X - 4, y: H - 40, w: 72, h: 24, label: '로비로', kind: 'text', align: 'left', onClick: () => this.leave() }));
      if (this.picker) this.buildPicker();
      else this.buttons = b;
    },
    buildPicker() {
      const slot = this.picker;
      const c = getCharacter(this.heroSel);
      const all = game.save.items.map(getItem).filter((it) => it && it.slot === slot);
      // own set first, then best gear first
      const mine = all.filter((it) => canWear(c, it)).sort((a, z) => (z.owner ? 9 : z.tier) - (a.owner ? 9 : a.tier));
      this.pickHidden = all.length - mine.length;
      const per = 6;
      const pages = Math.max(1, Math.ceil(mine.length / per));
      this.pickPage = Math.min(this.pickPage || 0, pages - 1);
      const pw = Math.min(340, W - 40); const px = Math.round((W - pw) / 2); const py = 30;
      const b = [];
      const cur = equipped(game.save, this.heroSel)[slot];
      mine.slice(this.pickPage * per, this.pickPage * per + per).forEach((it, i) => {
        const holder = holderOf(game.save, it.id);
        const btn = new Button({ x: px + 12, y: py + 48 + i * 34, w: pw - 24, h: 30, size: 10, kind: 'row', align: 'left', padLeft: 30, selected: it.id === cur,
          label: `${it.name}${holder && holder !== this.heroSel ? ` · ${getCharacter(holder).name} 착용 중` : ''}`,
          sub: duelOn(game.save) ? `${gradeLabel(it)}${combosOfItem(champOf(this.heroSel), it).map((n) => ` · ${n} 조합`).join('')}` : `${gradeLabel(it)} · ${statLine(it.stats)}`,
          onClick: () => {
            const clash = duelOn(game.save) && CHAMPS[this.heroSel] && comboClash(this.heroSel, equipped(game.save, this.heroSel), slot, it.id);
            if (clash) { this.director.notify(`${clash}이 켜져 있어요. 조합은 하나만 켤 수 있어요`); return; }
            equipItem(game.save, this.heroSel, slot, it.id); game.persist(); this.picker = null; this.build();
          } });
        btn.item = it; btn.slot = slot;
        b.push(btn);
      });
      const by = py + 48 + per * 34 + 4;
      this.pickerBox = { x: px, y: py, w: pw, h: by + 34 - py, empty: !mine.length, pages };
      b.push(new Button({ x: px + 12, y: by, w: 72, h: 24, label: '해제', size: 10, disabled: !cur,
        onClick: () => { equipItem(game.save, this.heroSel, slot, null); game.persist(); this.picker = null; this.build(); } }));
      if (pages > 1) {
        b.push(new Button({ x: px + pw / 2 - 30, y: by, w: 24, h: 24, label: '이전', icon: 'left', disabled: this.pickPage === 0, onClick: () => { this.pickPage -= 1; this.build(); } }));
        b.push(new Button({ x: px + pw / 2 + 4, y: by, w: 24, h: 24, label: '다음', icon: 'right', disabled: this.pickPage >= pages - 1, onClick: () => { this.pickPage += 1; this.build(); } }));
      }
      b.push(new Button({ x: px + pw - 84, y: by, w: 72, h: 24, label: '닫기', size: 10, onClick: () => { this.picker = null; this.build(); } }));
      this.buttons = b;
    },
    drawHero(ctx, t) {
      drawBackground(ctx, { raw: '황혼 제1단속팀 사무실', time: 'night' }, t);
      ctx.fillStyle = PAL.veil; ctx.fillRect(0, 0, W, H);
      text(ctx, '덱', X, 20, { size: 16, bold: true, color: PAL.ink });
      const acc = game.save.account;
      text(ctx, `계정 Lv ${acc.level} · 모든 캐릭터 공통`, W - X, 25, { size: 10, color: PAL.inkFaint, align: 'right' });
      rule(ctx, X, 44, W - X * 2);
      text(ctx, `보유 ${ownedCharacters(game.save).length}명`, X, TOP + 4, { size: 10, color: PAL.inkFaint });
      if (!this.picker) {
        for (const btn of this.buttons) if (btn.cls) btn.sub = '';
      }
      const c = getCharacter(this.heroSel);
      const g = growthOf(game.save, c.id);
      const pr = fighterProfile(game.save, c.id);
      const { x0 } = this.slotLayout();
      const mx = X + LIST_W + 16;
      const mw = x0 - 12 - mx;
      ctx.fillStyle = PAL.line; ctx.fillRect(mx - 8, TOP + 20, 1, H - 70 - TOP);
      ctx.fillRect(x0 - 8, TOP + 20, 1, H - 70 - TOP);
      // silhouette, name, class
      ctx.fillStyle = 'rgba(255,179,71,0.07)'; ctx.fillRect(mx, TOP + 104, 40, 4);
      drawSilhouette(ctx, c.silhouette, c.color, mx + 20, TOP + 108, 1);
      const sx = mx + 50;
      const sw = mw - 50;
      text(ctx, c.name, sx, TOP + 18, { size: 16, bold: true, color: PAL.ink });
      { // class, then the rarity as drawn stars, then the awakening step
        const head = `${CLASSES[c.cls].name}  `;
        text(ctx, head, sx, TOP + 38, { size: 10, color: PAL.inkDim });
        const hw = measure(ctx, head, 10);
        const sw2 = drawIconRow(ctx, 'star', c.rarity, sx + hw, TOP + 40, PAL.inkDim);
        if (g.awaken) text(ctx, `  각성 ${g.awaken}`, sx + hw + sw2, TOP + 38, { size: 10, color: PAL.inkDim });
      }
      const atMax = g.level >= GROWTH.maxLevel;
      text(ctx, `Lv ${g.level}`, sx, TOP + 56, { size: 12, color: PAL.ink });
      const bw = Math.max(30, sw - 42);
      ctx.fillStyle = '#1a171d'; ctx.fillRect(sx + 40, TOP + 61, bw, 4);
      ctx.fillStyle = PAL.amber; ctx.fillRect(sx + 40, TOP + 61, atMax ? bw : Math.round(bw * (g.xp / xpToNext(g.level))), 4);
      text(ctx, atMax ? '최대 레벨' : `${g.xp} / ${xpToNext(g.level)}`, sx + 40, TOP + 70, { size: 10, color: PAL.inkFaint });
      if (duelOn(game.save)) { this.drawDuelKit(ctx, c, mx, mw, sx, sw); } else {
        ['hp', 'atk', 'def', 'sanityRes', 'soul'].forEach((k, i) => {
          const y = TOP + 90 + i * 15;
          text(ctx, STATS[k].replace('(%)', ''), sx, y, { size: 10, color: PAL.inkFaint });
          text(ctx, fmt(k, pr.stats[k] || 0), sx + sw, y, { size: 10, align: 'right', color: PAL.ink });
        });
        // the set: two combinations, each lit when its five slots are filled with set pieces
        let y = TOP + 170;
        const set = SETS.find((s) => s.owner === c.id);
        if (set) {
          text(ctx, W < 640 ? `${set.name} ${pr.set.count}/8` : `${set.name} ${pr.set.count}/8 · 3조각 ${set.bonus3.text}`, mx, y, { size: 10, color: pr.set.count >= 3 ? PAL.amber : PAL.inkDim });
          y += 15;
          for (const k of ['A', 'B']) {
            const on = pr.set.combos.includes(k);
            const combo = set.combos[k];
            const slotNames = COMBOS[k].slots.map((sl) => SLOTS.find((x) => x.id === sl).name).join('·');
            const head = W < 640 ? combo.name : `${combo.name} (${slotNames})`;
            drawPixelIcon(ctx, on ? 'dot' : 'dotEmpty', mx, y + 3, on ? PAL.amberHi : PAL.inkDim);
            text(ctx, head, mx + 8, y, { size: 10, color: on ? PAL.amberHi : PAL.inkDim }); y += 13;
            const skills = Object.values(combo.skills).map((s) => s.name).join(', ');
            for (const ln of wrap(ctx, W < 640 ? combo.text : `${combo.text} 스킬: ${skills}`, mw - 12, 10).slice(0, 2)) { if (y > H - 56) break; text(ctx, ln, mx + 10, y, { size: 10, color: on ? PAL.ink : PAL.inkFaint }); y += leading(10, 13); }
            y += 2;
          }
        }
      }
      text(ctx, `장비 ${game.save.items.length}개 보유`, x0, TOP + 4, { size: 10, color: PAL.inkFaint });
    },
    /** The duel side of the middle column: the kit the gear turns on and the four combos. */
    drawDuelKit(ctx, c, mx, mw, sx, sw) {
      const champ = champOf(c.id);
      const ch = CHAMPS[champ];
      const on = comboOf(champ, equipped(game.save, c.id));
      const kit = kitOf(champ, on);
      const line = (label, v, y) => { text(ctx, label, sx, y, { size: 10, color: PAL.inkFaint }); text(ctx, v, sx + sw, y, { size: 10, align: 'right', color: PAL.ink }); };
      line('결투 체력', String(kit.hp), TOP + 90);
      line('조합', on ? ch.combos[on].name : '없음', TOP + 105);
      let y = TOP + 124;
      const para = (s, color, n) => { for (const ln of wrap(ctx, s, mw, 10).slice(0, n)) { text(ctx, ln, mx, y, { size: 10, color }); y += leading(10, 13); } };
      para(kit.passive, PAL.ink, 2);
      para(`스킬 ${kit.skills.map((id) => DEFS[id].name).join(', ')}`, PAL.inkDim, 2);
      y += 4;
      for (const k of ['g', 'a', 'b', 'n']) {
        if (y > H - 60) break;
        const cb = ch.combos[k];
        const lit = on === k;
        drawPixelIcon(ctx, lit ? 'dot' : 'dotEmpty', mx, y + 3, lit ? PAL.amberHi : PAL.inkDim);
        const slots = comboSlots(champ)[k].map(({ slot }) => SLOTS.find((x) => x.id === slot).name).join('·');
        const head = W < 640 ? `${cb.name} · ${cb.sub}` : `${cb.name} · ${cb.sub} (${k === 'g' ? '세트 5조각' : slots})`;
        text(ctx, head, mx + 8, y, { size: 10, color: lit ? PAL.amberHi : PAL.inkDim });
        y += 13;
      }
    },
    drawOver(ctx) {
      if (this.tab !== 'hero') return;
      if (!this.picker) {
        for (const btn of this.slotBtns || []) {
          const big = btn.h > SLOT_H;
          const col = btn.item ? itemColor(btn.item) : { body: '#3b3842', hi: '#4a4448', detail: '#4a4448' };
          drawGearIcon(ctx, btn.slot, btn.x + 6, btn.y + (big ? 12 : 3), big ? 2 : 1.5, { ...col, shadow: !!btn.item });
          if (big && !btn.item) text(ctx, '비어 있음', btn.x + 32, btn.y + 30, { size: 10, color: PAL.inkFaint });
        }
        return;
      }
      ctx.fillStyle = PAL.scrim; ctx.fillRect(0, 0, W, H);
      const bx = this.pickerBox;
      panel(ctx, bx.x, bx.y, bx.w, bx.h, {});
      const sl = SLOTS.find((s) => s.id === this.picker);
      const c = getCharacter(this.heroSel);
      text(ctx, `${c.name} · ${sl.name}`, bx.x + 12, bx.y + 12, { size: 12, bold: true });
      text(ctx, `${CLASSES[c.cls].name} 장비와 ${c.name} 전용 세트만${this.pickHidden ? ` · 못 끼는 장비 ${this.pickHidden}개` : ''}`, bx.x + 12, bx.y + 30, { size: 10, color: PAL.inkFaint });
      if (bx.empty) text(ctx, '이 칸에 낄 장비가 아직 없어요. 전투 보상과 뽑기에서 나와요', bx.x + 12, bx.y + 54, { size: 10, color: PAL.inkFaint });
      for (const b of this.buttons) {
        b.draw(ctx);
        if (b.item) drawGearIcon(ctx, b.slot, b.x + 8, b.y + 6, 1.5, itemColor(b.item));
      }
    },
  };
}
