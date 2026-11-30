/**
 * Moving resource nodes. The engine says which nodes are gone, due back or
 * standing somewhere new (sim/village.ts); this keeps the map in step with
 * that (props, blocked tiles, interaction spots) and picks where a node
 * that is due back reappears: a free tile close to other nodes of its kind,
 * on its own side of the river.
 */
import { CONTENT } from '../sim/content';
import { nodeTypeOfId, plotAt, type NodeState, type VillageState } from '../sim/village';
import type { World } from './world';

const homes = new WeakMap<World, Map<string, { x: number; y: number }>>();
const propsById = new WeakMap<World, Map<string, import('./world').Prop>>();

function propOf(world: World, id: string) {
  let m = propsById.get(world);
  if (!m) {
    m = new Map(world.props.filter((p) => p.id).map((p) => [p.id!, p]));
    propsById.set(world, m);
  }
  return m.get(id);
}

function homeOf(world: World, id: string): { x: number; y: number } | undefined {
  let m = homes.get(world);
  if (!m) {
    m = new Map(world.nodes.map((n) => [n.id, { x: n.x, y: n.y }]));
    homes.set(world, m);
  }
  return m.get(id);
}

/** Puts every node where the village state says. Returns true when anything changed. */
export function applyNodeStates(world: World, nodes: Record<string, NodeState>): boolean {
  let changed = false;
  for (const spot of world.nodes) {
    const st = nodes[spot.id];
    const home = homeOf(world, spot.id);
    if (!st || !home) continue;
    const prop = propOf(world, spot.id);
    if (!prop) continue; // the pond has no prop
    const hidden = !!st.gone;
    const x = hidden ? -10 : (st.x ?? home.x);
    const y = hidden ? -10 : (st.y ?? home.y);
    if (prop.x === x && prop.y === y && !!prop.hidden === hidden) continue;
    if (world.blocked[prop.y]?.[prop.x] !== undefined) world.blocked[prop.y][prop.x] = false;
    prop.x = x;
    prop.y = y;
    prop.hidden = hidden;
    spot.x = x;
    spot.y = y;
    if (!hidden && world.blocked[y]?.[x] !== undefined) world.blocked[y][x] = true;
    changed = true;
  }
  return changed;
}

/** What kind of node this is (tree, rock…) by its id prefix in the map. */
const kindOf = (id: string) => nodeTypeOfId(id, CONTENT);

/**
 * A spot for node `id`: free, not on land plots, paths or water, not beside
 * the player, preferring tiles 1–3 away from other standing nodes of its
 * kind (groves and quarries refill rather than sprinkle).
 */
export function pickNodeSpot(world: World, village: VillageState, id: string, player: { x: number; y: number }, rand: () => number = Math.random): { x: number; y: number } | null {
  const type = kindOf(id);
  const home = homeOf(world, id);
  if (!type || !home) return null;
  const homeRegion = world.regionAt[home.y * world.width + home.x] ?? '';
  const peers = world.nodes.filter((n) => n.id !== id && kindOf(n.id) === type && !village.nodes[n.id]?.gone);
  const occupied = new Set(world.props.filter((p) => !p.hidden).map((p) => `${p.x},${p.y}`));
  const npcSpots = new Set(world.npcs.flatMap((n) => [`${Math.round(n.x)},${Math.round(n.y)}`]));
  const candidates: { x: number; y: number; w: number }[] = [];
  const relaxed: { x: number; y: number; w: number }[] = [];
  for (let y = 1; y < world.height - 1; y++) {
    for (let x = 1; x < world.width - 1; x++) {
      // Stay in the region it grew in (the village side counts as one, x and y < 26).
      const reg = world.regionAt[y * world.width + x] ?? '';
      if (reg !== homeRegion || (reg === '' && (x >= 26 || y >= 26))) continue;
      if (world.blocked[y][x] || occupied.has(`${x},${y}`) || npcSpots.has(`${x},${y}`)) continue;
      const g = world.ground[y][x];
      if (g !== 'grass' && g !== 'wild') continue;
      if (plotAt(village, x, y)) continue;
      if (Math.hypot(x - player.x, y - player.y) < 3) continue;
      // Keep roads and doors clear: nothing next to a walkway tile row of stone crossing.
      let near = 0;
      for (const p of peers) {
        const d = Math.max(Math.abs(p.x - x), Math.abs(p.y - y));
        if (d >= 1 && d <= 3) near += 4 - d;
      }
      // Close to others of its kind or nowhere: a grove refills, it does not appear in an empty field.
      if (peers.length > 4 && near === 0) {
        relaxed.push({ x, y, w: 1 });
        continue;
      }
      candidates.push({ x, y, w: 1 + near * 3 });
    }
  }
  // If every grove of its kind is gone, anywhere free in its region will do.
  const pool = candidates.some((c) => c.w > 1) || peers.length <= 4 ? candidates : relaxed;
  if (!pool.length) return null;
  const total = pool.reduce((a, c) => a + c.w, 0);
  let r = rand() * total;
  for (const c of pool) {
    r -= c.w;
    if (r < 0) return { x: c.x, y: c.y };
  }
  const last = pool[pool.length - 1];
  return { x: last.x, y: last.y };
}
