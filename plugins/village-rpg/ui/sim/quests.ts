/**
 * The quest list a resident shows: the story steps tied to them (given by them, handed to them, or told in one of
 * their conversations) and the request they have for you today. Every entry has one of a few kinds, so the window
 * can draw all quests the same way whatever the story is about.
 */
import type { Content, QuestReward, QuestStep } from './content';
import { dialogueFor } from './dialogue';
import { holdingFor } from './social';
import type { VillageState } from './village';

/** What the player does: talk (or choose), hand over goods, fight, go somewhere, gather, build, wear gear, learn the game. */
export type QuestKind = 'talk' | 'give' | 'fight' | 'go' | 'have' | 'build' | 'equip' | 'learn';
export const KIND_ICON: Record<QuestKind, string> = { talk: '💬', give: '📦', fight: '⚔️', go: '📍', have: '🎒', build: '🔨', equip: '🛡', learn: '📖' };
export const KIND_LABEL: Record<QuestKind, string> = { talk: 'Trò chuyện', give: 'Nộp', fight: 'Chiến đấu', go: 'Đến nơi', have: 'Thu thập', build: 'Xây dựng', equip: 'Trang bị', learn: 'Làm quen' };

export function kindOf(step: QuestStep): QuestKind {
  const c = step.check;
  if (c.give) return 'give';
  if (c.defeat) return 'fight';
  if (c.visit) return 'go';
  if (c.have) return 'have';
  if (c.built !== undefined) return 'build';
  if (c.equip) return 'equip';
  if (c.tutorialDone) return 'learn';
  return 'talk';
}

export interface QuestEntry {
  /** "chapter/step". */
  key: string;
  chapter: string;
  chapterTitle: string;
  text: string;
  kind: QuestKind;
  state: 'active' | 'upcoming' | 'done';
  progress?: { have: number; need: number };
  reward?: QuestReward;
  /** What to hand over, for a `give` step that is active. */
  give?: { key: string; qty: number; enough: boolean };
  /** The monster to fight / place to reach, to say where. */
  target?: { kind: 'monster' | 'place'; id: string };
  /** A conversation with this resident waits at this step. */
  hasConversation: boolean;
}

/** Is this step the resident's? (Given by them, handed to them, or told in a conversation of theirs.) */
function ownedBy(step: QuestStep, chapterId: string, npc: string, content: Content): boolean {
  if (step.giver === npc || step.check.to === npc) return true;
  return content.dialogues.some((d) => d.npc === npc && d.at === `${chapterId}/${step.id}`);
}

/** The story quests of this resident: the active step, the later steps of the same chapter that are theirs, and how many they gave that are done. */
export function questsFor(s: VillageState, npc: string, content: Content): { entries: QuestEntry[]; doneBefore: number } {
  const entries: QuestEntry[] = [];
  let doneBefore = 0;
  const cur = content.chapters[s.story.chapter];
  const curStep = s.story.step;
  const offered = dialogueFor(s, npc, content);
  content.chapters.forEach((ch, ci) => {
    ch.steps.forEach((step, si) => {
      if (!ownedBy(step, ch.id, npc, content)) return;
      const isDone = s.story.done?.includes(ch.id) || (cur && ci === s.story.chapter && si < curStep) || ci < s.story.chapter;
      if (isDone) {
        if (cur && ch.id === cur.id) entries.push(entryOf(s, step, ch.id, ch.title, 'done', offered?.id, content));
        else doneBefore++;
        return;
      }
      if (cur && ch.id === cur.id) entries.push(entryOf(s, step, ch.id, ch.title, si === curStep ? 'active' : 'upcoming', offered?.id, content));
    });
  });
  return { entries, doneBefore };
}

function entryOf(s: VillageState, step: QuestStep, chapter: string, chapterTitle: string, state: QuestEntry['state'], offeredId: string | undefined, content: Content): QuestEntry {
  const c = step.check;
  const kind = kindOf(step);
  const need = c.n ?? 1;
  let progress: QuestEntry['progress'];
  if (state === 'active') {
    if (c.defeat || c.visit) progress = { have: Math.min(s.story.count, need), need };
    else if (c.have) progress = { have: Math.min(holdingFor(s, c.have), need), need };
  }
  const give = c.give ? { key: c.give, qty: need, enough: c.give === 'gold' ? s.gold >= need : holdingFor(s, c.give) >= need } : undefined;
  const target = c.defeat ? { kind: 'monster' as const, id: c.defeat } : c.visit ? { kind: 'place' as const, id: c.visit } : undefined;
  const hasConversation = !!offeredId && content.dialogueById.get(offeredId)?.at === `${chapter}/${step.id}` && state === 'active';
  return { key: `${chapter}/${step.id}`, chapter, chapterTitle, text: step.text, kind, state, progress, reward: step.reward, give, target, hasConversation };
}

/** Where the current step wants the player (centre of the spawn zone or place), for the map marker. */
export function stepTarget(step: QuestStep | null, places: { id: string; x: number; y: number }[], content: Content): { x: number; y: number } | null {
  const c = step?.check;
  if (!c) return null;
  if (c.visit) return places.find((p) => p.id === c.visit) ?? null;
  if (c.flag) {
    // A puzzle that sets this flag is solved at its place.
    const pz = content.puzzles.find((p) => (p.flag ?? `solved:${p.id}`) === c.flag);
    if (pz?.where) return places.find((pl) => pz.where!.includes(pl.id)) ?? null;
  }
  if (c.defeat) {
    const z = content.combat.zones.find((zone) => zone.monster === c.defeat);
    return z ? { x: (z.area[0] + z.area[2]) / 2, y: (z.area[1] + z.area[3]) / 2 } : null;
  }
  return null;
}
