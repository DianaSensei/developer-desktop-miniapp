import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { GAME_MONO } from '../fonts';
import { panel } from '../ItemTooltip';
import { CONTENT } from '../sim/content';
import { CELL, type VillageState } from '../sim/village';
import type { World } from '../game/world';
import { currentStep } from '../sim/story';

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
  dir: { x: number; y: number };
  mon?: { x: number; y: number; boss: boolean }[];
  chests?: { x: number; y: number; tier: string }[];
}

const BASE_W = 196;
const MIN_W = 130;
const MAX_W = 460;

function readWidth(): number {
  try {
    const n = Number(localStorage.getItem('village-rpg:pref:minimapWidth'));
    return n >= MIN_W && n <= MAX_W ? n : BASE_W;
  } catch {
    return BASE_W;
  }
}
/** Tiles across the minimap at each zoom level (+ / −). */
const ZOOMS = [32, 48, 72];

function readZoom(): number {
  try {
    const n = Number(localStorage.getItem('village-rpg:pref:minimapZoom'));
    return n >= 0 && n < ZOOMS.length ? n : 1;
  } catch {
    return 1;
  }
}

/** Minimap: the area around the wanderer (+ / − zoom), explored ground bright and the rest dim; where you face, the story's next place, bosses, monsters, chests, shut gates. */
export function MiniMap({ v, world, poll }: { v: VillageState; world: World; poll: { current: { skillStatus(): MapSnapshot } | null } }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [name, setName] = useState('');
  const [zoom, setZoom] = useState(readZoom);
  const [W, setW] = useState(readWidth);
  const H = Math.round((W * 3) / 4);
  useEffect(() => {
    try {
      localStorage.setItem('village-rpg:pref:minimapWidth', String(W));
    } catch {
      // Storage blocked: the size lasts for this session.
    }
  }, [W]);
  /** Drag the top-left corner to resize (the frame is anchored bottom-right). */
  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const x0 = e.clientX;
    const y0 = e.clientY;
    const w0 = W;
    const move = (ev: PointerEvent) => setW(Math.round(Math.max(MIN_W, Math.min(MAX_W, w0 + Math.max(x0 - ev.clientX, ((y0 - ev.clientY) * 4) / 3)))));
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  useEffect(() => {
    try {
      localStorage.setItem('village-rpg:pref:minimapZoom', String(zoom));
    } catch {
      // Storage blocked: the zoom lasts for this session.
    }
  }, [zoom]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.key === '+' || e.key === '=') setZoom((z) => Math.max(0, z - 1));
      else if (e.key === '-' || e.key === '_') setZoom((z) => Math.min(ZOOMS.length - 1, z + 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const step = currentStep(v, C);
  const goal = step?.check.visit ? world.places.find((p) => p.id === step.check.visit) : undefined;
  useEffect(() => {
    const TILES_W = ZOOMS[zoom];
    const TILES_H = Math.round((TILES_W * H) / W);
    const draw = () => {
      const st = poll.current?.skillStatus();
      const cv = ref.current;
      if (!st || !cv) return;
      const g = cv.getContext('2d')!;
      const src = worldImage(world);
      const sx = Math.max(0, Math.min(world.width - TILES_W, st.x - TILES_W / 2));
      const sy = Math.max(0, Math.min(world.height - TILES_H, st.y - TILES_H / 2));
      const k = W / TILES_W;
      const X = (x: number) => (x + 0.5 - sx) * k;
      const Y = (y: number) => (y + 0.5 - sy) * k;
      g.imageSmoothingEnabled = false;
      g.fillStyle = '#0b0907';
      g.fillRect(0, 0, W, H);
      g.drawImage(src, sx, sy, TILES_W, TILES_H, 0, 0, W, H);
      // Fog: cells never seen are dimmed, not blacked out, so the terrain still hints where to go.
      const cols = Math.ceil(world.width / CELL);
      g.fillStyle = 'rgba(8,6,4,0.68)';
      for (let cy = Math.floor(sy / CELL); cy <= Math.floor((sy + TILES_H) / CELL); cy++) {
        for (let cx = Math.floor(sx / CELL); cx <= Math.floor((sx + TILES_W) / CELL); cx++) {
          if (v.explored[cy * cols + cx] === '1') continue;
          g.fillRect((cx * CELL - sx) * k, (cy * CELL - sy) * k, CELL * k, CELL * k);
        }
      }
      const inside = (x: number, y: number) => x >= 0 && y >= 0 && x <= W && y <= H;
      /** A marker at a tile, or an arrow on the edge pointing at it when it is off the map. */
      const mark = (tx: number, ty: number, color: string, shape: 'dot' | 'diamond', size: number, edge = false) => {
        const x = X(tx);
        const y = Y(ty);
        g.fillStyle = color;
        if (inside(x, y)) {
          g.beginPath();
          if (shape === 'dot') g.arc(x, y, size, 0, Math.PI * 2);
          else (g.moveTo(x, y - size), g.lineTo(x + size, y), g.lineTo(x, y + size), g.lineTo(x - size, y), g.closePath());
          g.fill();
          g.strokeStyle = 'rgba(0,0,0,0.7)';
          g.lineWidth = 1;
          g.stroke();
          return;
        }
        if (!edge) return;
        const px = X(st.x);
        const py = Y(st.y);
        const a = Math.atan2(y - py, x - px);
        const ex = Math.max(6, Math.min(W - 6, px + Math.cos(a) * 400));
        const ey = Math.max(6, Math.min(H - 6, py + Math.sin(a) * 400));
        // Clip the ray from the centre to the frame.
        const t = Math.min((ex - px) / (Math.cos(a) || 1e-6), (ey - py) / (Math.sin(a) || 1e-6));
        const bx = Math.max(6, Math.min(W - 6, px + Math.cos(a) * Math.abs(t)));
        const by = Math.max(6, Math.min(H - 6, py + Math.sin(a) * Math.abs(t)));
        g.save();
        g.translate(bx, by);
        g.rotate(a);
        g.beginPath();
        g.moveTo(5, 0);
        g.lineTo(-4, -4);
        g.lineTo(-4, 4);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.7)';
        g.stroke();
        g.restore();
      };
      // Shut gates, landmarks, residents, chests.
      for (const gate of world.gates) {
        if (world.openStage >= gate.stage) continue;
        g.fillStyle = '#ff8a5b';
        g.fillRect((gate.x0 - sx) * k, (gate.y0 - sy) * k, Math.max(2, (gate.x1 - gate.x0 + 1) * k), Math.max(2, (gate.y1 - gate.y0 + 1) * k));
      }
      g.font = '9px monospace';
      g.textAlign = 'center';
      for (const l of C.world.landmarks) {
        const x = X(l.center[0]);
        const y = Y(l.center[1]);
        if (!inside(x, y) || v.explored[Math.floor(l.center[1] / CELL) * cols + Math.floor(l.center[0] / CELL)] !== '1') continue;
        g.fillStyle = '#ffd166';
        g.fillRect(x - 2, y - 2, 5, 5);
        if (zoom < 2) {
          g.lineWidth = 2.5;
          g.strokeStyle = 'rgba(10,8,6,0.9)';
          g.strokeText(l.name, x, y + 11);
          g.fillStyle = '#f0e6cc';
          g.fillText(l.name, x, y + 11);
        }
      }
      g.fillStyle = '#ffd166';
      for (const n of world.npcs) {
        const x = X(n.x - 0.5);
        const y = Y(n.y - 0.5);
        if (inside(x, y)) g.fillRect(x - 1, y - 1, 2, 2);
      }
      for (const c of st.chests ?? []) mark(c.x, c.y, c.tier === 'gold' ? '#ffd24a' : c.tier === 'silver' ? '#dfe6ee' : '#c58a4a', 'dot', 2);
      for (const m of st.mon ?? []) if (!m.boss) mark(m.x, m.y, '#e05a4a', 'dot', 2);
      // Bosses pulse and point from the edge.
      const pulse = 3.5 + Math.sin(performance.now() / 200);
      for (const m of st.mon ?? []) if (m.boss) mark(m.x, m.y, '#ff2d2d', 'dot', pulse, true);
      if (goal) mark(goal.x, goal.y, '#7be0ff', 'diamond', 4 + Math.sin(performance.now() / 250), true);
      // You: an arrow showing the way you face.
      const px = X(st.x);
      const py = Y(st.y);
      const sdx = (st.dir.x - st.dir.y) * 0.5;
      const sdy = (st.dir.x + st.dir.y) * 0.25;
      const ang = Math.atan2(sdy, sdx);
      g.save();
      g.translate(px, py);
      g.rotate(ang);
      g.beginPath();
      g.moveTo(7, 0);
      g.lineTo(-5, -5);
      g.lineTo(-2, 0);
      g.lineTo(-5, 5);
      g.closePath();
      g.fillStyle = '#ff5a3c';
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = '#fff';
      g.stroke();
      g.restore();
      setName(areaName(world, st.x, st.y));
    };
    draw();
    const id = setInterval(draw, 120);
    return () => clearInterval(id);
  }, [world, poll, v.explored, zoom, goal, v.beacon.stage, W, H]);
  return (
    <div style={{ ...panel, position: 'absolute', right: 12, bottom: 12, padding: 5, zIndex: 3, maxWidth: 'calc(100% - 140px)' }} data-hud="minimap">
      <div onPointerDown={startResize} title="Kéo để đổi cỡ bản đồ" style={{ position: 'absolute', left: -2, top: -2, width: 16, height: 16, cursor: 'nwse-resize', zIndex: 2, background: 'linear-gradient(135deg, #ffd166 0 2px, transparent 2px 5px, #ffd166 5px 7px, transparent 7px)', opacity: 0.85 }} />
      <canvas ref={ref} width={W} height={H} style={{ width: W, height: H, display: 'block', imageRendering: 'pixelated' }} />
      <div style={{ fontFamily: GAME_MONO, fontSize: 11, marginTop: 3, display: 'flex', justifyContent: 'space-between', gap: 8, color: '#bfb6a3', whiteSpace: 'nowrap' }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>📍 {name}</span>
        <span style={{ color: '#8a8272', flexShrink: 0 }}>{W >= 170 ? <><b>+</b>/<b>−</b> zoom · <b>M</b> toàn cảnh</> : <><b>+</b>/<b>−</b> · <b>M</b></>}</span>
      </div>
    </div>
  );
}
