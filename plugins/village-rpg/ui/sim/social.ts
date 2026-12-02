/**
 * Village life: residents (affection, daily requests, their own trading and
 * beacon contributions), the beacon's stages, the scripted first day and the
 * journal. Pure functions over VillageState, used by village.ts.
 */
import type { Content, ResidentDef } from './content';
import { hash01 } from './weather';
import type { VillageEvent, VillageState } from './village';

export interface ResidentState {
  /** Affection points; hearts = points / pointsPerHeart. */
  points: number;
  /** Day index of the last talk / gift (once per day each). */
  talkedDay: number;
  giftedDay: number;
  request: { item: string; qty: number; gold: number } | null;
}

export interface BeaconState {
  /** Index of the open stage; equals the number of stages when all are lit. */
  stage: number;
  /** What has been put into the open stage, by need key. */
  given: Record<string, number>;
  /** Who contributed to the open stage, in need units ("player" or a resident id). */
  byWho: Record<string, number>;
}

export interface SocialState {
  npcs: Record<string, ResidentState>;
  beacon: BeaconState;
  /** Index of the current first-day step; equals the step count when done. */
  tutorial: number;
  /** Journal pages found, in order. */
  pages: string[];
}

export type SocialAction =
  | { kind: 'talk'; npc: string }
  | { kind: 'gift'; npc: string; key: string }
  | { kind: 'deliver'; npc: string }
  | { kind: 'contribute'; key: string; qty: number };

export const SOCIAL_KINDS = ['talk', 'gift', 'deliver', 'contribute'] as const;

export function emptySocial(content: Content): SocialState {
  return {
    npcs: Object.fromEntries(content.residents.map((r) => [r.id, { points: 0, talkedDay: -1, giftedDay: -1, request: null }])),
    beacon: { stage: 0, given: {}, byWho: {} },
    tutorial: 0,
    pages: [],
  };
}

export const hearts = (points: number, content: Content) =>
  Math.min(content.social.maxHearts, Math.floor(points / content.social.pointsPerHeart));

const keyHash = (k: string) => {
  let h = 0;
  for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) | 0;
  return h;
};

/**
 * The resident's line for today: the lines of the highest heart tier reached ("0", "3", "6"...), plus the lines
 * of every story chapter reached ("from:swamp" = once the chapter with that id has begun), so they keep up with the story
 * whatever order the chapters are in.
 */
export function residentLine(r: ResidentDef, points: number, seed: number, day: number, content: Content, story?: { chapter: number; done?: string[] }): string {
  const h = hearts(points, content);
  const top = (keys: number[]) => keys.sort((a, b) => b - a)[0];
  const keys = Object.keys(r.lines);
  const tier = top(keys.filter((k) => /^\d+$/.test(k)).map(Number).filter((t) => t <= h));
  const reached = (id: string) => !!story && (story.done?.includes(id) || content.chapters.findIndex((c) => c.id === id) <= story.chapter);
  const chapterKeys = keys.filter((k) => k.startsWith('from:') && reached(k.slice(5)));
  // Of the chapters reached, the latest in the story speaks.
  const latest = chapterKeys.sort((a, b) => content.chapters.findIndex((c) => c.id === b.slice(5)) - content.chapters.findIndex((c) => c.id === a.slice(5)))[0];
  const lines = [...(r.lines[String(tier)] ?? []), ...(latest ? r.lines[latest] : [])];
  return lines[Math.floor(hash01(seed, day, keyHash(r.id), 5) * lines.length)];
}

/** Needs of the open beacon stage still missing (empty once every stage is lit). */
export function beaconRemaining(s: VillageState, content: Content): Record<string, number> {
  const stage = content.beacon.stages[s.beacon.stage];
  if (!stage) return {};
  return Object.fromEntries(Object.entries(stage.needs).map(([k, n]) => [k, Math.max(0, n - (s.beacon.given[k] ?? 0))]));
}

/** Beacon stage (1-based) whose lighting opens this parcel; 0 if it is open from the start. */
export function parcelUnlockStage(parcelId: string, content: Content): number {
  const i = content.beacon.stages.findIndex((st) => st.unlocks.parcels.includes(parcelId));
  return i < 0 ? 0 : i + 1;
}

/** How many of a beacon need the player holds; "food:*" counts every food. */
export function holdingFor(s: VillageState, key: string): number {
  if (key === 'gold') return s.gold;
  if (key === 'food:*') return Object.entries(s.items).reduce((a, [k, n]) => a + (k.startsWith('food:') ? n : 0), 0);
  if (/^crop:[^:]+$/.test(key)) return [1, 2, 3].reduce((a, st) => a + (s.items[`${key}:${st}`] ?? 0), 0);
  return s.items[key] ?? 0;
}

export function take(s: VillageState, key: string, n: number): void {
  if (key === 'gold') {
    s.gold -= n;
    return;
  }
  const keys =
    key === 'food:*'
      ? Object.keys(s.items).filter((k) => k.startsWith('food:'))
      : /^crop:[^:]+$/.test(key)
        ? [1, 2, 3].map((st) => `${key}:${st}`)
        : [key];
  let left = n;
  for (const k of keys) {
    const t = Math.min(left, s.items[k] ?? 0);
    if (!t) continue;
    s.items[k] -= t;
    if (s.items[k] === 0) delete s.items[k];
    left -= t;
  }
}

export function addPoints(s: VillageState, npc: string, pts: number, content: Content, events: VillageEvent[]): void {
  const r = s.npcs[npc];
  const before = hearts(r.points, content);
  r.points = Math.min(content.social.maxHearts * content.social.pointsPerHeart, r.points + pts);
  const after = hearts(r.points, content);
  if (after > before) events.push({ type: 'heartUp', npc, hearts: after });
}

/** Puts goods into the open stage; lights the stage (and opens its unlocks) when complete. */
function giveToBeacon(s: VillageState, key: string, qty: number, who: string, content: Content, events: VillageEvent[]): void {
  s.beacon.given = { ...s.beacon.given, [key]: (s.beacon.given[key] ?? 0) + qty };
  s.beacon.byWho = { ...s.beacon.byWho, [who]: (s.beacon.byWho[who] ?? 0) + qty };
  const remaining = beaconRemaining(s, content);
  if (Object.values(remaining).every((n) => n === 0)) {
    const done = content.beacon.stages[s.beacon.stage];
    events.push({ type: 'beaconStage', stage: s.beacon.stage + 1, name: done.name });
    for (const pg of done.unlocks.pages) grantPage(s, pg, events);
    s.beacon = { stage: s.beacon.stage + 1, given: {}, byWho: {} };
  }
}

function grantPage(s: VillageState, id: string, events: VillageEvent[]): void {
  if (s.pages.includes(id)) return;
  s.pages = [...s.pages, id];
  events.push({ type: 'page', id });
}

/** Gives every resident the request for `day` (deterministic per world seed). */
export function assignRequests(s: VillageState, day: number, content: Content): void {
  content.residents.forEach((r, i) => {
    const st = s.npcs[r.id] ?? { points: 0, talkedDay: -1, giftedDay: -1, request: null };
    const pick = r.requests[Math.floor(hash01(s.seed, day, i, 9) * r.requests.length)];
    s.npcs[r.id] = { ...st, request: { ...pick } };
  });
}

/** New game day: fresh requests, residents trade at the market and chip into the beacon. */
export function dailySocial(s: VillageState, day: number, content: Content, events: VillageEvent[], marketDrop: (key: string, qty: number) => void): void {
  assignRequests(s, day, content);
  content.residents.forEach((r) => {
    for (const [k, n] of Object.entries(r.dailySales)) marketDrop(k, n);
    const remaining = beaconRemaining(s, content);
    for (const [k, n] of Object.entries(r.contribution)) {
      const give = Math.min(n, remaining[k] ?? 0);
      if (give > 0) giveToBeacon(s, k, give, r.id, content, events);
    }
  });
}

/** Applies a social action to an already-cloned state. Returns a refusal reason, or null. */
export function socialAct(s: VillageState, action: SocialAction, day: number, content: Content, events: VillageEvent[]): string | null {
  if (action.kind === 'contribute') {
    const remaining = beaconRemaining(s, content);
    if (!content.beacon.stages[s.beacon.stage]) return 'Ngọn đèn đã sáng trọn vẹn.';
    const need = remaining[action.key];
    if (!need) return 'Ngọn đèn không cần thứ này lúc này.';
    const qty = Math.min(action.qty, need, holdingFor(s, action.key));
    if (qty < 1) return 'Bạn không có thứ này để góp.';
    take(s, action.key, qty);
    events.push({ type: 'contributed', key: action.key, qty });
    giveToBeacon(s, action.key, qty, 'player', content, events);
    return null;
  }
  const r = content.residentById.get(action.npc);
  const st = s.npcs[action.npc];
  if (!r || !st) return 'Không có người này.';
  switch (action.kind) {
    case 'talk': {
      const first = st.talkedDay !== day;
      s.npcs[action.npc] = { ...st, talkedDay: day };
      let stamina = 0;
      if (first) {
        addPoints(s, action.npc, content.social.talkPoints, content, events);
        if (r.stamina) {
          stamina = Math.min(r.stamina, content.rules.stamina.max - s.stamina);
          s.stamina += stamina;
        }
      }
      events.push({ type: 'talked', npc: action.npc, line: residentLine(r, s.npcs[action.npc].points, s.seed, day, content, s.story), stamina });
      return null;
    }
    case 'gift': {
      if (st.giftedDay === day) return `${r.name} đã nhận quà của bạn hôm nay rồi.`;
      if (holdingFor(s, action.key) < 1 || action.key === 'gold') return 'Bạn không có món này.';
      const base = action.key.startsWith('crop:') ? action.key.split(':').slice(0, 2).join(':') : action.key;
      const reaction = r.loves.includes(base) ? 'loved' : r.likes.includes(base) ? 'liked' : 'other';
      take(s, action.key, 1);
      s.npcs[action.npc] = { ...st, giftedDay: day };
      addPoints(s, action.npc, content.social.giftPoints[reaction], content, events);
      events.push({ type: 'gifted', npc: action.npc, reaction });
      return null;
    }
    case 'deliver': {
      const req = st.request;
      if (!req) return `${r.name} không nhờ gì hôm nay.`;
      if (holdingFor(s, req.item) < req.qty) return `Cần ${req.qty} ${req.item} để giao.`;
      take(s, req.item, req.qty);
      s.gold += req.gold;
      s.npcs[action.npc] = { ...st, request: null };
      addPoints(s, action.npc, content.social.requestPoints, content, events);
      events.push({ type: 'delivered', npc: action.npc, gold: req.gold });
      return null;
    }
  }
}

/** Advances the first-day script if `eventKey` is what the current step waits for. */
export function progressTutorial(s: VillageState, eventKey: string, content: Content, events: VillageEvent[]): void {
  const step = content.tutorial[s.tutorial];
  if (!step || step.event !== eventKey) return;
  s.tutorial += 1;
  events.push({ type: 'tutorialStep', step: s.tutorial });
  if (s.tutorial === content.tutorial.length) {
    s.gold += content.tutorialReward.gold;
    grantPage(s, content.tutorialReward.page, events);
  }
}
