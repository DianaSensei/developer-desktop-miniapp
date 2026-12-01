/**
 * Incidents (storm, frost, pests, drought, fire, heat wave, cold snap): rolled per day from the world
 * seed, so tomorrow's is known today. Preparing for them uses what you make (tarps, straw, pesticide,
 * wells, scarecrows) and what you carry; repairing uses materials and gold.
 */
import hazardsJson from '../content/hazards.json';
import type { Content } from './content';
import { dayIndexOf } from './clock';
import type { VillageEvent, VillageState } from './village';
import { forEachTile } from './village';
import { hash01, weatherFor, type Sky } from './weather';

export interface HazardDef {
  id: string;
  name: string;
  icon: string;
  seasons: number[];
  chance: number;
  /** Needs this weather: a sky, or 'storm' / 'blizzard'. */
  sky?: Sky | 'storm' | 'blizzard';
  /** Structures within this many tiles of a lightning rod are safe. */
  rodRadius?: number;
  crops?: number;
  structures?: number;
  protect?: { item: string; per: number };
  scarecrow?: boolean;
  wellRadius?: number;
  dry?: boolean;
  temp?: number;
  ash?: number;
  text: string;
}
export const HAZARDS = (hazardsJson as unknown as { hazards: HazardDef[] }).hazards;
export const hazardById = (id: string): HazardDef | undefined => HAZARDS.find((h) => h.id === id);

const hashStr = (s: string) => {
  let h = 5;
  for (const c of s) h = (h * 33 + c.charCodeAt(0)) | 0;
  return h;
};

/** The season (0–3) of game day `dayIndex`. */
const seasonOf = (dayIndex: number, content: Content): number => Math.floor(dayIndex / content.rules.time.daysPerSeason) % content.rules.time.seasonNames.length;

/** The incident on game day `dayIndex` (0-based), or null. */
export function hazardOn(seed: number, dayIndex: number, content: Content): HazardDef | null {
  const season = seasonOf(dayIndex, content);
  const w = weatherFor(seed, dayIndex, season, content.rules);
  const sky = w.severe ?? w.sky;
  for (const h of HAZARDS) {
    if (!h.seasons.includes(season) || (h.sky && h.sky !== sky)) continue;
    if (hash01(seed, dayIndex, hashStr(h.id), 91) < h.chance) return h;
  }
  return null;
}

export const hazardToday = (s: VillageState, content: Content): HazardDef | null => hazardOn(s.seed, dayIndexOf(s.gameMs, content.rules), content);
export const hazardTomorrow = (s: VillageState, content: Content): HazardDef | null => hazardOn(s.seed, dayIndexOf(s.gameMs, content.rules) + 1, content);

/** Extra °C today from a heat wave or a cold snap. */
export const hazardTemp = (s: VillageState, content: Content): number => hazardToday(s, content)?.temp ?? 0;

const WOODEN = new Set(['fence', 'lamp', 'bench', 'flowers', 'path_wood', 'sawmill', 'smokehouse', 'dairy', 'mill', 'harvester']);

/** Applies the incident of day `dayIndex` to `s`. Mutates `s`. */
export function applyHazard(s: VillageState, dayIndex: number, content: Content, events: VillageEvent[]): void {
  const h = hazardOn(s.seed, dayIndex, content);
  if (!h) return;
  let lostCrops = 0;
  let savedCrops = 0;
  let lostStructures = 0;
  const scarecrows = s.structures.filter((st) => st.kind === 'harvester');
  const share = h.crops;
  if (share) {
    const hit: { x: number; y: number }[] = [];
    let i = 0;
    forEachTile(s, (tile, x, y) => {
      if (!tile.crop) return;
      if (hash01(s.seed, dayIndex, i++, 5 + hashStr(h.id)) < share) hit.push({ x, y });
    });
    const cover = h.protect ? s.items[h.protect.item] ?? 0 : 0;
    let covered = Math.min(hit.length, cover * (h.protect?.per ?? 1));
    if (h.protect && covered > 0) {
      const used = Math.ceil(covered / h.protect.per);
      s.items[h.protect.item] = (s.items[h.protect.item] ?? 0) - used;
      if (s.items[h.protect.item] <= 0) delete s.items[h.protect.item];
    }
    forEachTile(s, (tile, x, y) => {
      if (!hit.some((p) => p.x === x && p.y === y)) return;
      const guarded = h.scarecrow && scarecrows.some((c) => Math.hypot(c.x - x, c.y - y) <= (content.building.buildables.harvester?.harvestRadius ?? 4));
      if (guarded || covered > 0) {
        if (!guarded) covered--;
        savedCrops++;
        return;
      }
      tile.crop = null;
      lostCrops++;
    });
  }
  if (h.structures) {
    const wells = s.structures.filter((st) => (content.building.buildables[st.kind]?.waterRadius ?? 0) > 0);
    const rods = s.structures.filter((st) => st.kind === 'lightning_rod');
    const keep: typeof s.structures = [];
    let n = 0;
    for (const st of s.structures) {
      const exposed = WOODEN.has(st.kind) && hash01(s.seed, dayIndex, n++, 6 + hashStr(h.id)) < h.structures;
      const safe = (h.wellRadius ? wells.some((w) => Math.hypot(w.x - st.x, w.y - st.y) <= h.wellRadius!) : false) || (h.rodRadius ? rods.some((r) => Math.hypot(r.x - st.x, r.y - st.y) <= h.rodRadius!) : false);
      if (exposed && !safe) {
        lostStructures++;
        if (h.ash) s.items['res:ash'] = (s.items['res:ash'] ?? 0) + h.ash;
      } else keep.push(st);
    }
    s.structures = keep;
  }
  events.push({ type: 'hazard', id: h.id, lostCrops, savedCrops, lostStructures });
}
