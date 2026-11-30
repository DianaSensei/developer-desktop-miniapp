/**
 * Character locomotion with acceleration, so walking starts and stops with
 * weight instead of snapping between 0 and full speed. The walk cycle is
 * driven by distance travelled (not time), so feet never slide: half a step
 * of movement always shows half a step of animation, at any speed.
 */

export const MAX_SPEED = 5.4; // tiles / s
export const ACCEL = 44; // tiles / s²  → full speed in ~0.12 s
export const DECEL = 56; // tiles / s²  → stops from full speed in ~0.26 tiles
/** Tiles covered by one full walk cycle (two steps). */
export const STRIDE = 1.15;
/** Below this speed the character shows the idle pose. */
export const IDLE_SPEED = 0.25;

/** New speed after one frame of accelerating toward `target`. */
export function approachSpeed(speed: number, target: number, dt: number): number {
  if (speed < target) return Math.min(target, speed + ACCEL * dt);
  return Math.max(target, speed - DECEL * dt);
}

/**
 * Highest speed from which we can still stop within `remaining` tiles:
 * v² = 2·a·d. Following a path, capping speed by this makes the arrival
 * ease out instead of overshooting or stopping dead.
 */
export function arrivalSpeed(remaining: number): number {
  return Math.sqrt(2 * DECEL * Math.max(0, remaining));
}

/** Advances the walk-cycle phase (0..1) by `distance` tiles moved. */
export function advancePhase(phase: number, distance: number): number {
  const p = phase + distance / STRIDE;
  return p - Math.floor(p);
}

/**
 * When the character stops, finish the step it is in instead of freezing
 * mid-stride: snap the phase toward the nearest "feet together" pose
 * (phase 0 or 0.5).
 */
export function settlePhase(phase: number, dt: number): number {
  const targets = [0, 0.5, 1];
  let nearest = targets[0];
  for (const t of targets) if (Math.abs(t - phase) < Math.abs(nearest - phase)) nearest = t;
  const next = phase + (nearest - phase) * Math.min(1, dt * 14);
  return Math.abs(next - nearest) < 0.002 ? nearest % 1 : next;
}
