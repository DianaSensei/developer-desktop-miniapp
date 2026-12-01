/**
 * Height of the ground (in tiles): smooth hills and hollows from `hills` in content/world.json,
 * each [centre x, centre y, radius x, radius y, height] (negative = a hollow). Pure and analytic, so any
 * point has a height; the 3D ground, props, characters and the 2D overlays all read it through iso.ts.
 */
import { CONTENT } from '../sim/content';

const hills = CONTENT.world.hills ?? [];

export function elevationAt(x: number, y: number): number {
  let h = 0;
  for (const [cx, cy, rx, ry, height] of hills) {
    const dx = (x - cx) / rx;
    const dy = (y - cy) / ry;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d >= 1) continue;
    const t = 1 - d;
    h += height * t * t * (3 - 2 * t);
  }
  return h;
}

/** Slope along a direction: height gained per tile walked towards (dx, dy). */
export function slopeAlong(x: number, y: number, dx: number, dy: number): number {
  const l = Math.hypot(dx, dy);
  if (!l) return 0;
  const e = 0.5;
  return (elevationAt(x + (dx / l) * e, y + (dy / l) * e) - elevationAt(x, y)) / e;
}

export const hasHills = hills.length > 0;
