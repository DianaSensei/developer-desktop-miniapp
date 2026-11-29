import type { Vec2 } from '../data/model';

/** 2:1 isometric projection. One tile is TILE_W × TILE_H pixels on screen. */
export const TILE_W = 64;
export const TILE_H = 32;

/** Tile coordinates (can be fractional) → world pixels, before the camera. */
export function tileToScreen(x: number, y: number): Vec2 {
  return { x: (x - y) * (TILE_W / 2), y: (x + y) * (TILE_H / 2) };
}

/** Inverse of `tileToScreen` (world pixels → fractional tile coordinates). */
export function screenToTile(sx: number, sy: number): Vec2 {
  const a = sx / (TILE_W / 2);
  const b = sy / (TILE_H / 2);
  return { x: (a + b) / 2, y: (b - a) / 2 };
}
