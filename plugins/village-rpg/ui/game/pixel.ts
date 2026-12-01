/**
 * Pixel-art drawing on a grid (see docs/ART_RULES.md): hard pixels, 3-tone
 * ramps with warm lights and cool shadows, a selective outline, light from the
 * top-left. Sprites are drawn at art-pixel size and scaled up by a whole
 * number with no smoothing.
 */
import { makeCanvas, type Sprite } from './sprites';

export type RGB = [number, number, number];

export const hexRgb = (h: string): RGB => {
  const s = h.replace('#', '');
  const f = s.length === 3 ? s.split('').map((c) => c + c).join('') : s;
  return [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)];
};
const mix = (a: RGB, b: RGB, t: number): RGB => [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];

/** light, mid, shadow */
export type Ramp = [RGB, RGB, RGB];

/** A 3-tone ramp from one colour: the light drifts warm and cream, the shadow cool and violet. */
export function rampOf(hex: string): Ramp {
  const c = hexRgb(hex);
  return [mix(c, [255, 236, 190], 0.38), c, mix(c, [58, 38, 104], 0.44)];
}
export const ramp3 = (a: string, b: string, c: string): Ramp => [hexRgb(a), hexRgb(b), hexRgb(c)];

export const INK: RGB = [27, 20, 32];
export const STEEL = ramp3('#eef3fa', '#aab6c6', '#6a7690');
export const WOOD = ramp3('#b98650', '#7f5732', '#4b3320');
export const GOLD = ramp3('#fff0a0', '#e8c25a', '#9a6a22');

export class Px {
  readonly w: number;
  readonly h: number;
  private d: Uint8ClampedArray;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.d = new Uint8ClampedArray(w * h * 4);
  }
  put(x: number, y: number, c: RGB): void {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    this.d[i] = c[0];
    this.d[i + 1] = c[1];
    this.d[i + 2] = c[2];
    this.d[i + 3] = 255;
  }
  has(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[(y * this.w + x) * 4 + 3] > 0;
  }
  get(x: number, y: number): RGB | null {
    if (!this.has(x, y)) return null;
    const i = (y * this.w + x) * 4;
    return [this.d[i], this.d[i + 1], this.d[i + 2]];
  }
  /** A shaded ellipse, lit from the top-left: light, mid and shadow bands. */
  ellipse(cx: number, cy: number, rx: number, ry: number, r: Ramp, opts: { lx?: number; ly?: number; topOnly?: boolean; filter?: (x: number, y: number) => boolean; hi?: number; lo?: number } = {}): void {
    const lx = opts.lx ?? -0.6;
    const ly = opts.ly ?? -0.8;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x + 0.5 - cx) / rx;
        const ny = (y + 0.5 - cy) / ry;
        if (nx * nx + ny * ny > 1 || (opts.topOnly && y + 0.5 > cy) || (opts.filter && !opts.filter(x, y))) continue;
        const d = -(nx * lx + ny * ly);
        this.put(x, y, r[d > (opts.hi ?? 0.45) ? 0 : d < (opts.lo ?? -0.15) ? 2 : 1]);
      }
    }
  }
  /** A box: light along the top-left edges, shadow along the bottom-right. */
  rect(x0: number, y0: number, x1: number, y1: number, r: Ramp): void {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        let i = 1;
        if (x === x0 || (y === y0 && x1 - x0 > 3)) i = 0;
        if (x === x1 || y === y1) i = 2;
        this.put(x, y, r[i]);
      }
    }
  }
  fillRect(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.put(x, y, c);
  }
  line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.put(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) (err += dy), (x0 += sx);
      if (e2 <= dx) (err += dx), (y0 += sy);
    }
  }
  /** A limb: a thick line with the top-left side lit and the bottom-right in shadow. */
  limb(x0: number, y0: number, x1: number, y1: number, thick: number, r: Ramp): void {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0)));
    const half = (thick - 1) / 2;
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const y = y0 + ((y1 - y0) * i) / n;
      for (let oy = -Math.ceil(half); oy <= Math.ceil(half); oy++) {
        for (let ox = -Math.ceil(half); ox <= Math.ceil(half); ox++) {
          if (ox * ox + oy * oy > half * half + 0.6) continue;
          this.put(x + ox, y + oy, ox + oy < -half * 0.5 ? r[0] : ox + oy > half * 0.5 ? r[2] : r[1]);
        }
      }
    }
  }
  /** One-pixel outline outside the silhouette in a darker, cooler tint of the neighbour (never pure black). */
  outline(): void {
    const add: [number, number, RGB][] = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.has(x, y)) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const c = this.get(x + dx, y + dy);
          if (c) {
            add.push([x, y, [Math.round(c[0] * 0.42 + 14), Math.round(c[1] * 0.36 + 8), Math.round(c[2] * 0.46 + 26)]]);
            break;
          }
        }
      }
    }
    for (const [x, y, c] of add) this.put(x, y, c);
  }
  /** Scaled up by a whole number with hard edges; the anchor is the feet (ax, ay in art pixels). */
  toSprite(k: number, ax: number, ay: number): Sprite {
    const src = makeCanvas(this.w, this.h);
    const sctx = src.getContext('2d')!;
    const img = sctx.createImageData(this.w, this.h);
    img.data.set(this.d);
    sctx.putImageData(img, 0, 0);
    const out = makeCanvas(this.w * k, this.h * k);
    const octx = out.getContext('2d')!;
    octx.imageSmoothingEnabled = false;
    octx.drawImage(src, 0, 0, this.w * k, this.h * k);
    return { canvas: out, ax: ax * k, ay: ay * k };
  }
}
