/**
 * The built world: keeps the map (pens, player-built structures, blocked
 * tiles) in step with the village state, and says where building is allowed.
 */
import { buildProblem, dugPondId, footprint, penSpot } from '../sim/building';
import { CONTENT } from '../sim/content';
import { plotAt, type VillageState } from '../sim/village';
import { applyNodeStates } from './nodeSpots';
import type { Prop, PropKind, World } from './world';

const penProps = (world: World) => world.props.filter((p) => (p.kind === 'coop' || p.kind === 'barn') && p.id);

const setBlocked = (world: World, x: number, y: number, w: number, h: number, v: boolean) => {
  for (let ty = y; ty < y + h; ty++) for (let tx = x; tx < x + w; tx++) if (world.blocked[ty]?.[tx] !== undefined) world.blocked[ty][tx] = v;
};

/** Applies resource nodes, pens and structures from `v` to the map. Returns true when anything changed. */
/** Whether the building being placed is turned (R while placing). */
export const placement = { rot: false };

export function applyWorldState(world: World, v: VillageState): boolean {
  let changed = applyNodeStates(world, v.nodes);
  for (const prop of penProps(world)) {
    const at = penSpot(v, prop.id!, CONTENT);
    const x = at ? at.x : -10;
    const y = at ? at.y : -10;
    const hidden = !at;
    if (prop.x === x && prop.y === y && !!prop.hidden === hidden) continue;
    setBlocked(world, prop.x, prop.y, prop.w, prop.h, false);
    prop.x = x;
    prop.y = y;
    prop.hidden = hidden;
    if (!hidden) setBlocked(world, x, y, prop.w, prop.h, true);
    changed = true;
  }
  // Starting buildings the player pulled down: hidden, and their tiles free.
  const removed = new Set(v.removedProps ?? []);
  for (const p of world.props) {
    if (!CONTENT.building.defaults?.[p.kind]) continue;
    const gone = removed.has(`${p.kind}@${p.x},${p.y}`);
    if (gone === !!p.hidden) continue;
    p.hidden = gone;
    setBlocked(world, p.x, p.y, p.w, p.h, !gone);
    changed = true;
  }
  // Natural ponds the player filled in: grass again, walkable, no fish.
  for (const id of v.filledPonds ?? []) {
    const fills = (world.filledPonds ??= new Set());
    if (fills.has(id)) continue;
    const pd = world.ponds.find((q) => q.id === id);
    if (!pd) continue;
    for (let ty = pd.y0; ty < pd.y0 + pd.h; ty++) for (let tx = pd.x0; tx < pd.x0 + pd.w; tx++) {
      if (world.ground[ty]?.[tx] === 'water') world.ground[ty][tx] = 'grass';
      if (world.blocked[ty]?.[tx] !== undefined && !world.props.some((p) => !p.hidden && tx >= p.x && tx < p.x + p.w && ty >= p.y && ty < p.y + p.h)) world.blocked[ty][tx] = false;
    }
    world.ponds = world.ponds.filter((q) => q.id !== id);
    if (world.basePonds) world.basePonds = world.basePonds.filter((q) => q.id !== id);
    world.nodes = world.nodes.filter((n) => n.id !== id);
    fills.add(id);
    world.groundRev = (world.groundRev ?? 0) + 1;
    changed = true;
  }
  const sig = v.structures.map((s) => `${s.id}@${s.x},${s.y}${s.r ? 'r' : ''}`).join('|');
  if (sig !== world.structSig) {
    // Taking old structures away: a bridge gives its water tile back (blocked again); anything else frees its tile.
    for (const p of world.structures) setBlocked(world, p.x, p.y, p.w, p.h, world.ground[p.y]?.[p.x] === 'water');
    world.structures = v.structures.map((s): Prop => {
      const f = footprint(s.kind, CONTENT, s.r) ?? { w: 1, h: 1 };
      // Fences and benches are walkable-around; lamps, benches and fences block their tile, flowers do not.
      return { kind: (s.kind === 'fence' ? 'fence' : s.kind) as PropKind, x: s.x, y: s.y, w: f.w, h: f.h, id: `struct:${s.id}` };
    });
    for (const p of world.structures) setBlocked(world, p.x, p.y, p.w, p.h, !(p.kind === 'flowers' || CONTENT.building.buildables[p.kind]?.walk));
    // Dug ponds that touch are drawn as one body of water: each knows every dug tile.
    const dugTiles = new Set<string>();
    for (const p of world.structures) if (CONTENT.building.buildables[p.kind]?.pond) for (let ty = p.y; ty < p.y + p.h; ty++) for (let tx = p.x; tx < p.x + p.w; tx++) dugTiles.add(`${tx},${ty}`);
    for (const p of world.structures) if (CONTENT.building.buildables[p.kind]?.pond) p.dug = dugTiles;
    // Dug ponds are ponds: fishable water with a spot to cast from. Filled ones go.
    const basePonds = world.basePonds ?? (world.basePonds = world.ponds.slice());
    const dug = v.structures.filter((s) => CONTENT.building.buildables[s.kind]?.pond);
    world.ponds = [...basePonds, ...dug.map((s) => { const f = footprint(s.kind, CONTENT, s.r) ?? { w: 1, h: 1 }; return { id: dugPondId(s.id), x0: s.x, y0: s.y, w: f.w, h: f.h }; })];
    world.nodes = [...world.nodes.filter((n) => !n.id.startsWith('pond-d')), ...dug.map((s) => ({ id: dugPondId(s.id), type: 'pond', x: s.x, y: s.y }))];
    world.structSig = sig;
    // Processing buildings are workshops too: each tile of their footprint opens the workshop.
    const base = world.baseStations ?? (world.baseStations = world.stations.slice());
    world.stations = [...base, ...world.structures.filter((p) => CONTENT.building.buildables[p.kind]?.station).flatMap((p) => Array.from({ length: p.w * p.h }, (_, i) => ({ id: p.kind, x: p.x + (i % p.w), y: p.y + Math.floor(i / p.w) })))];
    changed = true;
  }
  return changed;
}

/** Whether `what` may go with its top-left corner at (x, y): free grass or dirt in the village, clear of everything. */
export function canBuildAt(world: World, v: VillageState, what: string, x: number, y: number, rot = false): { ok: boolean; reason: string } {
  const f = footprint(what, CONTENT, rot);
  if (!f) return { ok: false, reason: 'Không xây được thứ này.' };
  const onWater = !!CONTENT.building.buildables[what]?.water;
  if (x < 1 || y < 1 || x + f.w > (onWater ? world.width - 1 : world.wildsX - 2) || y + f.h > world.height - 1) return { ok: false, reason: 'Ngoài khu đất của làng.' };
  const occupiedBy = [...world.props.filter((p) => !p.hidden), ...world.structures];
  for (let ty = y; ty < y + f.h; ty++) {
    for (let tx = x; tx < x + f.w; tx++) {
      const g = world.ground[ty][tx];
      const water = !!CONTENT.building.buildables[what]?.water;
      if (water) {
        if (g !== 'water') return { ok: false, reason: 'Cầu phải đặt trên ô nước.' };
        if (world.structures.some((p) => p.x === tx && p.y === ty)) return { ok: false, reason: 'Chỗ này đã có công trình.' };
        if (world.ponds.some((pd) => tx === pd.x0 && ty === pd.y0)) return { ok: false, reason: 'Ô câu cá không đặt cầu được.' };
        continue;
      }
      const inPlot = !!CONTENT.building.buildables[what]?.inPlot;
      if (inPlot ? g === 'water' || g === 'bridge' || g === 'stone' : g !== 'grass' && g !== 'dirt') return { ok: false, reason: g === 'stone' ? 'Không xây lên đường.' : 'Chỗ này không xây được.' };
      if (world.blocked[ty][tx] && !occupiedBy.some((p) => p.id === what && tx >= p.x && tx < p.x + p.w)) return { ok: false, reason: 'Có vật cản.' };
      if (!inPlot && plotAt(v, tx, ty)) return { ok: false, reason: 'Không xây lên đất ruộng.' };
      if (world.npcs.some((n) => Math.round(n.x) === tx && Math.round(n.y) === ty)) return { ok: false, reason: 'Có người đứng đây.' };
      for (const r of CONTENT.residents) for (const [px, py] of Object.values(r.places)) if (px === tx && py === ty) return { ok: false, reason: 'Chỗ làm việc của cư dân.' };
    }
  }
  const problem = buildProblem(v, what, x, y, CONTENT, rot);
  return problem ? { ok: false, reason: problem } : { ok: true, reason: '' };
}
