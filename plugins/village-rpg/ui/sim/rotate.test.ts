import { describe, expect, it } from 'vitest';
import { CONTENT as C } from './content';
import { act, newVillage, type VillageState } from './village';
import { buildVillage } from '../game/world';
import { applyWorldState, canBuildAt } from '../game/building';

describe('turning a building a quarter', () => {
  const W = buildVillage();
  const fresh = (): VillageState => {
    const s = newVillage(C, W.parcels, 7, 1_000, W.nodes);
    s.gold = 9000;
    s.items['mat:plank'] = 60;
    s.items['mat:fence'] = 30;
    s.items['res:stone'] = 30;
    for (const [k, n] of Object.entries(C.building.buildables.sawmill.cost)) if (k !== 'gold') s.items[k] = n * 3;
    return s;
  };
  const spot = (() => {
    const v = fresh();
    for (let y = 3; y < 40; y++) for (let x = 3; x < 22; x++) if (canBuildAt(W, v, 'sawmill', x, y).ok && canBuildAt(W, v, 'sawmill', x, y, true).ok) return { x, y };
    throw new Error('no room');
  })();

  it('swaps width and height, in the check, the saved structure and the map', () => {
    const b = C.building.buildables.sawmill;
    expect(b.w).not.toBe(b.h);
    let s = fresh();
    const r = act(s, { kind: 'build', what: 'sawmill', x: spot.x, y: spot.y, rot: true }, C);
    expect(r.ok).toBe(true);
    if (r.ok) s = r.state;
    expect(s.structures[0].r).toBe(true);
    applyWorldState(W, s);
    const p = W.structures[0];
    expect([p.w, p.h]).toEqual([b.h, b.w]);
    // The turned footprint blocks its tiles; the unturned corner beyond it stays free.
    expect(W.blocked[spot.y + b.w - 1][spot.x + b.h - 1]).toBe(true);
    // Square buildings ignore the turn.
    const q = act(fresh(), { kind: 'build', what: 'bench', x: spot.x, y: spot.y, rot: true }, C);
    expect(q.ok && q.state.structures[0].r).toBeFalsy();
  });
});
