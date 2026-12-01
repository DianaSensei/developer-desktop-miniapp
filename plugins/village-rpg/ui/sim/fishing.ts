/**
 * Fishing. The pond is a shared node: its stock is the fish left, regrowing
 * like trees and rocks. Two ways to fish:
 *
 *  - by hand: the client plays out the bite / reel timing and tells the
 *    engine whether the catch was perfect. Costs stamina; best odds.
 *  - a hung rod (auto): catches on a timer into a small basket, also while
 *    the game is closed, no stamina, worse odds for rare fish.
 *
 * The fishing level decides which species can be caught (minLevel), how
 * likely rare ones are, and how fast a hung rod catches.
 */
import { timeOf } from './clock';
import type { Content, FishDef } from './content';
import { hash01 } from './weather';
import { nodeAt, type VillageEvent, type VillageState } from './village';

export type FishMode = 'auto' | 'manual' | 'perfect';

export type FishAction =
  | { kind: 'fish'; pond: string; perfect?: boolean }
  | { kind: 'autoFishStart'; pond: string }
  | { kind: 'autoFishCollect' }
  | { kind: 'autoFishStop' };

export interface AutoFishState {
  pond: string;
  /** Fish waiting in the basket. */
  basket: Record<string, number>;
  /** Real ms towards the next catch. */
  progressMs: number;
  /** Catches so far (varies the deterministic roll). */
  catches: number;
}

const inHours = (f: FishDef, hour: number) => {
  if (!f.hours) return true;
  const [a, b] = f.hours;
  return a <= b ? hour >= a && hour < b : hour >= a || hour < b;
};

/** Species that bite now for this fishing level and way of fishing, with their weights. */
/** The area a pond lies in: its region id, or 'village'. Ponds are 'pond-1' (the village) and 'pond-N' for the Nth rectangle of world.json (N from 2). */
export function pondRegion(content: Content, pondId: string): string {
  const n = Number(/^pond-(\d+)$/.exec(pondId)?.[1] ?? 1);
  const rect = n >= 2 ? content.world.ponds[n - 2] : undefined;
  if (!rect) return 'village';
  const cx = rect[0] + rect[2] / 2;
  const cy = rect[1] + rect[3] / 2;
  return content.world.regions.find((r) => cx >= r.area[0] && cx <= r.area[2] && cy >= r.area[1] && cy <= r.area[3])?.id ?? 'village';
}

export function biteTable(s: VillageState, content: Content, level: number, mode: FishMode | boolean, pondId?: string): { item: string; weight: number }[] {
  const m: FishMode = mode === true ? 'perfect' : mode === false ? 'manual' : mode;
  const t = timeOf(s.gameMs, content.rules);
  const fr = content.fishing;
  const region = pondId ? pondRegion(content, pondId) : 'village';
  const byWay = m === 'auto' ? fr.auto.rareFactor : 1 + fr.manualRareBonus + (m === 'perfect' ? fr.perfectRareBonus : 0);
  const rareMul = (1 + fr.rareBonusPerLevel * (level - 1)) * byWay;
  return fr.species
    .filter((f) => level >= f.minLevel && f.seasons.includes(t.season) && inHours(f, t.hour) && (!f.regions || !pondId || f.regions.includes(region)))
    .map((f) => ({ item: f.item, weight: f.weight * (f.rare ? rareMul : 1) }));
}

/** Rolls a species (deterministic per world seed and `salt`). */
export function rollFish(s: VillageState, content: Content, level: number, mode: FishMode | boolean, salt = s.actions, pondId?: string): string | null {
  const table = biteTable(s, content, level, mode, pondId);
  const total = table.reduce((a, f) => a + f.weight, 0);
  if (!total) return null;
  let r = hash01(s.seed, salt, 13) * total;
  for (const f of table) {
    r -= f.weight;
    if (r < 0) return f.item;
  }
  return table[table.length - 1].item;
}

/** Real ms between catches of a hung rod at this fishing level. */
export function autoInterval(level: number, content: Content): number {
  const a = content.fishing.auto;
  return (a.everyMinutes * 60_000) / (1 + a.levelSpeedup * (level - 1));
}

export const basketCount = (a: AutoFishState) => Object.values(a.basket).reduce((x, n) => x + n, 0);

/**
 * Runs a hung rod for `ms` of real time: one catch per interval while the
 * basket has room and the pond has fish. `level` is read once per call.
 */
export function advanceAutoFish(s: VillageState, ms: number, content: Content, level: number, events: VillageEvent[]): void {
  const a = s.autoFish;
  if (!a) return;
  let pond = nodeAt(s.nodes, a.pond, content);
  if (!pond) return;
  if (!s.nodes[a.pond]) pond = s.nodes[a.pond] = { ...pond }; // from here on it differs from the default
  const every = autoInterval(level, content);
  a.progressMs += ms;
  while (a.progressMs >= every) {
    if (basketCount(a) >= content.fishing.auto.basket || pond.stock < 1) {
      a.progressMs = Math.min(a.progressMs, every); // waits, ready to catch as soon as there is room / fish
      return;
    }
    a.progressMs -= every;
    // A net hauls in one to netSize fish at once, as many as the basket and the pond allow.
    const haul = 1 + Math.floor(hash01(s.seed, 2_000_000 + a.catches, 17) * (content.fishing.auto.netSize ?? 1));
    for (let i = 0; i < haul && basketCount(a) < content.fishing.auto.basket && pond.stock >= 1; i++) {
      const item = rollFish(s, content, level, 'auto', 1_000_000 + a.catches * 7 + i, a.pond);
      if (!item) continue;
      pond.stock -= 1;
      if (pond.stock === 0) pond.exhausted = true;
      a.basket[item] = (a.basket[item] ?? 0) + 1;
      events.push({ type: 'caught', pond: a.pond, item, perfect: false, auto: true });
    }
    a.catches += 1;
  }
}
