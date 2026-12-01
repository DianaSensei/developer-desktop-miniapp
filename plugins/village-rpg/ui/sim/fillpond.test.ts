import { describe, expect, it } from 'vitest';
import { CONTENT as C } from './content';
import { act, newVillage, type VillageState } from './village';
import { buildVillage, pondAt } from '../game/world';
import { applyWorldState } from '../game/building';
import { FILL_COST } from './building';

describe('filling in a natural pond', () => {
  const W = buildVillage();
  const fresh = (): VillageState => {
    const s = newVillage(C, W.parcels, 7, 1_000, W.nodes);
    s.gold = 1000;
    s.items['res:stone'] = 20;
    return s;
  };

  it('costs gold and stone, turns the pond into grass and removes its fish', () => {
    const pd = W.ponds[0];
    let s = fresh();
    expect(W.ground[pd.y0][pd.x0]).toBe('water');
    const r = act(s, { kind: 'fillPond', pond: pd.id }, C);
    expect(r.ok).toBe(true);
    if (r.ok) s = r.state;
    expect(s.gold).toBe(1000 - FILL_COST.gold);
    expect(s.items['res:stone']).toBe(20 - FILL_COST['res:stone']);
    expect(s.filledPonds).toContain(pd.id);
    applyWorldState(W, s);
    expect(pondAt(W, pd.x0, pd.y0)).toBeUndefined();
    expect(W.ground[pd.y0][pd.x0]).toBe('grass');
    expect(W.blocked[pd.y0][pd.x0]).toBe(false);
    expect(W.nodes.some((n) => n.id === pd.id)).toBe(false);
    expect((W.groundRev ?? 0)).toBeGreaterThan(0);
    // Not twice, and not without the means.
    expect(act(s, { kind: 'fillPond', pond: pd.id }, C).ok).toBe(false);
    expect(act({ ...fresh(), gold: 0 }, { kind: 'fillPond', pond: 'pond-2' }, C).ok).toBe(false);
    expect(act(fresh(), { kind: 'fillPond', pond: 'pond-d1' }, C).ok).toBe(false); // a dug pond is demolished
  });

  it('is refused while a net is hung there', () => {
    const s = fresh();
    s.autoFish = { pond: 'pond-3', basket: {}, progressMs: 0, catches: 0 };
    expect(act(s, { kind: 'fillPond', pond: 'pond-3' }, C).ok).toBe(false);
  });
});
