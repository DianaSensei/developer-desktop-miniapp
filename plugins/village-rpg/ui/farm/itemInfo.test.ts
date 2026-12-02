import { describe, expect, it } from 'vitest';
import { CONTENT as C } from '../sim/content';
import { newVillage } from '../sim/village';
import { buildVillage } from '../game/world';
import { itemInfo } from './itemInfo';

describe('item cards', () => {
  const W = buildVillage();
  const v = newVillage(C, W.parcels, 7, 1_000, W.nodes);
  it('carry the item\'s own story when it has one', () => {
    expect(itemInfo(v, 'gear:lira_pin').memory).toMatch(/vết cháy/);
    expect(itemInfo(v, 'tool:seal_glove').memory).toBeTruthy();
  });
  it('have none otherwise', () => {
    expect(itemInfo(v, 'res:log').memory).toBeUndefined();
  });
});
