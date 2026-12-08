// Motion tokens (unslop / taste-skill): one easing curve and a few durations for the whole
// game, so a press, a panel and a reward all move with the same hand. Short for feedback,
// a little longer for things that enter; a number that changes rolls to its exact value.

/** The one easing curve: a quick start that settles (ease-out cubic). k in 0..1. */
export const EASE = (k) => 1 - (1 - k) ** 3;

/** Durations in seconds. */
export const DUR = {
  press: 0.12, // a button answers the finger
  ui: 0.18, // hover, a toast, a small panel
  enter: 0.34, // a card or banner arriving
  roll: 0.9, // a reward counting up
  loop: 3, // one breath of an idle glow (taste-skill: 2.5 to 4 s)
  fadeIn: 0.25, // a scene arriving out of black
  fadeOut: 0.17, // a scene leaving: about 2/3 of the arrival, so a tap feels answered at once
};

/**
 * Eased progress of something that started `delay` seconds after t = 0 and lasts `dur`.
 * @returns {number} 0 before it starts, 1 once it is done
 */
export function tween(t, dur, delay = 0) {
  const k = (t - delay) / dur;
  return k <= 0 ? 0 : k >= 1 ? 1 : EASE(k);
}

/**
 * A whole number counting up from 0 to `value` over `dur` seconds, landing exactly on it.
 * @returns {number}
 */
export function roll(value, t, dur = DUR.roll, delay = 0) {
  const k = tween(t, dur, delay);
  return k >= 1 ? value : Math.round(value * k);
}

/**
 * One shared breath for idle glows: 0..1 over DUR.loop, in held steps (pixel motion never
 * slides). Everything that waits for the player breathes on this one clock, in phase.
 * @returns {number}
 */
export function breath(t, steps = 6) {
  const k = 0.5 - 0.5 * Math.cos(((t % DUR.loop) / DUR.loop) * Math.PI * 2);
  return Math.round(k * steps) / steps;
}
