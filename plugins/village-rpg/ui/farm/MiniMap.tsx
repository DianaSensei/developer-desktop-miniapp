import { useEffect, useRef, useState } from 'react';
import { GAME_MONO } from '../fonts';
import { panel } from '../ItemTooltip';
import { CONTENT } from '../sim/content';
import { CELL, type VillageState } from '../sim/village';
import type { World } from '../game/world';

const C = CONTENT;

const GROUND_COLOR: Record<string, string> = {
  grass: '#4d7a37',
  stone: '#8e8b83',
  dirt: '#8a6a48',
  field: '#6e5232',
  water: '#3d7591',
  wild: '#2f5a2c',
  bridge: '#8a7a64',
  ash: '#4a403c',
  mud: '#5a5a30',
  crag: '#7d7a78',
};
const PROP_COLOR: Record<string, string> = { tree: '#1f4a24', deadtree: '#2a2220', rock: '#a9a7a2', ore: '#c0703a', bush: '#6fbf6f', house: '#a04a3a', beacon: '#ffcf7a', lair: '#b8312b', camp: '#d9c28a' };

const images = new WeakMap<World, HTMLCanvasElement>();
/** One pixel per tile: ground colour, with props on top. Built once per map. */
export function worldImage(world: World): HTMLCanvasElement {
  let img = images.get(world);
  if (img) return img;
  img = document.createElement('canvas');
  img.width = world.width;
  img.height = world.height;
  const g = img.getContext('2d')!;
  for (let y = 0; y < world.height; y++) for (let x = 0; x < world.width; x++) {
    g.fillStyle = GROUND_COLOR[world.ground[y][x]] ?? '#333';
    g.fillRect(x, y, 1, 1);
  }
  for (const p of world.props) {
    const c = PROP_COLOR[p.kind];
    if (!c || p.hidden) continue;
    g.fillStyle = c;
    g.fillRect(p.x, p.y, p.kind === 'house' ? p.w : 1, p.kind === 'house' ? p.h : 1);
  }
  images.set(world, img);
  return img;
}

/** Name of the area at a tile: a region, the village, or the river. */
export function areaName(world: World, x: number, y: number): string {
  const tx = Math.max(0, Math.min(world.width - 1, Math.round(x)));
  const ty = Math.max(0, Math.min(world.height - 1, Math.round(y)));
  const id = world.regionAt[ty * world.width + tx];
  if (id) return world.regions.find((r) => r.id === id)?.name ?? '';
  return tx >= 26 && tx <= 27 ? 'Bờ sông' : 'Làng Rìa Sáng';
}

/** What the maps ask the game for: where you are and who and what is around. */
export interface MapSnapshot {
  x: number;
  y: number;
  mon?: { x: number; y: number; boss: boolean }[];
  chests?: { x: number; y: number; tier: string }[];
}

const W = 196;
const H = 147;
const TILES_W = 56;
const TILES_H = 42;

/** Minimap (M): the area around the wanderer, unexplored cells dark; and the name of where they are. */
export function MiniMap({ v, world, poll }: { v: VillageState; world: World; poll: { current: { skillStatus(): MapSnapshot } | null } }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [name, setName] = useState('');
  useEffect(() => {
    const draw = () => {
      const st = poll.current?.skillStatus();
      const cv = ref.current;
      if (!st || !cv) return;
      const g = cv.getContext('2d')!;
      const src = worldImage(world);
      const sx = Math.max(0, Math.min(world.width - TILES_W, Math.round(st.x - TILES_W / 2)));
      const sy = Math.max(0, Math.min(world.height - TILES_H, Math.round(st.y - TILES_H / 2)));
      const k = W / TILES_W;
      g.imageSmoothingEnabled = false;
      g.fillStyle = '#0b0907';
      g.fillRect(0, 0, W, H);
      g.drawImage(src, sx, sy, TILES_W, TILES_H, 0, 0, W, H);
      // Fog: cells never seen.
      const cols = Math.ceil(world.width / CELL);
      g.fillStyle = 'rgba(8,6,4,0.88)';
      for (let cy = Math.floor(sy / CELL); cy <= Math.floor((sy + TILES_H) / CELL); cy++) {
        for (let cx = Math.floor(sx / CELL); cx <= Math.floor((sx + TILES_W) / CELL); cx++) {
          if (v.explored[cy * cols + cx] === '1') continue;
          g.fillRect((cx * CELL - sx) * k, (cy * CELL - sy) * k, CELL * k, CELL * k);
        }
      }
      // Residents, the wanderer.
      g.fillStyle = '#ffd166';
      for (const n of world.npcs) {
        const x = (n.x - sx) * k;
        const y = (n.y - sy) * k;
        if (x > 0 && y > 0 && x < W && y < H) g.fillRect(x - 1, y - 1, 2, 2);
      }
      for (const c of st.chests ?? []) {
        g.fillStyle = c.tier === 'gold' ? '#ffd24a' : c.tier === 'silver' ? '#dfe6ee' : '#c58a4a';
        g.fillRect((c.x - sx) * k - 1.5, (c.y - sy) * k - 1.5, 3, 3);
      }
      for (const m of st.mon ?? []) {
        const x = (m.x - sx) * k;
        const y = (m.y - sy) * k;
        if (x < 0 || y < 0 || x > W || y > H) continue;
        g.fillStyle = m.boss ? '#ff2d2d' : '#e05a4a';
        g.beginPath();
        g.arc(x, y, m.boss ? 3.5 : 2, 0, Math.PI * 2);
        g.fill();
      }
      // Gates still shut.
      g.fillStyle = '#ff8a5b';
      for (const gate of world.gates) if (world.openStage < gate.stage) g.fillRect((gate.x0 - sx) * k, (gate.y0 - sy) * k, Math.max(2, (gate.x1 - gate.x0 + 1) * k), (gate.y1 - gate.y0 + 1) * k);
      const px = (st.x - sx) * k;
      const py = (st.y - sy) * k;
      g.fillStyle = '#000';
      g.fillRect(px - 3, py - 3, 6, 6);
      g.fillStyle = '#ff5a3c';
      g.fillRect(px - 2, py - 2, 4, 4);
      setName(areaName(world, st.x, st.y));
    };
    draw();
    const id = setInterval(draw, 200);
    return () => clearInterval(id);
  }, [world, poll, v.explored]);
  return (
    <div style={{ ...panel, position: 'absolute', right: 12, bottom: 12, padding: 5, pointerEvents: 'none', zIndex: 3 }} data-hud="minimap">
      <canvas ref={ref} width={W} height={H} style={{ width: W, height: H, display: 'block', imageRendering: 'pixelated' }} />
      <div style={{ fontFamily: GAME_MONO, fontSize: 11, marginTop: 3, display: 'flex', justifyContent: 'space-between', color: '#bfb6a3', whiteSpace: 'nowrap' }}>
        <span>📍 {name}</span>
        <span style={{ color: '#8a8272' }}>M toàn cảnh</span>
      </div>
    </div>
  );
}
