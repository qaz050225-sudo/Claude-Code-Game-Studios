// Lobby, redesigned with the unslop method (.claude/skills/unslop, CC BY 4.0, Damir Sokolovsky).
//
// Direction
//   Product    a single-player story card RPG in a city where dusk never lifts
//   Character  hushed, worn, lamp-warm
//   World      wet cobbles, soot, sodium street lamps
//   Moment     the lamp-lit street itself, the one bright element on the screen
//   Signature  the chosen character waits under the lamp as a silhouette; the menu is
//              plain text on the dark side of the street, one primary action
//
// No illustrations here (design/game-brief.md: busts are for dialogue only). Chrome stays
// quiet: tinted neutrals, one amber accent, no glow, sentence case, a 4px grid.
import { CLASSES } from '../data/characters.js';
import { chapterName } from '../story/chapters.js';
import { ownedCharacters, growthOf } from '../data/progression.js';
import { PAL } from '../art/palette.js';
import { createBattleStage, FLOOR_Y } from '../art/battle-stage.js';
import { drawSilhouette } from '../art/silhouettes.js';
import { text, measure } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';

/** Menu entries; `ready` marks what this build already has (build order steps). */
const MENU = [
  { id: 'gacha', label: '캐릭터 뽑기', ready: true },
  { id: 'cards', label: '카드', ready: true },
  { id: 'deck', label: '덱', ready: true },
  { id: 'equip', label: '장비', ready: true, scene: 'deck', params: { tab: 'hero' } },
  { id: 'settings', label: '설정', ready: true },
];
const LEFT = 36;
/** The chosen character stands this far from the right edge, under the lamp. */
const CHAR_FROM_RIGHT = 152;

/** The one primary action: a solid amber block with dark text. */
class PrimaryAction {
  constructor(o) { Object.assign(this, { hover: false }, o); }
  hit(p) { return p.x >= this.x && p.x < this.x + this.w && p.y >= this.y && p.y < this.y + this.h; }
  draw(ctx) {
    ctx.fillStyle = this.hover ? PAL.amberHi : PAL.amber;
    ctx.fillRect(this.x, this.y, this.w, this.h);
    ctx.fillStyle = '#000';
    ctx.fillRect(this.x, this.y + this.h, this.w, 1);
    text(ctx, this.label, this.x + 16, this.y + this.h / 2, { size: 12, bold: true, color: '#1a120a', baseline: 'middle', shadow: false });
    text(ctx, this.sub, this.x + this.w - 12, this.y + this.h / 2, { size: 10, color: '#4a3418', baseline: 'middle', align: 'right', shadow: false });
  }
}

/** A quiet text row: no frame, a short rule on hover. */
class TextRow {
  constructor(o) { Object.assign(this, { hover: false }, o); }
  hit(p) { return p.x >= this.x && p.x < this.x + this.w && p.y >= this.y && p.y < this.y + this.h; }
  draw(ctx) {
    const on = this.hover && this.ready;
    if (on) { ctx.fillStyle = PAL.amber; ctx.fillRect(this.x - 12, this.y + 7, 6, 2); }
    text(ctx, this.label, this.x, this.y + 2, { size: 12, color: this.ready ? (on ? PAL.ink : PAL.inkDim) : PAL.inkFaint });
    if (!this.ready) text(ctx, '준비 중', this.x + measure(ctx, this.label, 12) + 8, this.y + 4, { size: 10, color: '#4a443e', shadow: false });
  }
}

/** The chapter holding the first stage not cleared yet (the last chapter when all are). */
function nextChapter(game) {
  const st = game.stages || [];
  const next = st.find((s) => !game.save.progress.cleared[s.id]) || st[st.length - 1];
  return next ? chapterName(next.act) : '';
}

/**
 * @param {{save:object, persist:Function, stages?:object[]}} game shared save and its writer
 */
export function lobbyScene(game) {
  const scene = {
    buttons: [],
    charIndex: 0,
    enter() {
      this.list = ownedCharacters(game.save);
      this.charIndex = Math.max(0, this.list.findIndex((c) => c.id === game.save.lobbyCharacter));
      if (!this.street) this.street = createBattleStage({ time: 'dusk', raw: '카멜롯 거리 · 해 질 녘' });
      const cleared = Object.keys(game.save.progress.cleared || {}).length;
      this.buttons = [
        new PrimaryAction({ x: LEFT, y: 156, w: 184, h: 32, label: cleared ? '스토리 이어하기' : '스토리 시작', sub: nextChapter(game),
          onClick: () => this.director.go('story') }),
        ...MENU.map((m, i) => new TextRow({ x: LEFT + 12, y: 204 + i * 24, w: 160, h: 20, label: m.label, ready: !!m.ready,
          onClick: () => {
            if (m.ready) this.director.go(m.scene || m.id, m.params);
            else this.director.notify(`${m.label}은(는) ${m.step}단계에서 만들어요`);
          } })),
      ];
    },
    layout() { this.charX = W - CHAR_FROM_RIGHT; },
    cycle(dir) {
      this.charIndex = (this.charIndex + dir + this.list.length) % this.list.length;
      game.save.lobbyCharacter = this.list[this.charIndex].id;
      game.persist();
    },
    draw(ctx, t) {
      this.street.draw(ctx, t, 0, 0);
      // the menu side of the street falls into shadow, in dithered steps, so text sits on calm space
      for (let x = 0; x < 300; x += 4) {
        const a = Math.max(0, 0.86 - (x / 300) * 0.86);
        // stepped, not smooth: four-px bands
        ctx.fillStyle = `rgba(6,5,8,${a.toFixed(3)})`;
        ctx.fillRect(x, 0, 4, H);
      }
      const c = this.list[this.charIndex];
      const CHAR_X = this.charX || W - CHAR_FROM_RIGHT;
      // the chosen character waits under the right-hand lamp
      const breath = Math.floor((t * 1.2) % 2) ? 2 : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(CHAR_X - 16, FLOOR_Y + 2, 32, 2);
      drawSilhouette(ctx, c.silhouette, c.color, CHAR_X, FLOOR_Y + 4 - breath, 1);
      this.street.drawFront(ctx, t, 0);

      // wordmark and the one line under it
      text(ctx, '카멜롯', LEFT, 72, { size: 24, bold: true, color: PAL.ink });
      text(ctx, '황혼이 끝나지 않는 도시', LEFT, 104, { size: 10, color: PAL.inkDim });
      ctx.fillStyle = PAL.amber; ctx.fillRect(LEFT, 128, 24, 2);
      const acc = game.auth && game.auth.account;
      text(ctx, `${acc ? acc.name : '게스트'} · 잔향석 ${game.save.currency.echo}`, W - 20, 16, { size: 10, color: PAL.inkDim, align: 'right' });

      // who waits under the lamp
      text(ctx, c.name, CHAR_X, FLOOR_Y + 16, { size: 12, bold: true, align: 'center', color: PAL.ink });
      text(ctx, `${CLASSES[c.cls].name} · Lv ${growthOf(game.save, c.id).level} · ${c.title}`, CHAR_X, FLOOR_Y + 36, { size: 10, align: 'center', color: PAL.inkDim });
      text(ctx, '‹', CHAR_X - 72, FLOOR_Y + 20, { size: 16, align: 'center', color: PAL.inkFaint });
      text(ctx, '›', CHAR_X + 72, FLOOR_Y + 20, { size: 16, align: 'center', color: PAL.inkFaint });
      text(ctx, `${this.charIndex + 1} / ${this.list.length}`, CHAR_X, FLOOR_Y + 56, { size: 10, align: 'center', color: PAL.inkFaint, shadow: false });
    },
    click(p) {
      const CHAR_X = this.charX || W - CHAR_FROM_RIGHT;
      if (p.y > FLOOR_Y + 8 && p.y < FLOOR_Y + 60 && Math.abs(p.x - CHAR_X) < 96) this.cycle(p.x < CHAR_X ? -1 : 1);
      else if (Math.abs(p.x - CHAR_X) < 48 && p.y > 40 && p.y <= FLOOR_Y + 8) this.cycle(1);
    },
    key(e) {
      if (e.key === 'ArrowLeft') this.cycle(-1);
      if (e.key === 'ArrowRight') this.cycle(1);
      if (e.key === 'Enter') this.director.go('story');
    },
  };
  return scene;
}
