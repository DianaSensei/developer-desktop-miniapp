import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { GAME_MONO } from '../fonts';
import { panel } from '../ItemTooltip';
import { CONTENT } from '../sim/content';
import { CELL, type VillageState } from '../sim/village';
import type { World } from '../game/world';
import { currentStep } from '../sim/story';
import { drawChest, drawLandmark, drawLock, drawMonster, drawNpc, MAP_S, worldImage } from './mapArt';

const C = CONTENT;

export { worldImage };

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

const BASE_W = 150;
const MIN_W = 96;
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
export function MiniMap({ v, world, poll, onRotate, children }: { v: VillageState; world: World; poll: { current: { skillStatus(): MapSnapshot } | null }; onRotate?(dir: 1 | -1): void; children?: React.ReactNode }) {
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
    const move = (ev: PointerEvent) => setW(Math.round(Math.max(MIN_W, Math.min(MAX_W, w0 + Math.max(x0 - ev.clientX, ((ev.clientY - y0) * 4) / 3)))));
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
      g.imageSmoothingEnabled = true;
      g.fillStyle = '#0b0907';
      g.fillRect(0, 0, W, H);
      g.drawImage(src, sx * MAP_S, sy * MAP_S, TILES_W * MAP_S, TILES_H * MAP_S, 0, 0, W, H);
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
        g.fillStyle = 'rgba(255,138,91,0.55)';
        const gw = Math.max(2, (gate.x1 - gate.x0 + 1) * k);
        const gh = Math.max(2, (gate.y1 - gate.y0 + 1) * k);
        g.fillRect((gate.x0 - sx) * k, (gate.y0 - sy) * k, gw, gh);
        const lx = (gate.x0 - sx) * k + gw / 2;
        const ly = (gate.y0 - sy) * k + gh / 2;
        if (inside(lx, ly)) drawLock(g, lx, ly, Math.max(3, Math.min(6, k * 0.6)));
      }
      g.font = '9px monospace';
      g.textAlign = 'center';
      for (const l of C.world.landmarks) {
        const x = X(l.center[0]);
        const y = Y(l.center[1]);
        if (!inside(x, y) || v.explored[Math.floor(l.center[1] / CELL) * cols + Math.floor(l.center[0] / CELL)] !== '1') continue;
        drawLandmark(g, x, y, 4.5, l.kind === 'lair');
        if (zoom < 2) {
          g.lineWidth = 2.5;
          g.strokeStyle = 'rgba(10,8,6,0.9)';
          g.strokeText(l.name, x, y + 11);
          g.fillStyle = '#f0e6cc';
          g.fillText(l.name, x, y + 11);
        }
      }
      for (const n of world.npcs) {
        const x = X(n.x - 0.5);
        const y = Y(n.y - 0.5);
        if (inside(x, y)) drawNpc(g, x, y, Math.max(3, Math.min(6, k * 0.7)), W >= 280 ? n.name.replace(/^(Già|Lão|Sơ)\s+/, '')[0] : undefined);
      }
      for (const c of st.chests ?? []) {
        const x = X(c.x);
        const y = Y(c.y);
        if (inside(x, y)) drawChest(g, x, y, 3.6, c.tier);
      }
      for (const m of st.mon ?? []) {
        if (m.boss) continue;
        const x = X(m.x);
        const y = Y(m.y);
        if (inside(x, y)) drawMonster(g, x, y, 3, false);
      }
      // Bosses pulse and point from the edge.
      const pulse = 5 + Math.sin(performance.now() / 200);
      for (const m of st.mon ?? []) {
        if (!m.boss) continue;
        const x = X(m.x);
        const y = Y(m.y);
        if (inside(x, y)) drawMonster(g, x, y, pulse, true);
        else mark(m.x, m.y, '#ff2d2d', 'dot', pulse, true);
      }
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
    <div style={{ position: 'absolute', right: 12, top: 12, zIndex: 3, maxWidth: 'calc(100% - 140px)', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
    <div style={{ ...panel, position: 'relative', padding: 5 }} data-hud="minimap">
      <div onPointerDown={startResize} title="Kéo để đổi cỡ bản đồ" style={{ position: 'absolute', left: -2, bottom: -2, width: 16, height: 16, cursor: 'nesw-resize', zIndex: 2, background: 'linear-gradient(45deg, #ffd166 0 2px, transparent 2px 5px, #ffd166 5px 7px, transparent 7px)', opacity: 0.85 }} />
      <canvas ref={ref} width={W} height={H} style={{ width: W, height: H, display: 'block', imageRendering: 'pixelated' }} />
      <div style={{ fontFamily: GAME_MONO, fontSize: 9, marginTop: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4, color: '#bfb6a3', whiteSpace: 'nowrap', width: W, overflow: 'hidden' }}>
        <span title="Khu vực hiện tại · +/- zoom · M toàn cảnh" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>📍 {name}</span>
        {onRotate && (
          <span style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
            <button type="button" onClick={() => onRotate(-1)} title="Xoay camera sang trái (Shift+Q hoặc [)" style={rotBtn}>↺</button>
            <button type="button" onClick={() => onRotate(1)} title="Xoay camera sang phải (Shift+E hoặc ])" style={rotBtn}>↻</button>
          </span>
        )}
      </div>
    </div>
      {children && <div data-hud="system" style={{ display: 'flex', justifyContent: 'flex-end' }}>{children}</div>}
    </div>
  );
}

const rotBtn: React.CSSProperties = { width: 18, height: 16, padding: 0, fontSize: 11, lineHeight: 1, cursor: 'pointer', background: '#3a3126', color: '#e8e2d4', border: 'none', borderRadius: 5 };
