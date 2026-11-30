import { describe, expect, it } from 'vitest';
import { ParticlePool, PType } from './particles';
import { initialQuality, qualityScales, stepQuality, type QualityState } from './quality';

const LEVELS = 4;

function run(q: QualityState, seconds: number, workMs: number, intervalMs: number): QualityState {
  for (let t = 0; t < seconds * 1000; t += intervalMs) q = stepQuality(q, workMs, intervalMs, LEVELS);
  return q;
}

describe('adaptive quality', () => {
  it('lists scales from sharpest to cheapest, capped at 2x', () => {
    expect(qualityScales(3)).toEqual([2, 1.5, 1, 0.75]);
    expect(qualityScales(1)).toEqual([1, 0.75]);
  });

  it('by default ignores dropped frames when our own work is cheap (0.2 ms at 30-60 fps stays sharp)', () => {
    expect(run(initialQuality(), 20, 0.2, 25).level).toBe(0);
    expect(run(initialQuality(), 20, 0.2, 40).level).toBe(0);
  });

  it('stays at full resolution when frames are cheap', () => {
    expect(run(initialQuality(true), 10, 1, 16.7).level).toBe(0);
  });

  it('steps down when our own work is over budget, and keeps the step', () => {
    const q = run(initialQuality(true), 3, 14, 16.7);
    expect(q.level).toBeGreaterThan(0);
    expect(q.probe).toBeNull(); // work-time downgrades are not second-guessed
  });

  it('steps down on dropped frames and keeps it if frames got faster', () => {
    let q = run(initialQuality(true), 1, 2, 25); // missing vsyncs
    expect(q.level).toBe(1);
    q = run(q, 3, 2, 16.7); // lower resolution fixed it
    expect(q.level).toBe(1);
    expect(q.intervalUseless).toBe(false);
  });

  it('undoes a frame-drop downgrade that did not help, then ignores intervals', () => {
    let q = run(initialQuality(true), 1, 2, 25);
    expect(q.level).toBe(1);
    q = run(q, 3, 2, 25); // still slow: the bottleneck is not our pixels
    expect(q.level).toBe(0);
    expect(q.intervalUseless).toBe(true);
    q = run(q, 5, 2, 25);
    expect(q.level).toBe(0); // no more sharpness traded for nothing
  });

  it('reacts within about a second when frames are badly late (a slow machine at 10 fps)', () => {
    let q = initialQuality(true);
    let t = 0;
    while (q.level === 0 && t < 5000) {
      q = stepQuality(q, 2, 100, LEVELS);
      t += 100;
    }
    expect(q.level).toBe(1);
    expect(t).toBeLessThanOrEqual(1000);
  });

  it('climbs back up after a sustained quiet period', () => {
    let q = run(initialQuality(true), 3, 14, 16.7);
    const low = q.level;
    q = run(q, 40, 1, 16.7);
    expect(q.level).toBeLessThan(low);
  });
});

describe('ParticlePool', () => {
  it('expires particles with swap-remove and never exceeds capacity', () => {
    const p = new ParticlePool(5);
    for (let i = 0; i < 8; i++) p.spawn(PType.Spark, i, 0, 0, 0, 0, 0, i < 3 ? 0.1 : 1, 1);
    expect(p.count).toBe(5);
    p.update(0.2, 0);
    expect(p.count).toBe(2); // the three short-lived ones are gone
    expect([...p.x.slice(0, p.count)].sort()).toEqual([3, 4]);
  });

  it('sparks bounce on the ground instead of falling through', () => {
    const p = new ParticlePool(1);
    p.spawn(PType.Spark, 0, 0, 1, 0, 0, -100, 5, 1);
    for (let i = 0; i < 30; i++) p.update(1 / 60, i / 60);
    expect(p.z[0]).toBeGreaterThanOrEqual(0);
  });

  it('fades smoke in and out', () => {
    const p = new ParticlePool(1);
    p.spawn(PType.Smoke, 0, 0, 0, 0, 0, 0, 1, 1);
    const start = p.alpha(0);
    p.update(0.5, 0);
    const mid = p.alpha(0);
    expect(mid).toBeGreaterThan(start);
  });
});
