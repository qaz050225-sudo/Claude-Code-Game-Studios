// Deck screen: build the 15-card scroll deck from the owned pool, at most 2 of any card.
// Left: the deck as a list (press a row to take one out). Right: the owned pool (press to add).
// Skill cards are fixed per character and are only shown on the card screen.
import { PAL } from '../art/palette.js';
import { drawBackground } from '../art/backgrounds.js';
import { Button, text, rule, measure } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';
import { getScroll, SCROLLS } from '../data/scrolls.js';
import { getCharacter } from '../data/characters.js';
import { STARTER_SCROLLS } from '../data/encounters.js';
import { DECK_RULES, ownedScrolls, countCopies, validateDeck, activeDeck } from '../data/collection.js';
import { describeEffects } from '../data/describe.js';
import { CARD_W, CARD_H, KIND_COLOR, CardTile } from '../ui/card-face.js';
import { ensureGrowth } from '../data/progression.js';
import { heroTab } from './deck-hero.js';
import { duelTab } from './deck-duel.js';

const duelOn = (save) => !(save.settings && save.settings.battleMode === 'classic');

const X = 24;
const LIST_W = 156;
const TOP = 104;
const ROW = 13;
const GAP = 10;
const order = new Map(SCROLLS.map((c, i) => [c.id, i]));

/** A deck row: press to take one copy out. */
class DeckRow {
  constructor(o) { Object.assign(this, { hover: false }, o); }
  hit(p) { return p.x >= this.x && p.x < this.x + this.w && p.y >= this.y && p.y < this.y + this.h; }
  draw(ctx) {
    const c = this.card;
    if (this.hover) { ctx.fillStyle = PAL.panelHi; ctx.fillRect(this.x, this.y, this.w, this.h); }
    ctx.fillStyle = KIND_COLOR.scroll; ctx.fillRect(this.x, this.y + 1, 11, 11);
    text(ctx, String(c.cost), this.x + 5.5, this.y + 6.5, { size: 10, bold: true, align: 'center', baseline: 'middle', color: '#140e0a', shadow: false });
    text(ctx, c.name, this.x + 17, this.y + 1, { size: 10, color: this.hover ? PAL.ink : PAL.inkDim });
    text(ctx, this.hover ? '빼기' : `×${this.n}`, this.x + this.w - 4, this.y + 1, { size: 10, align: 'right', color: this.hover ? PAL.bloodHi : PAL.inkFaint });
  }
}

/**
 * @param {{save:object, persist:Function, screen:object}} game
 */
export function deckScene(game) {
  return {
    buttons: [],
    deck: [],
    page: 0,
    focus: null,
    tab: 'scroll',
    enter(p = {}) {
      ensureGrowth(game.save);
      this.heroSel = game.save.fighter;
      this.tab = p.tab || (duelOn(game.save) ? 'duel' : 'scroll');
      if (this.tab === 'scroll' && duelOn(game.save)) this.tab = 'duel';
      this.dDeck = undefined;
      this.picker = null;
      this.deck = activeDeck(game.save);
      this.saved = this.deck.slice();
      this.page = 0; this.focus = null;
      this.build();
    },
    layout() { this.build(); },
    grid() {
      const gx = X + LIST_W + 20;
      const cols = Math.max(1, Math.floor((W - X - gx + GAP) / (CARD_W + GAP)));
      const rows = Math.max(1, Math.floor((H - 48 - TOP + GAP) / (CARD_H + GAP + 6)));
      return { gx, cols, rows, per: cols * rows };
    },
    dirty() { return this.deck.slice().sort().join() !== this.saved.slice().sort().join(); },
    add(id) {
      const n = countCopies(this.deck)[id] || 0;
      if (this.deck.length >= DECK_RULES.size) { this.director.notify(`덱은 ${DECK_RULES.size}장까지예요`); return; }
      if (n >= DECK_RULES.maxCopies) { this.director.notify(`같은 카드는 ${DECK_RULES.maxCopies}장까지예요`); return; }
      this.deck.push(id); this.build();
    },
    remove(id) {
      const i = this.deck.lastIndexOf(id);
      if (i >= 0) { this.deck.splice(i, 1); this.build(); }
    },
    buildScroll() {
      const b = [];
      const n = countCopies(this.deck);
      const rows = Object.keys(n).sort((a, c) => getScroll(a).cost - getScroll(c).cost || order.get(a) - order.get(c));
      rows.forEach((id, i) => b.push(new DeckRow({ x: X, y: TOP + i * ROW, w: LIST_W, h: ROW, card: getScroll(id), n: n[id],
        onClick: () => { this.focus = getScroll(id); this.remove(id); } })));
      const owned = ownedScrolls(game.save);
      const { gx, cols, per } = this.grid();
      this.pages = Math.max(1, Math.ceil(owned.length / per));
      this.page = Math.min(this.page, this.pages - 1);
      owned.slice(this.page * per, this.page * per + per).forEach((id, i) => {
        const c = getScroll(id);
        const k = n[id] || 0;
        b.push(new CardTile({ x: gx + (i % cols) * (CARD_W + GAP), y: TOP + Math.floor(i / cols) * (CARD_H + GAP + 6) + 4,
          card: c, kind: 'scroll', dim: k >= DECK_RULES.maxCopies, selected: k > 0, badge: `${k}/${DECK_RULES.maxCopies}`,
          scale: () => game.screen.scale || 2,
          onClick: () => { this.focus = c; this.add(id); } }));
      });
      if (this.pages > 1) {
        const rx = gx + cols * (CARD_W + GAP) - GAP;
        b.push(new Button({ x: rx - 52, y: 48, w: 24, h: 24, label: '이전', icon: 'left', disabled: this.page === 0, onClick: () => this.turn(-1) }));
        b.push(new Button({ x: rx - 24, y: 48, w: 24, h: 24, label: '다음', icon: 'right', disabled: this.page >= this.pages - 1, onClick: () => this.turn(1) }));
      }
      const v = validateDeck(this.deck, owned);
      this.check = v;
      b.push(new Button({ x: W - X - 96, y: H - 44, w: 96, h: 28, label: v.ok && !this.dirty() ? '저장됨' : '저장', kind: 'primary', disabled: !v.ok || !this.dirty(), onClick: () => this.save() }));
      b.push(new Button({ x: W - X - 96 - 8 - 84, y: H - 44, w: 84, h: 28, label: '기본 덱', size: 10, onClick: () => { this.deck = STARTER_SCROLLS.slice(); this.build(); } }));
      b.push(new Button({ x: X - 4, y: H - 40, w: 72, h: 24, label: '로비로', kind: 'text', align: 'left', onClick: () => this.leave() }));
      this.buttons = [...this.tabButtons(), ...b];
    },
    save() {
      game.save.deck = this.deck.slice();
      game.persist();
      this.saved = this.deck.slice();
      this.build();
    },
    leave() {
      if (this.tab === 'duel' ? this.dDirty() : this.dirty()) this.director.notify('저장하지 않은 변경은 버렸어요');
      this.director.go('lobby');
    },
    turn(d) {
      if (this.tab === 'duel') {
        const nd = Math.max(0, Math.min(this.dPages - 1, this.dPage + d));
        if (nd !== this.dPage) { this.dPage = nd; this.build(); }
        return;
      }
      const next = Math.max(0, Math.min(this.pages - 1, this.page + d));
      if (next !== this.page) { this.page = next; this.build(); }
    },
    wheel(dy) { this.turn(dy); },
    drawScroll(ctx, t) {
      drawBackground(ctx, { raw: '황혼 제1단속팀 사무실', time: 'night' }, t);
      ctx.fillStyle = PAL.veil; ctx.fillRect(0, 0, W, H);
      text(ctx, '덱', X, 20, { size: 16, bold: true, color: PAL.ink });
      const hero = getCharacter(game.save.fighter) || getCharacter('protagonist');
      text(ctx, `스킬 20장은 ${hero.name} 고정`, W - X, 25, { size: 10, color: PAL.inkFaint, align: 'right' });
      const full = this.deck.length === DECK_RULES.size;
      text(ctx, `스크롤 덱 ${this.deck.length}/${DECK_RULES.size}`, X, 56, { size: 12, color: full ? PAL.ink : PAL.amber });
      if (this.dirty()) text(ctx, '저장 안 됨', X + LIST_W, 58, { size: 10, color: PAL.amber, align: 'right' });
      const cost = this.deck.reduce((s, id) => s + getScroll(id).cost, 0);
      text(ctx, `평균 의지 ${this.deck.length ? (cost / this.deck.length).toFixed(1) : '0'}`, X, 74, { size: 10, color: PAL.inkFaint });
      const { gx, cols } = this.grid();
      text(ctx, `보유 스크롤 ${ownedScrolls(game.save).length}장 · 누르면 넣어요`, gx, 56, { size: 12, color: PAL.ink });
      if (this.pages > 1) text(ctx, `${this.page + 1} / ${this.pages}`, gx + cols * (CARD_W + GAP) - GAP - 60, 56, { size: 10, color: PAL.inkFaint, align: 'right' });
      rule(ctx, X, 92, W - X * 2);
      ctx.fillStyle = PAL.line; ctx.fillRect(X + LIST_W + 10, TOP, 1, H - 48 - TOP);
      // the focused card's rules on the bottom line, or why the deck cannot be saved yet
      const y = H - 36;
      const left = X + 76;
      const right = W - X - 96 - 8 - 84 - 12;
      if (this.focus) {
        const name = this.focus.name;
        text(ctx, name, left, y, { size: 10, color: KIND_COLOR.scroll });
        const room = right - left - measure(ctx, name, 10) - 8;
        let rules = describeEffects(this.focus.effects);
        while (rules.length > 4 && measure(ctx, rules, 10) > room) rules = `${rules.slice(0, -2)}…`;
        text(ctx, rules, left + measure(ctx, name, 10) + 8, y, { size: 10, color: PAL.inkDim });
      } else if (!this.check.ok) {
        text(ctx, this.check.reason, left, y, { size: 10, color: PAL.amber });
      }
    },
    build() { if (this.tab === 'hero') this.buildHero(); else if (this.tab === 'duel') this.buildDuel(); else this.buildScroll(); },
    draw(ctx, t) { if (this.tab === 'hero') this.drawHero(ctx, t); else if (this.tab === 'duel') this.drawDuel(ctx, t); else this.drawScroll(ctx, t); },
    tabButtons() {
      const tab = (id, label, x, w) => new Button({ x, y: 16, w, h: 24, label, kind: 'text', align: 'left', selected: this.tab === id,
        onClick: () => { if (this.tab !== id) { this.tab = id; this.picker = null; this.build(); } } });
      const first = duelOn(game.save) ? tab('duel', '결투 덱', X + 40, 64) : tab('scroll', '스크롤', X + 40, 56);
      return [first, tab('hero', '캐릭터 · 장비', X + (duelOn(game.save) ? 108 : 100), 100)];
    },
    ...heroTab(game),
    ...duelTab(game),
    key(e) {
      if (e.key === 'Escape' && this.picker) { this.picker = null; this.build(); return; }
      if (e.key === 'Escape') this.leave();
      if (e.key === 'ArrowRight') this.turn(1);
      if (e.key === 'ArrowLeft') this.turn(-1);
    },
  };
}
