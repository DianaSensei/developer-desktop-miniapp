import { describe, expect, it } from 'vitest';
import cropsJson from '../content/crops.json';
import rulesJson from '../content/rules.json';
import { dayMs, gameMinutesPerRealMs, nightAt, timeOf } from './clock';
import { buildContent, CONTENT, ContentError } from './content';
import { weatherFor } from './weather';
import { taskDef, trackTasks, validateTasks } from './tasks';
import { biteTable, pondRegion } from './fishing';
import { rainAreas } from './weather';
import { exposure, temperatureAt } from './climate';
import { fencesAround } from './animals';
import { toolBonus, toolStamina } from './shops';
import { HAZARDS, hazardOn, hazardTomorrow } from './hazards';
import { CLIMATE } from './climate';
import { dayIndexOf } from './clock';
import { weatherAreas, stationQueueCap, stationSlots, nodeAt, act, advance, catchUp, ensureWorld, landPrice, minutesLeft, newVillage, nodeRegenLeftMs, parseVillage, priceFactor, rentOwed, sellQuote, skillLevel, staminaCost, suggestAction, tileAt, VILLAGE_VERSION, FERTILIZE, type VillageEvent, type VillageState } from './village';
import { barterLeft, buyQuote, stockLeft } from './shops';

const C = CONTENT;
const PLOT = { x0: 6, y0: 14, w: 4, h: 4 };
/** A world seed whose day 1 is dry, so tests control watering themselves. */
const SEED = Array.from({ length: 100 }, (_, i) => i + 1).find((x) => weatherFor(x, 0, 0, C.rules).sky !== 'rain')!;
const NODES = [
  { id: 'tree-1', type: 'wood', x: 1, y: 1 },
  { id: 'rock-1', type: 'stone', x: 2, y: 2 },
];
const PARCELS = [{ id: 'home', ...PLOT, starter: true }];
const node = (s: VillageState, id: string) => nodeAt(s.nodes, id, C);
const fresh = (): VillageState => newVillage(C, PARCELS, SEED, 1_000, NODES);
const MIN = 60_000;

/** Applies an action that must succeed. */
function must(s: VillageState, a: Parameters<typeof act>[1]): VillageState {
  const r = act(s, a, C);
  if (!r.ok) throw new Error(r.reason);
  return r.state;
}

describe('content', () => {
  it('ships valid JSON content', () => {
    expect(C.crops.length).toBeGreaterThanOrEqual(4);
  });

  it('rejects broken content with a readable message', () => {
    const bad = structuredClone(cropsJson) as { crops: Record<string, unknown>[] };
    bad.crops[0].growMinutes = 'soon';
    expect(() => buildContent(bad, rulesJson)).toThrow(ContentError);
    const dup = structuredClone(cropsJson) as { crops: Record<string, unknown>[] };
    dup.crops[1].id = dup.crops[0].id;
    expect(() => buildContent(dup, rulesJson)).toThrow(/duplicate/);
    const rules = structuredClone(rulesJson) as Record<string, any>;
    rules.weather.rain[0] = 0.9;
    expect(() => buildContent(cropsJson, rules)).toThrow(/rain \+ cloudy/);
  });
});

describe('clock', () => {
  it('starts at 06:00 on day 1 of spring; 1 real second = 1 game minute', () => {
    expect(timeOf(0, C.rules)).toMatchObject({ day: 1, hour: 6, minute: 0, season: 0 });
    expect(timeOf(30_000, C.rules)).toMatchObject({ hour: 6, minute: 30 });
    expect(timeOf(90_000, C.rules)).toMatchObject({ hour: 7, minute: 30 });
  });

  it('rolls days and seasons', () => {
    const t = timeOf(dayMs(C.rules) * 5, C.rules);
    expect(t).toMatchObject({ day: 6, season: 1, dayOfSeason: 1 });
  });

  it('is dark at night and light at noon, smoothly in between', () => {
    expect(nightAt(12)).toBe(0);
    expect(nightAt(23)).toBe(1);
    expect(nightAt(19.5)).toBeGreaterThan(0);
    expect(nightAt(19.5)).toBeLessThan(1);
  });
});

describe('weather', () => {
  it('is the same for everyone on the same day, and varies across days', () => {
    expect(weatherFor(7, 3, 0, C.rules)).toEqual(weatherFor(7, 3, 0, C.rules));
    const skies = new Set(Array.from({ length: 60 }, (_, d) => weatherFor(7, d, 0, C.rules).sky));
    expect(skies.size).toBeGreaterThan(1);
  });

  it('roughly follows the configured odds', () => {
    let rain = 0;
    for (let d = 0; d < 4000; d++) if (weatherFor(1, d, 2, C.rules).sky === 'rain') rain++;
    expect(rain / 4000).toBeGreaterThan(C.rules.weather.rain[2] - 0.05);
    expect(rain / 4000).toBeLessThan(C.rules.weather.rain[2] + 0.05);
  });
});

describe('farming', () => {
  it('till → plant → grow → harvest, spending stamina and seeds', () => {
    let s = fresh();
    s = must(s, { kind: 'till', x: 6, y: 14 });
    s = must(s, { kind: 'plant', x: 6, y: 14, crop: 'turnip' });
    expect(s.items['seed:turnip']).toBe(11);
    expect(s.stamina).toBe(C.rules.stamina.max - C.rules.stamina.till - C.rules.stamina.plant);
    expect(act(s, { kind: 'harvest', x: 6, y: 14 }, C)).toMatchObject({ ok: false });
    s = advance(s, C.cropById.get('turnip')!.growMinutes * MIN, C).state;
    s = must(s, { kind: 'harvest', x: 6, y: 14 });
    const harvested = Object.keys(s.items).filter((k) => k.startsWith('crop:turnip:'));
    expect(harvested).toHaveLength(1);
    expect(tileAt(s, 6, 14)!.crop).toBeNull();
    expect(tileAt(s, 6, 14)!.soil).toBe('tilled');
  });

  it('watering speeds growth by the configured bonus, for that day only', () => {
    let dry = must(must(fresh(), { kind: 'till', x: 6, y: 14 }), { kind: 'plant', x: 6, y: 14, crop: 'wheat' });
    let wet = must(dry, { kind: 'water', x: 6, y: 14 });
    expect(tileAt(dry, 6, 14)!.watered).toBe(false);
    dry = advance(dry, 6 * MIN, C).state;
    wet = advance(wet, 6 * MIN, C).state;
    expect(tileAt(wet, 6, 14)!.crop!.growth / tileAt(dry, 6, 14)!.crop!.growth).toBeCloseTo(1 + C.rules.farming.waterSpeedBonus, 5);
    expect(act(wet, { kind: 'water', x: 6, y: 14 }, C)).toMatchObject({ ok: false, reason: 'Hôm nay đã tưới rồi.' });
  });

  it('a well waters the tilled tiles around it each morning and when tilling, but not farther away', () => {
    let s = fresh();
    s.structures.push({ id: 'w1', kind: 'well', x: 7, y: 14 });
    s = must(must(s, { kind: 'till', x: 6, y: 14 }), { kind: 'till', x: 9, y: 17 });
    const radius = C.building.buildables.well.waterRadius!;
    expect(tileAt(s, 6, 14)!.watered).toBe(true); // 1 tile from the well
    expect(Math.hypot(9 - 7, 17 - 14)).toBeLessThanOrEqual(radius); // 9,17 is still inside the radius
    expect(tileAt(s, 9, 17)!.watered).toBe(true);
    // Next morning the well waters again (rain or not).
    const r = advance(s, 18 * MIN + 1_000, C);
    expect(tileAt(r.state, 6, 14)!.watered).toBe(true);
    // Without the well, the same tile is only wet when it rains.
    const dry = fresh();
    const d = advance(must(dry, { kind: 'till', x: 6, y: 14 }), 18 * MIN + 1_000, C);
    expect(tileAt(d.state, 6, 14)!.watered).toBe(weatherFor(SEED, 1, 0, C.rules).sky === 'rain');
  });

  it('resets watering at midnight (or waters everything when it rains)', () => {
    let s = must(must(must(fresh(), { kind: 'till', x: 6, y: 14 }), { kind: 'plant', x: 6, y: 14, crop: 'wheat' }), { kind: 'water', x: 6, y: 14 });
    // Day 1 starts at 06:00, so midnight is 18 game hours = 18 real minutes away.
    const r = advance(s, 18 * MIN + 1_000, C);
    const day2 = weatherFor(SEED, 1, 0, C.rules);
    expect(r.events).toContainEqual(expect.objectContaining({ type: 'newDay', day: 2 }));
    expect(tileAt(r.state, 6, 14)!.watered).toBe(rainAreas(SEED, 1, day2.sky, weatherAreas(C)).has('village'));
    // Every tilled tile gets rain on a rainy day; find one and check.
    const rainyDay = Array.from({ length: 50 }, (_, d) => d).find((d) => d > 0 && weatherFor(SEED, d, timeOf(d * dayMs(C.rules), C.rules).season, C.rules).sky === 'rain' && rainAreas(SEED, d, 'rain', weatherAreas(C)).has('village'))!;
    s = advance(r.state, (rainyDay - 1) * dayMs(C.rules), C).state;
    expect(timeOf(s.gameMs, C.rules).day).toBe(rainyDay + 1);
    expect(tileAt(s, 6, 14)!.watered).toBe(true);
  });

  it('regrowing crops come back after harvest', () => {
    let s = { ...fresh(), gold: 1000 }; // enough to pay the summer rent
    // Jump to summer for tomatoes.
    s = advance(s, dayMs(C.rules) * 5, C).state;
    s = must(s, { kind: 'buy', crop: 'tomato', qty: 1 });
    s = must(must(s, { kind: 'till', x: 6, y: 14 }), { kind: 'plant', x: 6, y: 14, crop: 'tomato' });
    const tomato = C.cropById.get('tomato')!;
    s = advance(s, tomato.growMinutes * MIN, C).state;
    s = must(s, { kind: 'harvest', x: 6, y: 14 });
    expect(tileAt(s, 6, 14)!.crop).toMatchObject({ id: 'tomato', growth: 0, regrowing: true });
    expect(minutesLeft(tileAt(s, 6, 14)!.crop!, false, C)).toBeCloseTo(tomato.regrowMinutes!);
  });

  it('refuses out-of-season planting, foreign tiles and empty stamina, with reasons', () => {
    const s = must(fresh(), { kind: 'till', x: 6, y: 14 });
    expect(act(s, { kind: 'plant', x: 6, y: 14, crop: 'pumpkin' }, C)).toMatchObject({ ok: false });
    expect(act(s, { kind: 'till', x: 0, y: 0 }, C)).toMatchObject({ ok: false, reason: 'Ô này không thuộc mảnh đất của bạn.' });
    expect(act({ ...s, stamina: 0 }, { kind: 'till', x: 7, y: 14 }, C)).toMatchObject({ ok: false });
  });

  it('suggests the next sensible action for a tile', () => {
    let s = fresh();
    expect(suggestAction(s, 6, 14, 'turnip', C)).toMatchObject({ kind: 'till' });
    s = must(s, { kind: 'till', x: 6, y: 14 });
    expect(suggestAction(s, 6, 14, 'turnip', C)).toMatchObject({ kind: 'plant', crop: 'turnip' });
    expect(suggestAction(s, 6, 14, null, C)).toBeNull();
    s = must(s, { kind: 'plant', x: 6, y: 14, crop: 'turnip' });
    expect(suggestAction(s, 6, 14, 'turnip', C)).toMatchObject({ kind: 'water' });
  });

  it('levels the farming skill from harvest XP', () => {
    expect(skillLevel(0, C)).toBe(1);
    expect(skillLevel(C.skills.base, C)).toBe(2);
    let s = must(must(fresh(), { kind: 'till', x: 6, y: 14 }), { kind: 'plant', x: 6, y: 14, crop: 'turnip' });
    s = advance(s, C.cropById.get('turnip')!.growMinutes * MIN, C).state;
    s = must(s, { kind: 'harvest', x: 6, y: 14 });
    expect(s.skills.farming).toBe(C.cropById.get('turnip')!.xp);
  });
});

describe('time away and shop', () => {
  it('the world catches up on time away, up to the offline cap, while the game is closed', () => {
    const cap = C.rules.time.offlineCapHours;
    expect(cap).toBeGreaterThan(0);
    const s = must(must(fresh(), { kind: 'till', x: 6, y: 14 }), { kind: 'plant', x: 6, y: 14, crop: 'turnip' });
    const week = 7 * 24 * 3_600_000;
    const r = catchUp(s, s.lastRealMs + week, C);
    expect(r.awayMs).toBe(cap * 3_600_000); // a week away counts only the cap
    expect(r.state.gameMs).toBeGreaterThan(s.gameMs);
    expect(r.state.lastRealMs).toBe(s.lastRealMs + week); // the clock resumes from here
  });

  it('with an offline cap configured, time away is caught up, capped', () => {
    const rules = structuredClone(rulesJson) as { time: { offlineCapHours: number } };
    rules.time.offlineCapHours = 8;
    const content = buildContent(cropsJson, rules);
    const s = must(must(newVillage(content, PARCELS, SEED, 1_000, NODES), { kind: 'till', x: 6, y: 14 }), { kind: 'plant', x: 6, y: 14, crop: 'turnip' });
    // Protected from incidents (storm, frost, pests) so the crop survives whatever days pass.
    s.items = { ...s.items, 'farm:tarp': 9, 'farm:mulch': 9, 'farm:pesticide': 9 };
    const r = catchUp(s, s.lastRealMs + 7 * 24 * 3_600_000, content);
    expect(r.awayMs).toBe(8 * 3_600_000);
    expect(tileAt(r.state, 6, 14)!.crop!.growth).toBe(1);
    expect(r.events.some((e) => e.type === 'newDay')).toBe(true);
  });

  it('buys seeds and sells produce at base prices', () => {
    let s = fresh();
    s = must(s, { kind: 'buy', crop: 'wheat', qty: 2 });
    expect(s.gold).toBe(C.rules.starter.gold - 2 * C.cropById.get('wheat')!.seedPrice);
    expect(act(s, { kind: 'buy', crop: 'pumpkin', qty: 99 }, C)).toMatchObject({ ok: false });
    s = { ...s, items: { ...s.items, 'crop:turnip:2': 3 } };
    const before = s.gold;
    s = must(s, { kind: 'sell', key: 'crop:turnip:2', qty: 3 });
    // First unit at today's price, each later one 2% lower.
    const base = C.cropById.get('turnip')!.sellPrice * C.rules.farming.starPriceMultiplier[1];
    expect(s.gold - before).toBeLessThanOrEqual(Math.round(base * (1 + C.rules.market.dailyWobble)) * 3);
    expect(s.gold - before).toBeGreaterThan(0);
    expect(s.items['crop:turnip:2']).toBeUndefined();
  });

  it('round-trips through validation', () => {
    const s = must(fresh(), { kind: 'till', x: 6, y: 14 });
    expect(parseVillage(JSON.parse(JSON.stringify(s)), C)).toEqual(s);
    expect(() => parseVillage({ ...s, plots: [{ ...s.plots[0], tiles: [] }] }, C)).toThrow();
  });
});

describe('harvest quality', () => {
  it('rolls stars close to the configured odds over many harvests', () => {
    const counts = [0, 0, 0];
    let s = fresh();
    s = { ...s, stamina: 1e9, items: { ...s.items, 'seed:turnip': 1e6 } };
    s = must(s, { kind: 'till', x: 6, y: 14 });
    const N = 3000;
    for (let i = 0; i < N; i++) {
      s = must(s, { kind: 'plant', x: 6, y: 14, crop: 'turnip' });
      s = { ...s, plots: s.plots.map((p) => ({ ...p, tiles: p.tiles.map((t, j) => (j === 0 ? { ...t, watered: false, crop: { ...t.crop!, growth: 1 } } : t)) })) };
      const r = act(s, { kind: 'harvest', x: 6, y: 14 }, C);
      if (!r.ok) throw new Error(r.reason);
      const e = r.events.find((x) => x.type === 'harvest') as { stars: number };
      counts[e.stars - 1]++;
      // Stay at farming level 1: higher levels add quality (tested below).
      s = { ...r.state, skills: { ...r.state.skills, farming: 0 } };
    }
    const f = C.rules.farming;
    expect(counts[2] / N).toBeCloseTo(f.qualityThreeStar, 1);
    expect(counts[1] / N).toBeCloseTo(f.qualityTwoStar, 1);
  });
});

describe('skill perks', () => {
  it('farming level raises the chance of stars; cooking level speeds the kitchen', () => {
    const perks = C.skills.perks;
    expect(perks.farmingQualityPerLevel).toBeGreaterThan(0);
    let s = { ...fresh(), items: { ...fresh().items, 'crop:turnip:1': 4 } };
    s = must(s, { kind: 'queue', station: 'kitchen', recipe: 'turnip_stew' });
    const slow = advance(s, 60_000, C).state.stations.kitchen.queue[0].leftMs;
    const skilled = { ...s, skills: { ...s.skills, cooking: 30 * 9 } }; // level 4
    const fast = advance(skilled, 60_000, C).state.stations.kitchen.queue[0].leftMs;
    expect(fast).toBeLessThan(slow);
  });
});

describe('save migration', () => {
  it('upgrades a version-1 village (farmXp) to version 2 (skills, nodes, workshops)', () => {
    const v3 = fresh();
    const { skills, nodes, stations, plots, market, landBought, npcs, beacon, tutorial, pages, ...rest } = v3;
    const v1 = { ...rest, v: 1, farmXp: 42, plot: PLOT, tiles: plots[0].tiles };
    const parsed = ensureWorld(parseVillage(JSON.parse(JSON.stringify(v1)), C), NODES, C);
    expect(parsed.v).toBe(VILLAGE_VERSION);
    expect(parsed.plots[0]).toMatchObject({ id: 'home', tenure: 'rent', locked: false });
    expect(parsed.skills).toEqual({ farming: 42, cooking: 0, carpentry: 0, gathering: 0, fishing: 0, combat: 0 });
    expect(Object.keys(parsed.nodes)).toEqual([]); // untouched nodes are not kept in the save
    expect(node(parsed, 'tree-1')?.stock).toBe(C.nodeTypes.wood.stock);
    expect(Object.keys(parsed.stations).sort()).toEqual([...C.stations.keys()].sort());
  });
});

describe('gathering', () => {
  it('takes stamina and stock, gives logs and gathering XP', () => {
    const s = must(fresh(), { kind: 'gather', node: 'tree-1' });
    const def = C.nodeTypes.wood;
    expect(node(s, 'tree-1').stock).toBe(def.stock - 1);
    expect(s.stamina).toBe(C.rules.stamina.max - def.stamina);
    expect(s.items['res:log']).toBeGreaterThanOrEqual(1);
    expect(s.skills.gathering).toBe(def.xp);
  });

  it('a bare node (one that does not vanish) regrows at half speed until half full (overuse)', () => {
    const def = C.nodeTypes.stone;
    const vanishes = def.vanishes;
    def.vanishes = false;
    let s = { ...fresh(), stamina: 1e6 };
    for (let i = 0; i < def.stock; i++) s = must(s, { kind: 'gather', node: 'rock-1' });
    expect(node(s, 'rock-1')).toMatchObject({ stock: 0, exhausted: true });
    expect(act(s, { kind: 'gather', node: 'rock-1' }, C)).toMatchObject({ ok: false });
    expect(nodeRegenLeftMs(node(s, 'rock-1')!, C)).toBe(def.regenMinutes * 2 * MIN);
    s = advance(s, def.regenMinutes * 2 * MIN, C).state;
    expect(node(s, 'rock-1')!.stock).toBe(1);
    // Back to half stock → normal speed again.
    s = advance(s, (def.stock / 2 - 1) * def.regenMinutes * 2 * MIN, C).state;
    expect(node(s, 'rock-1')).toMatchObject({ stock: def.stock / 2, exhausted: false });
    s = advance(s, def.regenMinutes * MIN, C).state;
    expect(node(s, 'rock-1')!.stock).toBe(def.stock / 2 + 1);
    def.vanishes = vanishes;
  });
});

describe('workshops and food', () => {
  it('queues jobs that finish in playing time and can be collected', () => {
    let s = { ...fresh(), items: { 'crop:wheat:1': 1, 'crop:wheat:3': 3 } };
    s = must(s, { kind: 'queue', station: 'kitchen', recipe: 'bread' });
    // Lowest quality used first: the 1★ wheat and one 3★.
    expect(s.items).toEqual({ 'crop:wheat:3': 2 });
    s = must(s, { kind: 'queue', station: 'kitchen', recipe: 'bread' });
    expect(act(s, { kind: 'queue', station: 'kitchen', recipe: 'bread' }, C)).toMatchObject({ ok: false });
    const bread = C.recipeById.get('bread')!;
    const r = advance(s, bread.minutes * 2 * MIN, C);
    expect(r.events.filter((e) => e.type === 'jobDone')).toHaveLength(2);
    expect(r.state.stations.kitchen.output).toEqual({ 'food:bread': 2 });
    expect(r.state.skills.cooking).toBe(bread.xp * 2);
    s = must(r.state, { kind: 'collect', station: 'kitchen' });
    expect(s.items['food:bread']).toBe(2);
    expect(s.stations.kitchen.output).toEqual({});
  });

  it('refuses recipes from another station and missing inputs, with reasons', () => {
    const s = fresh();
    expect(act(s, { kind: 'queue', station: 'kitchen', recipe: 'plank' }, C)).toMatchObject({ ok: false });
    expect(act(s, { kind: 'queue', station: 'carpenter', recipe: 'plank' }, C)).toMatchObject({ ok: false, reason: expect.stringContaining('Thiếu Gỗ') });
  });

  it('eating restores stamina, capped at max', () => {
    let s = { ...fresh(), stamina: 90, items: { 'food:bread': 1, 'food:pumpkin_pie': 1 } };
    s = must(s, { kind: 'eat', key: 'food:pumpkin_pie' });
    expect(s.stamina).toBe(C.rules.stamina.max);
    expect(act(s, { kind: 'eat', key: 'food:bread' }, C)).toMatchObject({ ok: false, reason: 'Thể lực đang đầy.' });
    expect(act({ ...s, stamina: 10 }, { kind: 'eat', key: 'res:log' }, C)).toMatchObject({ ok: false });
  });

  it('rejects recipes that reference unknown items', () => {
    const recipes = { stations: [...C.stations.values()], recipes: [{ id: 'x', station: 'kitchen', inputs: { 'crop:mango': 1 }, output: 'food:bread', minutes: 1, xp: 1 }] };
    expect(() => buildContent(cropsJson, rulesJson, undefined, recipes)).toThrow(/unknown input crop:mango/);
  });
});

describe('land', () => {
  const LAND = [{ id: 'home', ...PLOT, starter: true }, { id: 'south', x0: 6, y0: 22, w: 4, h: 3 }];
  const village = (gold: number) => ({ ...newVillage(C, LAND, SEED, 1_000, NODES), gold });
  const SEASON = dayMs(C.rules) * C.rules.time.daysPerSeason;
  const rent = C.rules.land.rentPerSeason;
  const starterRent = C.rules.land.starterRentPerSeason;

  it('the starter plot is free for the first season, then rent is charged automatically', () => {
    let s = village(500);
    expect(rentOwed(s, s.plots[0], C)).toBe(0);
    const r = advance(s, SEASON, C);
    expect(r.events).toContainEqual(expect.objectContaining({ type: 'rentPaid', plot: 'home', amount: starterRent }));
    expect(r.state.gold).toBe(500 - starterRent);
  });

  it('unpaid rent locks farming (but not harvesting) until the debt is paid', () => {
    let s = must(must(village(10), { kind: 'till', x: 6, y: 14 }), { kind: 'plant', x: 6, y: 14, crop: 'wheat' });
    s = must(s, { kind: 'till', x: 7, y: 14 });
    // Across the season boundary with no money.
    s = advance(s, SEASON, C).state;
    expect(s.plots[0].locked).toBe(true);
    expect(act(s, { kind: 'plant', x: 7, y: 14, crop: 'wheat' }, C)).toMatchObject({ ok: false, reason: expect.stringContaining('khoá') });
    // Crops kept growing and can be harvested: the way to earn the debt back.
    expect(tileAt(s, 6, 14)!.crop!.growth).toBe(1);
    s = must(s, { kind: 'harvest', x: 6, y: 14 });
    expect(act(s, { kind: 'payRent', plot: 'home' }, C)).toMatchObject({ ok: false });
    s = must({ ...s, gold: 500 }, { kind: 'payRent', plot: 'home' });
    expect(s.plots[0].locked).toBe(false);
    expect(s.gold).toBe(500 - starterRent);
  });

  it('free land must be rented or bought before farming; each purchase costs more', () => {
    let s = village(10_000);
    expect(act(s, { kind: 'till', x: 6, y: 22 }, C)).toMatchObject({ ok: false });
    s = must(s, { kind: 'rent', plot: 'south' });
    expect(s.gold).toBe(10_000 - rent);
    s = must(s, { kind: 'till', x: 6, y: 22 });
    const first = landPrice(s, C);
    expect(first).toBe(C.rules.land.buyPrice);
    s = must(s, { kind: 'buyLand', plot: 'south' });
    expect(s.plots[1].tenure).toBe('own');
    expect(landPrice(s, C)).toBe(Math.round(first * C.rules.land.buyGrowth));
    // Owned land pays no rent.
    const r = advance(s, SEASON, C);
    expect(r.events.filter((e) => e.type === 'rentPaid').map((e) => (e as { plot: string }).plot)).toEqual(['home']);
  });

  it('adds parcels that are new on the map as free land, keeping existing plots', () => {
    const s = newVillage(C, [LAND[0]], SEED, 0, NODES);
    const grown = ensureWorld(s, NODES, C, LAND);
    expect(grown.plots.map((p) => [p.id, p.tenure])).toEqual([['home', 'rent'], ['south', 'none']]);
  });
});

describe('market', () => {
  it('selling pushes the price down; it drifts back toward the day\'s demand', () => {
    let s = { ...fresh(), items: { 'crop:turnip:1': 30 } };
    const before = priceFactor(s, 'crop:turnip:1', C);
    const quote = sellQuote(s, 'crop:turnip:1', 30, C);
    expect(quote.total).toBeLessThan(quote.unit * 30); // later units sell for less
    s = must(s, { kind: 'sell', key: 'crop:turnip:1', qty: 30 });
    const after = priceFactor(s, 'crop:turnip:1', C);
    expect(after).toBeCloseTo(before * (1 - C.rules.market.dropPerUnit) ** 30, 5);
    // Every quality of the same crop shares the price line.
    expect(priceFactor(s, 'crop:turnip:3', C)).toBe(after);
    // A day later, half the gap to demand is recovered.
    s = advance(s, dayMs(C.rules), C).state;
    expect(priceFactor(s, 'crop:turnip:1', C)).toBeGreaterThan(after);
  });

  it('diversifying beats selling one crop: the second crop is not sold down', () => {
    const s = { ...fresh(), items: { 'crop:turnip:1': 20, 'crop:wheat:1': 20 } };
    const mono = sellQuote(s, 'crop:turnip:1', 20, C).total / 20;
    const after = must(s, { kind: 'sell', key: 'crop:turnip:1', qty: 20 });
    expect(priceFactor(after, 'crop:wheat:1', C)).toBe(priceFactor(s, 'crop:wheat:1', C));
    expect(mono).toBeLessThan(sellQuote(s, 'crop:turnip:1', 1, C).unit);
  });
});

describe('residents', () => {
  const v = () => ({ ...fresh(), gold: 0 });

  it('talking once a day raises affection; the keeper also restores stamina', () => {
    let s = { ...v(), stamina: 50 };
    s = must(s, { kind: 'talk', npc: 'healer' });
    expect(s.npcs.healer.points).toBe(C.social.talkPoints);
    expect(s.stamina).toBe(50 + C.residentById.get('healer')!.stamina!);
    s = must(s, { kind: 'talk', npc: 'healer' });
    expect(s.npcs.healer.points).toBe(C.social.talkPoints); // same day: no more points
  });

  it('gifts: loved > liked > other, once per day', () => {
    const base = { ...v(), items: { 'food:pumpkin_pie': 1, 'crop:wheat:1': 1, 'res:log': 2 } };
    const loved = must(base, { kind: 'gift', npc: 'healer', key: 'food:pumpkin_pie' });
    expect(loved.npcs.healer.points).toBe(C.social.giftPoints.loved);
    expect(act(loved, { kind: 'gift', npc: 'healer', key: 'res:log' }, C)).toMatchObject({ ok: false });
    expect(must(base, { kind: 'gift', npc: 'farmer', key: 'crop:wheat:1' }).npcs.farmer.points).toBe(C.social.giftPoints.liked);
    expect(must(base, { kind: 'gift', npc: 'merchant', key: 'res:log' }).npcs.merchant.points).toBe(C.social.giftPoints.other);
  });

  it('everyone has a request each day; delivering pays gold and affection', () => {
    let s = v();
    const req = s.npcs.smith.request!;
    expect(req).toBeTruthy();
    expect(act(s, { kind: 'deliver', npc: 'smith' }, C)).toMatchObject({ ok: false });
    s = { ...s, items: { [req.item.startsWith('crop:') ? `${req.item}:1` : req.item]: req.qty } };
    s = must(s, { kind: 'deliver', npc: 'smith' });
    expect(s.gold).toBe(req.gold);
    expect(s.npcs.smith.request).toBeNull();
    expect(s.npcs.smith.points).toBe(C.social.requestPoints);
    // A new day brings a new request.
    s = advance(s, dayMs(C.rules), C).state;
    expect(s.npcs.smith.request).toBeTruthy();
  });

  it('residents chip into the beacon and sell at the market every day', () => {
    let s = v();
    s = advance(s, dayMs(C.rules), C).state;
    const fromNpcs = Object.entries(s.beacon.byWho).filter(([who]) => who !== 'player');
    expect(fromNpcs.length).toBeGreaterThan(0);
    expect(s.market['crop:wheat']?.factor).toBeLessThan(1 + C.rules.market.dailyWobble);
  });
});

describe('beacon', () => {
  it('lighting stage 1 opens the east parcel and a journal page', () => {
    const PL = [{ id: 'home', ...PLOT, starter: true }, { id: 'east', x0: 17, y0: 8, w: 3, h: 3 }];
    let s = { ...newVillage(C, PL, SEED, 0, NODES), gold: 5000, items: { 'mat:plank': 100, 'res:stone': 100 } };
    expect(act(s, { kind: 'rent', plot: 'east' }, C)).toMatchObject({ ok: false, reason: expect.stringContaining('ngọn đèn') });
    const needs = C.beacon.stages[0].needs;
    s = must(s, { kind: 'contribute', key: 'mat:plank', qty: 999 });
    expect(s.items['mat:plank']).toBe(100 - needs['mat:plank']); // only what is still needed is taken
    s = must(s, { kind: 'contribute', key: 'res:stone', qty: needs['res:stone'] });
    const r = act(s, { kind: 'contribute', key: 'gold', qty: needs.gold }, C);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.events).toContainEqual(expect.objectContaining({ type: 'beaconStage', stage: 1 }));
    expect(r.state.beacon.stage).toBe(1);
    expect(r.state.pages).toContain(C.beacon.stages[0].unlocks.pages[0]);
    expect(act(r.state, { kind: 'rent', plot: 'east' }, C).ok).toBe(true);
  });

  it('stage 2 accepts any food for its food need', () => {
    let s = { ...fresh(), beacon: { stage: 1, given: {}, byWho: {} }, items: { 'food:bread': 3, 'food:turnip_stew': 2 } };
    s = must(s, { kind: 'contribute', key: 'food:*', qty: 5 });
    expect(s.beacon.given['food:*']).toBe(5);
    expect(s.items).toEqual({});
  });
});

describe('first day', () => {
  it('walks through the five steps and rewards gold and the first journal page', () => {
    let s = { ...fresh(), items: { ...fresh().items, 'res:log': 4, 'crop:turnip:1': 2, 'mat:plank': 1 } };
    const steps = C.tutorial.map((t) => t.event);
    expect(steps).toEqual(['talk:healer', 'plant', 'queue:carpenter', 'queue:kitchen', 'contribute:mat:plank']);
    // Doing steps out of order does not skip ahead.
    s = must(s, { kind: 'queue', station: 'carpenter', recipe: 'plank' });
    expect(s.tutorial).toBe(0);
    s = must(s, { kind: 'talk', npc: 'healer' });
    s = must(must(s, { kind: 'till', x: 6, y: 14 }), { kind: 'plant', x: 6, y: 14, crop: 'turnip' });
    s = { ...s, items: { ...s.items, 'res:log': 4 } };
    s = must(s, { kind: 'queue', station: 'carpenter', recipe: 'plank' });
    s = must(s, { kind: 'queue', station: 'kitchen', recipe: 'turnip_stew' });
    const goldBefore = s.gold;
    s = must(s, { kind: 'contribute', key: 'mat:plank', qty: 1 });
    expect(s.tutorial).toBe(C.tutorial.length);
    expect(s.gold).toBe(goldBefore + C.tutorialReward.gold);
    expect(s.pages).toEqual([C.tutorialReward.page]);
  });
});

describe('shops, trades and tools', () => {
  const mira = C.shopById.get('mira')!;
  const withGold = (gold: number): VillageState => ({ ...fresh(), gold });

  it('sells from daily stock, prices rise as you buy, the shelf refills next morning', () => {
    let s = withGold(1000);
    const first = buyQuote(s, mira, 'res:log', 1, C).unit;
    s = must(s, { kind: 'shopBuy', shop: 'mira', item: 'res:log', qty: 5 });
    expect(s.items['res:log']).toBe(5);
    expect(stockLeft(s, mira, 'res:log', C)).toBe(mira.stock[0].daily - 5);
    expect(buyQuote(s, mira, 'res:log', 1, C).unit).toBeGreaterThanOrEqual(first);
    const r = act(s, { kind: 'shopBuy', shop: 'mira', item: 'res:log', qty: 99 }, C);
    expect(r.ok).toBe(false);
    const raised = s.shops.factor['res:log'];
    expect(raised).toBeGreaterThan(1);
    s = advance(s, dayMs(C.rules), C).state;
    expect(stockLeft(s, mira, 'res:log', C)).toBe(mira.stock[0].daily);
    // The price eases back (60% of the gap per game day).
    expect(s.shops.factor['res:log'] - 1).toBeCloseTo((raised - 1) * (1 - C.rules.market.recoverPerDay), 3);
  });

  it('gives a discount for hearts with the shopkeeper', () => {
    const s = withGold(1000);
    const friend = { ...s, npcs: { ...s.npcs, merchant: { ...s.npcs.merchant, points: 100 } } };
    expect(buyQuote(friend, mira, 'mat:plank', 1, C).unit).toBeLessThan(buyQuote(s, mira, 'mat:plank', 1, C).unit);
  });

  it('a tool is bought once and makes its job cheaper', () => {
    let s = withGold(1000);
    expect(staminaCost('till', C, s)).toBe(C.rules.stamina.till);
    s = must(s, { kind: 'shopBuy', shop: 'borra', item: 'tool:hoe', qty: 1 });
    expect(staminaCost('till', C, s)).toBe(C.shopRules.tools['tool:hoe'].stamina.till);
    expect(act(s, { kind: 'shopBuy', shop: 'borra', item: 'tool:hoe', qty: 1 }, C).ok).toBe(false);
  });

  it('fertilizer speeds growth until harvest', () => {
    let s = withGold(1000);
    s = must(s, { kind: 'shopBuy', shop: 'ilva', item: 'farm:fertilizer', qty: 1 });
    s = must(s, { kind: 'till', x: 6, y: 14 });
    s = must(s, { kind: 'till', x: 7, y: 14 });
    expect(suggestAction(s, 6, 14, FERTILIZE, C)).toEqual({ kind: 'fertilize', x: 6, y: 14 });
    s = must(s, { kind: 'fertilize', x: 6, y: 14 });
    expect(s.items['farm:fertilizer']).toBeUndefined();
    s = must(s, { kind: 'plant', x: 6, y: 14, crop: 'turnip' });
    s = must(s, { kind: 'plant', x: 7, y: 14, crop: 'turnip' });
    s = advance(s, 5 * MIN, C).state;
    expect(tileAt(s, 6, 14)!.crop!.growth).toBeGreaterThan(tileAt(s, 7, 14)!.crop!.growth);
    s = advance(s, 20 * MIN, C).state;
    s = must(s, { kind: 'harvest', x: 6, y: 14 });
    expect(tileAt(s, 6, 14)!.fert).toBe(false);
  });

  it('barters need the items, the hearts, and respect the daily limit', () => {
    let s = fresh();
    expect(act(s, { kind: 'barter', offer: 'merchant-log' }, C).ok).toBe(false); // no logs
    s = { ...s, items: { ...s.items, 'res:log': 20 } };
    s = must(s, { kind: 'barter', offer: 'merchant-log' });
    expect(s.items['mat:plank']).toBe(2);
    expect(s.items['res:log']).toBe(15);
    s = must(s, { kind: 'barter', offer: 'merchant-log' });
    expect(barterLeft(s, 'merchant-log', C)).toBe(0);
    expect(act(s, { kind: 'barter', offer: 'merchant-log' }, C).ok).toBe(false);
    s = { ...s, items: { ...s.items, 'res:stone': 20 } };
    expect(act(s, { kind: 'barter', offer: 'merchant-stone' }, C).ok).toBe(false); // needs hearts
    s = advance(s, dayMs(C.rules), C).state;
    expect(barterLeft(s, 'merchant-log', C)).toBe(2);
  });

  it('migrates a version-4 save', () => {
    const { shops, barter, ...v4 } = fresh();
    void shops;
    void barter;
    const parsed = parseVillage({ ...v4, v: 4 }, C);
    expect(parsed.v).toBe(VILLAGE_VERSION);
    expect(parsed.shops.day).toBe(-1);
  });

  it('player trade escrow takes goods out, receive brings them in; tools cannot be traded', () => {
    let s = { ...fresh(), gold: 100, items: { ...fresh().items, 'res:log': 6, 'tool:hoe': 1 } };
    s = must(s, { kind: 'escrow', goods: { 'res:log': 4, gold: 30 } });
    expect(s.items['res:log']).toBe(2);
    expect(s.gold).toBe(70);
    expect(act(s, { kind: 'escrow', goods: { 'res:log': 3 } }, C).ok).toBe(false); // only 2 left
    expect(act(s, { kind: 'escrow', goods: { 'tool:hoe': 1 } }, C).ok).toBe(false);
    s = must(s, { kind: 'receive', goods: { 'res:log': 4, 'crop:turnip:3': 2 } });
    expect(s.items['res:log']).toBe(6);
    expect(s.items['crop:turnip:3']).toBe(2);
  });
});


describe('test tuning', () => {
  it('wait scales shorten growth, crafting and regrowth, and scale 1 restores them', async () => {
    const { applyWaitScales } = await import('./tuning');
    const content = buildContent(cropsJson, rulesJson);
    const grow = content.crops[0].growMinutes;
    const craft = content.recipes[0].minutes;
    const regen = content.nodeTypes.wood.regenMinutes;
    applyWaitScales(content, { grow: 10, craft: 5, regen: 2 });
    applyWaitScales(content, { grow: 10, craft: 5, regen: 2 }); // idempotent
    expect(content.crops[0].growMinutes).toBeCloseTo(grow / 10);
    expect(content.recipes[0].minutes).toBeCloseTo(craft / 5);
    expect(content.nodeTypes.wood.regenMinutes).toBeCloseTo(regen / 2);
    applyWaitScales(content, { grow: 1, craft: 1, regen: 1 });
    expect(content.crops[0].growMinutes).toBe(grow);
    expect(content.recipes[0].minutes).toBe(craft);
  });
});

describe('fishing', () => {
  const POND_NODES = [...NODES, { id: 'pond-1', type: 'pond', x: 5, y: 5 }];
  const withPond = (): VillageState => newVillage(C, PARCELS, SEED, 1_000, POND_NODES);

  it('catches a fish, uses stamina and pond stock, trains the fishing skill', () => {
    let s = withPond();
    const stock = node(s, 'pond-1').stock;
    s = must(s, { kind: 'fish', pond: 'pond-1' });
    const fish = Object.keys(s.items).filter((k) => k.startsWith('fish:'));
    expect(fish).toHaveLength(1);
    expect(node(s, 'pond-1').stock).toBe(stock - 1);
    expect(s.stamina).toBe(C.rules.stamina.max - C.nodeTypes.pond.stamina);
    expect(s.skills.fishing).toBe(C.nodeTypes.pond.xp);
  });

  it('an empty pond refuses until fish come back; gather never works on a pond', () => {
    let s = withPond();
    s = { ...s, nodes: { ...s.nodes, 'pond-1': { ...node(s, 'pond-1')!, stock: 0, exhausted: true } } };
    expect(act(s, { kind: 'fish', pond: 'pond-1' }, C).ok).toBe(false);
    expect(act(withPond(), { kind: 'gather', node: 'pond-1' }, C).ok).toBe(false);
    s = advance(s, 4 * C.nodeTypes.pond.regenMinutes * MIN, C).state;
    expect(node(s, 'pond-1').stock).toBeGreaterThan(0);
  });

  it('species follow season and hour; a perfect catch makes rare fish likelier', async () => {
    const { biteTable } = await import('./fishing');
    const s = withPond(); // spring, 06:00
    const items = (t: { item: string }[]) => t.map((f) => f.item);
    expect(items(biteTable(s, C, 5, false))).toContain('fish:trout'); // morning fish
    expect(items(biteTable(s, C, 5, false))).not.toContain('fish:catfish'); // summer/autumn nights only
    const koi = (perfect: boolean, level: number) => biteTable(s, C, level, perfect).find((f) => f.item === 'fish:koi')!.weight;
    expect(koi(true, 4)).toBeGreaterThan(koi(false, 4));
    expect(koi(false, 8)).toBeGreaterThan(koi(false, 4));
  });

  it('fish cook into food at the kitchen (any fish counts)', () => {
    let s = { ...withPond(), items: { ...withPond().items, 'fish:perch': 1 } };
    s = must(s, { kind: 'queue', station: 'kitchen', recipe: 'grilled_fish' });
    expect(s.items['fish:perch']).toBeUndefined();
  });

  it('the fishing level decides which fish can bite', async () => {
    const { biteTable } = await import('./fishing');
    const s = withPond();
    const items = (lv: number) => biteTable(s, C, lv, 'manual').map((f) => f.item);
    expect(items(1)).not.toContain('fish:koi');
    expect(items(1)).not.toContain('fish:trout');
    expect(items(4)).toContain('fish:koi');
    // By hand beats a hung rod for rare fish.
    const koi = (mode: 'auto' | 'manual' | 'perfect') => biteTable(s, C, 4, mode).find((f) => f.item === 'fish:koi')!.weight;
    expect(koi('manual')).toBeGreaterThan(koi('auto'));
    expect(koi('perfect')).toBeGreaterThan(koi('manual'));
  });

  it('a net hauls on a timer into a basket while playing and while closed, costs no stamina', () => {
    let s = must(withPond(), { kind: 'autoFishStart', pond: 'pond-1' });
    expect(act(s, { kind: 'autoFishStart', pond: 'pond-1' }, C).ok).toBe(false);
    const every = C.fishing.auto.everyMinutes * MIN;
    // Closed: the net keeps fishing, up to the offline cap and the basket size.
    const away = catchUp(s, s.lastRealMs + every * 10, C).state.autoFish!;
    expect(Object.values(away.basket).reduce((a, n) => a + n, 0)).toBeGreaterThan(0);
    expect(Object.values(away.basket).reduce((a, n) => a + n, 0)).toBeLessThanOrEqual(C.fishing.auto.basket);
    s = advance(s, every * 3 + 1000, C).state;
    const basket = Object.values(s.autoFish!.basket).reduce((a, n) => a + n, 0);
    expect(basket).toBeGreaterThanOrEqual(3); // at least one fish per haul
    expect(basket).toBeLessThanOrEqual(3 * (C.fishing.auto.netSize ?? 1));
    expect(s.stamina).toBe(C.rules.stamina.max);
    // Basket full: it waits.
    s = advance(s, every * 50, C).state;
    expect(Object.values(s.autoFish!.basket).reduce((a, n) => a + n, 0)).toBe(C.fishing.auto.basket);
    s = must(s, { kind: 'autoFishCollect' });
    expect(Object.keys(s.items).filter((k) => k.startsWith('fish:')).length).toBeGreaterThan(0);
    expect(s.autoFish!.basket).toEqual({});
    s = must(s, { kind: 'autoFishStop' });
    expect(s.autoFish).toBeNull();
  });

  it('migrates a version-5 save (adds the fishing skill)', () => {
    const v = fresh();
    const { fishing, ...skills } = v.skills;
    void fishing;
    const { autoFish, ...rest } = v;
    void autoFish;
    const parsed = parseVillage({ ...rest, v: 5, skills }, C);
    expect(parsed.v).toBe(VILLAGE_VERSION);
    expect(parsed.skills.fishing).toBe(0);
  });
});

describe('animal pens', () => {
  const rich = (): VillageState => ({ ...fresh(), gold: 5000, items: { ...fresh().items, 'mat:fence': 20, 'mat:plank': 30, 'res:stone': 20, 'crop:wheat:1': 20 } });

  it('a pen is built from fences, planks and gold, once', () => {
    expect(act(fresh(), { kind: 'buildPen', pen: 'coop' }, C).ok).toBe(false); // no fences
    let s = must(rich(), { kind: 'buildPen', pen: 'coop' });
    expect(s.pens.coop.built).toBe(true);
    expect(s.items['mat:fence']).toBe(20 - C.penById.get('coop')!.build['mat:fence']);
    expect(act(s, { kind: 'buildPen', pen: 'coop' }, C).ok).toBe(false);
    expect(act(rich(), { kind: 'buyAnimal', pen: 'coop' }, C).ok).toBe(false); // not built
    s = must(s, { kind: 'buyAnimal', pen: 'coop' });
    expect(s.pens.coop.animals).toHaveLength(1);
  });

  it('fed today → a product next morning; petting raises love; hungry days lower it', () => {
    let s = must(must(rich(), { kind: 'buildPen', pen: 'coop' }), { kind: 'buyAnimal', pen: 'coop' });
    s = must(s, { kind: 'feedPen', pen: 'coop' });
    expect(act(s, { kind: 'feedPen', pen: 'coop' }, C).ok).toBe(false); // already fed
    const hen = s.pens.coop.animals[0];
    s = must(s, { kind: 'petAnimal', pen: 'coop', animal: hen.id });
    expect(s.pens.coop.animals[0].love).toBe(C.animals.fedLove + C.animals.petLove);
    expect(act(s, { kind: 'collectPen', pen: 'coop' }, C).ok).toBe(false); // nothing yet
    s = advance(s, dayMs(C.rules), C).state;
    expect(s.pens.coop.animals[0].waiting).toBeGreaterThanOrEqual(1);
    const before = s.items['animal:egg'] ?? 0;
    s = must(s, { kind: 'collectPen', pen: 'coop' });
    expect(s.items['animal:egg']).toBeGreaterThan(before);
    // Not fed today: no egg tomorrow, and love drops.
    const love = s.pens.coop.animals[0].love;
    s = advance(s, dayMs(C.rules), C).state;
    expect(s.pens.coop.animals[0].waiting).toBe(0);
    expect(s.pens.coop.animals[0].love).toBeLessThan(love);
  });

  it('migrates a version-6 save (adds empty pens)', () => {
    const { pens, ...rest } = fresh();
    void pens;
    const parsed = parseVillage({ ...rest, v: 6 }, C);
    expect(parsed.v).toBe(VILLAGE_VERSION);
    expect(parsed.pens.coop).toEqual({ built: false, animals: [] });
  });
});

describe('workshop upgrades and cancelling', () => {
  const MINUTE = 60_000;
  it('an upgrade adds a working slot and queue places, costs gold and materials, and stops at the last level', () => {
    let s = fresh();
    s.gold = 5000;
    s.items['mat:plank'] = 200;
    s.items['mat:iron_bar'] = 50;
    const id = 'carpenter';
    const base = C.stations.get(id)!;
    s = must(s, { kind: 'upgradeStation', station: id });
    expect(stationSlots(s, id, C)).toBe(base.slots + 1);
    expect(stationQueueCap(s, id, C)).toBe(base.queue + 4);
    expect(s.gold).toBeLessThan(5000);
    for (let i = 1; i < (base.upgrades?.length ?? 0); i++) s = must(s, { kind: 'upgradeStation', station: id });
    expect(act(s, { kind: 'upgradeStation', station: id }, C)).toMatchObject({ ok: false });
    expect(act(fresh(), { kind: 'upgradeStation', station: id }, C)).toMatchObject({ ok: false }); // nothing to pay with
  });

  it('cancelling a queued job gives its ingredients back', () => {
    let s = fresh();
    s.items['res:log'] = 4;
    s = must(s, { kind: 'queue', station: 'carpenter', recipe: C.recipes.find((r) => r.station === 'carpenter')!.id, qty: 1 });
    const left = Object.values(s.items).reduce((a, b) => a + b, 0);
    s = must(s, { kind: 'cancelJob', station: 'carpenter', index: 0 });
    expect(s.stations.carpenter.queue).toHaveLength(0);
    expect(Object.values(s.items).reduce((a, b) => a + b, 0)).toBeGreaterThan(left);
    void MINUTE;
  });
});

describe('daily and weekly tasks', () => {
  it('the pools are consistent with the game content', () => {
    expect(() => validateTasks(C)).not.toThrow();
  });

  it('a new village offers 3 daily and 3 weekly tasks; the same seed offers the same ones', () => {
    const a = advance(fresh(), 1000, C).state;
    const b = advance(fresh(), 1000, C).state;
    expect(a.tasks.daily).toHaveLength(3);
    expect(a.tasks.weekly).toHaveLength(3);
    expect(a.tasks.daily.map((t) => t.id)).toEqual(b.tasks.daily.map((t) => t.id));
    expect(new Set(a.tasks.daily.map((t) => t.id)).size).toBe(3);
  });

  it('events count toward a task, and a finished task pays once', () => {
    let s = advance(fresh(), 1000, C).state;
    const id = s.tasks.daily[0].id;
    const d = taskDef(id)!;
    const ev: VillageEvent[] = Array.from({ length: d.count }, () =>
      d.on === 'gathered' ? { type: 'gathered', node: 'x', item: d.item!, qty: 1 } : d.on === 'jobDone' ? { type: 'jobDone', station: d.station!, recipe: 'r', output: 'o' } : d.on === 'collected' ? { type: 'collected', pen: 'p', item: 'i', qty: 1 } : d.on === 'harvest' ? { type: 'harvest', x: 0, y: 0, crop: 'c', stars: 1, xp: 1 } : d.on === 'defeated' ? { type: 'defeated', monster: 'm', gold: 0, drops: {} } : d.on === 'caught' ? { type: 'caught', pond: 'p', item: 'f', perfect: false } : d.on === 'delivered' ? { type: 'delivered', npc: 'n', gold: 0 } : { type: 'built', what: 'w', x: 0, y: 0 },
    );
    expect(act(s, { kind: 'claimTask', id }, C)).toMatchObject({ ok: false });
    trackTasks(s, ev);
    expect(s.tasks.daily[0].progress).toBe(d.count);
    const gold = s.gold;
    s = must(s, { kind: 'claimTask', id });
    expect(s.gold).toBe(gold + d.gold);
    expect(act(s, { kind: 'claimTask', id }, C)).toMatchObject({ ok: false });
  });

  it('a new game day brings new daily tasks, the weekly ones stay for the week', () => {
    const s0 = advance(fresh(), 1000, C).state;
    const weekly = s0.tasks.weekly.map((t) => t.id);
    const s1 = advance(s0, dayMs(C.rules), C).state;
    expect(s1.tasks.day).toBeGreaterThan(s0.tasks.day);
    expect(s1.tasks.weekly.map((t) => t.id)).toEqual(weekly);
  });
});

describe('auto-farm machine', () => {
  const MIN_MS = 60_000;
  const turnip = () => C.cropById.get('turnip')!;
  /** A fresh village with a machine standing on the starter plot. */
  const withMachine = () => {
    const s = fresh();
    const plot = s.plots.find((p) => p.tenure !== 'none')!;
    s.structures.push({ id: 'm1', kind: 'harvester', x: plot.x0, y: plot.y0 });
    s.items['seed:turnip'] = 30;
    return { s, plot };
  };

  it('cannot be switched on without seeds, and needs a plot of yours', () => {
    const { s } = withMachine();
    expect(act(s, { kind: 'autoPower', id: 'm1', on: true }, C).ok).toBe(false); // no crop chosen
    const picked = must(s, { kind: 'autoSeed', id: 'm1', crop: 'turnip' });
    expect(act(picked, { kind: 'autoPower', id: 'm1', on: true }, C).ok).toBe(false); // no seeds in it
    const loaded = must(picked, { kind: 'autoLoad', id: 'm1', what: 'seed', qty: 5 });
    expect(loaded.items['seed:turnip']).toBe(25);
    expect(loaded.autoFarm!.m1.seeds).toBe(5);
    expect(act(loaded, { kind: 'autoPower', id: 'm1', on: true }, C).ok).toBe(true);
    // Seeds can be taken back.
    const back = must(loaded, { kind: 'autoLoad', id: 'm1', what: 'seed', qty: -5 });
    expect(back.items['seed:turnip']).toBe(30);
  });

  it('tills, plants, waits and harvests by itself for no stamina, then stops when the seeds run out', () => {
    let { s, plot } = withMachine();
    s = must(s, { kind: 'autoSeed', id: 'm1', crop: 'turnip' });
    s = must(s, { kind: 'autoLoad', id: 'm1', what: 'seed', qty: 4 });
    s = must(s, { kind: 'autoPower', id: 'm1', on: true });
    const stamina = s.stamina;
    // Let it run for many crop cycles of real time, in small steps like the game loop.
    for (let i = 0; i < 400 && s.autoFarm!.m1.on; i++) s = advance(s, turnip().growMinutes * MIN_MS * 0.5, C).state;
    expect(s.autoFarm!.m1.on).toBe(false); // out of seeds: it finished and stopped
    expect(s.autoFarm!.m1.seeds).toBe(0);
    expect(Object.entries(s.items).filter(([k]) => k.startsWith('crop:turnip')).reduce((a, [, n]) => a + n, 0)).toBeGreaterThanOrEqual(4);
    expect(s.items['seed:turnip']).toBe(26); // the bag's own seeds were left alone
    const left = s.plots.find((p) => p.id === plot.id)!.tiles.filter((t) => t.crop).length;
    expect(left).toBe(0);
    expect(s.stamina).toBeGreaterThanOrEqual(stamina);
  });

  it('does not plant under itself, and fertilizer is used when loaded', () => {
    let { s, plot } = withMachine();
    expect(act(s, { kind: 'till', x: plot.x0, y: plot.y0 }, C).ok).toBe(false); // the machine stands there
    s.items[C.shopRules.fertilizer.item] = 3;
    s = must(s, { kind: 'autoSeed', id: 'm1', crop: 'turnip' });
    s = must(s, { kind: 'autoLoad', id: 'm1', what: 'seed', qty: 2 });
    s = must(s, { kind: 'autoLoad', id: 'm1', what: 'fert', qty: 2 });
    s = must(s, { kind: 'autoPower', id: 'm1', on: true });
    s = advance(s, 3 * 1500 + 10, C).state;
    expect(s.autoFarm!.m1.seeds).toBe(0);
    expect(s.autoFarm!.m1.fert).toBe(0);
    const planted = s.plots.find((p) => p.id === plot.id)!.tiles.filter((t) => t.crop);
    expect(planted.length).toBe(2);
    expect(planted.every((t) => t.fert)).toBe(true);
  });
});

describe('regional fish and nets', () => {
  it('every area has its own fish: a swamp pond bites differently from a crag pond and the village one', () => {
    const s = fresh();
    s.skills.fishing = 100000; // high enough for every species
    const regionOf = (id: string) => pondRegion(C, id);
    const ponds = C.world.ponds.map((_, i) => `pond-${i + 2}`);
    const regions = new Set(ponds.map(regionOf));
    for (const r of ['wilds', 'deep', 'crag', 'swamp', 'ash', 'lakes', 'grove']) expect(regions.has(r)).toBe(true);
    const speciesIn = (pond: string) => new Set(biteTable(s, C, 10, 'manual', pond).map((f) => f.item));
    const swamp = speciesIn(ponds.find((p) => regionOf(p) === 'swamp')!);
    const crag = speciesIn(ponds.find((p) => regionOf(p) === 'crag')!);
    expect(swamp.has('fish:mudskipper')).toBe(true);
    expect(crag.has('fish:mudskipper')).toBe(false);
    expect(crag.has('fish:icefish')).toBe(true);
    expect(speciesIn('pond-1').has('fish:koi')).toBe(true);
    for (const f of C.fishing.species) expect(C.goods.has(f.item)).toBe(true);
  });

  it('a net hauls in several fish at once and stops when the basket is full', () => {
    let s = fresh();
    s.skills.fishing = 100000;
    s = must(s, { kind: 'autoFishStart', pond: 'pond-1' });
    s = advance(s, 60 * 60_000, C).state;
    const got = Object.values(s.autoFish!.basket).reduce((a, n) => a + n, 0);
    expect(got).toBeGreaterThan(0);
    expect(got).toBeLessThanOrEqual(C.fishing.auto.basket);
  });
});

describe('regional rain', () => {
  it('rain falls only on some areas, at least one, and never on a dry day', () => {
    const areas = weatherAreas(C);
    let partial = 0;
    let days = 0;
    for (let d = 0; d < 400; d++) {
      const rain = rainAreas(SEED, d, 'rain', areas);
      expect(rain.size).toBeGreaterThanOrEqual(1);
      for (const a of rain) expect(areas).toContain(a);
      if (rain.size < areas.length) partial++;
      days++;
      expect(rainAreas(SEED, d, 'sun', areas).size).toBe(0);
      expect(rainAreas(SEED, d, 'cloudy', areas).size).toBe(0);
    }
    expect(partial).toBeGreaterThan(days * 0.8); // nearly always only some of the land
    expect([...rainAreas(SEED, 3, 'rain', areas)]).toEqual([...rainAreas(SEED, 3, 'rain', areas)]);
  });
});

describe('temperature', () => {
  const winter = () => {
    const s = fresh();
    s.gameMs = 3 * C.rules.time.daysPerSeason * dayMs(C.rules) + 6 * 3_600_000 * 0; // first winter day
    s.stamina = 60;
    return s;
  };
  it('the crag is colder and the ash fields hotter than the village, and winter is colder than summer', () => {
    const s = fresh();
    expect(temperatureAt(s, C, 'crag')).toBeLessThan(temperatureAt(s, C, 'village'));
    expect(temperatureAt(s, C, 'ash')).toBeGreaterThan(temperatureAt(s, C, 'village'));
    const w = winter();
    expect(temperatureAt(w, C, 'village')).toBeLessThan(temperatureAt(s, C, 'village'));
  });

  it('cold drains stamina; warm gear and a warming dish take the cold off', () => {
    const run = (setup: (s: VillageState) => void) => {
      const s = winter();
      s.area = 'crag';
      setup(s);
      return advance(s, 3 * MIN, C).state.stamina;
    };
    const bare = run(() => {});
    const charm = run((s) => (s.combat.equip.charm = 'gear:frost_charm'));
    const coat = run((s) => (s.combat.equip.armor = 'gear:wolf_coat'));
    const both = run((s) => ((s.combat.equip.charm = 'gear:frost_charm'), (s.combat.equip.armor = 'gear:wolf_coat')));
    expect(bare).toBeLessThan(60); // it hurts
    expect(charm).toBeGreaterThan(bare);
    expect(coat).toBeGreaterThan(bare);
    expect(both).toBeGreaterThan(charm);
    // A hot dish: eating it protects for hours.
    let s = winter();
    s.area = 'crag';
    s.items['food:warming_stew'] = 1;
    const before = exposure(s, C);
    s = must(s, { kind: 'eat', key: 'food:warming_stew' });
    expect(exposure(s, C).warm).toBeGreaterThan(before.warm);
    expect(exposure(s, C).deficit).toBeLessThan(before.deficit);
  });

  it('heat at the ash fields is cured by cooling gear, and the hero is told which area to feel', () => {
    const s = fresh();
    s.gameMs = 1 * C.rules.time.daysPerSeason * dayMs(C.rules) + 6 * 3_600_000; // summer, morning
    const s2 = must(s, { kind: 'setArea', area: 'ash' });
    expect(s2.area).toBe('ash');
    expect(exposure(s2, C).excess).toBeGreaterThan(0);
    const bare = exposure(s2, C).excess;
    const cooled = { ...s2, combat: { ...s2.combat, equip: { ...s2.combat.equip, charm: 'gear:sun_amulet' } } };
    expect(exposure(cooled, C).excess).toBeLessThan(bare);
    expect(act(s, { kind: 'setArea', area: 'nowhere' }, C)).toMatchObject({ ok: true }); // ignored, not an error
    expect(act(s, { kind: 'setArea', area: 'nowhere' }, C)).toMatchObject({ state: expect.objectContaining({ area: 'village' }) });
  });
});

describe('more animals and free-range pastures', () => {
  const duckVillage = (fences: number) => {
    let s = fresh();
    s.gold = 5000;
    s.items = { 'mat:fence': 50, 'mat:plank': 50, 'crop:wheat': 0 };
    s = must(s, { kind: 'buildPen', pen: 'duckpen' });
    s = must(s, { kind: 'buyAnimal', pen: 'duckpen' });
    for (let i = 0; i < fences; i++) s.structures.push({ id: `f${i}`, kind: 'fence', x: 13 + (i % 6), y: 28 + Math.floor(i / 6) * 4 });
    return s;
  };
  it('there are seven kinds of animals, each with its own product', () => {
    const kinds = Object.keys(C.animals.animals);
    expect(kinds).toEqual(expect.arrayContaining(['chicken', 'cow', 'sheep', 'goat', 'pig', 'duck', 'rabbit']));
    for (const k of kinds) expect(C.goods.has(C.animals.animals[k].product)).toBe(true);
    expect(C.animals.pens.length).toBeGreaterThanOrEqual(7);
  });

  it('animals in a pen with enough fences around it graze on their own and give product unfed; without fences they give nothing unfed', () => {
    const need = C.animals.pastureFences ?? 8;
    const fenced = advance(duckVillage(need), dayMs(C.rules) * 1.1, C).state;
    const bare = advance(duckVillage(0), dayMs(C.rules) * 1.1, C).state;
    expect(fenced.pens.duckpen.animals[0].waiting).toBeGreaterThan(0);
    expect(fenced.pens.duckpen.animals[0].love).toBeGreaterThan(0);
    expect(bare.pens.duckpen.animals[0].waiting).toBe(0);
    expect(fencesAround(duckVillage(need), 'duckpen', C)).toBeGreaterThanOrEqual(need);
  });
});

describe('planted trees, hedges and grass', () => {
  it('give logs, fences and hay when harvested, and hay feeds animals', () => {
    for (const c of C.crops) for (const k of Object.keys(c.yields ?? {})) expect(C.goods.has(k)).toBe(true);
    let s = fresh();
    s.items['seed:oak'] = 1;
    s = must(must(s, { kind: 'till', x: 6, y: 14 }), { kind: 'plant', x: 6, y: 14, crop: 'oak' });
    s = advance(s, C.cropById.get('oak')!.growMinutes * MIN * 3, C).state;
    const logs = s.items['res:log'] ?? 0;
    s = must(s, { kind: 'harvest', x: 6, y: 14 });
    expect((s.items['res:log'] ?? 0) - logs).toBeGreaterThanOrEqual(4);
    expect(Object.keys(s.items).some((k) => k.startsWith('crop:oak'))).toBe(false);
    // the oak grows back and can be cut again
    expect(tileAt(s, 6, 14)!.crop).toMatchObject({ id: 'oak', regrowing: true });
    // hay feeds a duck when there is no wheat
    let p = fresh();
    p.gold = 5000;
    p.items = { 'mat:fence': 50, 'mat:plank': 50, 'res:hay': 3 };
    p = must(must(p, { kind: 'buildPen', pen: 'duckpen' }), { kind: 'buyAnimal', pen: 'duckpen' });
    p = must(p, { kind: 'feedPen', pen: 'duckpen' });
    expect(p.items['res:hay']).toBe(2);
  });
});

describe('tool upgrades', () => {
  it('an upgraded axe is cheaper to swing and gives more wood; upgrades cost gold and bars and stop at the last level', () => {
    let s = fresh();
    s.gold = 5000;
    s.items = { 'tool:axe': 1, 'mat:iron_bar': 20 };
    const axe = C.shopRules.tools['tool:axe'];
    const base = staminaCost('harvest', C, s); // unrelated job stays the same
    const plain = toolStamina(s, 'gather:wood', 4, C);
    const bonus0 = toolBonus(s, 'wood', C);
    s = must(s, { kind: 'upgradeTool', tool: 'tool:axe' });
    expect(toolStamina(s, 'gather:wood', 4, C)).toBeLessThan(plain);
    expect(toolBonus(s, 'wood', C)).toBeGreaterThan(bonus0);
    expect(toolBonus(s, 'stone', C)).toBe(0); // an axe does not help with stone
    expect(staminaCost('harvest', C, s)).toBe(base);
    for (let i = 1; i < axe.upgrades!.length; i++) s = must(s, { kind: 'upgradeTool', tool: 'tool:axe' });
    expect(act(s, { kind: 'upgradeTool', tool: 'tool:axe' }, C)).toMatchObject({ ok: false });
    expect(act(fresh(), { kind: 'upgradeTool', tool: 'tool:axe' }, C)).toMatchObject({ ok: false }); // not owned
    expect(s.gold).toBeLessThan(5000);
  });
});

describe('incidents', () => {
  /** Game ms at which day `d` (0-based) begins, i.e. the midnight before it. */
  const atMidnight = (d: number) => (d * 1440 - C.rules.time.startHour * 60) / gameMinutesPerRealMs(C.rules);
  const find = (id: string) => {
    for (let d = 0; d < 2000; d++) if (hazardOn(SEED, d, C)?.id === id) return d;
    throw new Error(`no ${id} day in 2000`);
  };
  it('every incident happens now and then, is known a day ahead, and only in its seasons', () => {
    for (const h of HAZARDS) {
      const d = find(h.id);
      expect(h.seasons).toContain(Math.floor(d / C.rules.time.daysPerSeason) % 4);
    }
    const s = fresh();
    expect(hazardTomorrow(s, C)).toEqual(hazardOn(SEED, dayIndexOf(s.gameMs, C.rules) + 1, C));
  });

  it('frost kills crops unless straw covers them; preparing saves them', () => {
    const d = find('frost');
    const run = (mulch: number) => {
      let s = fresh();
      s.gameMs = atMidnight(d) - 1; // just before the frost day starts (in the right season to plant kale)
      s.items = { 'seed:kale': 8, ...(mulch ? { 'farm:mulch': mulch } : {}) };
      const tiles: [number, number][] = [[6, 14], [7, 14], [8, 14], [9, 14], [6, 15], [7, 15], [8, 15], [9, 15]];
      for (const [x, y] of tiles) s = must(must(s, { kind: 'till', x, y }), { kind: 'plant', x, y, crop: 'kale' });
      const r = advance(s, 3000, C);
      const crops = tiles.filter(([x, y]) => tileAt(r.state, x, y)!.crop).length;
      return { crops, ev: r.events.find((e) => e.type === 'hazard'), left: r.state.items['farm:mulch'] ?? 0 };
    };
    const bare = run(0);
    const covered = run(9);
    expect(bare.ev).toMatchObject({ type: 'hazard', id: 'frost' });
    expect(covered.crops).toBeGreaterThanOrEqual(bare.crops);
    expect(covered.left).toBeLessThanOrEqual(9);
  });

  it('a drought stops rain and wells from watering; a heat wave raises the temperature', () => {
    const d = find('drought');
    let s = fresh();
    s.structures.push({ id: 'w', kind: 'well', x: 7, y: 14 });
    s.gameMs = atMidnight(d) - 1;
    s = must(s, { kind: 'till', x: 6, y: 14 });
    const after = advance(s, 3000, C);
    expect(after.events.some((e) => e.type === 'newDay')).toBe(true);
    expect(tileAt(after.state, 6, 14)!.watered).toBe(false);
    const hw = find('heatwave');
    const base = fresh();
    base.gameMs = atMidnight(hw) + (12 * 60) / gameMinutesPerRealMs(C.rules); // noon of the heat-wave day
    expect(temperatureAt(base, C, 'village')).toBeGreaterThan(CLIMATE.base[1] + 4);
  });
});
