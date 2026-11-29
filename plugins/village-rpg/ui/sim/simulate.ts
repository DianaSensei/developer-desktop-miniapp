/**
 * Balance simulator: a scripted player runs the REAL rules engine through a
 * day of real time in milliseconds of CPU, so tuning questions ("can a busy
 * player keep up?", "how long until 200 gold?") get numbers before anyone
 * playtests. Run `npm run sim` for the report.
 */
import type { Content, CropDef } from './content';
import { timeOf } from './clock';
import { act, advance, canPlantNow, cropKey, itemValue, newVillage, seedKey, type Action, type VillageState } from './village';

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
  /** Gold held at the end minus starting gold (revenue minus seeds bought). */
  netGold: number;
  harvests: number;
  /** First real minute at which net gold reached each target (or null). */
  goldMilestones: Record<number, number | null>;
  /** Share of in-session decision steps in which stamina blocked at least one action. */
  staminaBlocked: number;
  /** Average share of the plot holding a growing or ready crop, sampled over the whole run. */
  plotUse: number;
  farmXp: number;
}

const STEP_MS = 5_000; // the bot decides every 5 real seconds while playing

/** Most gold per minute of plot time among crops plantable now and affordable. */
function bestSeed(s: VillageState, content: Content): CropDef | null {
  let best: CropDef | null = null;
  let bestRate = -Infinity;
  for (const c of content.crops) {
    if (!canPlantNow(s, c, content)) continue;
    const have = s.items[seedKey(c.id)] ?? 0;
    if (have === 0 && s.gold < c.seedPrice) continue;
    const rate = (c.sellPrice - c.seedPrice) / c.growMinutes;
    if (rate > bestRate) {
      bestRate = rate;
      best = c;
    }
  }
  return best;
}

interface Stats {
  blockedNow: boolean;
  blockedSteps: number;
  harvests: number;
  revenue: number;
}

function tryAct(s: VillageState, a: Action, content: Content, stats: Stats): VillageState {
  const r = act(s, a, content);
  if (r.ok) {
    if (a.kind === 'sell') stats.revenue += r.state.gold - s.gold;
    return r.state;
  }
  if (r.reason.startsWith('Hết thể lực')) stats.blockedNow = true;
  return s;
}

/** One decision step of the scripted player. */
function play(s: VillageState, content: Content, stats: Stats): VillageState {
  const { x0, y0, w } = s.plot;
  // Sell everything harvested.
  for (const key of Object.keys(s.items)) {
    if (key.startsWith('crop:')) s = tryAct(s, { kind: 'sell', key, qty: s.items[key] }, content, stats);
  }
  for (let i = 0; i < s.tiles.length; i++) {
    const x = x0 + (i % w);
    const y = y0 + Math.floor(i / w);
    const t = s.tiles[i];
    if (t.crop && t.crop.growth >= 1) {
      const before = s.actions;
      s = tryAct(s, { kind: 'harvest', x, y }, content, stats);
      if (s.actions > before) stats.harvests++;
    }
  }
  for (let i = 0; i < s.tiles.length; i++) {
    const x = x0 + (i % w);
    const y = y0 + Math.floor(i / w);
    let t = s.tiles[i];
    if (t.soil === 'wild') s = tryAct(s, { kind: 'till', x, y }, content, stats);
    t = s.tiles[i];
    if (t.soil === 'tilled' && !t.crop) {
      const seed = bestSeed(s, content);
      if (seed) {
        if ((s.items[seedKey(seed.id)] ?? 0) === 0) s = tryAct(s, { kind: 'buy', crop: seed.id, qty: 1 }, content, stats);
        s = tryAct(s, { kind: 'plant', x, y, crop: seed.id }, content, stats);
      }
    }
    t = s.tiles[i];
    if (t.crop && t.crop.growth < 1 && !t.watered) s = tryAct(s, { kind: 'water', x, y }, content, stats);
  }
  return s;
}

export function simulate(content: Content, schedule: Schedule, plot = { x0: 0, y0: 0, w: 4, h: 4 }, seed = 12345): SimReport {
  let s = newVillage(content, plot, seed, 0);
  const startGold = s.gold;
  const stats: Stats = { blockedNow: false, blockedSteps: 0, harvests: 0, revenue: 0 };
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
      s = play(s, content, stats);
      steps++;
      if (stats.blockedNow) stats.blockedSteps++;
    }
    for (const target of targets) if (milestones[target] === null && s.gold - startGold >= target) milestones[target] = Math.round(minute);
    s = advance(s, STEP_MS, content).state;
    useSum += s.tiles.filter((x) => x.crop).length / s.tiles.length;
    samples++;
  }
  return {
    schedule: schedule.name,
    minutesPlayed: schedule.sessions.reduce((a, [, len]) => a + len, 0),
    gold: s.gold,
    revenue: stats.revenue,
    netGold: s.gold - startGold,
    harvests: stats.harvests,
    goldMilestones: milestones,
    staminaBlocked: steps ? stats.blockedSteps / steps : 0,
    plotUse: useSum / samples,
    farmXp: s.farmXp,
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
    return `| ${r.schedule} | ${r.minutesPlayed} | ${r.harvests} | ${r.netGold} | ${ms(600)} | ${ms(1500)} | ${(r.plotUse * 100).toFixed(0)}% | ${(r.staminaBlocked * 100).toFixed(0)}% |`;
  });
  return [
    '| Kiểu chơi (9 giờ thật) | Phút chơi | Thu hoạch | Vàng ròng | +600 vàng (đèn GĐ1) | +1500 vàng (đèn GĐ2) | Ruộng có cây | Lượt bị chặn vì thể lực |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows,
  ].join('\n');
}

/** Season label for a world time, used by the report header. */
export function seasonAt(gameMs: number, content: Content): string {
  return content.rules.time.seasonNames[timeOf(gameMs, content.rules).season];
}

export { cropKey, itemValue };
