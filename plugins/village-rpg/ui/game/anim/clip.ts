/**
 * Animation clips: an ordered list of frames, each with its own duration
 * (Aseprite stores per-frame durations, so a "hold" frame can last longer),
 * plus a playback direction. `frameAt` is pure so playback is easy to test
 * and never accumulates drift: the frame is a function of elapsed time.
 */

export type Direction = 'forward' | 'reverse' | 'pingpong' | 'pingpong_reverse';

export interface ClipFrame<F> {
  frame: F;
  /** Seconds. */
  duration: number;
}

export interface Clip<F> {
  name: string;
  frames: ClipFrame<F>[];
  direction: Direction;
  /** false = stop on the last frame (one-shot). */
  loop: boolean;
}

/** Sequence of frame indexes one full cycle plays, honouring direction. */
export function playOrder(count: number, direction: Direction): number[] {
  const fwd = Array.from({ length: count }, (_, i) => i);
  const rev = [...fwd].reverse();
  switch (direction) {
    case 'forward':
      return fwd;
    case 'reverse':
      return rev;
    case 'pingpong':
      // 0 1 2 3 2 1 — endpoints are not repeated.
      return count < 2 ? fwd : [...fwd, ...rev.slice(1, -1)];
    case 'pingpong_reverse':
      return count < 2 ? fwd : [...rev, ...fwd.slice(1, -1)];
  }
}

export function cycleDuration<F>(clip: Clip<F>): number {
  return playOrder(clip.frames.length, clip.direction).reduce((s, i) => s + clip.frames[i].duration, 0);
}

/** Index into `clip.frames` shown at `time` seconds after the clip started. */
export function frameIndexAt<F>(clip: Clip<F>, time: number): number {
  const order = playOrder(clip.frames.length, clip.direction);
  const total = cycleDuration(clip);
  if (total <= 0 || order.length === 0) return 0;
  let t: number;
  if (clip.loop) {
    t = ((time % total) + total) % total;
  } else {
    if (time >= total) return order[order.length - 1];
    t = Math.max(0, time);
  }
  for (const i of order) {
    if (t < clip.frames[i].duration) return i;
    t -= clip.frames[i].duration;
  }
  return order[order.length - 1];
}

export function frameAt<F>(clip: Clip<F>, time: number): F {
  return clip.frames[frameIndexAt(clip, time)].frame;
}

/** Evenly timed clip, for procedurally generated frames. */
export function uniformClip<F>(name: string, frames: F[], fps: number, loop = true): Clip<F> {
  return { name, direction: 'forward', loop, frames: frames.map((frame) => ({ frame, duration: 1 / fps })) };
}
