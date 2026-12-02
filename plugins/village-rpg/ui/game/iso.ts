import type { Vec2 } from '../data/model';

/** 2:1 isometric projection. One tile is TILE_W × TILE_H pixels on screen. */
export const TILE_W = 64;
export const TILE_H = 32;

/**
 * The view can turn in quarter turns (Shift + Q / E) about the middle of the
 * map: every tile ↔ screen conversion goes through `tileToScreen` and
 * `screenToTile`, so the 2D effects drawn over the 3D world, picking and the
 * camera all turn together. `viewAngle` eases between quarter turns.
 */
let angle = 0;
let cos = 1;
let sin = 0;
/** The height of the ground at a tile point (tiles); set by the game, flat by default. */
let elevFn: ((x: number, y: number) => number) | null = null;
export function setElevation(fn: ((x: number, y: number) => number) | null): void {
  elevFn = fn;
}
/** Screen pixels per tile of height: matches the 3D camera (30° up, so a unit of height is PX·cos30). */
export const ELEV_PX = 32 * Math.SQRT2 * Math.cos(Math.PI / 6);
export const groundHeight = (x: number, y: number): number => (elevFn ? elevFn(x, y) : 0);
let pivotX = 47.5;
let pivotY = 35.5;

export function setViewPivot(x: number, y: number): void {
  pivotX = x;
  pivotY = y;
}
export function setViewAngle(a: number): void {
  angle = a;
  cos = Math.cos(a);
  sin = Math.sin(a);
}
export const getViewAngle = (): number => angle;

/** Camera zoom (1 = the usual view): every tile-to-screen distance, and what is drawn over the 3D world, scales by it. */
let zoom = 1;
export const setZoom = (z: number): void => {
  zoom = z;
};
export const getZoom = (): number => zoom;

/** A tile-space vector as the view sees it (turned by the view angle). */
export function rotateDelta(dx: number, dy: number): Vec2 {
  return { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
}
/** The inverse: a vector in view space (screen diagonals) → tile space. Tiny values snap to 0. */
export function unrotateDelta(a: number, b: number): Vec2 {
  const x = a * cos + b * sin;
  const y = -a * sin + b * cos;
  return { x: Math.abs(x) < 1e-9 ? 0 : x, y: Math.abs(y) < 1e-9 ? 0 : y };
}
/** Which way a tile-space step points on screen: > 0 right, < 0 left (the sign of its horizontal component). */
export function sideOf(dx: number, dy: number): number {
  const r = rotateDelta(dx, dy);
  return r.x - r.y;
}

/** Tile coordinates (can be fractional) → world pixels, before the camera. */
export function tileToScreen(x: number, y: number): Vec2 {
  const dx = x - pivotX;
  const dy = y - pivotY;
  const rx = dx * cos - dy * sin + pivotX;
  const ry = dx * sin + dy * cos + pivotY;
  // Higher ground sits higher on screen.
  return { x: (rx - ry) * (TILE_W / 2) * zoom, y: ((rx + ry) * (TILE_H / 2) - (elevFn ? elevFn(x, y) * ELEV_PX : 0)) * zoom };
}

/** Inverse of `tileToScreen` (world pixels → fractional tile coordinates). */
export function screenToTile(sxIn: number, syIn: number): Vec2 {
  const sx = sxIn / zoom;
  const sy = syIn / zoom;
  if (!elevFn) return flatScreenToTile(sx, sy);
  // With hills the ground point under a pixel depends on its height. Steep hills make a plain
  // fixed-point refinement diverge, so bisect on how far down the screen the ground point lies.
  let lo = -2 * ELEV_PX;
  let hi = 6 * ELEV_PX;
  for (let k = 0; k < 28; k++) {
    const mid = (lo + hi) / 2;
    const q = flatScreenToTile(sx, sy + mid);
    if (mid - elevFn(q.x, q.y) * ELEV_PX < 0) lo = mid;
    else hi = mid;
  }
  return flatScreenToTile(sx, sy + (lo + hi) / 2);
}

function flatScreenToTile(sx: number, sy: number): Vec2 {
  const a = sx / (TILE_W / 2);
  const b = sy / (TILE_H / 2);
  const rx = (a + b) / 2 - pivotX;
  const ry = (b - a) / 2 - pivotY;
  return { x: rx * cos + ry * sin + pivotX, y: -rx * sin + ry * cos + pivotY };
}
