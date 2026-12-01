/**
 * The auto-farm machine ("Máy trồng gặt"): built on a plot you rent or own. Switched on, and given seeds
 * (and fertilizer), it tills, plants, waits and harvests that plot by itself, for no stamina, one job every
 * `STEP_MS` of real time. It plants only while it has seeds; when the seeds are gone it finishes the crops
 * in the ground and then stops by itself.
 */
import type { Content } from './content';
import { canPlantNow, forEachTile, plotAt, seedKey, type ActResult, type Action, type VillageEvent, type VillageState } from './village';

export interface AutoFarm {
  on: boolean;
  /** The crop it plants (null: none chosen). */
  seed: string | null;
  /** Seeds and fertilizer loaded into the machine. */
  seeds: number;
  fert: number;
  /** Real ms accumulated towards the next job. */
  ms: number;
}

export type AutoFarmAction =
  | { kind: 'autoSeed'; id: string; crop: string | null }
  /** Moves seeds or fertilizer between the bag and the machine (negative: take back). */
  | { kind: 'autoLoad'; id: string; what: 'seed' | 'fert'; qty: number }
  | { kind: 'autoPower'; id: string; on: boolean };

export const STEP_MS = 1500;
const MAX_JOBS = 400;
export const emptyAutoFarm = (): AutoFarm => ({ on: false, seed: null, seeds: 0, fert: 0, ms: 0 });

const machineOf = (s: VillageState, id: string, content: Content) => s.structures.find((st) => st.id === id && content.building.buildables[st.kind]?.inPlot);
const give = (s: VillageState, k: string, n: number) => {
  s.items[k] = (s.items[k] ?? 0) + n;
  if (s.items[k] <= 0) delete s.items[k];
};

/** The plot a machine stands on, if it is yours to farm. */
export function machinePlot(s: VillageState, id: string, content: Content) {
  const m = machineOf(s, id, content);
  const plot = m && plotAt(s, m.x, m.y);
  return m && plot && plot.tenure !== 'none' ? { m, plot } : null;
}

/** Counts of ripe, growing and empty tiles on a plot (the machine's own tile excluded). */
export function plotCounts(s: VillageState, id: string, content: Content): { ripe: number; growing: number; empty: number } {
  const at = machinePlot(s, id, content);
  const out = { ripe: 0, growing: 0, empty: 0 };
  if (!at) return out;
  forEachTile(s, (tile, x, y, plot) => {
    if (plot.id !== at.plot.id || (x === at.m.x && y === at.m.y)) return;
    if (tile.crop) tile.crop.growth >= 1 ? out.ripe++ : out.growing++;
    else out.empty++;
  });
  return out;
}

/** Player actions on a machine. Returns a reason when refused. */
export function autoFarmAct(s: VillageState, action: AutoFarmAction, content: Content): string | null {
  const m = machineOf(s, action.id, content);
  if (!m) return 'Không có máy này.';
  s.autoFarm = { ...(s.autoFarm ?? {}) };
  const st = { ...(s.autoFarm[m.id] ?? emptyAutoFarm()) };
  s.autoFarm[m.id] = st;
  const fertKey = content.shopRules.fertilizer.item;
  switch (action.kind) {
    case 'autoSeed': {
      if (action.crop !== null && !content.cropById.has(action.crop)) return 'Không có loại hạt này.';
      if (st.seed && st.seeds > 0) give(s, seedKey(st.seed), st.seeds); // switching crop: the old seeds come back
      st.seed = action.crop;
      st.seeds = 0;
      return null;
    }
    case 'autoLoad': {
      const q = Math.trunc(action.qty);
      if (!q) return null;
      if (action.what === 'seed') {
        if (!st.seed) return 'Chọn loại hạt trước.';
        const key = seedKey(st.seed);
        const n = q > 0 ? Math.min(q, s.items[key] ?? 0) : -Math.min(-q, st.seeds);
        if (n === 0) return q > 0 ? 'Túi không có hạt này.' : 'Máy hết hạt để lấy lại.';
        give(s, key, -n);
        st.seeds += n;
      } else {
        const n = q > 0 ? Math.min(q, s.items[fertKey] ?? 0) : -Math.min(-q, st.fert);
        if (n === 0) return q > 0 ? 'Túi không có phân bón.' : 'Máy hết phân để lấy lại.';
        give(s, fertKey, -n);
        st.fert += n;
      }
      return null;
    }
    case 'autoPower': {
      if (action.on) {
        if (!machinePlot(s, m.id, content)) return 'Máy phải đặt trong mảnh đất bạn thuê hoặc mua.';
        if (!st.seed) return 'Chọn loại hạt cho máy.';
        if (st.seeds < 1 && plotCounts(s, m.id, content).growing + plotCounts(s, m.id, content).ripe === 0) return 'Nạp hạt giống vào máy trước.';
      }
      st.on = action.on;
      st.ms = 0;
      return null;
    }
  }
}

/** Runs every switched-on machine for `realMs`. `run` performs a tile action for free (no stamina). */
export function advanceAutoFarm(s: VillageState, realMs: number, content: Content, events: VillageEvent[], run: (s: VillageState, a: Action) => ActResult): void {
  if (!s.autoFarm) return;
  const fertKey = content.shopRules.fertilizer.item;
  for (const id of Object.keys(s.autoFarm)) {
    let st = s.autoFarm[id];
    if (!st?.on) continue;
    const at = machinePlot(s, id, content);
    if (!at) continue;
    st.ms = Math.min(st.ms + realMs, STEP_MS * MAX_JOBS);
    const free = (a: Action): boolean => {
      const keep = s.stamina;
      s.stamina = content.rules.stamina.max;
      const r = run(s, a);
      if (r.ok) {
        Object.assign(s, r.state);
        events.push(...r.events);
      }
      s.stamina = keep;
      return r.ok;
    };
    while (st.ms >= STEP_MS) {
      st.ms -= STEP_MS;
      // 1. Harvest what is ripe. 2. Plant an empty tile while seeds last. 3. Nothing left and no seeds: stop.
      let target: { x: number; y: number; kind: 'harvest' | 'plant' } | null = null;
      let growing = 0;
      forEachTile(s, (tile, x, y, plot) => {
        if (plot.id !== at.plot.id || (x === at.m.x && y === at.m.y)) return;
        if (tile.crop) {
          if (tile.crop.growth >= 1) target ??= { x, y, kind: 'harvest' };
          else growing++;
        }
      });
      const def = st.seed ? content.cropById.get(st.seed) : undefined;
      if (!target && st.seeds > 0 && def && canPlantNow(s, def, content) && !at.plot.locked) {
        forEachTile(s, (tile, x, y, plot) => {
          if (plot.id === at.plot.id && !(x === at.m.x && y === at.m.y) && !tile.crop) target ??= { x, y, kind: 'plant' };
        });
      }
      if (!target) {
        if (growing === 0 && st.seeds < 1) {
          st.on = false;
          events.push({ type: 'autoFarmStopped', id });
        }
        break;
      }
      const t = target as { x: number; y: number; kind: 'harvest' | 'plant' };
      if (t.kind === 'harvest') free({ kind: 'harvest', x: t.x, y: t.y });
      else if (st.seed) {
        const key = seedKey(st.seed);
        free({ kind: 'till', x: t.x, y: t.y }); // already tilled: refused, harmless
        s.items[key] = (s.items[key] ?? 0) + 1;
        if (free({ kind: 'plant', x: t.x, y: t.y, crop: st.seed })) {
          st = s.autoFarm![id];
          st.seeds -= 1;
          if (st.fert > 0) {
            s.items[fertKey] = (s.items[fertKey] ?? 0) + 1;
            if (free({ kind: 'fertilize', x: t.x, y: t.y })) s.autoFarm![id].fert -= 1;
            else give(s, fertKey, -1);
          }
        } else {
          give(s, key, -1); // refused: take the borrowed seed back
          st = s.autoFarm![id];
          st.on = false; // something is wrong with this tile or crop: stop rather than loop
          break;
        }
      }
      st = s.autoFarm![id];
    }
  }
}
