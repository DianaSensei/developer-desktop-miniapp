/**
 * Test tuning: run the world faster, or shorten specific waits, without
 * touching the content files. For playtesting only; every value is 1 in a
 * normal game.
 *
 *  - timeScale: game time passes this many times faster (clock, days,
 *    growth, workshops, regrowth, stamina — everything that follows time).
 *  - grow / craft / regen: divide one kind of wait only (crop growth,
 *    workshop jobs, tree/rock regrowth), leaving the clock alone.
 *
 * The wait scales are applied to the shared content in place (originals are
 * kept), so every screen that shows minutes shows the tuned ones.
 */
import type { Content } from './content';

export interface Tuning {
  timeScale: number;
  grow: number;
  craft: number;
  regen: number;
}

export const DEFAULT_TUNING: Tuning = { timeScale: 1, grow: 1, craft: 1, regen: 1 };
export const TIME_SCALES = [1, 2, 5, 10, 30, 60];
export const WAIT_SCALES = [1, 2, 5, 10, 30];

const originals = new WeakMap<Content, { crops: [number, number | undefined][]; recipes: number[]; regen: Record<string, number> }>();

export function isTuned(t: Tuning): boolean {
  return t.timeScale !== 1 || t.grow !== 1 || t.craft !== 1 || t.regen !== 1;
}

/** Sets the content's wait times to base / scale (idempotent; scale 1 restores them). */
export function applyWaitScales(content: Content, t: Pick<Tuning, 'grow' | 'craft' | 'regen'>): void {
  let base = originals.get(content);
  if (!base) {
    base = {
      crops: content.crops.map((c) => [c.growMinutes, c.regrowMinutes]),
      recipes: content.recipes.map((r) => r.minutes),
      regen: Object.fromEntries(Object.entries(content.nodeTypes).map(([k, n]) => [k, n.regenMinutes])),
    };
    originals.set(content, base);
  }
  content.crops.forEach((c, i) => {
    c.growMinutes = base!.crops[i][0] / t.grow;
    if (base!.crops[i][1] !== undefined) c.regrowMinutes = base!.crops[i][1]! / t.grow;
  });
  content.recipes.forEach((r, i) => (r.minutes = base!.recipes[i] / t.craft));
  for (const [k, n] of Object.entries(content.nodeTypes)) n.regenMinutes = base.regen[k] / t.regen;
}

export function parseTuning(raw: unknown): Tuning {
  const r = (raw ?? {}) as Partial<Tuning>;
  const ok = (v: unknown, allowed: number[]) => (typeof v === 'number' && allowed.includes(v) ? v : 1);
  return { timeScale: ok(r.timeScale, TIME_SCALES), grow: ok(r.grow, WAIT_SCALES), craft: ok(r.craft, WAIT_SCALES), regen: ok(r.regen, WAIT_SCALES) };
}
