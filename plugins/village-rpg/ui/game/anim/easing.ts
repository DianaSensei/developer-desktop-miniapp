/**
 * Easing curves (t in 0..1 → 0..1) and a tiny tween list. Everything that
 * moves on its own in the game (pickups, rings, popups, floating text) runs
 * through these, so motion accelerates and settles instead of starting and
 * stopping dead.
 */

export type Ease = (t: number) => number;

const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);

export const linear: Ease = (t) => clamp01(t);
export const easeInQuad: Ease = (t) => clamp01(t) ** 2;
export const easeOutQuad: Ease = (t) => 1 - (1 - clamp01(t)) ** 2;
export const easeOutCubic: Ease = (t) => 1 - (1 - clamp01(t)) ** 3;
export const easeInOutCubic: Ease = (t) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
};
/** Overshoots slightly past 1, then settles: "pop" for things appearing. */
export const easeOutBack: Ease = (t) => {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2;
};
/** Damped spring settle, for scale bounces. */
export const easeOutElastic: Ease = (t) => {
  const x = clamp01(t);
  if (x === 0 || x === 1) return x;
  return 2 ** (-10 * x) * Math.sin((x * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
};

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Frame-rate independent exponential smoothing: move `current` toward
 * `target` so that after 1/rate seconds ~63% of the gap is closed, whatever
 * the frame time.
 */
export function damp(current: number, target: number, rate: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-rate * dt));
}

export interface Tween<T> {
  /** Seconds since start. */
  t: number;
  duration: number;
  data: T;
}

/** Advances every tween by dt and drops finished ones, in place. */
export function advanceTweens<T>(list: Tween<T>[], dt: number): void {
  let w = 0;
  for (let i = 0; i < list.length; i++) {
    const tw = list[i];
    tw.t += dt;
    if (tw.t < tw.duration) list[w++] = tw;
  }
  list.length = w;
}

/** Progress 0..1 of a tween. */
export const progress = (tw: Tween<unknown>) => clamp01(tw.t / tw.duration);
