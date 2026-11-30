import type { Vec2 } from '../data/model';
import type { NodeSpot, ParcelSpot } from '../sim/village';

/**
 * The village map: a fixed grid of ground tiles plus props that stand on it.
 * Everything here is pure data + math so it can be unit tested without a
 * canvas.
 */

export type Ground = 'grass' | 'stone' | 'dirt' | 'field';

export type PropKind = 'house' | 'fence' | 'tree' | 'barrel' | 'anvil' | 'forge' | 'well' | 'crate' | 'rock' | 'stove' | 'workbench';

export interface Prop {
  kind: PropKind;
  /** Top-left tile of the footprint. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** House roof / wall tint. */
  tint?: string;
  /** Interactive props: a resource node id (trees, rocks) or a workshop id (stove, workbench). */
  id?: string;
}

/** A workshop placed in the world; `id` matches a station in content/recipes.json. */
export interface StationSpot {
  id: string;
  x: number;
  y: number;
}

export interface Npc {
  id: string;
  name: string;
  x: number;
  y: number;
  /** Body / hair colors for the placeholder sprite. */
  body: string;
  hair: string;
  lines: string[];
  /** Restores the player's health and mana when talked to. */
  heals?: boolean;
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
  /** blocked[y][x] — props and NPCs. */
  blocked: boolean[][];
  /** Shared resource nodes (trees, rocks); their stock lives in the village state. */
  nodes: NodeSpot[];
  stations: StationSpot[];
  parcels: ParcelSpot[];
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
  const width = 26;
  const height = 26;
  const ground: Ground[][] = Array.from({ length: height }, () => Array.from({ length: width }, () => 'grass' as Ground));

  const paint = (x0: number, y0: number, x1: number, y1: number, g: Ground) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) ground[y][x] = g;
  };
  // Main crossroads and the square in front of the forge.
  paint(11, 0, 13, height - 1, 'stone');
  paint(0, 11, width - 1, 13, 'stone');
  paint(5, 6, 10, 10, 'dirt');
  paint(16, 16, 23, 23, 'field');

  const props: Prop[] = [
    { kind: 'house', x: 3, y: 2, w: 4, h: 3, tint: '#3e5c8a' },
    { kind: 'house', x: 16, y: 3, w: 4, h: 4, tint: '#8a3e3e' },
    { kind: 'house', x: 3, y: 16, w: 3, h: 4, tint: '#4f7a45' },
    { kind: 'forge', x: 7, y: 5, w: 1, h: 1 },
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
    // Mira's market stall beside the crossroads.
    { kind: 'crate', x: 15, y: 13, w: 1, h: 1 },
    // The player's outdoor workshops, just south of the plot.
    { kind: 'stove', x: 7, y: 19, w: 1, h: 1, id: 'kitchen' },
    { kind: 'workbench', x: 9, y: 19, w: 1, h: 1, id: 'carpenter' },
  ];
  // Fence around the field, with a gap facing the road.
  for (let x = 15; x <= 24; x++) {
    if (x !== 15) props.push({ kind: 'fence', x, y: 15, w: 1, h: 1 });
    props.push({ kind: 'fence', x, y: 24, w: 1, h: 1 });
  }
  for (let y = 16; y <= 23; y++) {
    if (y !== 19 && y !== 20) props.push({ kind: 'fence', x: 15, y, w: 1, h: 1 });
    props.push({ kind: 'fence', x: 24, y, w: 1, h: 1 });
  }

  const npcs: Npc[] = [
    {
      id: 'smith',
      name: 'Borra the Smith',
      x: 7,
      y: 8,
      body: '#7b4a2a',
      hair: '#c4532b',
      lines: ['Steel remembers every hammer blow.', 'Find better gear out there and I will tell you what it is worth.'],
    },
    {
      id: 'healer',
      name: 'Sister Ilva',
      x: 14,
      y: 7,
      body: '#e8e4da',
      hair: '#e9c46a',
      lines: ['Rest a moment, traveller. Your wounds are mended.'],
      heals: true,
    },
    {
      id: 'merchant',
      name: 'Mira',
      x: 14,
      y: 13,
      body: '#7a3e6a',
      hair: '#2b1d14',
      lines: ['Giá hôm nay tuỳ người mua người bán. Bán nhiều một món thì giá xuống đấy.'],
    },
    {
      id: 'farmer',
      name: 'Old Pell',
      x: 19,
      y: 19,
      body: '#b39b72',
      hair: '#d9c28a',
      lines: ['Wheat does not grow faster if you stare at it.', 'Someone dropped something shiny near the east road.'],
    },
  ];

  const loot: LootSpot[] = [
    { id: 'l-tonic-1', defId: 'red-tonic', x: 9, y: 12 },
    { id: 'l-tonic-2', defId: 'red-tonic', x: 2, y: 12 },
    { id: 'l-dagger', defId: 'mossbite-dagger', x: 4, y: 7 },
    { id: 'l-vest', defId: 'ironbark-vest', x: 21, y: 20 },
    { id: 'l-cleaver', defId: 'emberfang-cleaver', x: 24, y: 12 },
    { id: 'l-blade', defId: 'starwoven-blade', x: 12, y: 24 },
  ];

  const nodes: NodeSpot[] = props
    .filter((p) => p.id && (p.kind === 'tree' || p.kind === 'rock'))
    .map((p) => ({ id: p.id!, type: p.kind === 'tree' ? 'wood' : 'stone', x: p.x, y: p.y }));
  const stations: StationSpot[] = props.filter((p) => p.id && (p.kind === 'stove' || p.kind === 'workbench')).map((p) => ({ id: p.id!, x: p.x, y: p.y }));

  const blocked: boolean[][] = Array.from({ length: height }, () => Array.from({ length: width }, () => false));
  for (const p of props) {
    for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) blocked[y][x] = true;
  }
  for (const n of npcs) blocked[n.y][n.x] = true;

  return { width, height, ground, props, npcs, loot, spawn: { x: 12, y: 14 }, blocked, nodes, stations, parcels: PARCELS };
}

export function walkable(world: World, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < world.width && y < world.height && !world.blocked[y][x];
}

/**
 * A* over the tile grid with 8-way moves. Diagonals may not cut a blocked
 * corner. Returns the tiles to walk through, excluding `from`, or null.
 */
export function findPath(world: World, from: Vec2, to: Vec2): Vec2[] | null {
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
  const open: { x: number; y: number; f: number }[] = [{ x: sx, y: sy, f: h(sx, sy) }];
  const closed = new Set<number>();

  while (open.length) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[best].f) best = i;
    const cur = open.splice(best, 1)[0];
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
          open.push({ x: nx, y: ny, f: ng + h(nx, ny) });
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
