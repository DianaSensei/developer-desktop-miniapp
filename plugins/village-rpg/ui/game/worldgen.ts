/**
 * Fills the regions east and south of the village from content/world.json:
 * paints their ground, lays the trails and ponds, and scatters trees, rocks,
 * ore, herbs and dead trees in groves (smooth noise, so they clump instead of
 * sprinkling). The same map for every player: the seed is fixed.
 */
import type { Prop, PropKind } from './world';
import type { Ground } from './world';
import type { RegionDef, WorldRules } from '../sim/content';

const SEED = 20240611;

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth 2-D value noise in [0, 1]. */
function noise(seed: number) {
  const h = (x: number, y: number) => {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const sm = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = sm(x - xi);
    const fy = sm(y - yi);
    const a = h(xi, yi);
    const b = h(xi + 1, yi);
    const c = h(xi, yi + 1);
    const d = h(xi + 1, yi + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}

const inRect = (x: number, y: number, r: [number, number, number, number]) => x >= r[0] && y >= r[1] && x <= r[2] && y <= r[3];

export interface Generated {
  /** Region id per tile (index y * width + x), or '' outside any region. */
  regionAt: string[];
  ponds: { id: string; x0: number; y0: number; w: number; h: number }[];
}

export function generateRegions(ground: Ground[][], props: Prop[], rules: WorldRules): Generated {
  const clear = (rules.landmarks ?? []).map((l) => ({ x: l.center[0], y: l.center[1], r: l.clear }));
  const { width, height } = rules;
  const rnd = mulberry(SEED);
  const n1 = noise(SEED);
  const n2 = noise(SEED ^ 0x9e3779b9);
  const regionAt: string[] = new Array(width * height).fill('');
  /** Dirt that is only a patch of a region's mix: it must not count as a trail when checking reachability. */
  const dirtPatch = new Set<string>();
  for (const r of rules.regions) {
    for (let y = r.area[1]; y <= r.area[3]; y++) for (let x = r.area[0]; x <= r.area[2]; x++) {
      ground[y][x] = r.ground as Ground;
      regionAt[y * width + x] = r.id;
    }
    // Patches of other ground make the region read as a landscape, not one flat colour.
    (r.mix ?? []).forEach((m, i) => {
      for (let y = r.area[1]; y <= r.area[3]; y++) for (let x = r.area[0]; x <= r.area[2]; x++) {
        if (ground[y][x] === r.ground && n1(x / m.scale + i * 17.3, y / m.scale + i * 31.7) > 1 - m.share) {
          ground[y][x] = m.ground as Ground;
          if (m.ground === 'dirt') dirtPatch.add(`${x},${y}`);
        }
      }
    });
  }
  // Trails: dirt, one tile wide.
  const trail = new Set<string>();
  for (const [x0, y0, x1, y1] of rules.trails) {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
      ground[y][x] = 'dirt';
      trail.add(`${x},${y}`);
    }
  }
  // The river (x 26-27) runs the whole height and is not painted over by regions or trails;
  // the southern bridge (rows 95-97, behind its own gate) is the one way across down there.
  for (let y = 0; y < height; y++) for (const x of [26, 27]) if (ground[y][x] !== 'bridge') ground[y][x] = y >= 95 && y <= 97 ? 'bridge' : 'water';
  // Ponds.
  const ponds: Generated['ponds'] = [];
  const water = new Set<string>();
  rules.ponds.forEach(([x, y, w, h], i) => {
    for (let ty = y; ty < y + h; ty++) for (let tx = x; tx < x + w; tx++) {
      ground[ty][tx] = 'water';
      water.add(`${tx},${ty}`);
    }
    ponds.push({ id: `pond-${i + 2}`, x0: x, y0: y, w, h });
  });
  // Stepped rock massifs: each is one blocking prop; stacked ones make terraces.
  for (const [x, y, w, h, tier] of rules.cliffs ?? []) props.push({ kind: 'cliff', x, y, w, h, tier });
  // Keep trails and their shoulders, water and its bank, and existing props clear.
  const occupied = new Set<string>();
  for (const p of props) for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) occupied.add(`${x},${y}`);
  const nearTrail = (x: number, y: number) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (trail.has(`${x + dx},${y + dy}`)) return true;
    return false;
  };
  const nearWater = (x: number, y: number) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (water.has(`${x + dx},${y + dy}`)) return true;
    return false;
  };
  const counters: Record<string, number> = {};
  const add = (kind: PropKind, x: number, y: number, ids: string | null) => {
    const id = ids ? `${ids}-g${(counters[ids] = (counters[ids] ?? 0) + 1)}` : undefined;
    props.push({ kind, x, y, w: 1, h: 1, ...(id ? { id } : {}) });
    occupied.add(`${x},${y}`);
  };
  const GATE_ROW = (x: number, y: number) => y >= 10 && y <= 14 && x >= 26 && x <= 40;
  for (const r of rules.regions as RegionDef[]) {
    for (let y = r.area[1]; y <= r.area[3]; y++) {
      for (let x = r.area[0]; x <= r.area[2]; x++) {
        if (r.skip && inRect(x, y, r.skip)) continue;
        if (ground[y][x] === 'water' || ground[y][x] === 'bridge' || occupied.has(`${x},${y}`) || trail.has(`${x},${y}`) || water.has(`${x},${y}`) || nearTrail(x, y) || nearWater(x, y) || GATE_ROW(x, y)) continue;
        if (x === 39) continue; // the thorn wall's line
        if (clear.some((c) => Math.hypot(x - c.x, y - c.y) <= c.r)) continue; // around a landmark
        // Groves: density follows a smooth field, lowest in the clearings.
        const grove = 0.15 + 1.7 * n1(x / 7, y / 7);
        const vein = 0.2 + 1.6 * n2(x / 5, y / 5);
        const roll = rnd();
        const d = r.density;
        let acc = 0;
        const pick = (p: number) => (roll < (acc += p) ? true : false);
        if (pick(d.tree * grove)) add('tree', x, y, 'tree');
        else if (pick(d.decor * grove)) add('tree', x, y, 'tree'); // every tree can be felled
        else if (pick(d.rock * vein)) add('rock', x, y, 'rock');
        else if (pick(d.ore * vein)) add('ore', x, y, 'ore');
        else if (pick(d.herb * grove)) add('bush', x, y, 'herb');
        else if (pick((d.wheat ?? 0) * grove)) add('grain', x, y, 'wheat'); // wild wheat: gather it for grain
        else if (pick(d.dead)) add('deadtree', x, y, 'ash');
      }
    }
  }
  // Nothing may be walled in: flood outwards from the trails over free tiles, and drop any
  // generated prop that has no reachable neighbour (a gatherable node nobody could stand next to).
  const seen = new Set<string>();
  const queue: [number, number][] = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (ground[y][x] === 'dirt' && !dirtPatch.has(`${x},${y}`) && !occupied.has(`${x},${y}`)) (queue.push([x, y]), seen.add(`${x},${y}`));
  while (queue.length) {
    const [x, y] = queue.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      const k = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height || seen.has(k) || occupied.has(k) || water.has(k) || ground[ny][nx] === 'water') continue; // the river is no way across
      seen.add(k);
      queue.push([nx, ny]);
    }
  }
  for (let i = props.length - 1; i >= 0; i--) {
    const p = props[i];
    const generated = !!p.id && /-g\d+$/.test(p.id);
    const decor = !p.id && (p.kind === 'tree' || p.kind === 'deadtree') && p.x >= 40;
    if (!generated && !decor) continue;
    let reach = false;
    let pocket = false;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const k = `${p.x + dx},${p.y + dy}`;
        if (seen.has(k)) reach = true;
        else if (!occupied.has(k) && !water.has(k) && p.x + dx >= 0 && p.x + dx < width && p.y + dy >= 0 && p.y + dy < height) pocket = true; // a free tile next to it that nobody can reach
      }
    }
    if ((!reach || pocket) && !trail.has(`${p.x},${p.y}`)) props.splice(i, 1);
  }
  return { regionAt, ponds };
}
