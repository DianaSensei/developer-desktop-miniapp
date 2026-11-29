/**
 * Game clock. World time is a single number, `gameMs`: real milliseconds the
 * world has been running (online, the server owns it). Everything else is
 * derived from it, so there is nothing to drift or desync.
 *
 * With dayRealMinutes = 24, one real second is one game minute.
 */
import type { Rules } from './content';

export interface GameTime {
  /** 1-based day number. */
  day: number;
  hour: number;
  minute: number;
  /** 0 spring … 3 winter. */
  season: number;
  /** 1-based day within the season. */
  dayOfSeason: number;
  year: number;
  /** 0 = full daylight, 1 = darkest night; smooth at dusk and dawn. */
  night: number;
}

export function gameMinutesPerRealMs(rules: Rules): number {
  return (24 * 60) / (rules.time.dayRealMinutes * 60_000);
}

/** Absolute game minutes since the world began (day 1 starts at startHour). */
export function totalGameMinutes(gameMs: number, rules: Rules): number {
  return rules.time.startHour * 60 + gameMs * gameMinutesPerRealMs(rules);
}

/** Real milliseconds per game day. */
export const dayMs = (rules: Rules) => rules.time.dayRealMinutes * 60_000;

/** Darkness 0..1 for an hour of the day (fractional). Dusk 18–21h, night, dawn 4–6h. */
export function nightAt(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  const smooth = (t: number) => t * t * (3 - 2 * t);
  if (h >= 21 || h < 4) return 1;
  if (h >= 18) return smooth((h - 18) / 3);
  if (h < 6) return smooth(1 - (h - 4) / 2);
  return 0;
}

export function timeOf(gameMs: number, rules: Rules): GameTime {
  const total = totalGameMinutes(gameMs, rules);
  const dayIndex = Math.floor(total / 1440);
  const inDay = total - dayIndex * 1440;
  const seasonIndex = Math.floor(dayIndex / rules.time.daysPerSeason);
  return {
    day: dayIndex + 1,
    hour: Math.floor(inDay / 60),
    minute: Math.floor(inDay % 60),
    season: seasonIndex % 4,
    dayOfSeason: (dayIndex % rules.time.daysPerSeason) + 1,
    year: Math.floor(seasonIndex / 4) + 1,
    night: nightAt(inDay / 60),
  };
}

/** Index of the game day (0-based) at gameMs; changes exactly at midnight. */
export function dayIndexOf(gameMs: number, rules: Rules): number {
  return Math.floor(totalGameMinutes(gameMs, rules) / 1440);
}

export const pad2 = (n: number) => String(n).padStart(2, '0');
