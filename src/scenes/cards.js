// Card codex: every skill card per character and every scroll card, with details.
// Unslop: two text tabs, filter chips on a hairline, the cards themselves as the only colour.
import { PAL } from '../art/palette.js';
import { drawBackground } from '../art/backgrounds.js';
import { Button, text, rule } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';
import { CHARACTERS } from '../data/characters.js';
import { SCROLLS, CATEGORY } from '../data/scrolls.js';
import { ownedScrolls } from '../data/collection.js';
import { growthOf, fighterProfile, upgradeLevelOf } from '../data/progression.js';
import { CARD_W, CARD_H, CardTile } from '../ui/card-face.js';
import { drawCardDetail } from '../ui/card-detail.js';
import { DEFS } from '../duel/cards.js';
import { CHAMPS } from '../duel/champions.js';
import { DuelTile, DUEL_W, DUEL_H, drawDuelDetail } from '../ui/duel-card.js';

const duelOn = (save) => !(save.settings && save.settings.battleMode === 'classic');
const DUEL_FILTERS = [['all', '전체'], ['ally', '동료'], ['scroll', '스크롤']];
const champOf = (id) => CHAMPS[id] || CHAMPS.protagonist;

const X = 24;
const GRID_TOP = 112;
const GAP = 10;
const DETAIL_W = 170;
const FILTERS = [['all', '전체'], ...Object.entries(CATEGORY)];

/**
 * @param {{save:object, screen:object}} game
 */
export function cardsScene(game) {
  return {
    buttons: [],
    tab: 'skill',
    charIndex: 0,
    filter: 'all',
    page: 0,
    sel: null,
    enter(p = {}) {
      if (p.tab) this.tab = p.tab;
      this.charIndex = Math.max(0, CHARACTERS.findIndex((c) => c.id === game.save.lobbyCharacter));
      this.page = 0; this.sel = null;
      this.build();
    },
    layout() { this.build(); },
    cell() { return duelOn(game.save) ? { cw: DUEL_W, ch: DUEL_H } : { cw: CARD_W, ch: CARD_H }; },
    gridArea() {
      const { cw, ch } = this.cell();
      const w = W - X * 2 - DETAIL_W - 16;
      const cols = Math.max(1, Math.floor((w + GAP) / (cw + GAP)));
      const rows = Math.max(1, Math.floor((H - 44 - GRID_TOP + GAP) / (ch + GAP + 4)));
      return { cols, rows, per: cols * rows };
    },
    /** Duel entries: a champion's skills (base, then what each combo swaps in), or every ally and scroll. */
    duelEntries() {
      if (this.tab === 'skill') {
        const champ = champOf(CHARACTERS[this.charIndex].id);
        const out = champ.skills.map((id) => ({ id, owner: `${champ.name} 기본` }));
        for (const cb of Object.values(champ.combos)) {
          for (const id of Object.values(cb.swap)) if (!out.some((e) => e.id === id)) out.push({ id, owner: `${cb.name}에서` });
        }
        return out;
      }
      return Object.values(DEFS).filter((d) => !d.token && !d.fused && d.tribe !== '적' && (d.kind === 'ally' || d.kind === 'scroll') && (this.filter === 'all' || d.kind === this.filter))
        .sort((a, b) => a.cost - b.cost || (a.kind === b.kind ? 0 : a.kind === 'ally' ? -1 : 1))
        .map((d) => ({ id: d.id, owner: d.kind === 'ally' ? `${d.tribe} 동료` : `${d.cls || '중립'} 스크롤` }));
    },
    entries() {
      if (duelOn(game.save)) return this.duelEntries();
      if (this.tab === 'skill') {
        const ch = CHARACTERS[this.charIndex];
        const own = growthOf(game.save, ch.id);
        const pr = own ? fighterProfile(game.save, ch.id) : null;
        const note = (s, i) => {
          if (!own) return '미보유';
          if (pr.skills[i] !== s) return pr.skills[i].id.endsWith('_s') ? '세트로 바뀜' : '레벨로 강화됨';
          const lv = upgradeLevelOf(ch, s.id);
          return lv ? `Lv ${lv}에 강화` : ch.name;
        };
        return [...ch.skills.map((s, i) => ({ card: pr ? pr.skills[i] : s, kind: 'skill', owner: note(s, i) })), { card: pr ? pr.ultimate : ch.soul.ultimate, kind: 'ult', owner: own ? ch.name : '미보유' }];
      }
      const owned = new Set(ownedScrolls(game.save));
      return SCROLLS.filter((c) => this.filter === 'all' || c.category === this.filter)
        .map((c) => ({ card: c, kind: 'scroll', owned: owned.has(c.id) }));
    },
    build() {
      const b = [];
      const tab = (id, label, x) => b.push(new Button({ x, y: 48, w: 56, h: 24, label, kind: 'text', align: 'left', selected: this.tab === id,
        onClick: () => { this.tab = id; this.page = 0; this.sel = null; this.build(); } }));
      const duel = duelOn(game.save);
      if (duel && !DUEL_FILTERS.some(([id]) => id === this.filter)) this.filter = 'all';
      tab('skill', '스킬', X); tab('scroll', duel ? '동료·스크롤' : '스크롤', X + 56);
      if (this.tab === 'skill') {
        const cycle = (d) => { this.charIndex = (this.charIndex + d + CHARACTERS.length) % CHARACTERS.length; this.sel = null; this.build(); };
        b.push(new Button({ x: X, y: 80, w: 24, h: 24, label: '이전', icon: 'left', onClick: () => cycle(-1) }));
        b.push(new Button({ x: X + 168, y: 80, w: 24, h: 24, label: '다음', icon: 'right', onClick: () => cycle(1) }));
      } else {
        let fx = X;
        for (const [id, label] of (duel ? DUEL_FILTERS : FILTERS)) {
          const w = label.length * 11 + 16;
          b.push(new Button({ x: fx, y: 80, w, h: 24, label, size: 10, selected: this.filter === id,
            onClick: () => { this.filter = id; this.page = 0; this.sel = null; this.build(); } }));
          fx += w + 4;
        }
      }
      const { cols, per } = this.gridArea();
      const list = this.entries();
      const pages = Math.max(1, Math.ceil(list.length / per));
      this.page = Math.min(this.page, pages - 1);
      this.pages = pages;
      if (!this.sel) this.sel = list[this.page * per] || null;
      const { cw, ch } = this.cell();
      list.slice(this.page * per, this.page * per + per).forEach((e, i) => {
        if (duel) {
          b.push(new DuelTile({ x: X + (i % cols) * (cw + GAP), y: GRID_TOP + Math.floor(i / cols) * (ch + GAP + 4), id: e.id,
            selected: this.sel && this.sel.id === e.id, onClick: () => { this.sel = e; this.build(); } }));
          return;
        }
        b.push(new CardTile({
          x: X + (i % cols) * (CARD_W + GAP), y: GRID_TOP + Math.floor(i / cols) * (CARD_H + GAP + 4),
          card: e.card, kind: e.kind, dim: e.kind === 'scroll' && !e.owned, badge: e.kind === 'scroll' && e.owned ? '보유' : '',
          selected: this.sel && this.sel.card === e.card, scale: () => game.screen.scale || 2,
          onClick: () => { this.sel = e; this.build(); },
        }));
      });
      if (pages > 1) {
        const gx = X + cols * (cw + GAP) - GAP;
        b.push(new Button({ x: gx - 52, y: H - 40, w: 24, h: 24, label: '이전', icon: 'left', disabled: this.page === 0, onClick: () => this.turn(-1) }));
        b.push(new Button({ x: gx - 24, y: H - 40, w: 24, h: 24, label: '다음', icon: 'right', disabled: this.page >= pages - 1, onClick: () => this.turn(1) }));
      }
      b.push(new Button({ x: X - 4, y: H - 40, w: 72, h: 24, label: '로비로', kind: 'text', align: 'left', onClick: () => this.director.go('lobby') }));
      this.buttons = b;
    },
    turn(d) {
      const next = Math.max(0, Math.min(this.pages - 1, this.page + d));
      if (next === this.page) return;
      this.page = next; this.sel = null; this.build();
    },
    wheel(dy) { this.turn(dy); },
    draw(ctx, t) {
      drawBackground(ctx, { raw: '황혼 제1단속팀 사무실', time: 'night' }, t);
      ctx.fillStyle = PAL.veil; ctx.fillRect(0, 0, W, H);
      text(ctx, '카드', X, 20, { size: 16, bold: true, color: PAL.ink });
      const owned = ownedScrolls(game.save).length;
      const duel = duelOn(game.save);
      if (duel) text(ctx, this.tab === 'skill' ? '챔피언 스킬 5장 · 조합이 바꾸는 스킬' : `결투 카드 ${this.entries().length}장`, W - X, 24, { size: 10, color: PAL.inkFaint, align: 'right' });
      else text(ctx, this.tab === 'skill' ? '캐릭터마다 고정된 스킬 5종 · 덱에는 4장씩' : `스크롤 ${owned} / ${SCROLLS.length} 보유`, W - X, 24, { size: 10, color: PAL.inkFaint, align: 'right' });
      rule(ctx, X, 74, W - X * 2);
      if (this.tab === 'skill') {
        const ch = CHARACTERS[this.charIndex];
        const own = growthOf(game.save, ch.id);
        text(ctx, own ? `${ch.name} Lv ${own.level}` : ch.name, X + 96, 85, { size: 12, color: own ? PAL.ink : PAL.inkFaint, align: 'center' });
        text(ctx, duel ? `${champOf(ch.id).cls} · 체력 ${champOf(ch.id).hp}${CHAMPS[ch.id] ? '' : ' · 아서의 스킬'}` : `${ch.role} · 혼향 「${ch.soul.name}」`, X + 204, 86, { size: 10, color: PAL.inkFaint });
      }
      if (this.pages > 1) {
        const { cols } = this.gridArea();
        text(ctx, `${this.page + 1} / ${this.pages}`, X + cols * (this.cell().cw + GAP) - GAP - 60, H - 34, { size: 10, color: PAL.inkFaint, align: 'right' });
      }
      const dx = W - X - DETAIL_W;
      ctx.fillStyle = PAL.line; ctx.fillRect(dx - 12, GRID_TOP, 1, H - 44 - GRID_TOP);
      if (duel) { if (this.sel) drawDuelDetail(ctx, this.sel.id, dx, GRID_TOP, DETAIL_W, this.sel.owner); return; }
      drawCardDetail(ctx, this.sel && { ...this.sel, owner: this.sel.kind === 'scroll' ? (this.sel.owned ? '보유' : '스테이지 보상으로 얻어요') : this.sel.owner }, dx, GRID_TOP, DETAIL_W);
    },
    key(e) {
      if (e.key === 'Escape') this.director.go('lobby');
      if (e.key === 'ArrowRight') this.turn(1);
      if (e.key === 'ArrowLeft') this.turn(-1);
    },
  };
}
