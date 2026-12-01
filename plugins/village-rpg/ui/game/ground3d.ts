/** The ground as one texture: every tile painted top-down, 16 px per tile, hard-edged. */
import { hash2 } from './sprites';
import type { World } from './world';

export const TEX_PER_TILE = 16;

const rgb = (r: number, g: number, b: number) => `rgb(${r | 0},${g | 0},${b | 0})`;

export function paintGround(world: World): HTMLCanvasElement {
  const T = TEX_PER_TILE;
  const c = document.createElement('canvas');
  c.width = world.width * T;
  c.height = world.height * T;
  const g = c.getContext('2d')!;
  for (let ty = 0; ty < world.height; ty++) {
    for (let tx = 0; tx < world.width; tx++) {
      const kind = world.ground[ty][tx];
      const x = tx * T;
      const y = ty * T;
      const h = hash2(tx, ty);
      const v = (h - 0.5) * 18;
      switch (kind) {
        case 'water':
          g.fillStyle = rgb(48 + v, 112 + v, 150 + v);
          g.fillRect(x, y, T, T);
          g.fillStyle = 'rgba(190,230,255,0.45)';
          g.fillRect(x + ((h * 97) % 9), y + ((h * 31) % 12), 5, 1);
          g.fillRect(x + ((h * 53) % 8) + 2, y + ((h * 17) % 12) + 3, 4, 1);
          break;
        case 'stone':
          g.fillStyle = rgb(116 + v, 112 + v, 104 + v);
          g.fillRect(x, y, T, T);
          g.fillStyle = 'rgba(40,36,32,0.55)';
          g.fillRect(x, y + 7, T, 1);
          g.fillRect(x + 8, y, 1, 8);
          g.fillRect(x + 3, y + 8, 1, 8);
          g.fillRect(x + 12, y + 8, 1, 8);
          g.fillStyle = 'rgba(255,255,255,0.12)';
          g.fillRect(x + 1, y + 1, 6, 1);
          g.fillRect(x + 9, y + 8, 3, 1);
          break;
        case 'dirt':
          g.fillStyle = rgb(138 + v, 106 + v, 72 + v);
          g.fillRect(x, y, T, T);
          g.fillStyle = 'rgba(70,48,28,0.5)';
          for (let i = 0; i < 4; i++) g.fillRect(x + ((h * (13 + i * 7)) % 14), y + ((h * (29 + i * 5)) % 14), 2, 1);
          break;
        case 'field':
          g.fillStyle = rgb(112 + v, 82 + v, 52 + v);
          g.fillRect(x, y, T, T);
          g.fillStyle = 'rgba(60,40,24,0.55)';
          for (let i = 1; i < 4; i++) g.fillRect(x, y + i * 4, T, 1);
          break;
        case 'bridge':
          g.fillStyle = rgb(150 + v, 116 + v, 78 + v);
          g.fillRect(x, y, T, T);
          g.fillStyle = 'rgba(60,40,24,0.7)';
          for (let i = 0; i < 4; i++) g.fillRect(x, y + i * 4, T, 1);
          break;
        case 'ash':
          g.fillStyle = rgb(74 + v, 64 + v, 60 + v);
          g.fillRect(x, y, T, T);
          if (h > 0.82) {
            g.fillStyle = 'rgba(255,120,40,0.85)';
            g.fillRect(x + ((h * 91) % 12) + 2, y + ((h * 47) % 12) + 2, 2, 1);
          }
          break;
        case 'mud':
          g.fillStyle = rgb(92 + v, 90 + v, 48 + v);
          g.fillRect(x, y, T, T);
          g.fillStyle = 'rgba(40,40,20,0.4)';
          g.fillRect(x + ((h * 23) % 10), y + ((h * 61) % 10), 5, 2);
          break;
        case 'crag':
          g.fillStyle = rgb(124 + v, 120 + v, 118 + v);
          g.fillRect(x, y, T, T);
          g.fillStyle = 'rgba(50,48,52,0.5)';
          g.fillRect(x + ((h * 19) % 9), y, 1, 9);
          g.fillRect(x + ((h * 19) % 9), y + 9, 6, 1);
          break;
        case 'wild':
          g.fillStyle = rgb(52 + v, 92 + v, 48 + v);
          g.fillRect(x, y, T, T);
          g.fillStyle = 'rgba(20,50,24,0.5)';
          for (let i = 0; i < 4; i++) g.fillRect(x + ((h * (11 + i * 9)) % 14), y + ((h * (37 + i * 3)) % 13), 1, 3);
          break;
        default:
          // grass
          g.fillStyle = rgb(86 + v, 134 + v, 60 + v);
          g.fillRect(x, y, T, T);
          g.fillStyle = 'rgba(40,90,40,0.5)';
          for (let i = 0; i < 4; i++) g.fillRect(x + ((h * (13 + i * 11)) % 14), y + ((h * (7 + i * 17)) % 13), 1, 2);
          g.fillStyle = 'rgba(190,230,120,0.4)';
          g.fillRect(x + ((h * 71) % 14), y + ((h * 43) % 13), 1, 1);
      }
    }
  }
  return c;
}
