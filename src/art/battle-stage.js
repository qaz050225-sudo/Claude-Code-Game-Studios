// The battle backdrop: the place the dialogue was in, rebuilt as lit planes with a floor the
// fighters stand on (src/art/places.js, the pixelcore method), plus the front plane that
// frames them and a slow camera sway in held whole-pixel steps.
//
//   const stage = createBattleStage(bg);      // bg: {raw, place, time} from the dialogue
//   stage.draw(ctx, t, shakeX, shakeY);  …fighters…  stage.drawFront(ctx, t, shakeX);
import { createStage } from './backgrounds.js';
import { placeOf } from './places.js';

/** Floor line and where fighters stand. */
export const HORIZON = 196;
export const FLOOR_Y = 236;

/** Places a fight can stand in; other indoor places fall back to the street. */
const OUTDOOR = new Set(['street', 'alley', 'market', 'lot', 'tunnel', 'workshop', 'tower', 'gate', 'hq', 'plaza']);

const sway = (t) => Math.round(Math.sin(Math.floor(t * 4) / 4 * 0.35) * 6);

/**
 * @param {{raw?:string, place?:string, time?:string}} bg
 */
export function createBattleStage(bg = {}) {
  const kind = OUTDOOR.has(placeOf(bg)) ? placeOf(bg) : 'street';
  const stage = createStage(bg, { horizon: HORIZON, front: true, kind });
  return {
    time: stage.place.time,
    /** Every plane behind the fighters. */
    draw(ctx, t, shakeX = 0, shakeY = 0) { stage.draw(ctx, t, sway(t) + shakeX, shakeY); },
    /** The nearest plane, after the fighters. */
    drawFront(ctx, t, shakeX = 0) { stage.drawFront(ctx, t, sway(t) + shakeX); },
  };
}
