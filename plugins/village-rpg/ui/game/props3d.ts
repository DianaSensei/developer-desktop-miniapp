/**
 * Props as small 3D models (units are tiles; y is up). Everything is built from
 * primitives with flat colours and a few procedural textures, so the look stays
 * hand-made and consistent: hard-edged, warm light, soft shadows.
 */
import { ConeGeometry, Container3D, CubeGeometry, PlaneGeometry, CylinderGeometry, IcosahedronGeometry, Material3D, Mesh3D, SphereGeometry } from '@pixi/3d';
import { Matrix, Texture } from 'pixi.js';
import { kayProp } from './kay';
import { hash2 } from './sprites';
import type { Prop } from './world';

function tex(size: number, paint: (g: CanvasRenderingContext2D, s: number) => void): Texture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d')!, size);
  const t = Texture.from(c);
  t.source.style.scaleMode = 'nearest';
  t.source.style.addressMode = 'repeat';
  t.source.style.update();
  return t;
}
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

export const T = {
  planks: tex(64, (g, s) => {
    g.fillStyle = '#c99358';
    g.fillRect(0, 0, s, s);
    for (let x = 0; x < 8; x++) {
      const v = rnd() * 28;
      g.fillStyle = `rgb(${190 + v},${134 + v * 0.7},${82 + v * 0.4})`;
      g.fillRect(x * 8 + 1, 0, 6, s);
      g.fillStyle = 'rgba(70,40,20,.4)';
      g.fillRect(x * 8 + 2 + rnd() * 3, rnd() * s, 1, 6 + rnd() * 10);
    }
  }),
  bricks: tex(64, (g, s) => {
    g.fillStyle = '#7a8496';
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < 8; y++)
      for (let x = -1; x < 5; x++) {
        const v = rnd() * 36;
        g.fillStyle = `rgb(${150 + v},${160 + v},${178 + v * 0.8})`;
        g.fillRect(x * 16 + (y % 2) * 8 + 1, y * 8 + 1, 14, 6);
      }
  }),
  tiles: tex(64, (g, s) => {
    g.fillStyle = '#8a3a22';
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 5; x++) {
        const v = rnd() * 34;
        g.fillStyle = `rgb(${196 + v * 0.4},${98 + v * 0.5},${60 + v * 0.3})`;
        g.fillRect(x * 13 + (y % 2) * 6 + 1, y * 8 + 1, 11, 6);
      }
  }),
  stone: tex(64, (g, s) => {
    g.fillStyle = '#7a766c';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 14; i++) {
      const v = rnd() * 40;
      g.fillStyle = `rgb(${130 + v},${126 + v},${116 + v})`;
      g.beginPath();
      g.ellipse(rnd() * s, rnd() * s, 7, 5, rnd() * 3, 0, 7);
      g.fill();
    }
  }),
  bark: tex(32, (g, s) => {
    g.fillStyle = '#5a3a24';
    g.fillRect(0, 0, s, s);
    for (let x = 0; x < 8; x++) {
      g.fillStyle = `rgba(30,18,10,${0.2 + rnd() * 0.3})`;
      g.fillRect(x * 4, 0, 1, s);
    }
  }),
};

export const M = (o: ConstructorParameters<typeof Material3D>[0]) => new Material3D({ metallic: 0, roughness: 0.88, ...o });
const mats = new Map<string, Material3D>();
const mat = (key: string, make: () => Material3D) => {
  let m = mats.get(key);
  if (!m) mats.set(key, (m = make()));
  return m;
};
export const flat = (c: number, rough = 0.88) => mat(`f${c}:${rough}`, () => M({ baseColor: c, roughness: rough }));
export const textured = (t: Texture, key: string, repeat = 1, tint = 0xffffff, rough = 0.85) => mat(`t${key}${repeat}${tint}`, () => M({ baseColor: tint, baseColorTexture: t, roughness: rough, uvTransform: new Matrix().scale(repeat, repeat) }));
export const glow = (c: number, strength: number) => mat(`g${c}:${strength}`, () => M({ baseColor: 0x201810, emissive: { color: c, strength } }));

const cube = new Map<string, CubeGeometry>();
export const box = (w: number, h: number, d: number) => {
  const k = `${w},${h},${d}`;
  let g = cube.get(k);
  if (!g) cube.set(k, (g = new CubeGeometry({ width: w, height: h, depth: d })));
  return g;
};
const cyls = new Map<string, CylinderGeometry>();
export const cyl = (rt: number, rb: number, h: number, seg = 12) => {
  const k = `${rt},${rb},${h},${seg}`;
  let g = cyls.get(k);
  if (!g) cyls.set(k, (g = new CylinderGeometry({ radiusTop: rt, radiusBottom: rb, height: h, radialSegments: seg })));
  return g;
};
const cones = new Map<string, ConeGeometry>();
export const cone = (r: number, h: number, seg = 8) => {
  const k = `${r},${h},${seg}`;
  let g = cones.get(k);
  if (!g) cones.set(k, (g = new ConeGeometry({ radius: r, height: h, radialSegments: seg })));
  return g;
};

export function put(parent: Container3D, geometry: Mesh3D['geometry'], material: Material3D, x: number, y: number, z: number, o: { ry?: number; sx?: number; sy?: number; sz?: number; shadow?: boolean } = {}): Mesh3D {
  const m = new Mesh3D({ geometry, material });
  m.position.set(x, y, z);
  if (o.ry) m.rotation.y = o.ry;
  if (o.sx !== undefined || o.sy !== undefined || o.sz !== undefined) m.scale.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
  m.castShadow = o.shadow ?? true;
  m.receiveShadow = true;
  parent.addChild(m);
  return m;
}

/** A warm point light is added by the scene for the props that glow at night; this lists them. */
export interface Glow {
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
  range: number;
}

export interface Built {
  root: Container3D;
  glows: Glow[];
  /** Materials of a tall prop that fades while it hides the player. */
  fade?: { alpha: number; alphaMode: string }[];
  fadeAlpha?: number;
}

function house(p: Prop, root: Container3D, glows: Glow[]): void {
  const w = p.w;
  const d = p.h;
  const WH = 1.55;
  const brick = p.style === 'brick';
  const wall = brick ? textured(T.bricks, 'b', Math.max(w, d) * 0.9, 0xffffff, 0.92) : textured(T.planks, 'p', Math.max(w, d) * 0.9, 0xffffff, 0.85);
  const base = 0.3;
  // stone plinth with a darker course on top
  put(root, box(w + 0.16, base, d + 0.16), textured(T.stone, 's', 3), 0, base / 2, 0);
  put(root, box(w + 0.1, 0.06, d + 0.1), flat(0x56524a), 0, base + 0.02, 0);
  put(root, box(w, WH, d), wall, 0, base + WH / 2, 0);
  const top = base + WH;
  // timber frame: corner posts, a rail under the roof and one at mid height (wooden houses carry it dark, brick houses light stone quoins)
  const beam = brick ? flat(0xcfd4dc, 0.7) : flat(0x4a2e1a, 0.9);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) put(root, box(0.16, WH, 0.16), beam, (sx * w) / 2, base + WH / 2, (sz * d) / 2);
  put(root, box(w + 0.1, 0.14, d + 0.1), beam, 0, top - 0.05, 0);
  if (!brick) {
    put(root, box(w, 0.08, 0.1), beam, 0, base + WH * 0.5, d / 2 + 0.01);
    for (let i = 1; i < Math.round(w); i++) put(root, box(0.09, WH - 0.1, 0.1), beam, -w / 2 + (i * w) / Math.round(w), base + WH / 2, d / 2 + 0.01);
  }
  // hip roof with a deep eave, a ridge cap and a row of lighter tiles at the edge
  const roofCol = p.tint ? Number.parseInt(p.tint.replace('#', ''), 16) : 0xc4623a;
  const r = Math.max(w, d) * 0.78;
  const roof = put(root, cone(r, 1.6, 4), textured(T.tiles, 'r', 4, roofCol === 0xc4623a ? 0xffffff : roofCol, 0.65), 0, top + 0.8, 0, { ry: Math.PI / 4 });
  roof.scale.set((w + 0.9) / (r * 1.414), 1, (d + 0.9) / (r * 1.414));
  put(root, box(0.1, 0.1, 0.1), flat(0x3a1e12), 0, top + 1.62, 0);
  // chimney with a cap
  put(root, box(0.42, 1.1, 0.42), textured(T.stone, 'c', 2), w * 0.22, top + 0.75, -d * 0.2);
  put(root, box(0.56, 0.1, 0.56), flat(0x4a463e), w * 0.22, top + 1.34, -d * 0.2);
  // door with a frame, a lintel, a step and a lantern
  put(root, box(0.78, 0.1, 0.16), flat(0x4a2e1a), 0, base + 1.18, d / 2 + 0.05);
  put(root, box(0.1, 1.1, 0.16), flat(0x4a2e1a), -0.36, base + 0.55, d / 2 + 0.05);
  put(root, box(0.1, 1.1, 0.16), flat(0x4a2e1a), 0.36, base + 0.55, d / 2 + 0.05);
  put(root, box(0.62, 1.05, 0.08), flat(0x5a3a22, 0.7), 0, base + 0.52, d / 2 + 0.03);
  put(root, new SphereGeometry({ radius: 0.04 }), flat(0xe0b04a, 0.3), 0.2, base + 0.5, d / 2 + 0.09, { shadow: false });
  put(root, box(1.0, 0.1, 0.4), textured(T.stone, 'st', 1), 0, 0.05, d / 2 + 0.28);
  put(root, box(0.1, 0.18, 0.1), glow(0xffc060, 2.5), 0.62, base + 1.0, d / 2 + 0.1, { shadow: false });
  glows.push({ x: 0.62, y: base + 1.0, z: d / 2 + 0.5, color: 0xffb060, intensity: 4.5, range: 4.5 });
  // windows: frame, glowing glass, mullions, shutters and a flower box
  for (const wx of [-w * 0.3, w * 0.3]) {
    const wy = base + 0.95;
    put(root, box(0.62, 0.62, 0.1), flat(0xf0e8d8, 0.6), wx, wy, d / 2 + 0.03);
    put(root, box(0.46, 0.46, 0.1), glow(0xffc866, 1.6), wx, wy, d / 2 + 0.07, { shadow: false });
    put(root, box(0.05, 0.46, 0.12), flat(0xf0e8d8, 0.6), wx, wy, d / 2 + 0.09, { shadow: false });
    put(root, box(0.46, 0.05, 0.12), flat(0xf0e8d8, 0.6), wx, wy, d / 2 + 0.09, { shadow: false });
    put(root, box(0.16, 0.62, 0.06), flat(0x3f6a5a), wx - 0.4, wy, d / 2 + 0.04);
    put(root, box(0.16, 0.62, 0.06), flat(0x3f6a5a), wx + 0.4, wy, d / 2 + 0.04);
    put(root, box(0.7, 0.12, 0.2), flat(0x6a4a2a), wx, wy - 0.38, d / 2 + 0.12);
    for (let i = 0; i < 4; i++) put(root, new SphereGeometry({ radius: 0.06 }), flat([0xe86a8a, 0xf4d35e, 0xffffff, 0xb992ff][i]), wx - 0.24 + i * 0.16, wy - 0.28, d / 2 + 0.14, { shadow: false });
    glows.push({ x: wx, y: wy, z: d / 2 + 0.6, color: 0xffb860, intensity: 2, range: 3 });
  }
  // side windows too, so the houses read from every camera turn
  for (const sd of [-1, 1]) put(root, box(0.1, 0.5, 0.5), glow(0xffc866, 1.4), (sd * w) / 2 + sd * 0.03, base + 0.95, 0, { shadow: false });
  put(root, box(0.5, 0.5, 0.1), glow(0xffc866, 1.2), 0, base + 0.95, -d / 2 - 0.03, { shadow: false });
}

/** Leaf cards: cut-out textures of leaves or needles, so crowns have ragged edges and gaps instead of smooth plastic lumps. */
function leafTexture(kind: 'broad' | 'pine', palette: string[], seedN: number): Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  let sd = seedN * 977 + 13;
  const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  if (kind === 'broad') {
    for (let i = 0; i < 170; i++) {
      const cx = 64 + (r() - 0.5) * 100;
      const cy = 64 + (r() - 0.5) * 100;
      if ((cx - 64) ** 2 + (cy - 64) ** 2 > 56 * 56) continue;
      const light = 1 - (cy / 128) * 0.55 + (r() - 0.5) * 0.25;
      const col = palette[Math.floor(r() * palette.length)];
      g.save();
      g.translate(cx, cy);
      g.rotate(r() * 6.28);
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(0, 0, 6 + r() * 5, 3.5 + r() * 2.5, 0, 0, 7);
      g.fill();
      g.fillStyle = `rgba(${light > 0.8 ? '255,255,200' : '10,30,10'},${Math.abs(light - 0.8) * 0.8})`;
      g.fill();
      g.strokeStyle = 'rgba(15,40,15,0.55)';
      g.lineWidth = 1;
      g.stroke();
      g.restore();
    }
  } else {
    // a drooping fan of needles
    for (let tier = 0; tier < 3; tier++) {
      for (let i = 0; i < 90; i++) {
        const a = -Math.PI / 2 + (r() - 0.5) * (2.0 - tier * 0.25);
        const len = 30 + r() * 30 - tier * 6;
        const x0 = 64;
        const y0 = 22 + tier * 30;
        g.strokeStyle = palette[Math.floor(r() * palette.length)];
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(x0, y0);
        g.quadraticCurveTo(x0 + Math.cos(a) * len * 0.6, y0 + Math.sin(a) * len * 0.3 + len * 0.3, x0 + Math.cos(a) * len, y0 + len * 0.55 + (r() - 0.5) * 6);
        g.stroke();
      }
    }
  }
  const t = Texture.from(c);
  t.source.style.scaleMode = 'linear';
  t.source.style.update();
  return t;
}
export const BROAD = [
  leafTexture('broad', ['#4f9a3e', '#5eae48', '#3f8a35', '#74bb54', '#468f3a'], 1),
  leafTexture('broad', ['#5a9e3a', '#6fb344', '#4a8a30', '#86c050', '#c4a838'], 2),
  leafTexture('broad', ['#3e8a46', '#4d9c50', '#337a3c', '#62ad5a', '#2f7440'], 3),
];
const PINE = [
  leafTexture('pine', ['#2c6a3c', '#357a45', '#265e36', '#418a50'], 4),
  leafTexture('pine', ['#33733f', '#3f8449', '#2a6636', '#4c9658'], 5),
];
export const leafMat = (t: Texture, key: string) => mat(`leaf${key}`, () => M({ baseColor: 0xffffff, baseColorTexture: t, alphaMode: 'mask', alphaCutoff: 0.5, doubleSided: true, roughness: 1 }));
const quads = new Map<number, PlaneGeometry>();
export const quad = (size: number) => {
  let g = quads.get(size);
  if (!g) quads.set(size, (g = new PlaneGeometry({ width: size, height: size })));
  return g;
};

function tree(p: Prop, root: Container3D, dead = false): void {
  const h = hash2(p.x, p.y);
  const s = 0.85 + h * 0.5;
  put(root, cyl(0.11 * s, 0.2 * s, 1.0 * s, 8), textured(T.bark, 'k', 2, 0xffffff, 1), 0, 0.5 * s, 0);
  for (let i = 0; i < 3; i++) put(root, cyl(0.04, 0.09, 0.3, 5), textured(T.bark, 'k', 2, 0xffffff, 1), Math.cos(i * 2.1 + h * 7) * 0.14 * s, 0.08, Math.sin(i * 2.1 + h * 7) * 0.14 * s, { shadow: false });
  if (dead) {
    put(root, cyl(0.07, 0.1, 1.2, 6), flat(0x4a3c34, 1), 0, 1.4, 0);
    for (const [rz, ry, hy] of [[0.8, 0.4, 1.5], [-0.9, 2.3, 1.9], [0.7, 4.2, 1.2], [-0.6, 5.2, 2.1]] as const) {
      const b = put(root, cyl(0.025, 0.06, 0.9, 5), flat(0x4a3c34, 1), 0, hy, 0);
      b.rotation.set(0, ry, rz);
      b.position.set(Math.sin(ry) * 0.28, hy, Math.cos(ry) * 0.28);
    }
    return;
  }
  const pine = h > 0.45;
  const variant = Math.floor(h * 1000) % 3;
  if (pine) {
    // a dark core, then tiers of needle fans turned a different way each time
    put(root, cone(0.5 * s, 2.3 * s, 8), flat(0x1f4a2c, 1), 0, 1.7 * s, 0);
    const mt = leafMat(PINE[variant % 2], `p${variant % 2}`);
    for (let tier = 0; tier < 5; tier++) {
      const ty = (0.95 + tier * 0.42) * s;
      const size = (1.9 - tier * 0.28) * s;
      for (let k = 0; k < 3; k++) {
        const q = put(root, quad(size), mt, 0, ty, 0, { shadow: true });
        q.rotation.set(-1.15, (k * Math.PI) / 3 + tier * 0.7 + h * 6, 0);
        q.position.set(0, ty, 0);
      }
    }
    put(root, cone(0.16 * s, 0.5 * s, 6), flat(0x2f6b3a, 1), 0, (3.2 - 0.0) * s * 0.78, 0);
  } else {
    put(root, new IcosahedronGeometry({ radius: 0.7 * s, detail: 1 }), flat(0x2c6a30, 1), 0, 1.75 * s, 0); // shadowed heart of the crown
    const mt = leafMat(BROAD[variant], `b${variant}`);
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + h * 7;
      const rr = i === 0 ? 0 : 0.32 * s;
      const y = (1.75 + (i % 3 - 1) * 0.35 + (i === 0 ? 0.3 : 0)) * s;
      const q = put(root, quad(1.7 * s), mt, Math.cos(a) * rr, y, Math.sin(a) * rr);
      q.rotation.set(((i % 3) - 1) * 0.55, a, ((i % 2) - 0.5) * 0.7);
    }
  }
}

function rock(p: Prop, root: Container3D, ore = false): void {
  const h = hash2(p.x, p.y);
  const s = 0.5 + h * 0.3;
  const stone = ore ? 0x6e6a66 : [0x8b8a86, 0x7d7c7a, 0x9a9890][Math.floor(h * 3) % 3];
  put(root, new IcosahedronGeometry({ radius: s, detail: 1 }), flat(stone, 0.95), 0, s * 0.42, 0, { sy: 0.72, ry: h * 6 });
  put(root, new IcosahedronGeometry({ radius: s * 0.55, detail: 1 }), flat(stone, 0.95), s * 0.8, s * 0.2, s * 0.3, { sy: 0.75, ry: h * 3 });
  put(root, new IcosahedronGeometry({ radius: s * 0.38, detail: 1 }), flat(stone, 0.95), -s * 0.7, s * 0.14, -s * 0.4, { sy: 0.8, ry: h * 9 });
  // moss on top
  put(root, new IcosahedronGeometry({ radius: s * 0.5, detail: 1 }), flat(0x5a8a48, 1), -s * 0.1, s * 0.62, s * 0.05, { sy: 0.3, ry: h * 5, shadow: false });
  if (ore) for (let i = 0; i < 5; i++) put(root, new IcosahedronGeometry({ radius: 0.1, detail: 0 }), glow(0xe08a40, 1.2), Math.cos(i * 1.4 + h * 5) * s * 0.75, s * (0.3 + (i % 3) * 0.2), Math.sin(i * 1.4 + h * 5) * s * 0.75, { shadow: false });
}

function bush(p: Prop, root: Container3D): void {
  const h = hash2(p.x, p.y);
  put(root, new SphereGeometry({ radius: 0.28 }), flat(0x2f6a34, 1), 0, 0.25, 0, { sy: 0.8 });
  const mt = leafMat(BROAD[Math.floor(h * 1000) % 3], `b${Math.floor(h * 1000) % 3}`);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.9 + h * 7;
    const q = put(root, quad(0.8), mt, Math.cos(a) * 0.12, 0.3, Math.sin(a) * 0.12);
    q.rotation.set(((i % 3) - 1) * 0.5, a, ((i % 2) - 0.5) * 0.6);
  }
  for (let i = 0; i < 6; i++) put(root, new SphereGeometry({ radius: 0.05 }), flat([0xe86a8a, 0xf4d35e, 0xffffff, 0xb992ff][(i + Math.floor(h * 4)) % 4], 0.8), Math.cos(i * 1.1 + h * 5) * 0.36, 0.38 + (i % 3) * 0.06, Math.sin(i * 1.1 + h * 5) * 0.36, { shadow: false });
}

/** Trees, rocks and ore from the KayKit packs, sized to the village's tiles; false when they are not loaded. */
function kayNature(p: Prop, root: Container3D, fade: Built['fade'] & object): boolean {
  if (p.kind !== 'tree' && p.kind !== 'deadtree' && p.kind !== 'rock' && p.kind !== 'ore') return false;
  const h = hash2(p.x, p.y);
  const pick = (list: string[]) => list[Math.floor(h * 997) % list.length];
  const fit = (name: string, target: number, by: 'height' | 'width', pack: 'nature' | 'halloween' = 'nature'): Container3D | null => {
    const tall = by === 'height';
    const m = kayProp(pack, name, tall);
    if (!m) return null;
    if (tall) fade.push(...(m.materials as unknown as { alpha: number; alphaMode: string }[]));
    const b = m.getLocalBounds().getSize();
    const k = target / (by === 'height' ? b.y : Math.max(b.x, b.z));
    m.scale.set(k, k, k);
    m.rotation.set(0, h * 6.28, 0);
    return m;
  };
  let node: Container3D | null = null;
  if (p.kind === 'tree') node = fit(pick(['Tree_1_A_Color1', 'Tree_1_B_Color1', 'Tree_2_A_Color1', 'Tree_2_B_Color1', 'Tree_2_C_Color1', 'Tree_3_A_Color1', 'Tree_4_A_Color1', 'Tree_4_B_Color1']), 2.7 + h * 0.9, 'height');
  else if (p.kind === 'deadtree') node = fit(pick(['tree_dead_large', 'tree_dead_medium', 'tree_dead_small']), 2.4, 'height', 'halloween');
  else node = fit(pick(['Rock_1_G_Color1', 'Rock_2_D_Color1', 'Rock_3_J_Color1', 'Rock_3_A_Color1', 'Rock_1_D_Color1']), 1.1 + h * 0.4, 'width');
  if (!node) return false;
  root.addChild(node);
  if (p.kind === 'ore') {
    const ore = kayProp('resources', 'Iron_Nuggets');
    if (ore) {
      ore.position.set(0.15, 0.55, 0.1);
      ore.scale.set(1.4, 1.4, 1.4);
      root.addChild(ore);
    }
  }
  return true;
}

/** One dungeon-pack model sized to a target height or width; false when the packs are not loaded. */
function kayPut(root: Container3D, name: string, target: number, by: 'height' | 'width', ry = 0): boolean {
  const m = kayProp('dungeon', name);
  if (!m) return false;
  const b = m.getLocalBounds().getSize();
  const k = target / (by === 'height' ? b.y : Math.max(b.x, b.z));
  m.scale.set(k, k, k);
  m.rotation.set(0, ry, 0);
  root.addChild(m);
  return true;
}

export function buildProp(p: Prop): Built | null {
  const root = new Container3D();
  const glows: Glow[] = [];
  const fade: NonNullable<Built['fade']> = [];
  switch (p.kind) {
    case 'house':
      house(p, root, glows);
      break;
    case 'tree':
      if (!kayNature(p, root, fade)) tree(p, root);
      break;
    case 'deadtree':
      if (!kayNature(p, root, fade)) tree(p, root, true);
      break;
    case 'rock':
      if (!kayNature(p, root, fade)) rock(p, root);
      break;
    case 'ore':
      if (!kayNature(p, root, fade)) rock(p, root, true);
      break;
    case 'bush':
      bush(p, root);
      break;
    case 'lightning_rod':
      put(root, cyl(0.03, 0.05, 1.7, 6), flat(0x8a8f99, 0.4), 0, 0.85, 0);
      put(root, cone(0.05, 0.3, 6), flat(0xd8dde6, 0.3), 0, 1.85, 0);
      put(root, box(0.3, 0.05, 0.05), flat(0x8a8f99, 0.4), 0, 1.4, 0);
      put(root, box(0.3, 0.1, 0.3), flat(0x5a5f69, 0.8), 0, 0.05, 0);
      break;
    case 'pond':
    case 'lake': {
      // Dug water, tile by tile: an earth rim only on the edges that face dry land, so ponds built side by side become one pond.
      const dug = p.dug ?? new Set<string>();
      const R = 0.15;
      for (let j = 0; j < p.h; j++) {
        for (let i = 0; i < p.w; i++) {
          const gx = p.x + i;
          const gy = p.y + j;
          const ox = i - (p.w - 1) / 2;
          const oz = j - (p.h - 1) / 2;
          const fw = !dug.has(`${gx - 1},${gy}`);
          const fe = !dug.has(`${gx + 1},${gy}`);
          const fn = !dug.has(`${gx},${gy - 1}`);
          const fs = !dug.has(`${gx},${gy + 1}`);
          const wx = 1.02 - (fw ? R : 0) - (fe ? R : 0);
          const wz = 1.02 - (fn ? R : 0) - (fs ? R : 0);
          put(root, box(wx, 0.05, wz), flat(0x3f86c9, 0.2), ox + ((fw ? R : 0) - (fe ? R : 0)) / 2, 0.075, oz + ((fn ? R : 0) - (fs ? R : 0)) / 2, { shadow: false });
          put(root, box(0.96, 0.05, 0.96), flat(0x5a3f26, 0.95), ox, 0.025, oz, { shadow: false });
          if (fw) put(root, box(R, 0.1, 1), flat(0x6a4a2e, 0.95), ox - 0.5 + R / 2, 0.05, oz);
          if (fe) put(root, box(R, 0.1, 1), flat(0x6a4a2e, 0.95), ox + 0.5 - R / 2, 0.05, oz);
          if (fn) put(root, box(1, 0.1, R), flat(0x6a4a2e, 0.95), ox, 0.05, oz - 0.5 + R / 2);
          if (fs) put(root, box(1, 0.1, R), flat(0x6a4a2e, 0.95), ox, 0.05, oz + 0.5 - R / 2);
          const h = hash2(gx, gy);
          if (h < (p.kind === 'lake' ? 0.5 : 0.3) && (fw || fe || fn || fs)) {
            const sx = fw ? -0.4 : fe ? 0.4 : (h - 0.15) * 2 - 0.3;
            const sz = fn ? -0.4 : fs ? 0.4 : (h - 0.15) * 2 - 0.3;
            put(root, new SphereGeometry({ radius: 0.11 }), flat(0x9a9a94, 0.9), ox + sx * (fw || fe ? 1 : 0.6), 0.1, oz + sz * (fn || fs ? 1 : 0.6), { sy: 0.6 });
          }
        }
      }
      break;
    }
    case 'grain': {
      // A tuft of ripe wild wheat: golden stalks with ears.
      const h = hash2(p.x, p.y);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + h * 7;
        const rr = 0.06 + (i % 3) * 0.1;
        const hh = 0.55 + (i % 4) * 0.08;
        const st = put(root, cyl(0.012, 0.02, hh, 5), flat(0xc9a43a, 0.9), Math.cos(a) * rr, hh / 2, Math.sin(a) * rr, { shadow: false });
        st.rotation.set(Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12);
        put(root, cone(0.045, 0.2, 5), flat(0xe0b84a, 0.8), Math.cos(a) * rr, hh + 0.08, Math.sin(a) * rr, { shadow: false });
      }
      break;
    }
    case 'fence':
      put(root, box(1, 0.08, 0.08), flat(0x8a5a30), 0, 0.5, 0);
      put(root, box(1, 0.08, 0.08), flat(0x8a5a30), 0, 0.3, 0);
      put(root, box(0.1, 0.62, 0.1), flat(0x6a4426), -0.45, 0.31, 0);
      put(root, box(0.1, 0.62, 0.1), flat(0x6a4426), 0.45, 0.31, 0);
      break;
    case 'cliff': {
      // A terrace: layered rock strata under a lighter, grassier top, with a few boulders on the edge.
      const tier = p.tier ?? 1;
      const hgt = tier * 0.9;
      const w = p.w - 0.04;
      const d = p.h - 0.04;
      const layers = Math.max(2, Math.round(hgt / 0.3));
      for (let i = 0; i < layers; i++) {
        const sh = 0.78 + ((i * 7 + p.x * 3 + p.y) % 5) * 0.06;
        put(root, box(w - (i % 2) * 0.05, hgt / layers, d - (i % 2) * 0.05), flat(Math.round(0x8c / 1 * sh) * 0x10000 + Math.round(0x88 * sh) * 0x100 + Math.round(0x84 * sh), 0.95), 0, (i + 0.5) * (hgt / layers), 0);
      }
      put(root, box(w * 0.985, 0.08, d * 0.985), flat(tier >= 3 ? 0xd8d6d0 : 0xa8a59c, 0.95), 0, hgt + 0.02, 0);
      const h2 = hash2(p.x, p.y);
      for (let i = 0; i < Math.min(4, Math.floor(w * d / 8) + 1); i++) {
        const rk = kayProp('nature', ['Rock_1_D_Color1', 'Rock_3_A_Color1', 'Rock_2_D_Color1'][(i + Math.floor(h2 * 3)) % 3]);
        if (!rk) break;
        rk.scale.set(0.5, 0.5, 0.5);
        rk.position.set(((i * 0.37 + h2) % 1 - 0.5) * (w - 0.6), hgt + 0.04, ((i * 0.61 + h2 * 2) % 1 - 0.5) * (d - 0.6));
        root.addChild(rk);
      }
      break;
    }
    case 'sawmill':
    case 'kiln':
    case 'mill':
    case 'smokehouse':
    case 'dairy': {
      // A building of any footprint: a timber or stone base, with the sign of its trade on top. Local (0, 0) is the footprint centre.
      const W = p.w;
      const D = p.h;
      const fx = (f: number) => f * (W / 2 - 0.25);
      const fz = (f: number) => f * (D / 2 - 0.25);
      const stone = p.kind === 'kiln';
      put(root, box(W - 0.3, 0.7, D - 0.3), stone ? flat(0x8a8780, 0.95) : textured(T.planks, 'ws', 1), 0, 0.35, 0);
      put(root, box(W - 0.2, 0.1, D - 0.2), flat(stone ? 0x6a6862 : 0x6e4a28, 0.9), 0, 0.74, 0);
      const mid = Math.min(W, D);
      if (p.kind === 'sawmill') {
        for (let i = 0; i < 4; i++) put(root, cyl(0.12, 0.12, Math.max(0.8, W - 0.8), 8), flat(0xb98650, 0.9), fx(-0.3), 0.95 + (i % 2) * 0.2, fz(-0.7 + i * 0.28)).rotation.set(0, 0, Math.PI / 2);
        put(root, cyl(0.38, 0.38, 0.05, 16), M({ baseColor: 0xcfd6e0, metallic: 0.8, roughness: 0.3 }), fx(0.7), 1.1, 0).rotation.set(Math.PI / 2, 0, 0);
      } else if (p.kind === 'kiln') {
        put(root, new SphereGeometry({ radius: 0.3 * mid }), flat(0x9a6a4a, 0.9), 0, 1.0, 0, { sy: 0.8 });
        put(root, cyl(0.16, 0.2, 0.7, 8), flat(0x5a5650, 0.9), fx(0.7), 1.4, fz(0.5));
        put(root, box(0.34, 0.3, 0.1), glow(0xff8a3a, 2.2), 0, 0.95, D / 2 - 0.12, { shadow: false });
      } else if (p.kind === 'mill') {
        put(root, cone(mid * 0.4, 0.7, 4), flat(0xb04a32, 0.9), 0, 1.2, 0).rotation.set(0, Math.PI / 4, 0);
        put(root, cyl(0.1, 0.1, 0.12, 8), flat(0x3a2a1c, 0.9), 0, 1.7, D / 2 - 0.1).rotation.set(Math.PI / 2, 0, 0);
        put(root, box(0.1, 1.6, 0.04), flat(0xe8dcc0, 0.9), 0, 1.7, D / 2 - 0.03);
        put(root, box(1.6, 0.1, 0.04), flat(0xe8dcc0, 0.9), 0, 1.7, D / 2 - 0.03);
      } else if (p.kind === 'smokehouse') {
        put(root, cone(mid * 0.5, 0.6, 4), flat(0x5a3a22, 0.9), 0, 1.1, 0).rotation.set(0, Math.PI / 4, 0);
        put(root, cyl(0.12, 0.14, 0.6, 8), flat(0x4a4640, 0.9), fx(0.6), 1.4, fz(-0.5));
        put(root, new SphereGeometry({ radius: 0.16 }), flat(0xb8b8b8, 0.5), fx(0.6), 1.85, fz(-0.5), { shadow: false });
      } else {
        put(root, cone(mid * 0.5, 0.6, 4), flat(0x7a9a5a, 0.9), 0, 1.1, 0).rotation.set(0, Math.PI / 4, 0);
        put(root, cyl(0.2, 0.2, 0.4, 10), flat(0xe8e0c8, 0.8), fx(-0.5), 0.95, D / 2 - 0.2);
        put(root, cyl(0.2, 0.2, 0.4, 10), flat(0xe0b060, 0.8), fx(0.5), 0.95, D / 2 - 0.2);
      }
      break;
    }
    case 'path_brick': {
      put(root, box(0.98, 0.07, 0.98), flat(0x9a3f32, 0.95), 0, 0.035, 0, { shadow: false });
      for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) put(root, box(0.42, 0.03, 0.2), flat(r % 2 ? 0xc0583f : 0xb34c38, 0.9), -0.24 + c * 0.48 + (r % 2) * 0.12, 0.085, -0.37 + r * 0.25, { shadow: false });
      break;
    }
    case 'harvester': {
      // A scarecrow: a post, a cross-arm, a sack head and a straw hat.
      put(root, cyl(0.04, 0.05, 1.3, 6), flat(0x6e4a28, 0.9), 0, 0.65, 0);
      put(root, box(0.9, 0.06, 0.06), flat(0x6e4a28, 0.9), 0, 1.0, 0);
      put(root, new SphereGeometry({ radius: 0.17 }), flat(0xd9c28a, 0.9), 0, 1.38, 0);
      put(root, cyl(0.3, 0.3, 0.03, 12), flat(0xc9a64a, 0.9), 0, 1.5, 0);
      put(root, cyl(0.14, 0.17, 0.14, 10), flat(0xc9a64a, 0.9), 0, 1.58, 0);
      put(root, box(0.5, 0.5, 0.05), flat(0x8a5a3a, 0.9), 0, 0.78, 0.06);
      break;
    }
    case 'path_stone': {
      // Fitted flagstones, slightly raised over the ground.
      put(root, box(0.98, 0.07, 0.98), flat(0x8d8a84, 0.95), 0, 0.035, 0, { shadow: false });
      for (const [x, z, w, d] of [[-0.24, -0.24, 0.44, 0.44], [0.25, -0.22, 0.42, 0.46], [-0.22, 0.26, 0.46, 0.4], [0.26, 0.25, 0.4, 0.42]] as const) put(root, box(w, 0.04, d), flat(0xb3b0a8, 0.9), x, 0.085, z, { shadow: false });
      break;
    }
    case 'path_wood': {
      for (let i = 0; i < 4; i++) put(root, box(0.96, 0.05, 0.21), flat(i % 2 ? 0xa87440 : 0x946636, 0.9), 0, 0.03, -0.375 + i * 0.25, { shadow: false });
      break;
    }
    case 'bridge': {
      // Planks over the water, with a low rail on each side.
      for (let i = 0; i < 5; i++) put(root, box(1.04, 0.09, 0.19), flat(i % 2 ? 0xa87440 : 0x946636, 0.9), 0, 0.02, -0.4 + i * 0.2, { shadow: false });
      for (const s of [-0.5, 0.5]) {
        put(root, box(0.06, 0.28, 0.06), flat(0x5e3d20, 0.9), s, 0.16, -0.4);
        put(root, box(0.06, 0.28, 0.06), flat(0x5e3d20, 0.9), s, 0.16, 0.4);
        put(root, box(0.04, 0.05, 0.9), flat(0x7a5230, 0.9), s, 0.3, 0);
      }
      break;
    }
    case 'barrel':
      if (kayPut(root, 'barrel_large', 0.8, 'height')) break;
      put(root, cyl(0.28, 0.32, 0.7, 10), textured(T.planks, 'b', 1), 0, 0.35, 0);
      put(root, cyl(0.33, 0.33, 0.05, 10), flat(0x3a3a40), 0, 0.2, 0);
      put(root, cyl(0.33, 0.33, 0.05, 10), flat(0x3a3a40), 0, 0.5, 0);
      break;
    case 'crate':
      if (kayPut(root, 'box_large', 0.85, 'width', hash2(p.x, p.y))) break;
      put(root, box(0.7, 0.6, 0.7), textured(T.planks, 'c', 1), 0, 0.3, 0, { ry: hash2(p.x, p.y) });
      break;
    case 'anvil':
      put(root, box(0.5, 0.3, 0.3), flat(0x4a4e58, 0.4), 0, 0.5, 0);
      put(root, box(0.3, 0.4, 0.25), flat(0x3a3e48, 0.5), 0, 0.2, 0);
      break;
    case 'forge':
      put(root, box(1.1, 0.9, 0.9), textured(T.stone, 'f', 2), 0, 0.45, 0);
      put(root, box(0.55, 0.15, 0.5), glow(0xff7a2a, 3.5), 0, 0.95, 0.05, { shadow: false });
      put(root, box(0.5, 0.9, 0.5), textured(T.stone, 'f', 2), -0.2, 1.3, -0.15);
      glows.push({ x: 0, y: 1.1, z: 0.4, color: 0xff8a3a, intensity: 5, range: 5 });
      break;
    case 'well':
      put(root, cyl(0.55, 0.6, 0.55, 14), textured(T.stone, 'w', 3), 0, 0.28, 0);
      put(root, cyl(0.4, 0.4, 0.06, 14), flat(0x2f78a8, 0.15), 0, 0.5, 0, { shadow: false });
      put(root, box(0.08, 0.9, 0.08), flat(0x6a4426), -0.5, 0.95, 0);
      put(root, box(0.08, 0.9, 0.08), flat(0x6a4426), 0.5, 0.95, 0);
      put(root, cone(0.8, 0.5, 4), flat(0xa04030), 0, 1.65, 0, { ry: Math.PI / 4 });
      break;
    case 'stove':
      put(root, box(0.9, 0.8, 0.7), textured(T.bricks, 's', 1), 0, 0.4, 0);
      put(root, box(0.3, 0.7, 0.3), flat(0x4a4e58), 0.25, 1.1, -0.1);
      put(root, box(0.4, 0.3, 0.1), glow(0xff8a3a, 2.5), -0.1, 0.4, 0.37, { shadow: false });
      glows.push({ x: 0, y: 0.6, z: 0.6, color: 0xff9a4a, intensity: 3, range: 3.5 });
      break;
    case 'workbench':
      put(root, box(1, 0.1, 0.6), textured(T.planks, 'wb', 1), 0, 0.7, 0);
      for (const [x, z] of [[-0.42, -0.22], [0.42, -0.22], [-0.42, 0.22], [0.42, 0.22]] as const) put(root, box(0.08, 0.7, 0.08), flat(0x6a4426), x, 0.35, z);
      put(root, box(0.3, 0.06, 0.5), flat(0x6b7280, 0.4), 0.15, 0.78, 0);
      break;
    case 'beacon':
      put(root, cyl(0.45, 0.6, 0.5, 8), textured(T.stone, 'bc', 2), 0, 0.25, 0);
      put(root, cyl(0.2, 0.3, 1.8, 8), textured(T.stone, 'bc', 2), 0, 1.4, 0);
      put(root, new SphereGeometry({ radius: 0.26 }), glow(0xffcf7a, 2), 0, 2.5, 0, { shadow: false });
      glows.push({ x: 0, y: 2.6, z: 0, color: 0xffcf7a, intensity: 30, range: 11 });
      break;
    case 'board':
      put(root, box(0.1, 1.3, 0.1), flat(0x6a4426), -0.4, 0.65, 0);
      put(root, box(0.1, 1.3, 0.1), flat(0x6a4426), 0.4, 0.65, 0);
      put(root, box(1.0, 0.7, 0.1), textured(T.planks, 'bd', 1), 0, 1.0, 0.02);
      put(root, box(0.2, 0.28, 0.02), flat(0xeee6cc), -0.2, 1.05, 0.09, { shadow: false });
      put(root, box(0.2, 0.28, 0.02), flat(0xeee6cc), 0.15, 0.98, 0.09, { shadow: false });
      break;
    case 'coop':
    case 'barn': {
      const big = p.kind === 'barn';
      const w = big ? 2.2 : 1.6;
      put(root, box(w, big ? 1.4 : 1.0, big ? 2 : 1.4), flat(big ? 0xa83a32 : 0xd9c28a), 0, big ? 0.7 : 0.5, 0);
      put(root, cone(w * 0.75, big ? 1.1 : 0.8, 4), textured(T.planks, 'rf', 2, 0x6a5a48), 0, (big ? 1.4 : 1.0) + (big ? 0.55 : 0.4), 0, { ry: Math.PI / 4, sx: 1, sz: big ? 0.95 : 0.9 });
      put(root, box(big ? 0.8 : 0.5, big ? 1.0 : 0.6, 0.1), flat(0x3a2218), 0, big ? 0.5 : 0.3, (big ? 1 : 0.7) + 0.03);
      break;
    }
    case 'camp':
      put(root, cone(0.8, 1.0, 4), flat(0xd9c8a0), 0, 0.5, 0, { ry: Math.PI / 4 });
      put(root, box(0.3, 0.5, 0.05), flat(0x3a2e24), 0, 0.25, 0.55);
      put(root, cyl(0.2, 0.25, 0.1, 8), flat(0x55504a), 1, 0.05, 0.6, { shadow: false });
      put(root, new SphereGeometry({ radius: 0.12 }), glow(0xff8a3a, 3), 1, 0.2, 0.6, { shadow: false });
      glows.push({ x: 1, y: 0.4, z: 0.6, color: 0xff9a4a, intensity: 4, range: 4 });
      break;
    case 'lair':
      put(root, cone(0.9, 1.6, 6), flat(0x2a1e20), 0, 0.8, 0);
      put(root, new SphereGeometry({ radius: 0.3 }), glow(0xff3a2a, 3), 0, 0.6, 0.55, { shadow: false });
      glows.push({ x: 0, y: 0.7, z: 0.9, color: 0xff4a2a, intensity: 6, range: 5 });
      break;
    case 'lamp':
      put(root, cyl(0.04, 0.06, 1.6, 6), flat(0x2a2420), 0, 0.8, 0);
      put(root, new SphereGeometry({ radius: 0.16 }), glow(0xffb54a, 4), 0, 1.7, 0, { shadow: false });
      glows.push({ x: 0, y: 1.75, z: 0, color: 0xffb04a, intensity: 14, range: 8 });
      break;
    case 'bench':
      put(root, box(0.9, 0.08, 0.3), textured(T.planks, 'bn', 1), 0, 0.4, 0);
      put(root, box(0.9, 0.3, 0.06), textured(T.planks, 'bn', 1), 0, 0.65, -0.14);
      put(root, box(0.08, 0.4, 0.28), flat(0x6a4426), -0.38, 0.2, 0);
      put(root, box(0.08, 0.4, 0.28), flat(0x6a4426), 0.38, 0.2, 0);
      break;
    case 'flowers':
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + hash2(p.x, p.y) * 6;
        put(root, new SphereGeometry({ radius: 0.07 }), flat([0xe86a8a, 0xf4d35e, 0xffffff, 0xb992ff][i % 4]), Math.cos(a) * 0.3, 0.12, Math.sin(a) * 0.3, { shadow: false });
      }
      break;
    default:
      return null;
  }
  return { root, glows, fade: fade.length ? fade : undefined };
}
