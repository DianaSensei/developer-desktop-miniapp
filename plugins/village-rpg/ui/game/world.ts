import type { Vec2 } from '../data/model';
import type { NodeSpot, ParcelSpot } from '../sim/village';
import { CONTENT } from '../sim/content';
import { generateRegions } from './worldgen';

/**
 * The village map: a fixed grid of ground tiles plus props that stand on it.
 * Everything here is pure data + math so it can be unit tested without a
 * canvas.
 */

export type Ground = 'grass' | 'stone' | 'dirt' | 'field' | 'water' | 'wild' | 'bridge' | 'ash' | 'mud' | 'crag' | 'sand' | 'moss' | 'snow';

export type PropKind = 'house' | 'fence' | 'tree' | 'barrel' | 'anvil' | 'forge' | 'well' | 'crate' | 'rock' | 'stove' | 'workbench' | 'beacon' | 'board' | 'coop' | 'barn' | 'deadtree' | 'camp' | 'bush' | 'ore' | 'lair' | 'lamp' | 'bench' | 'flowers' | 'path_wood' | 'path_stone' | 'bridge' | 'harvester' | 'path_brick' | 'sawmill' | 'kiln' | 'mill' | 'smokehouse' | 'dairy' | 'cliff' | 'grain' | 'pond' | 'lake' | 'lightning_rod';

export interface Prop {
  /** Cliffs: how many terraces high (each about 0.9 tile). */
  tier?: number;
  /** Houses: wooden (honey planks) or brick (blue-grey blocks). */
  style?: 'wood' | 'brick';
  kind: PropKind;
  /** Dug ponds: every tile of dug water on the map (shared), so neighbouring ponds draw as one body of water. */
  dug?: Set<string>;
  /** Top-left tile of the footprint. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** House roof / wall tint. */
  tint?: string;
  /** Interactive props: a resource node id (trees, rocks) or a workshop id (stove, workbench). */
  id?: string;
  /** A resource node that is gone for now (not drawn, not blocking). */
  hidden?: boolean;
}

/** A workshop placed in the world; `id` matches a station in content/recipes.json. */
export interface StationSpot {
  id: string;
  x: number;
  y: number;
}

export interface Npc {
  /** Matches a resident in content/npcs.json (schedule, affection, requests). */
  id: string;
  name: string;
  /** Live position (fractional while walking); NPCs walk their daily schedule. */
  x: number;
  y: number;
  /** Body / hair colors for the placeholder sprite. */
  body: string;
  hair: string;
  /** Runtime walk state, owned by game/npcMotion.ts. */
  path?: Vec2[];
  goal?: string;
  moving?: boolean;
  phase?: number;
  /** Not in the world yet: the story has not brought them (resident `appears`). Set by npcMotion. */
  hidden?: boolean;
  facing?: 1 | -1;
}

export interface LootSpot {
  id: string;
  defId: string;
  x: number;
  y: number;
}

export interface World {
  width: number;
  height: number;
  ground: Ground[][];
  props: Prop[];
  npcs: Npc[];
  loot: LootSpot[];
  spawn: Vec2;
  /** blocked[y][x] — props. NPCs walk around and do not block. */
  blocked: boolean[][];
  /** Shared resource nodes (trees, rocks); their stock lives in the village state. */
  nodes: NodeSpot[];
  stations: StationSpot[];
  parcels: ParcelSpot[];
  /** The village beacon (communal project) and the notice board. */
  beacon: Vec2;
  board: Vec2;
  /** Ponds: water you cannot walk on; fish from any edge. `id` is the pond's node. */
  ponds: { id: string; x0: number; y0: number; w: number; h: number }[];
  /**
   * Passages closed until the beacon reaches `stage` (the bridge, the deep
   * woods). `openStage` is set from the village state each frame.
   */
  gates: Gate[];
  openStage: number;
  /** Story flags, copied from the village state each frame (zones can wait on one). */
  flags?: Record<string, string>;
  /** Named places the story asks you to reach (the old camp). */
  places: { id: string; x: number; y: number; r: number }[];
  /** Tiles x ≥ wildsX are the wilds (darker, monsters). */
  wildsX: number;
  /** Things the player built (fences, lamps…), kept in step with the village state (game/building.ts). */
  structures: Prop[];
  /** The workshops standing from the start (the player's own come from structures). */
  baseStations?: StationSpot[];
  /** The map's own ponds, before the ones the player dug are added. */
  basePonds?: World['ponds'];
  /** Natural ponds already filled in on this map. */
  filledPonds?: Set<string>;
  /** Bumps whenever the ground itself changes (a pond filled), so the 3D ground is painted again. */
  groundRev?: number;
  /** Signature of the structures last applied; changes when they do. */
  structSig: string;
  /** Region id per tile (index y * width + x); '' = the village side. */
  regionAt: string[];
  regions: { id: string; name: string; area: [number, number, number, number]; stage: number }[];
}

export interface Gate {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  stage: number;
  label: string;
}

export const gateAt = (world: World, x: number, y: number): Gate | undefined =>
  world.gates.find((g) => x >= g.x0 && x <= g.x1 && y >= g.y0 && y <= g.y1);

/** The animal pen (coop / barn prop) covering (x, y), if any. */
export function penAt(world: World, x: number, y: number): Prop | undefined {
  return world.props.find((p) => (p.kind === 'coop' || p.kind === 'barn') && x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h);
}

/** The pond whose water covers (x, y), if any. */
export function pondAt(world: World, x: number, y: number): World['ponds'][number] | undefined {
  return world.ponds.find((p) => x >= p.x0 && x < p.x0 + p.w && y >= p.y0 && y < p.y0 + p.h);
}

/**
 * Land parcels. `home` is the new arrival's plot (rented, first season free),
 * west of the crossroads; the others are free land to rent or buy.
 */
export const PARCELS: ParcelSpot[] = [
  { id: 'home', x0: 6, y0: 14, w: 4, h: 4, starter: true },
  { id: 'south', x0: 6, y0: 22, w: 4, h: 3 },
  { id: 'east', x0: 17, y0: 8, w: 3, h: 3 },
];

export function buildVillage(): World {
  // The village is x 0–25; a river (26–27) with the stone bridge on the east
  // road; the wilds beyond (28–), with the deep woods behind black thorns.
  const width = CONTENT.world.width;
  const height = CONTENT.world.height;
  const ground: Ground[][] = Array.from({ length: height }, () => Array.from({ length: width }, () => 'grass' as Ground));

  const paint = (x0: number, y0: number, x1: number, y1: number, g: Ground) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) ground[y][x] = g;
  };
  // Main crossroads and the square in front of the forge.
  paint(11, 0, 13, height - 1, 'stone');
  paint(0, 11, 25, 13, 'stone');
  // River and bridge; the wilds and their trail; the ember eater's ashen lair.
  paint(28, 0, width - 1, height - 1, 'wild'); // regions below repaint most of it
  paint(26, 0, 27, height - 1, 'water'); // the river runs the whole height
  paint(26, 11, 27, 13, 'bridge');
  paint(31, 4, 36, 4, 'dirt');
  paint(31, 5, 31, 11, 'dirt');
  paint(28, 12, 46, 12, 'dirt');
  paint(42, 9, 46, 15, 'ash');
  paint(5, 6, 10, 10, 'dirt');
  // The pond on the meadow, south-east of the crossroads.
  const ponds = [{ id: 'pond-1', x0: 17, y0: 15, w: 4, h: 3 }];
  for (const p of ponds) paint(p.x0, p.y0, p.x0 + p.w - 1, p.y0 + p.h - 1, 'water');

  const props: Prop[] = [
    { kind: 'house', x: 3, y: 2, w: 4, h: 3, tint: '#c4623a', style: 'wood' },
    { kind: 'house', x: 16, y: 3, w: 4, h: 4, tint: '#a8492c', style: 'brick' },
    { kind: 'house', x: 3, y: 16, w: 3, h: 4, tint: '#b8683c', style: 'wood' },
    { kind: 'forge', x: 7, y: 5, w: 1, h: 1, id: 'forge' },
    { kind: 'anvil', x: 8, y: 8, w: 1, h: 1 },
    { kind: 'barrel', x: 5, y: 9, w: 1, h: 1 },
    { kind: 'barrel', x: 6, y: 10, w: 1, h: 1 },
    { kind: 'crate', x: 10, y: 6, w: 1, h: 1 },
    { kind: 'well', x: 15, y: 9, w: 1, h: 1 },
    { kind: 'tree', x: 1, y: 8, w: 1, h: 1, id: 'tree-1' },
    { kind: 'tree', x: 22, y: 2, w: 1, h: 1, id: 'tree-2' },
    { kind: 'tree', x: 23, y: 9, w: 1, h: 1, id: 'tree-3' },
    { kind: 'tree', x: 4, y: 22, w: 1, h: 1, id: 'tree-4' }, // clear of the workshops at y=19
    { kind: 'tree', x: 1, y: 23, w: 1, h: 1, id: 'tree-5' },
    { kind: 'tree', x: 20, y: 14, w: 1, h: 1, id: 'tree-6' },
    // Quarry on the east side.
    { kind: 'rock', x: 20, y: 7, w: 1, h: 1, id: 'rock-1' },
    { kind: 'rock', x: 21, y: 9, w: 1, h: 1, id: 'rock-2' },
    { kind: 'rock', x: 24, y: 6, w: 1, h: 1, id: 'rock-3' },
    // A grove and a second quarry on the meadow south-east of the crossroads,
    // plus a few trees around the edges: more wood and stone to share.
    { kind: 'tree', x: 16, y: 18, w: 1, h: 1, id: 'tree-7' },
    { kind: 'tree', x: 17, y: 22, w: 1, h: 1, id: 'tree-8' },
    { kind: 'tree', x: 22, y: 16, w: 1, h: 1, id: 'tree-9' },
    { kind: 'tree', x: 23, y: 21, w: 1, h: 1, id: 'tree-10' },
    { kind: 'tree', x: 21, y: 24, w: 1, h: 1, id: 'tree-11' },
    { kind: 'tree', x: 1, y: 4, w: 1, h: 1, id: 'tree-12' },
    { kind: 'tree', x: 2, y: 10, w: 1, h: 1, id: 'tree-13' },
    { kind: 'tree', x: 9, y: 1, w: 1, h: 1, id: 'tree-14' },
    { kind: 'rock', x: 22, y: 19, w: 1, h: 1, id: 'rock-4' },
    { kind: 'rock', x: 19, y: 23, w: 1, h: 1, id: 'rock-5' },
    { kind: 'rock', x: 24, y: 23, w: 1, h: 1, id: 'rock-6' },
    { kind: 'rock', x: 22, y: 5, w: 1, h: 1, id: 'rock-7' },
    { kind: 'rock', x: 25, y: 8, w: 1, h: 1, id: 'rock-8' },
    // Mira's market stall beside the crossroads.
    { kind: 'crate', x: 15, y: 13, w: 1, h: 1 },
    // The player's outdoor workshops, just south of the plot.
    { kind: 'stove', x: 7, y: 19, w: 1, h: 1, id: 'kitchen' },
    { kind: 'workbench', x: 9, y: 19, w: 1, h: 1, id: 'carpenter' },
    // The beacon on the north road and the notice board by the player's plot.
    { kind: 'beacon', x: 12, y: 9, w: 1, h: 1, id: 'beacon' },
    { kind: 'board', x: 10, y: 15, w: 1, h: 1, id: 'board' },
    // Animal pens on the meadow by the road (shown faint until built).
    { kind: 'coop', x: 14, y: 20, w: 2, h: 2, id: 'coop' },
    { kind: 'barn', x: 14, y: 23, w: 2, h: 2, id: 'barn' },
    { kind: 'barn', x: 18, y: 26, w: 2, h: 2, id: 'sheepfold' },
    { kind: 'barn', x: 18, y: 29, w: 2, h: 2, id: 'goatpen' },
    { kind: 'barn', x: 14, y: 26, w: 2, h: 2, id: 'pigsty' },
    { kind: 'coop', x: 14, y: 29, w: 2, h: 2, id: 'duckpen' },
    { kind: 'coop', x: 10, y: 26, w: 2, h: 2, id: 'hutch' },
    // Herb bushes at the village edge (Thessa's patch).
    { kind: 'bush', x: 1, y: 14, w: 1, h: 1, id: 'herb-1' },
    { kind: 'bush', x: 3, y: 10, w: 1, h: 1, id: 'herb-2' },
    // ── The wilds ──
    { kind: 'camp', x: 35, y: 5, w: 2, h: 1, id: 'camp' },
    { kind: 'lair', x: 45, y: 12, w: 1, h: 1 },
    { kind: 'tree', x: 30, y: 3, w: 1, h: 1, id: 'tree-15' },
    { kind: 'tree', x: 33, y: 8, w: 1, h: 1, id: 'tree-16' },
    { kind: 'tree', x: 29, y: 17, w: 1, h: 1, id: 'tree-17' },
    { kind: 'tree', x: 34, y: 21, w: 1, h: 1, id: 'tree-18' },
    { kind: 'tree', x: 36, y: 15, w: 1, h: 1, id: 'tree-19' },
    { kind: 'ore', x: 32, y: 18, w: 1, h: 1, id: 'ore-1' },
    { kind: 'ore', x: 37, y: 9, w: 1, h: 1, id: 'ore-2' },
    { kind: 'ore', x: 30, y: 23, w: 1, h: 1, id: 'ore-3' },
    { kind: 'ore', x: 43, y: 4, w: 1, h: 1, id: 'ore-4' },
    { kind: 'ore', x: 44, y: 20, w: 1, h: 1, id: 'ore-5' },
    { kind: 'bush', x: 29, y: 7, w: 1, h: 1, id: 'herb-3' },
    { kind: 'bush', x: 35, y: 18, w: 1, h: 1, id: 'herb-4' },
    { kind: 'bush', x: 33, y: 14, w: 1, h: 1, id: 'herb-5' },
    { kind: 'bush', x: 41, y: 17, w: 1, h: 1, id: 'herb-6' },
    { kind: 'deadtree', x: 31, y: 1, w: 1, h: 1, id: 'ash-1' },
    { kind: 'deadtree', x: 37, y: 23, w: 1, h: 1, id: 'ash-2' },
    { kind: 'deadtree', x: 44, y: 8, w: 1, h: 1, id: 'ash-3' },
    { kind: 'deadtree', x: 46, y: 17, w: 1, h: 1, id: 'ash-4' },
  ];
  // Black thorns wall off the deep woods (x 39), except the trail's gate.
  for (let y = 0; y < 40; y++) if (y < 11 || y > 13) props.push({ kind: 'deadtree', x: 39, y, w: 1, h: 1 });
  // Landmarks of the far regions: camps and shrines, with the spot the story checks for a visit.
  for (const l of CONTENT.world.landmarks) props.push({ kind: l.kind as PropKind, x: l.x, y: l.y, w: l.w, h: l.h, id: l.id });
  // The regions east and south (ground, trails, ponds, groves) come from content/world.json.
  const gen = generateRegions(ground, props, CONTENT.world);
  ponds.push(...gen.ponds);
  // Start positions; the schedule moves them from the first frame on.
  const npcs: Npc[] = [
    { id: 'smith', name: 'Borra', x: 7, y: 7, body: '#7b4a2a', hair: '#c4532b' },
    { id: 'baker', name: 'Marta', x: 18, y: 8, body: '#e8d8b8', hair: '#8a5a3a' },
    { id: 'nomad', name: 'Zahir', x: 70, y: 148, body: '#c8a870', hair: '#3b2a1e' },
    { id: 'healer', name: 'Ilva', x: 13, y: 10, body: '#e8e4da', hair: '#e9c46a' },
    { id: 'merchant', name: 'Mira', x: 14, y: 13, body: '#7a3e6a', hair: '#2b1d14' },
    { id: 'farmer', name: 'Pell', x: 20, y: 21, body: '#b39b72', hair: '#d9c28a' },
    { id: 'guard', name: 'Kael', x: 24, y: 12, body: '#5a6b7d', hair: '#3b2a1e' },
    { id: 'herbalist', name: 'Thessa', x: 2, y: 11, body: '#5f8a4a', hair: '#1f1a17' },
    { id: 'hermit', name: 'Orrin', x: 55, y: 63, body: '#4f6a4a', hair: '#cfd2c4' },
    { id: 'miner', name: 'Tor', x: 73, y: 22, body: '#7a5a3a', hair: '#8a3a1a' },
    { id: 'builder', name: 'Bram', x: 11, y: 12, body: '#8a6a3a', hair: '#6b4a2a' },
    { id: 'hunter', name: 'Sera', x: 23, y: 11, body: '#4f6a3a', hair: '#3b2a1e' },
    { id: 'fisher', name: 'Pip', x: 18, y: 12, body: '#3d6fb5', hair: '#c9a64a' },
    { id: 'lira', name: 'Lira', x: 15, y: 11, body: '#9a6a3a', hair: '#5a3a22' },
    { id: 'zeph', name: 'Zeph', x: 11, y: 17, body: '#4a4a6a', hair: '#cfd2c4' },
    { id: 'valdor', name: 'Valdor', x: 29, y: 6, body: '#6a2a2a', hair: '#2b1d14' },
    { id: 'rook', name: 'Rook', x: 30, y: 8, body: '#4a5a4a', hair: '#2b1d14' },
    { id: 'veyra', name: 'Veyra', x: 55, y: 27, body: '#2f5a3a', hair: '#9fe0a0' },
    { id: 'neris', name: 'Neris', x: 50, y: 60, body: '#4a6a5a', hair: '#2a4a3a' },
    { id: 'naiya', name: 'Naiya', x: 46, y: 48, body: '#3a5a7a', hair: '#6a9a8a' },
    { id: 'hen', name: 'Gà', x: 14, y: 18, body: '#e8d8b8', hair: '#d9a05a' },
    { id: 'frog', name: 'Ếch', x: 48, y: 62, body: '#4a8a4a', hair: '#2a5a2a' },
    { id: 'skadira', name: 'Skadira', x: 90, y: 5, body: '#bcd4e8', hair: '#f0f4ff' },
    { id: 'ordun', name: 'Ordun', x: 89, y: 24, body: '#6a6e76', hair: '#4a4e56' },
    { id: 'kalrath', name: 'Kalrath', x: 84, y: 58, body: '#8a2a1a', hair: '#e0602a' },
    { id: 'statue', name: 'Tượng đá', x: 79, y: 52, body: '#8a8e96', hair: '#6a6e76' },
    { id: 'isolde', name: 'Isolde', x: 40, y: 10, body: '#d8d4e8', hair: '#e8e4f0' },
  ];

  const loot: LootSpot[] = [];

  const nodes: NodeSpot[] = [
    ...props
      .filter((p) => p.id && (p.kind === 'tree' || p.kind === 'rock' || p.kind === 'ore' || p.kind === 'bush' || p.kind === 'deadtree' || p.kind === 'grain'))
      .map((p) => ({ id: p.id!, type: ({ tree: 'wood', rock: 'stone', ore: 'ore', bush: 'herb', deadtree: 'ash', grain: 'grain' } as Record<string, string>)[p.kind], x: p.x, y: p.y })),
    // A pond's stock is its fish; its spot is the first water tile.
    ...ponds.map((p) => ({ id: p.id, type: 'pond', x: p.x0, y: p.y0 })),
  ];
  const stations: StationSpot[] = props.filter((p) => p.id && (p.kind === 'stove' || p.kind === 'workbench' || p.kind === 'forge')).map((p) => ({ id: p.id!, x: p.x, y: p.y }));

  const blocked: boolean[][] = Array.from({ length: height }, () => Array.from({ length: width }, () => false));
  for (const p of props) {
    for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) blocked[y][x] = true;
  }
  for (const p of ponds) for (let y = p.y0; y < p.y0 + p.h; y++) for (let x = p.x0; x < p.x0 + p.w; x++) blocked[y][x] = true;
  // The river is not a pond: no fishing, no walking (except on the bridge).
  for (let y = 0; y < height; y++) for (const x of [26, 27]) if (ground[y][x] === 'water') blocked[y][x] = true;
  const gates: Gate[] = [
    { x0: 26, y0: 11, x1: 27, y1: 13, stage: 1, label: 'Cầu đá · mở khi xong chương của Lira' },
    { x0: 39, y0: 11, x1: 39, y1: 13, stage: 2, label: 'Bụi gai đen · tan khi qua đêm đầu tiên' },
    ...CONTENT.world.gates,
  ];

  return { width, height, ground, props, npcs, loot, spawn: { x: 12, y: 14 }, blocked, nodes, stations, parcels: PARCELS, beacon: { x: 12, y: 9 }, board: { x: 10, y: 15 }, ponds, gates, openStage: 0, places: [{ id: 'camp', x: 35.5, y: 6, r: 2.2 }, ...CONTENT.world.landmarks.map((l) => ({ id: l.id, x: l.center[0], y: l.center[1], r: l.r }))], wildsX: 28, structures: [], structSig: '', regionAt: gen.regionAt, regions: CONTENT.world.regions.map((r) => ({ id: r.id, name: r.name, area: r.area, stage: r.stage })) };
}

export function walkable(world: World, x: number, y: number): boolean {
  if (!(x >= 0 && y >= 0 && x < world.width && y < world.height) || world.blocked[y][x]) return false;
  const g = gateAt(world, x, y);
  return !g || world.openStage >= g.stage;
}

/**
 * A* over the tile grid with 8-way moves. Diagonals may not cut a blocked
 * corner. Returns the tiles to walk through, excluding `from`, or null.
 */
export function findPath(world: World, from: Vec2, to: Vec2, maxExpand = 60000, smooth = true): Vec2[] | null {
  const raw = findTilePath(world, from, to, maxExpand);
  return raw && smooth ? smoothPath(world, from, raw) : raw;
}

/**
 * Whether a body about 0.56 tiles wide can walk the straight line between two
 * points: the line and a point to each side of it, sampled every 0.2 tiles.
 */
export function lineClear(world: World, x0: number, y0: number, x1: number, y1: number): boolean {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const d = Math.hypot(dx, dy);
  if (d < 0.01) return true;
  const nx = (-dy / d) * 0.28;
  const ny = (dx / d) * 0.28;
  const n = Math.ceil(d / 0.2);
  for (let i = 0; i <= n; i++) {
    const x = x0 + (dx * i) / n;
    const y = y0 + (dy * i) / n;
    if (!walkable(world, Math.round(x), Math.round(y)) || !walkable(world, Math.round(x + nx), Math.round(y + ny)) || !walkable(world, Math.round(x - nx), Math.round(y - ny))) return false;
  }
  return true;
}

/**
 * String-pulling: drops every waypoint that a straight, clear line can skip,
 * so walkers cut corners and cross open ground in a line instead of stepping
 * tile by tile. The end point stays exact.
 */
export function smoothPath(world: World, from: Vec2, path: Vec2[]): Vec2[] {
  if (path.length < 2) return path;
  const out: Vec2[] = [];
  let cur: Vec2 = from;
  let i = 0;
  while (i < path.length) {
    let j = path.length - 1;
    while (j > i && !lineClear(world, cur.x, cur.y, path[j].x, path[j].y)) j--;
    out.push(path[j]);
    cur = path[j];
    i = j + 1;
  }
  return out;
}

function findTilePath(world: World, from: Vec2, to: Vec2, maxExpand: number): Vec2[] | null {
  const sx = Math.round(from.x);
  const sy = Math.round(from.y);
  if (!walkable(world, to.x, to.y)) return null;
  if (sx === to.x && sy === to.y) return [];

  const key = (x: number, y: number) => y * world.width + x;
  const h = (x: number, y: number) => {
    const dx = Math.abs(x - to.x);
    const dy = Math.abs(y - to.y);
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
  };
  const g = new Map<number, number>([[key(sx, sy), 0]]);
  const came = new Map<number, number>();
  // Binary min-heap on f: a big map would make a linear scan of the open list the whole cost.
  const heap: { x: number; y: number; f: number }[] = [{ x: sx, y: sy, f: h(sx, sy) }];
  const push = (n: { x: number; y: number; f: number }) => {
    heap.push(n);
    let i = heap.length - 1;
    while (i > 0) {
      const par = (i - 1) >> 1;
      if (heap[par].f <= heap[i].f) break;
      [heap[par], heap[i]] = [heap[i], heap[par]];
      i = par;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && heap[l].f < heap[m].f) m = l;
        if (r < heap.length && heap[r].f < heap[m].f) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  const closed = new Set<number>();
  // On a huge map a far click must not stall the frame: past `maxExpand` tiles we walk to the closest point reached.
  let bestKey = key(sx, sy);
  let bestH = h(sx, sy);

  while (heap.length) {
    const cur = pop();
    const ck = key(cur.x, cur.y);
    if (closed.has(ck)) continue;
    if (cur.x === to.x && cur.y === to.y) {
      const path: Vec2[] = [];
      let k: number | undefined = ck;
      while (k !== undefined && k !== key(sx, sy)) {
        path.push({ x: k % world.width, y: Math.floor(k / world.width) });
        k = came.get(k);
      }
      return path.reverse();
    }
    closed.add(ck);
    const ch = h(cur.x, cur.y);
    if (ch < bestH) (bestH = ch), (bestKey = ck);
    if (closed.size > maxExpand) {
      const path: Vec2[] = [];
      let k: number | undefined = bestKey;
      while (k !== undefined && k !== key(sx, sy)) {
        path.push({ x: k % world.width, y: Math.floor(k / world.width) });
        k = came.get(k);
      }
      return path.length ? path.reverse() : null;
    }
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (!walkable(world, nx, ny)) continue;
        if (dx && dy && (!walkable(world, cur.x + dx, cur.y) || !walkable(world, cur.x, cur.y + dy))) continue;
        const nk = key(nx, ny);
        const ng = (g.get(ck) ?? 0) + (dx && dy ? Math.SQRT2 : 1);
        if (ng < (g.get(nk) ?? Infinity)) {
          g.set(nk, ng);
          came.set(nk, ck);
          push({ x: nx, y: ny, f: ng + h(nx, ny) });
        }
      }
    }
  }
  return null;
}

/** Nearest walkable tile next to (x, y) — where to stand to talk to an NPC. */
export function adjacentWalkable(world: World, target: Vec2, from: Vec2): Vec2 | null {
  let best: Vec2 | null = null;
  let bestD = Infinity;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const x = target.x + dx;
      const y = target.y + dy;
      if (!walkable(world, x, y)) continue;
      const d = Math.hypot(x - from.x, y - from.y);
      if (d < bestD) {
        bestD = d;
        best = { x, y };
      }
    }
  }
  return best;
}
