import { describe, expect, it } from 'vitest';
import { CONTENT as C } from './content';
import { act, newVillage, type VillageState } from './village';
import { buildVillage, pondAt } from '../game/world';
import { applyWorldState, canBuildAt } from '../game/building';
import { dugPondId } from './building';

describe('dug ponds', () => {
  const W = buildVillage();
  const fresh = (): VillageState => {
    const s = newVillage(C, W.parcels, 7, 1_000, W.nodes);
    s.gold = 5000;
    s.items['res:stone'] = 50;
    s.items['mat:plank'] = 20;
    return s;
  };
  const must = (s: VillageState, a: Parameters<typeof act>[1]) => {
    const r = act(s, a, C);
    if (!r.ok) throw new Error(r.reason);
    return r.state;
  };
  // A free grass spot for a 3x2 pond.
  const spot = (() => {
    const v = fresh();
    for (let y = 3; y < 40; y++) for (let x = 3; x < 25; x++) if (canBuildAt(W, v, 'pond', x, y).ok) return { x, y };
    throw new Error('no room');
  })();

  it('digging makes a pond you can fish, filling it takes it away', () => {
    let s = fresh();
    const gold = s.gold;
    s = must(s, { kind: 'build', what: 'pond', x: spot.x, y: spot.y });
    expect(s.gold).toBe(gold - C.building.buildables.pond.cost.gold);
    applyWorldState(W, s);
    const id = dugPondId(s.structures[0].id);
    expect(pondAt(W, spot.x + 1, spot.y)?.id).toBe(id);
    expect(W.nodes.some((n) => n.id === id && n.type === 'pond')).toBe(true);
    expect(W.blocked[spot.y][spot.x]).toBe(true);
    // Fishing works there (a fish bites at some hour: try the whole day).
    let caught = false;
    for (let h = 0; h < 24 && !caught; h++) {
      const t = { ...s, gameMs: s.gameMs + h * 3_600_000 };
      const r = act(t, { kind: 'fish', pond: id }, C);
      if (r.ok) caught = Object.keys(r.state.items).some((k) => k.startsWith('fish:'));
    }
    expect(caught).toBe(true);
    // Fill it.
    s = must(s, { kind: 'demolish', what: 'pond', id: s.structures[0].id });
    applyWorldState(W, s);
    expect(pondAt(W, spot.x + 1, spot.y)).toBeUndefined();
    expect(W.blocked[spot.y][spot.x]).toBe(false);
    expect(s.gold).toBeGreaterThan(gold - C.building.buildables.pond.cost.gold);
  });

  it('a hung net stops you filling the pond', () => {
    let s = fresh();
    s = must(s, { kind: 'build', what: 'pond', x: spot.x, y: spot.y });
    const id = dugPondId(s.structures[0].id);
    s = must(s, { kind: 'autoFishStart', pond: id });
    expect(act(s, { kind: 'demolish', what: 'pond', id: s.structures[0].id }, C).ok).toBe(false);
    s = must(s, { kind: 'autoFishStop' });
    expect(act(s, { kind: 'demolish', what: 'pond', id: s.structures[0].id }, C).ok).toBe(true);
  });
});
