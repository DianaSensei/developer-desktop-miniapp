/**
 * The ground as one texture, painted per pixel: every kind of ground has its
 * own material (grass blades, cobbles, furrows, pebbles, ripples), the edges
 * between kinds wander instead of following the tile grid, and a darker rim
 * sits along each border so paths and water read at a glance.
 */
import type { World } from './world';

/** Texture pixels per tile. */
export const TEX_PER_TILE = 24;

type RGB = [number, number, number];

const h2 = (x: number, y: number): number => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return (((h ^ (h >>> 16)) >>> 0) % 100000) / 100000;
};
/** Smooth value noise. */
const vn = (x: number, y: number): number => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = h2(xi, yi);
  const b = h2(xi + 1, yi);
  const c = h2(xi, yi + 1);
  const d = h2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const shade = (c: RGB, f: number): RGB => [c[0] * f, c[1] * f, c[2] * f];

const PAL: Record<string, [RGB, RGB]> = {
  grass: [[78, 140, 56], [112, 168, 66]],
  wild: [[46, 98, 50], [70, 124, 58]],
  dirt: [[132, 98, 64], [160, 122, 80]],
  field: [[104, 72, 48], [126, 90, 58]],
  stone: [[120, 114, 104], [158, 150, 136]],
  bridge: [[138, 100, 64], [172, 128, 82]],
  ash: [[58, 52, 52], [84, 74, 70]],
  mud: [[84, 80, 44], [112, 104, 56]],
  crag: [[112, 108, 108], [150, 146, 142]],
  sand: [[206, 178, 118], [232, 206, 146]],
  moss: [[52, 96, 58], [74, 128, 70]],
  snow: [[222, 230, 238], [246, 250, 252]],
  water: [[40, 108, 150], [72, 154, 190]],
};

export function paintGround(world: World): HTMLCanvasElement {
  const T = TEX_PER_TILE;
  const W = world.width * T;
  const H = world.height * T;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const img = g.createImageData(W, H);
  const d = img.data;
  const kindAt = (tx: number, ty: number): string => {
    const x = Math.max(0, Math.min(world.width - 1, tx));
    const y = Math.max(0, Math.min(world.height - 1, ty));
    return world.ground[y][x];
  };
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const u = px / T;
      const v = py / T;
      // wandering borders
      const wu = u + (vn(u * 2.6, v * 2.6) - 0.5) * 0.5;
      const wv = v + (vn(u * 2.6 + 40, v * 2.6 + 40) - 0.5) * 0.5;
      const kind = kindAt(Math.floor(wu), Math.floor(wv));
      const pal = PAL[kind] ?? PAL.grass;
      // broad colour drift plus fine grain
      const broad = vn(u * 0.7, v * 0.7);
      const mid = vn(u * 3.1 + 9, v * 3.1 + 9);
      const grain = h2(px, py);
      let col = mix(pal[0], pal[1], broad * 0.7 + mid * 0.3);
      switch (kind) {
        case 'grass':
        case 'wild': {
          // blades: short dark and light strokes
          if (grain > 0.93) col = shade(col, 0.72);
          else if (grain < 0.05) col = mix(col, [190, 224, 120], 0.35);
          if (kind === 'grass' && h2(px >> 2, py >> 2) > 0.985) col = ([[235, 120, 150], [246, 214, 96], [255, 255, 255], [180, 150, 255]] as RGB[])[Math.floor(h2(px >> 3, py >> 3) * 4) % 4];
          break;
        }
        case 'dirt':
        case 'mud':
          if (grain > 0.95) col = shade(col, 0.6);
          else if (grain < 0.03) col = mix(col, [200, 170, 130], 0.4);
          break;
        case 'field': {
          const furrow = Math.sin((py / T) * Math.PI * 4);
          col = shade(col, 0.88 + furrow * 0.12);
          break;
        }
        case 'stone':
        case 'crag':
        case 'bridge': {
          if (kind === 'bridge') {
            const plank = (py % (T / 3)) < 1.5 ? 0.62 : 1;
            col = shade(col, plank * (0.92 + h2(px >> 3, py >> 2) * 0.14));
          } else {
            // cobbles: jittered cells, a dark grout between them, each stone its own tone
            const cu = u * 3.2;
            const cv = v * 3.2;
            const ci = Math.floor(cu);
            const cj = Math.floor(cv);
            let d1 = 9;
            let d2 = 9;
            let id = 0;
            for (let oy = -1; oy <= 1; oy++)
              for (let ox = -1; ox <= 1; ox++) {
                const fx = ci + ox + 0.2 + h2(ci + ox, cj + oy) * 0.6;
                const fy = cj + oy + 0.2 + h2(cj + oy + 77, ci + ox + 13) * 0.6;
                const dd = (cu - fx) ** 2 + (cv - fy) ** 2;
                if (dd < d1) {
                  d2 = d1;
                  d1 = dd;
                  id = (ci + ox) * 31 + (cj + oy);
                } else if (dd < d2) d2 = dd;
              }
            const edge = Math.sqrt(d2) - Math.sqrt(d1);
            const tone = 0.82 + h2(id, 5) * 0.34;
            col = shade(col, tone);
            if (edge < 0.1) col = shade(col, 0.45 + edge * 4);
            else if (edge < 0.2 && cu - ci < 0.5) col = shade(col, 1.08);
          }
          break;
        }
        case 'ash':
          if (grain > 0.985) col = [255, 130, 50];
          else if (grain > 0.9) col = shade(col, 0.7);
          break;
        case 'water': {
          const ripple = Math.sin(u * 9 + vn(u * 2, v * 2) * 6) * Math.sin(v * 7 + vn(u * 2 + 5, v * 2) * 6);
          if (ripple > 0.78) col = mix(col, [220, 244, 255], 0.55);
          break;
        }
      }
      // a darker rim and a lighter fringe along borders between kinds
      const e = 0.07;
      const kr = kindAt(Math.floor(wu + e), Math.floor(wv));
      const kb = kindAt(Math.floor(wu), Math.floor(wv + e));
      if (kr !== kind || kb !== kind) {
        if (kind === 'water') col = mix(col, [236, 250, 255], 0.5);
        else if (kr === 'water' || kb === 'water') col = shade(col, 0.7);
        else col = shade(col, 0.82);
      }
      const i = (py * W + px) * 4;
      d[i] = col[0];
      d[i + 1] = col[1];
      d[i + 2] = col[2];
      d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}
