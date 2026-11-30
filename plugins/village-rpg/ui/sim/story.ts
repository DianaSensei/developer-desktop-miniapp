/**
 * Story chapters (quests.json): one current step at a time. A step is done
 * when its check holds — some read the state (tutorial done, beacon stage,
 * gear worn, item held), others count events since the step began (talking
 * to someone, defeating monsters, reaching a place).
 */
import type { Content, QuestReward, QuestStep } from './content';
import type { VillageEvent, VillageState } from './village';

export interface StoryState {
  /** Index of the current chapter (= chapters.length when all are done). */
  chapter: number;
  /** Index of the current step in that chapter. */
  step: number;
  /** Matching events counted for the current step. */
  count: number;
  /** A chapter just finished whose ending has not been shown yet. */
  unseen: string | null;
}

export type StoryAction = { kind: 'visit'; place: string } | { kind: 'storySeen' };

export const emptyStory = (): StoryState => ({ chapter: 0, step: 0, count: 0, unseen: null });

export function currentStep(s: VillageState, content: Content): QuestStep | null {
  return content.chapters[s.story.chapter]?.steps[s.story.step] ?? null;
}

function stateDone(s: VillageState, step: QuestStep, content: Content): boolean {
  const c = step.check;
  if (c.tutorialDone) return s.tutorial >= content.tutorial.length;
  if (c.beacon !== undefined) return s.beacon.stage >= c.beacon;
  if (c.equip) return !!s.combat.equip[c.equip];
  if (c.have) return (s.items[c.have] ?? 0) >= (c.n ?? 1);
  return false;
}

function eventMatches(step: QuestStep, e: VillageEvent): boolean {
  const c = step.check;
  if (c.talk) return e.type === 'talked' && e.npc === c.talk;
  if (c.defeat) return e.type === 'defeated' && e.monster === c.defeat;
  if (c.visit) return e.type === 'visited' && e.place === c.visit;
  return false;
}

function grant(s: VillageState, r: QuestReward | undefined, events: VillageEvent[]): void {
  if (!r) return;
  if (r.gold) s.gold += r.gold;
  for (const [k, n] of Object.entries(r.items ?? {})) s.items[k] = (s.items[k] ?? 0) + n;
  if (r.page && !s.pages.includes(r.page)) {
    s.pages = [...s.pages, r.page];
    events.push({ type: 'page', id: r.page });
  }
}

/** Advances the story after `events` (already applied to `s`). Mutates a cloned state. */
export function progressStory(s: VillageState, events: VillageEvent[], content: Content): void {
  const seen = [...events];
  for (let guard = 0; guard < 50; guard++) {
    const ch = content.chapters[s.story.chapter];
    const step = ch?.steps[s.story.step];
    if (!ch || !step) return;
    let count = s.story.count;
    for (const e of seen) if (eventMatches(step, e)) count++;
    seen.length = 0; // events count once, toward the step that was current
    const done = stateDone(s, step, content) || count >= (step.check.n ?? 1);
    if (!done) {
      if (count !== s.story.count) s.story = { ...s.story, count };
      return;
    }
    grant(s, step.reward, events);
    events.push({ type: 'storyStep', chapter: ch.id, step: step.id });
    if (s.story.step + 1 < ch.steps.length) {
      s.story = { ...s.story, step: s.story.step + 1, count: 0 };
    } else {
      grant(s, ch.reward, events);
      events.push({ type: 'chapterDone', chapter: ch.id });
      s.story = { chapter: s.story.chapter + 1, step: 0, count: 0, unseen: ch.id };
    }
  }
}
