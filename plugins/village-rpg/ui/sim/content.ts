/**
 * Typed, validated view of the JSON content in ../content. Content is data so
 * it can be tuned without touching code; validation runs once at load (and in
 * tests) so a typo in a JSON file fails loudly instead of producing NaN crops.
 */
import cropsJson from '../content/crops.json';
import rulesJson from '../content/rules.json';

export interface CropDef {
  id: string;
  name: string;
  seasons: number[];
  growMinutes: number;
  regrowMinutes?: number;
  sellPrice: number;
  seedPrice: number;
  xp: number;
  color: string;
  leaf: string;
}

export interface Rules {
  time: { dayRealMinutes: number; daysPerSeason: number; startHour: number; offlineCapHours: number; seasonNames: string[] };
  stamina: { max: number; till: number; plant: number; water: number; harvest: number; regenPerGameHour: number };
  farming: { waterSpeedBonus: number; qualityTwoStar: number; qualityThreeStar: number; wateredQualityBonus: number; starPriceMultiplier: number[] };
  weather: { rain: number[]; cloudy: number[]; fogNight: number[] };
  farmingSkill: { base: number };
  starter: { items: Record<string, number>; gold: number };
}

export interface Content {
  crops: CropDef[];
  cropById: Map<string, CropDef>;
  rules: Rules;
}

export class ContentError extends Error {
  constructor(message: string) {
    super(`Game content: ${message}`);
    this.name = 'ContentError';
  }
}

const num = (v: unknown, where: string, min = 0): number => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min) throw new ContentError(`${where} must be a number ≥ ${min}`);
  return v;
};
const four = (v: unknown, where: string): number[] => {
  if (!Array.isArray(v) || v.length !== 4) throw new ContentError(`${where} needs 4 values (one per season)`);
  v.forEach((x, i) => num(x, `${where}[${i}]`));
  return v as number[];
};

export function buildContent(crops: unknown, rules: unknown): Content {
  const list = (crops as { crops?: unknown })?.crops;
  if (!Array.isArray(list) || list.length === 0) throw new ContentError('crops.json has no crops');
  const seen = new Set<string>();
  const out: CropDef[] = list.map((c: Record<string, unknown>, i) => {
    const where = `crop #${i} (${String(c?.id)})`;
    if (typeof c?.id !== 'string' || !/^[a-z][a-z0-9_]*$/.test(c.id)) throw new ContentError(`${where}: id must be lowercase letters/digits`);
    if (seen.has(c.id)) throw new ContentError(`${where}: duplicate id`);
    seen.add(c.id);
    if (typeof c.name !== 'string' || !c.name) throw new ContentError(`${where}: missing name`);
    if (!Array.isArray(c.seasons) || c.seasons.length === 0 || !c.seasons.every((s) => s === 0 || s === 1 || s === 2 || s === 3)) {
      throw new ContentError(`${where}: seasons must list 0–3`);
    }
    num(c.growMinutes, `${where}.growMinutes`, 0.1);
    if (c.regrowMinutes !== undefined) num(c.regrowMinutes, `${where}.regrowMinutes`, 0.1);
    num(c.sellPrice, `${where}.sellPrice`);
    num(c.seedPrice, `${where}.seedPrice`);
    num(c.xp, `${where}.xp`);
    for (const k of ['color', 'leaf'] as const) {
      if (typeof c[k] !== 'string' || !/^#[0-9a-f]{6}$/i.test(c[k] as string)) throw new ContentError(`${where}.${k} must be a #rrggbb colour`);
    }
    return c as unknown as CropDef;
  });

  const r = rules as Rules;
  if (!r || typeof r !== 'object') throw new ContentError('rules.json is not an object');
  num(r.time?.dayRealMinutes, 'time.dayRealMinutes', 1);
  num(r.time?.daysPerSeason, 'time.daysPerSeason', 1);
  num(r.time?.startHour, 'time.startHour');
  num(r.time?.offlineCapHours, 'time.offlineCapHours');
  if (!Array.isArray(r.time?.seasonNames) || r.time.seasonNames.length !== 4) throw new ContentError('time.seasonNames needs 4 names');
  for (const k of ['max', 'till', 'plant', 'water', 'harvest', 'regenPerGameHour'] as const) num(r.stamina?.[k], `stamina.${k}`);
  for (const k of ['waterSpeedBonus', 'qualityTwoStar', 'qualityThreeStar', 'wateredQualityBonus'] as const) num(r.farming?.[k], `farming.${k}`);
  if (!Array.isArray(r.farming.starPriceMultiplier) || r.farming.starPriceMultiplier.length !== 3) throw new ContentError('farming.starPriceMultiplier needs 3 values');
  four(r.weather?.rain, 'weather.rain');
  four(r.weather?.cloudy, 'weather.cloudy');
  four(r.weather?.fogNight, 'weather.fogNight');
  r.weather.rain.forEach((p, i) => {
    if (p + r.weather.cloudy[i] > 1) throw new ContentError(`weather: rain + cloudy > 1 in season ${i}`);
  });
  num(r.farmingSkill?.base, 'farmingSkill.base', 1);
  num(r.starter?.gold, 'starter.gold');
  for (const [id, n] of Object.entries(r.starter?.items ?? {})) {
    num(n, `starter.items.${id}`);
    const m = /^seed:(.+)$/.exec(id);
    if (m && !seen.has(m[1])) throw new ContentError(`starter item ${id}: unknown crop`);
  }
  return { crops: out, cropById: new Map(out.map((c) => [c.id, c])), rules: r };
}

/** The game's content, validated once at module load. */
export const CONTENT: Content = buildContent(cropsJson, rulesJson);
