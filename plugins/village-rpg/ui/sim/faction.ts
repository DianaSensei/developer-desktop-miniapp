/**
 * Factions (content/factions.json): four groups you can join, one at a time.
 * Members get what only they can use (tools, gear, recipes, a store) and their own errands and conversations,
 * and rise in rank as their standing grows. Leaving costs standing and the faction's goods, and no faction will
 * have you again for 48 game hours. Membership lives in story flags: faction (id, or empty), faction_at, faction_left.
 */
import { dayMs } from './clock';
import type { Content, FactionDef, WhenCond } from './content';
import { grant } from './story';
import { take } from './social';
import type { VillageEvent, VillageState } from './village';

export type FactionId = 'dl' | 'gh' | 'hk' | 'ht';
export type FactionAction =
  | { kind: 'faction'; op: 'join'; id: string }
  | { kind: 'faction'; op: 'leave' }
  | { kind: 'factionBuy'; item: string }
  | { kind: 'factionClaim'; quest: string };

/** How long after leaving before any faction takes you: 48 game hours, which is two game days. */
export const REJOIN_HOURS = 48;
export const LEAVE_PENALTY = 3;

export const factionOf = (s: VillageState): string | null => s.story.flags?.faction || null;
export const repOf = (s: VillageState, id: string): number => s.story.rep?.[id as FactionId] ?? 0;

/** 1-based rank in the faction you belong to (0 when you are in none, or `id` is another). */
export function rankIn(s: VillageState, id: string, content: Content): number {
  const f = content.factionById.get(id);
  if (!f || factionOf(s) !== id) return 0;
  const rep = repOf(s, id);
  return f.ranks.reduce((r, rk, i) => (rep >= rk.rep ? i + 1 : r), 1);
}
export const rankOf = (s: VillageState, content: Content): number => {
  const id = factionOf(s);
  return id ? rankIn(s, id, content) : 0;
};
export const rankName = (f: FactionDef, rank: number): string => f.ranks[Math.max(0, rank - 1)]?.name ?? '';

/** Real work for a `when` / dialogue condition: membership and rank. */
export function factionOk(s: VillageState, w: { faction?: string; rank?: number; notFaction?: string } | undefined, content: Content): boolean {
  if (!w) return true;
  const mine = factionOf(s);
  if (w.faction !== undefined && (mine !== w.faction || rankIn(s, w.faction, content) < (w.rank ?? 1))) return false;
  if (w.notFaction !== undefined && mine === w.notFaction) return false;
  return true;
}

/** Story flag and faction parts of a `when`. */
export function whenHolds(s: VillageState, w: WhenCond | undefined, content: Content): boolean {
  if (!w) return true;
  if (w.flag !== undefined) {
    const v = s.story.flags?.[w.flag];
    if (v === undefined || (w.is !== undefined && v !== w.is)) return false;
  }
  return factionOk(s, w, content);
}

/** Game milliseconds left before a faction will have you again (0: now). */
export function cooldownLeft(s: VillageState, content: Content): number {
  const at = Number(s.story.flags?.faction_left);
  if (!Number.isFinite(at)) return 0;
  return Math.max(0, at + (REJOIN_HOURS / 24) * dayMs(content.rules) - s.gameMs);
}
/** "1 ngày 6 giờ" for a span of game milliseconds. */
export function gameSpan(ms: number, content: Content): string {
  const hours = Math.ceil((ms / dayMs(content.rules)) * 24);
  return hours >= 24 ? `${Math.floor(hours / 24)} ngày ${hours % 24} giờ` : `${hours} giờ`;
}

export function joinBlock(s: VillageState, id: string, content: Content): string | null {
  const f = content.factionById.get(id);
  if (!f) return 'Không có phe này.';
  if (factionOf(s)) return 'Bạn đang ở một phe. Phải rời phe đó trước.';
  if (!s.story.done?.includes(f.unlockAfter)) return `${f.name} chưa tìm tới bạn. Hãy đi tiếp cốt truyện.`;
  const left = cooldownLeft(s, content);
  if (left > 0) return `Bạn vừa rời một phe. Còn ${gameSpan(left, content)} (giờ trong game) nữa mới vào phe khác được.`;
  return null;
}

const addRep = (s: VillageState, delta: Partial<Record<FactionId, number>>) => {
  const rep = { dl: 0, gh: 0, hk: 0, ht: 0, ...(s.story.rep ?? {}) };
  for (const [k, n] of Object.entries(delta)) rep[k as FactionId] = Math.max(0, rep[k as FactionId] + (n ?? 0));
  s.story = { ...s.story, rep };
};

/** Faction goods the player holds, worn ones included. */
function confiscate(s: VillageState, id: string, content: Content): string[] {
  const taken: string[] = [];
  for (const key of Object.keys(s.items)) if (content.goods.get(key)?.faction === id) (taken.push(key), delete s.items[key]);
  const equip = { ...s.combat.equip };
  for (const [slot, key] of Object.entries(equip)) if (key && content.goods.get(key)?.faction === id) (taken.push(key), delete equip[slot as keyof typeof equip]);
  const lost = Object.entries(content.combat.skills).filter(([, sk]) => sk.faction === id).map(([k]) => k);
  s.combat = { ...s.combat, equip, learned: s.combat.learned.filter((k) => !lost.includes(k)), hotbar: s.combat.hotbar.map((k) => (k && lost.includes(k) ? null : k)) };
  return taken;
}

export const questClaimed = (s: VillageState, f: string, q: string): boolean => s.story.flags?.[`fq_${f}_${q}`] !== undefined;

export function factionAct(s: VillageState, action: FactionAction, content: Content, events: VillageEvent[]): string | null {
  if (action.kind === 'faction' && action.op === 'join') {
    const block = joinBlock(s, action.id, content);
    if (block) return block;
    s.story = { ...s.story, flags: { ...(s.story.flags ?? {}), faction: action.id, faction_at: String(s.gameMs) } };
    addRep(s, { [action.id]: 1 });
    events.push({ type: 'factionJoined', faction: action.id });
    return null;
  }
  const mine = factionOf(s);
  const f = mine ? content.factionById.get(mine) : undefined;
  if (action.kind === 'faction') {
    if (!f) return 'Bạn không thuộc phe nào.';
    const taken = confiscate(s, f.id, content);
    addRep(s, { [f.id]: -LEAVE_PENALTY });
    s.story = { ...s.story, flags: { ...(s.story.flags ?? {}), faction: '', faction_left: String(s.gameMs) } };
    events.push({ type: 'factionLeft', faction: f.id, taken });
    return null;
  }
  if (!f) return 'Bạn không thuộc phe nào.';
  const rank = rankIn(s, f.id, content);
  if (action.kind === 'factionBuy') {
    const st = f.store.find((x) => x.item === action.item);
    if (!st) return 'Kho phe không bán món này.';
    if (rank < st.rank) return `Cần bậc ${f.ranks[st.rank - 1].name} để mua.`;
    const name = content.goods.get(st.item)!.name;
    if (/^(tool|gear):/.test(st.item) && (s.items[st.item] ?? 0) > 0) return `Bạn đã có ${name} rồi.`;
    if (Object.values(s.combat.equip).includes(st.item)) return `Bạn đang mang ${name} rồi.`;
    if (s.gold < st.price) return 'Không đủ vàng.';
    s.gold -= st.price;
    s.items[st.item] = (s.items[st.item] ?? 0) + 1;
    events.push({ type: 'factionBought', item: st.item });
    return null;
  }
  const q = f.quests.find((x) => x.id === action.quest);
  if (!q) return 'Không có việc này.';
  if (questClaimed(s, f.id, q.id)) return 'Việc này đã xong.';
  if (rank < q.rank) return `Cần bậc ${f.ranks[q.rank - 1].name}.`;
  const gold = q.give.gold ?? 0;
  if (s.gold < gold) return 'Không đủ vàng để nộp.';
  for (const [k, n] of Object.entries(q.give.items ?? {})) if (holdingOf(s, k) < n) return 'Chưa đủ vật phẩm để nộp.';
  s.gold -= gold;
  for (const [k, n] of Object.entries(q.give.items ?? {})) take(s, k, n);
  s.story = { ...s.story, flags: { ...(s.story.flags ?? {}), [`fq_${f.id}_${q.id}`]: 'yes' } };
  addRep(s, q.rep ?? {});
  grant(s, q.reward, events);
  events.push({ type: 'factionQuest', faction: f.id, quest: q.id });
  return null;
}

import { holdingFor as holdingOf } from './social';
