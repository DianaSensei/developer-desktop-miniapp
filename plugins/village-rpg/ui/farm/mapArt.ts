/**
 * The look of the maps: terrain painted at MAP_S pixels per tile with a little texture,
 * shores and road edges, and drawn symbols (pines, rocks, ore, houses, tents…) instead of
 * single coloured dots. Markers for monsters, residents and chests are drawn live by the
 * helpers below so the minimap and the big map share one language.
 */
import type { World } from '../game/world';

/** Pixels per tile in the painted map image. */
export const MAP_S = 8;

const GROUND: Record<string, string> = {
  grass: '#5a8f40',
  stone: '#a29e94',
  dirt: '#9a7650',
  field: '#7a5a38',
  water: '#3f7fa6',
  wild: '#356a31',
  bridge: '#9a8460',
  ash: '#52463f',
  mud: '#66663a',
  crag: '#8a8684',
  sand: '#d6bf86',
  moss: '#46783c',
  snow: '#e6edf2',
};
const ROAD = new Set(['stone', 'dirt', 'bridge']);

const hash = (x: number, y: number) => (((x * 73856093) ^ (y * 19349663)) >>> 0) / 4294967295;

function shade(hex: string, f: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

const images = new WeakMap<World, HTMLCanvasElement>();

/** The whole map as one canvas, MAP_S pixels per tile. Built once per world. */
export function worldImage(world: World): HTMLCanvasElement {
  let img = images.get(world);
  if (img) return img;
  const S = MAP_S;
  img = document.createElement('canvas');
  img.width = world.width * S;
  img.height = world.height * S;
  const g = img.getContext('2d')!;
  const at = (x: number, y: number) => world.ground[y]?.[x];
  // Ground: a flat colour with a small light and dark variation per tile, then shores and road edges.
  for (let y = 0; y < world.height; y++) {
    for (let x = 0; x < world.width; x++) {
      const k = at(x, y);
      g.fillStyle = shade(GROUND[k] ?? '#333333', 0.93 + hash(x, y) * 0.14);
      g.fillRect(x * S, y * S, S, S);
      if (k === 'water') {
        // light shore where land is next to it, and a few ripples
        g.fillStyle = 'rgba(210,235,250,0.55)';
        if (at(x - 1, y) !== 'water' && at(x - 1, y) !== undefined) g.fillRect(x * S, y * S, 1.5, S);
        if (at(x + 1, y) !== 'water' && at(x + 1, y) !== undefined) g.fillRect(x * S + S - 1.5, y * S, 1.5, S);
        if (at(x, y - 1) !== 'water' && at(x, y - 1) !== undefined) g.fillRect(x * S, y * S, S, 1.5);
        if (at(x, y + 1) !== 'water' && at(x, y + 1) !== undefined) g.fillRect(x * S, y * S + S - 1.5, S, 1.5);
        if (hash(x + 9, y + 4) > 0.8) g.fillRect(x * S + 2, y * S + 3, 4, 1);
      } else if (ROAD.has(k)) {
        g.fillStyle = 'rgba(40,28,16,0.35)';
        if (!ROAD.has(at(x - 1, y)) && at(x - 1, y) !== 'water') g.fillRect(x * S, y * S, 1, S);
        if (!ROAD.has(at(x + 1, y)) && at(x + 1, y) !== 'water') g.fillRect(x * S + S - 1, y * S, 1, S);
        if (!ROAD.has(at(x, y - 1)) && at(x, y - 1) !== 'water') g.fillRect(x * S, y * S, S, 1);
        if (!ROAD.has(at(x, y + 1)) && at(x, y + 1) !== 'water') g.fillRect(x * S, y * S + S - 1, S, 1);
      } else if ((k === 'grass' || k === 'wild') && hash(x + 3, y + 8) > 0.86) {
        g.fillStyle = 'rgba(0,0,0,0.13)';
        g.fillRect(x * S + 2, y * S + 5, 1, 2);
        g.fillRect(x * S + 5, y * S + 3, 1, 2);
      }
    }
  }
  const tri = (cx: number, top: number, base: number, half: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(cx, top);
    g.lineTo(cx + half, base);
    g.lineTo(cx - half, base);
    g.closePath();
    g.fill();
  };
  for (const p of world.props) {
    if (p.hidden) continue;
    const x0 = p.x * S;
    const y0 = p.y * S;
    const cx = x0 + (p.w * S) / 2;
    const cy = y0 + (p.h * S) / 2;
    switch (p.kind) {
      case 'tree': {
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.beginPath();
        g.ellipse(cx + 1, y0 + S - 1.5, 3.2, 1.4, 0, 0, 7);
        g.fill();
        tri(cx, y0 - 1.5, y0 + S - 2, 3.4, '#1f5a2c');
        tri(cx, y0 + 1.5, y0 + S - 0.5, 3.8, '#2c7a3a');
        g.fillStyle = '#5a3a20';
        g.fillRect(cx - 0.6, y0 + S - 1.5, 1.4, 1.5);
        break;
      }
      case 'deadtree': {
        g.strokeStyle = '#3a302a';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(cx, y0 + S - 0.5);
        g.lineTo(cx, y0 + 1.5);
        g.moveTo(cx, y0 + 4);
        g.lineTo(cx - 2.6, y0 + 1.6);
        g.moveTo(cx, y0 + 3);
        g.lineTo(cx + 2.6, y0 + 0.8);
        g.stroke();
        break;
      }
      case 'rock':
      case 'ore': {
        g.fillStyle = '#6c6a66';
        g.beginPath();
        g.moveTo(cx - 3.6, y0 + S - 1);
        g.lineTo(cx - 2.6, y0 + 2.2);
        g.lineTo(cx + 1, y0 + 1.2);
        g.lineTo(cx + 3.6, y0 + 3.4);
        g.lineTo(cx + 3.2, y0 + S - 1);
        g.closePath();
        g.fill();
        g.fillStyle = '#b7b4ae';
        g.beginPath();
        g.moveTo(cx - 2.6, y0 + 2.2);
        g.lineTo(cx + 1, y0 + 1.2);
        g.lineTo(cx, y0 + 4.2);
        g.lineTo(cx - 2.8, y0 + 4.6);
        g.closePath();
        g.fill();
        if (p.kind === 'ore') {
          g.fillStyle = '#ff9a3c';
          g.beginPath();
          g.moveTo(cx + 1.2, y0 + 3);
          g.lineTo(cx + 2.8, y0 + 4.6);
          g.lineTo(cx + 1.2, y0 + 6.2);
          g.lineTo(cx - 0.4, y0 + 4.6);
          g.closePath();
          g.fill();
        }
        break;
      }
      case 'bush': {
        g.fillStyle = '#4f9a48';
        g.beginPath();
        g.arc(cx, cy + 0.6, 2.8, 0, 7);
        g.fill();
        g.fillStyle = '#e86a8a';
        g.fillRect(cx - 1.4, cy - 0.6, 1.4, 1.4);
        g.fillStyle = '#f4d35e';
        g.fillRect(cx + 0.8, cy + 0.6, 1.4, 1.4);
        break;
      }
      case 'house': {
        const w = p.w * S;
        const h = p.h * S;
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.fillRect(x0 + 1.5, y0 + 1.5, w, h);
        g.fillStyle = p.style === 'brick' ? '#aab4c2' : '#d2a96a';
        g.fillRect(x0, y0 + h * 0.42, w, h * 0.58);
        g.fillStyle = p.tint ?? '#b8503a';
        g.beginPath();
        g.moveTo(x0 - 1.5, y0 + h * 0.5);
        g.lineTo(x0 + w / 2, y0 - 1);
        g.lineTo(x0 + w + 1.5, y0 + h * 0.5);
        g.closePath();
        g.fill();
        g.fillStyle = '#4a2f1c';
        g.fillRect(x0 + w / 2 - 1.2, y0 + h - 4, 2.4, 4);
        break;
      }
      case 'beacon': {
        g.fillStyle = '#ffe08a';
        g.beginPath();
        g.arc(cx, cy, 3.6, 0, 7);
        g.fill();
        g.strokeStyle = '#fff6d0';
        g.lineWidth = 1;
        g.beginPath();
        g.arc(cx, cy, 5.4, 0, 7);
        g.stroke();
        break;
      }
      case 'camp': {
        tri(cx, y0 + 0.5, y0 + S, 4.6, '#d9c28a');
        g.fillStyle = '#6a4a28';
        g.fillRect(cx - 0.8, y0 + S - 3, 1.6, 3);
        break;
      }
      case 'lair': {
        g.fillStyle = '#7a1f1a';
        g.beginPath();
        g.arc(cx, cy, 4, 0, 7);
        g.fill();
        g.fillStyle = '#ffd9d0';
        g.fillRect(cx - 2, cy - 1.4, 1.6, 1.8);
        g.fillRect(cx + 0.4, cy - 1.4, 1.6, 1.8);
        g.fillRect(cx - 1.2, cy + 1.4, 2.4, 1);
        break;
      }
      case 'well':
      case 'workbench':
      case 'stove':
      case 'forge':
      case 'anvil':
      case 'barn':
      case 'coop': {
        g.fillStyle = p.kind === 'well' ? '#8a8a96' : '#9a6a3a';
        g.fillRect(x0 + 1, y0 + 1, p.w * S - 2, p.h * S - 2);
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.fillRect(x0 + 1, y0 + 1, p.w * S - 2, 1.5);
        break;
      }
      case 'cliff': {
        const w = p.w * S;
        const h = p.h * S;
        const t = p.tier ?? 1;
        g.fillStyle = t >= 3 ? '#cfcdc6' : t === 2 ? '#a9a69e' : '#85827b';
        g.fillRect(x0, y0, w, h);
        g.strokeStyle = 'rgba(30,26,22,0.55)';
        g.lineWidth = 1;
        g.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
        g.fillStyle = 'rgba(255,255,255,0.18)';
        g.fillRect(x0 + 1, y0 + 1, w - 2, 2);
        break;
      }
      case 'fence': {
        g.fillStyle = '#7a5230';
        g.fillRect(x0, cy - 0.6, S, 1.2);
        break;
      }
      case 'barrel':
      case 'crate':
      case 'lamp':
      case 'bench':
      case 'flowers':
      case 'board': {
        g.fillStyle = p.kind === 'lamp' ? '#ffd166' : p.kind === 'flowers' ? '#e86a8a' : '#8a5a30';
        g.fillRect(cx - 1.6, cy - 1.6, 3.2, 3.2);
        break;
      }
      default:
        break;
    }
  }
  images.set(world, img);
  return img;
}

type Ctx = CanvasRenderingContext2D;

/** A monster: a red blob with eyes; a boss is big, crowned and outlined in white. */
export function drawMonster(g: Ctx, x: number, y: number, r: number, boss: boolean): void {
  g.fillStyle = boss ? '#c4231f' : '#e0564a';
  g.strokeStyle = boss ? '#fff' : 'rgba(30,8,6,0.9)';
  g.lineWidth = boss ? 1.6 : 1;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#fff';
  const e = Math.max(0.8, r * 0.22);
  g.fillRect(x - r * 0.45, y - r * 0.2, e * 1.4, e * 1.4);
  g.fillRect(x + r * 0.1, y - r * 0.2, e * 1.4, e * 1.4);
  if (boss) {
    g.fillStyle = '#ffd24a';
    g.beginPath();
    g.moveTo(x - r * 0.8, y - r * 0.7);
    g.lineTo(x - r * 0.8, y - r * 1.5);
    g.lineTo(x - r * 0.3, y - r * 1.05);
    g.lineTo(x, y - r * 1.7);
    g.lineTo(x + r * 0.3, y - r * 1.05);
    g.lineTo(x + r * 0.8, y - r * 1.5);
    g.lineTo(x + r * 0.8, y - r * 0.7);
    g.closePath();
    g.fill();
  }
}

/** A resident: a gold round token with a darker rim; with an initial when big enough. */
export function drawNpc(g: Ctx, x: number, y: number, r: number, initial?: string): void {
  g.fillStyle = '#ffd166';
  g.strokeStyle = '#4a3410';
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  if (initial && r >= 5) {
    g.fillStyle = '#4a3410';
    g.font = `bold ${Math.round(r * 1.25)}px monospace`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(initial, x, y + 0.5);
  }
}

/** A chest: a small box with a lid line and a clasp, tinted by tier. */
export function drawChest(g: Ctx, x: number, y: number, r: number, tier: string): void {
  const col = tier === 'gold' ? '#ffd24a' : tier === 'silver' ? '#dfe6ee' : '#c58a4a';
  g.fillStyle = col;
  g.strokeStyle = 'rgba(30,20,8,0.95)';
  g.lineWidth = 1.2;
  g.fillRect(x - r, y - r * 0.7, r * 2, r * 1.4);
  g.strokeRect(x - r, y - r * 0.7, r * 2, r * 1.4);
  g.beginPath();
  g.moveTo(x - r, y - r * 0.1);
  g.lineTo(x + r, y - r * 0.1);
  g.stroke();
  g.fillStyle = '#4a3410';
  g.fillRect(x - r * 0.18, y - r * 0.3, r * 0.36, r * 0.5);
}

/** A lock for a shut gate. */
export function drawLock(g: Ctx, x: number, y: number, r: number): void {
  g.fillStyle = '#ff9a5b';
  g.strokeStyle = 'rgba(30,12,4,0.95)';
  g.lineWidth = 1.2;
  g.fillRect(x - r, y - r * 0.2, r * 2, r * 1.2);
  g.strokeRect(x - r, y - r * 0.2, r * 2, r * 1.2);
  g.beginPath();
  g.arc(x, y - r * 0.2, r * 0.6, Math.PI, 0);
  g.stroke();
}

/** A landmark: a lair is a red diamond with an X, anything else a gold flag. */
export function drawLandmark(g: Ctx, x: number, y: number, r: number, lair: boolean): void {
  g.strokeStyle = 'rgba(20,12,4,0.95)';
  g.lineWidth = 1.2;
  if (lair) {
    g.fillStyle = '#d2382e';
    g.beginPath();
    g.moveTo(x, y - r);
    g.lineTo(x + r, y);
    g.lineTo(x, y + r);
    g.lineTo(x - r, y);
    g.closePath();
    g.fill();
    g.stroke();
    g.strokeStyle = '#fff';
    g.beginPath();
    g.moveTo(x - r * 0.4, y - r * 0.4);
    g.lineTo(x + r * 0.4, y + r * 0.4);
    g.moveTo(x + r * 0.4, y - r * 0.4);
    g.lineTo(x - r * 0.4, y + r * 0.4);
    g.stroke();
  } else {
    g.fillStyle = '#6a4a28';
    g.fillRect(x - 0.7, y - r * 1.2, 1.4, r * 2.2);
    g.fillStyle = '#ffd166';
    g.beginPath();
    g.moveTo(x + 0.7, y - r * 1.2);
    g.lineTo(x + r * 1.3, y - r * 0.7);
    g.lineTo(x + 0.7, y - r * 0.2);
    g.closePath();
    g.fill();
    g.stroke();
  }
}
