/**
 * Weather is a pure function of (world seed, day): every player in a village
 * sees the same sky without syncing anything, and it never changes on reload.
 */
import type { Rules } from './content';

export type Sky = 'sun' | 'cloudy' | 'rain';

export interface Weather {
  sky: Sky;
  /** Fog rolls in from the wilds after dark. */
  fogNight: boolean;
}

/** Deterministic 0..1 hash of integers (no state, same everywhere). */
export function hash01(...ns: number[]): number {
  let h = 0x811c9dc5;
  for (const n of ns) {
    h ^= n | 0;
    h = Math.imul(h, 0x01000193);
    h ^= h >>> 15;
    h = Math.imul(h, 0x2c1b3c6d);
    h ^= h >>> 12;
  }
  return (h >>> 0) / 4294967296;
}

export function weatherFor(seed: number, dayIndex: number, season: number, rules: Rules): Weather {
  const r = hash01(seed, dayIndex, 1);
  const rain = rules.weather.rain[season];
  const cloudy = rules.weather.cloudy[season];
  const sky: Sky = r < rain ? 'rain' : r < rain + cloudy ? 'cloudy' : 'sun';
  return { sky, fogNight: hash01(seed, dayIndex, 2) < rules.weather.fogNight[season] };
}

const strHash = (s: string): number => {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0;
  return h;
};

/** The area name for a tile: its region id, or 'village'. */
export const areaAt = (regionAt: ArrayLike<string>, width: number, x: number, y: number): string => regionAt[Math.max(0, Math.round(y)) * width + Math.max(0, Math.round(x))] || 'village';

/**
 * Where it rains on a rainy day: each area (the village and every region) on its own, at
 * least one of them. Rain falls only in those areas; on other days it rains nowhere.
 */
export function rainAreas(seed: number, day: number, sky: Sky, areas: string[]): Set<string> {
  const out = new Set<string>();
  if (sky !== 'rain') return out;
  let low = '';
  let lowest = 2;
  for (const a of areas) {
    const h = hash01(seed, day, strHash(a), 31);
    if (h < (a === 'village' ? 0.7 : 0.5)) out.add(a);
    if (h < lowest) (lowest = h), (low = a);
  }
  if (!out.size && low) out.add(low);
  return out;
}
