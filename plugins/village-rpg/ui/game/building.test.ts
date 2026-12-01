import { describe, expect, it } from 'vitest';
import { CONTENT } from '../sim/content';
import { act, newVillage, type VillageState } from '../sim/village';
import { applyWorldState, canBuildAt } from './building';
import { buildVillage, walkable } from './world';

const world = buildVillage();
const village = () => newVillage(CONTENT, world.parcels, 1, 0, world.nodes);

describe('paths and bridges', () => {
  it('a bridge goes on river water only and makes that tile walkable; demolishing blocks it again', () => {
    const v = village();
    // River tile at x=26 on a row with no plot: a bridge may go there, a path may not.
    expect(canBuildAt(world, v, 'bridge', 26, 3).ok).toBe(true);
    expect(canBuildAt(world, v, 'path_wood', 26, 3).ok).toBe(false);
    expect(canBuildAt(world, v, 'bridge', 20, 3).ok).toBe(false); // dry land
    expect(walkable(world, 26, 3)).toBe(false);
    v.structures.push({ id: 'b1', kind: 'bridge', x: 26, y: 3 });
    applyWorldState(world, v);
    expect(walkable(world, 26, 3)).toBe(true);
    v.structures.length = 0;
    applyWorldState(world, v);
    expect(walkable(world, 26, 3)).toBe(false);
  });

  it('paths go on free grass, stay walkable and carry a speed bonus; stone beats wood', () => {
    const v = village();
    let spot: { x: number; y: number } | null = null;
    for (let y = 1; y < world.height - 1 && !spot; y++) for (let x = 1; x < world.wildsX - 3 && !spot; x++) if (canBuildAt(world, v, 'path_stone', x, y).ok) spot = { x, y };
    expect(spot).toBeTruthy();
    v.structures.push({ id: 'p1', kind: 'path_stone', ...spot! });
    applyWorldState(world, v);
    expect(walkable(world, spot!.x, spot!.y)).toBe(true);
    const b = CONTENT.building.buildables;
    expect(b.path_stone.speed!).toBeGreaterThan(b.path_wood.speed!);
    expect(b.path_wood.speed!).toBeGreaterThan(1);
    v.structures.length = 0;
    applyWorldState(world, v);
  });

  it('burnt trees are ash nodes that give tro, and tro makes fertilizer', () => {
    expect(world.nodes.filter((n) => n.type === 'ash').length).toBeGreaterThanOrEqual(4);
    expect(CONTENT.goods.get('res:ash')).toBeTruthy();
    expect(CONTENT.recipes.some((r) => r.output === 'farm:fertilizer' && r.inputs['res:ash'])).toBe(true);
  });
});

describe('processing buildings', () => {
  const must = (s: VillageState, a: Parameters<typeof act>[1]): VillageState => {
    const r = act(s, a, CONTENT);
    if (!r.ok) throw new Error(r.reason);
    return r.state;
  };
  it('a sawmill becomes a workshop on every tile it covers, works recipes, and cannot be demolished mid-job', () => {
    let v = village();
    v.gold = 5000;
    v.items = { 'mat:plank': 50, 'mat:iron_bar': 10, 'res:log': 30 };
    let spot: { x: number; y: number } | null = null;
    for (let y = 1; y < world.height - 2 && !spot; y++) for (let x = 1; x < world.wildsX - 4 && !spot; x++) if (canBuildAt(world, v, 'sawmill', x, y).ok) spot = { x, y };
    expect(spot).toBeTruthy();
    v = must(v, { kind: 'build', what: 'sawmill', ...spot! });
    applyWorldState(world, v);
    const sz = CONTENT.building.buildables.sawmill;
    expect(world.stations.filter((s) => s.id === 'sawmill')).toHaveLength(sz.w * sz.h);
    expect(act(v, { kind: 'build', what: 'sawmill', x: spot!.x + 9, y: spot!.y }, CONTENT)).toMatchObject({ ok: false }); // one of each
    v = must(v, { kind: 'queue', station: 'sawmill', recipe: 'planks_bulk', qty: 2 });
    const id = v.structures.find((s) => s.kind === 'sawmill')!.id;
    expect(act(v, { kind: 'demolish', what: 'sawmill', id }, CONTENT)).toMatchObject({ ok: false });
    v.structures.length = 0;
    applyWorldState(world, v);
    expect(world.stations.some((s) => s.id === 'sawmill')).toBe(false);
  });

  it('the forge is a usable workshop from the start', () => {
    expect(world.stations.some((s) => s.id === 'forge')).toBe(true);
  });
});

describe('starting buildings', () => {
  it('a house can be pulled down for materials, frees its tiles, and the land can be built on', () => {
    const w = buildVillage();
    const house = w.props.find((p) => p.kind === 'house' && p.x === 3 && p.y === 2)!;
    expect(w.blocked[house.y + 1][house.x + 1]).toBe(true);
    let v = newVillage(CONTENT, w.parcels, 1, 0, w.nodes);
    const gold = v.gold;
    const r = act(v, { kind: 'demolish', what: 'house', id: 'prop:house@3,2' }, CONTENT);
    if (!r.ok) throw new Error(r.reason);
    v = r.state;
    expect(v.gold).toBeGreaterThan(gold);
    expect(v.removedProps).toContain('house@3,2');
    expect(act(v, { kind: 'demolish', what: 'house', id: 'prop:house@3,2' }, CONTENT)).toMatchObject({ ok: false }); // only once
    expect(act(v, { kind: 'demolish', what: 'fox', id: 'prop:fox@1,1' }, CONTENT)).toMatchObject({ ok: false }); // not a starting building
    applyWorldState(w, v);
    expect(house.hidden).toBe(true);
    expect(w.blocked[house.y + 1][house.x + 1]).toBe(false);
    v.gold = 5000;
    v.items = { 'mat:plank': 50 };
    expect(canBuildAt(w, v, 'sawmill', 3, 2).reason).not.toBe('Có vật cản.');
  });
});
