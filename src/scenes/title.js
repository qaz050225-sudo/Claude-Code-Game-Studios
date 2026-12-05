// Title screen: the city skyline, the name, and "click to start".
import { PAL } from '../art/palette.js';
import { drawBackground } from '../art/backgrounds.js';
import { text } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';

/** Creates the title scene. */
export function titleScene() {
  return {
    buttons: [],
    draw(ctx, t) {
      drawBackground(ctx, { place: '카멜롯 거리', time: 'dusk' }, t);
      ctx.fillStyle = 'rgba(5,5,7,0.55)';
      ctx.fillRect(0, 0, W, H);
      text(ctx, 'CAMELOT', W / 2, 108, { size: 48, bold: true, color: PAL.amber, align: 'center' });
      ctx.fillStyle = PAL.blood;
      ctx.fillRect(W / 2 - 120, 166, 240, 2);
      text(ctx, '카멜롯 · 범죄자의 도시', W / 2, 178, { size: 14, color: PAL.ink, align: 'center' });
      if (Math.floor(t * 1.6) % 2 === 0) text(ctx, '클릭하여 시작', W / 2, 262, { color: PAL.inkDim, align: 'center' });
      text(ctx, '0막 프로토타입 · 1~3단계', W - 10, H - 18, { size: 10, color: PAL.inkFaint, align: 'right' });
    },
    click() { this.director.go('lobby'); },
    key(e) { if (e.key === 'Enter' || e.key === ' ') this.director.go('lobby'); },
  };
}
