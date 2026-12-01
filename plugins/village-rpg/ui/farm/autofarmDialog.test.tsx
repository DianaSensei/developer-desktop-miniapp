// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { CONTENT as C } from '../sim/content';
import { newVillage } from '../sim/village';
import { buildVillage } from '../game/world';
import { AutoFarmDialog } from './FarmHud';

describe('AutoFarmDialog', () => {
  it('renders the switch, the seed list and the loaders for a machine on a plot', () => {
    const W = buildVillage();
    const v = newVillage(C, W.parcels, 7, 1_000, W.nodes);
    const plot = v.plots.find((p) => p.tenure !== 'none')!;
    v.structures.push({ id: 'm1', kind: 'harvester', x: plot.x0, y: plot.y0 });
    v.autoFarm = { m1: { on: true, seed: 'turnip', seeds: 3, fert: 1, ms: 0 } };
    const html = renderToString(createElement(AutoFarmDialog, { v, id: 'm1', onAct: () => {}, onClose: () => {} }));
    expect(html).toContain('ĐANG BẬT');
    expect(html).toContain('Hạt giống');
    expect(html).toContain('Phân bón');
    expect(html).toContain('Đang chạy');
  });
});
