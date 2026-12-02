/**
 * Typed, validated view of the JSON content in ../content. Content is data so
 * it can be tuned without touching code; validation runs once at load (and in
 * tests) so a typo in a JSON file fails loudly instead of producing NaN crops.
 */
import cropsJson from '../content/crops.json';
import gatheringJson from '../content/gathering.json';
import goodsJson from '../content/goods.json';
import recipesJson from '../content/recipes.json';
import npcsJson from '../content/npcs.json';
import beaconJson from '../content/beacon.json';
import storyJson from '../content/story.json';
import rulesJson from '../content/rules.json';
import shopsJson from '../content/shops.json';
import fishingJson from '../content/fishing.json';
import animalsJson from '../content/animals.json';
import combatJson from '../content/combat.json';
import questsJson from '../content/quests.json';
import dialoguesJson from '../content/dialogues.json';
import investigationJson from '../content/investigation.json';
import puzzlesJson from '../content/puzzles.json';
import factionsJson from '../content/factions.json';
import liraJson from '../content/lira.json';
import buildingsJson from '../content/buildings.json';
import worldJson from '../content/world.json';

export interface CropDef {
  id: string;
  name: string;
  /** A rare seed: not sold at the stall, only found or given (its seedPrice is what it is worth, not what it costs). */
  rare?: boolean;
  seasons: number[];
  growMinutes: number;
  regrowMinutes?: number;
  sellPrice: number;
  seedPrice: number;
  xp: number;
  color: string;
  leaf: string;
  /** How the ripe plant is drawn: root, tuber, carrot, bush, berry, head, gourd, stalk or wheat. */
  shape?: string;
  /** Harvesting gives these goods instead of a crop (trees give logs, hedges fences, grass hay). */
  yields?: Record<string, number>;
}

export interface Rules {
  time: { dayRealMinutes: number; daysPerSeason: number; startHour: number; offlineCapHours: number; seasonNames: string[] };
  stamina: { max: number; till: number; plant: number; water: number; harvest: number; regenPerGameHour: number };
  farming: { waterSpeedBonus: number; qualityTwoStar: number; qualityThreeStar: number; wateredQualityBonus: number; starPriceMultiplier: number[] };
  weather: { rain: number[]; cloudy: number[]; fogNight: number[] };
  starter: { items: Record<string, number>; gold: number };
  land: { rentPerSeason: number; starterRentPerSeason: number; buyPrice: number; buyGrowth: number };
  market: { dropPerUnit: number; recoverPerDay: number; minFactor: number; dailyWobble: number };
}

export type SkillId = 'farming' | 'cooking' | 'carpentry' | 'gathering' | 'fishing' | 'combat';
export const SKILLS: SkillId[] = ['farming', 'cooking', 'carpentry', 'gathering', 'fishing', 'combat'];

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

export interface GoodDef {
  key: string;
  /** Only this faction's members may use it; it is taken back when they leave. */
  faction?: string;
  /** A line of the item's story, shown on its card (an item with a memory). */
  memory?: string;
  rarity?: Rarity;
  name: string;
  sellPrice: number;
  stamina?: number;
  /** Health restored when eaten. */
  hp?: number;
  /** Equipment: worn in one slot, adds to attack / defence / max health. */
  gear?: GearStats;
  /** Eating it protects from cold (warm) and/or heat (cool) for `hours` game hours. */
  climate?: { warm?: number; cool?: number; hours: number };
}

export type GearSlot = 'weapon' | 'armor' | 'charm';
export const GEAR_SLOTS: GearSlot[] = ['weapon', 'armor', 'charm'];
export interface GearEffects {
  crit?: number;
  burn?: number;
  dodge?: number;
  thorns?: number;
  regen?: number;
  killHeal?: number;
  loot?: number;
  /** Attack speed ±, tiles of reach ±, extra crit multiplier, offsets monsters' evade, bleed chance, extra knockback. */
  speed?: number;
  range?: number;
  critDmg?: number;
  accuracy?: number;
  bleed?: number;
  knock?: number;
  /** Degrees of protection from cold / from heat. */
  warm?: number;
  cool?: number;
}
export type GearEffect = keyof GearEffects;
export interface GearStats {
  slot: GearSlot;
  /** Weapon look and swing: sword, dagger, spear, hammer, blade. */
  type?: string;
  atk?: number;
  def?: number;
  hp?: number;
  effects?: GearEffects;
}

export interface MonsterDef {
  name: string;
  /** Which base look to draw (default: the monster's own id), and a CSS filter to tint it. */
  sprite?: string;
  tint?: string;
  hp: number;
  atk: number;
  def: number;
  speed: number;
  aggro: number;
  range: number;
  windup: number;
  cooldown: number;
  xp: number;
  gold: [number, number];
  /** [item, chance 0–1, qty, optional max qty]. */
  drops: [string, number, number, number?][];
  night?: boolean;
  boss?: boolean;
  /** Knockback resistance (bosses and big monsters are heavy). */
  weight?: number;
  /** Chance to dodge a hit (a player's accuracy offsets it). */
  evade?: number;
  /** Drawn size multiplier. */
  scale?: number;
  /** Keeps this far from the player while shooting. */
  kite?: number;
  /** Flits about instead of walking straight. */
  erratic?: boolean;
  attacks: MonsterAttackDef[];
  enrage?: { at: number; speed: number; windup: number; attacks: MonsterAttackDef[] };
}

export type MonsterAttackType = 'swing' | 'slam' | 'pounce' | 'charge' | 'bolt' | 'volley' | 'summon';
export const ATTACK_TYPES: MonsterAttackType[] = ['swing', 'slam', 'pounce', 'charge', 'bolt', 'volley', 'summon'];
export interface MonsterAttackDef {
  id: string;
  type: MonsterAttackType;
  windup: number;
  recover: number;
  /** Damage multiplier (default 1). */
  mult?: number;
  /** Distances at which it is chosen. */
  min?: number;
  max?: number;
  /** Seconds before it can be used again. */
  cd?: number;
  weight?: number;
  /** swing/slam: radius of the circle. */
  radius?: number;
  /** pounce: leap distance. */
  dist?: number;
  /** charge: length, width and speed of the dash. */
  len?: number;
  width?: number;
  speed?: number;
  /** volley: projectiles and the fan's spread (rad). */
  count?: number;
  spread?: number;
  /** summon: monster id and the most that may be alive. */
  minion?: string;
  limit?: number;
}

export type SkillEffect = 'strike' | 'sweep' | 'dash' | 'guard' | 'heal' | 'rally' | 'stun' | 'wave' | 'lunge' | 'quake' | 'rend' | 'execute' | 'parry' | 'frenzy';
export interface CombatSkillDef {
  name: string;
  icon: string;
  text: string;
  effect: SkillEffect;
  mult?: number;
  radius?: number;
  tiles?: number;
  seconds?: number;
  reduce?: number;
  hp?: number;
  /** execute: only works on targets below this share of their health. */
  below?: number;
  cooldown: number;
  stamina: number;
  /** A faction's skill: learned in the factions panel by its members of at least `rank`, and lost on leaving. */
  faction?: string;
  rank?: number;
  needs: { level?: number; gold?: number; items?: Record<string, number>; kills?: Record<string, number>; hearts?: number };
}

/** A condition on the story or on faction membership. Everything given must hold. */
export interface WhenCond {
  flag?: string;
  /** With `flag`: the value it must have. */
  is?: string;
  /** Member of this faction (at `rank` or higher, when given). */
  faction?: string;
  rank?: number;
  /** Not a member of this faction. */
  notFaction?: string;
}

export interface LiraRules {
  startChapter: string;
  max: number;
  /** Mạch when the clock starts. */
  startAt: number;
  decayPerDay: number;
  warnBelow: number;
  feed: Record<string, number>;
  modifiers: { when: WhenCond; decayMult: number }[];
}

export interface FactionQuestDef {
  id: string;
  text: string;
  /** Lowest rank that can take it. */
  rank: number;
  /** What you hand over. */
  give: { gold?: number; items?: Record<string, number> };
  reward?: QuestReward;
  /** Standing it changes, with this faction and others (rivals can lose some). */
  rep?: Partial<Record<'dl' | 'gh' | 'hk' | 'ht', number>>;
}
export interface FactionDef {
  id: 'dl' | 'gh' | 'hk' | 'ht';
  name: string;
  icon: string;
  color: string;
  /** Resident who speaks for the faction (their conversations unlock with rank). */
  leader: string;
  blurb: string;
  /** Chapter that must be finished before you can join. */
  unlockAfter: string;
  perks: string[];
  ranks: { name: string; rep: number }[];
  store: { item: string; price: number; rank: number }[];
  quests: FactionQuestDef[];
}

export interface SpawnZoneDef {
  id: string;
  monster: string;
  area: [number, number, number, number];
  max: number;
  every: number;
  /** Story stage that opens the zone. */
  stage: number;
  /** Only while a story flag is set (to `is`, when given): what you chose changes what lives here. */
  when?: WhenCond;
}
export interface ChestTierDef {
  name: string;
  stage: number;
  gold: [number, number];
  loot: [string, number, number, number?][];
}
export interface ChestRules {
  max: number;
  everySeconds: number;
  lifeSeconds: number;
  areas: { area: [number, number, number, number]; weights: Record<string, number> }[];
  tiers: Record<string, ChestTierDef>;
}

export interface RegionDef {
  id: string;
  name: string;
  area: [number, number, number, number];
  ground: string;
  stage: number;
  skip?: [number, number, number, number];
  /** Patches of other ground within the region, by smooth noise: `share` of its tiles, in blobs about `scale` tiles wide. */
  mix?: { ground: string; share: number; scale: number }[];
  density: { tree: number; rock: number; ore: number; herb: number; dead: number; decor: number; wheat?: number };
}
export interface WorldRules {
  width: number;
  height: number;
  regions: RegionDef[];
  trails: [number, number, number, number][];
  ponds: [number, number, number, number][];
  /** Stepped rock massifs: [x, y, w, h, tier]; stacked rectangles make terraces. Nobody can walk on them. */
  cliffs?: [number, number, number, number, number][];
  /** Smooth hills (and hollows if negative): [centre x, centre y, radius x, radius y, height in tiles]. */
  hills?: [number, number, number, number, number][];
  gates: { x0: number; y0: number; x1: number; y1: number; stage: number; label: string }[];
  landmarks: { id: string; name: string; kind: string; x: number; y: number; w: number; h: number; center: [number, number]; r: number; clear: number }[];
}

export interface CombatRules {
  dodge: { stamina: number; cooldown: number; distance: number; iframes: number };
  combo: { window: number; hits: number; mult: number[] };
  zones: SpawnZoneDef[];
  chests: ChestRules;
  enhance: { max: number; statPerLevel: number; bars: number[]; gold: number[] };
  teacher: string;
  dismantle: { ratio: Record<string, number>; fallback: Record<string, Record<string, number>>; enhanceRefund: number };
  hotbarSize: number;
  skills: Record<string, CombatSkillDef>;
  baseHp: number;
  hpPerLevel: number;
  baseAtk: number;
  atkPerLevel: number;
  attackCooldown: number;
  regenPerMinute: number;
  faintGoldShare: number;
  faintGoldMax: number;
  monsters: Record<string, MonsterDef>;
}

export interface QuestCheck {
  tutorialDone?: boolean;
  /** Done when a conversation answer has set this flag. */
  flag?: string;
  /** Hand over `n` of this item (or "gold") to the resident `to`, from their Quests tab. */
  give?: string;
  to?: string;
  /** Done when you have built at least `n` of this kind of structure (e.g. fence). */
  built?: string;
  talk?: string;
  equip?: GearSlot;
  defeat?: string;
  n?: number;
  visit?: string;
  have?: string;
}
export interface QuestReward {
  gold?: number;
  items?: Record<string, number>;
  page?: string;
  /** Clues for the investigation book (investigation.json). */
  clues?: string[];
}
export interface QuestStep {
  id: string;
  text: string;
  /** The resident who gives this quest: it is listed in their Quests tab. A `give` step lists under whoever it is handed to. */
  giver?: string;
  check: QuestCheck;
  reward?: QuestReward;
}
/** What a conversation node or answer asks for: flags set (and their value), friendship, goods. */
export interface DialogueCond {
  flag?: string;
  /** With `flag`: it must have exactly this value. */
  is?: string;
  notFlag?: string;
  minHearts?: number;
  gold?: number;
  items?: Record<string, number>;
  /** Member of this faction (at `rank` or higher, when given). */
  faction?: string;
  rank?: number;
  /** Lira's Mạch at least / below this. */
  vein?: number;
  veinBelow?: number;
  /** Clues already in the investigation book. */
  clues?: string[];
  /** At least this many of each kind of structure you built (e.g. { fence: 6 }). */
  built?: Record<string, number>;
  /** Fewer than this many of each kind (e.g. { fence: 6 } holds while you have 5 or fewer). */
  builtBelow?: Record<string, number>;
}
export interface DialogueChoice {
  text: string;
  /** Node the conversation goes to. Without `next`, `end` or `leave` it stays on the same node. */
  next?: string;
  /** Finishes the conversation for good (it will not be offered again). */
  end?: boolean;
  /** Closes the conversation without finishing it: it can be started again. */
  leave?: boolean;
  /** Story flags this answer sets (name -> value). */
  set?: Record<string, string>;
  requires?: DialogueCond;
  /** Not shown at all while `requires` fails (instead of shown greyed out). */
  hideIfBlocked?: boolean;
  cost?: { gold?: number; items?: Record<string, number> };
  reward?: QuestReward;
  /** Friendship points with the resident. */
  points?: number;
  /** What this answer teaches Lira: compassion (tb), pragmatism (td), defiance (pk). */
  values?: Partial<Record<'tb' | 'td' | 'pk', number>>;
  /** Counts toward the player's record with guardians: kill, spare, befriend. */
  trace?: 'G' | 'T' | 'K';
  /** Standing with the village (dl), the Church (gh), the secret society (hk). */
  reputation?: Partial<Record<'dl' | 'gh' | 'hk' | 'ht', number>>;
}
export interface DialogueNode {
  text: string;
  /** The resident's face while saying this (default: normal). */
  mood?: 'normal' | 'smile' | 'angry' | 'sad';
  /** Who speaks: a resident (default: the conversation's resident), "narrator" (no face) or "you". */
  speaker?: string;
  /** Scene backdrop for full-screen scenes: day, night, road, lamp, cellar, dream. */
  backdrop?: string;
  /** The first one whose condition holds replaces `text`. */
  variants?: { if: DialogueCond; text: string }[];
  choices: DialogueChoice[];
}
export interface DialogueDef {
  id: string;
  npc: string;
  /** "chapter/step": offered only while the story is at that step. Without it, whenever `when` holds. */
  at?: string;
  when?: DialogueCond;
  /** Of several open conversations the highest is offered (default 0). */
  priority?: number;
  /** Plays as a full-screen scene (like a story cutscene) instead of a tab in the resident's window. */
  scene?: boolean;
  /** Starts by itself as soon as it is open (needs `scene`). */
  auto?: boolean;
  start: string;
  nodes: Record<string, DialogueNode>;
}

/** One entry of the investigation book. */
export interface ClueDef {
  id: string;
  text: string;
  /** What to look for while it is still unfound. */
  hint?: string;
}
export interface MysteryDef {
  id: string;
  title: string;
  intro: string;
  /** A counted collection (e.g. fragments 12/36): total slots, found ones show their clue. */
  total?: number;
  clues: ClueDef[];
}
export interface InvestigationRules {
  mysteries: MysteryDef[];
}
/** A puzzle the player solves in a full-screen panel. */
export interface PuzzleDef {
  id: string;
  title: string;
  text: string;
  /** "chapter/step": open only while the story is at that step. */
  at?: string;
  /** Dials to turn: each has the symbols it shows. */
  dials: { label: string; symbols: string[] }[];
  /** The right symbol index for each dial. */
  solution: number[];
  /** Hints shown after 3 and 6 wrong tries. */
  hints?: string[];
  reward?: QuestReward;
  /** Goods the player must hold to try it (for example the Seal Glove). */
  requires?: { items?: Record<string, number>; flag?: string; clues?: string[] };
  /** Each wrong try hurts: this much health lost (never to death). */
  wrongHurt?: number;
  /** Each wrong try costs this many game minutes (the day moves on while you reason it out). */
  wrongMinutes?: number;
  /** Only at night (the story says the thing shows only by moonlight). */
  night?: boolean;
  /** What the player is told when they are at the place, the story waits for the puzzle, but it cannot be tried yet. */
  closed?: string;
  /** Flag set when solved (default "solved:<id>"). */
  flag?: string;
  /** Where it opens from (the lamp, a station...): free text for the UI. */
  where?: string;
}

export interface Chapter {
  id: string;
  /** Chapters that must be finished first (none: available from the start). */
  requires?: string[];
  title: string;
  intro: string;
  outro: string;
  reward?: QuestReward;
  /** Finishing it opens the world up to this stage (parcels, gates, regions, journal pages). */
  opens?: number;
  steps: QuestStep[];
}

export interface ShopDef {
  id: string;
  /** Resident who runs it (shop button in their dialog, heart discount). */
  npc: string;
  name: string;
  stock: { item: string; price: number; daily: number }[];
}

export interface BarterDef {
  id: string;
  npc: string;
  give: Record<string, number>;
  get: Record<string, number>;
  minHearts: number;
  daily: number;
  /** Offered only once a story flag is set (to `is`, when given), or to members of a faction. */
  when?: WhenCond;
}

/** A tool: cheaper jobs, an optional extra-yield chance on some node types, and upgrades bought from the smith. */
export interface ToolDef {
  text: string;
  /** Works only for members of this faction. */
  faction?: string;
  /** Chance of an extra unit on `bonusFor` nodes, before any upgrade. */
  baseBonus?: number;
  stamina: Record<string, number>;
  /** Node types the upgrades' `bonus` (chance of an extra unit) applies to. */
  bonusFor?: string[];
  upgrades?: { gold: number; items?: Record<string, number>; stamina: Record<string, number>; bonus: number }[];
}

export interface ShopRules {
  buyRisePerUnit: number;
  buyMaxFactor: number;
  heartDiscount: number;
  /** Tool item → description and stamina overrides ("till", "water", "gather:<node type>"). */
  tools: Record<string, ToolDef>;
  fertilizer: { item: string; stamina: number; speedBonus: number; qualityBonus: number; text: string };
}

export interface FishDef {
  item: string;
  weight: number;
  seasons: number[];
  /** [from, to) game hours; may wrap midnight. Absent = any hour. */
  hours?: [number, number];
  rare?: boolean;
  /** Where it lives: 'village' or region ids. Absent = every pond. */
  regions?: string[];
  /** Fishing level needed to catch it. */
  minLevel: number;
}

export interface FishingRules {
  // (auto.netSize: most fish a net hauls in at once)
  biteSeconds: [number, number];
  reelSeconds: number;
  perfectSeconds: number;
  rareBonusPerLevel: number;
  perfectRareBonus: number;
  manualRareBonus: number;
  auto: { everyMinutes: number; levelSpeedup: number; basket: number; rareFactor: number; xp: number; netSize?: number };
  species: FishDef[];
}

export interface PenDef {
  id: string;
  name: string;
  animal: string;
  capacity: number;
  /** Goods ("gold" included) spent once to build it. */
  build: Record<string, number>;
  /** Top-left tile of a pen built before pens could be placed anywhere. */
  home: [number, number];
}

export interface BuildableDef {
  name: string;
  icon: string;
  w: number;
  h: number;
  cost: Record<string, number>;
  text: string;
  light?: boolean;
  /** Can be walked over (paths, bridges): does not block its tile. */
  walk?: boolean;
  /** Speed factor while standing on it. */
  speed?: number;
  /** Goes on water instead of land (a bridge). */
  water?: boolean;
  /** Stands on a plot you rent or own (the auto-farm machine), not on bare land. */
  inPlot?: boolean;
  /** A pond the player digs: a water spot to fish at (fill it by demolishing). */
  pond?: boolean;
  /** A well: waters every tilled tile within this many tiles each morning. */
  waterRadius?: number;
  /** A processing building: its kind is the id of a station in recipes.json; one can stand. */
  station?: boolean;
  /** A scarecrow: harvests ripe crops within this many tiles by itself. */
  harvestRadius?: number;
}
export interface BuildingRules {
  /** Things standing from the start that can be pulled down for materials: by prop kind. */
  defaults?: Record<string, { name: string; icon: string; refund: Record<string, number> }>;
  refund: number;
  maxStructures: number;
  buildables: Record<string, BuildableDef>;
}

export interface AnimalDef {
  name: string;
  price: number;
  /** Eaten once per game day from the bag; "crop:<id>" = any quality. */
  feed: Record<string, number>;
  product: string;
  names: string[];
}

export interface AnimalRules {
  /** Fences around a pen that turn it into a pasture, and how far (tiles) they may stand from it. */
  pastureFences?: number;
  pastureRadius?: number;
  petLove: number;
  fedLove: number;
  hungryLove: number;
  bonusLoveDivisor: number;
  maxWaiting: number;
  xpPerProduct: number;
  pens: PenDef[];
  animals: Record<string, AnimalDef>;
}

export interface StationDef {
  id: string;
  name: string;
  /** Jobs worked in parallel. */
  slots: number;
  /** Most jobs (working + waiting) at once. */
  queue: number;
  skill: SkillId;
  /** Each upgrade adds one working slot and four places in the queue. */
  upgrades?: { gold: number; items?: Record<string, number> }[];
}

export interface RecipeDef {
  id: string;
  station: string;
  /** Item key → count; "crop:<id>" matches any star quality. */
  inputs: Record<string, number>;
  output: string;
  /** Units made per job (default 1). */
  outputQty?: number;
  minutes: number;
  xp: number;
  /** Known only once a story flag is set (to `is`, when given): a recipe someone taught you. */
  when?: WhenCond;
}

export interface NodeTypeDef {
  name: string;
  item: string;
  stock: number;
  regenMinutes: number;
  stamina: number;
  xp: number;
  bonusChance: number;
  bonusPerLevel: number;
  /** Disappears when used up and comes back elsewhere after `respawnMinutes`. */
  vanishes?: boolean;
  respawnMinutes?: number;
  /** Map ids are '<idPrefix>-<n>' (tree-3). */
  idPrefix: string;
}

export type PlaceName = 'home' | 'work' | 'market';

export interface ResidentDef {
  id: string;
  name: string;
  job: string;
  places: Record<PlaceName, [number, number]>;
  /** [fromHour, toHour, place]; ranges may wrap midnight. */
  schedule: [number, number, PlaceName][];
  loves: string[];
  likes: string[];
  stamina?: number;
  requests: { item: string; qty: number; gold: number }[];
  dailySales: Record<string, number>;
  /** "chapter/step": the resident is not in the world until the story reaches that step. */
  appears?: string;
  /** Lines by minimum hearts ("0", "3", "6"), or by story chapter ("from:<chapter id>"). */
  lines: Record<string, string[]>;
  /** Things to ask about when chatting; deeper ones need more hearts. */
  topics?: { ask: string; say: string; minHearts?: number }[];
}

export interface SocialRules {
  pointsPerHeart: number;
  maxHearts: number;
  talkPoints: number;
  giftPoints: { loved: number; liked: number; other: number };
  requestPoints: number;
}

export interface BeaconStage {
  name: string;
  unlocks: { parcels: string[]; pages: string[] };
}

export interface StoryPage {
  id: string;
  title: string;
  text: string;
}

export interface TutorialStep {
  id: string;
  text: string;
  /** "talk:<npc>", "plant", "queue:<station>", "contribute:<key>". */
  event: string;
}

export interface Content {
  crops: CropDef[];
  cropById: Map<string, CropDef>;
  rules: Rules;
  goods: Map<string, GoodDef>;
  stations: Map<string, StationDef>;
  recipes: RecipeDef[];
  recipeById: Map<string, RecipeDef>;
  nodeTypes: Record<string, NodeTypeDef>;
  /** Node type by id prefix ('tree' → 'wood'). */
  nodeTypeByPrefix: Record<string, string>;
  skills: { names: Record<SkillId, string>; base: number; characterBase: number; perks: { farmingQualityPerLevel: number; workshopSpeedPerLevel: number } };
  residents: ResidentDef[];
  residentById: Map<string, ResidentDef>;
  social: SocialRules;
  beacon: { spot: [number, number]; stages: BeaconStage[] };
  pages: Map<string, StoryPage>;
  tutorial: TutorialStep[];
  tutorialReward: { gold: number; page: string };
  shops: ShopDef[];
  shopById: Map<string, ShopDef>;
  barters: BarterDef[];
  barterById: Map<string, BarterDef>;
  shopRules: ShopRules;
  fishing: FishingRules;
  animals: AnimalRules;
  penById: Map<string, PenDef>;
  combat: CombatRules;
  chapters: Chapter[];
  dialogues: DialogueDef[];
  dialogueById: Map<string, DialogueDef>;
  investigation: InvestigationRules;
  clueById: Map<string, ClueDef & { mystery: string }>;
  puzzles: PuzzleDef[];
  puzzleById: Map<string, PuzzleDef>;
  factions: FactionDef[];
  factionById: Map<string, FactionDef>;
  lira: LiraRules;
  building: BuildingRules;
  world: WorldRules;
}

export class ContentError extends Error {
  constructor(message: string) {
    super(`Game content: ${message}`);
    this.name = 'ContentError';
  }
}

const num = (v: unknown, where: string, min = 0): number => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min) throw new ContentError(`${where} must be a number ≥ ${min}`);
  return v;
};
const four = (v: unknown, where: string): number[] => {
  if (!Array.isArray(v) || v.length !== 4) throw new ContentError(`${where} needs 4 values (one per season)`);
  v.forEach((x, i) => num(x, `${where}[${i}]`));
  return v as number[];
};

export function buildContent(
  crops: unknown,
  rules: unknown,
  goods: unknown = goodsJson,
  recipes: unknown = recipesJson,
  gathering: unknown = gatheringJson,
  npcs: unknown = npcsJson,
  beacon: unknown = beaconJson,
  story: unknown = storyJson,
  shops: unknown = shopsJson,
  fishing: unknown = fishingJson,
  animals: unknown = animalsJson,
  combat: unknown = combatJson,
  quests: unknown = questsJson,
  buildings: unknown = buildingsJson,
  worldRules: unknown = worldJson,
  dialogues: unknown = dialoguesJson,
  investigationData: unknown = investigationJson,
  puzzlesData: unknown = puzzlesJson,
  factionsData: unknown = factionsJson,
  liraData: unknown = liraJson,
): Content {
  const list = (crops as { crops?: unknown })?.crops;
  if (!Array.isArray(list) || list.length === 0) throw new ContentError('crops.json has no crops');
  const seen = new Set<string>();
  const out: CropDef[] = list.map((c: Record<string, unknown>, i) => {
    const where = `crop #${i} (${String(c?.id)})`;
    if (typeof c?.id !== 'string' || !/^[a-z][a-z0-9_]*$/.test(c.id)) throw new ContentError(`${where}: id must be lowercase letters/digits`);
    if (seen.has(c.id)) throw new ContentError(`${where}: duplicate id`);
    seen.add(c.id);
    if (typeof c.name !== 'string' || !c.name) throw new ContentError(`${where}: missing name`);
    if (!Array.isArray(c.seasons) || c.seasons.length === 0 || !c.seasons.every((s) => s === 0 || s === 1 || s === 2 || s === 3)) {
      throw new ContentError(`${where}: seasons must list 0–3`);
    }
    num(c.growMinutes, `${where}.growMinutes`, 0.1);
    if (c.regrowMinutes !== undefined) num(c.regrowMinutes, `${where}.regrowMinutes`, 0.1);
    num(c.sellPrice, `${where}.sellPrice`);
    num(c.seedPrice, `${where}.seedPrice`);
    num(c.xp, `${where}.xp`);
    for (const k of ['color', 'leaf'] as const) {
      if (typeof c[k] !== 'string' || !/^#[0-9a-f]{6}$/i.test(c[k] as string)) throw new ContentError(`${where}.${k} must be a #rrggbb colour`);
    }
    return c as unknown as CropDef;
  });

  const r = rules as Rules;
  if (!r || typeof r !== 'object') throw new ContentError('rules.json is not an object');
  num(r.time?.dayRealMinutes, 'time.dayRealMinutes', 1);
  num(r.time?.daysPerSeason, 'time.daysPerSeason', 1);
  num(r.time?.startHour, 'time.startHour');
  num(r.time?.offlineCapHours, 'time.offlineCapHours');
  if (!Array.isArray(r.time?.seasonNames) || r.time.seasonNames.length !== 4) throw new ContentError('time.seasonNames needs 4 names');
  for (const k of ['max', 'till', 'plant', 'water', 'harvest', 'regenPerGameHour'] as const) num(r.stamina?.[k], `stamina.${k}`);
  for (const k of ['waterSpeedBonus', 'qualityTwoStar', 'qualityThreeStar', 'wateredQualityBonus'] as const) num(r.farming?.[k], `farming.${k}`);
  if (!Array.isArray(r.farming.starPriceMultiplier) || r.farming.starPriceMultiplier.length !== 3) throw new ContentError('farming.starPriceMultiplier needs 3 values');
  four(r.weather?.rain, 'weather.rain');
  four(r.weather?.cloudy, 'weather.cloudy');
  four(r.weather?.fogNight, 'weather.fogNight');
  r.weather.rain.forEach((p, i) => {
    if (p + r.weather.cloudy[i] > 1) throw new ContentError(`weather: rain + cloudy > 1 in season ${i}`);
  });
  num(r.starter?.gold, 'starter.gold');
  for (const k of ['rentPerSeason', 'starterRentPerSeason', 'buyPrice', 'buyGrowth'] as const) num(r.land?.[k], `land.${k}`);
  for (const k of ['dropPerUnit', 'recoverPerDay', 'minFactor', 'dailyWobble'] as const) num(r.market?.[k], `market.${k}`);
  if (r.market.dropPerUnit >= 1 || r.market.recoverPerDay > 1 || r.market.minFactor > 1) throw new ContentError('market: dropPerUnit, recoverPerDay and minFactor must be below 1');
  for (const [id, n] of Object.entries(r.starter?.items ?? {})) {
    num(n, `starter.items.${id}`);
    const m = /^seed:(.+)$/.exec(id);
    if (m && !seen.has(m[1])) throw new ContentError(`starter item ${id}: unknown crop`);
  }
  // Goods
  const goodsList = (goods as { goods?: unknown })?.goods;
  if (!Array.isArray(goodsList)) throw new ContentError('goods.json has no goods');
  const goodMap = new Map<string, GoodDef>();
  for (const g of goodsList as GoodDef[]) {
    if (typeof g?.key !== 'string' || !/^(res|mat|food|tool|farm|fish|animal|gear):[a-z0-9_]+$/.test(g.key)) throw new ContentError(`good ${String(g?.key)}: key must be res:/mat:/food:/tool:/farm:/fish:/animal:/gear:<id>`);
    if (goodMap.has(g.key)) throw new ContentError(`good ${g.key}: duplicate`);
    if (typeof g.name !== 'string' || !g.name) throw new ContentError(`good ${g.key}: missing name`);
    num(g.sellPrice, `good ${g.key}.sellPrice`);
    if (g.key.startsWith('food:')) num(g.stamina, `good ${g.key}.stamina`, 1);
    if (g.hp !== undefined) num(g.hp, `good ${g.key}.hp`, 1);
    if (g.rarity !== undefined && !RARITIES.includes(g.rarity)) throw new ContentError(`good ${g.key}: unknown rarity ${String(g.rarity)}`);
    if (g.key.startsWith('gear:') !== !!g.gear) throw new ContentError(`good ${g.key}: gear: goods (and only they) need gear stats`);
    if (g.gear) {
      if (!GEAR_SLOTS.includes(g.gear.slot)) throw new ContentError(`good ${g.key}: unknown gear slot ${String(g.gear.slot)}`);
      for (const k of ['atk', 'def', 'hp'] as const) if (g.gear[k] !== undefined) num(g.gear[k], `good ${g.key}.gear.${k}`);
      for (const [k, x] of Object.entries(g.gear.effects ?? {})) {
        if (!['crit', 'burn', 'dodge', 'thorns', 'regen', 'killHeal', 'loot', 'speed', 'range', 'critDmg', 'accuracy', 'bleed', 'knock', 'warm', 'cool'].includes(k)) throw new ContentError(`good ${g.key}: unknown effect ${k}`);
        num(x, `good ${g.key}.effects.${k}`, ['speed', 'range'].includes(k) ? -1 : 0);
      }
    }
    goodMap.set(g.key, g);
  }
  /** An item key the game knows: a good, a crop's produce ("crop:<id>") or a seed. */
  const knownItem = (key: string) => goodMap.has(key) || key === 'fish:*' || (/^(crop|seed):(.+)$/.test(key) && seen.has(key.split(':')[1]));

  // Stations and recipes
  const rj = recipes as { stations?: StationDef[]; recipes?: RecipeDef[] };
  if (!Array.isArray(rj?.stations) || !Array.isArray(rj?.recipes)) throw new ContentError('recipes.json needs stations and recipes');
  const stationMap = new Map<string, StationDef>();
  for (const st of rj.stations) {
    if (typeof st?.id !== 'string' || stationMap.has(st.id)) throw new ContentError(`station ${String(st?.id)}: bad or duplicate id`);
    num(st.queue, `station ${st.id}.queue`, 1);
    num(st.slots, `station ${st.id}.slots`, 1);
    if (st.slots > st.queue) throw new ContentError(`station ${st.id}: slots cannot exceed queue`);
    if (!SKILLS.includes(st.skill)) throw new ContentError(`station ${st.id}: unknown skill ${String(st.skill)}`);
    for (const [i, u] of (st.upgrades ?? []).entries()) {
      num(u.gold, `station ${st.id}.upgrades[${i}].gold`);
      for (const [k, n] of Object.entries(u.items ?? {})) {
        if (!knownItem(k)) throw new ContentError(`station ${st.id}: unknown upgrade item ${k}`);
        num(n, `station ${st.id}.upgrades[${i}].items.${k}`, 1);
      }
    }
    stationMap.set(st.id, st);
  }
  const recipeMap = new Map<string, RecipeDef>();
  for (const rc of rj.recipes) {
    const where = `recipe ${String(rc?.id)}`;
    if (typeof rc?.id !== 'string' || recipeMap.has(rc.id)) throw new ContentError(`${where}: bad or duplicate id`);
    if (!stationMap.has(rc.station)) throw new ContentError(`${where}: unknown station ${rc.station}`);
    if (!rc.inputs || !Object.keys(rc.inputs).length) throw new ContentError(`${where}: no inputs`);
    for (const [k, n] of Object.entries(rc.inputs)) {
      if (!knownItem(k)) throw new ContentError(`${where}: unknown input ${k}`);
      num(n, `${where}.inputs.${k}`, 1);
    }
    if (!goodMap.has(rc.output)) throw new ContentError(`${where}: output ${rc.output} is not in goods.json`);
    if (rc.outputQty !== undefined) num(rc.outputQty, `${where}.outputQty`, 1);
    num(rc.minutes, `${where}.minutes`, 0.1);
    num(rc.xp, `${where}.xp`);
    recipeMap.set(rc.id, rc);
  }

  // Gathering nodes and skills
  const gj = gathering as { nodes?: Record<string, NodeTypeDef>; skills?: Content['skills'] };
  if (!gj?.nodes || !Object.keys(gj.nodes).length) throw new ContentError('gathering.json has no nodes');
  for (const [id, n] of Object.entries(gj.nodes)) {
    const cropDrop = /^crop:([a-z_]+):[0-3]$/.exec(n.item); // a node may yield a crop's produce (wild wheat)
    if (!goodMap.has(n.item) && !(cropDrop && seen.has(cropDrop[1]))) throw new ContentError(`node ${id}: item ${n.item} is not in goods.json`);
    for (const k of ['stock', 'regenMinutes', 'stamina', 'xp', 'bonusChance', 'bonusPerLevel'] as const) num(n[k], `node ${id}.${k}`);
    if (typeof n.idPrefix !== 'string' || !/^[a-z]+$/.test(n.idPrefix)) throw new ContentError(`node ${id}: needs an idPrefix (letters)`);
    if (n.vanishes) num(n.respawnMinutes, `node ${id}.respawnMinutes`, 0.1);
  }
  if (!gj.skills || SKILLS.some((k) => typeof gj.skills!.names?.[k] !== 'string')) throw new ContentError('gathering.json skills.names must name every skill');
  num(gj.skills.base, 'skills.base', 1);
  num(gj.skills.characterBase, 'skills.characterBase', 1);
  num(gj.skills.perks?.farmingQualityPerLevel, 'skills.perks.farmingQualityPerLevel');
  num(gj.skills.perks?.workshopSpeedPerLevel, 'skills.perks.workshopSpeedPerLevel');

  // Residents
  const nj = npcs as SocialRules & { residents?: ResidentDef[] };
  if (!Array.isArray(nj?.residents)) throw new ContentError('npcs.json has no residents');
  for (const k of ['pointsPerHeart', 'maxHearts', 'talkPoints', 'requestPoints'] as const) num(nj[k], `npcs.${k}`, 1);
  for (const k of ['loved', 'liked', 'other'] as const) num(nj.giftPoints?.[k], `npcs.giftPoints.${k}`);
  const residentMap = new Map<string, ResidentDef>();
  const keyOk = (k: string) => k === 'gold' || k === 'food:*' || knownItem(k);
  for (const rd of nj.residents) {
    const where = `resident ${String(rd?.id)}`;
    if (typeof rd?.id !== 'string' || residentMap.has(rd.id)) throw new ContentError(`${where}: bad or duplicate id`);
    for (const pl of ['home', 'work', 'market'] as const) {
      const p = rd.places?.[pl];
      if (!Array.isArray(p) || p.length !== 2) throw new ContentError(`${where}: place ${pl} must be [x, y]`);
    }
    if (!Array.isArray(rd.schedule) || !rd.schedule.length) throw new ContentError(`${where}: empty schedule`);
    for (const [a, b, pl] of rd.schedule) {
      num(a, `${where}.schedule from`);
      num(b, `${where}.schedule to`);
      if (!['home', 'work', 'market'].includes(pl)) throw new ContentError(`${where}: schedule place ${pl}`);
    }
    for (const k of [...rd.loves, ...rd.likes, ...rd.requests.map((r) => r.item), ...Object.keys(rd.dailySales)]) {
      if (!keyOk(k)) throw new ContentError(`${where}: unknown item ${k}`);
    }
    if (!rd.requests.length) throw new ContentError(`${where}: needs at least one request`);
    if (!rd.lines?.['0']?.length) throw new ContentError(`${where}: needs lines for 0 hearts`);
    for (const [k, v] of Object.entries(rd.lines)) if (!/^(\d+|from:[a-z0-9_]+)$/.test(k) || !Array.isArray(v) || !v.length) throw new ContentError(`${where}: lines.${k} must be a tier ("3") or chapter ("from:swamp") with at least one line`);
    residentMap.set(rd.id, rd);
  }
  // Beacon and story
  const bj = beacon as { spot: [number, number]; stages: BeaconStage[] };
  if (!Array.isArray(bj?.stages) || !bj.stages.length) throw new ContentError('beacon.json has no stages');
  const sj = story as { pages: StoryPage[]; tutorial: TutorialStep[]; tutorialReward: { gold: number; page: string } };
  const pageMap = new Map((sj?.pages ?? []).map((p) => [p.id, p]));
  for (const st of bj.stages) {
    for (const pg of st.unlocks.pages) if (!pageMap.has(pg)) throw new ContentError(`beacon stage ${st.name}: unknown page ${pg}`);
  }
  if (!Array.isArray(sj?.tutorial) || !sj.tutorial.length) throw new ContentError('story.json has no tutorial');
  if (!pageMap.has(sj.tutorialReward?.page)) throw new ContentError('story.json tutorialReward.page is unknown');

  // Shops, tools, trades
  const shj = shops as Partial<ShopRules> & { shops?: ShopDef[]; barters?: BarterDef[] };
  if (!Array.isArray(shj?.shops) || !Array.isArray(shj.barters)) throw new ContentError('shops.json needs shops and barters');
  num(shj.buyRisePerUnit, 'shops.buyRisePerUnit');
  num(shj.buyMaxFactor, 'shops.buyMaxFactor', 1);
  num(shj.heartDiscount, 'shops.heartDiscount');
  if ((shj.heartDiscount as number) * nj.maxHearts >= 0.5) throw new ContentError('shops.heartDiscount × maxHearts must stay under 50%');
  const shopMap = new Map<string, ShopDef>();
  for (const sh of shj.shops) {
    const where = `shop ${String(sh?.id)}`;
    if (typeof sh?.id !== 'string' || shopMap.has(sh.id)) throw new ContentError(`${where}: bad or duplicate id`);
    if (!residentMap.has(sh.npc)) throw new ContentError(`${where}: unknown resident ${sh.npc}`);
    for (const st of sh.stock) {
      if (!goodMap.has(st.item)) throw new ContentError(`${where}: ${st.item} is not in goods.json`);
      num(st.price, `${where}.${st.item}.price`, 1);
      num(st.daily, `${where}.${st.item}.daily`, 1);
    }
    shopMap.set(sh.id, sh);
  }
  for (const [k, t] of Object.entries(shj.tools ?? {})) {
    if (!goodMap.has(k) || !k.startsWith('tool:')) throw new ContentError(`tool ${k}: must be a tool: good`);
    for (const [job, n] of Object.entries(t.stamina)) {
      if (!['till', 'water', 'plant', 'harvest'].includes(job) && !(job.startsWith('gather:') && gj.nodes[job.slice(7)])) throw new ContentError(`tool ${k}: unknown job ${job}`);
      num(n, `tool ${k}.stamina.${job}`);
    }
  }
  const fz = shj.fertilizer;
  if (!fz || !goodMap.has(fz.item)) throw new ContentError('shops.fertilizer.item is not in goods.json');
  num(fz.speedBonus, 'fertilizer.speedBonus');
  num(fz.qualityBonus, 'fertilizer.qualityBonus');
  num(fz.stamina, 'fertilizer.stamina');
  const barterMap = new Map<string, BarterDef>();
  for (const b of shj.barters) {
    const where = `barter ${String(b?.id)}`;
    if (typeof b?.id !== 'string' || barterMap.has(b.id)) throw new ContentError(`${where}: bad or duplicate id`);
    if (!residentMap.has(b.npc)) throw new ContentError(`${where}: unknown resident ${b.npc}`);
    for (const [k, n] of [...Object.entries(b.give), ...Object.entries(b.get)]) {
      if (!knownItem(k)) throw new ContentError(`${where}: unknown item ${k}`);
      num(n, `${where}.${k}`, 1);
    }
    num(b.minHearts, `${where}.minHearts`);
    num(b.daily, `${where}.daily`, 1);
    barterMap.set(b.id, b);
  }

  // Fishing
  const fj = fishing as Partial<FishingRules>;
  if (!Array.isArray(fj?.species) || !fj.species.length) throw new ContentError('fishing.json has no species');
  if (!Array.isArray(fj.biteSeconds) || fj.biteSeconds.length !== 2) throw new ContentError('fishing.biteSeconds must be [min, max]');
  fj.biteSeconds.forEach((n, i) => num(n, `fishing.biteSeconds[${i}]`));
  for (const k of ['reelSeconds', 'perfectSeconds', 'rareBonusPerLevel', 'perfectRareBonus', 'manualRareBonus'] as const) num(fj[k], `fishing.${k}`);
  num(fj.auto?.everyMinutes, 'fishing.auto.everyMinutes', 0.01);
  for (const k of ['levelSpeedup', 'rareFactor', 'xp'] as const) num(fj.auto?.[k], `fishing.auto.${k}`);
  num(fj.auto?.basket, 'fishing.auto.basket', 1);
  for (const f of fj.species) {
    if (!goodMap.has(f.item) || !f.item.startsWith('fish:')) throw new ContentError(`fish ${String(f.item)}: must be a fish: good`);
    num(f.weight, `fish ${f.item}.weight`, 0.0001);
    num(f.minLevel, `fish ${f.item}.minLevel`, 1);
    if (!Array.isArray(f.seasons) || !f.seasons.length) throw new ContentError(`fish ${f.item}: needs seasons`);
    if (f.hours && (f.hours.length !== 2 || f.hours.some((h) => typeof h !== 'number' || h < 0 || h > 24))) throw new ContentError(`fish ${f.item}: hours must be [from, to)`);
  }
  if (!gj.nodes.pond) throw new ContentError('gathering.json needs a "pond" node');
  if (!fj.species.some((f) => f.minLevel <= 1 && f.seasons.length === 4 && !f.hours)) throw new ContentError('fishing.json needs a level-1 fish for every season and hour');

  // Animals
  const aj = animals as Partial<AnimalRules>;
  if (!Array.isArray(aj?.pens) || !aj.animals) throw new ContentError('animals.json needs pens and animals');
  for (const k of ['petLove', 'fedLove', 'hungryLove', 'maxWaiting', 'xpPerProduct'] as const) num(aj[k], `animals.${k}`);
  num(aj.bonusLoveDivisor, 'animals.bonusLoveDivisor', 1);
  for (const [id, a] of Object.entries(aj.animals)) {
    num(a.price, `animal ${id}.price`, 1);
    if (!goodMap.has(a.product)) throw new ContentError(`animal ${id}: product ${a.product} is not in goods.json`);
    for (const [k, n] of Object.entries(a.feed)) {
      if (!knownItem(k)) throw new ContentError(`animal ${id}: unknown feed ${k}`);
      num(n, `animal ${id}.feed.${k}`, 1);
    }
    if (!Array.isArray(a.names) || !a.names.length) throw new ContentError(`animal ${id}: needs names`);
  }
  const penMap = new Map<string, PenDef>();
  for (const p of aj.pens) {
    if (typeof p?.id !== 'string' || penMap.has(p.id)) throw new ContentError(`pen ${String(p?.id)}: bad or duplicate id`);
    if (!aj.animals[p.animal]) throw new ContentError(`pen ${p.id}: unknown animal ${p.animal}`);
    num(p.capacity, `pen ${p.id}.capacity`, 1);
    if (!Array.isArray(p.home) || p.home.length !== 2) throw new ContentError(`pen ${p.id}: home must be [x, y]`);
    for (const [k, n] of Object.entries(p.build)) {
      if (k !== 'gold' && !knownItem(k)) throw new ContentError(`pen ${p.id}: unknown build item ${k}`);
      num(n, `pen ${p.id}.build.${k}`, 1);
    }
    penMap.set(p.id, p);
  }

  // Combat
  const cj = combat as Partial<CombatRules>;
  for (const k of ['baseHp', 'hpPerLevel', 'baseAtk', 'atkPerLevel', 'attackCooldown', 'regenPerMinute', 'faintGoldShare', 'faintGoldMax'] as const) num(cj[k], `combat.${k}`);
  if (!cj.monsters || !Object.keys(cj.monsters).length) throw new ContentError('combat.json has no monsters');
  for (const [id, m] of Object.entries(cj.monsters)) {
    for (const k of ['hp', 'atk', 'def', 'speed', 'aggro', 'range', 'xp'] as const) num(m[k], `monster ${id}.${k}`);
    if (!Array.isArray(m.gold) || m.gold.length !== 2 || m.gold[0] > m.gold[1]) throw new ContentError(`monster ${id}: gold must be [min, max]`);
    for (const [k, ch, q, q2] of m.drops) {
      if (!goodMap.has(k)) throw new ContentError(`monster ${id}: drop ${k} is not in goods.json`);
      num(ch, `monster ${id} drop ${k} chance`);
      num(q, `monster ${id} drop ${k} qty`, 1);
      if (q2 !== undefined) num(q2, `monster ${id} drop ${k} max qty`, q);
    }
  }

  if (!residentMap.has(cj.teacher ?? '')) throw new ContentError(`combat.teacher: unknown resident ${String(cj.teacher)}`);
  num(cj.hotbarSize, 'combat.hotbarSize', 1);
  const EFFECTS = ['strike', 'sweep', 'dash', 'guard', 'heal', 'rally', 'stun', 'wave', 'lunge', 'quake', 'rend', 'execute', 'parry', 'frenzy'];
  for (const [id, sk] of Object.entries(cj.skills ?? {})) {
    const where = `combat skill ${id}`;
    if (!EFFECTS.includes(sk.effect)) throw new ContentError(`${where}: unknown effect ${String(sk.effect)}`);
    num(sk.cooldown, `${where}.cooldown`, 0.1);
    num(sk.stamina, `${where}.stamina`);
    for (const k of ['mult', 'radius', 'tiles', 'seconds', 'reduce', 'hp', 'below'] as const) if (sk[k] !== undefined) num(sk[k], `${where}.${k}`);
    for (const k of Object.keys(sk.needs?.items ?? {})) if (!knownItem(k)) throw new ContentError(`${where}: unknown item ${k}`);
    for (const k of Object.keys(sk.needs?.kills ?? {})) if (!cj.monsters[k]) throw new ContentError(`${where}: unknown monster ${k}`);
  }

  const rect = (a: unknown, where: string) => {
    if (!Array.isArray(a) || a.length !== 4 || a.some((n) => typeof n !== 'number') || a[0] > a[2] || a[1] > a[3]) throw new ContentError(`${where}: area must be [x0, y0, x1, y1]`);
  };
  const zoneIds = new Set<string>();
  for (const z of cj.zones ?? []) {
    if (zoneIds.has(z.id)) throw new ContentError(`zone ${z.id}: duplicate id`);
    zoneIds.add(z.id);
    if (!cj.monsters[z.monster]) throw new ContentError(`zone ${z.id}: unknown monster ${z.monster}`);
    rect(z.area, `zone ${z.id}`);
    num(z.max, `zone ${z.id}.max`, 1);
    num(z.every, `zone ${z.id}.every`, 0.5);
    num(z.stage, `zone ${z.id}.stage`);
  }
  if (!zoneIds.size) throw new ContentError('combat.json has no zones');
  const ch = cj.chests;
  for (const k of ['max', 'everySeconds', 'lifeSeconds'] as const) num(ch?.[k], `chests.${k}`, 1);
  if (!ch?.tiers || !Object.keys(ch.tiers).length) throw new ContentError('chests: no tiers');
  for (const [id, t] of Object.entries(ch.tiers)) {
    num(t.stage, `chest ${id}.stage`);
    if (!Array.isArray(t.gold) || t.gold.length !== 2 || t.gold[0] > t.gold[1]) throw new ContentError(`chest ${id}: gold must be [min, max]`);
    for (const [k, c, q, q2] of t.loot) {
      if (!goodMap.has(k)) throw new ContentError(`chest ${id}: ${k} is not in goods.json`);
      num(c, `chest ${id} ${k} chance`);
      num(q, `chest ${id} ${k} qty`, 1);
      if (q2 !== undefined) num(q2, `chest ${id} ${k} max qty`, q);
    }
  }
  for (const a of ch.areas ?? []) {
    rect(a.area, 'chest area');
    for (const [id, w] of Object.entries(a.weights)) {
      if (!ch.tiers[id]) throw new ContentError(`chest area: unknown tier ${id}`);
      num(w, `chest weight ${id}`);
    }
  }
  for (const k of ['stamina', 'cooldown', 'distance', 'iframes'] as const) num(cj.dodge?.[k], `combat.dodge.${k}`);
  num(cj.combo?.window, 'combat.combo.window', 0.1);
  const combo = cj.combo!;
  if (!Array.isArray(combo.mult) || combo.mult.length !== combo.hits || combo.mult.some((n) => typeof n !== 'number' || n <= 0)) throw new ContentError('combat.combo.mult needs one multiplier per hit');
  const dm = cj.dismantle;
  if (!dm) throw new ContentError('combat.dismantle is missing');
  for (const r of RARITIES) {
    num(dm.ratio?.[r], `combat.dismantle.ratio.${r}`);
    for (const [k, n] of Object.entries(dm.fallback?.[r] ?? {})) {
      if (!knownItem(k)) throw new ContentError(`combat.dismantle.fallback.${r}: unknown item ${k}`);
      num(n, `combat.dismantle.fallback.${r}.${k}`, 1);
    }
  }
  num(dm.enhanceRefund, 'combat.dismantle.enhanceRefund');
  const attackOk = (a: MonsterAttackDef, where: string) => {
    if (!ATTACK_TYPES.includes(a.type)) throw new ContentError(`${where}: unknown attack type ${String(a.type)}`);
    num(a.windup, `${where}.windup`, 0.1);
    num(a.recover, `${where}.recover`);
    for (const k of ['mult', 'min', 'max', 'cd', 'weight', 'radius', 'dist', 'len', 'width', 'speed', 'count', 'spread', 'limit'] as const) if (a[k] !== undefined) num(a[k], `${where}.${k}`);
    if (a.type === 'summon' && !cj.monsters![a.minion ?? '']) throw new ContentError(`${where}: unknown minion ${String(a.minion)}`);
  };
  for (const [id, m] of Object.entries(cj.monsters)) {
    if (!Array.isArray(m.attacks) || !m.attacks.length) throw new ContentError(`monster ${id}: needs at least one attack`);
    m.attacks.forEach((a) => attackOk(a, `monster ${id} attack ${a.id}`));
    (m.enrage?.attacks ?? []).forEach((a) => attackOk(a, `monster ${id} enrage ${a.id}`));
    for (const k of ['weight', 'evade', 'scale', 'kite'] as const) if (m[k] !== undefined) num(m[k], `monster ${id}.${k}`);
  }
  const en = cj.enhance!;
  num(en?.max, 'combat.enhance.max', 1);
  num(en?.statPerLevel, 'combat.enhance.statPerLevel');
  if (!Array.isArray(en.bars) || !Array.isArray(en.gold) || en.bars.length < en.max || en.gold.length < en.max) throw new ContentError('combat.enhance: bars and gold need one entry per level');

  // Story chapters
  const qj = { ...(quests as { chapters?: Chapter[] }) }; // a copy: the names below are filled into it, never into the loaded file
  if (!Array.isArray(qj?.chapters) || !qj.chapters.length) throw new ContentError('quests.json has no chapters');
  const rewardOk = (r: QuestReward | undefined, where: string) => {
    if (!r) return;
    if (r.gold !== undefined) num(r.gold, `${where}.gold`);
    for (const [k, n] of Object.entries(r.items ?? {})) {
      if (!knownItem(k)) throw new ContentError(`${where}: unknown item ${k}`);
      num(n, `${where}.items.${k}`, 1);
    }
    if (r.page && !pageMap.has(r.page)) throw new ContentError(`${where}: unknown page ${r.page}`);
    for (const c of r.clues ?? []) if (!clueMap.has(c)) throw new ContentError(`${where}: unknown clue ${c}`);
  };
  // The story is written against names ({boss.forest}, @place.swamp...), not ids: this table is the one place that ties it to the game's content.
  const sjRefs = story as { refs?: Record<string, string | number>; lore?: Record<string, string> };
  const refTable = sjRefs?.refs ?? {};
  const lore = sjRefs?.lore ?? {};
  const landmarkList = (worldRules as { landmarks?: { id: string; name: string }[] })?.landmarks ?? [];
  const regionList = (worldRules as { regions?: { id: string; name: string }[] })?.regions ?? [];
  const refTarget = (key: string): string | number => {
    const v = refTable[key];
    if (v === undefined) throw new ContentError(`story: unknown reference ${key} (add it to story.json "refs")`);
    return v;
  };
  const nameOf = (key: string): string => {
    const kind = key.slice(0, key.indexOf('.'));
    if (kind === 'lore') {
      const v = lore[key.slice(5)];
      if (v === undefined) throw new ContentError(`story: unknown lore name {${key}} (add it to story.json "lore")`);
      return v;
    }
    const id = String(refTarget(key));
    const name =
      kind === 'npc' ? residentMap.get(id)?.name
      : kind === 'boss' || kind === 'mob' ? cj.monsters?.[id]?.name
      : kind === 'place' ? (id === 'camp' ? 'Trại cũ' : landmarkList.find((l) => l.id === id)?.name)
      : kind === 'region' ? regionList.find((r) => r.id === id)?.name
      : kind === 'item' ? goodMap.get(id)?.name
      : undefined;
    if (!name) throw new ContentError(`story: reference ${key} -> "${id}" names nothing in the game`);
    return name;
  };
  const fill = (s: string): string => s.replace(/\{([a-z]+\.[a-z0-9_]+)\}/g, (_, k: string) => nameOf(k));
  const resolveCheck = (c: QuestCheck): QuestCheck =>
    Object.fromEntries(Object.entries(c).map(([k, v]) => [k, typeof v === 'string' && v.startsWith('@') ? refTarget(v.slice(1)) : v])) as QuestCheck;
  qj.chapters = qj.chapters.map((ch) => ({
    ...ch,
    title: fill(ch.title),
    intro: fill(ch.intro),
    outro: fill(ch.outro),
    steps: ch.steps.map((stp) => ({ ...stp, text: fill(stp.text), giver: typeof stp.giver === 'string' && stp.giver.startsWith('@') ? String(refTarget(stp.giver.slice(1))) : stp.giver, check: resolveCheck(stp.check ?? {}) })),
  }));
  for (const [id, p] of [...pageMap]) pageMap.set(id, { ...p, title: fill(p.title), text: fill(p.text) });
  // The investigation book: clues grouped in mysteries.
  const clueMap = new Map<string, ClueDef & { mystery: string }>();
  const mysteries: MysteryDef[] = ((investigationData as InvestigationRules)?.mysteries ?? []).map((m) => {
    if (!m.id || !m.title) throw new ContentError('investigation: every mystery needs id and title');
    const clues = (m.clues ?? []).map((c) => {
      if (!/^[a-z][a-z0-9_]*$/.test(c.id) || clueMap.has(c.id)) throw new ContentError(`investigation: bad or duplicate clue id ${c.id}`);
      if (!c.text) throw new ContentError(`investigation: clue ${c.id} needs text`);
      const out = { ...c, text: fill(c.text), hint: c.hint ? fill(c.hint) : undefined };
      clueMap.set(c.id, { ...out, mystery: m.id });
      return out;
    });
    if (m.total !== undefined && m.total < clues.length) throw new ContentError(`investigation: mystery ${m.id} has more clues than its total`);
    return { ...m, title: fill(m.title), intro: fill(m.intro ?? ''), clues };
  });
  const chapterIds = new Set<string>();
  for (const ch of qj.chapters) {
    if (chapterIds.has(ch.id)) throw new ContentError(`chapter ${ch.id}: duplicate id`);
    chapterIds.add(ch.id);
  }
  for (const ch of qj.chapters) for (const r of ch.requires ?? []) if (!chapterIds.has(r) || r === ch.id) throw new ContentError(`chapter ${ch.id}: requires unknown chapter ${r}`);
  nj.residents = nj.residents.map((rd) => {
    const lines: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(rd.lines)) {
      if (k.startsWith('from:') && !chapterIds.has(k.slice(5))) throw new ContentError(`resident ${rd.id}: lines.${k} names an unknown chapter`);
      lines[k] = v.map(fill);
    }
    if (rd.appears) {
      const [cid, sid] = rd.appears.split('/');
      const ch = (qj.chapters ?? []).find((c) => c.id === cid);
      if (!ch || !ch.steps.some((x) => x.id === sid)) throw new ContentError(`resident ${rd.id}: appears names an unknown chapter/step ${rd.appears}`);
    }
    const out = { ...rd, lines, topics: rd.topics?.map((t) => ({ ...t, ask: fill(t.ask), say: fill(t.say) })) };
    residentMap.set(rd.id, out);
    return out;
  });

  // Conversations: written against the same names as the quests; checked so a typo cannot strand the story.
  const dialogueList: DialogueDef[] = ((dialogues as { dialogues?: DialogueDef[] })?.dialogues ?? []).map((d) => ({
    ...d,
    npc: typeof d.npc === 'string' && d.npc.startsWith('@') ? String(refTarget(d.npc.slice(1))) : d.npc,
    nodes: Object.fromEntries(
      Object.entries(d.nodes ?? {}).map(([id, n]) => [id, { ...n, speaker: typeof n.speaker === 'string' && n.speaker.startsWith('@') ? String(refTarget(n.speaker.slice(1))) : n.speaker, text: fill(n.text ?? ''), variants: n.variants?.map((v) => ({ ...v, text: fill(v.text) })), choices: (n.choices ?? []).map((c) => ({ ...c, text: fill(c.text ?? '') })) }]),
    ),
  }));
  const flagSetters = new Set<string>(['lira_fed']); // lira_fed is set by feeding Lira, not by a conversation
  const dialogueMap = new Map<string, DialogueDef>();
  const placesOfStory = new Set(qj.chapters.flatMap((ch) => ch.steps.map((stp) => `${ch.id}/${stp.id}`)));
  const flagName = /^[a-z][a-z0-9_]*$/;
  const condOkDef = (c: DialogueCond | undefined, where: string) => {
    if (!c) return;
    for (const f of [c.flag, c.notFlag]) if (f !== undefined && !flagName.test(f)) throw new ContentError(`${where}: bad flag name ${f}`);
    if (c.is !== undefined && c.flag === undefined) throw new ContentError(`${where}: "is" needs a flag`);
    for (const k of Object.keys(c.items ?? {})) if (!knownItem(k)) throw new ContentError(`${where}: unknown item ${k}`);
  };
  for (const d of dialogueList) {
    const where = `dialogue ${d.id}`;
    if (typeof d.id !== 'string' || !d.id || dialogueMap.has(d.id)) throw new ContentError(`${where}: bad or duplicate id`);
    dialogueMap.set(d.id, d);
    if (!residentMap.has(d.npc)) throw new ContentError(`${where}: unknown resident ${d.npc}`);
    if (d.at !== undefined && !placesOfStory.has(d.at)) throw new ContentError(`${where}: "at" ${d.at} is not a chapter/step in quests.json`);
    condOkDef(d.when, `${where}.when`);
    if (!d.nodes?.[d.start]) throw new ContentError(`${where}: start node ${d.start} is missing`);
    let canEnd = false;
    for (const [nid, n] of Object.entries(d.nodes)) {
      const nw = `${where} node ${nid}`;
      if (!n.text || !n.choices?.length) throw new ContentError(`${nw}: needs text and at least one choice`);
      if (n.speaker !== undefined && n.speaker !== 'narrator' && n.speaker !== 'you' && !residentMap.has(n.speaker)) throw new ContentError(`${nw}: unknown speaker ${n.speaker}`);
      if (n.mood !== undefined && !['normal', 'smile', 'angry', 'sad'].includes(n.mood)) throw new ContentError(`${nw}: unknown mood ${n.mood}`);
      for (const v of n.variants ?? []) condOkDef(v.if, `${nw} variant`);
      n.choices.forEach((c, i) => {
        const cw = `${nw} choice ${i}`;
        if (!c.text) throw new ContentError(`${cw}: needs text`);
        if (c.next !== undefined && !d.nodes[c.next]) throw new ContentError(`${cw}: unknown node ${c.next}`);
        if (c.end) canEnd = true;
        if (!c.end && !c.leave && c.next === undefined) throw new ContentError(`${cw}: needs next, end or leave`);
        for (const [k, v] of Object.entries(c.set ?? {})) {
          if (!flagName.test(k) || typeof v !== 'string' || !v) throw new ContentError(`${cw}: bad flag ${k}`);
          flagSetters.add(k);
        }
        condOkDef(c.requires, `${cw}.requires`);
        for (const k of Object.keys(c.reputation ?? {})) if (!['dl', 'gh', 'hk', 'ht'].includes(k)) throw new ContentError(`${cw}: unknown reputation ${k}`);
        rewardOk(c.reward, `${cw}.reward`);
        for (const k of Object.keys(c.cost?.items ?? {})) if (!knownItem(k)) throw new ContentError(`${cw}: unknown cost item ${k}`);
      });
    }
    if (!canEnd) throw new ContentError(`${where}: no answer ends it`);
    if (d.auto && !d.scene) throw new ContentError(`${where}: "auto" needs "scene"`);
    if (d.auto && d.at === undefined) throw new ContentError(`${where}: an "auto" scene needs "at" (the story step it plays at)`);
  }

  // Puzzles, solved in a full-screen panel; each sets a flag a quest step can wait for.
  const puzzleMap = new Map<string, PuzzleDef>();
  const puzzleList: PuzzleDef[] = ((puzzlesData as { puzzles?: PuzzleDef[] })?.puzzles ?? []).map((p) => {
    const where = `puzzle ${p.id}`;
    if (!p.id || puzzleMap.has(p.id)) throw new ContentError(`${where}: bad or duplicate id`);
    if (p.at !== undefined && !placesOfStory.has(p.at)) throw new ContentError(`${where}: "at" ${p.at} is not a chapter/step in quests.json`);
    if (!p.dials?.length) throw new ContentError(`${where}: needs dials`);
    p.dials.forEach((dl, i) => {
      if (!dl.symbols || dl.symbols.length < 2) throw new ContentError(`${where}: dial ${i} needs at least two symbols`);
    });
    if (!Array.isArray(p.solution) || p.solution.length !== p.dials.length || p.solution.some((x, i) => !Number.isInteger(x) || x < 0 || x >= p.dials[i].symbols.length)) throw new ContentError(`${where}: solution must pick one symbol per dial`);
    rewardOk(p.reward, `${where}.reward`);
    for (const k of Object.keys(p.requires?.items ?? {})) if (!knownItem(k)) throw new ContentError(`${where}: unknown required item ${k}`);
    const out = { ...p, title: fill(p.title), text: fill(p.text), hints: p.hints?.map(fill), flag: p.flag ?? `solved:${p.id}` };
    puzzleMap.set(p.id, out);
    flagSetters.add(out.flag);
    return out;
  });

  for (const ch of qj.chapters) {
    if (!ch.steps?.length) throw new ContentError(`chapter ${ch.id}: no steps`);
    rewardOk(ch.reward, `chapter ${ch.id} reward`);
    for (const stp of ch.steps) {
      const where = `chapter ${ch.id} step ${stp.id}`;
      const c = stp.check ?? {};
      if (Object.keys(c).filter((k) => k !== 'n' && k !== 'to').length !== 1) throw new ContentError(`${where}: needs exactly one check`);
      if (c.talk && !residentMap.has(c.talk)) throw new ContentError(`${where}: unknown resident ${c.talk}`);
      if (c.visit && c.visit !== 'camp' && !(worldRules as { landmarks?: { id: string }[] }).landmarks?.some((l) => l.id === c.visit)) throw new ContentError(`${where}: unknown place ${c.visit}`);
      if (c.defeat && !cj.monsters[c.defeat]) throw new ContentError(`${where}: unknown monster ${c.defeat}`);
      if (c.equip && !GEAR_SLOTS.includes(c.equip)) throw new ContentError(`${where}: unknown slot ${c.equip}`);
      if (c.give && (c.give !== 'gold' && !knownItem(c.give))) throw new ContentError(`${where}: unknown item ${c.give}`);
      if (c.give && (!c.to || !residentMap.has(c.to))) throw new ContentError(`${where}: a give step needs "to", the resident it is handed to`);
      if (c.to && !c.give) throw new ContentError(`${where}: "to" only goes with give`);
      if (stp.giver !== undefined && !residentMap.has(stp.giver)) throw new ContentError(`${where}: unknown giver ${stp.giver}`);
      if (c.flag && !flagSetters.has(c.flag)) throw new ContentError(`${where}: nothing sets flag ${c.flag} (a conversation answer must, see dialogues.json)`);
      if (c.have && !knownItem(c.have)) throw new ContentError(`${where}: unknown item ${c.have}`);
      if (c.built !== undefined && !(c.built in ((buildings as Partial<BuildingRules>).buildables ?? {}))) throw new ContentError(`${where}: unknown structure ${c.built}`);
      rewardOk(stp.reward, `${where} reward`);
    }
  }

  // Buildings
  const bdj = buildings as Partial<BuildingRules>;
  num(bdj?.refund, 'building.refund');
  num(bdj?.maxStructures, 'building.maxStructures', 1);
  if (bdj.refund! > 1) throw new ContentError('building.refund must be at most 1');
  for (const [id, b] of Object.entries(bdj.buildables ?? {})) {
    if (penMap.has(id)) throw new ContentError(`buildable ${id}: clashes with a pen id`);
    num(b.w, `buildable ${id}.w`, 1);
    num(b.h, `buildable ${id}.h`, 1);
    for (const [k, n] of Object.entries(b.cost)) {
      if (k !== 'gold' && !knownItem(k)) throw new ContentError(`buildable ${id}: unknown cost item ${k}`);
      num(n, `buildable ${id}.cost.${k}`, 1);
    }
  }
  if (!Object.keys(bdj.buildables ?? {}).length) throw new ContentError('buildings.json has no buildables');

  // The map
  const wj = worldRules as Partial<WorldRules>;
  num(wj?.width, 'world.width', 40);
  num(wj?.height, 'world.height', 40);
  const inMap = (a: number[], where: string) => {
    if (!Array.isArray(a) || a.length !== 4 || a.some((n) => typeof n !== 'number' || n < 0) || a[0] > a[2] || a[1] > a[3] || a[2] >= wj.width! || a[3] >= wj.height!) throw new ContentError(`${where}: must be [x0, y0, x1, y1] inside the map`);
  };
  // Factions: who you can join, what they sell, what they ask.
  const factionMap = new Map<string, FactionDef>();
  const factionList: FactionDef[] = ((factionsData as { factions?: FactionDef[] })?.factions ?? []).map((f) => {
    const where = `faction ${String(f?.id)}`;
    if (!/^[a-z]{2}$/.test(f?.id) || factionMap.has(f.id)) throw new ContentError(`${where}: bad or duplicate id`);
    if (!residentMap.has(f.leader)) throw new ContentError(`${where}: unknown leader ${f.leader}`);
    if (!chapterIds.has(f.unlockAfter)) throw new ContentError(`${where}: unknown chapter ${f.unlockAfter}`);
    if (!f.ranks?.length || f.ranks[0].rep !== 0 || f.ranks.some((r, i) => i > 0 && r.rep <= f.ranks[i - 1].rep)) throw new ContentError(`${where}: ranks must start at 0 and rise`);
    for (const st of f.store ?? []) {
      if (!goodMap.has(st.item)) throw new ContentError(`${where}: store sells unknown item ${st.item}`);
      num(st.price, `${where}.store.${st.item}`, 1);
      if (!Number.isInteger(st.rank) || st.rank < 1 || st.rank > f.ranks.length) throw new ContentError(`${where}: store rank out of range for ${st.item}`);
    }
    const questIds = new Set<string>();
    for (const q of f.quests ?? []) {
      if (!/^[a-z][a-z0-9_]*$/.test(q.id) || questIds.has(q.id)) throw new ContentError(`${where}: bad or duplicate quest id ${q.id}`);
      questIds.add(q.id);
      if (!Number.isInteger(q.rank) || q.rank < 1 || q.rank > f.ranks.length) throw new ContentError(`${where}: quest ${q.id} rank out of range`);
      for (const k of Object.keys(q.give?.items ?? {})) if (!knownItem(k)) throw new ContentError(`${where}: quest ${q.id} asks for unknown item ${k}`);
      rewardOk(q.reward, `${where} quest ${q.id} reward`);
    }
    factionMap.set(f.id, f);
    return f;
  });
  for (const [id, sk] of Object.entries(cj.skills ?? {})) {
    if (!sk.faction) continue;
    const f = factionMap.get(sk.faction);
    if (!f) throw new ContentError(`skill ${id}: unknown faction ${sk.faction}`);
    if (!Number.isInteger(sk.rank) || sk.rank! < 1 || sk.rank! > f.ranks.length) throw new ContentError(`skill ${id}: rank out of range`);
  }
  for (const g of goodMap.values()) if (g.faction && !factionMap.has(g.faction)) throw new ContentError(`good ${g.key}: unknown faction ${g.faction}`);

  const liraRules = liraData as LiraRules;
  if (!chapterIds.has(liraRules?.startChapter)) throw new ContentError(`lira: unknown start chapter ${String(liraRules?.startChapter)}`);
  num(liraRules.max, 'lira.max', 1);
  num(liraRules.startAt, 'lira.startAt', 1);
  num(liraRules.decayPerDay, 'lira.decayPerDay');
  for (const [k, n] of Object.entries(liraRules.feed ?? {})) {
    if (!goodMap.has(k)) throw new ContentError(`lira: feed names unknown item ${k}`);
    num(n, `lira.feed.${k}`, 1);
  }
  for (const m of liraRules.modifiers ?? []) num(m.decayMult, 'lira.modifier.decayMult', 0);

  const regionIds = new Set<string>();
  for (const r of wj.regions ?? []) {
    if (regionIds.has(r.id)) throw new ContentError(`region ${r.id}: duplicate id`);
    regionIds.add(r.id);
    inMap(r.area, `region ${r.id}`);
    if (r.skip) inMap(r.skip, `region ${r.id}.skip`);
    num(r.stage, `region ${r.id}.stage`);
    for (const k of ['tree', 'rock', 'ore', 'herb', 'dead', 'decor'] as const) num(r.density?.[k], `region ${r.id}.density.${k}`);
    if (r.density?.wheat !== undefined) num(r.density.wheat, `region ${r.id}.density.wheat`);
  }
  if (!regionIds.size) throw new ContentError('world.json has no regions');
  (wj.trails ?? []).forEach((t, i) => inMap(t, `trail ${i}`));
  (wj.cliffs ?? []).forEach((t, i) => {
    inMap([t[0], t[1], t[0] + t[2] - 1, t[1] + t[3] - 1], `cliff ${i}`);
    num(t[4], `cliff ${i}.tier`, 1);
  });
  (wj.ponds ?? []).forEach((t, i) => inMap([t[0], t[1], t[0] + t[2] - 1, t[1] + t[3] - 1], `pond ${i}`));
  (wj.gates ?? []).forEach((g, i) => inMap([g.x0, g.y0, g.x1, g.y1], `gate ${i}`));
  for (const l of wj.landmarks ?? []) inMap([l.x, l.y, l.x + l.w - 1, l.y + l.h - 1], `landmark ${l.id}`);

  return {
    world: wj as WorldRules,
    building: bdj as BuildingRules,
    combat: cj as CombatRules,
    chapters: qj.chapters,
    dialogues: dialogueList,
    dialogueById: dialogueMap,
    investigation: { mysteries },
    clueById: clueMap,
    puzzles: puzzleList,
    puzzleById: puzzleMap,
    factions: factionList,
    factionById: factionMap,
    lira: liraRules,
    animals: aj as AnimalRules,
    penById: penMap,
    fishing: fj as FishingRules,
    shops: shj.shops,
    shopById: shopMap,
    barters: shj.barters,
    barterById: barterMap,
    shopRules: { buyRisePerUnit: shj.buyRisePerUnit!, buyMaxFactor: shj.buyMaxFactor!, heartDiscount: shj.heartDiscount!, tools: shj.tools ?? {}, fertilizer: fz },
    residents: nj.residents,
    residentById: residentMap,
    social: { pointsPerHeart: nj.pointsPerHeart, maxHearts: nj.maxHearts, talkPoints: nj.talkPoints, giftPoints: nj.giftPoints, requestPoints: nj.requestPoints },
    beacon: bj,
    pages: pageMap,
    tutorial: sj.tutorial,
    tutorialReward: sj.tutorialReward,
    crops: out,
    cropById: new Map(out.map((c) => [c.id, c])),
    rules: r,
    goods: goodMap,
    stations: stationMap,
    recipes: rj.recipes,
    recipeById: recipeMap,
    nodeTypes: gj.nodes,
    nodeTypeByPrefix: Object.fromEntries(Object.entries(gj.nodes).map(([k, n]) => [n.idPrefix, k])),
    skills: gj.skills,
  };
}

/** The game's content, validated once at module load. */
export const CONTENT: Content = buildContent(cropsJson, rulesJson);
