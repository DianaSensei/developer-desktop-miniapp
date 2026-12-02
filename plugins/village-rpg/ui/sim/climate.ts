/**
 * Temperature: set by the season, the area, the hour and the rain; felt through what you wear
 * and what you ate. Outside the comfort range your stamina drains, so the cold crag, the hot
 * ash fields and the winter nights ask for a coat, a charm or a warm (or cool) dish.
 */
import climateJson from '../content/climate.json';
import { timeOf } from './clock';
import type { Content } from './content';
import type { VillageState } from './village';
import { hazardTemp } from './hazards';
import { hash01, rainAreas, weatherFor } from './weather';

export interface ClimateRules {
  comfort: [number, number];
  base: number[];
  night: number;
  rain: number;
  wobble: number;
  drainPerDegreePerHour: number;
  area: Record<string, number>;
}
export const CLIMATE = climateJson as unknown as ClimateRules;

const areasOf = (content: Content): string[] => ['village', ...content.world.regions.map((r) => r.id)];

/** The air temperature in an area right now. */
export function temperatureAt(s: VillageState, content: Content, area: string): number {
  const t = timeOf(s.gameMs, content.rules);
  const day = t.day - 1;
  const wx = weatherFor(s.seed, day, t.season, content.rules);
  const rainy = rainAreas(s.seed, day, wx.sky, areasOf(content), wx.severe).has(area);
  const wobble = (hash01(s.seed, day, 77) - 0.5) * 2 * CLIMATE.wobble;
  return CLIMATE.base[t.season] + hazardTemp(s, content) + (CLIMATE.area[area] ?? 0) + t.night * CLIMATE.night + (rainy ? CLIMATE.rain : 0) + wobble;
}

/** Degrees of protection from cold (warm) and heat (cool): worn gear and a dish still in effect. */
export function protection(s: VillageState, content: Content): { warm: number; cool: number } {
  let warm = 0;
  let cool = 0;
  for (const k of Object.values(s.combat.equip)) {
    const e = k ? content.goods.get(k)?.gear?.effects : undefined;
    warm += e?.warm ?? 0;
    cool += e?.cool ?? 0;
  }
  const b = s.climateBuff;
  if (b && s.gameMs < b.untilMs) {
    warm += b.warm;
    cool += b.cool;
  }
  return { warm, cool };
}

export interface Exposure {
  area: string;
  temp: number;
  warm: number;
  cool: number;
  /** Degrees below comfort / above comfort after protection. */
  deficit: number;
  excess: number;
}

export function exposure(s: VillageState, content: Content): Exposure {
  const area = s.area ?? 'village';
  const temp = temperatureAt(s, content, area);
  const { warm, cool } = protection(s, content);
  return { area, temp, warm, cool, deficit: Math.max(0, CLIMATE.comfort[0] - (temp + warm)), excess: Math.max(0, temp - cool - CLIMATE.comfort[1]) };
}
