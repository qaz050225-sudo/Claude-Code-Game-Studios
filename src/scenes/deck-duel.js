// The deck screen's duel tab (design/gdd/duel.md 3.2): the 40 normal cards a champion brings,
// one deck per combo. Left: the deck as a list (press a row to take one out). Right: the cards
// this champion may use (press to add). The five skills come from the champion and its combo.
import { PAL } from '../art/palette.js';
import { drawBackground } from '../art/backgrounds.js';
import { Button, text, rule, measure } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';
import { DEFS } from '../duel/cards.js';
import { CHAMPS } from '../duel/champions.js';
import { DUEL_TUNE } from '../duel/config.js';
import { cardPool, comboOf, deckFor, deckProblems, defaultDeck, kitOf, saveDeck } from '../duel/loadout.js';
import { equipped } from '../data/progression.js';
import { getCharacter } from '../data/characters.js';
import { DuelTile, DUEL_W, DUEL_H, duelMeta } from '../ui/duel-card.js';

const X = 24;
const LIST_W = 156;
const TOP = 104;
const ROW = 13;
const GAP = 8;
const KEYS = [null, 'a', 'b', 'g', 'n'];
const KIND_C = { ally: PAL.amber, scroll: '#6fa8d6' };
const byCost = (a, b) => DEFS[a].cost - DEFS[b].cost || (DEFS[a].kind === DEFS[b].kind ? 0 : DEFS[a].kind === 'ally' ? -1 : 1) || (a < b ? -1 : 1);

/** A deck row: press to take one copy out. */
class DuelRow {
  constructor(o) { Object.assign(this, { hover: false }, o); }
  hit(p) { return p.x >= this.x && p.x < this.x + this.w && p.y >= this.y && p.y < this.y + this.h; }
  draw(ctx) {
    const d = DEFS[this.id];
    if (this.hover) { ctx.fillStyle = PAL.panelHi; ctx.fillRect(this.x, this.y, this.w, this.h); }
    ctx.fillStyle = KIND_C[d.kind]; ctx.fillRect(this.x, this.y + 1, 11, 11);
    text(ctx, String(d.cost), this.x + 5.5, this.y + 6.5, { size: 10, bold: true, align: 'center', baseline: 'middle', color: '#140e0a', shadow: false });
    text(ctx, d.name, this.x + 17, this.y + 1, { size: 10, color: this.hover ? PAL.ink : PAL.inkDim });
    text(ctx, this.hover ? '빼기' : `×${this.n}`, this.x + this.w - 4, this.y + 1, { size: 10, align: 'right', color: this.hover ? PAL.bloodHi : PAL.inkFaint });
  }
}

/**
 * @param {{save:object, persist:Function}} game
 * @returns {object} scene methods mixed into deckScene
 */
export function duelTab(game) {
  return {
    /** The champion whose deck is edited: the selected character, or 아서's kit for a guest. */
    duelChamp() { return CHAMPS[this.heroSel] ? this.heroSel : 'protagonist'; },
    duelLoad(combo) {
      const ch = this.duelChamp();
      this.dCombo = combo === undefined ? comboOf(ch, equipped(game.save, this.heroSel)) : combo;
      this.dDeck = deckFor(game.save, ch, this.dCombo);
      this.dSaved = this.dDeck.slice();
      this.dPage = 0; this.dList = 0; this.focusId = null;
    },
    dDirty() { return this.dDeck.slice().sort().join() !== this.dSaved.slice().sort().join(); },
    dGrid() {
      const gx = X + LIST_W + 20;
      const cols = Math.max(1, Math.floor((W - X - gx + GAP) / (DUEL_W + GAP)));
      const rows = Math.max(1, Math.floor((H - 48 - TOP + GAP) / (DUEL_H + GAP + 10)));
      return { gx, cols, per: cols * rows };
    },
    dCopies(id) {
      const cb = kitOf(this.duelChamp(), this.dCombo).combo;
      return Math.max(DUEL_TUNE.deck_copies.value, (cb && cb.copies && cb.copies(DEFS[id])) || 0);
    },
    dAdd(id) {
      const n = this.dDeck.filter((x) => x === id).length;
      if (this.dDeck.length >= DUEL_TUNE.deck_size.value) { this.director.notify(`덱은 ${DUEL_TUNE.deck_size.value}장까지예요`); return; }
      if (n >= this.dCopies(id)) { this.director.notify(`${DEFS[id].name}은 ${this.dCopies(id)}장까지예요`); return; }
      this.dDeck.push(id); this.build();
    },
    dRemove(id) { const i = this.dDeck.lastIndexOf(id); if (i >= 0) { this.dDeck.splice(i, 1); this.build(); } },
    buildDuel() {
      if (this.dDeck === undefined || this.dFor !== this.heroSel) { this.dFor = this.heroSel; this.duelLoad(); }
      const ch = CHAMPS[this.duelChamp()];
      const b = [...this.tabButtons()];
      // combo chips: which deck is being edited; the one the gear turns on is marked
      const worn = comboOf(this.duelChamp(), equipped(game.save, this.heroSel));
      let cx = X;
      for (const k of KEYS) {
        const label = k ? ch.combos[k].name.split(' ')[0] : '기본';
        const w = Math.max(36, label.length * 11 + 16);
        b.push(new Button({ x: cx, y: 52, w, h: 24, label, size: 10, selected: this.dCombo === k, sub: '',
          onClick: () => { if (this.dCombo !== k) { if (this.dDirty()) this.director.notify('저장하지 않은 변경은 버렸어요'); this.duelLoad(k); this.build(); } } }));
        b[b.length - 1].worn = worn === k;
        cx += w + 4;
      }
      // the deck list, a page at a time
      const counts = {};
      for (const id of this.dDeck) counts[id] = (counts[id] || 0) + 1;
      const rows = Object.keys(counts).sort(byCost);
      const fit = Math.floor((H - 48 - TOP - 28) / ROW);
      this.dLists = Math.max(1, Math.ceil(rows.length / fit));
      this.dList = Math.min(this.dList, this.dLists - 1);
      rows.slice(this.dList * fit, this.dList * fit + fit).forEach((id, i) => b.push(new DuelRow({ x: X, y: TOP + i * ROW, w: LIST_W, h: ROW, id, n: counts[id],
        onClick: () => { this.focusId = id; this.dRemove(id); } })));
      if (this.dLists > 1) {
        const ly = TOP + fit * ROW + 4;
        b.push(new Button({ x: X, y: ly, w: 24, h: 24, label: '위', icon: 'left', disabled: this.dList === 0, onClick: () => { this.dList -= 1; this.build(); } }));
        b.push(new Button({ x: X + 28, y: ly, w: 24, h: 24, label: '아래', icon: 'right', disabled: this.dList >= this.dLists - 1, onClick: () => { this.dList += 1; this.build(); } }));
      }
      // the pool
      const pool = cardPool(this.duelChamp()).sort(byCost);
      const { gx, cols, per } = this.dGrid();
      this.dPages = Math.max(1, Math.ceil(pool.length / per));
      this.dPage = Math.min(this.dPage, this.dPages - 1);
      pool.slice(this.dPage * per, this.dPage * per + per).forEach((id, i) => {
        const k = counts[id] || 0, max = this.dCopies(id);
        b.push(new DuelTile({ x: gx + (i % cols) * (DUEL_W + GAP), y: TOP + Math.floor(i / cols) * (DUEL_H + GAP + 10) + 4, id,
          dim: k >= max, selected: this.focusId === id, badge: `${k}/${max}`, onClick: () => { this.focusId = id; this.dAdd(id); } }));
      });
      if (this.dPages > 1) {
        const rx = gx + cols * (DUEL_W + GAP) - GAP;
        b.push(new Button({ x: rx - 52, y: 52, w: 24, h: 24, label: '이전', icon: 'left', disabled: this.dPage === 0, onClick: () => this.turn(-1) }));
        b.push(new Button({ x: rx - 24, y: 52, w: 24, h: 24, label: '다음', icon: 'right', disabled: this.dPage >= this.dPages - 1, onClick: () => this.turn(1) }));
      }
      this.dProblems = deckProblems(this.duelChamp(), this.dCombo, this.dDeck);
      const ok = !this.dProblems.length;
      b.push(new Button({ x: W - X - 96, y: H - 44, w: 96, h: 28, label: ok && !this.dDirty() ? '저장됨' : '저장', kind: 'primary', disabled: !ok || !this.dDirty(),
        onClick: () => { saveDeck(game.save, this.duelChamp(), this.dCombo, this.dDeck); game.persist(); this.dSaved = this.dDeck.slice(); this.build(); } }));
      b.push(new Button({ x: W - X - 96 - 8 - 84, y: H - 44, w: 84, h: 28, label: '기본 덱', size: 10,
        onClick: () => { this.dDeck = defaultDeck(this.duelChamp(), this.dCombo); this.build(); } }));
      b.push(new Button({ x: X - 4, y: H - 40, w: 72, h: 24, label: '로비로', kind: 'text', align: 'left', onClick: () => this.leave() }));
      this.buttons = b;
    },
    drawDuel(ctx, t) {
      drawBackground(ctx, { raw: '황혼 제1단속팀 사무실', time: 'night' }, t);
      ctx.fillStyle = PAL.veil; ctx.fillRect(0, 0, W, H);
      text(ctx, '덱', X, 20, { size: 16, bold: true, color: PAL.ink });
      const c = getCharacter(this.heroSel);
      const kit = kitOf(this.duelChamp(), this.dCombo);
      text(ctx, `${c ? c.name : kit.champ.name} · 스킬 5장 고정 · 체력 ${kit.hp}`, W - X, 25, { size: 10, color: PAL.inkFaint, align: 'right' });
      for (const btn of this.buttons) if (btn.worn) { ctx.fillStyle = PAL.amber; ctx.fillRect(btn.x + 4, btn.y + btn.h + 2, btn.w - 8, 1); }
      const size = DUEL_TUNE.deck_size.value;
      const allies = this.dDeck.filter((id) => DEFS[id].kind === 'ally').length;
      const cap = (kit.combo && kit.combo.alliesMax) || DUEL_TUNE.deck_allies_max.value;
      text(ctx, `카드 ${this.dDeck.length}/${size} · 동료 ${allies}/${cap}`, X, 84, { size: 10, color: this.dDeck.length === size ? PAL.ink : PAL.amber });
      if (this.dDirty()) text(ctx, '저장 안 됨', X + LIST_W, 84, { size: 10, color: PAL.amber, align: 'right' });
      const { gx, cols } = this.dGrid();
      text(ctx, kit.rule, gx, 84, { size: 10, color: PAL.inkFaint });
      if (this.dPages > 1) text(ctx, `${this.dPage + 1} / ${this.dPages}`, gx + cols * (DUEL_W + GAP) - GAP - 60, 58, { size: 10, color: PAL.inkFaint, align: 'right' });
      rule(ctx, X, 98, W - X * 2);
      ctx.fillStyle = PAL.line; ctx.fillRect(X + LIST_W + 10, TOP, 1, H - 48 - TOP);
      // the focused card's rules on the bottom line, or what keeps the deck from being saved
      const y = H - 36;
      const left = X + 76;
      const right = W - X - 96 - 8 - 84 - 12;
      const d = this.focusId && DEFS[this.focusId];
      const fitTo = (s, room) => { let r = s; while (r.length > 4 && measure(ctx, r, 10) > room) r = `${r.slice(0, -2)}…`; return r; };
      if (d) {
        text(ctx, d.name, left, y, { size: 10, color: KIND_C[d.kind] });
        const nx = left + measure(ctx, d.name, 10) + 8;
        text(ctx, fitTo([duelMeta(d).replace(/^의지 \d+ · /, ''), d.text].filter(Boolean).join(' · '), right - nx), nx, y, { size: 10, color: PAL.inkDim });
      } else if (this.dProblems.length) {
        text(ctx, fitTo(this.dProblems.join(' · '), right - left), left, y, { size: 10, color: PAL.amber });
      }
    },
  };
}
