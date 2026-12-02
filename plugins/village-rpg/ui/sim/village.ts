/**
 * The village rules engine: state, time advance and player actions.
 *
 * Pure functions only — no DOM, no React, no Date.now() inside. The same code
 * runs the offline game in the browser and, later, the authoritative server
 * of an online village: the client sends an action, the server runs the same
 * `act()` and rejects what the rules reject.
 */
import { CLIMATE, exposure } from './climate';
import { applyHazard, hazardOn } from './hazards';
import { claimTask, emptyTasks, ensureTasks, trackTasks, type TasksState } from './tasks';
import { SKILLS, type Content, type CropDef, type SkillId } from './content';
import { dayIndexOf, dayMs as dayMsOf, gameMinutesPerRealMs, timeOf } from './clock';
import { hash01, rainAreas, weatherFor, type Weather } from './weather';
import { animalAct, dailyAnimals, emptyPens, type AnimalAction, type PenState } from './animals';
import { advanceAutoFarm, autoFarmAct, type AutoFarm, type AutoFarmAction } from './autofarm';
import { advanceAutoFish, basketCount, rollFish, type AutoFishState, type FishAction } from './fishing';
import { emptyBarter, emptyShops, recoverShopPrices, shopAct, toolBonus, toolStamina, whenOk, type BarterState, type ShopAction as BuyAction, type ShopState } from './shops';
import { buildAct, fillPondAct, type BuildAction, type Structure } from './building';
import { combatAct, emptyCombat, maxHp, regenHp, type CombatAction, type CombatState } from './combat';
import { STORY_REV, emptyStory, progressStory, turnIn, type StoryAction, type StoryState } from './story';
import { dialogueAct, type DialogueAction } from './dialogue';
import { solvePuzzle } from './puzzle';
import { factionAct, type FactionAction } from './faction';
import { liraFeed, type LiraAction } from './lira';
import { markAchieved } from './achievements';
import { assignRequests, dailySocial, emptySocial, parcelUnlockStage, progressTutorial, socialAct, type SocialAction, type SocialState } from './social';

/**
 * 2: skills (was farmXp), resource nodes, workshops.
 * 3: several plots with tenure (rent/own), market prices.
 * 4: residents, beacon, first-day script, journal (SocialState).
 * 5: residents' shops, trade offers, tools, fertilizer.
 * 6: fishing skill (the pond is a node, added by ensureWorld).
 * 7: animal pens.
 * 8: combat (health, gear, kills), story chapters, combat skill.
 * Older data is migrated on load.
 */
export const VILLAGE_VERSION = 8;

/** Codex key of an item: produce of any star quality shares one entry. */
export const seenKey = (k: string) => (/^crop:[^:]+:[123]$/.test(k) ? k.split(':').slice(0, 2).join(':') : k);

/** Adds everything now in the bag to the codex (mutates `s.seen` when something is new). */
export function markSeen(s: VillageState): VillageState {
  let seen = s.seen;
  for (const [k, n] of Object.entries(s.items)) {
    const sk = seenKey(k);
    if (n > 0 && !seen[sk]) seen = { ...seen, [sk]: true };
  }
  if (seen !== s.seen) s.seen = seen;
  return s;
}

/** Size of one cell of the explored grid, in tiles. */
export const CELL = 8;
export const exploredDims = (content: Content) => ({ cols: Math.ceil(content.world.width / CELL), rows: Math.ceil(content.world.height / CELL) });
/** A new game starts with the village (x, y < 26) already known. */
export function startExplored(content: Content): string {
  const { cols, rows } = exploredDims(content);
  let out = '';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out += c * CELL < 26 && r * CELL < 26 ? '1' : '0';
  return out;
}

export type Tenure = 'none' | 'rent' | 'own';

/** A land parcel as placed in the world. */
export interface ParcelSpot {
  id: string;
  x0: number;
  y0: number;
  w: number;
  h: number;
  /** The new arrival's first plot: rented, first season free. */
  starter?: boolean;
}

export interface Plot extends ParcelSpot {
  tenure: Tenure;
  /** Rented plots: last season index paid for. */
  paidThrough: number;
  /**
   * Unpaid rent: no tilling, planting or watering until paid. Crops keep
   * growing and can still be harvested, so the player can always earn the
   * debt back (a plot that froze its own crops would be a dead end).
   */
  locked: boolean;
  /** Row-major, w × h. */
  tiles: Tile[];
}

export interface MarketEntry {
  /** Current price as a share of base price. */
  factor: number;
}

/** A shared resource node (tree, rock) as placed in the world. */
export interface NodeSpot {
  id: string;
  type: string;
  x: number;
  y: number;
}

export interface NodeState {
  type: string;
  stock: number;
  /** Real ms accumulated toward the next regrown unit. */
  regenMs: number;
  /** Fully used up: regrows at half speed until back to half stock (overuse rule). */
  exhausted: boolean;
  /** Used up and gone from the map (nodes that `vanish`). */
  gone?: boolean;
  /** Real ms until a gone node is due back. */
  respawnMs?: number;
  /** Due back: waiting for the game to pick a spot (`placeNode`). */
  place?: boolean;
  /** Where it stands now, when it has moved from its spot on the map. */
  x?: number;
  y?: number;
}

export interface Job {
  recipe: string;
  /** Real ms left; only the first job in the queue progresses. */
  leftMs: number;
}

export interface StationState {
  /** Upgrades bought at the smith: each adds a slot and queue places. */
  level?: number;
  queue: Job[];
  /** Finished goods waiting to be collected. */
  output: Record<string, number>;
}

export interface Crop {
  id: string;
  /** 0..1; ready at 1. */
  growth: number;
  /** True after the first harvest of a regrowing crop (uses regrowMinutes). */
  regrowing: boolean;
}

export interface Tile {
  soil: 'wild' | 'tilled';
  /** Watered for the current game day (rain sets it for every tile). */
  watered: boolean;
  crop: Crop | null;
  /** Fertilized: faster growth and better quality until the next harvest. */
  fert?: boolean;
}

export interface PlotRect {
  x0: number;
  y0: number;
  w: number;
  h: number;
}

export interface VillageState extends SocialState {
  v: number;
  seed: number;
  /** World time, real ms since the world began (see clock.ts). */
  gameMs: number;
  /** Wall-clock time of the last advance; used for offline catch-up. */
  lastRealMs: number;
  stamina: number;
  gold: number;
  /** Stackable goods: "seed:<crop>", "crop:<crop>:<stars 1-3>", "res:…", "mat:…", "food:…". */
  items: Record<string, number>;
  /** XP per skill. */
  skills: Record<SkillId, number>;
  nodes: Record<string, NodeState>;
  stations: Record<string, StationState>;
  plots: Plot[];
  /** Price state per market key ("crop:<id>" for produce of any quality, else the item key). */
  market: Record<string, MarketEntry>;
  /** Plots bought so far (each purchase costs more). */
  landBought: number;
  /** Action counter; feeds the deterministic quality roll. */
  actions: number;
  shops: ShopState;
  barter: BarterState;
  /** A rod hung at a pond (auto fishing), or null. */
  autoFish: AutoFishState | null;
  /** Auto-farm machines by structure id (seeds, fertilizer and on/off). */
  autoFarm?: Record<string, AutoFarm>;
  /** Natural ponds the player has filled in (their ids), for good. */
  filledPonds?: string[];
  /** Coop / barn by pen id (animals.json). */
  pens: Record<string, PenState>;
  combat: CombatState;
  story: StoryState;
  /** Map cells (8×8 tiles) the player has seen, row-major, '1' = seen: the minimap's fog of war. */
  explored: string;
  /** Things the player built (fences, lamps…); pens are in `pens`. */
  structures: Structure[];
  /** Today's daily tasks and this week's weekly tasks, with progress. */
  tasks: TasksState;
  /** The area the hero is in ('village' or a region id), for the temperature. */
  area: string;
  /** Starting buildings the player pulled down, as 'kind@x,y'. */
  removedProps?: string[];
  /** Upgrade level of each tool, bought from the smith. */
  toolLevels?: Record<string, number>;
  /** A warming or cooling dish still in effect. */
  climateBuff?: { warm: number; cool: number; untilMs: number };
  /** Items ever owned (by codex key: crops without their stars), for the codex. */
  seen: Record<string, true>;
  /** Clues found for the investigation book, by id: the game time they were found. */
  clues?: Record<string, number>;
  /** Achievements earned (they stay earned), by id. */
  achieved?: Record<string, true>;
}

export type VillageEvent =
  | { type: 'newDay'; day: number; season: number; weather: Weather; /** Rain falls on the village today. */ rainHere?: boolean }
  | { type: 'cropReady'; x: number; y: number; crop: string }
  | { type: 'harvest'; x: number; y: number; crop: string; stars: number; xp: number }
  | { type: 'levelUp'; skill: SkillId; level: number }
  | { type: 'gathered'; node: string; item: string; qty: number }
  | { type: 'jobDone'; station: string; recipe: string; output: string }
  | { type: 'ate'; key: string; stamina: number }
  | { type: 'rentPaid'; plot: string; amount: number }
  | { type: 'rentUnpaid'; plot: string; owed: number }
  | { type: 'talked'; npc: string; line: string; stamina: number }
  | { type: 'gifted'; npc: string; reaction: 'loved' | 'liked' | 'other' }
  | { type: 'delivered'; npc: string; gold: number }
  | { type: 'heartUp'; npc: string; hearts: number }
  | { type: 'beaconStage'; stage: number; name: string }
  | { type: 'page'; id: string }
  | { type: 'tutorialStep'; step: number }
  | { type: 'bought'; shop: string; item: string; qty: number; gold: number }
  | { type: 'bartered'; npc: string; offer: string }
  | { type: 'caught'; pond: string; item: string; perfect: boolean; auto?: boolean }
  | { type: 'basket'; goods: Record<string, number> }
  | { type: 'penBuilt'; pen: string }
  | { type: 'animalBought'; pen: string; name: string }
  | { type: 'animalsFed'; pen: string; count: number }
  | { type: 'animalPetted'; pen: string; name: string }
  | { type: 'collected'; pen: string; item: string; qty: number }
  | { type: 'equipped'; item: string; slot: string }
  | { type: 'defeated'; monster: string; gold: number; drops: Record<string, number> }
  | { type: 'hurt'; monster: string; dmg: number }
  | { type: 'dismantled'; item: string; back: Record<string, number> }
  | { type: 'fainted'; monster: string; goldLost: number }
  | { type: 'healed'; key: string; hp: number }
  | { type: 'visited'; place: string }
  | { type: 'storyStep'; chapter: string; step: string }
  | { type: 'chapterDone'; chapter: string }
  | { type: 'chose'; dialogue: string; node: string; choice: number }
  | { type: 'gave'; npc: string; key: string; qty: number }
  | { type: 'clue'; id: string }
  | { type: 'solved'; puzzle: string }
  | { type: 'wrong'; puzzle: string }
  | { type: 'liraFed'; item: string; vein: number }
  | { type: 'factionJoined'; faction: string }
  | { type: 'factionLeft'; faction: string; taken: string[] }
  | { type: 'factionBought'; item: string }
  | { type: 'factionQuest'; faction: string; quest: string }
  | { type: 'skillLearned'; skill: string; slot: number }
  | { type: 'skillLevel'; skill: string; level: number }
  | { type: 'autoFarmStopped'; id: string }
  | { type: 'enhanced'; item: string; level: number }
  | { type: 'built'; what: string; x: number; y: number }
  | { type: 'taskClaimed'; id: string; gold: number }
  | { type: 'hazard'; id: string; lostCrops: number; savedCrops: number; lostStructures: number }
  | { type: 'demolished'; what: string; refund: Record<string, number> }
  | { type: 'nodeGone'; node: string; name: string; minutes: number }
  | { type: 'nodeBack'; node: string; name: string }
  | { type: 'chestOpened'; tier: string; gold: number; items: Record<string, number> };

export type ActionKind = 'till' | 'plant' | 'water' | 'harvest' | 'fertilize';

export type TileAction =
  | { kind: 'till'; x: number; y: number }
  | { kind: 'plant'; x: number; y: number; crop: string }
  | { kind: 'water'; x: number; y: number }
  | { kind: 'harvest'; x: number; y: number }
  | { kind: 'fertilize'; x: number; y: number };

/**
 * Trading with Old Pell at fixed base prices. Interim: the market piece
 * replaces this with supply/demand prices.
 */
export type ShopAction = { kind: 'buy'; crop: string; qty: number } | { kind: 'sell'; key: string; qty: number };

export type WorkAction =
  | { kind: 'gather'; node: string }
  | { kind: 'queue'; station: string; recipe: string; qty?: number }
  | { kind: 'collect'; station: string }
  /** Pay for one more slot (and queue places) at a workshop. */
  | { kind: 'upgradeStation'; station: string }
  /** Upgrade an owned tool at the smith. */
  | { kind: 'upgradeTool'; tool: string }
  /** Drop a queued job and get its ingredients back. */
  | { kind: 'cancelJob'; station: string; index: number }
  | { kind: 'eat'; key: string }
  /** A gone node returns at (x, y), chosen by the game (free, near its kind). */
  | { kind: 'placeNode'; node: string; x: number; y: number };

export type LandAction = { kind: 'rent'; plot: string } | { kind: 'buyLand'; plot: string } | { kind: 'payRent'; plot: string };

export type Action = LiraAction | FactionAction | { kind: 'solve'; puzzle: string; answer: number[] } | { kind: 'turnin'; npc: string } | DialogueAction | AutoFarmAction | { kind: 'fillPond'; pond: string } | TileAction | ShopAction | WorkAction | LandAction | SocialAction | BuyAction | FishAction | AnimalAction | CombatAction | StoryAction | BuildAction | { kind: 'claimTask'; id: string } | { kind: 'setArea'; area: string } | { kind: 'explore'; cells: number[] };

export type ActResult = { ok: true; state: VillageState; events: VillageEvent[] } | { ok: false; reason: string };

// ── Construction & validation ─────────────────────────────────────────────

const emptyTiles = (p: PlotRect): Tile[] => Array.from({ length: p.w * p.h }, () => ({ soil: 'wild' as const, watered: false, crop: null }));

const plotFrom = (spot: ParcelSpot): Plot => ({
  ...spot,
  tenure: spot.starter ? 'rent' : 'none',
  paidThrough: 0, // starter: season 0 is free
  locked: false,
  tiles: emptyTiles(spot),
});

export function newVillage(content: Content, parcels: ParcelSpot[], seed: number, nowRealMs: number, nodes: NodeSpot[] = []): VillageState {
  const s = ensureWorld({
    v: VILLAGE_VERSION,
    seed: seed >>> 0,
    gameMs: 0,
    lastRealMs: nowRealMs,
    stamina: content.rules.stamina.max,
    gold: content.rules.starter.gold,
    items: { ...content.rules.starter.items },
    skills: { farming: 0, cooking: 0, carpentry: 0, gathering: 0, fishing: 0, combat: 0 },
    nodes: {},
    stations: {},
    plots: parcels.map(plotFrom),
    market: {},
    landBought: 0,
    actions: 0,
    shops: emptyShops(),
    barter: emptyBarter(),
    autoFish: null,
    pens: emptyPens(content),
    combat: emptyCombat(content),
    story: emptyStory(),
    seen: {},
    structures: [],
    tasks: emptyTasks(),
    area: 'village',
    explored: startExplored(content),
    ...emptySocial(content),
  }, nodes, content, parcels);
  assignRequests(s, 0, content);
  markSeen(s);
  return s;
}

/** Node type of a map id ('tree-12' → 'wood'), or undefined for an unknown id. */
export const nodeTypeOfId = (id: string, content: Content): string | undefined => content.nodeTypeByPrefix[id.slice(0, id.indexOf('-'))];

/** A node's state: what is saved, or the default (full stock, in place) for one nobody has touched. */
export function nodeAt(nodes: Record<string, NodeState>, id: string, content: Content): NodeState | undefined {
  const saved = nodes[id];
  if (saved) return saved;
  const type = nodeTypeOfId(id, content);
  const def = type ? content.nodeTypes[type] : undefined;
  return type && def ? { type, stock: def.stock, regenMs: 0, exhausted: false } : undefined;
}

/** The writable state of a node, created (and saved from now on) if it was untouched. */
function touchNode(s: VillageState, id: string, content: Content): NodeState | undefined {
  const n = nodeAt(s.nodes, id, content);
  if (n && !s.nodes[id]) s.nodes[id] = n;
  return n && s.nodes[id];
}

/** Back to default → no need to keep it in the save. */
const isDefault = (n: NodeState, def: { stock: number }) => !n.gone && !n.place && !n.exhausted && n.x === undefined && n.stock >= def.stock;

/**
 * Adds state for world nodes and content stations the save does not know yet
 * (new map features, new workshops), and drops ones that no longer exist.
 */
export function ensureWorld(s: VillageState, spots: NodeSpot[], content: Content, parcels: ParcelSpot[] = []): VillageState {
  // Only nodes that differ from the default are kept (spots are the map's, for the pond-only check below).
  void spots;
  const nodes: Record<string, NodeState> = {};
  for (const [id, n] of Object.entries(s.nodes)) {
    const def = content.nodeTypes[n.type];
    if (!def || nodeTypeOfId(id, content) !== n.type || isDefault(n, def)) continue;
    nodes[id] = n;
  }
  const stations: Record<string, StationState> = {};
  for (const id of content.stations.keys()) stations[id] = s.stations[id] ?? { queue: [], output: {} };
  // New parcels on the map appear as free land; existing plots keep their state.
  const plots = [...s.plots];
  for (const sp of parcels) if (!plots.some((p) => p.id === sp.id)) plots.push({ ...plotFrom(sp), tenure: 'none' });
  // New residents start as strangers; each gets today's request.
  const npcs = { ...s.npcs };
  const day = dayIndexOf(s.gameMs, content.rules);
  content.residents.forEach((r, i) => {
    if (!npcs[r.id]) {
      const pick = r.requests[Math.floor(hash01(s.seed, day, i, 9) * r.requests.length)];
      npcs[r.id] = { points: 0, talkedDay: -1, giftedDay: -1, request: { ...pick } };
    }
  });
  // New pens in the content start unbuilt.
  const pens = { ...emptyPens(content), ...(s.pens ?? {}) };
  return { ...s, nodes, stations, plots, npcs, pens };
}

export class InvalidVillageError extends Error {
  constructor(reason: string) {
    super(`Village data is invalid: ${reason}`);
    this.name = 'InvalidVillageError';
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function parseVillage(input: unknown, content: Content): VillageState {
  if (!isObj(input)) throw new InvalidVillageError('not an object');
  let raw: Record<string, unknown> = input;
  if (raw.v === 1) {
    // v1 → v2: farmXp becomes skills.farming; nodes/stations are filled by ensureWorld.
    if (!isNum(raw.farmXp)) throw new InvalidVillageError('bad farmXp');
    const { farmXp, ...rest } = raw;
    raw = { ...rest, v: 2, skills: { farming: farmXp, cooking: 0, carpentry: 0, gathering: 0 }, nodes: {}, stations: {} };
  }
  if (raw.v === 2) {
    // v2 → v3: the single plot becomes the rented starter plot, paid up to now.
    const { plot, tiles, ...rest } = raw as Record<string, unknown> & { plot: PlotRect; tiles: Tile[] };
    if (!isObj(plot) || !Array.isArray(tiles)) throw new InvalidVillageError('bad plot');
    const season = isNum(raw.gameMs) ? seasonIndexOf(raw.gameMs, content) : 0;
    raw = {
      ...rest,
      v: 3,
      plots: [{ id: 'home', ...plot, starter: true, tenure: 'rent', paidThrough: season, locked: false, tiles }],
      market: {},
      landBought: 0,
    };
  }
  if (raw.v === 3) raw = { ...raw, v: 4, ...emptySocial(content), npcs: {}, tutorial: content.tutorial.length };
  if (raw.v === 4) raw = { ...raw, v: 5, shops: emptyShops(), barter: emptyBarter() };
  if (raw.v === 5) raw = { ...raw, v: 6, skills: { ...(isObj(raw.skills) ? raw.skills : {}), fishing: 0 }, autoFish: null };
  if (raw.v === 6) raw = { ...raw, v: 7, pens: emptyPens(content) };
  if (raw.v === 7) {
    // v7 → v8: combat and story start fresh; steps already met (first day, beacon) complete on load.
    raw = { ...raw, v: 8, skills: { ...(isObj(raw.skills) ? raw.skills : {}), combat: 0 }, combat: emptyCombat(content), story: emptyStory() };
  }
  if (raw.v !== VILLAGE_VERSION) throw new InvalidVillageError(`unsupported version ${String(raw.v)}`);
  if (!isObj(raw.npcs) || !Object.values(raw.npcs).every((n) => isObj(n) && isNum(n.points) && isNum(n.talkedDay) && isNum(n.giftedDay))) {
    throw new InvalidVillageError('bad npcs');
  }
  const b = raw.beacon;
  if (!isObj(b) || !isNum(b.stage) || !isObj(b.given) || !isObj(b.byWho)) throw new InvalidVillageError('bad beacon');
  if (!isNum(raw.tutorial) || !Array.isArray(raw.pages) || !raw.pages.every((p) => typeof p === 'string')) throw new InvalidVillageError('bad story progress');
  if (!isObj(raw.market) || !Object.values(raw.market).every((m) => isObj(m) && isNum(m.factor))) throw new InvalidVillageError('bad market');
  if (!isNum(raw.landBought)) throw new InvalidVillageError('bad landBought');
  const sh = raw.shops;
  if (!isObj(sh) || !isNum(sh.day) || !isObj(sh.sold) || !isObj(sh.factor) || !Object.values(sh.factor).every((f) => isNum(f) && f >= 1)) throw new InvalidVillageError('bad shops');
  if (
    !isObj(raw.pens) ||
    !Object.values(raw.pens).every(
      (p) => isObj(p) && typeof p.built === 'boolean' && Array.isArray(p.animals) && p.animals.every((a) => isObj(a) && typeof a.id === 'string' && isNum(a.love) && isNum(a.fedDay) && isNum(a.pettedDay) && isNum(a.waiting)),
    )
  ) {
    throw new InvalidVillageError('bad pens');
  }
  // Early v8 saves (before combat skills): fill them in.
  if (isObj(raw.combat) && !Array.isArray(raw.combat.learned)) raw = { ...raw, combat: { ...raw.combat, learned: [], hotbar: emptyCombat(content).hotbar } };
  if (isObj(raw.combat) && !isObj(raw.combat.upgrades)) raw = { ...raw, combat: { ...raw.combat, upgrades: {} } };
  if (isObj(raw.combat) && !isObj(raw.combat.skillXp)) raw = { ...raw, combat: { ...raw.combat, skillXp: {} } };
  if (isObj(raw.combat) && !isObj(raw.combat.chests)) raw = { ...raw, combat: { ...raw.combat, chests: {} } };
  if (typeof raw.explored !== 'string' || raw.explored.length !== exploredDims(content).cols * exploredDims(content).rows) {
    // Older saves, or a map that grew: keep what is known, the village is known.
    const start = startExplored(content);
    const old = typeof raw.explored === 'string' ? raw.explored : '';
    raw = { ...raw, explored: start.split('').map((c, i) => (c === '1' || old[i] === '1' ? '1' : '0')).join('') };
  }
  if (!Array.isArray(raw.structures)) raw = { ...raw, structures: [] };
  if (typeof raw.area !== 'string') raw = { ...raw, area: 'village' };
  if (!isObj(raw.tasks) || !Array.isArray((raw.tasks as { daily?: unknown }).daily) || !Array.isArray((raw.tasks as { weekly?: unknown }).weekly)) raw = { ...raw, tasks: emptyTasks() };
  if (!isObj(raw.seen)) {
    // Older saves: everything held now counts as seen.
    const seen: Record<string, true> = {};
    if (isObj(raw.items)) for (const [k, n] of Object.entries(raw.items)) if (isNum(n) && n > 0) seen[seenKey(k)] = true;
    raw = { ...raw, seen };
  }
  raw = { ...raw, structures: (raw.structures as unknown[]).filter((x) => !isObj(x) || typeof x.kind !== 'string' || content.building.buildables[x.kind]) };
  if (!(raw.structures as unknown[]).every((x) => isObj(x) && typeof x.id === 'string' && typeof x.kind === 'string' && isNum(x.x) && isNum(x.y) && content.building.buildables[x.kind as string])) throw new InvalidVillageError('bad structures');
  const cb = raw.combat;
  if (!isObj(cb) || !isNum(cb.hp) || !isObj(cb.equip) || !isObj(cb.kills) || !isObj(cb.bossDay) || !Array.isArray(cb.learned) || !Array.isArray(cb.hotbar) || !isObj(cb.upgrades) || !isObj(cb.chests)) throw new InvalidVillageError('bad combat');
  if (cb.hotbar.length !== content.combat.hotbarSize) raw = { ...raw, combat: { ...cb, hotbar: Array.from({ length: content.combat.hotbarSize }, (_, i) => (cb.hotbar as unknown[])[i] ?? null) } };
  // Content that no longer exists is dropped instead of refusing the whole save.
  for (const [slot, k] of Object.entries(cb.equip)) if (k !== null && !content.goods.get(k as string)?.gear) (cb.equip as Record<string, unknown>)[slot] = null;
  const sto = raw.story;
  if (!isObj(sto) || !isNum(sto.chapter) || !isNum(sto.step) || !isNum(sto.count) || (sto.unseen !== null && typeof sto.unseen !== 'string')) throw new InvalidVillageError('bad story');
  // The story was rewritten: an older save follows the new one from the start (journal pages and rewards already earned stay).
  if (sto.rev !== STORY_REV) raw = { ...raw, story: emptyStory() };
  const af = raw.autoFish;
  if (af !== null && (!isObj(af) || typeof af.pond !== 'string' || !isObj(af.basket) || !isNum(af.progressMs) || !isNum(af.catches))) throw new InvalidVillageError('bad autoFish');
  const bt = raw.barter;
  if (!isObj(bt) || !isNum(bt.day) || !isObj(bt.used)) throw new InvalidVillageError('bad barter');
  if (!isObj(raw.skills) || !SKILLS.every((k) => isNum((raw.skills as Record<string, unknown>)[k]))) throw new InvalidVillageError('bad skills');
  if (!isObj(raw.nodes) || !Object.values(raw.nodes).every((n) => isObj(n) && typeof n.type === 'string' && isNum(n.stock) && isNum(n.regenMs) && typeof n.exhausted === 'boolean')) {
    throw new InvalidVillageError('bad nodes');
  }
  if (isObj(raw.stations)) {
    raw = {
      ...raw,
      stations: Object.fromEntries(
        Object.entries(raw.stations).map(([id, st]) => [id, isObj(st) && Array.isArray(st.queue) ? { ...st, queue: st.queue.filter((j) => !isObj(j) || typeof j.recipe !== 'string' || content.recipeById.has(j.recipe)) } : st]),
      ),
    };
  }
  if (
    !isObj(raw.stations) ||
    !Object.values(raw.stations).every(
      (st) => isObj(st) && Array.isArray(st.queue) && st.queue.every((j) => isObj(j) && typeof j.recipe === 'string' && content.recipeById.has(j.recipe) && isNum(j.leftMs)) && isObj(st.output),
    )
  ) {
    throw new InvalidVillageError('bad stations');
  }
  for (const k of ['seed', 'gameMs', 'lastRealMs', 'stamina', 'gold', 'actions'] as const) {
    if (!isNum(raw[k]) || (raw[k] as number) < 0) throw new InvalidVillageError(`bad ${k}`);
  }
  if (!isObj(raw.items) || !Object.values(raw.items).every((n) => isNum(n) && n >= 0)) throw new InvalidVillageError('bad items');
  if (!Array.isArray(raw.plots) || raw.plots.length > 20) throw new InvalidVillageError('bad plots');
  for (const p of raw.plots) {
    if (!isObj(p) || typeof p.id !== 'string' || ![p.x0, p.y0, p.w, p.h, p.paidThrough].every((n) => isNum(n) && n >= 0) || (p.w as number) * (p.h as number) > 400) {
      throw new InvalidVillageError('bad plot');
    }
    if (p.tenure !== 'none' && p.tenure !== 'rent' && p.tenure !== 'own') throw new InvalidVillageError('bad tenure');
    if (typeof p.locked !== 'boolean') throw new InvalidVillageError('bad plot lock');
    if (!Array.isArray(p.tiles) || p.tiles.length !== (p.w as number) * (p.h as number)) throw new InvalidVillageError('bad tiles');
  }
  for (const t of (raw.plots as Plot[]).flatMap((p) => p.tiles as unknown[]) as Record<string, unknown>[]) {
    if (!isObj(t) || (t.soil !== 'wild' && t.soil !== 'tilled') || typeof t.watered !== 'boolean') throw new InvalidVillageError('bad tile');
    if (t.crop !== null) {
      const c = t.crop;
      if (isObj(c) && typeof c.id === 'string' && !content.cropById.has(c.id)) {
        t.crop = null; // a crop that is gone from the game
        continue;
      }
      if (!isObj(c) || typeof c.id !== 'string' || !content.cropById.has(c.id) || !isNum(c.growth) || typeof c.regrowing !== 'boolean') {
        throw new InvalidVillageError('bad crop');
      }
    }
  }
  const out = raw as unknown as VillageState;
  // Old saves list every node; keep only the ones that differ from the default.
  out.nodes = Object.fromEntries(Object.entries(out.nodes).filter(([id, n]) => {
    const def = content.nodeTypes[n.type];
    return !!def && nodeTypeOfId(id, content) === n.type && !isDefault(n, def);
  }));
  progressStory(out, [], content);
  markSeen(out);
  markAchieved(out, content);
  return out;
}

// ── Queries ───────────────────────────────────────────────────────────────

/** The plot containing tile (x, y), if any (owned or not). */
/** Wells the player has built: where they are and how far each waters. */
function wellsOf(s: VillageState, content: Content): { x: number; y: number; r: number }[] {
  return s.structures.flatMap((st) => {
    const r = content.building.buildables[st.kind]?.waterRadius;
    return r ? [{ x: st.x, y: st.y, r }] : [];
  });
}
const nearWell = (wells: { x: number; y: number; r: number }[], x: number, y: number) => wells.some((w) => Math.hypot(w.x - x, w.y - y) <= w.r);

/** Jobs a workshop works side by side: its slots plus one per upgrade. */
export const stationSlots = (s: VillageState, id: string, content: Content): number => (content.stations.get(id)?.slots ?? 1) + (s.stations[id]?.level ?? 0);
/** Most jobs (working and waiting) a workshop holds: its queue plus four per upgrade. */
export const stationQueueCap = (s: VillageState, id: string, content: Content): number => (content.stations.get(id)?.queue ?? 1) + 4 * (s.stations[id]?.level ?? 0);

export function plotAt(s: VillageState, x: number, y: number): Plot | null {
  return s.plots.find((p) => x >= p.x0 && y >= p.y0 && x < p.x0 + p.w && y < p.y0 + p.h) ?? null;
}

export function tileAt(s: VillageState, x: number, y: number): Tile | null {
  const p = plotAt(s, x, y);
  return p ? p.tiles[(y - p.y0) * p.w + (x - p.x0)] : null;
}

/** Calls fn for every tile of every plot, with its world position. */
export function forEachTile(s: VillageState, fn: (tile: Tile, x: number, y: number, plot: Plot) => void): void {
  for (const p of s.plots) p.tiles.forEach((t, i) => fn(t, p.x0 + (i % p.w), p.y0 + Math.floor(i / p.w), p));
}

/** Plots the player may farm right now. */
export const usablePlots = (s: VillageState) => s.plots.filter((p) => p.tenure !== 'none' && !p.locked);

/** 0-based season counter since the world began (not wrapped to 0–3). */
export function seasonIndexOf(gameMs: number, content: Content): number {
  return Math.floor(dayIndexOf(gameMs, content.rules) / content.rules.time.daysPerSeason);
}

/** Price of the next plot purchase. */
export function landPrice(s: VillageState, content: Content): number {
  return Math.round(content.rules.land.buyPrice * content.rules.land.buyGrowth ** s.landBought);
}

/** Rent per season for a plot: the starter plot is cheaper so a casual player can always keep it. */
export function rentOf(p: ParcelSpot, content: Content): number {
  return p.starter ? content.rules.land.starterRentPerSeason : content.rules.land.rentPerSeason;
}

/** Rent owed on a plot right now (0 if paid up). */
export function rentOwed(s: VillageState, p: Plot, content: Content): number {
  if (p.tenure !== 'rent') return 0;
  return Math.max(0, seasonIndexOf(s.gameMs, content) - p.paidThrough) * rentOf(p, content);
}

// ── Market ─────────────────────────────────────────────────────────────────

/** Produce of every quality shares one price line. */
export const marketKey = (itemKey: string) => (itemKey.startsWith('crop:') ? itemKey.split(':').slice(0, 2).join(':') : itemKey);

/** Today's demand for an item: the level prices drift back to (same for every player). */
export function demandFactor(s: VillageState, key: string, content: Content): number {
  const day = dayIndexOf(s.gameMs, content.rules);
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return 1 + (hash01(s.seed, day, h, 3) * 2 - 1) * content.rules.market.dailyWobble;
}

export function priceFactor(s: VillageState, key: string, content: Content): number {
  const k = marketKey(key);
  return s.market[k]?.factor ?? demandFactor(s, k, content);
}

/** What selling `qty` of an item would pay now: each unit sold pushes the price down. */
export function sellQuote(s: VillageState, key: string, qty: number, content: Content): { total: number; unit: number; factorAfter: number } {
  const base = itemValue(key, content);
  const { dropPerUnit, minFactor } = content.rules.market;
  let f = priceFactor(s, key, content);
  const unit = Math.max(1, Math.round(base * f));
  let total = 0;
  for (let i = 0; i < qty; i++) {
    total += Math.max(1, Math.round(base * f));
    f = Math.max(minFactor, f * (1 - dropPerUnit));
  }
  return { total, unit, factorAfter: f };
}

export function skillLevel(xp: number, content: Content): number {
  return Math.floor(Math.sqrt(xp / content.skills.base)) + 1;
}

/** XP at which skill `level` starts. */
export const levelStartXp = (level: number, content: Content) => content.skills.base * (level - 1) ** 2;

/** Character level, from the total XP of all skills. */
export function characterLevel(s: VillageState, content: Content): number {
  const total = SKILLS.reduce((a, k) => a + s.skills[k], 0);
  return Math.floor(Math.sqrt(total / content.skills.characterBase)) + 1;
}

/** Adds skill XP and returns a levelUp event if a level was crossed. */
function gainSkill(s: VillageState, skill: SkillId, xp: number, content: Content, events: VillageEvent[]): void {
  const before = skillLevel(s.skills[skill], content);
  s.skills = { ...s.skills, [skill]: s.skills[skill] + xp };
  const after = skillLevel(s.skills[skill], content);
  if (after > before) events.push({ type: 'levelUp', skill, level: after });
}

/** How many of an input the player holds; "crop:<id>" counts every star quality. */
/** Item keys an input matches: "crop:<id>" = every quality, "fish:*" = every fish. */
function inputKeys(items: Record<string, number>, key: string): string[] {
  if (/^crop:[^:]+$/.test(key)) return [1, 2, 3].map((st) => `${key}:${st}`);
  if (key === 'fish:*') return Object.keys(items).filter((k) => k.startsWith('fish:')).sort((a, b) => (items[b] ?? 0) - (items[a] ?? 0));
  return [key];
}

export function countInput(items: Record<string, number>, key: string): number {
  return inputKeys(items, key).reduce((a, k) => a + (items[k] ?? 0), 0);
}

/** Removes inputs (lowest crop quality first). Caller has checked the counts. */
function consumeInput(items: Record<string, number>, key: string, n: number): void {
  const keys = inputKeys(items, key);
  let left = n;
  for (const k of keys) {
    const take = Math.min(left, items[k] ?? 0);
    if (!take) continue;
    items[k] -= take;
    if (items[k] === 0) delete items[k];
    left -= take;
  }
}

const addItem = (items: Record<string, number>, key: string, n: number) => {
  items[key] = (items[key] ?? 0) + n;
};

/** Real ms until a node regrows its next unit (0 if full). */
export function nodeRegenLeftMs(n: NodeState, content: Content): number {
  const def = content.nodeTypes[n.type];
  if (!def || n.stock >= def.stock) return 0;
  const per = def.regenMinutes * 60_000 * (n.exhausted ? 2 : 1);
  return Math.max(0, per - n.regenMs);
}

export const seedKey = (crop: string) => `seed:${crop}`;
export const cropKey = (crop: string, stars: number) => `crop:${crop}:${stars}`;

/** Every area rain can fall on: the village and each region. */
export const weatherAreas = (content: Content): string[] => ['village', ...content.world.regions.map((r) => r.id)];

/** Areas where it rains today (empty unless today's sky is rain). */
export function rainAreasToday(s: VillageState, content: Content): Set<string> {
  const t = timeOf(s.gameMs, content.rules);
  const wx = weatherFor(s.seed, t.day - 1, t.season, content.rules);
  return rainAreas(s.seed, t.day - 1, wx.sky, weatherAreas(content), wx.severe);
}

export function weatherToday(s: VillageState, content: Content): Weather {
  const t = timeOf(s.gameMs, content.rules);
  return weatherFor(s.seed, t.day - 1, t.season, content.rules);
}

export function canPlantNow(s: VillageState, crop: CropDef, content: Content): boolean {
  return crop.seasons.includes(timeOf(s.gameMs, content.rules).season);
}

/** Minutes of real time until a crop is ready, given its watering today. */
export function minutesLeft(crop: Crop, watered: boolean, content: Content): number {
  const def = content.cropById.get(crop.id)!;
  const base = crop.regrowing && def.regrowMinutes ? def.regrowMinutes : def.growMinutes;
  const speed = watered ? 1 + content.rules.farming.waterSpeedBonus : 1;
  return ((1 - crop.growth) * base) / speed;
}

// ── Time ──────────────────────────────────────────────────────────────────

const cloneState = (s: VillageState): VillageState => ({
  ...s,
  climateBuff: s.climateBuff ? { ...s.climateBuff } : undefined,
  removedProps: s.removedProps ? [...s.removedProps] : undefined,
  toolLevels: s.toolLevels ? { ...s.toolLevels } : undefined,
  tasks: s.tasks ? { ...s.tasks, daily: s.tasks.daily.map((t) => ({ ...t })), weekly: s.tasks.weekly.map((t) => ({ ...t })) } : emptyTasks(),
  items: { ...s.items },
  skills: { ...s.skills },
  plots: s.plots.map((p) => ({ ...p, tiles: p.tiles.map((t) => ({ ...t, crop: t.crop ? { ...t.crop } : null })) })),
  market: Object.fromEntries(Object.entries(s.market).map(([k, m]) => [k, { ...m }])),
  npcs: Object.fromEntries(Object.entries(s.npcs).map(([k, n]) => [k, { ...n }])),
  beacon: { stage: s.beacon.stage, given: { ...s.beacon.given }, byWho: { ...s.beacon.byWho } },
  pages: [...s.pages],
  shops: { day: s.shops.day, sold: { ...s.shops.sold }, factor: { ...s.shops.factor } },
  barter: { day: s.barter.day, used: { ...s.barter.used } },
  autoFish: s.autoFish ? { ...s.autoFish, basket: { ...s.autoFish.basket } } : null,
  filledPonds: s.filledPonds ? [...s.filledPonds] : undefined,
  autoFarm: s.autoFarm ? Object.fromEntries(Object.entries(s.autoFarm).map(([k, m]) => [k, { ...m }])) : undefined,
  pens: { ...s.pens },
  nodes: Object.fromEntries(Object.entries(s.nodes).map(([k, n]) => [k, { ...n }])),
  stations: Object.fromEntries(Object.entries(s.stations).map(([k, st]) => [k, { level: st.level, queue: st.queue.map((j) => ({ ...j })), output: { ...st.output } }])),
});

/** Regrows nodes and runs workshop queues for `ms` of real time. */
function advanceWork(s: VillageState, ms: number, content: Content, events: VillageEvent[]): void {
  for (const [nid, n] of Object.entries(s.nodes)) {
    const def = content.nodeTypes[n.type];
    if (!def) continue;
    if (n.gone) {
      if (!n.place) {
        n.respawnMs = (n.respawnMs ?? 0) - ms;
        if (n.respawnMs <= 0) n.place = true;
      }
      continue;
    }
    let t = ms;
    while (t > 0 && n.stock < def.stock) {
      const per = def.regenMinutes * 60_000 * (n.exhausted ? 2 : 1);
      const need = per - n.regenMs;
      if (t < need) {
        n.regenMs += t;
        t = 0;
      } else {
        t -= need;
        n.regenMs = 0;
        n.stock += 1;
        if (n.exhausted && n.stock >= def.stock / 2) n.exhausted = false;
      }
    }
    if (n.stock >= def.stock) n.regenMs = 0;
    if (isDefault(n, def)) delete s.nodes[nid]; // fully regrown: nothing to remember
  }
  for (const [id, st] of Object.entries(s.stations)) {
    // Cooking / carpentry level: the workshop works that much faster.
    const skill = content.stations.get(id)?.skill;
    let t = ms * (1 + content.skills.perks.workshopSpeedPerLevel * ((skill ? skillLevel(s.skills[skill], content) : 1) - 1));
    const slots = stationSlots(s, id, content);
    // The first `slots` jobs run side by side; a waiting job starts the moment one finishes.
    while (t > 0 && st.queue.length) {
      const active = st.queue.slice(0, slots);
      const dt = Math.min(t, ...active.map((j) => j.leftMs));
      for (const j of active) j.leftMs -= dt;
      t -= dt;
      for (const job of active) {
        if (job.leftMs > 0.0001) continue;
        st.queue.splice(st.queue.indexOf(job), 1);
        const rc = content.recipeById.get(job.recipe)!;
        addItem(st.output, rc.output, rc.outputQty ?? 1);
        const station = content.stations.get(id)!;
        gainSkill(s, station.skill, rc.xp, content, events);
        events.push({ type: 'jobDone', station: id, recipe: rc.id, output: rc.output });
      }
    }
  }
}

/**
 * Advances the world by `realMs` of real time: crops grow, stamina returns,
 * days roll over (watering resets, rain waters everything). Processes day by
 * day so watering only boosts the day it was done.
 */
export function advance(state: VillageState, realMs: number, content: Content): { state: VillageState; events: VillageEvent[] } {
  if (realMs <= 0) return { state, events: [] };
  const s = cloneState(state);
  const events: VillageEvent[] = [];
  const { rules } = content;
  const perMs = gameMinutesPerRealMs(rules);
  let remaining = realMs;

  while (remaining > 0) {
    // Real ms until the next midnight.
    const minutesIntoDay = ((rules.time.startHour * 60 + s.gameMs * perMs) % 1440 + 1440) % 1440;
    const toMidnight = Math.max(1, Math.ceil((1440 - minutesIntoDay) / perMs));
    const step = Math.min(remaining, toMidnight);

    forEachTile(s, (t, x, y) => {
      if (!t.crop || t.crop.growth >= 1) return;
      const def = content.cropById.get(t.crop.id)!;
      const minutes = t.crop.regrowing && def.regrowMinutes ? def.regrowMinutes : def.growMinutes;
      const speed = (t.watered ? 1 + rules.farming.waterSpeedBonus : 1) * (t.fert ? 1 + content.shopRules.fertilizer.speedBonus : 1);
      t.crop.growth = Math.min(1, t.crop.growth + (step / (minutes * 60_000)) * speed);
      if (t.crop.growth >= 1) events.push({ type: 'cropReady', x, y, crop: t.crop.id });
    });
    // Prices drift back toward today's demand.
    const keep = (1 - rules.market.recoverPerDay) ** (step / dayMsOf(rules));
    for (const [k, m] of Object.entries(s.market)) {
      const target = demandFactor(s, k, content);
      m.factor = target + (m.factor - target) * keep;
      if (Math.abs(m.factor - target) < 0.001) delete s.market[k]; // back to plain demand
    }
    recoverShopPrices(s, keep);
    {
      const hours = (step * perMs) / 60;
      const ex = exposure(s, content);
      const net = rules.stamina.regenPerGameHour * hours - CLIMATE.drainPerDegreePerHour * (ex.deficit + ex.excess) * hours;
      s.stamina = Math.max(0, Math.min(rules.stamina.max, s.stamina + net));
    }
    advanceWork(s, step, content, events);
    advanceAutoFish(s, step, content, skillLevel(s.skills.fishing, content), events);
    regenHp(s, step, content);

    const before = dayIndexOf(s.gameMs, rules);
    s.gameMs += step;
    remaining -= step;
    if (dayIndexOf(s.gameMs, rules) !== before) {
      const t = timeOf(s.gameMs, rules);
      const weather = weatherFor(s.seed, t.day - 1, t.season, rules);
      const wells = wellsOf(s, content);
      // Today's incident: drought dries the fields, others destroy crops or buildings.
      const dry = hazardOn(s.seed, t.day - 1, content)?.dry === true;
      const villageRain = !dry && rainAreas(s.seed, t.day - 1, weather.sky, weatherAreas(content), weather.severe).has('village');
      forEachTile(s, (tile, tx, ty) => (tile.watered = tile.soil === 'tilled' && (villageRain || (!dry && nearWell(wells, tx, ty)))));
      applyHazard(s, t.day - 1, content, events);
      events.push({ type: 'newDay', day: t.day, season: t.season, weather, rainHere: rainAreas(s.seed, t.day - 1, weather.sky, weatherAreas(content), weather.severe).has('village') });
      // Pens: yesterday's fed animals give their products.
      dailyAnimals(s, t.day - 1, content);
      // Residents: new requests, their own market sales.
      dailySocial(s, t.day - 1, content, events, (key, qty) => {
        const k = marketKey(key);
        const f = s.market[k]?.factor ?? demandFactor(s, k, content);
        s.market[k] = { factor: Math.max(rules.market.minFactor, f * (1 - rules.market.dropPerUnit) ** qty) };
      });
      // New season: rent is due on every rented plot.
      const season = seasonIndexOf(s.gameMs, content);
      if (season !== seasonIndexOf(s.gameMs - step, content)) {
        for (const p of s.plots) {
          if (p.tenure !== 'rent' || p.paidThrough >= season || p.locked) continue;
          const rent = rentOf(p, content);
          if (s.gold >= rent) {
            s.gold -= rent;
            p.paidThrough = season;
            events.push({ type: 'rentPaid', plot: p.id, amount: rent });
          } else {
            p.locked = true;
            events.push({ type: 'rentUnpaid', plot: p.id, owed: rentOwed(s, p, content) });
          }
        }
      }
    }
  }
  progressStory(s, events, content);
  advanceAutoFarm(s, realMs, content, events, (st, a) => actInner(st, a, content));
  ensureTasks(s, content);
  trackTasks(s, events);
  return { state: s, events };
}

/**
 * Catch-up after the game was closed: the world advances by the time away
 * (0 with offlineCapHours 0: the world pauses while the game is closed),
 * capped (rules.time.offlineCapHours) so a week away does not flood the plot.
 */
export function catchUp(state: VillageState, nowRealMs: number, content: Content): { state: VillageState; events: VillageEvent[]; awayMs: number } {
  const away = Math.max(0, nowRealMs - state.lastRealMs);
  const counted = Math.min(away, content.rules.time.offlineCapHours * 3_600_000);
  const r = advance(state, counted, content);
  return { state: { ...r.state, lastRealMs: nowRealMs }, events: r.events, awayMs: counted };
}

// ── Actions ───────────────────────────────────────────────────────────────

/** Stamina for a farm job; tools the player owns make some cheaper. */
export function staminaCost(kind: ActionKind, content: Content, s?: VillageState): number {
  const base = kind === 'fertilize' ? content.shopRules.fertilizer.stamina : content.rules.stamina[kind];
  return s ? toolStamina(s, kind, base, content) : base;
}

/** "Seed" slot value that means fertilizer instead of a crop. */
export const FERTILIZE = 'fertilizer';

/** What a click on this tile would do, for the hover hint and the smart action. */
export function suggestAction(s: VillageState, x: number, y: number, selectedSeed: string | null, _content?: Content): TileAction | null {
  const t = tileAt(s, x, y);
  if (!t) return null;
  if (t.soil === 'wild') return { kind: 'till', x, y };
  if (selectedSeed === FERTILIZE) {
    if (!t.fert) return { kind: 'fertilize', x, y };
    if (!t.crop) return null;
  }
  if (!t.crop) return selectedSeed && selectedSeed !== FERTILIZE ? { kind: 'plant', x, y, crop: selectedSeed } : null;
  if (t.crop.growth >= 1) return { kind: 'harvest', x, y };
  if (!t.watered) return { kind: 'water', x, y };
  return null;
}

/** Applies one player action. Rejections carry a reason fit to show the player. */
export function act(state: VillageState, action: Action, content: Content): ActResult {
  if (action.kind === 'setArea') {
    if (state.area === action.area || !weatherAreas(content).includes(action.area)) return { ok: true, state, events: [] };
    return { ok: true, state: { ...cloneState(state), area: action.area }, events: [] };
  }
  if (action.kind === 'claimTask') {
    const s = cloneState(state);
    ensureTasks(s, content);
    const events: VillageEvent[] = [];
    const reason = claimTask(s, action.id, events);
    return reason ? { ok: false, reason } : { ok: true, state: s, events };
  }
  const r0 = actInner(state, action, content);
  if (!r0.ok) return r0;
  // The story listens to every action's events (and to state such as the beacon).
  const r = { ...r0, state: { ...r0.state }, events: [...r0.events] };
  progressStory(r.state, r.events, content);
  ensureTasks(r.state, content);
  trackTasks(r.state, r.events);
  markSeen(r.state);
  markAchieved(r.state, content);
  // The first-day script listens to what the player just did.
  const key =
    action.kind === 'plant' ? 'plant' : action.kind === 'queue' ? `queue:${action.station}` : action.kind === 'talk' ? `talk:${action.npc}` : null;
  if (key && content.tutorial[r.state.tutorial]?.event === key) {
    const events = [...r.events];
    const s = { ...r.state };
    progressTutorial(s, key, content, events);
    return { ok: true, state: s, events };
  }
  return r;
}

function actInner(state: VillageState, action: Action, content: Content): ActResult {
  if (action.kind === 'claimTask' || action.kind === 'setArea') return { ok: false, reason: 'Xử lý ở act.' }; // handled by `act`
  if (action.kind === 'explore') {
    const { cols, rows } = exploredDims(content);
    const bits = state.explored.split('');
    let changed = false;
    for (const c of action.cells.slice(0, 40)) if (Number.isInteger(c) && c >= 0 && c < cols * rows && bits[c] !== '1') (bits[c] = '1'), (changed = true);
    return { ok: true, state: changed ? { ...state, explored: bits.join('') } : state, events: [] };
  }
  if (action.kind === 'build' || action.kind === 'demolish') {
    const s = cloneState(state);
    const events: VillageEvent[] = [];
    const reason = buildAct(s, action, content, events);
    if (reason) return { ok: false, reason };
    s.actions += 1;
    return { ok: true, state: s, events };
  }
  if (action.kind === 'equip' || action.kind === 'unequip' || action.kind === 'dismantle' || action.kind === 'defeat' || action.kind === 'hurt' || action.kind === 'heal' || action.kind === 'learnSkill' || action.kind === 'enhance' || action.kind === 'openChest' || action.kind === 'setHotbar' || action.kind === 'useSkill' || action.kind === 'dodge') {
    const s = cloneState(state);
    const events: VillageEvent[] = [];
    const reason = combatAct(s, action, content, events, (xp) => gainSkill(s, 'combat', xp, content, events));
    if (reason) return { ok: false, reason };
    s.actions += 1;
    return { ok: true, state: s, events };
  }
  if (action.kind === 'visit') {
    const s = cloneState(state);
    return { ok: true, state: s, events: [{ type: 'visited', place: action.place }] };
  }
  if (action.kind === 'feedLira') {
    const s = cloneState(state);
    const events: VillageEvent[] = [];
    const reason = liraFeed(s, action, content, events);
    return reason ? { ok: false, reason } : { ok: true, state: s, events };
  }
  if (action.kind === 'faction' || action.kind === 'factionBuy' || action.kind === 'factionClaim') {
    const s = cloneState(state);
    const events: VillageEvent[] = [];
    const reason = factionAct(s, action, content, events);
    return reason ? { ok: false, reason } : { ok: true, state: s, events };
  }
  if (action.kind === 'solve') {
    const s = cloneState(state);
    const events: VillageEvent[] = [];
    const reason = solvePuzzle(s, action, content, events);
    return reason ? { ok: false, reason } : { ok: true, state: s, events };
  }
  if (action.kind === 'turnin') {
    const s = cloneState(state);
    const events: VillageEvent[] = [];
    const reason = turnIn(s, action.npc, content, events);
    return reason ? { ok: false, reason } : { ok: true, state: s, events };
  }
  if (action.kind === 'choose') {
    const s = cloneState(state);
    const events: VillageEvent[] = [];
    const reason = dialogueAct(s, action, content, events);
    return reason ? { ok: false, reason } : { ok: true, state: s, events };
  }
  if (action.kind === 'storySeen') {
    const s = cloneState(state);
    s.story = { ...s.story, unseen: null };
    return { ok: true, state: s, events: [] };
  }
  if (action.kind === 'talk' || action.kind === 'gift' || action.kind === 'deliver') {
    const s = cloneState(state);
    const events: VillageEvent[] = [];
    const reason = socialAct(s, action, dayIndexOf(s.gameMs, content.rules), content, events);
    if (reason) return { ok: false, reason };
    s.actions += 1;
    return { ok: true, state: s, events };
  }
  if (action.kind === 'buy' || action.kind === 'sell') return trade(state, action, content);
  if (action.kind === 'buildPen' || action.kind === 'buyAnimal' || action.kind === 'feedPen' || action.kind === 'petAnimal' || action.kind === 'collectPen') {
    const s = cloneState(state);
    const events: VillageEvent[] = [];
    const reason = animalAct(s, action, dayIndexOf(s.gameMs, content.rules), content, events);
    if (reason) return { ok: false, reason };
    const got = events.find((e) => e.type === 'collected');
    if (got && got.type === 'collected') gainSkill(s, 'farming', got.qty * content.animals.xpPerProduct, content, events);
    s.actions += 1;
    return { ok: true, state: s, events };
  }
  if (action.kind === 'shopBuy' || action.kind === 'barter' || action.kind === 'escrow' || action.kind === 'receive') {
    const s = cloneState(state);
    const events: VillageEvent[] = [];
    const reason = shopAct(s, action, content, events);
    if (reason) return { ok: false, reason };
    s.actions += 1;
    return { ok: true, state: s, events };
  }
  if (action.kind === 'fillPond') {
    const s = cloneState(state);
    const reason = fillPondAct(s, action.pond, content);
    if (reason) return { ok: false, reason };
    s.actions += 1;
    return { ok: true, state: s, events: [] };
  }
  if (action.kind === 'autoSeed' || action.kind === 'autoLoad' || action.kind === 'autoPower') {
    const s = cloneState(state);
    const reason = autoFarmAct(s, action, content);
    if (reason) return { ok: false, reason };
    s.actions += 1;
    return { ok: true, state: s, events: [] };
  }
  if (action.kind === 'gather' || action.kind === 'queue' || action.kind === 'upgradeStation' || action.kind === 'upgradeTool' || action.kind === 'cancelJob' || action.kind === 'placeNode' || action.kind === 'collect' || action.kind === 'eat' || action.kind === 'fish' || action.kind === 'autoFishStart' || action.kind === 'autoFishCollect' || action.kind === 'autoFishStop') return work(state, action, content);
  if (action.kind === 'rent' || action.kind === 'buyLand' || action.kind === 'payRent') return land(state, action, content);
  const t = tileAt(state, action.x, action.y);
  const plot = plotAt(state, action.x, action.y);
  if (!t || !plot || plot.tenure === 'none') return { ok: false, reason: 'Ô này không thuộc mảnh đất của bạn.' };
  if (plot.locked && action.kind !== 'harvest') {
    return { ok: false, reason: `Đất bị khoá vì nợ ${rentOwed(state, plot, content)} vàng tiền thuê (vẫn thu hoạch được).` };
  }
  const cost = staminaCost(action.kind, content, state);
  if (state.stamina < cost) return { ok: false, reason: 'Hết thể lực. Nghỉ một lát (thể lực hồi theo thời gian).' };

  const s = cloneState(state);
  const tile = tileAt(s, action.x, action.y)!;
  const events: VillageEvent[] = [];

  switch (action.kind) {
    case 'till':
      if (s.structures.some((b) => b.x === action.x && b.y === action.y)) return { ok: false, reason: 'Có công trình trên ô này.' };
      if (tile.soil === 'tilled') return { ok: false, reason: 'Đất đã được cuốc.' };
      tile.soil = 'tilled';
      // Today's rain also wets freshly tilled soil.
      tile.watered = rainAreasToday(s, content).has('village') || nearWell(wellsOf(s, content), action.x, action.y);
      break;
    case 'plant': {
      if (s.structures.some((b) => b.x === action.x && b.y === action.y)) return { ok: false, reason: 'Có công trình trên ô này.' };
      const def = content.cropById.get(action.crop);
      if (!def) return { ok: false, reason: 'Không có loại hạt này.' };
      if (tile.soil !== 'tilled') return { ok: false, reason: 'Cần cuốc đất trước khi gieo.' };
      if (tile.crop) return { ok: false, reason: 'Ô này đã có cây.' };
      if (!canPlantNow(s, def, content)) {
        const names = def.seasons.map((i) => content.rules.time.seasonNames[i]).join(', ');
        return { ok: false, reason: `${def.name} chỉ gieo được vào mùa ${names}.` };
      }
      const key = seedKey(def.id);
      if ((s.items[key] ?? 0) < 1) return { ok: false, reason: `Hết hạt ${def.name}.` };
      s.items[key] -= 1;
      tile.crop = { id: def.id, growth: 0, regrowing: false };
      break;
    }
    case 'fertilize': {
      const item = content.shopRules.fertilizer.item;
      if (tile.soil !== 'tilled') return { ok: false, reason: 'Cần cuốc đất trước khi bón phân.' };
      if (tile.fert) return { ok: false, reason: 'Ô này đã bón phân rồi.' };
      if ((s.items[item] ?? 0) < 1) return { ok: false, reason: 'Hết phân bón. Mua ở chỗ Ilva.' };
      s.items[item] -= 1;
      if (s.items[item] === 0) delete s.items[item];
      tile.fert = true;
      break;
    }
    case 'water':
      if (!tile.crop) return { ok: false, reason: 'Chưa có cây để tưới.' };
      if (tile.watered) return { ok: false, reason: 'Hôm nay đã tưới rồi.' };
      tile.watered = true;
      break;
    case 'harvest': {
      if (!tile.crop || tile.crop.growth < 1) return { ok: false, reason: 'Cây chưa chín.' };
      const def = content.cropById.get(tile.crop.id)!;
      const f = content.rules.farming;
      const roll = hash01(s.seed, s.actions, 7);
      const bonus =
        (tile.watered ? f.wateredQualityBonus : 0) +
        (tile.fert ? content.shopRules.fertilizer.qualityBonus : 0) +
        content.skills.perks.farmingQualityPerLevel * (skillLevel(s.skills.farming, content) - 1);
      const stars = roll < f.qualityThreeStar + bonus / 2 ? 3 : roll < f.qualityThreeStar + f.qualityTwoStar + bonus ? 2 : 1;
      if (def.yields) {
        // Planted trees, hedges and grass give goods (logs, fences, hay), a little more at three stars.
        for (const [k, n] of Object.entries(def.yields)) s.items[k] = (s.items[k] ?? 0) + n + (stars === 3 ? 1 : 0);
      } else {
        const key = cropKey(def.id, stars);
        s.items[key] = (s.items[key] ?? 0) + 1;
      }
      events.push({ type: 'harvest', x: action.x, y: action.y, crop: def.id, stars, xp: def.xp });
      gainSkill(s, 'farming', def.xp, content, events);
      // A regrowing crop gives again only while it is in season; out of season it is done.
      const inSeason = def.seasons.includes(timeOf(s.gameMs, content.rules).season);
      tile.crop = def.regrowMinutes && inSeason ? { id: def.id, growth: 0, regrowing: true } : null;
      tile.fert = false;
      break;
    }
  }
  s.stamina -= cost;
  s.actions += 1;
  return { ok: true, state: s, events };
}

function trade(state: VillageState, action: ShopAction, content: Content): ActResult {
  if (!Number.isInteger(action.qty) || action.qty < 1 || action.qty > 999) return { ok: false, reason: 'Số lượng không hợp lệ.' };
  const s = cloneState(state);
  if (action.kind === 'buy') {
    const def = content.cropById.get(action.crop);
    if (!def) return { ok: false, reason: 'Không có loại hạt này.' };
    if (def.rare) return { ok: false, reason: 'Hạt này không bán ở quầy. Chỉ tìm thấy hoặc được tặng.' };
    const price = def.seedPrice * action.qty;
    if (s.gold < price) return { ok: false, reason: `Không đủ vàng (cần ${price}).` };
    s.gold -= price;
    s.items[seedKey(def.id)] = (s.items[seedKey(def.id)] ?? 0) + action.qty;
  } else {
    const have = s.items[action.key] ?? 0;
    if (have < action.qty) return { ok: false, reason: 'Không đủ hàng để bán.' };
    if (itemValue(action.key, content) <= 0) return { ok: false, reason: 'Món này không bán được.' };
    const q = sellQuote(s, action.key, action.qty, content);
    s.items[action.key] = have - action.qty;
    if (s.items[action.key] === 0) delete s.items[action.key];
    s.gold += q.total;
    s.market[marketKey(action.key)] = { factor: q.factorAfter };
  }
  s.actions += 1;
  return { ok: true, state: s, events: [] };
}

function work(state: VillageState, action: WorkAction | FishAction, content: Content): ActResult {
  const s = cloneState(state);
  const events: VillageEvent[] = [];
  switch (action.kind) {
    case 'fish': {
      const n = touchNode(s, action.pond, content);
      const def = n && content.nodeTypes[n.type];
      if (!n || !def || n.type !== 'pond') return { ok: false, reason: 'Không có ao ở đây.' };
      if (n.stock < 1) return { ok: false, reason: `Ao đã vắng cá, cá về lại sau khoảng ${Math.ceil(nodeRegenLeftMs(n, content) / 60_000)} phút.` };
      const cost = toolStamina(s, 'gather:pond', def.stamina, content);
      if (s.stamina < cost) return { ok: false, reason: 'Hết thể lực. Ăn gì đó hoặc nghỉ một lát.' };
      const item = rollFish(s, content, skillLevel(s.skills.fishing, content), action.perfect ? 'perfect' : 'manual', undefined, action.pond);
      if (!item) return { ok: false, reason: 'Giờ này không có cá cắn câu.' };
      n.stock -= 1;
      if (n.stock === 0) n.exhausted = true;
      s.stamina -= cost;
      addItem(s.items, item, 1);
      events.push({ type: 'caught', pond: action.pond, item, perfect: !!action.perfect });
      gainSkill(s, 'fishing', def.xp + (action.perfect ? 1 : 0), content, events);
      break;
    }
    case 'autoFishStart': {
      const n = nodeAt(s.nodes, action.pond, content);
      if (!n || n.type !== 'pond') return { ok: false, reason: 'Không có ao ở đây.' };
      if (s.autoFish && s.autoFish.pond !== action.pond) return { ok: false, reason: 'Bạn đang giăng lưới ở ao khác. Thu lưới ở đó trước.' };
      if (s.autoFish) return { ok: false, reason: 'Lưới đã giăng ở ao này rồi.' };
      s.autoFish = { pond: action.pond, basket: {}, progressMs: 0, catches: 0 };
      break;
    }
    case 'autoFishCollect':
    case 'autoFishStop': {
      const a = s.autoFish;
      if (!a) return { ok: false, reason: 'Bạn chưa giăng lưới ở đâu cả.' };
      const n = basketCount(a);
      if (action.kind === 'autoFishCollect' && n === 0) return { ok: false, reason: 'Giỏ chưa có cá.' };
      for (const [k, q] of Object.entries(a.basket)) addItem(s.items, k, q);
      if (n) {
        events.push({ type: 'basket', goods: { ...a.basket } });
        gainSkill(s, 'fishing', n * content.fishing.auto.xp, content, events);
      }
      s.autoFish = action.kind === 'autoFishStop' ? null : { ...a, basket: {} };
      break;
    }
    case 'gather': {
      const n = touchNode(s, action.node, content);
      const def = n && content.nodeTypes[n.type];
      if (!n || !def || n.type === 'pond') return { ok: false, reason: 'Không có gì để khai thác ở đây.' };
      if (n.gone) return { ok: false, reason: `${def.name} đã hết, sẽ mọc lại ở chỗ khác sau khoảng ${Math.ceil((n.respawnMs ?? 0) / 60_000)} phút.` };
      if (n.stock < 1) {
        const mins = Math.ceil(nodeRegenLeftMs(n, content) / 60_000);
        return { ok: false, reason: `${def.name} đã cạn, mọc lại sau khoảng ${mins} phút.` };
      }
      const cost = toolStamina(s, `gather:${n.type}`, def.stamina, content);
      if (s.stamina < cost) return { ok: false, reason: 'Hết thể lực. Ăn gì đó hoặc nghỉ một lát.' };
      const level = skillLevel(s.skills.gathering, content);
      const qty = hash01(s.seed, s.actions, 11) < def.bonusChance + def.bonusPerLevel * (level - 1) + toolBonus(s, n.type, content) ? 2 : 1;
      n.stock -= 1;
      if (n.stock === 0) {
        if (def.vanishes) {
          n.gone = true;
          n.respawnMs = (def.respawnMinutes ?? 10) * 60_000;
          events.push({ type: 'nodeGone', node: action.node, name: def.name, minutes: def.respawnMinutes ?? 10 });
        } else n.exhausted = true;
      }
      s.stamina -= cost;
      addItem(s.items, def.item, qty);
      events.push({ type: 'gathered', node: action.node, item: def.item, qty });
      gainSkill(s, 'gathering', def.xp, content, events);
      break;
    }
    case 'placeNode': {
      const n = s.nodes[action.node]; // only a gone node is saved
      const def = n && content.nodeTypes[n.type];
      if (!n || !def || !n.place) return { ok: false, reason: 'Không có gì cần đặt lại.' };
      if (![action.x, action.y].every((v) => Number.isInteger(v) && v >= 0 && v < 200)) return { ok: false, reason: 'Vị trí không hợp lệ.' };
      s.nodes[action.node] = { ...n, x: action.x, y: action.y, gone: false, place: false, respawnMs: 0, stock: def.stock, regenMs: 0, exhausted: false };
      events.push({ type: 'nodeBack', node: action.node, name: def.name });
      break;
    }
    case 'queue': {
      const st = s.stations[action.station];
      const station = content.stations.get(action.station);
      const rc = content.recipeById.get(action.recipe);
      if (!st || !station) return { ok: false, reason: 'Không có xưởng này.' };
      if (!rc || rc.station !== action.station) return { ok: false, reason: 'Xưởng này không làm được món đó.' };
      if (!whenOk(s, rc.when, content)) return { ok: false, reason: 'Bạn chưa biết công thức này. Ai đó trong làng có thể dạy.' };
      const want = Math.max(1, Math.min(50, Math.floor(action.qty ?? 1)));
      const cap = stationQueueCap(s, action.station, content);
      const space = cap - st.queue.length;
      if (space < 1) return { ok: false, reason: `${station.name} đang đủ ${cap} việc. Nâng cấp xưởng để thêm ô và chỗ chờ.` };
      let can = Math.min(want, space);
      for (const [k, need] of Object.entries(rc.inputs)) can = Math.min(can, Math.floor(countInput(s.items, k) / need));
      if (can < 1) {
        const k = Object.keys(rc.inputs).find((x) => countInput(s.items, x) < rc.inputs[x])!;
        return { ok: false, reason: `Thiếu ${itemName(k, content)} (cần ${rc.inputs[k]}).` };
      }
      for (const [k, need] of Object.entries(rc.inputs)) consumeInput(s.items, k, need * can);
      for (let i = 0; i < can; i++) st.queue.push({ recipe: rc.id, leftMs: rc.minutes * 60_000 });
      break;
    }
    case 'upgradeStation': {
      const st = s.stations[action.station];
      const station = content.stations.get(action.station);
      if (!st || !station) return { ok: false, reason: 'Không có xưởng này.' };
      const next = station.upgrades?.[st.level ?? 0];
      if (!next) return { ok: false, reason: `${station.name} đã nâng cấp tối đa.` };
      if (s.gold < next.gold) return { ok: false, reason: `Thiếu vàng (cần ${next.gold}).` };
      for (const [k, n] of Object.entries(next.items ?? {})) if (countInput(s.items, k) < n) return { ok: false, reason: `Thiếu ${itemName(k, content)} (cần ${n}).` };
      s.gold -= next.gold;
      for (const [k, n] of Object.entries(next.items ?? {})) consumeInput(s.items, k, n);
      st.level = (st.level ?? 0) + 1;
      break;
    }
    case 'upgradeTool': {
      const def = content.shopRules.tools[action.tool];
      if (!def?.upgrades?.length) return { ok: false, reason: 'Món này không nâng cấp được.' };
      if ((s.items[action.tool] ?? 0) < 1) return { ok: false, reason: 'Bạn chưa có công cụ này.' };
      const lvl = s.toolLevels?.[action.tool] ?? 0;
      const next = def.upgrades[lvl];
      if (!next) return { ok: false, reason: 'Đã nâng cấp tối đa.' };
      if (s.gold < next.gold) return { ok: false, reason: `Thiếu vàng (cần ${next.gold}).` };
      for (const [k, n] of Object.entries(next.items ?? {})) if (countInput(s.items, k) < n) return { ok: false, reason: `Thiếu ${itemName(k, content)} (cần ${n}).` };
      s.gold -= next.gold;
      for (const [k, n] of Object.entries(next.items ?? {})) consumeInput(s.items, k, n);
      s.toolLevels = { ...(s.toolLevels ?? {}), [action.tool]: lvl + 1 };
      break;
    }
    case 'cancelJob': {
      const st = s.stations[action.station];
      const job = st?.queue[action.index];
      if (!st || !job) return { ok: false, reason: 'Không có việc này.' };
      const rc = content.recipeById.get(job.recipe)!;
      for (const [k, n] of Object.entries(rc.inputs)) addItem(s.items, k, n);
      st.queue.splice(action.index, 1);
      break;
    }
    case 'collect': {
      const st = s.stations[action.station];
      if (!st || !Object.keys(st.output).length) return { ok: false, reason: 'Chưa có thành phẩm.' };
      for (const [k, n] of Object.entries(st.output)) addItem(s.items, k, n);
      st.output = {};
      break;
    }
    case 'eat': {
      const g = content.goods.get(action.key);
      if (!g || (!g.stamina && !g.climate)) return { ok: false, reason: 'Món này không ăn được.' };
      if ((s.items[action.key] ?? 0) < 1) return { ok: false, reason: `Hết ${g.name}.` };
      const max = content.rules.stamina.max;
      const hpMax = maxHp(s, content);
      if (s.stamina >= max && (!g.hp || s.combat.hp >= hpMax) && !g.climate) return { ok: false, reason: g.hp ? 'Thể lực và máu đang đầy.' : 'Thể lực đang đầy.' };
      s.items[action.key] -= 1;
      if (s.items[action.key] === 0) delete s.items[action.key];
      const gained = Math.min(g.stamina ?? 0, max - s.stamina);
      if (g.climate) s.climateBuff = { warm: g.climate.warm ?? 0, cool: g.climate.cool ?? 0, untilMs: s.gameMs + g.climate.hours * 3_600_000 };
      s.stamina += gained;
      if (g.hp) s.combat = { ...s.combat, hp: Math.min(hpMax, s.combat.hp + g.hp) };
      events.push({ type: 'ate', key: action.key, stamina: gained });
      break;
    }
  }
  s.actions += 1;
  return { ok: true, state: s, events };
}

function land(state: VillageState, action: LandAction, content: Content): ActResult {
  const s = cloneState(state);
  const p = s.plots.find((x) => x.id === action.plot);
  if (!p) return { ok: false, reason: 'Không có mảnh đất này.' };
  const events: VillageEvent[] = [];
  const season = seasonIndexOf(s.gameMs, content);
  const rent = rentOf(p, content);
  const needStage = parcelUnlockStage(p.id, content);
  if (needStage > s.beacon.stage && p.tenure === 'none') {
    return { ok: false, reason: `Mảnh đất này chưa mở: câu chuyện phải đi tới lớp ấn thứ ${needStage}.` };
  }
  switch (action.kind) {
    case 'rent':
      if (p.tenure !== 'none') return { ok: false, reason: 'Mảnh đất này đã có người dùng.' };
      if (s.gold < rent) return { ok: false, reason: `Cần ${rent} vàng để thuê mùa này.` };
      s.gold -= rent;
      p.tenure = 'rent';
      p.paidThrough = season;
      events.push({ type: 'rentPaid', plot: p.id, amount: rent });
      break;
    case 'buyLand': {
      if (p.tenure === 'own') return { ok: false, reason: 'Bạn đã sở hữu mảnh đất này.' };
      const price = landPrice(s, content) + rentOwed(s, p, content);
      if (s.gold < price) return { ok: false, reason: `Cần ${price} vàng để mua.` };
      s.gold -= price;
      p.tenure = 'own';
      p.locked = false;
      s.landBought += 1;
      break;
    }
    case 'payRent': {
      const owed = rentOwed(s, p, content);
      if (!owed) return { ok: false, reason: 'Không nợ tiền thuê.' };
      if (s.gold < owed) return { ok: false, reason: `Cần ${owed} vàng để trả nợ.` };
      s.gold -= owed;
      p.paidThrough = season;
      p.locked = false;
      events.push({ type: 'rentPaid', plot: p.id, amount: owed });
      break;
    }
  }
  s.actions += 1;
  return { ok: true, state: s, events };
}

/** Display name of an item key ("crop:wheat:2" → "Lúa mì"). */
export function itemName(key: string, content: Content): string {
  if (key === 'fish:*') return 'Cá (loại nào cũng được)';
  const g = content.goods.get(key);
  if (g) return g.name;
  const [kind, id] = key.split(':');
  const crop = content.cropById.get(id);
  if (!crop) return key;
  return kind === 'seed' ? `Hạt ${crop.name}` : crop.name;
}

/** Sell value of an item key at base price (the market adds supply/demand later). */
export function itemValue(key: string, content: Content): number {
  const good = content.goods.get(key);
  if (good) return good.sellPrice;
  const [kind, id, stars] = key.split(':');
  const def = content.cropById.get(id);
  if (!def) return 0;
  if (kind === 'seed') return Math.floor(def.seedPrice / 2);
  return Math.round(def.sellPrice * (content.rules.farming.starPriceMultiplier[Number(stars) - 1] ?? 1));
}
