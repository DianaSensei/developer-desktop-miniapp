import { describe, expect, it } from 'vitest';
import { CONTENT } from '../sim/content';
import { newVillage } from '../sim/village';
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
