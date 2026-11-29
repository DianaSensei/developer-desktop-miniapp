import { describe, expect, it } from 'vitest';
import { screenToTile, tileToScreen } from './iso';
import { ITEM_DEFS } from './items';
import { adjacentWalkable, buildVillage, findPath, walkable } from './world';

describe('isometric projection', () => {
  it('screenToTile inverts tileToScreen', () => {
    for (const [x, y] of [[0, 0], [3, 7], [12.5, 4.25]]) {
      const s = tileToScreen(x, y);
      const t = screenToTile(s.x, s.y);
      expect(t.x).toBeCloseTo(x);
      expect(t.y).toBeCloseTo(y);
    }
  });
});

describe('village', () => {
  const world = buildVillage();

  it('has a walkable spawn, reachable loot and talkable NPCs', () => {
    expect(walkable(world, world.spawn.x, world.spawn.y)).toBe(true);
    for (const l of world.loot) {
      expect(ITEM_DEFS[l.defId], l.defId).toBeDefined();
      expect(findPath(world, world.spawn, l), `loot ${l.id}`).not.toBeNull();
    }
    for (const n of world.npcs) {
      const stand = adjacentWalkable(world, n, world.spawn);
      expect(stand, n.id).not.toBeNull();
      expect(findPath(world, world.spawn, stand!), n.id).not.toBeNull();
    }
  });

  it('paths never step on blocked tiles or cut blocked corners', () => {
    const target = world.loot.find((l) => l.id === 'l-vest')!;
    const path = findPath(world, world.spawn, target)!;
    let prev = world.spawn;
    for (const step of path) {
      expect(walkable(world, step.x, step.y)).toBe(true);
      const dx = step.x - prev.x;
      const dy = step.y - prev.y;
      expect(Math.max(Math.abs(dx), Math.abs(dy))).toBe(1);
      if (dx && dy) {
        expect(walkable(world, prev.x + dx, prev.y)).toBe(true);
        expect(walkable(world, prev.x, prev.y + dy)).toBe(true);
      }
      prev = step;
    }
    expect(prev).toEqual({ x: target.x, y: target.y });
  });

  it('returns null for a blocked destination', () => {
    const house = world.props.find((p) => p.kind === 'house')!;
    expect(findPath(world, world.spawn, { x: house.x, y: house.y })).toBeNull();
  });
});
