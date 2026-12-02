/**
 * Balance simulator: a scripted player runs the REAL rules engine through a
 * day of real time in milliseconds of CPU, so tuning questions ("can a busy
 * player keep up?", "how long until 200 gold?") get numbers before anyone
 * playtests. Run `npm run sim` for the report.
 */
import type { Content, CropDef } from './content';
import { timeOf } from './clock';
import { buildVillage } from '../game/world';
import { act, advance, canPlantNow, nodeAt, countInput, cropKey, itemValue, newVillage, priceFactor, seedKey, usablePlots, type Action, type ParcelSpot, type VillageState } from './village';

/** Beacon stage 1 as agreed in the GDD. */
const VILLAGE_NODES = buildVillage().nodes;

export const BEACON_1 = { planks: 40, stone: 30, gold: 600 };

export interface Schedule {
  name: string;
  /** Sessions as [start minute, length in minutes] of real time. */
  sessions: [number, number][];
  /** Total real minutes simulated. */
  totalMinutes: number;
}

export interface SimReport {
  schedule: string;
  minutesPlayed: number;
  gold: number;
  /** Sales revenue over the run. */
  revenue: number;
  /** Gold gained over the run: held at the end minus starting gold, plus gold put into the beacon. */
  netGold: number;
  harvests: number;
  /** First real minute at which net gold reached each target (or null). */
  goldMilestones: Record<number, number | null>;
  /** Share of in-session decision steps in which stamina blocked at least one action. */
  staminaBlocked: number;
  /** First real minute holding everything beacon stage 1 needs (or null). */
  beaconReady: number | null;
  /** First real minute beacon stage 1 was lit, residents' help included (or null). */
  beaconLit: number | null;
  /** Share of stage-1 contributions that came from the player. */
  playerShare: number;
  /** First minute each beacon-1 material target was met on its own. */
  firstAt: Record<string, number | null>;
  planks: number;
  stone: number;
  /** Average share of the plot holding a growing or ready crop, sampled over the whole run. */
  plotUse: number;
  farmXp: number;
}

const STEP_MS = 5_000; // the bot decides every 5 real seconds while playing

/**
 * Most gold per minute of plot time among crops plantable now and affordable,
 * at today's market price (so a crop whose price has been sold down loses out).
 * `fixed` forces one crop (monoculture baseline).
 */
function bestSeed(s: VillageState, content: Content, fixed?: string, pending: Record<string, number> = {}): CropDef | null {
  if (fixed) {
    const c = content.cropById.get(fixed)!;
    return canPlantNow(s, c, content) && ((s.items[seedKey(c.id)] ?? 0) > 0 || s.gold >= c.seedPrice) ? c : null;
  }
  let best: CropDef | null = null;
  let bestRate = -Infinity;
  for (const c of content.crops) {
    if (c.rare || !canPlantNow(s, c, content)) continue;
    const have = s.items[seedKey(c.id)] ?? 0;
    if (have === 0 && s.gold < c.seedPrice) continue;
    // Expected price once this pass's plantings of the same crop are sold too.
    const f = priceFactor(s, cropKey(c.id, 1), content) * (1 - content.rules.market.dropPerUnit) ** (pending[c.id] ?? 0);
    const rate = (c.sellPrice * f - c.seedPrice) / c.growMinutes;
    if (rate > bestRate) {
      bestRate = rate;
      best = c;
    }
  }
  return best;
}

interface Stats {
  /** Gold put into the beacon: still counts as earned. */
  donated: number;
  blockedNow: boolean;
  blockedSteps: number;
  harvests: number;
  revenue: number;
}

function tryAct(s: VillageState, a: Action, content: Content, stats: Stats): VillageState {
  const r = act(s, a, content);
  if (r.ok) {
    if (a.kind === 'sell') stats.revenue += r.state.gold - s.gold;
    if (a.kind === 'contribute' && a.key === 'gold') stats.donated += s.gold - r.state.gold;
    return r.state;
  }
  if (r.reason.startsWith('Hết thể lực')) stats.blockedNow = true;
  return s;
}

/** One decision step of the scripted player. */
function play(s: VillageState, content: Content, stats: Stats, gather: boolean, fixedCrop?: string): VillageState {
  // Collect finished goods; eat when tired.
  for (const id of Object.keys(s.stations)) if (Object.keys(s.stations[id].output).length) s = tryAct(s, { kind: 'collect', station: id }, content, stats);
  while (s.stamina < 40 && (s.items['food:bread'] ?? 0) > 0) s = tryAct(s, { kind: 'eat', key: 'food:bread' }, content, stats);
  // Keep a little wheat for bread, sell the rest of the harvest.
  if (gather && countInput(s.items, 'crop:wheat') >= 2 && s.stations.kitchen.queue.length < 3 && (s.items['food:bread'] ?? 0) < 3) {
    s = tryAct(s, { kind: 'queue', station: 'kitchen', recipe: 'bread' }, content, stats);
  }
  for (const key of Object.keys(s.items)) {
    if (key.startsWith('crop:')) s = tryAct(s, { kind: 'sell', key, qty: s.items[key] }, content, stats);
  }
  // Pay any rent owed (a real player gets a warning and pays).
  for (const p of s.plots) if (p.locked) s = tryAct(s, { kind: 'payRent', plot: p.id }, content, stats);
  // Put materials into the beacon; keep a gold reserve for rent and seeds.
  if (gather && s.beacon.stage === 0) {
    for (const key of ['mat:plank', 'res:stone']) if ((s.items[key] ?? 0) > 0) s = tryAct(s, { kind: 'contribute', key, qty: s.items[key] }, content, stats);
    if (s.gold > 200) s = tryAct(s, { kind: 'contribute', key: 'gold', qty: s.gold - 200 }, content, stats);
  }
  // Every plot the player holds, locked or not: locked plots can still be harvested.
  const spots = s.plots.filter((p) => p.tenure !== 'none').flatMap((p) => p.tiles.map((_, i) => ({ x: p.x0 + (i % p.w), y: p.y0 + Math.floor(i / p.w) })));
  const tile = (x: number, y: number) => {
    const p = s.plots.find((q) => x >= q.x0 && y >= q.y0 && x < q.x0 + q.w && y < q.y0 + q.h)!;
    return p.tiles[(y - p.y0) * p.w + (x - p.x0)];
  };
  for (const { x, y } of spots) {
    const t = tile(x, y);
    if (t.crop && t.crop.growth >= 1) {
      const before = s.actions;
      s = tryAct(s, { kind: 'harvest', x, y }, content, stats);
      if (s.actions > before) stats.harvests++;
    }
  }
  const pending: Record<string, number> = {};
  for (const { x, y } of spots) {
    let t = tile(x, y);
    if (t.soil === 'wild') s = tryAct(s, { kind: 'till', x, y }, content, stats);
    t = tile(x, y);
    if (t.soil === 'tilled' && !t.crop) {
      const seed = bestSeed(s, content, fixedCrop, pending);
      if (seed) {
        if ((s.items[seedKey(seed.id)] ?? 0) === 0) s = tryAct(s, { kind: 'buy', crop: seed.id, qty: 1 }, content, stats);
        const before = s.actions;
        s = tryAct(s, { kind: 'plant', x, y, crop: seed.id }, content, stats);
        if (s.actions > before) pending[seed.id] = (pending[seed.id] ?? 0) + 1;
      }
    }
    t = tile(x, y);
    if (t.crop && t.crop.growth < 1 && !t.watered) s = tryAct(s, { kind: 'water', x, y }, content, stats);
  }
  if (gather) {
    // Gather while stamina allows (keeping a reserve for the farm), the material
    // furthest from the beacon target first — as a player working toward it would.
    const need = (type: string) =>
      type === 'wood'
        ? (BEACON_1.planks - (s.items['mat:plank'] ?? 0) - Math.floor((s.items['res:log'] ?? 0) / 2)) / BEACON_1.planks
        : (BEACON_1.stone - (s.items['res:stone'] ?? 0)) / BEACON_1.stone;
    // The bot works the village's own trees and rocks (it does not model walking to the wilds).
    const order = VILLAGE_NODES.filter((sp) => sp.type !== 'pond' && sp.x < 26 && sp.y < 26).sort((a, b) => need(b.type) - need(a.type));
    for (const { id, type } of order) {
      const def = content.nodeTypes[type];
      while ((nodeAt(s.nodes, id, content)?.stock ?? 0) > 0 && s.stamina - def.stamina >= 15) {
        const before = s.actions;
        s = tryAct(s, { kind: 'gather', node: id }, content, stats);
        if (s.actions === before) break;
      }
    }
    while ((s.items['res:log'] ?? 0) >= 4 && s.stations.carpenter.queue.length < content.stations.get('carpenter')!.queue) s = tryAct(s, { kind: 'queue', station: 'carpenter', recipe: 'plank' }, content, stats);
  }
  return s;
}

export interface SimOptions {
  parcels?: ParcelSpot[];
  seed?: number;
  gather?: boolean;
  /** Always plant this crop (monoculture baseline). */
  fixedCrop?: string;
}

export function simulate(content: Content, schedule: Schedule, opts: SimOptions = {}): SimReport {
  const { parcels = [{ id: 'home', x0: 0, y0: 0, w: 4, h: 4, starter: true }], seed = 12345, gather = true, fixedCrop } = opts;
  let s = newVillage(content, parcels, seed, 0, buildVillage().nodes);
  let beaconReady: number | null = null;
  let beaconLit: number | null = null;
  let playerShare = 0;
  const firstAt: Record<string, number | null> = { planks: null, stone: null, gold: null };
  const startGold = s.gold;
  const stats: Stats = { donated: 0, blockedNow: false, blockedSteps: 0, harvests: 0, revenue: 0 };
  let steps = 0;
  let useSum = 0;
  let samples = 0;
  const targets = [200, 600, 1500];
  const milestones: Record<number, number | null> = Object.fromEntries(targets.map((t) => [t, null]));
  const totalMs = schedule.totalMinutes * 60_000;

  for (let t = 0; t < totalMs; t += STEP_MS) {
    const minute = t / 60_000;
    const inSession = schedule.sessions.some(([start, len]) => minute >= start && minute < start + len);
    if (inSession) {
      stats.blockedNow = false;
      s = play(s, content, stats, gather, fixedCrop);
      steps++;
      if (stats.blockedNow) stats.blockedSteps++;
    }
    const earned = s.gold - startGold + stats.donated;
    for (const target of targets) if (milestones[target] === null && earned >= target) milestones[target] = Math.round(minute);
    if (firstAt.planks === null && (s.items['mat:plank'] ?? 0) >= BEACON_1.planks) firstAt.planks = Math.round(minute);
    if (firstAt.stone === null && (s.items['res:stone'] ?? 0) >= BEACON_1.stone) firstAt.stone = Math.round(minute);
    if (firstAt.gold === null && s.gold >= BEACON_1.gold) firstAt.gold = Math.round(minute);
    if (beaconLit === null && s.beacon.stage >= 1) beaconLit = Math.round(minute);
    if (s.beacon.stage === 0) {
      const total = Object.values(s.beacon.byWho).reduce((a, n) => a + n, 0);
      playerShare = total ? (s.beacon.byWho.player ?? 0) / total : 0;
    }
    if (beaconReady === null && (s.items['mat:plank'] ?? 0) >= BEACON_1.planks && (s.items['res:stone'] ?? 0) >= BEACON_1.stone && s.gold >= BEACON_1.gold) {
      beaconReady = Math.round(minute);
    }
    s = advance(s, STEP_MS, content).state;
    const tiles = usablePlots(s).flatMap((p) => p.tiles);
    useSum += tiles.length ? tiles.filter((x) => x.crop).length / tiles.length : 0;
    samples++;
  }
  return {
    schedule: schedule.name,
    minutesPlayed: schedule.sessions.reduce((a, [, len]) => a + len, 0),
    gold: s.gold,
    revenue: stats.revenue,
    netGold: s.gold - startGold + stats.donated,
    harvests: stats.harvests,
    goldMilestones: milestones,
    beaconReady,
    beaconLit,
    playerShare,
    firstAt,
    planks: s.items['mat:plank'] ?? 0,
    stone: s.items['res:stone'] ?? 0,
    staminaBlocked: steps ? stats.blockedSteps / steps : 0,
    plotUse: useSum / samples,
    farmXp: s.skills.farming,
  };
}

/** Sessions every `every` minutes lasting `len` minutes, over `total` minutes. */
export function checkIns(name: string, every: number, len: number, total: number): Schedule {
  const sessions: [number, number][] = [];
  for (let m = 0; m < total; m += every) sessions.push([m, len]);
  return { name, sessions, totalMinutes: total };
}

/** The schedules the report compares, over one 9-hour working day. */
export const SCHEDULES: Schedule[] = [
  checkIns('Ghé 2 phút mỗi 15 phút', 15, 2, 540),
  checkIns('Ghé 2 phút mỗi 30 phút', 30, 2, 540),
  checkIns('Ghé 2 phút mỗi 2 giờ', 120, 2, 540),
  { name: 'Chơi liền 60 phút rồi nghỉ', sessions: [[0, 60]], totalMinutes: 540 },
  { name: 'Chơi liên tục 9 giờ', sessions: [[0, 540]], totalMinutes: 540 },
];

export function formatReport(reports: SimReport[]): string {
  const rows = reports.map((r) => {
    const ms = (t: number) => (r.goldMilestones[t] === null ? '—' : `${r.goldMilestones[t]} ph`);
    const lit = r.beaconLit === null ? '—' : `${r.beaconLit} ph (bạn góp ${Math.round(r.playerShare * 100)}%)`;
    return `| ${r.schedule} | ${r.minutesPlayed} | ${r.harvests} | ${r.netGold} | ${ms(600)} | ${lit} | ${(r.plotUse * 100).toFixed(0)}% | ${(r.staminaBlocked * 100).toFixed(0)}% |`;
  });
  return [
    '| Kiểu chơi (9 giờ thật) | Phút chơi | Thu hoạch | Vàng ròng | +600 vàng | Đèn GĐ1 sáng sau | Ruộng có cây | Lượt bị chặn vì thể lực |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows,
  ].join('\n');
}

/** Season label for a world time, used by the report header. */
export function seasonAt(gameMs: number, content: Content): string {
  return content.rules.time.seasonNames[timeOf(gameMs, content.rules).season];
}

export { cropKey, itemValue };
