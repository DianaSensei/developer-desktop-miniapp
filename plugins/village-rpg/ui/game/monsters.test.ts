import { describe, expect, it } from 'vitest';
import { CONTENT } from '../sim/content';
import { MonsterField, type MonsterEnv } from './monsters';
import { buildVillage, walkable } from './world';

const world = buildVillage();
world.openStage = 3;
/** An open stretch of ground (x, y .. x+6) in the wilds, so tests do not depend on where trees happen to be. */
const open = (() => {
  for (let y = 4; y < 60; y++) for (let x = world.wildsX + 2; x < 60; x++) if (Array.from({ length: 9 }, (_, i) => walkable(world, x + i, y) && walkable(world, x + i, y + 1) && walkable(world, x + i, y - 1)).every(Boolean)) return { x: x + 1, y };
  throw new Error('no open ground');
})();
const P = { x: open.x - 1, y: open.y };
const env = (log: string[] = []): MonsterEnv => ({
  night: false,
  bossAvailable: () => true,
  onHit: (m, mult) => log.push(`hit:${m.kind}:${mult}`),
  onBurnKill: () => {},
  onEvent: (k) => log.push(k),
});
const field = () => new MonsterField(world, CONTENT.combat.monsters, CONTENT.combat.zones, () => 0.4);
const run = (f: MonsterField, e: MonsterEnv, seconds: number, player = P) => {
  for (let t = 0; t < seconds; t += 1 / 60) f.update(1 / 60, player, e);
};

describe('monster field', () => {
  it('a hit never pushes a monster back (no knockback)', () => {
    const f = field();
    const w = f.spawnAt('wolf', open.x, open.y)!;
    const b = f.spawnAt('crag_titan', open.x, open.y + 1)!;
    const x0 = w.x;
    const bx0 = b.x;
    f.hit(w, 5, { x: open.x - 1, y: open.y }, 4.5);
    f.hit(b, 5, { x: open.x - 1, y: open.y + 1 }, 4.5);
    const e = env();
    for (let i = 0; i < 90; i++) {
      // Hold them still so only a shove could move them.
      w.state = b.state = 'idle';
      w.t = b.t = 99;
      f.update(1 / 60, { x: 0, y: 0 }, e);
    }
    expect(Math.abs(w.x - x0)).toBeLessThan(0.01);
    expect(Math.abs(b.x - bx0)).toBeLessThan(0.01);
  });

  it('enough poise staggers a monster and interrupts its windup', () => {
    const f = field();
    const w = f.spawnAt('wolf', 36, 20)!;
    w.state = 'windup';
    w.atk = CONTENT.combat.monsters.wolf.attacks[0];
    w.wt = w.t = 1;
    f.hit(w, 1, P, 10);
    expect(w.state).toBe('stagger');
    expect(w.atk).toBeNull();
  });

  it('a boss winding up an attack is not interrupted by a light hit', () => {
    const f = field();
    const b = f.spawnAt('crag_titan', 40, 24)!;
    b.state = 'windup';
    b.atk = CONTENT.combat.monsters.crag_titan.attacks[0];
    b.wt = b.t = 1;
    f.hit(b, 1, P, 10);
    expect(b.state).toBe('windup');
  });

  it('uses several different attacks over a fight', () => {
    const f = field();
    let n = 0;
    const rng = () => ((n = (n * 9301 + 49297) % 233280) / 233280);
    const g = new MonsterField(world, CONTENT.combat.monsters, CONTENT.combat.zones, rng);
    const m = g.spawnAt('ember_eater', 40, 22)!;
    const used = new Set<string>();
    const e = env();
    for (let t = 0; t < 120; t += 1 / 30) {
      g.update(1 / 30, { x: 40 + 2.5 + Math.sin(t) * 1.5, y: 22 + Math.cos(t) * 1.5 }, e);
      if (m.atk) used.add(m.atk.id);
    }
    expect(used.size).toBeGreaterThanOrEqual(3);
  });

  it('a bog matron summons minions that vanish with her', () => {
    const f = field();
    const m = f.spawnAt('bog_matron', open.x + 3, open.y)!;
    const a = CONTENT.combat.monsters.bog_matron.attacks.find((x) => x.type === 'summon')!;
    m.state = 'windup';
    m.atk = a;
    m.wt = m.t = 0.05;
    run(f, env(), 0.2, { x: open.x + 3, y: open.y + 3 });
    const minions = f.list.filter((x) => x.owner === m.id);
    expect(minions.length).toBeGreaterThan(0);
    f.hit(m, 99999, P, 1);
    run(f, env(), 0.2, { x: open.x + 3, y: open.y + 3 });
    expect(f.list.filter((x) => x.owner === m.id && x.state !== 'dead')).toHaveLength(0);
  });

  it('bosses enrage once below their threshold', () => {
    const f = field();
    const b = f.spawnAt('alpha_wolf', 40, 24)!;
    const log: string[] = [];
    f.hit(b, b.maxHp * 0.6, P, 1, { env: env(log) });
    expect(b.enraged).toBe(true);
    expect(log).toContain('enrage');
  });

  it('a charge hits whoever stands on its line', () => {
    const f = field();
    const log: string[] = [];
    const m = f.spawnAt('frost_wolf', 40, 22)!;
    const a = CONTENT.combat.monsters.frost_wolf.attacks.find((x) => x.type === 'charge')!;
    m.state = 'windup';
    m.atk = a;
    m.wt = m.t = 0.05;
    m.ax = 44;
    m.ay = 22;
    run(f, env(log), 1, { x: 42, y: 22 });
    expect(log.some((l) => l.startsWith('hit:frost_wolf'))).toBe(true);
  });

  it('monsters do not pile onto one spot', () => {
    const f = field();
    const ms = [0, 1, 2, 3].map(() => f.spawnAt('wolf', 40, 22)!);
    ms.forEach((m, i) => (m.x += i * 0.02));
    run(f, env(), 1.5, { x: 50, y: 22 });
    for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) expect(Math.hypot(ms[i].x - ms[j].x, ms[i].y - ms[j].y)).toBeGreaterThan(0.3);
  });
});
