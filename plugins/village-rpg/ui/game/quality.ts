/**
 * Adaptive render resolution. The frame budget at 60 fps is 16.7 ms; when the
 * time we spend per frame (update + draw) stays over budget, drop the internal
 * resolution one step (fewer pixels to fill); when it stays well under, step
 * back up. The canvas is always CSS-sized, so lower steps look slightly softer
 * instead of stuttering.
 */

export interface QualityState {
  level: number;
  /** Exponential moving averages: our JS work per frame, and time between frames (ms). */
  avgMs: number;
  avgInterval: number;
  /** Seconds the average has been over / under the thresholds. */
  overFor: number;
  underFor: number;
  /** Most expensive level that proved too slow (-1: none). Not retried quickly. */
  ceiling: number;
  /**
   * Set after a step down that was triggered by dropped frames: the interval
   * before it, and seconds since. If the lower resolution did not make frames
   * arrive faster, the bottleneck is elsewhere (compositor, other tabs, a
   * 50 Hz display) and costing the player sharpness buys nothing — so we
   * step back up and stop reacting to frame intervals.
   */
  probe: { before: number; for: number } | null;
  intervalUseless: boolean;
}

export const DOWN_MS = 10; // leaves headroom for the browser's own compositing work
export const UP_MS = 4;
/**
 * Canvas drawing is partly deferred (rasterized after our code returns), so
 * work time alone can look healthy while frames are being dropped. A frame
 * interval this long means we are missing vsyncs at 60 Hz.
 */
export const DROP_INTERVAL_MS = 18; // perfect 60 Hz is 16.7; 18 ≈ 1 frame in 10 missed
const DOWN_AFTER = 0.75; // seconds over budget before stepping down
const DOWN_AFTER_SEVERE = 0.3; // ...when frames take over twice the drop threshold (< ~28 fps)
const UP_AFTER = 6; // seconds well under budget before stepping up
const RETRY_AFTER = 30; // seconds before retrying a level that was too slow
const PROBE_SECONDS = 2; // how long to watch a frame-drop downgrade before judging it

/**
 * Player setting. 'sharp' (default): always the screen's own pixel ratio, never
 * lowered. 'auto': steps down only when our own drawing work is too slow (frame
 * intervals are not trusted: webviews and busy hosts drop vsyncs for reasons a
 * lower resolution does not fix, which made the game blur at 0.2 ms/frame).
 * 'fast': 1x, for weak machines.
 */
export type RenderQuality = 'pixel' | 'sharp' | 'auto' | 'fast';
export const RENDER_QUALITIES: { id: RenderQuality; name: string }[] = [
  { id: 'pixel', name: 'Pixel' },
  { id: 'sharp', name: 'Sắc nét' },
  { id: 'auto', name: 'Tự động' },
  { id: 'fast', name: 'Nhẹ máy' },
];

/** Internal render scale of the pixel style: one drawn pixel per CSS pixel, enlarged without smoothing on high-density screens (a quarter of the pixels of the 'sharp' style at 2x, but a clear, steady grid). Was 0.5, which was blurry. */
export const PIXEL_SCALE = 1;

/** The native scale (screen pixel ratio, 1–2). */
export const nativeScale = (dpr: number) => Math.min(2, Math.max(1, dpr));

/** Render scales from best to cheapest, capped by the screen's pixel ratio. */
export function qualityScales(dpr: number): number[] {
  const best = Math.min(2, Math.max(1, dpr));
  return [...new Set([best, Math.min(best, 1.5), 1, 0.75])];
}

export function initialQuality(trustIntervals = false): QualityState {
  return { level: 0, avgMs: 0, avgInterval: 0, overFor: 0, underFor: 0, ceiling: -1, probe: null, intervalUseless: !trustIntervals };
}

/** Pure: feeds one frame's work time, returns the next state. */
export function stepQuality(q: QualityState, workMs: number, intervalMs: number, levels: number): QualityState {
  const dt = intervalMs / 1000;
  const k = Math.min(1, dt * 4);
  const avgMs = q.avgMs === 0 ? workMs : q.avgMs + (workMs - q.avgMs) * k;
  const avgInterval = q.avgInterval === 0 ? intervalMs : q.avgInterval + (intervalMs - q.avgInterval) * k;
  let { level, ceiling, probe, intervalUseless } = q;
  const workSlow = avgMs > DOWN_MS;
  const dropping = !intervalUseless && avgInterval > DROP_INTERVAL_MS;
  const fast = avgMs < UP_MS && (intervalUseless || avgInterval < DROP_INTERVAL_MS - 1);
  let overFor = workSlow || dropping ? q.overFor + dt : 0;
  let underFor = fast ? q.underFor + dt : 0;

  if (probe) {
    probe = { ...probe, for: probe.for + dt };
    if (probe.for >= PROBE_SECONDS) {
      if (avgInterval > probe.before * 0.9 && level > 0) {
        // No real gain: undo, and judge by work time only from now on.
        level -= 1;
        ceiling = Math.min(ceiling, level - 1);
        intervalUseless = true;
      }
      probe = null;
      overFor = 0;
      underFor = 0;
    }
    return { level, avgMs, avgInterval, overFor, underFor, ceiling, probe, intervalUseless };
  }

  const severe = !intervalUseless && avgInterval > DROP_INTERVAL_MS * 2;
  if (overFor >= (severe ? DOWN_AFTER_SEVERE : DOWN_AFTER) && level < levels - 1) {
    ceiling = Math.max(ceiling, level);
    if (!workSlow) probe = { before: avgInterval, for: 0 };
    level += 1;
    overFor = 0;
    underFor = 0;
  } else if (level > 0 && ((underFor >= UP_AFTER && level - 1 > ceiling) || underFor >= RETRY_AFTER)) {
    level -= 1;
    if (level <= ceiling) ceiling = level - 1;
    underFor = 0;
  }
  return { level, avgMs, avgInterval, overFor, underFor, ceiling, probe, intervalUseless };
}
