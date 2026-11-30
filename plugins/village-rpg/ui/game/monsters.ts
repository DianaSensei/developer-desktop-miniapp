/**
 * Monsters in the wilds: spawning, wandering, chasing and winding up attacks.
 * Client-side motion only; damage, rewards and health live in the engine
 * (sim/combat.ts), reached through the callbacks.
 *
 * A monster telegraphs each attack: it flashes red for `windup` seconds,
 * then hits if the player is still in range — stepping away dodges.
 */
import type { Vec2 } from '../data/model';
import type { MonsterDef } from '../sim/content';
import { walkable, type World } from './world';

export interface Monster {
  id: number;
  kind: string;
  zone: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  state: 'idle' | 'chase' | 'windup' | 'recover' | 'dead';
  /** Seconds left in the current state (windup, recover, dead) or until the next wander. */
  t: number;
  goal: Vec2 | null;
  facing: 1 | -1;
  /** Seconds of white flash after being hit. */
  hitT: number;
  phase: number;
  /** Seconds stunned (a skill): it does nothing. */
  stun: number;
  /** Burning: damage per second, seconds left. */
  burn: number;
  burnT: number;
}

export interface MonsterEnv {
  night: boolean;
  /** Whether this boss is around today. */
  bossAvailable(kind: string): boolean;
  /** The monster's swing landed on the player. */
  onHit(m: Monster): void;
  /** A burning monster died of its burns. */
  onBurnKill(m: Monster): void;
}

const RESPAWN_SECONDS = 25;

export class MonsterField {
  list: Monster[] = [];
  private nextId = 1;
  /** Per zone: seconds until it may spawn again. */
  private cooldown: number[];
  private alive: number[];

  constructor(
    private world: World,
    private defs: Record<string, MonsterDef>,
    private seed = Math.random,
  ) {
    this.cooldown = world.spawns.map(() => 0);
    this.alive = world.spawns.map(() => 0);
  }

  /** Monsters may roam only in the wilds, never across a closed gate or into the village. */
  private free(x: number, y: number): boolean {
    const tx = Math.round(x);
    const ty = Math.round(y);
    return tx >= this.world.wildsX && walkable(this.world, tx, ty);
  }

  private spawn(zone: number, player: Vec2): void {
    const z = this.world.spawns[zone];
    const def = this.defs[z.monster];
    for (let tries = 0; tries < 12; tries++) {
      const x = z.x0 + Math.floor(this.seed() * (z.x1 - z.x0 + 1));
      const y = z.y0 + Math.floor(this.seed() * (z.y1 - z.y0 + 1));
      if (!this.free(x, y) || Math.hypot(x - player.x, y - player.y) < 6) continue;
      this.list.push({ id: this.nextId++, kind: z.monster, zone, x, y, hp: def.hp, maxHp: def.hp, state: 'idle', t: 1 + this.seed() * 2, goal: null, facing: 1, hitT: 0, phase: this.seed() * 4, stun: 0, burn: 0, burnT: 0 });
      return;
    }
  }

  /** Slides toward (tx, ty) at `speed`, around blocked tiles. Returns the distance left. */
  private moveToward(m: Monster, tx: number, ty: number, speed: number, dt: number): number {
    const dx = tx - m.x;
    const dy = ty - m.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.05) return 0;
    const step = Math.min(d, speed * dt);
    const nx = m.x + (dx / d) * step;
    const ny = m.y + (dy / d) * step;
    if (this.free(nx, ny)) (m.x = nx), (m.y = ny);
    else if (this.free(nx, m.y)) m.x = nx;
    else if (this.free(m.x, ny)) m.y = ny;
    if (Math.abs(dx - dy) > 0.1) m.facing = dx - dy > 0 ? 1 : -1;
    m.phase = (m.phase + step * 3) % 4;
    return d - step;
  }

  update(dt: number, player: Vec2, env: MonsterEnv): void {
    // Spawning: each zone keeps up to `max` alive (night monsters only at night, bosses once a day).
    const aliveBy = this.alive;
    aliveBy.fill(0);
    for (const m of this.list) if (m.state !== 'dead') aliveBy[m.zone]++;
    this.world.spawns.forEach((z, i) => {
      const def = this.defs[z.monster];
      if (!def) return;
      this.cooldown[i] = Math.max(0, this.cooldown[i] - dt);
      const alive = aliveBy[i];
      const allowed = (!def.night || env.night) && (!def.boss || env.bossAvailable(z.monster)) && this.world.openStage >= this.zoneStage(z.x0);
      if (allowed && alive < z.max && this.cooldown[i] === 0) {
        this.spawn(i, player);
        this.cooldown[i] = def.boss ? 2 : RESPAWN_SECONDS / z.max;
      }
    });
    const inWilds = player.x >= this.world.wildsX - 0.5;
    for (const m of this.list) {
      const def = this.defs[m.kind];
      m.hitT = Math.max(0, m.hitT - dt);
      if (m.burnT > 0 && m.state !== 'dead') {
        m.burnT -= dt;
        m.hp -= m.burn * dt;
        if (m.hp <= 0) {
          m.state = 'dead';
          m.t = 0.6;
          this.cooldown[m.zone] = Math.max(this.cooldown[m.zone], def.boss ? 60 : RESPAWN_SECONDS);
          env.onBurnKill(m);
          continue;
        }
      }
      if (m.stun > 0) {
        m.stun -= dt;
        if (m.state === 'windup') m.state = 'chase';
        continue;
      }
      if (m.state === 'dead') {
        m.t -= dt;
        continue;
      }
      // Night monsters fade at dawn.
      if (def.night && !env.night) {
        m.state = 'dead';
        m.t = 0.6;
        continue;
      }
      const d = Math.hypot(player.x - m.x, player.y - m.y);
      m.phase = (m.phase + dt * 2.5) % 4;
      switch (m.state) {
        case 'idle': {
          if (inWilds && d < def.aggro) {
            m.state = 'chase';
            break;
          }
          m.t -= dt;
          if (m.goal) {
            if (this.moveToward(m, m.goal.x, m.goal.y, def.speed * 0.35, dt) < 0.1) m.goal = null;
          } else if (m.t <= 0) {
            const z = this.world.spawns[m.zone];
            const gx = Math.max(z.x0, Math.min(z.x1, m.x + (this.seed() - 0.5) * 4));
            const gy = Math.max(z.y0, Math.min(z.y1, m.y + (this.seed() - 0.5) * 4));
            m.goal = { x: gx, y: gy };
            m.t = 2 + this.seed() * 3;
          }
          break;
        }
        case 'chase': {
          if (!inWilds || d > def.aggro * 2) {
            m.state = 'idle';
            m.goal = null;
            break;
          }
          if (d <= def.range) {
            m.state = 'windup';
            m.t = def.windup;
            break;
          }
          this.moveToward(m, player.x, player.y, def.speed, dt);
          break;
        }
        case 'windup': {
          m.t -= dt;
          if (m.t <= 0) {
            if (d <= def.range + 0.35) env.onHit(m);
            m.state = 'recover';
            m.t = def.cooldown;
          }
          break;
        }
        case 'recover': {
          m.t -= dt;
          // Back off a little after a swing.
          if (d < def.range * 0.8) this.moveToward(m, m.x + (m.x - player.x), m.y + (m.y - player.y), def.speed * 0.4, dt);
          if (m.t <= 0) m.state = 'chase';
          break;
        }
      }
    }
    // Chasers do not stack on one tile: push overlapping ones apart.
    const L = this.list;
    for (let i = 0; i < L.length; i++) {
      const a = L[i];
      if (a.state === 'dead' || a.state === 'idle') continue;
      for (let j = i + 1; j < L.length; j++) {
        const b = L[j];
        if (b.state === 'dead') continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.0001 && d2 < 0.36) {
          const d = Math.sqrt(d2);
          const push = ((0.6 - d) / 2) * Math.min(1, dt * 8);
          const px = (dx / d) * push;
          const py = (dy / d) * push;
          if (this.free(b.x + px, b.y + py)) (b.x += px), (b.y += py);
          if (this.free(a.x - px, a.y - py)) (a.x -= px), (a.y -= py);
        }
      }
    }
    this.list = this.list.filter((m) => m.state !== 'dead' || m.t > 0);
  }

  /** The deep woods (behind the thorns) need the second beacon stage; the rest the first. */
  private zoneStage(x0: number): number {
    let stage = 0;
    for (const g of this.world.gates) if (x0 > g.x1) stage = Math.max(stage, g.stage);
    return stage;
  }

  /** The closest living monster within `range` of `p`, or null. */
  nearest(p: Vec2, range: number): Monster | null {
    let best: Monster | null = null;
    let bd = range;
    for (const m of this.list) {
      if (m.state === 'dead') continue;
      const d = Math.hypot(m.x - p.x, m.y - p.y);
      if (d <= bd) (best = m), (bd = d);
    }
    return best;
  }

  /** The monster drawn over tile `t` (generous, they are small and moving). */
  at(t: Vec2): Monster | null {
    return this.nearest(t, 0.9);
  }

  /** Applies a hit; returns true if it killed the monster. Knocks it back from `from`. */
  hit(m: Monster, dmg: number, from: Vec2): boolean {
    m.hp -= dmg;
    m.hitT = 0.18;
    const d = Math.hypot(m.x - from.x, m.y - from.y) || 1;
    const kx = m.x + ((m.x - from.x) / d) * 0.35;
    const ky = m.y + ((m.y - from.y) / d) * 0.35;
    if (this.free(kx, ky)) (m.x = kx), (m.y = ky);
    if (m.state === 'idle') m.state = 'chase';
    if (m.hp <= 0) {
      m.state = 'dead';
      m.t = 0.6;
      this.cooldown[m.zone] = Math.max(this.cooldown[m.zone], this.defs[m.kind].boss ? 60 : RESPAWN_SECONDS);
      return true;
    }
    return false;
  }

  /** All monsters go home (after the player faints). */
  calm(): void {
    for (const m of this.list) if (m.state !== 'dead') (m.state = 'idle'), (m.goal = null);
  }
}
