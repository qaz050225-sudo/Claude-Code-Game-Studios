// Lobby: the chosen character under a street lamp (their bust, or a silhouette for the
// originals without art yet), and the main menu. Clicking the character cycles the 10.
import { PAL } from '../art/palette.js';
import { drawBackground } from '../art/backgrounds.js';
import { drawSilhouette } from '../art/silhouettes.js';
import { drawPortrait, PORTRAITS } from '../art/portraits.js';
import { Button, panel, text, wrap } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';
import { CHARACTERS } from '../data/characters.js';

/** Menu entries; `ready` marks what this build already has (build order steps). */
const MENU = [
  { id: 'story', label: '스토리', sub: '0막 ~ 1막', ready: true },
  { id: 'gacha', label: '캐릭터 뽑기', sub: '7단계 예정', step: 7 },
  { id: 'cards', label: '카드', sub: '5단계 예정', step: 5 },
  { id: 'deck', label: '덱', sub: '5단계 예정', step: 5 },
  { id: 'settings', label: '설정', sub: '화면 · 텍스트', ready: true },
];

/**
 * @param {{save:object, persist:Function}} game shared save and its writer
 */
export function lobbyScene(game) {
  const scene = {
    buttons: [],
    charIndex: 0,
    enter() {
      this.charIndex = Math.max(0, CHARACTERS.findIndex((c) => c.id === game.save.lobbyCharacter));
      this.buttons = MENU.map((m, i) => new Button({
        x: 448, y: 92 + i * 46, w: 172, h: 38, label: m.label, sub: m.sub, size: 14,
        onClick: () => {
          if (m.ready) this.director.go(m.id);
          else this.director.notify(`${m.label}은(는) ${m.step}단계에서 만들어요`);
        },
      }));
    },
    cycle(dir) {
      this.charIndex = (this.charIndex + dir + CHARACTERS.length) % CHARACTERS.length;
      game.save.lobbyCharacter = CHARACTERS[this.charIndex].id;
      game.persist();
    },
    draw(ctx, t) {
      drawBackground(ctx, { place: '카멜롯 거리', time: 'dusk' }, t);
      ctx.fillStyle = 'rgba(5,5,7,0.35)';
      ctx.fillRect(0, 0, W, H);

      const c = CHARACTERS[this.charIndex];
      const bob = Math.round(Math.sin(t * 1.5) * 1);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath(); ctx.ellipse(150, 344, 60, 6, 0, 0, Math.PI * 2); ctx.fill();
      const p = PORTRAITS[c.id];
      const face = p ? (p.lobby || p.battle.win) : null;
      if (!(p && drawPortrait(ctx, c.id, face, 140, 360 + bob, { height: 300 }))) drawSilhouette(ctx, c.silhouette, c.color, 150, 344 + bob, 3);

      // top bar
      ctx.fillStyle = 'rgba(5,5,7,0.8)';
      ctx.fillRect(0, 0, W, 30);
      ctx.fillStyle = PAL.blood; ctx.fillRect(0, 30, W, 1);
      text(ctx, 'CAMELOT', 12, 8, { size: 14, bold: true, color: PAL.amber });
      text(ctx, '황혼이 지는 도시', 100, 10, { color: PAL.inkFaint });
      text(ctx, `잔향석 ${game.save.currency.echo}`, W - 12, 10, { color: PAL.amberHi, align: 'right' });

      // character card
      panel(ctx, 262, 92, 172, 168, { alpha: 0.92 });
      text(ctx, '★'.repeat(c.rarity), 272, 100, { size: 10, color: PAL.amber });
      text(ctx, c.name, 272, 114, { size: 16, bold: true, color: c.color });
      text(ctx, c.title, 272, 136, { size: 10, color: PAL.inkDim });
      text(ctx, c.role, 272, 150, { size: 10, color: PAL.amberHi });
      const lines = wrap(ctx, c.bio, 152, 10);
      lines.slice(0, 7).forEach((l, i) => text(ctx, l, 272, 168 + i * 12, { size: 10, color: PAL.ink, shadow: false }));
      text(ctx, `◀ ${this.charIndex + 1} / ${CHARACTERS.length} ▶`, 348, 270, { size: 10, color: PAL.inkDim, align: 'center' });
      text(ctx, '캐릭터를 눌러 대표 캐릭터 바꾸기', 150, 44, { size: 10, color: PAL.inkFaint, align: 'center' });
    },
    click(p) {
      if (p.x < 250 && p.y > 40) this.cycle(1);
      else if (p.x >= 262 && p.x < 434 && p.y >= 262 && p.y < 282) this.cycle(p.x < 348 ? -1 : 1);
    },
    key(e) {
      if (e.key === 'ArrowLeft') this.cycle(-1);
      if (e.key === 'ArrowRight') this.cycle(1);
    },
  };
  return scene;
}
