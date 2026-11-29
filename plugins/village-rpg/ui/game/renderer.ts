import type { Vec2 } from '../data/model';
import { TILE_H, TILE_W, tileToScreen } from './iso';
import { ITEM_DEFS, RARITY_COLOR } from './items';
import type { Ground, Npc, Prop, World } from './world';

/**
 * Canvas 2D renderer with procedurally drawn placeholder art, so the plugin
 * ships with zero image assets. Swap any `draw*` function for a sprite blit
 * (`ctx.drawImage`) once real pixel art exists; the depth sorting and camera
 * stay the same.
 */

export interface PlayerView {
  x: number;
  y: number;
  moving: boolean;
  /** Seconds spent walking, drives the bob animation. */
  walkT: number;
  facing: 1 | -1;
}

export interface RenderState {
  world: World;
  player: PlayerView;
  lootTaken: ReadonlySet<string>;
  hover: Vec2 | null;
  target: Vec2 | null;
  time: number;
}

const GROUND: Record<Ground, [string, string]> = {
  grass: ['#4f7a3a', '#5a8742'],
  stone: ['#8d8c86', '#9d9b94'],
  dirt: ['#7a5f43', '#86694b'],
  field: ['#a88a3c', '#b8983f'],
};

/** Deterministic per-tile noise so ground color variation does not flicker. */
function hash(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

function diamond(ctx: CanvasRenderingContext2D, cx: number, cy: number, w = TILE_W, h = TILE_H) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
}

/** An axis-aligned box on the grid, `z` pixels tall. Returns the top face's corners. */
function box(
  ctx: CanvasRenderingContext2D,
  o: Vec2,
  x: number,
  y: number,
  w: number,
  d: number,
  z: number,
  color: string,
): Vec2[] {
  const p = (tx: number, ty: number, tz = 0) => {
    const s = tileToScreen(tx, ty);
    return { x: s.x + o.x, y: s.y + o.y - tz };
  };
  // Corners: tile (x, y) is centred on its screen point, so offset by half a tile.
  const a = p(x - 0.5, y - 0.5);
  const b = p(x + w - 0.5, y - 0.5);
  const c = p(x + w - 0.5, y + d - 0.5);
  const e = p(x - 0.5, y + d - 0.5);
  const up = (v: Vec2) => ({ x: v.x, y: v.y - z });
  const poly = (pts: Vec2[], fill: string) => {
    ctx.beginPath();
    pts.forEach((pt, i) => (i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  poly([e, c, up(c), up(e)], shade(color, 0.72)); // left-facing side
  poly([b, c, up(c), up(b)], shade(color, 0.88)); // right-facing side
  const top = [up(a), up(b), up(c), up(e)];
  poly(top, color);
  return top;
}

function drawGround(ctx: CanvasRenderingContext2D, world: World, o: Vec2, hover: Vec2 | null) {
  for (let y = 0; y < world.height; y++) {
    for (let x = 0; x < world.width; x++) {
      const g = world.ground[y][x];
      const s = tileToScreen(x, y);
      const [c1, c2] = GROUND[g];
      diamond(ctx, s.x + o.x, s.y + o.y);
      ctx.fillStyle = hash(x, y) > 0.5 ? c1 : c2;
      ctx.fill();
      if (g === 'stone') {
        ctx.strokeStyle = 'rgba(0,0,0,0.12)';
        ctx.stroke();
      } else if (g === 'field' && hash(y, x) > 0.35) {
        // Wheat tufts.
        ctx.fillStyle = '#d9b44a';
        for (let i = 0; i < 3; i++) {
          const jx = (hash(x + i, y) - 0.5) * 30;
          const jy = (hash(x, y + i) - 0.5) * 12;
          ctx.fillRect(s.x + o.x + jx, s.y + o.y + jy - 10, 2, 10);
        }
      } else if (g === 'grass' && hash(x * 3, y) > 0.8) {
        ctx.fillStyle = '#6c9a4e';
        ctx.fillRect(s.x + o.x - 6, s.y + o.y - 3, 2, 4);
        ctx.fillRect(s.x + o.x + 4, s.y + o.y, 2, 3);
      }
    }
  }
  if (hover && hover.x >= 0 && hover.y >= 0 && hover.x < world.width && hover.y < world.height) {
    const s = tileToScreen(hover.x, hover.y);
    diamond(ctx, s.x + o.x, s.y + o.y);
    ctx.strokeStyle = world.blocked[hover.y][hover.x] ? 'rgba(255,120,120,0.6)' : 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.lineWidth = 1;
  }
}

function drawProp(ctx: CanvasRenderingContext2D, p: Prop, o: Vec2) {
  const base = tileToScreen(p.x + (p.w - 1) / 2, p.y + (p.h - 1) / 2);
  const cx = base.x + o.x;
  const cy = base.y + o.y;
  switch (p.kind) {
    case 'house': {
      const wallH = 46;
      box(ctx, o, p.x, p.y, p.w, p.h, wallH, '#8a7a66');
      // Door and window on the front (right-facing) wall.
      const door = tileToScreen(p.x + p.w - 0.5, p.y + p.h / 2);
      ctx.fillStyle = '#3b2a1c';
      ctx.fillRect(door.x + o.x - 12, door.y + o.y - 30, 12, 26);
      const win = tileToScreen(p.x + p.w / 2, p.y + p.h - 0.5);
      ctx.fillStyle = '#f2c46b';
      ctx.fillRect(win.x + o.x - 6, win.y + o.y - 34, 10, 10);
      // Hip roof: eaves at wall top, ridge point above the centre.
      const eave = (tx: number, ty: number) => {
        const s = tileToScreen(tx, ty);
        return { x: s.x + o.x, y: s.y + o.y - wallH };
      };
      const a = eave(p.x - 0.7, p.y - 0.7);
      const b = eave(p.x + p.w - 0.3, p.y - 0.7);
      const c = eave(p.x + p.w - 0.3, p.y + p.h - 0.3);
      const d = eave(p.x - 0.7, p.y + p.h - 0.3);
      const apex = { x: cx, y: cy - wallH - 30 - Math.max(p.w, p.h) * 8 };
      const tint = p.tint ?? '#3e5c8a';
      const tri = (u: Vec2, v: Vec2, fill: string) => {
        ctx.beginPath();
        ctx.moveTo(u.x, u.y);
        ctx.lineTo(v.x, v.y);
        ctx.lineTo(apex.x, apex.y);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.stroke();
      };
      tri(a, b, shade(tint, 1.15));
      tri(d, a, shade(tint, 0.95));
      tri(b, c, shade(tint, 0.85));
      tri(c, d, shade(tint, 0.7));
      return;
    }
    case 'fence': {
      ctx.fillStyle = '#5e3f26';
      ctx.fillRect(cx - 3, cy - 24, 6, 24);
      ctx.fillStyle = '#7a5434';
      ctx.fillRect(cx - 16, cy - 18, 32, 4);
      ctx.fillRect(cx - 16, cy - 9, 32, 4);
      return;
    }
    case 'tree': {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 22, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5b3b22';
      ctx.fillRect(cx - 4, cy - 30, 8, 30);
      for (const [dx, dy, r, col] of [
        [0, -52, 24, '#2f5a2a'],
        [-10, -44, 16, '#3b6e33'],
        [10, -60, 14, '#47803c'],
      ] as const) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    case 'barrel':
      box(ctx, o, p.x + 0.2, p.y + 0.2, 0.6, 0.6, 22, '#7b5532');
      return;
    case 'crate':
      box(ctx, o, p.x + 0.15, p.y + 0.15, 0.7, 0.7, 20, '#a07a4a');
      return;
    case 'anvil':
      box(ctx, o, p.x + 0.3, p.y + 0.3, 0.4, 0.4, 10, '#4a4a4f');
      box(ctx, o, p.x + 0.1, p.y + 0.25, 0.8, 0.5, 18, '#5b5b62');
      return;
    case 'well': {
      box(ctx, o, p.x, p.y, 1, 1, 16, '#77736b');
      diamond(ctx, cx, cy - 16, TILE_W * 0.6, TILE_H * 0.6);
      ctx.fillStyle = '#2a4c6b';
      ctx.fill();
      return;
    }
    case 'forge': {
      box(ctx, o, p.x, p.y, 1, 1, 34, '#6b6460');
      const glow = 0.6 + 0.4 * Math.sin(performance.now() / 180);
      ctx.fillStyle = `rgba(255,${120 + glow * 60},40,${0.7 + glow * 0.3})`;
      ctx.beginPath();
      ctx.arc(cx + 10, cy - 14, 7, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
  }
}

function drawCharacter(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  body: string,
  hair: string,
  bob: number,
  facing: 1 | -1,
) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(sx, sy, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const y = sy - bob;
  ctx.fillStyle = '#3a2c22'; // legs
  ctx.fillRect(sx - 6, y - 12, 5, 12);
  ctx.fillRect(sx + 1, y - 12, 5, 12);
  ctx.fillStyle = body; // torso
  ctx.fillRect(sx - 9, y - 30, 18, 19);
  ctx.fillStyle = '#f1c9a5'; // head
  ctx.beginPath();
  ctx.arc(sx, y - 38, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(sx, y - 41, 9.5, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#222';
  ctx.fillRect(sx + facing * 3 - 1, y - 39, 2, 2);
}

function drawNpc(ctx: CanvasRenderingContext2D, n: Npc, o: Vec2, time: number) {
  const s = tileToScreen(n.x, n.y);
  const bob = Math.sin(time * 2 + n.x) * 1.2 + 1;
  drawCharacter(ctx, s.x + o.x, s.y + o.y, n.body, n.hair, bob, -1);
  // "Talk" marker.
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('!', s.x + o.x, s.y + o.y - 58 - Math.sin(time * 3) * 2);
}

function drawLoot(ctx: CanvasRenderingContext2D, defId: string, x: number, y: number, o: Vec2, time: number) {
  const def = ITEM_DEFS[defId];
  const s = tileToScreen(x, y);
  const cx = s.x + o.x;
  const cy = s.y + o.y;
  const color = RARITY_COLOR[def?.rarity ?? 'common'];
  const pulse = 0.5 + 0.5 * Math.sin(time * 3 + x);
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.35 + pulse * 0.4;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 14 + pulse * 3, 7 + pulse * 1.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 22 - pulse * 3);
  ctx.lineTo(cx + 6, cy - 12 - pulse * 3);
  ctx.lineTo(cx, cy - 2 - pulse * 3);
  ctx.lineTo(cx - 6, cy - 12 - pulse * 3);
  ctx.closePath();
  ctx.fill();
}

/** Draws one frame. `camera` is the tile the view is centred on. */
export function render(ctx: CanvasRenderingContext2D, state: RenderState, width: number, height: number) {
  const cam = tileToScreen(state.player.x, state.player.y);
  const o = { x: Math.round(width / 2 - cam.x), y: Math.round(height / 2 - cam.y + 20) };

  ctx.fillStyle = '#1d2a1b';
  ctx.fillRect(0, 0, width, height);
  drawGround(ctx, state.world, o, state.hover);

  if (state.target) {
    const s = tileToScreen(state.target.x, state.target.y);
    diamond(ctx, s.x + o.x, s.y + o.y, TILE_W * 0.5, TILE_H * 0.5);
    ctx.strokeStyle = '#7bf27b';
    ctx.stroke();
  }

  // Painter's algorithm: everything standing on the ground, sorted by the
  // front-most tile it covers.
  type Drawable = { depth: number; draw: () => void };
  const items: Drawable[] = [];
  for (const p of state.world.props) {
    items.push({ depth: p.x + p.w - 1 + p.y + p.h - 1, draw: () => drawProp(ctx, p, o) });
  }
  for (const n of state.world.npcs) items.push({ depth: n.x + n.y + 0.01, draw: () => drawNpc(ctx, n, o, state.time) });
  for (const l of state.world.loot) {
    if (!state.lootTaken.has(l.id)) {
      items.push({ depth: l.x + l.y - 0.01, draw: () => drawLoot(ctx, l.defId, l.x, l.y, o, state.time) });
    }
  }
  const pl = state.player;
  items.push({
    depth: pl.x + pl.y + 0.02,
    draw: () => {
      const s = tileToScreen(pl.x, pl.y);
      const sx = s.x + o.x;
      const sy = s.y + o.y;
      ctx.strokeStyle = '#7bf27b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 16, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
      const bob = pl.moving ? Math.abs(Math.sin(pl.walkT * 10)) * 3 : 0;
      drawCharacter(ctx, sx, sy, '#c9a227', '#e8742a', bob, pl.facing);
    },
  });
  items.sort((a, b) => a.depth - b.depth);
  for (const it of items) it.draw();
}
