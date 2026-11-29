/**
 * The village rules engine: state, time advance and player actions.
 *
 * Pure functions only — no DOM, no React, no Date.now() inside. The same code
 * runs the offline game in the browser and, later, the authoritative server
 * of an online village: the client sends an action, the server runs the same
 * `act()` and rejects what the rules reject.
 */
import type { Content, CropDef } from './content';
import { dayIndexOf, gameMinutesPerRealMs, timeOf } from './clock';
import { hash01, weatherFor, type Weather } from './weather';

export const VILLAGE_VERSION = 1;

export interface Crop {
  id: string;
  /** 0..1; ready at 1. */
  growth: number;
  /** True after the first harvest of a regrowing crop (uses regrowMinutes). */
  regrowing: boolean;
}

export interface Tile {
  soil: 'wild' | 'tilled';
  /** Watered for the current game day (rain sets it for every tile). */
  watered: boolean;
  crop: Crop | null;
}

export interface PlotRect {
  x0: number;
  y0: number;
  w: number;
  h: number;
}

export interface VillageState {
  v: number;
  seed: number;
  /** World time, real ms since the world began (see clock.ts). */
  gameMs: number;
  /** Wall-clock time of the last advance; used for offline catch-up. */
  lastRealMs: number;
  stamina: number;
  gold: number;
  /** Stackable goods: "seed:<crop>", "crop:<crop>:<stars 1-3>". */
  items: Record<string, number>;
  farmXp: number;
  plot: PlotRect;
  /** Row-major, plot.w × plot.h. */
  tiles: Tile[];
  /** Action counter; feeds the deterministic quality roll. */
  actions: number;
}

export type VillageEvent =
  | { type: 'newDay'; day: number; season: number; weather: Weather }
  | { type: 'cropReady'; x: number; y: number; crop: string }
  | { type: 'harvest'; x: number; y: number; crop: string; stars: number; xp: number }
  | { type: 'levelUp'; skill: 'farming'; level: number };

export type ActionKind = 'till' | 'plant' | 'water' | 'harvest';

export type TileAction =
  | { kind: 'till'; x: number; y: number }
  | { kind: 'plant'; x: number; y: number; crop: string }
  | { kind: 'water'; x: number; y: number }
  | { kind: 'harvest'; x: number; y: number };

/**
 * Trading with Old Pell at fixed base prices. Interim: the market piece
 * replaces this with supply/demand prices.
 */
export type ShopAction = { kind: 'buy'; crop: string; qty: number } | { kind: 'sell'; key: string; qty: number };

export type Action = TileAction | ShopAction;

export type ActResult = { ok: true; state: VillageState; events: VillageEvent[] } | { ok: false; reason: string };

// ── Construction & validation ─────────────────────────────────────────────

export function newVillage(content: Content, plot: PlotRect, seed: number, nowRealMs: number): VillageState {
  return {
    v: VILLAGE_VERSION,
    seed: seed >>> 0,
    gameMs: 0,
    lastRealMs: nowRealMs,
    stamina: content.rules.stamina.max,
    gold: content.rules.starter.gold,
    items: { ...content.rules.starter.items },
    farmXp: 0,
    plot: { ...plot },
    tiles: Array.from({ length: plot.w * plot.h }, () => ({ soil: 'wild' as const, watered: false, crop: null })),
    actions: 0,
  };
}

export class InvalidVillageError extends Error {
  constructor(reason: string) {
    super(`Village data is invalid: ${reason}`);
    this.name = 'InvalidVillageError';
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function parseVillage(raw: unknown, content: Content): VillageState {
  if (!isObj(raw)) throw new InvalidVillageError('not an object');
  if (raw.v !== VILLAGE_VERSION) throw new InvalidVillageError(`unsupported version ${String(raw.v)}`);
  for (const k of ['seed', 'gameMs', 'lastRealMs', 'stamina', 'gold', 'farmXp', 'actions'] as const) {
    if (!isNum(raw[k]) || (raw[k] as number) < 0) throw new InvalidVillageError(`bad ${k}`);
  }
  if (!isObj(raw.items) || !Object.values(raw.items).every((n) => isNum(n) && n >= 0)) throw new InvalidVillageError('bad items');
  const p = raw.plot;
  if (!isObj(p) || ![p.x0, p.y0, p.w, p.h].every((n) => isNum(n) && n >= 0) || (p.w as number) * (p.h as number) > 400) {
    throw new InvalidVillageError('bad plot');
  }
  if (!Array.isArray(raw.tiles) || raw.tiles.length !== (p.w as number) * (p.h as number)) throw new InvalidVillageError('bad tiles');
  for (const t of raw.tiles) {
    if (!isObj(t) || (t.soil !== 'wild' && t.soil !== 'tilled') || typeof t.watered !== 'boolean') throw new InvalidVillageError('bad tile');
    if (t.crop !== null) {
      const c = t.crop;
      if (!isObj(c) || typeof c.id !== 'string' || !content.cropById.has(c.id) || !isNum(c.growth) || typeof c.regrowing !== 'boolean') {
        throw new InvalidVillageError('bad crop');
      }
    }
  }
  return raw as unknown as VillageState;
}

// ── Queries ───────────────────────────────────────────────────────────────

export function tileIndex(s: VillageState, x: number, y: number): number {
  const { x0, y0, w, h } = s.plot;
  const lx = x - x0;
  const ly = y - y0;
  return lx >= 0 && ly >= 0 && lx < w && ly < h ? ly * w + lx : -1;
}

export function tileAt(s: VillageState, x: number, y: number): Tile | null {
  const i = tileIndex(s, x, y);
  return i < 0 ? null : s.tiles[i];
}

export function farmLevel(xp: number, content: Content): number {
  return Math.floor(Math.sqrt(xp / content.rules.farmingSkill.base)) + 1;
}

/** XP at which `level` starts. */
export const levelStartXp = (level: number, content: Content) => content.rules.farmingSkill.base * (level - 1) ** 2;

export const seedKey = (crop: string) => `seed:${crop}`;
export const cropKey = (crop: string, stars: number) => `crop:${crop}:${stars}`;

export function weatherToday(s: VillageState, content: Content): Weather {
  const t = timeOf(s.gameMs, content.rules);
  return weatherFor(s.seed, t.day - 1, t.season, content.rules);
}

export function canPlantNow(s: VillageState, crop: CropDef, content: Content): boolean {
  return crop.seasons.includes(timeOf(s.gameMs, content.rules).season);
}

/** Minutes of real time until a crop is ready, given its watering today. */
export function minutesLeft(crop: Crop, watered: boolean, content: Content): number {
  const def = content.cropById.get(crop.id)!;
  const base = crop.regrowing && def.regrowMinutes ? def.regrowMinutes : def.growMinutes;
  const speed = watered ? 1 + content.rules.farming.waterSpeedBonus : 1;
  return ((1 - crop.growth) * base) / speed;
}

// ── Time ──────────────────────────────────────────────────────────────────

const cloneState = (s: VillageState): VillageState => ({
  ...s,
  items: { ...s.items },
  plot: { ...s.plot },
  tiles: s.tiles.map((t) => ({ ...t, crop: t.crop ? { ...t.crop } : null })),
});

/**
 * Advances the world by `realMs` of real time: crops grow, stamina returns,
 * days roll over (watering resets, rain waters everything). Processes day by
 * day so watering only boosts the day it was done.
 */
export function advance(state: VillageState, realMs: number, content: Content): { state: VillageState; events: VillageEvent[] } {
  if (realMs <= 0) return { state, events: [] };
  const s = cloneState(state);
  const events: VillageEvent[] = [];
  const { rules } = content;
  const perMs = gameMinutesPerRealMs(rules);
  let remaining = realMs;

  while (remaining > 0) {
    // Real ms until the next midnight.
    const minutesIntoDay = ((rules.time.startHour * 60 + s.gameMs * perMs) % 1440 + 1440) % 1440;
    const toMidnight = Math.max(1, Math.ceil((1440 - minutesIntoDay) / perMs));
    const step = Math.min(remaining, toMidnight);

    s.tiles.forEach((t, i) => {
      if (!t.crop || t.crop.growth >= 1) return;
      const def = content.cropById.get(t.crop.id)!;
      const minutes = t.crop.regrowing && def.regrowMinutes ? def.regrowMinutes : def.growMinutes;
      const speed = t.watered ? 1 + rules.farming.waterSpeedBonus : 1;
      t.crop.growth = Math.min(1, t.crop.growth + (step / (minutes * 60_000)) * speed);
      if (t.crop.growth >= 1) {
        events.push({ type: 'cropReady', x: s.plot.x0 + (i % s.plot.w), y: s.plot.y0 + Math.floor(i / s.plot.w), crop: t.crop.id });
      }
    });
    s.stamina = Math.min(rules.stamina.max, s.stamina + rules.stamina.regenPerGameHour * ((step * perMs) / 60));

    const before = dayIndexOf(s.gameMs, rules);
    s.gameMs += step;
    remaining -= step;
    if (dayIndexOf(s.gameMs, rules) !== before) {
      const t = timeOf(s.gameMs, rules);
      const weather = weatherFor(s.seed, t.day - 1, t.season, rules);
      for (const tile of s.tiles) tile.watered = weather.sky === 'rain' && tile.soil === 'tilled';
      events.push({ type: 'newDay', day: t.day, season: t.season, weather });
    }
  }
  return { state: s, events };
}

/**
 * Catch-up after the game was closed: the world advances by the time away,
 * capped (rules.time.offlineCapHours) so a week away does not flood the plot.
 */
export function catchUp(state: VillageState, nowRealMs: number, content: Content): { state: VillageState; events: VillageEvent[]; awayMs: number } {
  const away = Math.max(0, nowRealMs - state.lastRealMs);
  const counted = Math.min(away, content.rules.time.offlineCapHours * 3_600_000);
  const r = advance(state, counted, content);
  return { state: { ...r.state, lastRealMs: nowRealMs }, events: r.events, awayMs: counted };
}

// ── Actions ───────────────────────────────────────────────────────────────

export function staminaCost(kind: ActionKind, content: Content): number {
  return content.rules.stamina[kind];
}

/** What a click on this tile would do, for the hover hint and the smart action. */
export function suggestAction(s: VillageState, x: number, y: number, selectedSeed: string | null, content: Content): TileAction | null {
  const t = tileAt(s, x, y);
  if (!t) return null;
  if (t.soil === 'wild') return { kind: 'till', x, y };
  if (!t.crop) return selectedSeed ? { kind: 'plant', x, y, crop: selectedSeed } : null;
  if (t.crop.growth >= 1) return { kind: 'harvest', x, y };
  if (!t.watered) return { kind: 'water', x, y };
  return null;
}

/** Applies one player action. Rejections carry a reason fit to show the player. */
export function act(state: VillageState, action: Action, content: Content): ActResult {
  if (action.kind === 'buy' || action.kind === 'sell') return trade(state, action, content);
  const t = tileAt(state, action.x, action.y);
  if (!t) return { ok: false, reason: 'Ô này không thuộc mảnh đất của bạn.' };
  const cost = staminaCost(action.kind, content);
  if (state.stamina < cost) return { ok: false, reason: 'Hết thể lực. Nghỉ một lát (thể lực hồi theo thời gian).' };

  const s = cloneState(state);
  const tile = s.tiles[tileIndex(s, action.x, action.y)];
  const events: VillageEvent[] = [];

  switch (action.kind) {
    case 'till':
      if (tile.soil === 'tilled') return { ok: false, reason: 'Đất đã được cuốc.' };
      tile.soil = 'tilled';
      // Today's rain also wets freshly tilled soil.
      tile.watered = weatherToday(s, content).sky === 'rain';
      break;
    case 'plant': {
      const def = content.cropById.get(action.crop);
      if (!def) return { ok: false, reason: 'Không có loại hạt này.' };
      if (tile.soil !== 'tilled') return { ok: false, reason: 'Cần cuốc đất trước khi gieo.' };
      if (tile.crop) return { ok: false, reason: 'Ô này đã có cây.' };
      if (!canPlantNow(s, def, content)) {
        const names = def.seasons.map((i) => content.rules.time.seasonNames[i]).join(', ');
        return { ok: false, reason: `${def.name} chỉ gieo được vào mùa ${names}.` };
      }
      const key = seedKey(def.id);
      if ((s.items[key] ?? 0) < 1) return { ok: false, reason: `Hết hạt ${def.name}.` };
      s.items[key] -= 1;
      tile.crop = { id: def.id, growth: 0, regrowing: false };
      break;
    }
    case 'water':
      if (!tile.crop) return { ok: false, reason: 'Chưa có cây để tưới.' };
      if (tile.watered) return { ok: false, reason: 'Hôm nay đã tưới rồi.' };
      tile.watered = true;
      break;
    case 'harvest': {
      if (!tile.crop || tile.crop.growth < 1) return { ok: false, reason: 'Cây chưa chín.' };
      const def = content.cropById.get(tile.crop.id)!;
      const f = content.rules.farming;
      const roll = hash01(s.seed, s.actions, 7);
      const bonus = tile.watered ? f.wateredQualityBonus : 0;
      const stars = roll < f.qualityThreeStar + bonus / 2 ? 3 : roll < f.qualityThreeStar + f.qualityTwoStar + bonus ? 2 : 1;
      const key = cropKey(def.id, stars);
      s.items[key] = (s.items[key] ?? 0) + 1;
      const levelBefore = farmLevel(s.farmXp, content);
      s.farmXp += def.xp;
      events.push({ type: 'harvest', x: action.x, y: action.y, crop: def.id, stars, xp: def.xp });
      const levelAfter = farmLevel(s.farmXp, content);
      if (levelAfter > levelBefore) events.push({ type: 'levelUp', skill: 'farming', level: levelAfter });
      tile.crop = def.regrowMinutes ? { id: def.id, growth: 0, regrowing: true } : null;
      break;
    }
  }
  s.stamina -= cost;
  s.actions += 1;
  return { ok: true, state: s, events };
}

function trade(state: VillageState, action: ShopAction, content: Content): ActResult {
  if (!Number.isInteger(action.qty) || action.qty < 1 || action.qty > 999) return { ok: false, reason: 'Số lượng không hợp lệ.' };
  const s = cloneState(state);
  if (action.kind === 'buy') {
    const def = content.cropById.get(action.crop);
    if (!def) return { ok: false, reason: 'Không có loại hạt này.' };
    const price = def.seedPrice * action.qty;
    if (s.gold < price) return { ok: false, reason: `Không đủ vàng (cần ${price}).` };
    s.gold -= price;
    s.items[seedKey(def.id)] = (s.items[seedKey(def.id)] ?? 0) + action.qty;
  } else {
    const have = s.items[action.key] ?? 0;
    if (have < action.qty) return { ok: false, reason: 'Không đủ hàng để bán.' };
    const value = itemValue(action.key, content);
    if (value <= 0) return { ok: false, reason: 'Món này không bán được.' };
    s.items[action.key] = have - action.qty;
    if (s.items[action.key] === 0) delete s.items[action.key];
    s.gold += value * action.qty;
  }
  s.actions += 1;
  return { ok: true, state: s, events: [] };
}

/** Sell value of an item key at base price (the market adds supply/demand later). */
export function itemValue(key: string, content: Content): number {
  const [kind, id, stars] = key.split(':');
  const def = content.cropById.get(id);
  if (!def) return 0;
  if (kind === 'seed') return Math.floor(def.seedPrice / 2);
  return Math.round(def.sellPrice * (content.rules.farming.starPriceMultiplier[Number(stars) - 1] ?? 1));
}
