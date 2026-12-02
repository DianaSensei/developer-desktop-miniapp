/**
 * Story chapters (quests.json): one current step at a time. A step is done
 * when its check holds — some read the state (tutorial done, beacon stage,
 * gear worn, item held), others count events since the step began (talking
 * to someone, defeating monsters, reaching a place).
 */
import type { Content, QuestReward, QuestStep } from './content';
import { liraStart } from './lira';
import { holdingFor, openStage, take } from './social';
import type { VillageEvent, VillageState } from './village';

export interface StoryState {
  /** Index of the current chapter in quests.json (= chapters.length when none is left); derived from `cur`, kept for the UI. */
  chapter: number;
  /** Id of the chapter being played, so inserting or moving chapters never loses a save's place. */
  cur?: string | null;
  /** Ids of the chapters finished. */
  done?: string[];
  /** Index of the current step in that chapter. */
  step: number;
  /** Matching events counted for the current step. */
  count: number;
  /** A chapter just finished whose ending has not been shown yet. */
  unseen: string | null;
  /** Choices made in conversations (and the conversations finished, as "done:<id>"): flag -> value. A quest step can wait for one. */
  flags?: Record<string, string>;
  /** What the player has taught Lira: compassion (tb), pragmatism (td), defiance (pk). */
  values?: { tb: number; td: number; pk: number };
  /** Meetings with guardians: killed (g), spared (t), befriended (k). */
  trace?: { g: number; t: number; k: number };
  /** Standing with the village (dl), the Church (gh), the secret society (hk), the guild (ht). */
  rep?: { dl: number; gh: number; hk: number; ht?: number };
  /** Which version of the story this save follows (see STORY_REV). */
  rev?: number;
}

export type StoryAction = { kind: 'visit'; place: string } | { kind: 'storySeen' };

/** Bumped when the chapters are rewritten: an older save starts the new story from its first chapter. */
export const STORY_REV = 3;
export const emptyStory = (): StoryState => ({ chapter: 0, step: 0, count: 0, unseen: null, rev: STORY_REV, done: [], cur: null });

export function currentStep(s: VillageState, content: Content): QuestStep | null {
  return content.chapters[s.story.chapter]?.steps[s.story.step] ?? null;
}

/**
 * Points `s.story` at the chapter being played: the one it names (`cur`), or else the first chapter in the
 * list that is not finished and whose `requires` are all finished. A save with no `cur` (older) is read from
 * its chapter index: the chapters before it count as finished.
 */
/** Has the story got to "chapter/step" (that step or anything after it)? */
export function storyReached(s: VillageState, content: Content, at: string): boolean {
  const [cid, sid] = at.split('/');
  if (s.story.done?.includes(cid)) return true;
  if (s.story.cur !== cid) return false;
  const ch = content.chapters.find((c) => c.id === cid);
  return !!ch && s.story.step >= ch.steps.findIndex((x) => x.id === sid);
}

export function syncStory(s: VillageState, content: Content): void {
  syncStoryChapters(s, content);
  liraStart(s, content);
}

function syncStoryChapters(s: VillageState, content: Content): void {
  const ch = content.chapters;
  const st = s.story;
  let done = st.done;
  let cur = st.cur;
  if (!done) {
    done = ch.slice(0, Math.min(st.chapter, ch.length)).map((c) => c.id);
    cur = ch[st.chapter]?.id ?? null;
  }
  const open = (c: { id: string; requires?: string[] }) => !done!.includes(c.id) && (c.requires ?? []).every((r) => done!.includes(r));
  let idx = cur ? ch.findIndex((c) => c.id === cur) : -1;
  let step = st.step;
  let count = st.count;
  if (idx < 0 || done.includes(ch[idx].id)) {
    idx = ch.findIndex(open);
    step = 0;
    count = 0;
  }
  const next = idx < 0 ? null : ch[idx].id;
  const chapter = idx < 0 ? ch.length : idx;
  if (st.chapter !== chapter || st.cur !== next || st.done !== done || st.step !== step || st.count !== count) s.story = { ...st, chapter, cur: next, done, step, count };
}

/** Flag that records a `give` step as handed over (the step is told apart by its chapter and step id). */
function givenKey(s: VillageState, content: Content): string {
  const ch = content.chapters[s.story.chapter];
  return `given:${ch?.id}/${ch?.steps[s.story.step]?.id}`;
}

/** Hands over what the current `give` step asks for, to the resident it names. Returns a reason when refused. Mutates `s`. */
export function turnIn(s: VillageState, npc: string, content: Content, events: VillageEvent[]): string | null {
  const step = currentStep(s, content);
  const c = step?.check;
  if (!step || !c?.give || c.to !== npc) return 'Không có gì để nộp cho người này lúc này.';
  const n = c.n ?? 1;
  if (c.give === 'gold') {
    if (s.gold < n) return `Chưa đủ ${n} vàng.`;
    s.gold -= n;
  } else {
    if (holdingFor(s, c.give) < n) return 'Chưa đủ vật phẩm để nộp.';
    take(s, c.give, n);
  }
  s.story = { ...s.story, flags: { ...(s.story.flags ?? {}), [givenKey(s, content)]: 'yes' } };
  events.push({ type: 'gave', npc, key: c.give, qty: n });
  return null;
}

function stateDone(s: VillageState, step: QuestStep, content: Content): boolean {
  const c = step.check;
  if (c.tutorialDone) return s.tutorial >= content.tutorial.length;
  if (c.built !== undefined) return s.structures.filter((b) => b.kind === c.built).length >= (c.n ?? 1);
  if (c.equip) return !!s.combat.equip[c.equip];
  if (c.have) return (s.items[c.have] ?? 0) >= (c.n ?? 1);
  if (c.flag) return s.story.flags?.[c.flag] !== undefined;
  if (c.give) return s.story.flags?.[givenKey(s, content)] !== undefined;
  return false;
}

function eventMatches(step: QuestStep, e: VillageEvent): boolean {
  const c = step.check;
  if (c.talk) return e.type === 'talked' && e.npc === c.talk;
  if (c.defeat) return e.type === 'defeated' && e.monster === c.defeat;
  if (c.visit) return e.type === 'visited' && e.place === c.visit;
  return false;
}

export function grant(s: VillageState, r: QuestReward | undefined, events: VillageEvent[]): void {
  if (!r) return;
  if (r.gold) s.gold += r.gold;
  for (const [k, n] of Object.entries(r.items ?? {})) s.items[k] = (s.items[k] ?? 0) + n;
  if (r.page && !s.pages.includes(r.page)) {
    s.pages = [...s.pages, r.page];
    events.push({ type: 'page', id: r.page });
  }
  for (const id of r.clues ?? []) {
    if (s.clues?.[id] !== undefined) continue;
    s.clues = { ...(s.clues ?? {}), [id]: s.gameMs };
    events.push({ type: 'clue', id });
  }
}

/** Advances the story after `events` (already applied to `s`). Mutates a cloned state. */
export function progressStory(s: VillageState, events: VillageEvent[], content: Content): void {
  syncStory(s, content);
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
      if (ch.opens) openStage(s, ch.opens, content, events);
      events.push({ type: 'chapterDone', chapter: ch.id });
      s.story = { ...s.story, step: 0, count: 0, unseen: ch.id, done: [...(s.story.done ?? []), ch.id] };
      syncStory(s, content);
    }
  }
}
