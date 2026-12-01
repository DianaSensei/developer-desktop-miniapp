/**
 * Height of the ground (in tiles): smooth hills and hollows from `hills` in content/world.json,
 * each [centre x, centre y, radius x, radius y, height] (negative = a hollow). Pure and analytic, so any
 * point has a height; the 3D ground, props, characters and the 2D overlays all read it through iso.ts.
 */
import { CONTENT } from '../sim/content';

const hills = CONTENT.world.hills ?? [];

/** Ground that stays level: ponds (they sit in a basin) and landmarks, with a soft rim where the hills rise again. */
const flats: { x0: number; y0: number; x1: number; y1: number; rim: number }[] = [
  ...(CONTENT.world.ponds ?? []).map(([x, y, w, h]) => ({ x0: x - 0.5, y0: y - 0.5, x1: x + w - 0.5, y1: y + h - 0.5, rim: 3 })),
  ...CONTENT.world.landmarks.map((l) => ({ x0: l.center[0] - l.r, y0: l.center[1] - l.r, x1: l.center[0] + l.r, y1: l.center[1] + l.r, rim: 3 })),
];

function levelness(x: number, y: number): number {
  let f = 1;
  for (const r of flats) {
    const d = Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.y0 - y, 0, y - r.y1));
    if (d >= r.rim + 1) continue;
    const t = Math.max(0, Math.min(1, (d - 0.5) / r.rim));
    f = Math.min(f, t * t * (3 - 2 * t));
  }
  return f;
}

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
  return h === 0 ? 0 : h * levelness(x, y);
}

/** Slope along a direction: height gained per tile walked towards (dx, dy). */
export function slopeAlong(x: number, y: number, dx: number, dy: number): number {
  const l = Math.hypot(dx, dy);
  if (!l) return 0;
  const e = 0.5;
  return (elevationAt(x + (dx / l) * e, y + (dy / l) * e) - elevationAt(x, y)) / e;
}

export const hasHills = hills.length > 0;
