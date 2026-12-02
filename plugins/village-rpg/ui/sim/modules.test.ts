import { describe, expect, it } from 'vitest';
import { CONTENT as C } from './content';
import { act, advance, newVillage, parseVillage, type VillageState } from './village';
import { STEP_MS, autoFarmAct } from './autofarm';
import { buildVillage } from '../game/world';

const W = buildVillage();
const fresh = (): VillageState => newVillage(C, W.parcels, 11, 1_000, W.nodes);
const must = (s: VillageState, a: Parameters<typeof act>[1]) => {
  const r = act(s, a, C);
  if (!r.ok) throw new Error(r.reason);
  return r.state;
};
const plain = (s: VillageState) => JSON.parse(JSON.stringify(s));

describe('loading a save when content has changed', () => {
  it('drops gear, crops, recipes and structures that no longer exist instead of refusing the save', () => {
    const s = plain(fresh());
    s.combat.equip.weapon = 'gear:gone_sword';
    s.plots[0].tiles[0] = { soil: 'tilled', watered: false, crop: { id: 'gone_crop', growth: 0.5, regrowing: false } };
    s.stations[[...C.stations.keys()][0]].queue.push({ recipe: 'gone_recipe', leftMs: 10 });
    s.structures.push({ id: 'x1', kind: 'gone_building', x: 1, y: 1 });
    const out = parseVillage(s, C);
    expect(out.combat.equip.weapon).toBeNull();
    expect(out.plots[0].tiles[0].crop).toBeNull();
    expect(out.stations[[...C.stations.keys()][0]].queue).toHaveLength(0);
    expect(out.structures).toHaveLength(0);
  });
  it('still rejects data that is plainly broken', () => {
    const s = plain(fresh());
    s.gold = -5;
    expect(() => parseVillage(s, C)).toThrow();
  });
});

describe('auto-farm machine', () => {
  const setup = () => {
    let s = fresh();
    const plot = s.plots.find((p) => p.tenure !== 'none')!;
    s.structures.push({ id: 'm1', kind: 'harvester', x: plot.x0, y: plot.y0 });
    s.items['seed:turnip'] = 5;
    s = { ...s };
    const f = (a: Parameters<typeof autoFarmAct>[1]) => {
      s = { ...s, items: { ...s.items } };
      return autoFarmAct(s, a, C);
    };
    return { get: () => s, set: (n: VillageState) => (s = n), f };
  };
  it('refuses to start without a crop or seeds, then tills and plants one tile per step', () => {
    const m = setup();
    expect(m.f({ kind: 'autoPower', id: 'm1', on: true })).toMatch(/hạt/i);
    expect(m.f({ kind: 'autoSeed', id: 'm1', crop: 'turnip' })).toBeNull();
    expect(m.f({ kind: 'autoLoad', id: 'm1', what: 'seed', qty: 3 })).toBeNull();
    expect(m.get().items['seed:turnip']).toBe(2);
    expect(m.f({ kind: 'autoPower', id: 'm1', on: true })).toBeNull();
    const r = advance(m.get(), STEP_MS * 2, C);
    const planted = r.state.plots.flatMap((p) => p.tiles).filter((t) => t.crop).length;
    expect(planted).toBe(2);
    expect(r.state.autoFarm!.m1.seeds).toBe(1);
  });
  it('gives the seeds back when you switch crops or take them out', () => {
    const m = setup();
    m.f({ kind: 'autoSeed', id: 'm1', crop: 'turnip' });
    m.f({ kind: 'autoLoad', id: 'm1', what: 'seed', qty: 4 });
    m.f({ kind: 'autoLoad', id: 'm1', what: 'seed', qty: -1 });
    expect(m.get().items['seed:turnip']).toBe(2);
    m.f({ kind: 'autoSeed', id: 'm1', crop: null });
    expect(m.get().items['seed:turnip']).toBe(5);
  });
});

describe('residents', () => {
  it('talking raises friendship once a day, and a second chat the same day gives nothing more', () => {
    const s0 = fresh();
    const id = C.residents[0].id;
    const s1 = must(s0, { kind: 'talk', npc: id });
    expect(s1.npcs[id].points).toBeGreaterThan(s0.npcs[id].points);
    const r = act(s1, { kind: 'talk', npc: id }, C);
    const after = r.ok ? r.state.npcs[id].points : s1.npcs[id].points;
    expect(after).toBe(s1.npcs[id].points);
  });
  it('a gift costs the item and a loved one is worth more than an ordinary one', () => {
    const s0 = fresh();
    const r = C.residents[0];
    const loved = r.loves[0];
    s0.items[loved] = 1;
    s0.items['res:log'] = 1;
    const a = must(s0, { kind: 'gift', npc: r.id, key: loved });
    expect(a.items[loved] ?? 0).toBe(0);
    const b = must(fresh() && { ...s0, items: { ...s0.items } }, { kind: 'gift', npc: r.id, key: 'res:log' });
    expect(a.npcs[r.id].points - s0.npcs[r.id].points).toBeGreaterThan(b.npcs[r.id].points - s0.npcs[r.id].points);
  });
});

describe('story', () => {
  it('a visit step completes when you visit the place, and the story moves on', () => {
    let ci = -1;
    let si = -1;
    C.chapters.forEach((c, i) => c.steps.forEach((st, j) => {
      if (ci < 0 && st.check.visit) [ci, si] = [i, j];
    }));
    expect(ci).toBeGreaterThanOrEqual(0);
    const s = fresh();
    s.story = { ...s.story, chapter: ci, step: si, count: 0 };
    const place = C.chapters[ci].steps[si].check.visit!;
    const r = act(s, { kind: 'visit', place }, C);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.state.story.chapter * 1000 + r.state.story.step).toBeGreaterThan(ci * 1000 + si);
  });
});
