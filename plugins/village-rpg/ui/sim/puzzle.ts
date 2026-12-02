/**
 * Puzzles solved in a full-screen panel (content/puzzles.json): turn dials to the right symbols.
 * Solving sets a flag (a quest step can wait for it) and pays a reward (clues, goods, gold).
 */
import type { Content, PuzzleDef } from './content';
import { gameMinutesPerRealMs, timeOf } from './clock';
import { grant } from './story';
import type { VillageEvent, VillageState } from './village';

export type PuzzleAction = { kind: 'solve'; puzzle: string; answer: number[] };

const placeOf = (s: VillageState, content: Content): string | null => {
  const ch = content.chapters[s.story.chapter];
  const st = ch?.steps[s.story.step];
  return ch && st ? `${ch.id}/${st.id}` : null;
};

export const puzzleSolved = (s: VillageState, p: PuzzleDef): boolean => s.story.flags?.[p.flag ?? `solved:${p.id}`] !== undefined;
/** Wrong tries so far (the panel reveals hints as they grow). */
export const puzzleTries = (s: VillageState, id: string): number => Number(s.story.flags?.[`tries:${id}`] ?? 0);

/** Is the story waiting for this puzzle (not solved, and at its step)? */
export const puzzleWaits = (s: VillageState, p: PuzzleDef, content: Content): boolean => !puzzleSolved(s, p) && (p.at === undefined || p.at === placeOf(s, content));

/** May this puzzle be tried now? (Not solved yet, and the story is at its step.) */
export function puzzleOpen(s: VillageState, p: PuzzleDef, content: Content): boolean {
  if (!puzzleWaits(s, p, content)) return false;
  if (p.night && timeOf(s.gameMs, content.rules).night < 0.5) return false;
  if (p.requires?.flag && s.story.flags?.[p.requires.flag] === undefined) return false;
  if ((p.requires?.clues ?? []).some((id) => s.clues?.[id] === undefined)) return false;
  return Object.entries(p.requires?.items ?? {}).every(([k, n]) => (s.items[k] ?? 0) >= n);
}

/** Puzzles open now, optionally only those that start from a given place (e.g. "lamp"). */
export function openPuzzles(s: VillageState, content: Content, where?: string): PuzzleDef[] {
  return content.puzzles.filter((p) => puzzleOpen(s, p, content) && (where === undefined || (p.where ?? '').includes(where)));
}

/** What the player finds at a place: the puzzles they can try now, and what to tell them when one waits for something else (night, an item). */
export function puzzlesAt(s: VillageState, content: Content, place: string): { open: PuzzleDef[]; closed: string | null } {
  const here = content.puzzles.filter((p) => (p.where ?? '').includes(place) && puzzleWaits(s, p, content));
  const open = here.filter((p) => puzzleOpen(s, p, content));
  return { open, closed: open.length ? null : (here.find((p) => p.closed)?.closed ?? null) };
}

/** Hints the player has earned: one after 3 wrong tries, a second after 6. */
export const hintsUnlocked = (s: VillageState, p: PuzzleDef): string[] => (p.hints ?? []).slice(0, Math.floor(puzzleTries(s, p.id) / 3));

/** Tries an answer. Returns a reason when it is not allowed; a wrong answer counts as a try and pushes a `wrong` event. Mutates `s`. */
export function solvePuzzle(s: VillageState, a: PuzzleAction, content: Content, events: VillageEvent[]): string | null {
  const p = content.puzzleById.get(a.puzzle);
  if (!p) return 'Không có câu đố này.';
  if (puzzleSolved(s, p)) return 'Câu đố này đã giải xong.';
  if (!puzzleOpen(s, p, content)) return 'Chưa tới lúc giải câu đố này.';
  if (a.answer.length !== p.dials.length) return 'Câu trả lời không hợp lệ.';
  const flags = { ...(s.story.flags ?? {}) };
  if (!a.answer.every((x, i) => x === p.solution[i])) {
    flags[`tries:${p.id}`] = String(puzzleTries(s, p.id) + 1);
    s.story = { ...s.story, flags };
    if (p.wrongHurt) s.combat = { ...s.combat, hp: Math.max(1, s.combat.hp - p.wrongHurt) };
    if (p.wrongMinutes) s.gameMs += p.wrongMinutes / gameMinutesPerRealMs(content.rules);
    events.push({ type: 'wrong', puzzle: p.id });
    return null; // a wrong try is kept (it unlocks hints), so the action succeeds and the panel reads the event
  }
  flags[p.flag ?? `solved:${p.id}`] = 'yes';
  s.story = { ...s.story, flags };
  grant(s, p.reward, events);
  events.push({ type: 'solved', puzzle: p.id });
  return null;
}
