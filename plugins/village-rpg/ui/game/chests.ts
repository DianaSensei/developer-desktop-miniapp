/**
 * Random treasure chests in the wilds: they appear on free tiles at random,
 * wait for someone to open them, and vanish after a while. Which tier comes
 * up follows the area's weights (content/combat.json); what is inside is
 * rolled by the engine when it is opened (sim/combat.ts).
 */
import type { Vec2 } from '../data/model';
import type { ChestRules } from '../sim/content';
import { walkable, type World } from './world';

export interface Chest {
  id: number;
  tier: string;
  x: number;
  y: number;
  /** Seconds left before it vanishes. */
  life: number;
  /** Seconds since it appeared (for the pop-in). */
  age: number;
}

export class ChestField {
  list: Chest[] = [];
  private nextId = 1;
  private timer = 0;

  constructor(
    private world: World,
    private rules: ChestRules,
    private seed = Math.random,
  ) {
    this.timer = 3;
  }

  private pickTier(weights: Record<string, number>, stage: number): string | null {
    const entries = Object.entries(weights).filter(([id, w]) => w > 0 && this.rules.tiers[id].stage <= stage);
    const total = entries.reduce((a, [, w]) => a + w, 0);
    if (!total) return null;
    let r = this.seed() * total;
    for (const [id, w] of entries) {
      r -= w;
      if (r < 0) return id;
    }
    return entries[entries.length - 1][0];
  }

  private spawn(player: Vec2): void {
    // Only areas within reach of the player (a big map is not worth filling when nobody is there).
    const close = this.rules.areas.filter((a) => Math.max(a.area[0] - player.x, 0, player.x - a.area[2]) ** 2 + Math.max(a.area[1] - player.y, 0, player.y - a.area[3]) ** 2 < 50 * 50);
    if (!close.length) return;
    const area = close[Math.floor(this.seed() * close.length)];
    const [x0, y0, x1, y1] = area.area;
    const tier = this.pickTier(area.weights, this.world.openStage);
    if (!tier) return;
    for (let tries = 0; tries < 20; tries++) {
      const x = x0 + Math.floor(this.seed() * (x1 - x0 + 1));
      const y = y0 + Math.floor(this.seed() * (y1 - y0 + 1));
      if (!walkable(this.world, x, y) || Math.hypot(x - player.x, y - player.y) < 4) continue;
      if (this.list.some((c) => Math.hypot(c.x - x, c.y - y) < 3)) continue;
      this.list.push({ id: this.nextId++, tier, x, y, life: this.rules.lifeSeconds, age: 0 });
      return;
    }
  }

  update(dt: number, player: Vec2): void {
    for (const c of this.list) {
      c.life -= dt;
      c.age += dt;
    }
    this.list = this.list.filter((c) => c.life > 0 && Math.abs(c.x - player.x) < 90 && Math.abs(c.y - player.y) < 90);
    if (this.world.openStage < 1) return;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = this.rules.everySeconds * (0.6 + this.seed() * 0.8);
      if (this.list.length < this.rules.max) this.spawn(player);
    }
  }

  /** The chest within `range` of `p`, if any (closest first). */
  nearest(p: Vec2, range: number): Chest | null {
    let best: Chest | null = null;
    let bd = range;
    for (const c of this.list) {
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d <= bd) (best = c), (bd = d);
    }
    return best;
  }

  remove(c: Chest): void {
    this.list = this.list.filter((x) => x !== c);
  }
}
