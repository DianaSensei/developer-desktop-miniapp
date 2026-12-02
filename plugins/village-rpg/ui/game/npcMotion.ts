import type { Vec2 } from '../data/model';
import type { Content, ResidentDef } from '../sim/content';
import { timeOf } from '../sim/clock';
import { storyReached } from '../sim/story';
import { residentGone } from '../sim/social';
import type { VillageState } from '../sim/village';
import { findPath, walkable, type Npc, type World } from './world';
import { advancePhase, settlePhase } from './anim/motion';
import { sideOf } from './iso';

/** Residents stroll, slower than the player. */
const NPC_SPEED = 1.7;
/** A resident waits while the player stands this close, so they can be caught for a chat. */
const PAUSE_RANGE = 1.8;

/** Place name for a game hour from a resident's schedule; ranges may wrap midnight. */
export function placeAt(r: ResidentDef, hour: number): keyof ResidentDef["places"] {
  for (const [from, to, place] of r.schedule) {
    if (from <= to ? hour >= from && hour < to : hour >= from || hour < to) return place;
  }
  return r.schedule[0][2];
}

/**
 * Moves NPCs along their daily schedule. Called every frame; on the first
 * call (and after a long jump of the clock) residents appear at their current
 * place instead of walking across the map.
 */
export function stepNpcs(world: World, content: Content, gameMs: number, player: Vec2, dt: number, story?: VillageState): void {
  const hour = timeOf(gameMs, content.rules).hour;
  for (const n of world.npcs) {
    const r = content.residentById.get(n.id);
    if (!r) continue;
    n.hidden = !!(story && ((r.appears && !storyReached(story, content, r.appears)) || residentGone(story, r.id)));
    if (n.hidden) continue;
    const place = placeAt(r, hour);
    const [gx, gy] = r.places[place];
    if (n.goal === undefined) {
      // First frame: stand where the schedule says.
      n.goal = place;
      n.x = gx;
      n.y = gy;
      n.path = [];
      continue;
    }
    if (n.goal !== place) {
      n.goal = place;
      n.path = findPath(world, { x: Math.round(n.x), y: Math.round(n.y) }, { x: gx, y: gy }) ?? [];
      if (!n.path.length) (n.x = gx), (n.y = gy);
    }
    const startX = n.x;
    const startY = n.y;
    const wait = Math.hypot(player.x - n.x, player.y - n.y) < PAUSE_RANGE;
    let move = wait ? 0 : NPC_SPEED * dt;
    while (move > 0 && n.path?.length) {
      const next = n.path[0];
      const dx = next.x - n.x;
      const dy = next.y - n.y;
      const dist = Math.hypot(dx, dy);
      const side = sideOf(dx, dy);
      if (Math.abs(side) > 0.15 * dist) n.facing = side > 0 ? 1 : -1;
      if (dist <= move) {
        n.x = next.x;
        n.y = next.y;
        n.path.shift();
        move -= dist;
      } else {
        n.x += (dx / dist) * move;
        n.y += (dy / dist) * move;
        move = 0;
      }
    }
    // Residents give each other room instead of walking through one another.
    if (n.moving !== false) {
      for (const o of world.npcs) {
        if (o === n) continue;
        const dx = n.x - o.x;
        const dy = n.y - o.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.001 && d < 0.6) {
          const push = Math.min(0.6 - d, 2 * dt) * 0.5;
          const nx = n.x + (dx / d) * push;
          const ny = n.y + (dy / d) * push;
          if (walkable(world, Math.round(nx), Math.round(ny))) (n.x = nx), (n.y = ny);
        }
      }
    }
    const moved = Math.hypot(n.x - startX, n.y - startY);
    n.phase = moved > 0 ? advancePhase(n.phase ?? 0, moved) : settlePhase(n.phase ?? 0, dt);
    n.moving = moved > 0;
  }
}

/** The NPC standing on or nearest to a clicked tile (within ~0.8 tile), if any. */
export function npcAtTile(world: World, t: Vec2): Npc | null {
  let best: Npc | null = null;
  let bestD = 0.8;
  for (const n of world.npcs) {
    if (n.hidden) continue;
    const d = Math.hypot(n.x - t.x, n.y - t.y);
    if (d < bestD) (best = n), (bestD = d);
  }
  return best;
}
