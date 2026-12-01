import { describe, expect, it } from 'vitest';
import { CONTENT as C } from './content';
import { pondRegion } from './fishing';
import { buildVillage } from '../game/world';

const W = buildVillage();
const pondIds = W.nodes.filter((n) => n.type === 'pond').map((n) => n.id);

describe('fishing content', () => {
  it('every species lives in a region that has a pond, in some season', () => {
    const regions = new Set(pondIds.map((p) => pondRegion(C, p)));
    for (const f of C.fishing.species) {
      expect(f.seasons.length, f.item).toBeGreaterThan(0);
      if (f.regions) expect(f.regions.some((r) => regions.has(r)), `${f.item} lives only in ${f.regions.join(',')}`).toBe(true);
    }
  });

  it('every pond has species for it, and one a level-2 angler can catch', () => {
    for (const p of pondIds) {
      const here = C.fishing.species.filter((f) => !f.regions || f.regions.includes(pondRegion(C, p)));
      expect(here.length, `${p} (${pondRegion(C, p)}) has no species`).toBeGreaterThan(0);
      expect(here.some((f) => f.minLevel <= 2), `${p} has nothing for level 2`).toBe(true);
    }
  });

  it('every species is a sellable good', () => {
    for (const f of C.fishing.species) expect(C.goods.get(f.item)?.sellPrice, f.item).toBeGreaterThan(0);
  });
});
