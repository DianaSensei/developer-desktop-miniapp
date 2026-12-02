import { describe, expect, it } from 'vitest';
import { screenToTile, tileToScreen } from './iso';
import { CONTENT } from '../sim/content';
import { placeAt, stepNpcs } from './npcMotion';
import { adjacentWalkable, buildVillage, findPath, lineClear, walkable } from './world';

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

  it('has a walkable spawn and reachable residents, workshops, beacon and board (wilds: once every gate is open)', () => {
    expect(walkable(world, world.spawn.x, world.spawn.y)).toBe(true);
    const village = [world.beacon, world.board, ...world.stations, ...world.nodes.filter((n) => n.x < world.wildsX)];
    for (const t of village) {
      const stand = adjacentWalkable(world, t, world.spawn);
      expect(stand, JSON.stringify(t)).not.toBeNull();
      expect(findPath(world, world.spawn, stand!)).not.toBeNull();
    }
    // Closed gates keep the wilds out of reach; open, everything there is reachable.
    const camp = { x: 34, y: 6 };
    expect(findPath(world, world.spawn, camp)).toBeNull();
    const open = { ...world, openStage: 2 };
    for (const t of [...world.nodes.filter((n) => n.x >= world.wildsX), camp, { x: 44, y: 12 }]) {
      const stand = walkable(open, t.x, t.y) ? t : adjacentWalkable(open, t, world.spawn);
      expect(stand, JSON.stringify(t)).not.toBeNull();
      expect(findPath(open, world.spawn, stand!), JSON.stringify(t)).not.toBeNull();
    }
    expect(world.beacon).toEqual({ x: CONTENT.beacon.spot[0], y: CONTENT.beacon.spot[1] });
  }, 40_000);

  it('every resident place is walkable and reachable from every other', () => {
    for (const r of CONTENT.residents) {
      expect(world.npcs.some((n) => n.id === r.id), r.id).toBe(true);
      const places = Object.values(r.places).map(([x, y]) => ({ x, y }));
      const open = { ...world, openStage: 9 }; // the far residents live beyond the gates
      for (const a of places) {
        expect(walkable(open, a.x, a.y), `${r.id} ${a.x},${a.y}`).toBe(true);
        for (const b of places) expect(findPath(open, a, b), `${r.id} ${a.x},${a.y} → ${b.x},${b.y}`).not.toBeNull();
      }
    }
  });

  it('residents follow their schedule and reach the place', () => {
    const w = buildVillage();
    const healer = CONTENT.residentById.get('healer')!;
    const hourMs = (h: number) => (h - CONTENT.rules.time.startHour) * (CONTENT.rules.time.dayRealMinutes * 60_000) / 24;
    stepNpcs(w, CONTENT, hourMs(8), { x: 0, y: 0 }, 0.016);
    const n = w.npcs.find((x) => x.id === 'healer')!;
    expect(placeAt(healer, 8)).toBe('work');
    expect([n.x, n.y]).toEqual(healer.places.work);
    expect(placeAt(healer, 23)).toBe('home');
    expect(placeAt(healer, 3)).toBe('home');
    for (let i = 0; i < 600; i++) stepNpcs(w, CONTENT, hourMs(12.5), { x: 0, y: 0 }, 0.05);
    expect([n.x, n.y]).toEqual(healer.places.market);
  });

  it('paths never step on blocked tiles or cut blocked corners', () => {
    const target = { x: 4, y: 21 }; // behind the green house: the path must go around it
    const path = findPath(world, world.spawn, target, 20000, false)!;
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
    expect(prev).toEqual(target);
  });

  it('smoothed paths cut corners but every leg is clear and the end is exact', () => {
    const target = { x: 4, y: 21 };
    const raw = findPath(world, world.spawn, target, 20000, false)!;
    const smooth = findPath(world, world.spawn, target)!;
    expect(smooth.length).toBeLessThan(raw.length);
    expect(smooth[smooth.length - 1]).toEqual(target);
    let prev: { x: number; y: number } = world.spawn;
    for (const p of smooth) {
      expect(lineClear(world, prev.x, prev.y, p.x, p.y)).toBe(true);
      prev = p;
    }
  });

  it('returns null for a blocked destination', () => {
    const house = world.props.find((p) => p.kind === 'house')!;
    expect(findPath(world, world.spawn, { x: house.x, y: house.y })).toBeNull();
  });
});

describe('cliffs', () => {
  it('stepped rock massifs block their tiles but never cover trails, ponds or landmarks', () => {
    const w = buildVillage();
    const cliffs = w.props.filter((p) => p.kind === 'cliff');
    expect(cliffs.length).toBeGreaterThanOrEqual(6);
    expect(Math.max(...cliffs.map((c) => c.tier ?? 1))).toBeGreaterThanOrEqual(3);
    for (const c of cliffs) {
      for (let y = c.y; y < c.y + c.h; y++) {
        for (let x = c.x; x < c.x + c.w; x++) {
          expect(w.blocked[y][x]).toBe(true);
          expect(w.ground[y][x]).not.toBe('water');
          expect(w.ground[y][x]).not.toBe('dirt'); // trails
        }
      }
    }
    for (const l of w.places) expect(cliffs.some((c) => l.x >= c.x - 1 && l.x <= c.x + c.w && l.y >= c.y - 1 && l.y <= c.y + c.h)).toBe(false);
  });
});

describe('the southern lands', () => {
  it('are three times the old area, joined to the village, and gated at the river', () => {
    const w = buildVillage();
    expect(w.width * w.height).toBeGreaterThanOrEqual(96 * 72 * 3);
    expect(w.regions.map((r) => r.id)).toEqual(expect.arrayContaining(['orchard', 'lakes', 'meadowfar', 'farmland', 'grove']));
    const farTree = w.nodes.find((n) => n.y > 150 && n.type === 'wood' && n.x > 28)!;
    expect(farTree).toBeTruthy();
    const open = { ...w, openStage: 1 };
    const stand = adjacentWalkable(open, farTree, w.spawn)!;
    expect(findPath(w, w.spawn, stand)).toBeNull(); // the bridge is shut at stage 0
    expect(findPath(open, w.spawn, stand)).not.toBeNull();
  });
});

describe('hills', () => {
  it('the ground rises smoothly on hills, is flat in the village, and picking still finds the tile under a point', async () => {
    const { elevationAt, slopeAlong } = await import('./terrain');
    const { setElevation, tileToScreen: t2s, screenToTile: s2t } = await import('./iso');
    expect(elevationAt(12, 14)).toBe(0); // village and fields stay flat
    expect(elevationAt(74, 6)).toBeGreaterThan(1); // top of a crag hill
    expect(elevationAt(74 + 11, 6)).toBeLessThan(0.3); // its foot (hills are wide now, and neighbours overlap)
    expect(slopeAlong(70, 6, 1, 0)).toBeGreaterThan(0); // walking towards the top climbs
    expect(slopeAlong(78, 6, 1, 0)).toBeLessThan(0);
    setElevation(elevationAt);
    try {
      for (const [x, y] of [[74, 6], [70, 5], [30, 135], [12, 14], [80, 140]] as const) {
        const s = t2s(x, y);
        const back = s2t(s.x, s.y);
        expect(Math.hypot(back.x - x, back.y - y)).toBeLessThan(0.05);
      }
    } finally {
      setElevation(null);
    }
  });
});

describe('residents the story brings later', () => {
  it('stay out of the world until their step, then walk in', async () => {
    const { stepNpcs, npcAtTile } = await import('./npcMotion');
    const { newVillage } = await import('../sim/village');
    const w = buildVillage();
    const s = newVillage(CONTENT, w.parcels, 7, 1_000, w.nodes);
    const isolde = w.npcs.find((n) => n.id === 'isolde')!;
    stepNpcs(w, CONTENT, 1_000, { x: 12, y: 14 }, 0.05, s);
    expect(isolde.hidden).toBe(true);
    expect(npcAtTile(w, { x: isolde.x, y: isolde.y })?.id).not.toBe('isolde');
    const ch = CONTENT.chapters.find((c) => c.id === 'lamp_night')!;
    s.story = { ...s.story, done: CONTENT.chapters.slice(0, CONTENT.chapters.indexOf(ch)).map((c) => c.id), cur: 'lamp_night', step: ch.steps.findIndex((x) => x.id === 'night'), chapter: CONTENT.chapters.indexOf(ch) };
    stepNpcs(w, CONTENT, 1_000, { x: 12, y: 14 }, 0.05, s);
    expect(isolde.hidden).toBe(false);
  });
});
