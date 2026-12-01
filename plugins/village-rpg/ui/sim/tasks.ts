/**
 * Daily and weekly tasks: a few picked from the pools in content/tasks.json (by the
 * world seed, so the same save always offers the same ones), counted from the events
 * of everything the player does, and paid when claimed at the notice board.
 */
import tasksJson from '../content/tasks.json';
import { dayIndexOf } from './clock';
import type { Content } from './content';
import { hash01 } from './weather';
import type { VillageEvent, VillageState } from './village';

export interface TaskDef {
  id: string;
  text: string;
  on: string;
  item?: string;
  station?: string;
  count: number;
  gold: number;
  items?: Record<string, number>;
}
export interface TaskState {
  id: string;
  progress: number;
  claimed: boolean;
}
export interface TasksState {
  /** Game day and week these were picked for. */
  day: number;
  week: number;
  daily: TaskState[];
  weekly: TaskState[];
}

const DATA = tasksJson as { dailyCount: number; weeklyCount: number; daily: TaskDef[]; weekly: TaskDef[] };
const DEFS = new Map<string, TaskDef>([...DATA.daily, ...DATA.weekly].map((d) => [d.id, d]));
export const taskDef = (id: string): TaskDef | undefined => DEFS.get(id);
export const emptyTasks = (): TasksState => ({ day: -1, week: -1, daily: [], weekly: [] });

/** Checks the pools against the game's content; throws a readable error. */
export function validateTasks(content: Content): void {
  const seen = new Set<string>();
  for (const d of [...DATA.daily, ...DATA.weekly]) {
    if (seen.has(d.id)) throw new Error(`tasks.json: duplicate id ${d.id}`);
    seen.add(d.id);
    if (!(d.count >= 1) || !(d.gold >= 0)) throw new Error(`tasks.json: ${d.id} needs count and gold`);
    if (d.item && !content.goods.has(d.item)) throw new Error(`tasks.json: ${d.id}: unknown item ${d.item}`);
    if (d.station && !content.stations.has(d.station)) throw new Error(`tasks.json: ${d.id}: unknown station ${d.station}`);
    for (const k of Object.keys(d.items ?? {})) if (!content.goods.has(k)) throw new Error(`tasks.json: ${d.id}: unknown reward item ${k}`);
  }
  if (DATA.daily.length < DATA.dailyCount || DATA.weekly.length < DATA.weeklyCount) throw new Error('tasks.json: pools are smaller than the counts');
}

function pick(pool: TaskDef[], n: number, seed: number, period: number, salt: number): TaskState[] {
  const left = [...pool];
  const out: TaskState[] = [];
  for (let i = 0; i < n && left.length; i++) {
    const j = Math.floor(hash01(seed, period, i, salt) * left.length);
    out.push({ id: left.splice(j, 1)[0].id, progress: 0, claimed: false });
  }
  return out;
}

/** Picks today's tasks (and this week's) when the day or week has changed. Mutates `s`. */
export function ensureTasks(s: VillageState, content: Content): void {
  const day = dayIndexOf(s.gameMs, content.rules);
  const week = Math.floor(day / 7);
  const t = s.tasks ?? (s.tasks = emptyTasks());
  if (t.day !== day) {
    t.day = day;
    t.daily = pick(DATA.daily, DATA.dailyCount, s.seed, day, 41);
  }
  if (t.week !== week) {
    t.week = week;
    t.weekly = pick(DATA.weekly, DATA.weeklyCount, s.seed, week, 43);
  }
}

const countOf = (e: VillageEvent, d: TaskDef): number => {
  if (e.type !== d.on) return 0;
  switch (e.type) {
    case 'gathered':
      return !d.item || e.item === d.item ? e.qty : 0;
    case 'jobDone':
      return !d.station || e.station === d.station ? 1 : 0;
    case 'collected':
      return e.qty;
    case 'harvest':
    case 'defeated':
    case 'caught':
    case 'delivered':
    case 'built':
      return 1;
    default:
      return 0;
  }
};

/** Adds what the events did to every open task. Mutates `s`. */
export function trackTasks(s: VillageState, events: VillageEvent[]): void {
  if (!s.tasks) return;
  for (const list of [s.tasks.daily, s.tasks.weekly]) {
    for (const st of list) {
      const d = DEFS.get(st.id);
      if (!d || st.claimed || st.progress >= d.count) continue;
      for (const e of events) st.progress = Math.min(d.count, st.progress + countOf(e, d));
    }
  }
}

/** Pays a finished task. Returns a refusal reason, or null. */
export function claimTask(s: VillageState, id: string, events: VillageEvent[]): string | null {
  const st = [...(s.tasks?.daily ?? []), ...(s.tasks?.weekly ?? [])].find((x) => x.id === id);
  const d = DEFS.get(id);
  if (!st || !d) return 'Không có nhiệm vụ này.';
  if (st.claimed) return 'Đã nhận thưởng rồi.';
  if (st.progress < d.count) return 'Chưa hoàn thành.';
  st.claimed = true;
  s.gold += d.gold;
  for (const [k, n] of Object.entries(d.items ?? {})) s.items[k] = (s.items[k] ?? 0) + n;
  events.push({ type: 'taskClaimed', id, gold: d.gold });
  return null;
}
