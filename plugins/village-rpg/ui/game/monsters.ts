/**
 * Monsters in the wilds: spawning, wandering, chasing and winding up attacks.
 * Client-side motion only; damage, rewards and health live in the engine
 * (sim/combat.ts), reached through the callbacks.
 *
 * A monster telegraphs each attack: it flashes red for `windup` seconds,
 * then hits if the player is still in range — stepping away dodges.
 */
import type { Vec2 } from '../data/model';
import type { MonsterDef, SpawnZoneDef } from '../sim/content';
import { walkable, type World } from './world';

export interface Monster {
  id: number;
  kind: string;
  zone: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  state: 'idle' | 'chase' | 'windup' | 'pounce' | 'recover' | 'dead';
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
  /** Knockback velocity (tiles/s), decaying. */
  kx: number;
  ky: number;
  /** Circles the player to one side (+1 / -1) while closing in. */
  strafe: 1 | -1;
  /** Aim of the current windup (where a leap or a bolt goes). */
  ax: number;
  ay: number;
}

/** A bolt in flight. */
export interface Bolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  from: Monster;
}

export interface MonsterEnv {
  night: boolean;
  /** Whether this boss is around today. */
  bossAvailable(kind: string): boolean;
  /** The monster's swing landed on the player. */
  onHit(m: Monster): void;
  /** A burning monster died of its burns. */
  onBurnKill(m: Monster): void;
  /** A monster launched a bolt (for a sound / flash). */
  onFire?(m: Monster): void;
}

const ACTIVE_RANGE = 45;
const FORGET_RANGE = 70;

export class MonsterField {
  list: Monster[] = [];
  bolts: Bolt[] = [];
  private nextId = 1;
  /** Per zone: seconds until it may spawn again. */
  private cooldown: number[];
  private alive: number[];

  constructor(
    private world: World,
    private defs: Record<string, MonsterDef>,
    private zones: SpawnZoneDef[],
    private seed = Math.random,
  ) {
    this.cooldown = zones.map(() => 0);
    this.alive = zones.map(() => 0);
  }

  /** Monsters may roam only in the wilds, never across a closed gate or into the village. */
  private free(x: number, y: number): boolean {
    const tx = Math.round(x);
    const ty = Math.round(y);
    return tx >= this.world.wildsX && walkable(this.world, tx, ty);
  }

  /** Puts a monster of `kind` at a spot (for testing and scripted fights). */
  spawnAt(kind: string, x: number, y: number): Monster | null {
    const def = this.defs[kind];
    const zone = this.zones.findIndex((z) => z.monster === kind);
    if (!def) return null;
    const m: Monster = { id: this.nextId++, kind, zone: Math.max(0, zone), x, y, hp: def.hp, maxHp: def.hp, state: 'chase', t: 0, goal: null, facing: 1, hitT: 0, phase: 0, stun: 0, burn: 0, burnT: 0, kx: 0, ky: 0, strafe: 1, ax: 0, ay: 0 };
    this.list.push(m);
    return m;
  }

  private spawn(zone: number, player: Vec2): void {
    const z = this.zones[zone];
    const [zx0, zy0, zx1, zy1] = z.area;
    const def = this.defs[z.monster];
    for (let tries = 0; tries < 12; tries++) {
      const x = zx0 + Math.floor(this.seed() * (zx1 - zx0 + 1));
      const y = zy0 + Math.floor(this.seed() * (zy1 - zy0 + 1));
      if (!this.free(x, y) || Math.hypot(x - player.x, y - player.y) < 6) continue;
      this.list.push({ id: this.nextId++, kind: z.monster, zone, x, y, hp: def.hp, maxHp: def.hp, state: 'idle', t: 1 + this.seed() * 2, goal: null, facing: 1, hitT: 0, phase: this.seed() * 4, stun: 0, burn: 0, burnT: 0, kx: 0, ky: 0, strafe: this.seed() < 0.5 ? 1 : -1, ax: 0, ay: 0 });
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
    /** Zones only run when the player is near; far monsters are forgotten. */
    const near = (a: [number, number, number, number], r: number) => Math.max(a[0] - player.x, 0, player.x - a[2]) ** 2 + Math.max(a[1] - player.y, 0, player.y - a[3]) ** 2 < r * r;
    const aliveBy = this.alive;
    aliveBy.fill(0);
    for (const m of this.list) if (m.state !== 'dead') aliveBy[m.zone]++;
    this.zones.forEach((z, i) => {
      const def = this.defs[z.monster];
      if (!def) return;
      this.cooldown[i] = Math.max(0, this.cooldown[i] - dt);
      const alive = aliveBy[i];
      const allowed = (!def.night || env.night) && (!def.boss || env.bossAvailable(z.monster)) && this.world.openStage >= z.stage;
      if (allowed && alive < z.max && this.cooldown[i] === 0 && near(z.area, ACTIVE_RANGE)) {
        this.spawn(i, player);
        this.cooldown[i] = z.every;
      }
    });
    const inWilds = player.x >= this.world.wildsX - 0.5;
    for (const m of this.list) {
      const def = this.defs[m.kind];
      m.hitT = Math.max(0, m.hitT - dt);
      if (m.kx || m.ky) {
        const nx = m.x + m.kx * dt;
        const ny = m.y + m.ky * dt;
        if (this.free(nx, ny)) (m.x = nx), (m.y = ny);
        else if (this.free(nx, m.y)) m.x = nx;
        else if (this.free(m.x, ny)) m.y = ny;
        const decay = m.state === 'pounce' ? 1 : Math.exp(-dt * 9);
        m.kx *= decay;
        m.ky *= decay;
        if (Math.abs(m.kx) + Math.abs(m.ky) < 0.05) m.kx = m.ky = 0;
      }
      if (m.burnT > 0 && m.state !== 'dead') {
        m.burnT -= dt;
        m.hp -= m.burn * dt;
        if (m.hp <= 0) {
          m.state = 'dead';
          m.t = 0.6;
          this.cooldown[m.zone] = Math.max(this.cooldown[m.zone], this.zones[m.zone].every * (def.boss ? 30 : 1.5));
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
            const [ax0, ay0, ax1, ay1] = this.zones[m.zone].area;
            const gx = Math.max(ax0, Math.min(ax1, m.x + (this.seed() - 0.5) * 4));
            const gy = Math.max(ay0, Math.min(ay1, m.y + (this.seed() - 0.5) * 4));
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
          const reach = def.aoe ? Math.min(def.aoe, def.range + 0.4) : def.range;
          if (def.ranged && d <= def.ranged.range && d > def.range + 1) {
            // Stops at range and takes aim; the bolt flies to where the player stood.
            m.state = 'windup';
            m.t = def.windup;
            m.ax = player.x;
            m.ay = player.y;
            break;
          }
          if (d <= reach || (def.pounce && d <= def.pounce + def.range && d > def.range + 0.8 && m.t <= 0)) {
            m.state = 'windup';
            m.t = def.windup;
            m.ax = player.x;
            m.ay = player.y;
            break;
          }
          m.t -= dt;
          // Close in, circling a little once near so the blow does not come straight down the line.
          if (d < def.range + 2.2 && d > def.range + 0.3) {
            const px = -(player.y - m.y) / (d || 1);
            const py = (player.x - m.x) / (d || 1);
            this.moveToward(m, m.x + px * m.strafe * 2 + (player.x - m.x) * 0.5, m.y + py * m.strafe * 2 + (player.y - m.y) * 0.5, def.speed * 0.85, dt);
          } else this.moveToward(m, player.x, player.y, def.speed, dt);
          break;
        }
        case 'windup': {
          m.t -= dt;
          if (m.t <= 0) {
            if (def.ranged && d > def.range + 1) {
              const dx = m.ax - m.x;
              const dy = m.ay - m.y;
              const l = Math.hypot(dx, dy) || 1;
              this.bolts.push({ x: m.x, y: m.y, vx: (dx / l) * def.ranged.speed, vy: (dy / l) * def.ranged.speed, life: 1.6, from: m });
              env.onFire?.(m);
              m.state = 'recover';
              m.t = def.cooldown;
            } else if (def.pounce && d > def.range + 0.6) {
              // The leap: a short fast dash at where the player was, then the blow.
              const dx = m.ax - m.x;
              const dy = m.ay - m.y;
              const l = Math.hypot(dx, dy) || 1;
              const go = Math.min(def.pounce, l);
              m.kx = (dx / l) * (go / 0.14);
              m.ky = (dy / l) * (go / 0.14);
              m.state = 'pounce';
              m.t = 0.16;
            } else {
              if (d <= (def.aoe ?? def.range) + 0.35) env.onHit(m);
              m.state = 'recover';
              m.t = def.cooldown;
            }
          }
          break;
        }
        case 'pounce': {
          m.t -= dt;
          if (m.t <= 0) {
            if (d <= def.range + 0.45) env.onHit(m);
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
    // Bolts fly straight, hit the player once, and die on walls.
    for (const b of this.bolts) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (!walkable(this.world, Math.round(b.x), Math.round(b.y))) b.life = 0;
      else if (Math.hypot(b.x - player.x, b.y - player.y) < 0.6) {
        env.onHit(b.from);
        b.life = 0;
      }
    }
    this.bolts = this.bolts.filter((b) => b.life > 0);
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
    this.list = this.list.filter((m) => (m.state !== 'dead' || m.t > 0) && (Math.abs(m.x - player.x) < FORGET_RANGE && Math.abs(m.y - player.y) < FORGET_RANGE));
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
  hit(m: Monster, dmg: number, from: Vec2, force = 4.5): boolean {
    m.hp -= dmg;
    m.hitT = 0.2;
    const d = Math.hypot(m.x - from.x, m.y - from.y) || 1;
    // Bosses barely budge; a heavier blow pushes further.
    const f = this.defs[m.kind].boss ? force * 0.2 : force;
    m.kx = ((m.x - from.x) / d) * f;
    m.ky = ((m.y - from.y) / d) * f;
    if (m.state === 'windup' && !this.defs[m.kind].boss && force > 5) m.state = 'chase'; // a heavy blow breaks the wind-up
    if (m.state === 'idle') m.state = 'chase';
    if (m.hp <= 0) {
      m.state = 'dead';
      m.t = 0.6;
      this.cooldown[m.zone] = Math.max(this.cooldown[m.zone], this.zones[m.zone].every * (this.defs[m.kind].boss ? 30 : 1.5));
      return true;
    }
    return false;
  }

  /** All monsters go home (after the player faints). */
  calm(): void {
    for (const m of this.list) if (m.state !== 'dead') (m.state = 'idle'), (m.goal = null);
  }
}
