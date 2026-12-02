/**
 * Lira's Mạch (content/lira.json): a bar that starts to fall once the story says she is fading, and that you feed.
 * The stored pair is (lira_val, lira_at): the value at the moment of the last change; everything after is computed.
 */
import { dayMs } from './clock';
import type { Content } from './content';
import { whenHolds } from './faction';
import { take } from './social';
import type { VillageEvent, VillageState } from './village';

export type LiraAction = { kind: 'feedLira'; item: string };

const flags = (s: VillageState) => s.story.flags ?? {};
export const liraStarted = (s: VillageState): boolean => flags(s).lira_at !== undefined;

/** Fraction of the normal decay, from the choices that change it. */
export function decayMult(s: VillageState, content: Content): number {
  return content.lira.modifiers.reduce((m, mod) => (whenHolds(s, mod.when, content) ? m * mod.decayMult : m), 1);
}

/** Mạch now (0..max); null before the clock has started. */
export function liraVein(s: VillageState, content: Content): number | null {
  if (!liraStarted(s)) return null;
  const f = flags(s);
  const days = Math.max(0, s.gameMs - Number(f.lira_at)) / dayMs(content.rules);
  return Math.max(0, Math.min(content.lira.max, Number(f.lira_val) - days * content.lira.decayPerDay * decayMult(s, content)));
}

const store = (s: VillageState, val: number) => {
  s.story = { ...s.story, flags: { ...flags(s), lira_val: String(Math.round(val * 100) / 100), lira_at: String(s.gameMs) } };
};

/** Writes the current value down, so a change in the rules from here on does not rewrite the past. */
export function liraSettle(s: VillageState, content: Content): void {
  const v = liraVein(s, content);
  if (v !== null) store(s, v);
}

/** Starts the clock the first time the story has reached the chapter. */
export function liraStart(s: VillageState, content: Content): void {
  if (liraStarted(s)) return;
  const reached = s.story.cur === content.lira.startChapter || (s.story.done ?? []).includes(content.lira.startChapter);
  if (reached) store(s, content.lira.startAt);
}

export function liraFeed(s: VillageState, action: LiraAction, content: Content, events: VillageEvent[]): string | null {
  if (!liraStarted(s)) return 'Lira chưa cần được nuôi.';
  const pts = content.lira.feed[action.item];
  if (!pts) return 'Món này không nuôi được Lira.';
  if ((s.items[action.item] ?? 0) < 1) return 'Bạn không có món này.';
  const now = liraVein(s, content)!;
  if (now >= content.lira.max) return 'Mạch của Lira đang đầy.';
  take(s, action.item, 1);
  const val = Math.min(content.lira.max, now + pts);
  store(s, val);
  s.story = { ...s.story, flags: { ...flags(s), lira_fed: 'yes' } };
  events.push({ type: 'liraFed', item: action.item, vein: Math.round(val) });
  return null;
}
