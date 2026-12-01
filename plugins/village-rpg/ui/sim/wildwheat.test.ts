import { describe, expect, it } from 'vitest';
import { CONTENT as C } from './content';
import { act, newVillage } from './village';
import { buildVillage } from '../game/world';

describe('wild wheat', () => {
  const W = buildVillage();
  const grain = W.nodes.filter((n) => n.type === 'grain');

  it('grows in the far fields in a sensible number', () => {
    expect(grain.length).toBeGreaterThan(50);
    expect(grain.length).toBeLessThan(900);
    expect(grain.every((n) => n.id.startsWith('wheat-'))).toBe(true);
  });

  it('can be gathered for wheat', () => {
    let s = newVillage(C, W.parcels, 7, 1_000, W.nodes);
    const r = act(s, { kind: 'gather', node: grain[0].id }, C);
    expect(r.ok).toBe(true);
    if (r.ok) s = r.state;
    expect(s.items['crop:wheat:0']).toBeGreaterThanOrEqual(1);
  });
});
