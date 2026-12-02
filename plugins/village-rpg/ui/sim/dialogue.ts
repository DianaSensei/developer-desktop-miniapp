/**
 * Conversations with residents (content/dialogues.json): a small graph of what they say and what you can answer.
 * Answers can set story flags, give or take goods, raise friendship; a quest step can wait for a flag
 * (`check.flag`), so a choice in a conversation is what moves the story on. Pure functions, like the rest of the sim.
 */
import { factionOk } from './faction';
import { liraSettle, liraVein } from './lira';
import type { Content, DialogueChoice, DialogueCond, DialogueDef } from './content';
import { grant } from './story';
import { addPoints, hearts, holdingFor, take } from './social';
import type { VillageEvent, VillageState } from './village';

export type DialogueAction = { kind: 'choose'; dialogue: string; node: string; choice: number };

export const flagOf = (s: VillageState, name: string): string | undefined => s.story.flags?.[name];
const doneKey = (id: string) => `done:${id}`;
export const dialogueDone = (s: VillageState, id: string): boolean => flagOf(s, doneKey(id)) !== undefined;

/** Does everything the condition asks hold? `npc` is the resident being talked to (for hearts). */
export function condOk(s: VillageState, c: DialogueCond | undefined, content: Content, npc?: string): boolean {
  if (!c) return true;
  if (c.flag !== undefined) {
    const v = flagOf(s, c.flag);
    if (v === undefined || (c.is !== undefined && v !== c.is)) return false;
  }
  if (c.notFlag !== undefined && flagOf(s, c.notFlag) !== undefined) return false;
  if (c.minHearts !== undefined && hearts(npc ? (s.npcs[npc]?.points ?? 0) : 0, content) < c.minHearts) return false;
  if (c.gold !== undefined && s.gold < c.gold) return false;
  for (const [k, n] of Object.entries(c.items ?? {})) if (holdingFor(s, k) < n) return false;
  if (!factionOk(s, c, content)) return false;
  if (c.vein !== undefined || c.veinBelow !== undefined) {
    const v = liraVein(s, content) ?? content.lira.max;
    if (c.vein !== undefined && v < c.vein) return false;
    if (c.veinBelow !== undefined && v >= c.veinBelow) return false;
  }
  if ((c.clues ?? []).some((id) => s.clues?.[id] === undefined)) return false;
  const built = (kind: string) => s.structures.filter((b) => b.kind === kind).length;
  for (const [k, n] of Object.entries(c.built ?? {})) if (built(k) < n) return false;
  for (const [k, n] of Object.entries(c.builtBelow ?? {})) if (built(k) >= n) return false;
  return true;
}

/** "chapter/step" of the story right now, which a conversation's `at` is matched against. */
function storyPlace(s: VillageState, content: Content): string | null {
  const ch = content.chapters[s.story.chapter];
  const step = ch?.steps[s.story.step];
  return ch && step ? `${ch.id}/${step.id}` : null;
}

/** May this conversation be started now? (Not finished, at its story step, its conditions met.) */
export function dialogueOpen(s: VillageState, d: DialogueDef, content: Content): boolean {
  if (dialogueDone(s, d.id)) return false;
  if (d.at !== undefined && d.at !== storyPlace(s, content)) return false;
  return condOk(s, d.when, content, d.npc);
}

/** The conversation this resident has for you now (the highest priority open one), if any. */
export function dialogueFor(s: VillageState, npc: string, content: Content): DialogueDef | null {
  let best: DialogueDef | null = null;
  for (const d of content.dialogues) if (d.npc === npc && dialogueOpen(s, d, content) && (!best || (d.priority ?? 0) > (best.priority ?? 0))) best = d;
  return best;
}

/** What the resident says at a node: the first variant whose condition holds, else the plain text. */
export function nodeText(s: VillageState, d: DialogueDef, nodeId: string, content: Content): string {
  const n = d.nodes[nodeId];
  if (!n) return '';
  return n.variants?.find((v) => condOk(s, v.if, content, d.npc))?.text ?? n.text;
}

/** Why an answer cannot be given now, or null when it can. */
export function choiceBlock(s: VillageState, d: DialogueDef, c: DialogueChoice, content: Content): string | null {
  if (!condOk(s, c.requires, content, d.npc)) return 'Chưa đủ điều kiện';
  if (c.cost) {
    if ((c.cost.gold ?? 0) > s.gold) return 'Không đủ vàng';
    for (const [k, n] of Object.entries(c.cost.items ?? {})) if (holdingFor(s, k) < n) return 'Thiếu vật phẩm';
  }
  return null;
}

/** The answers to show at a node: those that are not hidden while blocked (each keeps its index in the node). */
export function visibleChoices(s: VillageState, d: DialogueDef, nodeId: string, content: Content): { c: DialogueChoice; i: number }[] {
  return d.nodes[nodeId].choices.map((c, i) => ({ c, i })).filter(({ c }) => !(c.hideIfBlocked && !condOk(s, c.requires, content, d.npc)));
}

/** Gives an answer: pays its cost, sets its flags, hands out its reward. Returns a reason when refused. Mutates `s`. */
export function dialogueAct(s: VillageState, a: DialogueAction, content: Content, events: VillageEvent[]): string | null {
  liraSettle(s, content); // a choice that changes how fast she fades must not rewrite the past
  const d = content.dialogueById.get(a.dialogue);
  if (!d) return 'Không có cuộc trò chuyện này.';
  if (dialogueDone(s, d.id)) return 'Cuộc trò chuyện này đã xong.';
  // Only the first node is tied to the story step: once begun, an answer that changes a flag must not cut the conversation off.
  if (a.node === d.start && !dialogueOpen(s, d, content)) return 'Chưa tới lúc nói chuyện này.';
  const node = d.nodes[a.node];
  const c = node?.choices[a.choice];
  if (!node || !c) return 'Lựa chọn không hợp lệ.';
  const block = choiceBlock(s, d, c, content);
  if (block) return block;
  if (c.cost?.gold) s.gold -= c.cost.gold;
  for (const [k, n] of Object.entries(c.cost?.items ?? {})) take(s, k, n);
  const flags = { ...(s.story.flags ?? {}) };
  for (const [k, v] of Object.entries(c.set ?? {})) flags[k] = v;
  if (c.end) flags[doneKey(d.id)] = 'yes';
  const values = { tb: 0, td: 0, pk: 0, ...(s.story.values ?? {}) };
  for (const [k, n] of Object.entries(c.values ?? {})) values[k as 'tb' | 'td' | 'pk'] += n ?? 0;
  const trace = { g: 0, t: 0, k: 0, ...(s.story.trace ?? {}) };
  if (c.trace) trace[c.trace.toLowerCase() as 'g' | 't' | 'k'] += 1;
  const rep = { dl: 0, gh: 0, hk: 0, ht: 0, ...(s.story.rep ?? {}) };
  for (const [k, n] of Object.entries(c.reputation ?? {})) rep[k as 'dl' | 'gh' | 'hk' | 'ht'] = Math.max(0, rep[k as 'dl' | 'gh' | 'hk' | 'ht'] + (n ?? 0));
  s.story = { ...s.story, flags, values, trace, rep };
  if (c.points) addPoints(s, d.npc, c.points, content, events);
  grant(s, c.reward, events);
  events.push({ type: 'chose', dialogue: d.id, node: a.node, choice: a.choice });
  return null;
}

/** Who is speaking a node: a resident id, "narrator" or "you". */
export const speakerOf = (d: DialogueDef, nodeId: string): string => d.nodes[nodeId]?.speaker ?? d.npc;

/** The scene that starts by itself now, if one is open (full-screen story moments). */
export function pendingScene(s: VillageState, content: Content): DialogueDef | null {
  for (const d of content.dialogues) if (d.auto && d.scene && dialogueOpen(s, d, content)) return d;
  return null;
}

/** The full-screen scene this resident has for you now, if their open conversation is one. */
export function sceneFor(s: VillageState, npc: string, content: Content): DialogueDef | null {
  const d = dialogueFor(s, npc, content);
  return d?.scene ? d : null;
}
