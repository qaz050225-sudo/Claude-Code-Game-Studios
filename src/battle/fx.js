// Battle effects, drawn with pixelfx (src/vendor/pixelfx, MIT, Patch and Hugo Duprez).
// Effects are simulated on their own 640×360 pixel frame (one art pixel per logical pixel),
// composited to a transparent canvas and drawn over the battle with crisp scaling.
//
//   const fx = createBattleFx();
//   fx.spawn('heal', x, footY);   fx.update(dt);   fx.draw(ctx);
import { createFrame, clearFrame, createFx, composite } from '../vendor/pixelfx/core/index.js';
import * as bluntHit from '../vendor/pixelfx/fx/impacts/blunt-hit.js';
import * as hitSpark from '../vendor/pixelfx/fx/impacts/hit-spark.js';
import * as critHit from '../vendor/pixelfx/fx/impacts/crit-hit.js';
import * as shieldBlock from '../vendor/pixelfx/fx/impacts/shield-block.js';
import * as blessing from '../vendor/pixelfx/fx/holy/blessing.js';
import * as divineShield from '../vendor/pixelfx/fx/holy/divine-shield.js';
import * as sunburst from '../vendor/pixelfx/fx/holy/sunburst.js';
import * as hexSigil from '../vendor/pixelfx/fx/shadow/hex-sigil.js';
import * as soulDrain from '../vendor/pixelfx/fx/shadow/soul-drain.js';
import * as burning from '../vendor/pixelfx/fx/status/burning.js';
import * as stunned from '../vendor/pixelfx/fx/status/stunned.js';
import * as poof from '../vendor/pixelfx/fx/spawn/poof.js';
import * as manaBurst from '../vendor/pixelfx/fx/arcane/mana-burst.js';
import * as collectBurst from '../vendor/pixelfx/fx/pickups/collect-burst.js';
import { W_MAX as W, H } from '../engine/screen.js';

const BLOOD = ['#12060a', '#3a0c12', '#6e141c', '#a8222a', '#d84a3c', '#f2907a', '#ffe0d0'];
const AMBER = ['#140c06', '#3a2410', '#6e4618', '#b07028', '#e8b46a', '#ffe0a0', '#fffbe8'];

/**
 * What each battle moment plays. `hold`: seconds before a looping effect is told to fade.
 * `dy`: where it sits relative to the given point (feet), as a share of the body height.
 */
export const FX_KINDS = {
  hit: { mod: bluntHit, dy: -0.45 },
  spark: { mod: hitSpark, dy: -0.5 },
  crit: { mod: critHit, dy: -0.45 },
  block: { mod: shieldBlock, dy: -0.35 },
  heal: { mod: blessing, hold: 1.1 },
  guard: { mod: divineShield, dy: -0.25, hold: 0.9 },
  buff: { mod: sunburst, dy: -0.6, hold: 0.7, opts: { palette: AMBER, rays: 6 } },
  debuff: { mod: hexSigil, dy: 0, hold: 1.2 },
  bleed: { mod: hexSigil, dy: 0, hold: 1.0, opts: { palette: BLOOD } },
  burn: { mod: burning, dy: -0.1, hold: 1.2 },
  stun: { mod: stunned, dy: -0.95, hold: 1.4 },
  fear: { mod: soulDrain, dy: -0.6, hold: 1.0 },
  kill: { mod: poof, dy: -0.1 },
  ult: { mod: manaBurst, dy: -0.2, opts: { palette: AMBER } },
  draw: { mod: collectBurst, dy: 0, opts: { palette: AMBER } },
};

/** Which effect a status shows when it lands. */
export const STATUS_FX = {
  bleed: 'bleed', burn: 'burn', stun: 'stun', fear: 'fear', weak: 'debuff', vulnerable: 'debuff', erosion: 'debuff',
  guard: 'guard', strength: 'buff', focus: 'buff', regen: 'heal', calm: 'buff', haste: 'buff', sunlight: 'buff',
};

/**
 * Creates the effect layer.
 * @param {number} [cap] most effects alive at once (the oldest goes first)
 */
export function createBattleFx(cap = 14) {
  const frame = createFrame(W, H);
  const img = new ImageData(W, H);
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  let live = [];
  let seed = 1;

  return {
    /** Shake amount the effects ask for (decays). */
    get count() { return live.length; },

    /**
     * Starts an effect.
     * @param {keyof FX_KINDS} kind
     * @param {number} x logical px
     * @param {number} foot logical px (feet of whoever it lands on)
     * @param {{height?:number, flip?:boolean}} [o] body height for placement
     */
    spawn(kind, x, foot, o = {}) {
      const k = FX_KINDS[kind];
      if (!k) return;
      const y = Math.round(foot + (k.dy || 0) * (o.height || 120));
      const fx = createFx(k.mod, { x: Math.round(x), y, seed: seed++, flip: !!o.flip, ...(k.opts || {}) });
      live.push({ fx, hold: k.hold ?? Infinity, age: 0 });
      if (live.length > cap) live.shift();
    },

    update(dt) {
      for (const e of live) {
        e.fx.update(dt);
        e.age += dt;
        if (e.age > e.hold) e.fx.stop();
      }
      live = live.filter((e) => !e.fx.done());
    },

    /** Draws every live effect over the scene. */
    draw(ctx) {
      if (!live.length) return;
      clearFrame(frame);
      for (const e of live) e.fx.draw(frame);
      composite(frame, img.data, null);
      g.putImageData(img, 0, 0);
      ctx.drawImage(canvas, 0, 0);
    },

    clear() { live = []; },
  };
}
