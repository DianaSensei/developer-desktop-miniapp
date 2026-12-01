/**
 * Procedural art, drawn ONCE into offscreen canvases ("sprites") when the
 * renderer starts or the render scale changes. The frame loop then only blits
 * these with `drawImage`, which is what keeps it at 60 fps: path filling,
 * gradients and stroking never run per frame.
 *
 * All drawing functions work in CSS pixels relative to the sprite's anchor
 * (the world point the sprite stands on). `makeSprite` scales the canvas to
 * the device-pixel render scale so blits are 1:1 and crisp.
 */

import { TILE_H, TILE_W } from './iso';
import { pixelCharacter } from './pixelChar';
import { hasPixelMonster, pixelMonster } from './pixelMonster';
import type { Ground, Prop } from './world';

export interface Sprite {
  canvas: HTMLCanvasElement;
  /** Anchor inside the canvas, in device pixels. */
  ax: number;
  ay: number;
}

export type Ctx = CanvasRenderingContext2D;

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/**
 * @param left/top/right/bottom extent around the anchor, in CSS px
 */
export function makeSprite(
  scale: number,
  ext: { left: number; top: number; right: number; bottom: number },
  draw: (ctx: Ctx) => void,
): Sprite {
  const c = makeCanvas((ext.left + ext.right) * scale, (ext.top + ext.bottom) * scale);
  const ctx = c.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.translate(ext.left, ext.top);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  draw(ctx);
  return { canvas: c, ax: Math.round(ext.left * scale), ay: Math.round(ext.top * scale) };
}

/**
 * A dark outline around everything a sprite draws (silhouette stamped in
 * eight directions under the art): the thick-outlined pixel-art look, applied
 * to props, characters, animals, monsters and crops so they read against any
 * ground. `px` is in CSS pixels.
 */
export function outlined(sp: Sprite, scale: number, px = 1.1, color = '#1a110c'): Sprite {
  const w = sp.canvas.width;
  const h = sp.canvas.height;
  const sil = makeCanvas(w, h);
  const sc = sil.getContext('2d')!;
  sc.drawImage(sp.canvas, 0, 0);
  sc.globalCompositeOperation = 'source-in';
  sc.fillStyle = color;
  sc.fillRect(0, 0, w, h);
  const out = makeCanvas(w, h);
  const oc = out.getContext('2d')!;
  const d = Math.max(1, Math.round(px * scale));
  for (const [dx, dy] of [[-d, 0], [d, 0], [0, -d], [0, d], [-d, -d], [d, -d], [-d, d], [d, d]]) oc.drawImage(sil, dx, dy);
  oc.drawImage(sp.canvas, 0, 0);
  return { canvas: out, ax: sp.ax, ay: sp.ay };
}

// ── Small helpers ──────────────────────────────────────────────────────────

/** Seeded PRNG (mulberry32) so baked art is identical on every run. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function shade(hex: string, f: number, alpha = 1): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgba(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)},${alpha})`;
}

/** Tile-space offset → CSS px offset (same projection as iso.ts). */
export const iso = (dx: number, dy: number, z = 0) => ({ x: (dx - dy) * (TILE_W / 2), y: (dx + dy) * (TILE_H / 2) - z });

type P = { x: number; y: number };

export function poly(ctx: Ctx, pts: P[], fill?: string | CanvasGradient, stroke?: string, lw = 1) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

const lerp = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

function diamondPath(ctx: Ctx, w = TILE_W, h = TILE_H) {
  ctx.beginPath();
  ctx.moveTo(0, -h / 2);
  ctx.lineTo(w / 2, 0);
  ctx.lineTo(0, h / 2);
  ctx.lineTo(-w / 2, 0);
  ctx.closePath();
}

/**
 * Axis-aligned box. (cx, cy) = centre in tile offsets, (bw, bd) = size in
 * tiles, z0..z1 = height range in px. Draws the two camera-facing sides and
 * the top; returns the top face corners.
 */
export function box(ctx: Ctx, cx: number, cy: number, bw: number, bd: number, z0: number, z1: number, color: string, outline = true): P[] {
  const N = (z: number) => iso(cx - bw / 2, cy - bd / 2, z);
  const E = (z: number) => iso(cx + bw / 2, cy - bd / 2, z);
  const S = (z: number) => iso(cx + bw / 2, cy + bd / 2, z);
  const W = (z: number) => iso(cx - bw / 2, cy + bd / 2, z);
  const ol = outline ? 'rgba(20,14,10,0.55)' : undefined;
  poly(ctx, [W(z0), S(z0), S(z1), W(z1)], shade(color, 0.7), ol);
  poly(ctx, [S(z0), E(z0), E(z1), S(z1)], shade(color, 0.86), ol);
  const top = [N(z1), E(z1), S(z1), W(z1)];
  poly(ctx, top, shade(color, 1.08), ol);
  return top;
}

// ── Ground tiles ───────────────────────────────────────────────────────────

const GROUND_BASE: Record<Ground, string> = {
  grass: '#4d7a37',
  stone: '#8e8b83',
  dirt: '#7b5d40',
  field: '#6e5232',
  water: '#3d7591',
  wild: '#2f4a2c',
  bridge: '#7a6248',
  ash: '#3a3330',
  mud: '#4a4a2c',
  crag: '#6f6c6a',
  sand: '#b89a62',
  moss: '#3a5a34',
  snow: '#c8d2da',
};

/** One textured ground tile (variant picks a different random layout). */
export function drawGroundTile(ctx: Ctx, kind: Ground, variant: number) {
  const r = rng(variant * 7919 + kind.length * 104729);
  ctx.save();
  // Slightly oversized diamond hides anti-aliasing seams between tiles.
  diamondPath(ctx, TILE_W + 1.5, TILE_H + 1);
  ctx.clip();
  const base = GROUND_BASE[kind];
  const g = ctx.createLinearGradient(0, -TILE_H / 2, 0, TILE_H / 2);
  g.addColorStop(0, shade(base, 1.06));
  g.addColorStop(1, shade(base, 0.94));
  ctx.fillStyle = g;
  ctx.fillRect(-TILE_W / 2 - 2, -TILE_H / 2 - 2, TILE_W + 4, TILE_H + 4);

  const speck = (n: number, f0: number, f1: number, size = 2) => {
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = shade(base, f0 + r() * (f1 - f0));
      ctx.fillRect((r() - 0.5) * TILE_W, (r() - 0.5) * TILE_H, size, size * 0.75);
    }
  };

  if (kind === 'wild') {
    // The wilds: darker, bluer grass with dead stalks and the odd pale mushroom.
    speck(70, 0.75, 1.2);
    ctx.strokeStyle = shade(base, 1.45);
    ctx.lineWidth = 1;
    for (let i = 0; i < 9; i++) {
      const x = (r() - 0.5) * TILE_W * 0.8;
      const y = (r() - 0.5) * TILE_H * 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (r() - 0.5) * 4, y - 3 - r() * 4);
      ctx.stroke();
    }
    if (r() > 0.8) {
      const x = (r() - 0.5) * 24;
      const y = (r() - 0.5) * 8;
      ctx.fillStyle = '#d9d2c0';
      ctx.fillRect(x - 0.5, y - 2, 1, 2);
      ctx.fillStyle = '#9fc3c9';
      ctx.beginPath();
      ctx.ellipse(x, y - 2.5, 2, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'bridge') {
    // Stone slabs across the river, with a lit edge.
    ctx.fillStyle = shade('#8e8b83', 0.6);
    ctx.fillRect(-TILE_W / 2, -TILE_H / 2, TILE_W, TILE_H);
    for (let i = -3; i <= 3; i++) {
      const a = iso(i / 7, -0.5);
      const b = iso(i / 7, 0.5);
      ctx.strokeStyle = shade('#a29e94', 0.9 + r() * 0.2);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(a.x - 1, a.y - 1.5);
      ctx.lineTo(b.x - 1, b.y - 1.5);
      ctx.stroke();
    }
  } else if (kind === 'mud') {
    // Boggy ground: murky green-brown with puddles and reeds.
    speck(80, 0.7, 1.25);
    for (let i = 0; i < 2; i++) {
      const x = (r() - 0.5) * 34;
      const y = (r() - 0.5) * 12;
      ctx.fillStyle = 'rgba(40,70,70,0.55)';
      ctx.beginPath();
      ctx.ellipse(x, y, 5 + r() * 4, 2 + r() * 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(160,200,210,0.35)';
      ctx.fillRect(x - 2, y - 1, 3, 1);
    }
    ctx.strokeStyle = shade('#5d7a3a', 0.9 + r() * 0.3);
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const x = (r() - 0.5) * TILE_W * 0.8;
      const y = (r() - 0.5) * TILE_H * 0.7;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (r() - 0.5) * 2, y - 4 - r() * 4);
      ctx.stroke();
    }
  } else if (kind === 'crag') {
    // Bare grey rock: layered slabs, cracks and the odd patch of snow.
    speck(70, 0.78, 1.2);
    ctx.strokeStyle = shade(base, 0.55);
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const x = (r() - 0.5) * 36;
      const y = (r() - 0.5) * 12;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (r() - 0.5) * 10, y + (r() - 0.5) * 5);
      ctx.lineTo(x + (r() - 0.5) * 14, y + (r() - 0.5) * 7);
      ctx.stroke();
    }
    ctx.fillStyle = shade(base, 1.22);
    for (let i = 0; i < 4; i++) ctx.fillRect((r() - 0.5) * 38, (r() - 0.5) * 14, 5 + r() * 4, 2);
    if (r() > 0.82) {
      ctx.fillStyle = 'rgba(240,246,255,0.8)';
      ctx.beginPath();
      ctx.ellipse((r() - 0.5) * 20, (r() - 0.5) * 8, 5, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'ash') {
    speck(110, 0.6, 1.4);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = `rgba(255,${90 + Math.floor(r() * 60)},40,${0.35 + r() * 0.3})`;
      ctx.fillRect((r() - 0.5) * 36, (r() - 0.5) * 14, 2, 1.5);
    }
  } else if (kind === 'grass') {
    speck(70, 0.8, 1.2);
    ctx.strokeStyle = shade(base, 1.3);
    ctx.lineWidth = 1;
    for (let i = 0; i < 10; i++) {
      const x = (r() - 0.5) * TILE_W * 0.8;
      const y = (r() - 0.5) * TILE_H * 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (r() - 0.5) * 3, y - 3 - r() * 3);
      ctx.stroke();
    }
    if (r() > 0.72) {
      const colors = ['#f4f1de', '#f2cc4b', '#e07a9f', '#a5b4fc'];
      const col = colors[Math.floor(r() * colors.length)];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = col;
        ctx.fillRect((r() - 0.5) * 30, (r() - 0.5) * 12, 2, 2);
      }
    }
  } else if (kind === 'stone') {
    ctx.fillStyle = shade(base, 0.62);
    ctx.fillRect(-TILE_W / 2, -TILE_H / 2, TILE_W, TILE_H);
    // Cobbles on a jittered grid, each with a lit top edge.
    for (let gy = -2; gy <= 2; gy++) {
      for (let gx = -3; gx <= 3; gx++) {
        const cx = gx * 9 + (gy % 2 ? 4.5 : 0) + (r() - 0.5) * 2;
        const cy = gy * 6 + (r() - 0.5) * 1.5;
        const f = 0.88 + r() * 0.24;
        ctx.fillStyle = shade(base, f);
        ctx.beginPath();
        ctx.ellipse(cx, cy, 4 + r() * 0.8, 2.6 + r() * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = shade(base, f * 1.18);
        ctx.beginPath();
        ctx.ellipse(cx - 0.6, cy - 0.8, 2.6, 1.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (kind === 'water') {
    // Deeper toward the bottom, soft light streaks along the tile's x axis.
    const deep = ctx.createLinearGradient(0, -TILE_H / 2, 0, TILE_H / 2);
    deep.addColorStop(0, shade(base, 1.12));
    deep.addColorStop(1, shade(base, 0.82));
    ctx.fillStyle = deep;
    ctx.fillRect(-TILE_W / 2 - 2, -TILE_H / 2 - 2, TILE_W + 4, TILE_H + 4);
    for (let i = 0; i < 4; i++) {
      const x = (r() - 0.5) * TILE_W * 0.7;
      const y = (r() - 0.5) * TILE_H * 0.7;
      ctx.strokeStyle = `rgba(210,235,255,${0.18 + r() * 0.2})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x + 5, y - 0.5);
      ctx.stroke();
    }
    if (r() > 0.8) {
      // A lily pad now and then.
      const x = (r() - 0.5) * TILE_W * 0.5;
      const y = (r() - 0.5) * TILE_H * 0.5;
      ctx.fillStyle = '#4f8a3c';
      ctx.beginPath();
      ctx.ellipse(x, y, 4, 2.2, 0, 0.3, Math.PI * 2);
      ctx.lineTo(x, y);
      ctx.fill();
    }
  } else if (kind === 'dirt') {
    speck(90, 0.78, 1.18);
    for (let i = 0; i < 5; i++) {
      const x = (r() - 0.5) * 40;
      const y = (r() - 0.5) * 16;
      ctx.fillStyle = '#9a8a74';
      ctx.beginPath();
      ctx.ellipse(x, y, 1.6, 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c7b9a2';
      ctx.fillRect(x - 1, y - 1, 1, 1);
    }
  } else {
    // Tilled soil: furrows along the tile's x axis.
    speck(40, 0.8, 1.15);
    for (let i = -3; i <= 3; i++) {
      const a = iso(-0.5, i / 7);
      const b = iso(0.5, i / 7);
      ctx.strokeStyle = shade(base, 0.7);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = shade(base, 1.2);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - 1.5);
      ctx.lineTo(b.x, b.y - 1.5);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Grass tufts spilling over a stone/dirt tile's edge toward a grass neighbour. */
export function drawGrassFringe(ctx: Ctx, dx: number, dy: number, seed: number) {
  const r = rng(seed);
  // Edge midpoint direction in tile space → points along that edge.
  for (let i = 0; i < 9; i++) {
    const t = r() - 0.5;
    const ex = dx !== 0 ? dx * 0.45 : t;
    const ey = dy !== 0 ? dy * 0.45 : t;
    const p = iso(ex, ey);
    ctx.fillStyle = r() > 0.5 ? '#4d7a37' : '#5f8f45';
    ctx.beginPath();
    ctx.moveTo(p.x - 2, p.y + 1);
    ctx.lineTo(p.x + (r() - 0.5) * 2, p.y - 3 - r() * 3);
    ctx.lineTo(p.x + 2, p.y + 1);
    ctx.closePath();
    ctx.fill();
  }
}

// ── Props ──────────────────────────────────────────────────────────────────

export interface PropArt {
  sprite: Sprite;
  /** Extra anchors (CSS px, relative to the prop anchor) for effects. */
  chimney?: P;
  lights?: P[];
  fire?: P;
  /** Beacon: where its flame burns once lit. */
  flame?: P;
}

const OUTLINE = 'rgba(24,16,10,0.6)';
export const OUTLINE_C = OUTLINE;

function houseArt(scale: number, p: Prop): PropArt {
  const w = p.w;
  const h = p.h;
  const WH = 46; // wall height
  const RH = 24 + Math.min(w, h) * 9; // roof height
  const ov = 0.32; // eave overhang, tiles
  const tint = p.tint ?? '#c4623a';
  const style = p.style ?? 'wood';
  const halfW = ((w + h) / 2) * (TILE_W / 2) + ov * TILE_W + 6;
  const ext = { left: halfW, right: halfW, top: ((w + h) / 2) * (TILE_H / 2) + WH + RH + 50, bottom: ((w + h) / 2) * (TILE_H / 2) + 16 };
  const lights: P[] = [];
  let chimney: P = { x: 0, y: 0 };

  const sprite = makeSprite(scale, ext, (ctx) => {
    const W2 = w / 2;
    const H2 = h / 2;
    // Wood: honey-brown planks. Brick: cool blue-grey blocks. Roofs stay terracotta or rust (the tint).
    const wall = style === 'brick' ? '#a9b4c4' : '#cf9d62';
    const wallSide = (a: P, b: P, f: number, door: boolean) => {
      const a1 = { x: a.x, y: a.y - WH };
      const b1 = { x: b.x, y: b.y - WH };
      // Plaster with a vertical gradient (warmer at the bottom from bounce light).
      const g = ctx.createLinearGradient(0, a1.y, 0, a.y);
      g.addColorStop(0, shade(wall, f * 0.92));
      g.addColorStop(1, shade(wall, f * 1.02));
      poly(ctx, [a, b, b1, a1], g);
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      ctx.lineWidth = 1;
      if (style === 'brick') {
        // Courses of blocks with staggered joints.
        for (let z = 7, row = 0; z < WH; z += 6, row++) {
          ctx.strokeStyle = shade(wall, f * 0.72, 0.55);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y - z);
          ctx.lineTo(b.x, b.y - z);
          ctx.stroke();
          const cols = Math.max(2, Math.round(len / 11));
          for (let k = 0; k < cols; k++) {
            const q = lerp(a, b, (k + (row % 2 ? 0.5 : 0)) / cols);
            if (row % 2 && k === 0) continue;
            ctx.beginPath();
            ctx.moveTo(q.x, q.y - z);
            ctx.lineTo(q.x, q.y - z - 6);
            ctx.stroke();
          }
        }
        // Lighter quoin stones on the corners.
        for (const q of [a, b]) {
          for (let z = 7, k = 0; z < WH; z += 7, k++) {
            ctx.fillStyle = shade('#d3d9e2', f * (k % 2 ? 0.95 : 1.05));
            ctx.fillRect(q.x - 2.5, q.y - z - 6, 5, 6);
          }
        }
      } else {
        // Vertical planks with darker seams and the odd knot.
        const planks = Math.max(4, Math.round(len / 7));
        for (let k = 1; k < planks; k++) {
          const q = lerp(a, b, k / planks);
          ctx.strokeStyle = shade(wall, f * 0.7, 0.5);
          ctx.beginPath();
          ctx.moveTo(q.x, q.y - 7);
          ctx.lineTo(q.x, q.y - WH);
          ctx.stroke();
          if ((k * 7 + Math.round(a.x)) % 5 === 0) {
            ctx.fillStyle = shade(wall, f * 0.6, 0.7);
            ctx.fillRect(q.x + 1.5, q.y - 14 - ((k * 3) % 12), 2, 3);
          }
        }
      }
      // Stone foundation band.
      poly(ctx, [a, b, { x: b.x, y: b.y - 7 }, { x: a.x, y: a.y - 7 }], shade('#77726a', f), OUTLINE);
      const n = Math.max(2, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 34));
      // Timber frame (wooden houses): posts, mid rail, top plate.
      const beam = shade('#5a3a22', f);
      if (style === 'wood') {
      ctx.strokeStyle = beam;
      ctx.lineWidth = 3;
      for (let i = 0; i <= n; i++) {
        const q = lerp(a, b, i / n);
        ctx.beginPath();
        ctx.moveTo(q.x, q.y - 7);
        ctx.lineTo(q.x, q.y - WH);
        ctx.stroke();
      }
      for (const z of [WH * 0.55, WH - 1.5]) {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y - z);
        ctx.lineTo(b.x, b.y - z);
        ctx.stroke();
      }
      // Diagonal braces in the outer bays.
      ctx.lineWidth = 2;
      const q1 = lerp(a, b, 1 / n);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - WH * 0.55);
      ctx.lineTo(q1.x, q1.y - 7);
      ctx.stroke();
      }
      // Windows (and the door on the front wall).
      for (let i = 0; i < n; i++) {
        const mid = lerp(a, b, (i + 0.5) / n);
        const isDoor = door && i === Math.floor(n / 2);
        const slope = (b.y - a.y) / (b.x - a.x);
        if (isDoor) {
          const dw = 7;
          const d0 = { x: mid.x - dw, y: mid.y - dw * slope - 7 };
          const d1 = { x: mid.x + dw, y: mid.y + dw * slope - 7 };
          poly(ctx, [d0, d1, { x: d1.x, y: d1.y - 24 }, { x: d0.x, y: d0.y - 24 }], '#3b2616', OUTLINE, 1.5);
          ctx.fillStyle = '#d9a441';
          ctx.fillRect(mid.x + 3, mid.y + 3 * slope - 19, 2, 2);
          // Awning over the door, a worn step, and a small hanging lantern.
          poly(ctx, [{ x: d0.x - 3, y: d0.y - 24 }, { x: d1.x + 3, y: d1.y - 24 }, { x: d1.x + 3, y: d1.y - 28 }, { x: d0.x - 3, y: d0.y - 28 }], '#7a4a2a', OUTLINE, 1.2);
          poly(ctx, [{ x: d0.x - 2, y: d0.y + 1 }, { x: d1.x + 2, y: d1.y + 1 }, { x: d1.x + 2, y: d1.y + 4 }, { x: d0.x - 2, y: d0.y + 4 }], '#8e8b83', OUTLINE, 1);
          ctx.fillStyle = '#ffd36a';
          ctx.fillRect(d1.x + 6, d1.y - 24, 3, 4);
          ctx.fillStyle = '#2a2018';
          ctx.fillRect(d1.x + 6, d1.y - 26, 3, 1.4);
          lights.push({ x: mid.x, y: mid.y - 20 });
        } else {
          const ww = 5;
          const top = WH * 0.55 + 14;
          const w0 = { x: mid.x - ww, y: mid.y - ww * slope - WH * 0.55 + 3 };
          const w1 = { x: mid.x + ww, y: mid.y + ww * slope - WH * 0.55 + 3 };
          poly(ctx, [w0, w1, { x: w1.x, y: w1.y - (top - WH * 0.55) }, { x: w0.x, y: w0.y - (top - WH * 0.55) }], '#ffcf6e', '#3b2616', 2);
          ctx.strokeStyle = '#3b2616';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(mid.x, mid.y - WH * 0.55 + 3);
          ctx.lineTo(mid.x, mid.y - top + 3);
          ctx.stroke();
          // Shutters either side and a flower box underneath.
          const sh = '#3f6a5a';
          const hgt = top - WH * 0.55;
          poly(ctx, [{ x: w0.x - 3, y: w0.y }, { x: w0.x, y: w0.y }, { x: w0.x, y: w0.y - hgt }, { x: w0.x - 3, y: w0.y - hgt }], sh, OUTLINE, 0.8);
          poly(ctx, [{ x: w1.x, y: w1.y }, { x: w1.x + 3, y: w1.y }, { x: w1.x + 3, y: w1.y - hgt }, { x: w1.x, y: w1.y - hgt }], sh, OUTLINE, 0.8);
          poly(ctx, [{ x: w0.x - 1, y: w0.y + 4 }, { x: w1.x + 1, y: w1.y + 4 }, { x: w1.x + 1, y: w1.y + 1 }, { x: w0.x - 1, y: w0.y + 1 }], '#6a4a2a', OUTLINE, 0.8);
          for (let f = 0; f < 4; f++) {
            ctx.fillStyle = ['#e86a8a', '#f4d35e', '#ffffff', '#b992ff'][f];
            ctx.fillRect(w0.x + f * ((w1.x - w0.x) / 3.4), w0.y + f * ((w1.y - w0.y) / 3.4) - 1.5, 2, 2);
          }
          lights.push({ x: mid.x, y: mid.y - WH * 0.55 - 4 });
        }
      }
    };
    const Wc = iso(-W2, H2);
    const Sc = iso(W2, H2);
    const Ec = iso(W2, -H2);
    wallSide(Wc, Sc, 0.78, false);
    wallSide(Sc, Ec, 0.96, true);

    // Hip roof. Eave corners at wall top, ridge along the longer axis.
    const z = WH;
    const e = (dx: number, dy: number) => iso(dx, dy, z);
    const eN = e(-W2 - ov, -H2 - ov);
    const eE = e(W2 + ov, -H2 - ov);
    const eS = e(W2 + ov, H2 + ov);
    const eW = e(-W2 - ov, H2 + ov);
    const along = w >= h ? 'x' : 'y';
    const half = Math.abs(w - h) / 2;
    const r0 = along === 'x' ? iso(-half, 0, z + RH) : iso(0, -half, z + RH);
    const r1 = along === 'x' ? iso(half, 0, z + RH) : iso(0, half, z + RH);
    // Faces as (eave a, eave b, ridge b, ridge a).
    const faces: { q: [P, P, P, P]; f: number }[] =
      along === 'x'
        ? [
            { q: [eN, eE, r1, r0], f: 1.12 }, // back (−y)
            { q: [eW, eN, r0, r0], f: 0.95 }, // −x end
            { q: [eE, eS, r1, r1], f: 0.82 }, // +x end (front-right)
            { q: [eS, eW, r0, r1], f: 0.68 }, // +y (front-left)
          ]
        : [
            { q: [eW, eN, r0, r1], f: 0.95 },
            { q: [eN, eE, r0, r0], f: 1.12 },
            { q: [eS, eW, r1, r1], f: 0.68 },
            { q: [eE, eS, r1, r0], f: 0.82 },
          ];
    for (const { q, f } of faces) {
      const [a, b, rb, ra] = q;
      poly(ctx, [a, b, rb, ra], shade(tint, f), OUTLINE, 1.5);
      // Shingle rows parallel to the eave.
      for (let i = 1; i < 7; i++) {
        const t = i / 7;
        const p0 = lerp(a, ra, t);
        const p1 = lerp(b, rb, t);
        ctx.strokeStyle = shade(tint, f * 0.72, 0.8);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
        // Staggered tile joints.
        const n = 6;
        for (let k = 0; k < n; k++) {
          const s = (k + (i % 2 ? 0.5 : 0)) / n;
          const top = lerp(p0, p1, s);
          const below = lerp(lerp(a, ra, t - 1 / 7), lerp(b, rb, t - 1 / 7), s);
          ctx.beginPath();
          ctx.moveTo(top.x, top.y);
          ctx.lineTo(below.x, below.y);
          ctx.stroke();
        }
      }
      // Lit eave edge.
      ctx.strokeStyle = shade(tint, f * 1.35);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.strokeStyle = shade(tint, 1.5);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r0.x, r0.y);
    ctx.lineTo(r1.x, r1.y);
    ctx.stroke();

    // Chimney on the back half of the roof.
    const ch = along === 'x' ? { x: half * 0.6 + 0.2, y: -0.35 } : { x: -0.35, y: half * 0.6 + 0.2 };
    const baseZ = z + RH * 0.45;
    box(ctx, ch.x, ch.y, 0.42, 0.42, baseZ, z + RH + 18, '#8a6a58');
    box(ctx, ch.x, ch.y, 0.52, 0.52, z + RH + 18, z + RH + 22, '#5e4a40');
    chimney = iso(ch.x, ch.y, z + RH + 24);
  });
  return { sprite, chimney, lights };
}

function treeArt(scale: number, seed: number): PropArt {
  const r = rng(seed);
  const pine = r() > 0.6;
  const ext = { left: 44, right: 44, top: pine ? 110 : 104, bottom: 14 };
  const sprite = makeSprite(scale, ext, (ctx) => {
    // Trunk.
    const tg = ctx.createLinearGradient(-5, 0, 5, 0);
    tg.addColorStop(0, '#7a5232');
    tg.addColorStop(1, '#4a2f1b');
    poly(ctx, [{ x: -5, y: 0 }, { x: 5, y: 0 }, { x: 3, y: -36 }, { x: -3, y: -36 }], tg, OUTLINE);
    ctx.fillStyle = '#4a2f1b';
    ctx.fillRect(-7, -2, 4, 3);
    ctx.fillRect(3, -2, 4, 3);
    if (pine) {
      for (let i = 0; i < 4; i++) {
        const y = -26 - i * 18;
        const wdt = 32 - i * 6;
        poly(ctx, [{ x: -wdt, y }, { x: wdt, y }, { x: 0, y: y - 30 }], '#24502c', OUTLINE, 1.5);
        poly(ctx, [{ x: -wdt * 0.15, y: y - 2 }, { x: -wdt * 0.85, y: y - 2 }, { x: 0, y: y - 28 }], '#33703a');
      }
      return;
    }
    // Leafy canopy: clusters drawn back to front, each lit from the top-left.
    const clusters: [number, number, number][] = [];
    for (let i = 0; i < 11; i++) {
      const a = r() * Math.PI * 2;
      const d = r() * 18;
      clusters.push([Math.cos(a) * d * 1.2, -62 + Math.sin(a) * d * 0.8, 13 + r() * 7]);
    }
    clusters.sort((p, q) => p[1] - q[1]);
    ctx.fillStyle = 'rgba(15,30,12,0.9)';
    for (const [x, y, rad] of clusters) {
      ctx.beginPath();
      ctx.arc(x, y, rad + 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const [x, y, rad] of clusters) {
      ctx.fillStyle = '#2c5a27';
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f7a33';
      ctx.beginPath();
      ctx.arc(x - rad * 0.2, y - rad * 0.25, rad * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c9a43';
      ctx.beginPath();
      ctx.arc(x - rad * 0.38, y - rad * 0.45, rad * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = r() > 0.5 ? '#7cb85a' : '#244a20';
      ctx.fillRect((r() - 0.5) * 50, -62 + (r() - 0.5) * 40, 2, 2);
    }
    if (r() > 0.5) {
      // A few red fruits.
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = '#c0392b';
        ctx.beginPath();
        ctx.arc((r() - 0.5) * 36, -55 + (r() - 0.5) * 26, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
  return { sprite };
}

function fenceArt(scale: number, alongX: boolean, alongY: boolean): PropArt {
  const ext = { left: 36, right: 36, top: 40, bottom: 20 };
  const sprite = makeSprite(scale, ext, (ctx) => {
    const rail = (from: P, to: P, z: number) => {
      const a = { x: from.x, y: from.y - z };
      const b = { x: to.x, y: to.y - z };
      poly(ctx, [a, b, { x: b.x, y: b.y - 3.5 }, { x: a.x, y: a.y - 3.5 }], '#8a5f3a', OUTLINE);
      ctx.strokeStyle = '#b48455';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - 3.5);
      ctx.lineTo(b.x, b.y - 3.5);
      ctx.stroke();
    };
    const dirs: [P, P][] = [];
    if (alongX) dirs.push([iso(-0.5, 0), iso(0.5, 0)]);
    if (alongY) dirs.push([iso(0, -0.5), iso(0, 0.5)]);
    for (const [a, b] of dirs) {
      rail(a, b, 8);
      rail(a, b, 17);
    }
    box(ctx, 0, 0, 0.13, 0.13, 0, 24, '#6b4428');
    box(ctx, 0, 0, 0.18, 0.18, 24, 26, '#55361f');
  });
  return { sprite };
}

function barrelArt(scale: number): PropArt {
  const sprite = makeSprite(scale, { left: 18, right: 18, top: 36, bottom: 12 }, (ctx) => {
    const g = ctx.createLinearGradient(-13, 0, 13, 0);
    g.addColorStop(0, '#5c3b20');
    g.addColorStop(0.35, '#9a6a3c');
    g.addColorStop(1, '#4a2e18');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-11, -2);
    ctx.quadraticCurveTo(-14, -14, -11, -26);
    ctx.lineTo(11, -26);
    ctx.quadraticCurveTo(14, -14, 11, -2);
    ctx.ellipse(0, -2, 11, 5, 0, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    for (const y of [-6, -20]) {
      ctx.strokeStyle = '#3a3a3a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, y, 12.6, 5, 0, 0, Math.PI);
      ctx.stroke();
    }
    ctx.fillStyle = '#7a5530';
    ctx.beginPath();
    ctx.ellipse(0, -26, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3a3a3a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
  return { sprite };
}

function crateArt(scale: number): PropArt {
  const sprite = makeSprite(scale, { left: 26, right: 26, top: 40, bottom: 16 }, (ctx) => {
    const top = box(ctx, 0, 0, 0.7, 0.7, 0, 22, '#a57c48');
    // Plank lines and a cross brace on the front faces.
    const s = 0.35;
    ctx.strokeStyle = 'rgba(60,35,15,0.7)';
    ctx.lineWidth = 1;
    for (const z of [7.5, 15]) {
      const a = iso(-s, s, z);
      const b = iso(s, s, z);
      const c = iso(s, -s, z);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#6e4c26';
    ctx.lineWidth = 2;
    const a = iso(-s, s, 0);
    const b = iso(s, s, 22);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    void top;
  });
  return { sprite };
}

function anvilArt(scale: number): PropArt {
  const sprite = makeSprite(scale, { left: 30, right: 30, top: 40, bottom: 14 }, (ctx) => {
    box(ctx, 0, 0, 0.42, 0.42, 0, 12, '#6b4a2e'); // stump
    box(ctx, 0, 0, 0.22, 0.3, 12, 18, '#3f3f46');
    const top = box(ctx, 0, 0, 0.6, 0.32, 18, 25, '#55555e');
    // Horn.
    poly(ctx, [top[1], iso(0.55, -0.05, 22), top[2]], '#4a4a52', OUTLINE);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(top[0].x, top[0].y);
    ctx.lineTo(top[1].x, top[1].y);
    ctx.stroke();
  });
  return { sprite };
}

function wellArt(scale: number): PropArt {
  const sprite = makeSprite(scale, { left: 40, right: 40, top: 72, bottom: 18 }, (ctx) => {
    // Stone ring.
    for (let ring = 0; ring < 2; ring++) {
      const y = -ring * 7;
      ctx.fillStyle = ring ? '#8f8a80' : '#77726a';
      ctx.beginPath();
      ctx.ellipse(0, y, 24, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
    }
    ctx.fillStyle = '#1f3a52';
    ctx.beginPath();
    ctx.ellipse(0, -8, 17, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(160,210,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(-4, -10, 7, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Posts and a little roof.
    for (const x of [-20, 20]) {
      ctx.fillStyle = '#5e3f24';
      ctx.fillRect(x - 2, -48, 4, 42);
    }
    ctx.strokeStyle = '#3b2a1c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-20, -38);
    ctx.lineTo(20, -38);
    ctx.stroke();
    poly(ctx, [{ x: -28, y: -44 }, { x: 28, y: -44 }, { x: 0, y: -64 }], '#8a3e3e', OUTLINE, 1.5);
    poly(ctx, [{ x: 0, y: -64 }, { x: 28, y: -44 }, { x: 22, y: -44 }], '#6e2f2f');
  });
  return { sprite };
}

function forgeArt(scale: number): PropArt {
  let fire: P = { x: 0, y: 0 };
  const sprite = makeSprite(scale, { left: 40, right: 40, top: 76, bottom: 18 }, (ctx) => {
    box(ctx, 0, 0, 0.95, 0.95, 0, 34, '#6e665f');
    // Stone joints on the two visible sides.
    ctx.strokeStyle = 'rgba(30,24,20,0.45)';
    ctx.lineWidth = 1;
    for (let z = 8; z < 34; z += 8) {
      const a = iso(-0.475, 0.475, z);
      const b = iso(0.475, 0.475, z);
      const c = iso(0.475, -0.475, z);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();
    }
    // Glowing mouth on the front-left face.
    const m = iso(0, 0.475, 0);
    ctx.fillStyle = '#2a1408';
    ctx.beginPath();
    ctx.ellipse(m.x, m.y - 12, 9, 9, 0, Math.PI, 0);
    ctx.lineTo(m.x + 9, m.y - 4);
    ctx.lineTo(m.x - 9, m.y - 4);
    ctx.fill();
    const g = ctx.createRadialGradient(m.x, m.y - 8, 1, m.x, m.y - 8, 9);
    g.addColorStop(0, '#fff3b0');
    g.addColorStop(0.5, '#ff9a2e');
    g.addColorStop(1, '#b8360f');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(m.x, m.y - 7, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    fire = { x: m.x, y: m.y - 9 };
    // Chimney stack.
    box(ctx, 0.15, -0.15, 0.4, 0.4, 34, 60, '#5d5650');
  });
  return { sprite, fire, chimney: iso(0.15, -0.15, 62) };
}


function rockArt(scale: number, seed: number): PropArt {
  const r = rng(seed);
  const sprite = makeSprite(scale, { left: 34, right: 34, top: 44, bottom: 16 }, (ctx) => {
    // A cluster of boulders, back to front, lit from the upper left.
    const stones: [number, number, number, number][] = [
      [-10, -6, 15, 12],
      [9, -4, 13, 10],
      [-2, 2, 17, 11],
    ];
    for (const [x, y, rx, ry] of stones) {
      const f = 0.85 + r() * 0.2;
      ctx.fillStyle = shade('#8b8a86', f * 0.7);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(x, y - ry * 0.6, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = shade('#8b8a86', f);
      ctx.beginPath();
      ctx.ellipse(x - rx * 0.15, y - ry * 0.85, rx * 0.8, ry * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shade('#8b8a86', f * 1.25);
      ctx.beginPath();
      ctx.ellipse(x - rx * 0.35, y - ry * 1.15, rx * 0.35, ry * 0.25, -0.3, 0, Math.PI * 2);
      ctx.fill();
      // Cracks.
      ctx.strokeStyle = 'rgba(30,30,30,0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + rx * 0.2, y - ry * 1.2);
      ctx.lineTo(x + rx * 0.05, y - ry * 0.7);
      ctx.lineTo(x + rx * 0.3, y - ry * 0.35);
      ctx.stroke();
    }
    // Moss.
    ctx.fillStyle = 'rgba(95,140,60,0.75)';
    for (let i = 0; i < 6; i++) ctx.fillRect(-14 + r() * 26, -16 + r() * 8, 3, 2);
  });
  return { sprite };
}

function stoveArt(scale: number): PropArt {
  let fire: P = { x: 0, y: 0 };
  const sprite = makeSprite(scale, { left: 34, right: 34, top: 64, bottom: 16 }, (ctx) => {
    // Clay stove on a stone base, with a pot on top.
    box(ctx, 0, 0, 0.8, 0.8, 0, 8, '#77726a');
    box(ctx, 0, 0, 0.66, 0.66, 8, 30, '#b5724a');
    const m = iso(0, 0.33, 0);
    ctx.fillStyle = '#2a1408';
    ctx.beginPath();
    ctx.ellipse(m.x, m.y - 16, 7, 7, 0, Math.PI, 0);
    ctx.lineTo(m.x + 7, m.y - 10);
    ctx.lineTo(m.x - 7, m.y - 10);
    ctx.fill();
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath();
    ctx.ellipse(m.x, m.y - 12, 5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    fire = { x: m.x, y: m.y - 14 };
    // Pot.
    ctx.fillStyle = '#3b3b40';
    ctx.strokeStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(0, -36, 10, 4, 0, 0, Math.PI);
    ctx.lineTo(-10, -44);
    ctx.ellipse(0, -44, 10, 4, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c9a26a';
    ctx.beginPath();
    ctx.ellipse(0, -44, 8, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  return { sprite, fire, chimney: { x: 0, y: -48 } };
}

function workbenchArt(scale: number): PropArt {
  const sprite = makeSprite(scale, { left: 38, right: 38, top: 44, bottom: 16 }, (ctx) => {
    // Legs, top, a log and a saw resting on it.
    for (const [dx, dy] of [[-0.35, -0.2], [0.35, -0.2], [-0.35, 0.2], [0.35, 0.2]] as const) box(ctx, dx, dy, 0.08, 0.08, 0, 16, '#5a3a22');
    box(ctx, 0, 0, 0.9, 0.55, 16, 21, '#a57c48');
    ctx.fillStyle = '#7a5232';
    ctx.strokeStyle = OUTLINE;
    const a = iso(-0.3, 0.05, 21);
    ctx.beginPath();
    ctx.ellipse(a.x + 10, a.y - 4, 13, 4.5, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d9b07a';
    ctx.beginPath();
    ctx.ellipse(a.x - 1, a.y + 1, 4, 3.5, -0.45, 0, Math.PI * 2);
    ctx.fill();
    // Saw.
    const b = iso(0.25, -0.05, 22);
    ctx.fillStyle = '#cfd6e0';
    ctx.beginPath();
    ctx.moveTo(b.x - 4, b.y - 2);
    ctx.lineTo(b.x + 14, b.y + 6);
    ctx.lineTo(b.x + 12, b.y + 9);
    ctx.lineTo(b.x - 6, b.y + 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7a4a1e';
    ctx.fillRect(b.x - 9, b.y - 3, 6, 4);
  });
  return { sprite };
}

function beaconArt(scale: number): PropArt {
  const sprite = makeSprite(scale, { left: 40, right: 40, top: 112, bottom: 18 }, (ctx) => {
    // Stepped stone plinth, a tall pillar, an iron brazier bowl on top.
    box(ctx, 0, 0, 0.95, 0.95, 0, 7, '#6f6a62');
    box(ctx, 0, 0, 0.72, 0.72, 7, 14, '#87817a');
    box(ctx, 0, 0, 0.36, 0.36, 14, 74, '#9a948b');
    ctx.strokeStyle = 'rgba(30,24,20,0.4)';
    ctx.lineWidth = 1;
    for (let z = 24; z < 74; z += 12) {
      const a = iso(-0.18, 0.18, z);
      const b = iso(0.18, 0.18, z);
      const c = iso(0.18, -0.18, z);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();
    }
    // Carved rune on the front face.
    const r = iso(0, 0.18, 44);
    ctx.strokeStyle = '#c9b98a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(r.x - 3, r.y - 6);
    ctx.lineTo(r.x, r.y + 2);
    ctx.lineTo(r.x + 3, r.y - 6);
    ctx.moveTo(r.x - 4, r.y - 1);
    ctx.lineTo(r.x + 4, r.y - 1);
    ctx.stroke();
    // Brazier bowl.
    ctx.fillStyle = '#3a3532';
    ctx.strokeStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(0, -76, 16, 6, 0, 0, Math.PI);
    ctx.lineTo(-11, -88);
    ctx.ellipse(0, -88, 18, 6.5, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1c1816';
    ctx.beginPath();
    ctx.ellipse(0, -88, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Unlit kindling.
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -87);
    ctx.lineTo(6, -91);
    ctx.moveTo(-5, -91);
    ctx.lineTo(8, -86);
    ctx.stroke();
  });
  return { sprite, flame: { x: 0, y: -92 } };
}

function boardArt(scale: number): PropArt {
  const sprite = makeSprite(scale, { left: 34, right: 34, top: 70, bottom: 14 }, (ctx) => {
    // Two posts, a plank board under a little roof, pinned notes.
    for (const x of [-18, 18]) {
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(x - 2, -52, 4, 52);
    }
    poly(ctx, [{ x: -22, y: -50 }, { x: 22, y: -50 }, { x: 22, y: -20 }, { x: -22, y: -20 }], '#a57c48', OUTLINE, 1.4);
    ctx.strokeStyle = 'rgba(60,36,18,0.45)';
    ctx.lineWidth = 1;
    for (const y of [-40, -30]) {
      ctx.beginPath();
      ctx.moveTo(-22, y);
      ctx.lineTo(22, y);
      ctx.stroke();
    }
    const notes: [number, number, number][] = [[-16, -47, -0.08], [-2, -45, 0.06], [9, -48, -0.04], [-10, -34, 0.05]];
    for (const [x, y, a] of notes) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.fillStyle = '#f1e6c8';
      ctx.fillRect(0, 0, 10, 12);
      ctx.fillStyle = 'rgba(70,50,30,0.6)';
      ctx.fillRect(2, 3, 6, 1);
      ctx.fillRect(2, 6, 5, 1);
      ctx.fillStyle = '#c4532b';
      ctx.fillRect(4, -1, 2, 2);
      ctx.restore();
    }
    poly(ctx, [{ x: -27, y: -50 }, { x: 27, y: -50 }, { x: 20, y: -60 }, { x: -20, y: -60 }], '#6e2f2f', OUTLINE, 1.2);
  });
  return { sprite };
}

function coopArt(scale: number): PropArt {
  const sprite = makeSprite(scale, { left: 70, right: 70, top: 86, bottom: 40 }, (ctx) => {
    // A small wooden hen house on stilts with a red roof and a ramp.
    for (const [dx, dy] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]] as const) box(ctx, dx, dy, 0.1, 0.1, 0, 12, '#5a3a22');
    box(ctx, 0, 0, 1.4, 1.3, 12, 40, '#b5864f');
    ctx.strokeStyle = 'rgba(60,36,18,0.45)';
    ctx.lineWidth = 1;
    for (let z = 18; z < 40; z += 6) {
      const a = iso(-0.7, 0.65, z);
      const b = iso(0.7, 0.65, z);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    // Door and ramp on the front face.
    const d = iso(0, 0.65, 14);
    ctx.fillStyle = '#3a2416';
    ctx.fillRect(d.x - 6, d.y - 16, 12, 14);
    poly(ctx, [iso(-0.15, 0.65, 13), iso(0.15, 0.65, 13), iso(0.15, 1.1, 0), iso(-0.15, 1.1, 0)], '#8a6438', OUTLINE, 1);
    // Roof.
    const r0 = iso(-0.8, -0.75, 40);
    const r1 = iso(0.8, -0.75, 40);
    const r2 = iso(0.8, 0.75, 40);
    const r3 = iso(-0.8, 0.75, 40);
    const ridgeA = iso(-0.8, 0, 60);
    const ridgeB = iso(0.8, 0, 60);
    poly(ctx, [r3, r2, ridgeB, ridgeA], '#b23a3a', OUTLINE, 1.2);
    poly(ctx, [r1, r2, ridgeB], '#8e2c2c', OUTLINE, 1.2);
    poly(ctx, [r0, ridgeA, ridgeB, r1], '#a13434');
  });
  return { sprite };
}

function barnArt(scale: number): PropArt {
  const sprite = makeSprite(scale, { left: 80, right: 80, top: 120, bottom: 44 }, (ctx) => {
    // A red barn with white trim and a big front door.
    box(ctx, 0, 0, 1.7, 1.6, 0, 52, '#a83a32');
    const trim = (a: P, b: P) => {
      ctx.strokeStyle = '#efe6d2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    };
    trim(iso(-0.85, 0.8, 52), iso(0.85, 0.8, 52));
    trim(iso(-0.85, 0.8, 0), iso(-0.85, 0.8, 52));
    trim(iso(0.85, 0.8, 0), iso(0.85, 0.8, 52));
    const d = iso(0, 0.8, 0);
    ctx.fillStyle = '#5b211d';
    ctx.fillRect(d.x - 16, d.y - 34, 32, 32);
    ctx.strokeStyle = '#efe6d2';
    ctx.lineWidth = 2;
    ctx.strokeRect(d.x - 16, d.y - 34, 32, 32);
    ctx.beginPath();
    ctx.moveTo(d.x - 16, d.y - 34);
    ctx.lineTo(d.x + 16, d.y - 2);
    ctx.moveTo(d.x + 16, d.y - 34);
    ctx.lineTo(d.x - 16, d.y - 2);
    ctx.stroke();
    const r0 = iso(-0.95, -0.9, 52);
    const r1 = iso(0.95, -0.9, 52);
    const r2 = iso(0.95, 0.9, 52);
    const r3 = iso(-0.95, 0.9, 52);
    const ridgeA = iso(-0.95, 0, 82);
    const ridgeB = iso(0.95, 0, 82);
    poly(ctx, [r3, r2, ridgeB, ridgeA], '#5d4a3a', OUTLINE, 1.2);
    poly(ctx, [r1, r2, ridgeB], '#4a3a2c', OUTLINE, 1.2);
    poly(ctx, [r0, ridgeA, ridgeB, r1], '#54432f');
    // Hay loft window.
    const w = iso(0, 0.8, 62);
    ctx.fillStyle = '#e9c46a';
    ctx.fillRect(w.x - 6, w.y - 6, 12, 8);
  });
  return { sprite };
}

/** Small animals, drawn once: facing right (left is mirrored). */
export function chickenSprite(scale: number): Sprite {
  return outlined(chickenRaw(scale), scale, 1);
}
function chickenRaw(scale: number): Sprite {
  return makeSprite(scale, { left: 12, right: 12, top: 22, bottom: 4 }, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs and feet.
    ctx.strokeStyle = '#e0a020';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-1.5, -4); ctx.lineTo(-2, 0); ctx.lineTo(-4, 0.5);
    ctx.moveTo(2.5, -4); ctx.lineTo(3, 0); ctx.lineTo(5, 0.5);
    ctx.stroke();
    // Tail feathers.
    ctx.fillStyle = '#d8d3c4';
    ctx.strokeStyle = 'rgba(40,30,20,0.6)';
    ctx.lineWidth = 0.9;
    for (const [dx, dy] of [[-8, -13], [-9, -10], [-8, -7]]) {
      ctx.beginPath();
      ctx.ellipse(dx, dy, 3.2, 1.8, -0.5 - dy * 0.03, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Body, wing, head.
    ctx.fillStyle = '#f7f3e8';
    ctx.beginPath();
    ctx.ellipse(0, -8, 7, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e6dfcb';
    ctx.beginPath();
    ctx.ellipse(-1.5, -8, 4, 2.8, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7f3e8';
    ctx.beginPath();
    ctx.arc(5.5, -13, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Comb, wattle, beak, eye.
    ctx.fillStyle = '#d63a3a';
    ctx.fillRect(4, -17.5, 1.8, 2);
    ctx.fillRect(5.8, -17, 1.6, 1.6);
    ctx.fillRect(6.6, -11.2, 1.6, 2.6);
    ctx.fillStyle = '#f0a020';
    path2(ctx, [[8.6, -13.6], [11.6, -12.6], [8.6, -11.8]]);
    ctx.fillStyle = '#1a1410';
    ctx.fillRect(6, -14, 1, 1);
  });
}

function path2(ctx: Ctx, pts: [number, number][]) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

export function cowSprite(scale: number): Sprite {
  return outlined(cowRaw(scale), scale, 1);
}
function cowRaw(scale: number): Sprite {
  return makeSprite(scale, { left: 26, right: 26, top: 36, bottom: 5 }, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    const hide = '#f6f2ea';
    const spot = '#3a2f2a';
    ctx.strokeStyle = 'rgba(30,22,16,0.7)';
    ctx.lineWidth = 1.3;
    // Legs.
    ctx.fillStyle = '#e8e2d4';
    for (const [x, y] of [[-12, 0], [-5, 1], [6, 1], [13, 0]]) {
      ctx.fillRect(x - 2, y - 12, 4, 12);
      ctx.fillStyle = '#4a3a30';
      ctx.fillRect(x - 2, y - 2, 4, 2);
      ctx.fillStyle = '#e8e2d4';
    }
    // Body.
    ctx.fillStyle = hide;
    ctx.beginPath();
    ctx.ellipse(0, -18, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Spots.
    ctx.fillStyle = spot;
    for (const [x, y, rx, ry] of [[-7, -22, 5, 3.4], [6, -15, 4.5, 3.2], [-2, -12, 3, 2.2], [11, -23, 3, 2.4]] as const) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Udder.
    ctx.fillStyle = '#f2b6b0';
    ctx.beginPath();
    ctx.ellipse(-1, -9, 5, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tail.
    ctx.strokeStyle = '#3a2f2a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-18, -22);
    ctx.quadraticCurveTo(-24, -18, -22, -10);
    ctx.stroke();
    ctx.fillStyle = '#3a2f2a';
    ctx.fillRect(-23.5, -11, 3, 4);
    // Head with horns, ears, muzzle.
    ctx.strokeStyle = 'rgba(30,22,16,0.7)';
    ctx.lineWidth = 1.3;
    ctx.fillStyle = hide;
    ctx.beginPath();
    ctx.ellipse(19, -22, 8, 6.4, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e8d8a8';
    path2(ctx, [[16, -27], [14, -33], [18, -28]]);
    path2(ctx, [[23, -27], [26, -33], [22, -28]]);
    ctx.fillStyle = spot;
    ctx.beginPath();
    ctx.ellipse(14, -26, 3, 2, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2b6b0';
    ctx.beginPath();
    ctx.ellipse(24.5, -19.5, 4, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a4a4a';
    ctx.fillRect(23, -20, 1.2, 1.2);
    ctx.fillRect(26, -20, 1.2, 1.2);
    ctx.fillStyle = '#1a1410';
    ctx.fillRect(18.5, -25, 1.6, 1.6);
  });
}

/** Props that are flat on the ground or glow: no outline. */
const NO_OUTLINE = new Set(['flowers']);

export function propArt(scale: number, p: Prop, fenceDirs?: { x: boolean; y: boolean }): PropArt {
  const art = propArtRaw(scale, p, fenceDirs);
  return NO_OUTLINE.has(p.kind) ? art : { ...art, sprite: outlined(art.sprite, scale) };
}

function propArtRaw(scale: number, p: Prop, fenceDirs?: { x: boolean; y: boolean }): PropArt {
  switch (p.kind) {
    case 'house':
      return houseArt(scale, p);
    case 'tree':
      return treeArt(scale, Math.floor(hash2(p.x, p.y) * 1e6));
    case 'fence':
      return fenceArt(scale, fenceDirs?.x ?? true, fenceDirs?.y ?? false);
    case 'barrel':
      return barrelArt(scale);
    case 'crate':
      return crateArt(scale);
    case 'anvil':
      return anvilArt(scale);
    case 'well':
      return wellArt(scale);
    case 'forge':
      return forgeArt(scale);
    case 'rock':
      return rockArt(scale, Math.floor(hash2(p.x, p.y) * 1e6));
    case 'stove':
      return stoveArt(scale);
    case 'workbench':
      return workbenchArt(scale);
    case 'beacon':
      return beaconArt(scale);
    case 'board':
      return boardArt(scale);
    case 'coop':
      return coopArt(scale);
    case 'barn':
      return barnArt(scale);
    case 'deadtree':
      return deadTreeArt(scale, Math.floor(hash2(p.x, p.y) * 1e6));
    case 'camp':
      return campArt(scale);
    case 'bush':
    case 'grain': // the 2D fallback draws wild wheat as a bush
    case 'lightning_rod':
    case 'pond': // ...and dug water as one too
    case 'lake':
      return bushArt(scale, Math.floor(hash2(p.x, p.y) * 1e6));
    case 'ore':
      return oreArt(scale, Math.floor(hash2(p.x, p.y) * 1e6));
    case 'lair':
      return lairArt(scale);
    case 'lamp':
      return lampArt(scale);
    case 'bench':
      return benchArt(scale);
    case 'flowers':
      return flowersArt(scale, Math.floor(hash2(p.x, p.y) * 1e6));
    case 'path_wood':
    case 'path_stone':
    case 'bridge':
      return pavingArt(scale, p.kind);
    case 'harvester':
      return scarecrowArt(scale);
    case 'path_brick':
      return pavingArt(scale, 'path_wood');
    case 'cliff':
      return pavingArt(scale, 'path_stone');
    case 'sawmill':
    case 'kiln':
    case 'mill':
    case 'smokehouse':
    case 'dairy':
      return stationArt(scale, p.kind);
  }
}

/** A 2×2 processing building (2D fallback): a box with a roof in the trade's colour. */
function stationArt(scale: number, kind: string): PropArt {
  const roof = ({ sawmill: '#7a5230', kiln: '#9a6a4a', mill: '#b04a32', smokehouse: '#5a3a22', dairy: '#7a9a5a' } as Record<string, string>)[kind] ?? '#7a5230';
  const sprite = makeSprite(scale, { left: 40, right: 40, top: 44, bottom: 10 }, (ctx) => {
    ctx.fillStyle = kind === 'kiln' ? '#8a8780' : '#b98650';
    ctx.fillRect(-30, -22, 60, 24);
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(-36, -20);
    ctx.lineTo(0, -44);
    ctx.lineTo(36, -20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a2a1c';
    ctx.fillRect(-5, -12, 10, 14);
  });
  return { sprite };
}

/** A scarecrow (2D fallback). */
function scarecrowArt(scale: number): PropArt {
  const sprite = makeSprite(scale, { left: 22, right: 22, top: 52, bottom: 8 }, (ctx) => {
    ctx.fillStyle = '#6e4a28';
    ctx.fillRect(-2, -44, 4, 46);
    ctx.fillRect(-18, -30, 36, 4);
    ctx.fillStyle = '#d9c28a';
    ctx.beginPath();
    ctx.arc(0, -42, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9a64a';
    ctx.fillRect(-11, -48, 22, 3);
    ctx.fillRect(-6, -54, 12, 6);
  });
  return { sprite };
}

/** A flat paved tile (2D fallback): flagstones, boards, or a bridge deck. */
function pavingArt(scale: number, kind: string): PropArt {
  const sprite = makeSprite(scale, { left: 34, right: 34, top: 18, bottom: 18 }, (ctx) => {
    const col = kind === 'path_stone' ? ['#8d8a84', '#b3b0a8'] : ['#946636', '#a87440'];
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(32, 0);
    ctx.lineTo(0, 16);
    ctx.lineTo(-32, 0);
    ctx.closePath();
    ctx.fillStyle = col[0];
    ctx.fill();
    ctx.strokeStyle = col[1];
    ctx.lineWidth = 1.5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 10 - 12, -8 + Math.abs(i));
      ctx.lineTo(i * 10 + 12, 8 - Math.abs(i));
      ctx.stroke();
    }
    if (kind === 'bridge') {
      ctx.fillStyle = '#5e3d20';
      ctx.fillRect(-30, -6, 3, 10);
      ctx.fillRect(27, -6, 3, 10);
    }
  });
  return { sprite };
}

/** A tuft of wheat for one field tile; swayed at draw time with a shear. */
export function wheatSprite(scale: number, variant: number): Sprite {
  const r = rng(variant * 31 + 7);
  return makeSprite(scale, { left: 34, right: 34, top: 34, bottom: 18 }, (ctx) => {
    const stalks: P[] = [];
    for (let i = 0; i < 16; i++) stalks.push(iso(r() - 0.5, r() - 0.5));
    stalks.sort((a, b) => a.y - b.y);
    for (const s of stalks) {
      const hgt = 16 + r() * 8;
      ctx.strokeStyle = r() > 0.5 ? '#b8923a' : '#cfa64a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + 1, s.y - hgt);
      ctx.stroke();
      ctx.fillStyle = r() > 0.4 ? '#e8c35a' : '#f2d77c';
      ctx.beginPath();
      ctx.ellipse(s.x + 1, s.y - hgt - 3, 1.8, 4, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

// ── Characters ─────────────────────────────────────────────────────────────

export interface Palette {
  skin: string;
  hair: string;
  tunic: string;
  pants: string;
  boots: string;
  cape?: string;
  hat?: 'straw' | 'hood';
  hatColor?: string;
  beard?: boolean;
  apron?: boolean;
  staff?: boolean;
  sword?: boolean;
  /** Body shape: broad (smith, miner), stooped (the old hermit); default slim. */
  build?: 'broad' | 'stooped';
  /** A long robe instead of trousers. */
  robe?: boolean;
  /** Something held or worn: tools of the trade. */
  prop?: 'hammer' | 'hoe' | 'spear' | 'pickaxe' | 'basket' | 'cane' | 'satchel';
  helmet?: 'iron' | 'mining';
  shield?: boolean;
  scarf?: string;
  headband?: string;
  /** A beard down to the chest. */
  longBeard?: boolean;
  /** Bracers / trim colour. */
  trim?: string;
}

export const WALK_FRAMES = 8;

/** One animation frame of a character, facing right (mirror for left). */
/** An action pose: arm angles (radians; 0 = hanging, negative = forward and up, positive = back), a lean and a crouch. */
export interface CharPose {
  armF: number;
  armB?: number;
  lean?: number;
  crouch?: number;
  /** Feet apart (a braced stance). */
  stance?: number;
}

/** Where the front hand is, relative to the feet, for a pose (CSS px; the sprite faces right): used to draw the weapon in it. */
export function handOf(pal: Palette, pose: CharPose): { x: number; y: number } {
  // Matches game/pixelChar.ts: shoulder 34 px above the feet, arm 15 px long.
  const tw = pal.build === 'broad' ? 12 : 9;
  const sy = -34 + (pal.build === 'stooped' ? 4 : 0) + (pose.crouch ?? 0);
  return { x: tw - 1 - Math.sin(pose.armF) * 15, y: sy + Math.cos(pose.armF) * 15 };
}

export function characterSprite(scale: number, pal: Palette, frame: number, walking: boolean, pose?: CharPose): Sprite {
  return pixelCharacter(scale, pal, frame, walking, pose);
}

function characterSpriteRaw(scale: number, pal: Palette, frame: number, walking: boolean, pose?: CharPose): Sprite {
  return makeSprite(scale, { left: 28, right: 34, top: 84, bottom: 6 }, (ctx) => {
    const phase = walking ? (frame / WALK_FRAMES) * Math.PI * 2 : 0;
    const swing = Math.sin(phase) * 4;
    const lift = walking ? Math.abs(Math.cos(phase)) * 1.5 : 0;
    const by = -lift + (pose?.crouch ?? 0); // body offset
    const tw = pal.build === 'broad' ? 10.5 : 8; // torso half-width
    const hx = pal.build === 'stooped' ? 3 : 0; // head pushed forward when stooped
    const hd = pal.build === 'stooped' ? 4 : 0; // …and lowered
    const ol = 'rgba(25,15,10,0.9)';

    if (pal.cape) {
      poly(ctx, [{ x: -7, y: by - 34 }, { x: 7, y: by - 34 }, { x: 10 - swing * 0.4, y: by - 8 }, { x: -12 - swing * 0.6, y: by - 6 }], pal.cape, ol, 1.2);
    }
    if (pal.sword) {
      // Blade across the back, hilt over the shoulder.
      ctx.strokeStyle = '#cfd6e0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-9, by - 12);
      ctx.lineTo(8, by - 40);
      ctx.stroke();
      ctx.strokeStyle = '#7a4a1e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(8, by - 40);
      ctx.lineTo(11, by - 45);
      ctx.stroke();
      ctx.fillStyle = '#e0b04a';
      ctx.fillRect(5, by - 40, 6, 2);
    }
    // Legs (alternating swing).
    const leg = (x: number, s: number, back: boolean) => {
      ctx.fillStyle = back ? shade(pal.pants, 0.8) : pal.pants;
      ctx.strokeStyle = ol;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.rect(x + s * 0.5 - 2.5, by - 15, 5, 11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pal.boots;
      ctx.beginPath();
      ctx.rect(x + s - 3, -5 - (s > 0 ? lift : 0), 7, 5);
      ctx.fill();
      ctx.stroke();
    };
    const st = pose?.stance ?? 0;
    leg(-3 - st, -swing, true);
    leg(3 + st, swing, false);
    if (pal.robe) {
      // A long robe swaying with the step, boots peeking out.
      const g2 = ctx.createLinearGradient(-tw, 0, tw, 0);
      g2.addColorStop(0, shade(pal.tunic, 1.1));
      g2.addColorStop(1, shade(pal.tunic, 0.78));
      poly(ctx, [{ x: -tw - 1, y: by - 20 }, { x: tw + 1, y: by - 20 }, { x: tw + 5 + swing * 0.5, y: by - 3 }, { x: -tw - 5 + swing * 0.5, y: by - 3 }], g2, ol, 1.2);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(-1, by - 18, 2, 14);
    }
    // Back arm.
    const armDraw = (sx: number, ang: number, color: string, hand: boolean) => {
      ctx.save();
      ctx.translate(sx, by - 30 + hd);
      ctx.rotate(ang);
      ctx.fillStyle = color;
      ctx.strokeStyle = ol;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.rect(-2, -1, 4, 12);
      ctx.fill();
      ctx.stroke();
      // Bracer, and the hand.
      ctx.fillStyle = pal.trim ?? shade(color, 0.8);
      ctx.fillRect(-2, 6, 4, 2.2);
      ctx.fillStyle = pal.skin;
      ctx.beginPath();
      ctx.rect(-2, 10, 4, 3.4);
      ctx.fill();
      ctx.stroke();
      void hand;
      ctx.restore();
    };
    const armB = pose?.armB ?? -swing * 0.07;
    const armF = pose?.armF ?? swing * 0.07;
    armDraw(-tw - 1, armB, shade(pal.tunic, 0.75), false);
    // Torso with side shading and belt.
    const tg = ctx.createLinearGradient(-8, 0, 8, 0);
    tg.addColorStop(0, shade(pal.tunic, 1.12));
    tg.addColorStop(1, shade(pal.tunic, 0.78));
    poly(ctx, [{ x: -tw, y: by - 33 + hd }, { x: tw, y: by - 33 + hd }, { x: tw + 1, y: by - 14 }, { x: -tw - 1, y: by - 14 }], tg, ol, 1.2);
    // Shoulder highlight and a seam, so the torso is not a flat slab.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(-tw + 1, by - 32 + hd, tw * 0.8, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(tw - 3, by - 30 + hd, 2, 15);
    if (pal.trim) {
      ctx.fillStyle = pal.trim;
      ctx.fillRect(-tw, by - 33 + hd, tw * 2, 2.2);
    }
    if (pal.apron) poly(ctx, [{ x: -5, y: by - 28 }, { x: 5, y: by - 28 }, { x: 6, y: by - 10 }, { x: -6, y: by - 10 }], '#4a3424', ol, 1);
    ctx.fillStyle = '#3b2616';
    ctx.fillRect(-9, by - 18, 18, 3);
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(-1.5, by - 18, 3, 3);
    // Front arm.
    armDraw(tw + 1, armF, pal.tunic, true);
    if (pal.staff) {
      ctx.strokeStyle = '#8a6a3a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(12, by - 2);
      ctx.lineTo(12, by - 52);
      ctx.stroke();
      ctx.fillStyle = '#e9c46a';
      ctx.beginPath();
      ctx.arc(12, by - 54, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ol;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    // Head.
    ctx.save();
    ctx.translate(hx, 0);
    const hy = by - 42 + hd;
    ctx.fillStyle = pal.skin;
    ctx.strokeStyle = ol;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, hy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Hair: back volume + fringe.
    ctx.fillStyle = pal.hair;
    ctx.beginPath();
    ctx.arc(-1, hy - 2, 9.5, Math.PI * 0.95, Math.PI * 2.05);
    ctx.lineTo(9, hy - 1);
    ctx.lineTo(4, hy - 4);
    ctx.lineTo(1, hy - 1);
    ctx.lineTo(-3, hy - 4);
    ctx.lineTo(-9, hy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = shade(pal.hair, 1.3);
    ctx.fillRect(-4, hy - 10, 5, 2);
    // Eyes (facing right) and a blush.
    ctx.fillStyle = '#1d1410';
    ctx.fillRect(3, hy, 2, 3);
    ctx.fillRect(-2, hy, 2, 3);
    ctx.fillStyle = 'rgba(230,110,90,0.35)';
    ctx.fillRect(4, hy + 4, 3, 1.5);
    if (pal.beard) {
      ctx.fillStyle = pal.hair;
      ctx.beginPath();
      ctx.moveTo(-7, hy + 2);
      ctx.quadraticCurveTo(1, hy + 16, 9, hy + 2);
      ctx.lineTo(6, hy + 5);
      ctx.lineTo(-4, hy + 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    if (pal.hat === 'straw') {
      ctx.fillStyle = pal.hatColor ?? '#d9c28a';
      ctx.beginPath();
      ctx.ellipse(0, hy - 6, 15, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-7, hy - 7);
      ctx.lineTo(0, hy - 16);
      ctx.lineTo(7, hy - 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (pal.hat === 'hood') {
      ctx.fillStyle = pal.hatColor ?? '#3d6fb5';
      ctx.beginPath();
      ctx.arc(0, hy - 1, 11, Math.PI * 0.9, Math.PI * 2.1);
      ctx.lineTo(10, hy + 8);
      ctx.lineTo(7, hy + 2);
      ctx.lineTo(7, hy - 4);
      ctx.lineTo(-7, hy - 4);
      ctx.lineTo(-7, hy + 2);
      ctx.lineTo(-10, hy + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Neck scarf, headband, helmets, long beard.
    if (pal.scarf) {
      ctx.fillStyle = pal.scarf;
      ctx.fillRect(-7, hy + 7, 14, 4);
      ctx.fillRect(-8 - swing * 0.2, hy + 9, 4, 8);
    }
    if (pal.headband) {
      ctx.fillStyle = pal.headband;
      ctx.fillRect(-9, hy - 4, 18, 3);
    }
    if (pal.longBeard) {
      ctx.fillStyle = pal.hair;
      ctx.beginPath();
      ctx.moveTo(-8, hy + 3);
      ctx.quadraticCurveTo(0, hy + 30, 8, hy + 3);
      ctx.lineTo(4, hy + 8);
      ctx.lineTo(-4, hy + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    if (pal.helmet) {
      const mine = pal.helmet === 'mining';
      ctx.fillStyle = mine ? '#d9a21f' : '#aab1bd';
      ctx.beginPath();
      ctx.arc(0, hy - 2, 10, Math.PI, Math.PI * 2);
      ctx.lineTo(10, hy + 1);
      ctx.lineTo(-10, hy + 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = mine ? '#a77a14' : '#8a919c';
      ctx.fillRect(-10, hy - 1, 20, 2.5);
      if (mine) {
        ctx.fillStyle = '#fff3b0';
        ctx.beginPath();
        ctx.arc(7, hy - 7, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,240,160,0.3)';
        ctx.beginPath();
        ctx.arc(7, hy - 7, 7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#aab1bd';
        ctx.fillRect(2, hy, 3, 8); // nose guard
        poly(ctx, [{ x: -2, y: hy - 12 }, { x: 0, y: hy - 18 }, { x: 2, y: hy - 12 }], '#c0392b', ol, 1); // plume
      }
    }
    ctx.restore();
    // Held and carried things, over everything.
    const hxp = tw + 1 - Math.sin(armF) * 12;
    const hyp = by - 30 + hd + Math.cos(armF) * 12;
    if (pal.prop === 'hammer') {
      ctx.strokeStyle = '#6b4423';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hxp, hyp + 3);
      ctx.lineTo(hxp + 9, hyp - 20);
      ctx.stroke();
      poly(ctx, [{ x: hxp + 3, y: hyp - 23 }, { x: hxp + 16, y: hyp - 27 }, { x: hxp + 18, y: hyp - 18 }, { x: hxp + 5, y: hyp - 14 }], '#8a919c', ol, 1.2);
    } else if (pal.prop === 'hoe') {
      ctx.strokeStyle = '#8a6a3a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(hxp, hyp + 6);
      ctx.lineTo(hxp + 8, hyp - 38);
      ctx.stroke();
      poly(ctx, [{ x: hxp + 8, y: hyp - 38 }, { x: hxp + 17, y: hyp - 36 }, { x: hxp + 16, y: hyp - 32 }, { x: hxp + 8, y: hyp - 33 }], '#9aa3ad', ol, 1);
    } else if (pal.prop === 'spear') {
      ctx.strokeStyle = '#8a6a3a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(hxp + 1, hyp + 10);
      ctx.lineTo(hxp + 3, hyp - 46);
      ctx.stroke();
      poly(ctx, [{ x: hxp + 3, y: hyp - 56 }, { x: hxp + 6, y: hyp - 46 }, { x: hxp, y: hyp - 46 }], '#cfd6e0', ol, 1);
    } else if (pal.prop === 'pickaxe') {
      ctx.strokeStyle = '#6b4423';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(hxp, hyp + 4);
      ctx.lineTo(hxp + 8, hyp - 26);
      ctx.stroke();
      ctx.strokeStyle = '#9aa3ad';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hxp - 3, hyp - 28);
      ctx.quadraticCurveTo(hxp + 8, hyp - 36, hxp + 19, hyp - 27);
      ctx.stroke();
    } else if (pal.prop === 'cane') {
      ctx.strokeStyle = '#7a5a30';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(hxp + 1, hyp + 10);
      ctx.lineTo(hxp + 2, hyp - 18);
      ctx.quadraticCurveTo(hxp + 2, hyp - 24, hxp + 7, hyp - 22);
      ctx.stroke();
    } else if (pal.prop === 'basket') {
      ctx.fillStyle = '#b98650';
      ctx.beginPath();
      ctx.ellipse(-tw - 3, by - 12, 6, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5fae5a';
      for (const dx of [-3, 0, 3]) ctx.fillRect(-tw - 5 + dx, by - 19, 2, 5);
    } else if (pal.prop === 'satchel') {
      ctx.strokeStyle = '#4a3424';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-tw + 1, by - 32 + hd);
      ctx.lineTo(tw - 1, by - 14);
      ctx.stroke();
      poly(ctx, [{ x: tw - 5, y: by - 18 }, { x: tw + 4, y: by - 18 }, { x: tw + 4, y: by - 8 }, { x: tw - 5, y: by - 8 }], '#8a5a30', ol, 1);
      ctx.fillStyle = '#e0b04a';
      ctx.fillRect(tw - 1, by - 15, 3, 2);
    }
    if (pal.shield) {
      ctx.fillStyle = '#4a5f8a';
      ctx.beginPath();
      ctx.ellipse(-tw - 4, by - 22, 6, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ol;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#e0b04a';
      ctx.fillRect(-tw - 5, by - 25, 2, 6);
    }
  });
}

/** Mirror a sprite horizontally (for left-facing characters). */
export function mirror(s: Sprite): Sprite {
  const c = makeCanvas(s.canvas.width, s.canvas.height);
  const ctx = c.getContext('2d')!;
  ctx.translate(c.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(s.canvas, 0, 0);
  return { canvas: c, ax: c.width - s.ax, ay: s.ay };
}

// ── Effects ────────────────────────────────────────────────────────────────

/** Soft round glow; drawn with 'lighter' compositing for light, 'source-over' for smoke. */
export function glowSprite(scale: number, radius: number, hex: string, core = 0): Sprite {
  return makeSprite(scale, { left: radius, right: radius, top: radius, bottom: radius }, (ctx) => {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    g.addColorStop(0, shade(hex, 1, 1));
    if (core > 0) g.addColorStop(core, shade(hex, 1, 0.8));
    g.addColorStop(0.5, shade(hex, 1, 0.3));
    g.addColorStop(1, shade(hex, 1, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** Ground shadow blob under characters and loot. */
export function shadowSprite(scale: number, rx: number, ry: number): Sprite {
  return makeSprite(scale, { left: rx, right: rx, top: ry, bottom: ry }, (ctx) => {
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, 'rgba(0,0,0,0.45)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.25)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** Vertical light pillar over loot, coloured by rarity. */
export function beamSprite(scale: number, color: string, height: number): Sprite {
  return makeSprite(scale, { left: 14, right: 14, top: height, bottom: 4 }, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, -height);
    g.addColorStop(0, shade(color, 1, 0.9));
    g.addColorStop(0.4, shade(color, 1, 0.35));
    g.addColorStop(1, shade(color, 1, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-4, -height, 8, height);
    ctx.globalAlpha = 0.5;
    ctx.fillRect(-10, -height * 0.6, 20, height * 0.6);
  });
}

export function gemSprite(scale: number, color: string): Sprite {
  return makeSprite(scale, { left: 10, right: 10, top: 14, bottom: 14 }, (ctx) => {
    poly(ctx, [{ x: 0, y: -11 }, { x: 7, y: -2 }, { x: 0, y: 11 }, { x: -7, y: -2 }], color, 'rgba(0,0,0,0.6)', 1.2);
    poly(ctx, [{ x: 0, y: -11 }, { x: 7, y: -2 }, { x: 0, y: -2 }], shade(color, 1.35));
    poly(ctx, [{ x: 0, y: -2 }, { x: 7, y: -2 }, { x: 0, y: 11 }], shade(color, 0.7));
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(-3, -6, 2, 2);
  });
}

/** "!" speech bubble shown over NPCs you can talk to. */
export function talkSprite(scale: number): Sprite {
  return makeSprite(scale, { left: 11, right: 11, top: 13, bottom: 13 }, (ctx) => {
    ctx.fillStyle = '#fff6d8';
    ctx.strokeStyle = 'rgba(30,20,10,0.85)';
    ctx.lineWidth = 1.5;
    // Hand-built rounded rect + tail (CanvasRenderingContext2D.roundRect is
    // missing from the WebKit in older macOS releases DevTool supports).
    ctx.beginPath();
    ctx.moveTo(-4, -11);
    ctx.arcTo(9, -11, 9, 5, 5);
    ctx.arcTo(9, 5, -9, 5, 5);
    ctx.lineTo(3, 5);
    ctx.lineTo(0, 10);
    ctx.lineTo(-3, 5);
    ctx.arcTo(-9, 5, -9, -11, 5);
    ctx.arcTo(-9, -11, 9, -11, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-1.5, -8, 3, 7);
    ctx.fillRect(-1.5, 0, 3, 2.5);
  });
}

/**
 * Pre-sheared copies of a sprite for wind sway: frame i leans by
 * k = kMax·(2i/(n−1) − 1), anchored at the sprite's base. Picking a frame is
 * a plain 1:1 blit; shearing at draw time forces the slow resampling path.
 */
export function swayFrames(s: Sprite, kMax: number, n: number): Sprite[] {
  const pad = Math.ceil(kMax * s.ay) + 1;
  const frames: Sprite[] = [];
  for (let i = 0; i < n; i++) {
    const k = kMax * ((2 * i) / (n - 1) - 1);
    const c = makeCanvas(s.canvas.width + pad * 2, s.canvas.height);
    const ctx = c.getContext('2d')!;
    // x' = x − k·(y − ay): pixels above the base move by k per pixel of height.
    ctx.setTransform(1, 0, -k, 1, pad + k * s.ay, 0);
    ctx.drawImage(s.canvas, 0, 0);
    frames.push({ canvas: c, ax: s.ax + pad, ay: s.ay });
  }
  return frames;
}

// ── Farming ────────────────────────────────────────────────────────────────

/** Tilled soil for one plot tile; `wet` is darker with a sheen. */
export function soilSprite(scale: number, wet: boolean, variant: number): Sprite {
  const r = rng(variant * 97 + (wet ? 5 : 1));
  return makeSprite(scale, { left: 34, right: 34, top: 18, bottom: 18 }, (ctx) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, -TILE_H / 2 + 1.5);
    ctx.lineTo(TILE_W / 2 - 3, 0);
    ctx.lineTo(0, TILE_H / 2 - 1.5);
    ctx.lineTo(-TILE_W / 2 + 3, 0);
    ctx.closePath();
    const base = wet ? '#4a3322' : '#7a5636';
    ctx.fillStyle = base;
    ctx.fill();
    ctx.strokeStyle = shade(base, 0.7);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.clip();
    // Furrows along the tile's x axis, each with a lit ridge.
    for (let i = -3; i <= 3; i++) {
      const a = iso(-0.5, i / 7);
      const b = iso(0.5, i / 7);
      ctx.strokeStyle = shade(base, 0.72);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + 1);
      ctx.lineTo(b.x, b.y + 1);
      ctx.stroke();
      ctx.strokeStyle = shade(base, wet ? 1.25 : 1.3);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - 1);
      ctx.lineTo(b.x, b.y - 1);
      ctx.stroke();
    }
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = shade(base, 0.8 + r() * 0.5);
      ctx.fillRect((r() - 0.5) * 50, (r() - 0.5) * 20, 1.5, 1.5);
    }
    if (wet) {
      ctx.fillStyle = 'rgba(170,200,255,0.18)';
      ctx.beginPath();
      ctx.ellipse(-6, -3, 12, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });
}

export const CROP_STAGES = 4;

/**
 * A crop at a growth stage: 0 seedling mound, 1 sprout, 2 growing, 3 ripe.
 * Ripe art is specific per crop id; unknown crops get a generic bush.
 */
export function cropSprite(scale: number, crop: { id: string; color: string; leaf: string }, stage: number): Sprite {
  return outlined(cropRaw(scale, crop, stage), scale, 0.9);
}
function cropRaw(scale: number, crop: { id: string; color: string; leaf: string }, stage: number): Sprite {
  return makeSprite(scale, { left: 28, right: 28, top: 52, bottom: 10 }, (ctx) => {
    const leaf = crop.leaf;
    const ol = 'rgba(25,30,15,0.75)';
    const blade = (x: number, y: number, len: number, lean: number, w = 3.2, col = leaf) => {
      ctx.fillStyle = col;
      ctx.strokeStyle = ol;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x - w / 2, y);
      ctx.quadraticCurveTo(x + lean * 0.4 - w, y - len * 0.6, x + lean, y - len);
      ctx.quadraticCurveTo(x + lean * 0.4 + w, y - len * 0.6, x + w / 2, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };
    // Soil mound under every stage.
    ctx.fillStyle = 'rgba(40,25,15,0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    if (stage === 0) {
      blade(-1, 0, 6, -2, 2.4);
      blade(1, 0, 6, 2, 2.4);
      return;
    }
    if (stage === 1) {
      blade(-2, 0, 11, -5);
      blade(2, 0, 12, 5);
      blade(0, 0, 9, 0, 2.6, shade(leaf, 1.2));
      return;
    }
    const big = stage === 3;
    switch (crop.id) {
      case 'wheat': {
        for (let i = -3; i <= 3; i++) {
          const h = (big ? 30 : 20) + ((i * 7) % 5);
          ctx.strokeStyle = big ? shade(crop.color, 0.8) : leaf;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(i * 2.2, 0);
          ctx.lineTo(i * 2.2 + i * 0.6, -h);
          ctx.stroke();
          if (big) {
            ctx.fillStyle = crop.color;
            ctx.beginPath();
            ctx.ellipse(i * 2.2 + i * 0.6, -h - 4, 2, 5, i * 0.08, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        return;
      }
      case 'tomato': {
        ctx.strokeStyle = '#7a5a36';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -34);
        ctx.stroke();
        for (const [x, y, s] of [[-8, -10, -1], [8, -16, 1], [-7, -24, -1], [7, -30, 1]] as const) blade(0, y + 4, 12, s * 9, 4);
        if (big) {
          for (const [x, y] of [[-6, -14], [6, -20], [-4, -28], [5, -9]] as const) {
            ctx.fillStyle = crop.color;
            ctx.strokeStyle = ol;
            ctx.beginPath();
            ctx.arc(x, y, 3.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = 'rgba(255,255,255,0.6)';
            ctx.fillRect(x - 1.5, y - 2, 1.2, 1.2);
          }
        }
        return;
      }
      case 'pumpkin': {
        for (const [x, s] of [[-9, -1], [9, 1], [0, 0]] as const) blade(x * 0.6, 0, big ? 10 : 14, s * 10, 6);
        if (big) {
          ctx.strokeStyle = ol;
          for (const [dx, f] of [[-7, 0.85], [7, 0.85], [0, 1]] as const) {
            ctx.fillStyle = shade(crop.color, f);
            ctx.beginPath();
            ctx.ellipse(dx, -7, 8, 7.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.fillStyle = '#5a3d1e';
          ctx.fillRect(-1.2, -17, 2.4, 4);
        } else {
          ctx.fillStyle = shade(crop.color, 0.7);
          ctx.beginPath();
          ctx.arc(2, -3, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        return;
      }
      default: {
        // Root crops (turnip): leaves on top, the bulb shows when ripe.
        if (big) {
          ctx.fillStyle = crop.color;
          ctx.strokeStyle = ol;
          ctx.beginPath();
          ctx.ellipse(0, -5, 6.5, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#b45a9c';
          ctx.beginPath();
          ctx.ellipse(0, -9, 5.5, 2.6, 0, Math.PI, 0);
          ctx.fill();
        }
        const top = big ? -10 : -1;
        blade(-3, top, big ? 16 : 14, -8, 4);
        blade(3, top, big ? 17 : 15, 8, 4);
        blade(0, top, big ? 19 : 16, 0, 4, shade(leaf, 1.15));
      }
    }
  });
}

/** A falling raindrop streak (slanted by the wind). */
export function rainSprite(scale: number): Sprite {
  return makeSprite(scale, { left: 4, right: 4, top: 18, bottom: 1 }, (ctx) => {
    const g = ctx.createLinearGradient(0, -18, 0, 0);
    g.addColorStop(0, 'rgba(190,210,255,0)');
    g.addColorStop(1, 'rgba(200,220,255,0.8)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(3, -18);
    ctx.lineTo(0, 0);
    ctx.stroke();
  });
}

/** "Ready" bubble over a workshop with finished goods. */
export function readySprite(scale: number): Sprite {
  return makeSprite(scale, { left: 12, right: 12, top: 13, bottom: 13 }, (ctx) => {
    ctx.fillStyle = '#e9f9e3';
    ctx.strokeStyle = 'rgba(20,40,15,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -2, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#2f9e44';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.lineTo(-1, 2);
    ctx.lineTo(5, -6);
    ctx.stroke();
  });
}

/** Little wooden "for rent" sign planted on free land. */
export function signSprite(scale: number): Sprite {
  return makeSprite(scale, { left: 16, right: 16, top: 34, bottom: 4 }, (ctx) => {
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(-1.5, -22, 3, 22);
    poly(ctx, [{ x: -12, y: -32 }, { x: 12, y: -32 }, { x: 12, y: -20 }, { x: -12, y: -20 }], '#c9a26a', 'rgba(30,20,10,0.8)', 1.2);
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(-8, -28, 16, 1.5);
    ctx.fillRect(-8, -24.5, 11, 1.5);
  });
}

// ── The wilds ──────────────────────────────────────────────────────────────

function deadTreeArt(scale: number, seed: number): PropArt {
  const r = rng(seed);
  const sprite = makeSprite(scale, { left: 34, right: 34, top: 92, bottom: 10 }, (ctx) => {
    // A black, thorny dead tree: bent trunk and clawing branches.
    ctx.strokeStyle = '#1b1614';
    ctx.lineCap = 'round';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-4 + r() * 8, -30, (r() - 0.5) * 10, -58);
    ctx.stroke();
    const branch = (x: number, y: number, len: number, a: number, w: number, depth: number) => {
      const x2 = x + Math.cos(a) * len;
      const y2 = y + Math.sin(a) * len;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      if (depth > 0) {
        branch(x2, y2, len * 0.65, a - 0.5 - r() * 0.3, w * 0.6, depth - 1);
        branch(x2, y2, len * 0.6, a + 0.4 + r() * 0.3, w * 0.6, depth - 1);
      }
    };
    branch(0, -48, 20, -2.4, 4, 2);
    branch(0, -54, 22, -0.8, 4, 2);
    branch(0, -60, 18, -1.6, 3.5, 2);
    // Thorns.
    ctx.fillStyle = '#2b201c';
    for (let i = 0; i < 14; i++) ctx.fillRect((r() - 0.5) * 50, -40 - r() * 46, 2, 2);
  });
  return { sprite };
}

function campArt(scale: number): PropArt {
  const sprite = makeSprite(scale, { left: 50, right: 50, top: 52, bottom: 16 }, (ctx) => {
    // A torn tent and a cold fire ring: the camp of someone summoned before.
    poly(ctx, [{ x: -40, y: 6 }, { x: -6, y: -40 }, { x: 22, y: 4 }], '#6e6150', OUTLINE, 1.5);
    poly(ctx, [{ x: -6, y: -40 }, { x: 22, y: 4 }, { x: 34, y: -6 }, { x: 6, y: -46 }], '#57493b', OUTLINE, 1.5);
    poly(ctx, [{ x: -18, y: 2 }, { x: -6, y: -22 }, { x: 4, y: 3 }], '#241c16');
    ctx.strokeStyle = '#3a2d22';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -40);
    ctx.lineTo(-8, -48);
    ctx.stroke();
    // Fire ring with a few embers.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.fillStyle = '#7d7a73';
      ctx.beginPath();
      ctx.ellipse(36 + Math.cos(a) * 9, 8 + Math.sin(a) * 4.5, 3, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#2a2420';
    ctx.beginPath();
    ctx.ellipse(36, 8, 6, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff8a3c';
    ctx.fillRect(34, 7, 2, 1.5);
    ctx.fillRect(38, 8, 1.5, 1.5);
    // A broken sword stuck in the ground.
    ctx.strokeStyle = '#b8bcc4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-34, 10);
    ctx.lineTo(-30, -6);
    ctx.stroke();
    ctx.strokeStyle = '#5a3f28';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-36, -2);
    ctx.lineTo(-26, 0);
    ctx.stroke();
  });
  return { sprite };
}

function bushArt(scale: number, seed: number): PropArt {
  const r = rng(seed);
  const sprite = makeSprite(scale, { left: 22, right: 22, top: 30, bottom: 8 }, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 9; i++) {
      const x = (r() - 0.5) * 22;
      const y = -6 - r() * 12;
      ctx.fillStyle = r() > 0.5 ? '#3f8a4a' : '#2f6e3a';
      ctx.beginPath();
      ctx.ellipse(x, y, 7, 5, (r() - 0.5) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Pale herb flowers: what you pick.
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#e9f5c9' : '#b5e0ff';
      ctx.beginPath();
      ctx.arc((r() - 0.5) * 22, -8 - r() * 12, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return { sprite };
}

function oreArt(scale: number, seed: number): PropArt {
  const r = rng(seed);
  const sprite = makeSprite(scale, { left: 32, right: 32, top: 44, bottom: 14 }, (ctx) => {
    const stones: [number, number, number, number][] = [
      [-8, -4, 14, 12],
      [9, -2, 12, 10],
    ];
    for (const [x, y, rx, ry] of stones) {
      ctx.fillStyle = '#4c4a4f';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(x, y - ry * 0.6, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#625f66';
      ctx.beginPath();
      ctx.ellipse(x - rx * 0.15, y - ry * 0.85, rx * 0.8, ry * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Rusty iron veins.
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = r() > 0.4 ? '#c0703a' : '#e3a06a';
      ctx.fillRect(-18 + r() * 34, -20 + r() * 16, 3, 2);
    }
  });
  return { sprite };
}

function lairArt(scale: number): PropArt {
  const sprite = makeSprite(scale, { left: 40, right: 40, top: 60, bottom: 16 }, (ctx) => {
    // A ring of charred stakes around a hollow of embers.
    ctx.fillStyle = 'rgba(255,90,30,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 30, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const x = Math.cos(a) * 28;
      const y = Math.sin(a) * 11;
      poly(ctx, [{ x: x - 3, y }, { x: x + 3, y }, { x: x + 1, y: y - 26 - (i % 3) * 6 }], '#17110f', OUTLINE);
    }
  });
  return { sprite };
}

/** Monster sprite, frame 0–3 (idle bounce / pulse), `flash` = winding up an attack. */
/** Bigger, named variants: a base drawing plus extra pieces drawn over it (horns, armour, crystals). */
const MONSTER_VARIANTS: Record<string, { base: string; pad: { top: number; side: number }; deco: (ctx: Ctx, flash: boolean, t: number) => void }> = {
  alpha_wolf: {
    base: 'wolf',
    pad: { top: 14, side: 6 },
    deco: (ctx, flash, t) => {
      // A bristling silver mane, a scar over the eye, burning eyes.
      ctx.fillStyle = flash ? '#ffd0c0' : '#c9d3e0';
      ctx.strokeStyle = '#11131a';
      ctx.lineWidth = 1;
      for (let i = 0; i < 6; i++) {
        const x = -13 + i * 4.6;
        poly(ctx, [{ x: x - 2.4, y: -19 + (i > 3 ? 3 : 0) }, { x: x + 0.6 + Math.sin(t) * 0.4, y: -29 - (i === 3 ? 4 : 0) }, { x: x + 3, y: -19 + (i > 3 ? 3 : 0) }], ctx.fillStyle, '#11131a', 1);
      }
      ctx.strokeStyle = '#d33';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(14, -25);
      ctx.lineTo(18, -17);
      ctx.stroke();
      ctx.fillStyle = flash ? '#ffef6a' : '#ff3b2b';
      ctx.fillRect(16, -21, 3, 2.4);
      ctx.fillStyle = 'rgba(255,60,40,0.35)';
      ctx.beginPath();
      ctx.arc(17.5, -20, 4.5, 0, Math.PI * 2);
      ctx.fill();
    },
  },
  titan: {
    base: 'golem',
    pad: { top: 18, side: 8 },
    deco: (ctx, flash, t) => {
      // Crystal spurs on the shoulders and back, glowing runes, moss in the cracks.
      const crys = flash ? '#ffd0c0' : '#7fe3ff';
      for (const [x, h, w] of [[-17, 13, 4], [-12.5, 18, 4.5], [12.5, 17, 4.5], [17, 12, 4]] as const) {
        poly(ctx, [{ x: x - w, y: -41 }, { x, y: -41 - h }, { x: x + w, y: -41 }], crys, '#1b3b4a', 1);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(x - 0.6, -41 - h * 0.8, 1.2, h * 0.5);
      }
      const glow = 0.6 + Math.sin(t) * 0.3;
      ctx.strokeStyle = `rgba(127,227,255,${glow})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-6, -33);
      ctx.lineTo(0, -37);
      ctx.lineTo(6, -33);
      ctx.moveTo(0, -37);
      ctx.lineTo(0, -24);
      ctx.moveTo(-5, -28);
      ctx.lineTo(5, -28);
      ctx.stroke();
      ctx.fillStyle = 'rgba(80,150,70,0.8)';
      for (const [x, y, w] of [[-13, -40, 5], [8, -43, 4], [-20, -22, 4], [20, -26, 4], [-9, -4, 5]] as const) ctx.fillRect(x, y, w, 2);
    },
  },
  cinder_lord: {
    base: 'ember_eater',
    pad: { top: 26, side: 12 },
    deco: (ctx, flash, t) => {
      // Curved horns, a crown of flames, glowing cracks down the body.
      const horn = flash ? '#fff1a0' : '#d9d0c0';
      for (const sd of [-1, 1]) {
        ctx.fillStyle = horn;
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(sd * 10, -86);
        ctx.quadraticCurveTo(sd * 26, -92, sd * 24, -112);
        ctx.quadraticCurveTo(sd * 18, -98, sd * 6, -92);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      for (let i = 0; i < 5; i++) {
        const x = -12 + i * 6;
        const h = 10 + Math.sin(t * 2 + i * 1.7) * 4 + (i === 2 ? 6 : 0);
        const g = ctx.createLinearGradient(0, -90, 0, -90 - h);
        g.addColorStop(0, 'rgba(255,200,60,0.95)');
        g.addColorStop(1, 'rgba(255,60,20,0)');
        poly(ctx, [{ x: x - 3, y: -90 }, { x, y: -90 - h }, { x: x + 3, y: -90 }], g);
      }
      ctx.strokeStyle = `rgba(255,150,50,${0.65 + Math.sin(t) * 0.25})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-14, -70);
      ctx.lineTo(-18, -56);
      ctx.lineTo(-14, -40);
      ctx.moveTo(14, -68);
      ctx.lineTo(19, -54);
      ctx.lineTo(15, -36);
      ctx.moveTo(-6, -24);
      ctx.lineTo(0, -16);
      ctx.lineTo(7, -24);
      ctx.stroke();
    },
  },
  knight: {
    base: 'skeleton_nobow',
    pad: { top: 14, side: 8 },
    deco: (ctx, flash) => {
      // Helmet with a plume, pauldron, kite shield and a blade.
      const steel = flash ? '#ffb0a0' : '#aab1bd';
      ctx.strokeStyle = '#181018';
      ctx.lineWidth = 1.2;
      ctx.fillStyle = steel;
      ctx.beginPath();
      ctx.arc(0, -36, 7.6, Math.PI, Math.PI * 2);
      ctx.lineTo(7.6, -33);
      ctx.lineTo(-7.6, -33);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#181018';
      ctx.fillRect(-4.5, -37, 9, 2);
      poly(ctx, [{ x: -1.5, y: -43 }, { x: 0.5, y: -52 }, { x: 4, y: -44 }], '#c0392b', '#181018', 1);
      ctx.fillStyle = steel;
      ctx.beginPath();
      ctx.ellipse(-6.5, -27, 4.6, 3.4, 0, 0, Math.PI * 2);
      ctx.ellipse(6.5, -27, 4.6, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      poly(ctx, [{ x: -15, y: -29 }, { x: -6, y: -29 }, { x: -6, y: -17 }, { x: -10.5, y: -10 }, { x: -15, y: -17 }], flash ? '#c06060' : '#3f5f9a', '#181018', 1.2);
      ctx.fillStyle = '#e0b04a';
      ctx.fillRect(-11.5, -26, 2, 8);
      ctx.fillRect(-14, -22.5, 7, 2);
      ctx.strokeStyle = '#d8dee8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(10, -20);
      ctx.lineTo(15, -46);
      ctx.stroke();
      ctx.strokeStyle = '#e0b04a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(7, -23);
      ctx.lineTo(13, -21);
      ctx.stroke();
    },
  },
};

export function monsterSprite(scale: number, kind: string, frame: number, flash: boolean, tint?: string, m = 1): Sprite {
  const pixel = kind;
  if (hasPixelMonster(pixel)) {
    let sp = pixelMonster(scale, pixel, frame, flash, m);
    if (tint) {
      const c = makeCanvas(sp.canvas.width, sp.canvas.height);
      const g = c.getContext('2d')!;
      g.filter = tint;
      g.drawImage(sp.canvas, 0, 0);
      sp = { canvas: c, ax: sp.ax, ay: sp.ay };
    }
    return sp;
  }
  const variant = MONSTER_VARIANTS[kind];
  let raw = monsterRaw(scale, variant?.base ?? kind, frame, flash);
  if (tint) {
    // A variant of a base look: the same drawing through a CSS colour filter.
    const c = makeCanvas(raw.canvas.width, raw.canvas.height);
    const g = c.getContext('2d')!;
    g.filter = tint;
    g.drawImage(raw.canvas, 0, 0);
    raw = { canvas: c, ax: raw.ax, ay: raw.ay };
  }
  if (variant) {
    // A larger canvas, the base drawn in, then the extra pieces in true colours.
    const padT = Math.round(variant.pad.top * scale);
    const padS = Math.round(variant.pad.side * scale);
    const c = makeCanvas(raw.canvas.width + padS * 2, raw.canvas.height + padT);
    const g = c.getContext('2d')!;
    g.drawImage(raw.canvas, padS, padT);
    g.save();
    g.scale(scale, scale);
    g.translate((raw.ax + padS) / scale, (raw.ay + padT) / scale);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    variant.deco(g, flash, (frame / 4) * Math.PI * 2);
    g.restore();
    raw = { canvas: c, ax: raw.ax + padS, ay: raw.ay + padT };
  }
  return outlined(raw, scale, 1.2);
}
function monsterRaw(scale: number, kind: string, frame: number, flash: boolean): Sprite {
  const t = (frame / 4) * Math.PI * 2;
  if (kind === 'slime') {
    const sq = Math.sin(t) * 0.12;
    return makeSprite(scale, { left: 18, right: 18, top: 28, bottom: 4 }, (ctx) => {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      const w = 12 * (1 + sq);
      const h = 11 * (1 - sq);
      const g = ctx.createRadialGradient(-3, -h - 2, 1, 0, -h * 0.6, w + 4);
      g.addColorStop(0, flash ? '#ffb3a8' : '#9be0b4');
      g.addColorStop(1, flash ? '#c2362b' : '#2f7a5a');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#123326';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-w, 0);
      ctx.quadraticCurveTo(-w, -h * 1.7, 0, -h * 1.8);
      ctx.quadraticCurveTo(w, -h * 1.7, w, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0d1f17';
      ctx.fillRect(-5, -h * 1.1, 2.5, 3);
      ctx.fillRect(3, -h * 1.1, 2.5, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(-6, -h * 1.5, 3, 2);
    });
  }
  if (kind === 'wolf') {
    const leg = Math.sin(t) * 2.5;
    return makeSprite(scale, { left: 24, right: 24, top: 30, bottom: 4 }, (ctx) => {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      const fur = flash ? '#7a2b2b' : '#3a3f4f';
      ctx.strokeStyle = '#11131a';
      ctx.lineWidth = 2.5;
      for (const [x, d] of [[-9, leg], [-4, -leg], [6, -leg], [11, leg]] as const) {
        ctx.beginPath();
        ctx.moveTo(x, -10);
        ctx.lineTo(x + d, 0);
        ctx.stroke();
      }
      ctx.fillStyle = fur;
      ctx.beginPath();
      ctx.ellipse(0, -14, 15, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      // Head, ears, glowing eyes.
      ctx.beginPath();
      ctx.ellipse(15, -19, 7, 5.5, -0.2, 0, Math.PI * 2);
      ctx.fill();
      poly(ctx, [{ x: 12, y: -23 }, { x: 14, y: -30 }, { x: 16, y: -23 }], fur);
      poly(ctx, [{ x: 16, y: -23 }, { x: 19, y: -29 }, { x: 20, y: -22 }], fur);
      poly(ctx, [{ x: 20, y: -19 }, { x: 26, y: -17 }, { x: 20, y: -15 }], fur);
      ctx.fillStyle = flash ? '#ffef6a' : '#9fe8ff';
      ctx.fillRect(16, -21, 2.5, 2);
      // Tail.
      ctx.strokeStyle = fur;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-14, -15);
      ctx.quadraticCurveTo(-22, -20 + leg, -24, -12);
      ctx.stroke();
    });
  }
  if (kind === 'wraith') {
    const bob = Math.sin(t) * 2.5;
    return makeSprite(scale, { left: 18, right: 18, top: 46, bottom: 4 }, (ctx) => {
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      const g = ctx.createLinearGradient(0, -42, 0, -6);
      g.addColorStop(0, flash ? 'rgba(255,170,170,0.95)' : 'rgba(200,220,255,0.9)');
      g.addColorStop(1, 'rgba(90,110,160,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-11, -8 + bob);
      ctx.quadraticCurveTo(-13, -40 + bob, 0, -42 + bob);
      ctx.quadraticCurveTo(13, -40 + bob, 11, -8 + bob);
      for (let i = 0; i < 4; i++) ctx.lineTo(8 - i * 6, -4 + (i % 2) * -5 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#10142a';
      ctx.beginPath();
      ctx.ellipse(-4, -31 + bob, 2.2, 3, 0, 0, Math.PI * 2);
      ctx.ellipse(4, -31 + bob, 2.2, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  if (kind === 'bat') {
    const flap = Math.sin(t * 2);
    return makeSprite(scale, { left: 22, right: 22, top: 32, bottom: 4 }, (ctx) => {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 2, 0, 0, Math.PI * 2);
      ctx.fill();
      const body = flash ? '#7a2b2b' : '#3b3050';
      const wing = flash ? '#a04040' : '#554575';
      for (const sd of [-1, 1]) {
        ctx.fillStyle = wing;
        ctx.beginPath();
        ctx.moveTo(sd * 3, -18);
        ctx.quadraticCurveTo(sd * 12, -30 - flap * 7, sd * 20, -20 - flap * 9);
        ctx.quadraticCurveTo(sd * 15, -18 - flap * 4, sd * 13, -14);
        ctx.quadraticCurveTo(sd * 9, -17, sd * 6, -12);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.ellipse(0, -16, 5, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      poly(ctx, [{ x: -4, y: -20 }, { x: -5, y: -27 }, { x: -1, y: -22 }], body);
      poly(ctx, [{ x: 4, y: -20 }, { x: 5, y: -27 }, { x: 1, y: -22 }], body);
      ctx.fillStyle = flash ? '#ffef6a' : '#ff6a6a';
      ctx.fillRect(-3, -18, 2, 2);
      ctx.fillRect(1, -18, 2, 2);
    });
  }
  if (kind === 'skeleton' || kind === 'skeleton_nobow') {
    const leg = Math.sin(t) * 2;
    return makeSprite(scale, { left: 18, right: 22, top: 44, bottom: 4 }, (ctx) => {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      const bone = flash ? '#ffb0a0' : '#e8e2cc';
      ctx.strokeStyle = bone;
      ctx.lineCap = 'round';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-2, -14);
      ctx.lineTo(-2 + leg, 0);
      ctx.moveTo(2, -14);
      ctx.lineTo(2 - leg, 0);
      // Spine and ribs.
      ctx.moveTo(0, -14);
      ctx.lineTo(0, -29);
      ctx.stroke();
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-6, -17 - i * 4);
        ctx.lineTo(6, -17 - i * 4);
        ctx.stroke();
      }
      // Arms, the bow or blade in one hand.
      ctx.beginPath();
      ctx.moveTo(-5, -27);
      ctx.lineTo(-9, -16);
      ctx.moveTo(5, -27);
      ctx.lineTo(10, -20);
      ctx.stroke();
      if (kind === 'skeleton') {
        ctx.strokeStyle = '#8a6a3a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(14, -22, 8, -1.2, 1.2);
        ctx.stroke();
      }
      ctx.fillStyle = bone;
      ctx.beginPath();
      ctx.arc(0, -35, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? '#ffef6a' : '#181018';
      ctx.fillRect(-3.5, -37, 2.6, 3);
      ctx.fillRect(1, -37, 2.6, 3);
      ctx.fillRect(-2, -31, 4, 1.4);
    });
  }
  if (kind === 'golem') {
    const sway = Math.sin(t) * 1.2;
    return makeSprite(scale, { left: 30, right: 30, top: 56, bottom: 6 }, (ctx) => {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      const rock = flash ? '#8a4a40' : '#7d7f86';
      const dark = flash ? '#5a2a24' : '#55575e';
      const lite = flash ? '#c88a7a' : '#a7a9b2';
      ctx.fillStyle = dark;
      ctx.fillRect(-11, -14, 8, 14);
      ctx.fillRect(3, -14, 8, 14);
      ctx.fillStyle = rock;
      ctx.beginPath();
      ctx.moveTo(-15, -14);
      ctx.lineTo(-17, -36 + sway);
      ctx.lineTo(-8, -44 + sway);
      ctx.lineTo(8, -44 + sway);
      ctx.lineTo(17, -36 + sway);
      ctx.lineTo(15, -14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = lite;
      ctx.fillRect(-12, -40 + sway, 10, 4);
      // Fists.
      ctx.fillStyle = dark;
      ctx.fillRect(-26, -34 + sway, 10, 22);
      ctx.fillRect(16, -34 + sway, 10, 22);
      ctx.fillStyle = rock;
      ctx.fillRect(-27, -14, 12, 9);
      ctx.fillRect(15, -14, 12, 9);
      // Head and glowing eyes.
      ctx.fillStyle = rock;
      ctx.fillRect(-7, -54 + sway, 14, 11);
      ctx.fillStyle = flash ? '#fff1a0' : '#ffb347';
      ctx.fillRect(-5, -50 + sway, 3, 3);
      ctx.fillRect(2, -50 + sway, 3, 3);
      ctx.fillStyle = dark;
      ctx.fillRect(-3, -28 + sway, 6, 2);
      ctx.fillRect(-9, -22 + sway, 4, 2);
    });
  }
  // The ember eater: a hulking shadow with a furnace for a chest.
  const pulse = 0.5 + Math.sin(t) * 0.5;
  return makeSprite(scale, { left: 46, right: 46, top: 96, bottom: 8 }, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 30, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flash ? '#3a0f0a' : '#141012';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.quadraticCurveTo(-40, -50, -22, -80);
    ctx.quadraticCurveTo(0, -96, 22, -80);
    ctx.quadraticCurveTo(40, -50, 26, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Arms.
    ctx.lineWidth = 9;
    ctx.strokeStyle = flash ? '#3a0f0a' : '#141012';
    ctx.beginPath();
    ctx.moveTo(-26, -58);
    ctx.quadraticCurveTo(-44, -36, -38, -10);
    ctx.moveTo(26, -58);
    ctx.quadraticCurveTo(44, -36, 38, -10);
    ctx.stroke();
    const core = ctx.createRadialGradient(0, -48, 2, 0, -48, 20);
    core.addColorStop(0, `rgba(255,240,180,${0.8 + pulse * 0.2})`);
    core.addColorStop(0.4, `rgba(255,120,40,${0.7 + pulse * 0.3})`);
    core.addColorStop(1, 'rgba(255,60,20,0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, -48, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flash ? '#fff1a0' : '#ff9b4a';
    ctx.fillRect(-9, -74, 5, 3);
    ctx.fillRect(4, -74, 5, 3);
  });
}

/** A closed gate: brambles or a bar of shadow across the tile. */
export function gateSprite(scale: number, kind: 'bridge' | 'thorns'): Sprite {
  return makeSprite(scale, { left: 34, right: 34, top: 40, bottom: 18 }, (ctx) => {
    if (kind === 'bridge') {
      // A wooden barrier with a lantern hook.
      ctx.fillStyle = '#5a3f28';
      ctx.fillRect(-26, -24, 4, 26);
      ctx.fillRect(22, -24, 4, 26);
      ctx.fillStyle = '#c8a24a';
      ctx.strokeStyle = OUTLINE;
      ctx.beginPath();
      ctx.moveTo(-26, -20);
      ctx.lineTo(26, -8);
      ctx.lineTo(26, -2);
      ctx.lineTo(-26, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b8312b';
      for (let i = 0; i < 4; i++) ctx.fillRect(-20 + i * 12, -17 + i * 2.8, 5, 5);
      return;
    }
    ctx.strokeStyle = '#1b1416';
    ctx.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      const x = -26 + (i * 52) / 18;
      ctx.beginPath();
      ctx.moveTo(x, 4);
      ctx.quadraticCurveTo(x + 10 * Math.sin(i), -18, x + 6 * Math.cos(i * 1.7), -34);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(30,10,40,0.5)';
    ctx.beginPath();
    ctx.ellipse(0, -12, 30, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** A treasure chest by tier; `open` shows the lid up with a glow. */
export function chestSprite(scale: number, tier: string): Sprite {
  return outlined(chestRaw(scale, tier), scale, 1);
}
function chestRaw(scale: number, tier: string): Sprite {
  const pal: Record<string, { body: string; band: string; glow: string }> = {
    wood: { body: '#7a4e2b', band: '#3e2a18', glow: '#ffd27a' },
    silver: { body: '#8a95a5', band: '#4b5563', glow: '#cfe8ff' },
    gold: { body: '#c9a227', band: '#7a5c10', glow: '#fff1a0' },
  };
  const c = pal[tier] ?? pal.wood;
  return makeSprite(scale, { left: 22, right: 22, top: 30, bottom: 6 }, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body and domed lid.
    poly(ctx, [{ x: -14, y: -2 }, { x: 14, y: -2 }, { x: 14, y: -14 }, { x: -14, y: -14 }], c.body, OUTLINE, 1.4);
    ctx.fillStyle = shade(c.body, 1.2);
    ctx.beginPath();
    ctx.moveTo(-14, -14);
    ctx.quadraticCurveTo(0, -30, 14, -14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Bands and lock.
    ctx.fillStyle = c.band;
    ctx.fillRect(-14, -9, 28, 3);
    ctx.fillRect(-10, -2, 3, -12);
    ctx.fillRect(7, -2, 3, -12);
    ctx.fillStyle = '#ffe9a3';
    ctx.fillRect(-2, -12, 4, 6);
    ctx.fillStyle = c.glow;
    ctx.fillRect(-9, -22, 3, 2);
  });
}

// ── Things the player builds ───────────────────────────────────────────────

function lampArt(scale: number): PropArt {
  const sprite = makeSprite(scale, { left: 20, right: 20, top: 66, bottom: 8 }, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    poly(ctx, [{ x: -3, y: 0 }, { x: 3, y: 0 }, { x: 2, y: -48 }, { x: -2, y: -48 }], '#3b3530', OUTLINE, 1);
    ctx.fillStyle = '#2a2420';
    ctx.fillRect(-7, -2, 14, 3);
    poly(ctx, [{ x: -8, y: -48 }, { x: 8, y: -48 }, { x: 6, y: -62 }, { x: -6, y: -62 }], '#fbe7a1', OUTLINE, 1.2);
    ctx.fillStyle = '#ffd36a';
    ctx.fillRect(-4, -58, 8, 8);
    poly(ctx, [{ x: -9, y: -62 }, { x: 9, y: -62 }, { x: 0, y: -70 }], '#3b3530', OUTLINE, 1);
  });
  return { sprite, lights: [{ x: 0, y: -54 }] };
}

function benchArt(scale: number): PropArt {
  const sprite = makeSprite(scale, { left: 26, right: 26, top: 30, bottom: 10 }, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(2, 2, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a2f1b';
    ctx.fillRect(-18, -12, 4, 14);
    ctx.fillRect(14, -12, 4, 14);
    poly(ctx, [{ x: -22, y: -12 }, { x: 22, y: -12 }, { x: 22, y: -17 }, { x: -22, y: -17 }], '#9a6a3a', OUTLINE, 1.2);
    poly(ctx, [{ x: -22, y: -17 }, { x: 22, y: -17 }, { x: 22, y: -30 }, { x: -22, y: -30 }], '#8a5a30', OUTLINE, 1.2);
    ctx.fillStyle = '#b98650';
    ctx.fillRect(-20, -27, 40, 2);
    ctx.fillRect(-20, -22, 40, 2);
  });
  return { sprite };
}

function flowersArt(scale: number, seed: number): PropArt {
  const r = rng(seed);
  const sprite = makeSprite(scale, { left: 24, right: 24, top: 22, bottom: 8 }, (ctx) => {
    ctx.fillStyle = '#5a3d26';
    ctx.beginPath();
    ctx.ellipse(0, -2, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    const cols = ['#e86a8a', '#f4d35e', '#b992ff', '#ffffff', '#ff9f43'];
    for (let i = 0; i < 12; i++) {
      const x = (r() - 0.5) * 32;
      const y = -2 + (r() - 0.5) * 10;
      ctx.strokeStyle = '#3f7a33';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 6 - r() * 4);
      ctx.stroke();
      ctx.fillStyle = cols[Math.floor(r() * cols.length)];
      ctx.beginPath();
      ctx.arc(x, y - 9 - r() * 3, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return { sprite };
}
