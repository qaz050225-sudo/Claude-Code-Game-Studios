// Title: the street at dusk, lit (src/art/places.js), the name, one quiet prompt.
// Unslop: the lamp-lit street is the one bright element; the type is plain and centred,
// one amber rule, sentence case, no glow.
import { PAL } from '../art/palette.js';
import { createStage } from '../art/backgrounds.js';
import { text, rule, measure } from '../engine/draw.js';
import { W, H } from '../engine/screen.js';
import { DUR, tween, breath } from '../engine/motion.js';

/** The title's entrance plays once: the name rises, the line under it, then the prompt. */
const INTRO = { name: 0.2, rule: 0.5, line: 0.62, prompt: 1.1 };

/** Creates the title scene. */
export function titleScene() {
  return {
    buttons: [],
    draw(ctx, t) {
      if (!this.stage) this.stage = createStage({ raw: '카멜롯 거리 · 해 질 녘', time: 'dusk' });
      // the camera drifts a px every few seconds, held, so the street feels alive
      this.stage.draw(ctx, t, Math.round(Math.sin(Math.floor(t / 2) * 0.6) * 4), 0);
      // a dithered dark band behind the name, so the type sits on calm space
      for (let y = 70; y < 210; y += 2) {
        const a = 0.62 - Math.abs(y - 140) / 140 * 0.62;
        ctx.fillStyle = `rgba(5,5,7,${a.toFixed(3)})`;
        ctx.fillRect(0, y, W, 2);
      }
      if (this.t0 == null) this.t0 = t;
      const et = t - this.t0;
      const rise = (d, len = DUR.enter) => { const k = tween(et, len, d); return { a: k, dy: Math.round((1 - k) * 12) }; };
      const n = rise(INTRO.name, DUR.enter * 2); const l = rise(INTRO.line);
      text(ctx, '카멜롯', W / 2, 104 + n.dy, { size: 48, bold: true, color: PAL.ink, align: 'center', alpha: n.a });
      ctx.save(); ctx.globalAlpha = tween(et, DUR.enter, INTRO.rule); rule(ctx, W / 2 - 12, 166, 24, PAL.amber); ctx.restore();
      text(ctx, '황혼이 끝나지 않는 도시', W / 2, 178 + l.dy, { size: 12, color: PAL.inkDim, align: 'center', alpha: l.a });
      // the prompt fades in once, then breathes slowly in held steps (DUR.loop), never blinks
      const pin = tween(et, DUR.enter, INTRO.prompt);
      const pa = pin * (1 - 0.25 * breath(et));
      if (pa > 0) {
        // the one call to action sits on its own plate: raw grey on brick read at ~1.3:1 (taste atlas CTRST-SIMULTANEOUS)
        const pw = measure(ctx, '눌러서 시작', 12) + 24;
        ctx.globalAlpha = pin * 0.8; ctx.fillStyle = PAL.scrim; ctx.fillRect(Math.round(W / 2 - pw / 2), 276, Math.round(pw), 22); ctx.globalAlpha = 1;
        text(ctx, '눌러서 시작', W / 2, 281, { size: 12, color: PAL.ink, align: 'center', alpha: pa });
      }
      text(ctx, '프로토타입', W - 12, H - 18, { size: 10, color: PAL.inkFaint, align: 'right', shadow: false });
    },
    click() { this.director.go('lobby'); },
    key(e) { if (e.key === 'Enter' || e.key === ' ') this.director.go('lobby'); },
  };
}
