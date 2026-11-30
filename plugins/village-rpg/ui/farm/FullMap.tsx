import { useEffect, useRef, useState } from 'react';
import { GAME_MONO } from '../fonts';
import { panel } from '../ItemTooltip';
import { CONTENT } from '../sim/content';
import { CELL, type VillageState } from '../sim/village';
import type { World } from '../game/world';
import { areaName, worldImage, type MapSnapshot } from './MiniMap';

const REGION_TINT: Record<string, string> = { wilds: '#cfe8b0', deep: '#9fd3a0', crag: '#e0d6c8', swamp: '#d6d68a', ash: '#f2b49a' };

/** The whole map (M): every region by name, places, locked gates, what you have explored, where you are, who and what is near. */
export function FullMap({ v, world, poll, onClose }: { v: VillageState; world: World; poll: { current: { skillStatus(): MapSnapshot } | null }; onClose(): void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [hover, setHover] = useState('');
  // Fit the map to the window: a whole number of pixels per tile keeps it sharp.
  const [k, setK] = useState(6);
  useEffect(() => {
    const fit = () => setK(Math.max(3, Math.min(10, Math.floor(Math.min((window.innerWidth - 80) / world.width, (window.innerHeight - 170) / world.height)))));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [world]);
  const W = world.width * k;
  const H = world.height * k;
  useEffect(() => {
    const draw = () => {
      const st = poll.current?.skillStatus();
      const cv = ref.current;
      if (!st || !cv) return;
      const g = cv.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.drawImage(worldImage(world), 0, 0, W, H);
      const cols = Math.ceil(world.width / CELL);
      g.fillStyle = 'rgba(8,6,4,0.9)';
      for (let cy = 0; cy * CELL < world.height; cy++) for (let cx = 0; cx < cols; cx++) if (v.explored[cy * cols + cx] !== '1') g.fillRect(cx * CELL * k, cy * CELL * k, CELL * k, CELL * k);
      g.font = `bold ${Math.max(10, k * 2)}px ${GAME_MONO}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const label = (text: string, x: number, y: number, color: string) => {
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(10,8,6,0.9)';
        g.strokeText(text, x, y);
        g.fillStyle = color;
        g.fillText(text, x, y);
      };
      // Regions: the name at the middle of what you have seen of it.
      for (const r of world.regions) {
        const [x0, y0, x1, y1] = r.area;
        const cx = Math.floor((x0 + x1) / 2 / CELL);
        const cy = Math.floor((y0 + y1) / 2 / CELL);
        const seen = v.explored[cy * cols + cx] === '1';
        label(seen ? r.name : '???', ((x0 + x1) / 2 + 0.5) * k, ((y0 + y1) / 2 + 0.5) * k, seen ? (REGION_TINT[r.id] ?? '#e8dcc0') : '#6a6256');
      }
      label('Làng Rìa Sáng', 13 * k, 4 * k, '#ffe9a3');
      g.font = `${Math.max(9, k * 1.6)}px ${GAME_MONO}`;
      // Landmarks.
      for (const l of CONTENT.world.landmarks) {
        const cx = Math.floor(l.center[0] / CELL);
        const cy = Math.floor(l.center[1] / CELL);
        if (v.explored[cy * cols + cx] !== '1') continue;
        g.fillStyle = l.kind === 'lair' ? '#ff5a3c' : '#ffd166';
        g.fillRect(l.center[0] * k - 3, l.center[1] * k - 3, 7, 7);
        label(l.name, l.center[0] * k, l.center[1] * k + 11, '#f0e6cc');
      }
      // Locked gates.
      for (const gate of world.gates) {
        if (world.openStage >= gate.stage) continue;
        g.fillStyle = '#ff8a5b';
        g.fillRect(gate.x0 * k, gate.y0 * k, Math.max(3, (gate.x1 - gate.x0 + 1) * k), (gate.y1 - gate.y0 + 1) * k);
        label('🔒', gate.x0 * k + 4, gate.y0 * k - 8, '#ffb08a');
      }
      // Beacon, residents.
      g.fillStyle = '#ffcf7a';
      g.beginPath();
      g.arc((world.beacon.x + 0.5) * k, (world.beacon.y + 0.5) * k, Math.max(3, k * 0.6), 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffd166';
      for (const n of world.npcs) g.fillRect(n.x * k - 1, n.y * k - 1, 3, 3);
      for (const c of st.chests ?? []) {
        g.fillStyle = c.tier === 'gold' ? '#ffd24a' : c.tier === 'silver' ? '#dfe6ee' : '#c58a4a';
        g.fillRect(c.x * k - 2, c.y * k - 2, 5, 5);
      }
      for (const m of st.mon ?? []) {
        g.fillStyle = m.boss ? '#ff2d2d' : '#e05a4a';
        const r = m.boss ? 5 : 2.5;
        g.beginPath();
        g.arc((m.x + 0.5) * k, (m.y + 0.5) * k, r, 0, Math.PI * 2);
        g.fill();
        if (m.boss) {
          g.strokeStyle = '#fff';
          g.lineWidth = 1.5;
          g.stroke();
        }
      }
      // You: a pulsing marker.
      const px = (st.x + 0.5) * k;
      const py = (st.y + 0.5) * k;
      const pulse = 5 + Math.sin(performance.now() / 180) * 1.5;
      g.strokeStyle = '#fff';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(px, py, pulse + 3, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#000';
      g.fillRect(px - 4, py - 4, 8, 8);
      g.fillStyle = '#ff5a3c';
      g.fillRect(px - 3, py - 3, 6, 6);
    };
    draw();
    const id = setInterval(draw, 200);
    return () => clearInterval(id);
  }, [world, poll, v.explored, W, H, k]);
  const explored = v.explored.split('').filter((c) => c === '1').length;
  const total = Math.ceil(world.width / CELL) * Math.ceil(world.height / CELL);
  return (
    <div
      style={{ position: 'absolute', inset: 0, background: 'rgba(6,5,4,0.78)', zIndex: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: GAME_MONO }}
      onClick={onClose}
      data-hud="fullmap"
    >
      <div style={{ ...panel, padding: 10 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6, color: '#ffe9a3', fontSize: 14 }}>
          <b>🗺️ Bản đồ</b>
          <span style={{ color: '#bfb6a3', fontSize: 11.5 }}>
            đã khám phá {Math.round((explored / total) * 100)}% · <b>Esc</b> hoặc <b>M</b> để đóng
          </span>
        </div>
        <canvas
          ref={ref}
          width={W}
          height={H}
          style={{ width: W, height: H, display: 'block', imageRendering: 'pixelated', cursor: 'crosshair' }}
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const x = (e.clientX - r.left) / k;
            const y = (e.clientY - r.top) / k;
            const cols = Math.ceil(world.width / CELL);
            const seen = v.explored[Math.floor(y / CELL) * cols + Math.floor(x / CELL)] === '1';
            setHover(seen ? `${areaName(world, x, y)} · (${Math.round(x)}, ${Math.round(y)})` : 'Chưa khám phá');
          }}
          onMouseLeave={() => setHover('')}
        />
        <div style={{ display: 'flex', gap: 12, marginTop: 6, fontSize: 11, color: '#bfb6a3', flexWrap: 'wrap' }}>
          <span><b style={{ color: '#ff5a3c' }}>■</b> bạn</span>
          <span><b style={{ color: '#ffd166' }}>■</b> cư dân · địa danh</span>
          <span><b style={{ color: '#e05a4a' }}>●</b> quái <b style={{ color: '#ff2d2d' }}>◉</b> boss</span>
          <span><b style={{ color: '#ffd24a' }}>■</b> rương</span>
          <span><b style={{ color: '#ff8a5b' }}>■</b> 🔒 cổng chưa mở</span>
          <span style={{ marginLeft: 'auto', color: '#e8dcc0' }}>{hover}</span>
        </div>
      </div>
    </div>
  );
}
