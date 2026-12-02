/**
 * The farm in 3D: tilled soil, crops that grow through four stages, the
 * animals in front of their pens, and the chests lying in the wilds. Built
 * from primitives like the props, synced from the village state every frame.
 */
import { Container3D, Material3D, Mesh3D, SphereGeometry } from '@pixi/3d';
import { Matrix, Texture } from 'pixi.js';
import type { Content } from '../sim/content';
import type { VillageState } from '../sim/village';
import type { Chest } from './chests';
import { groundHeight } from './iso';
import { kayProp } from './kay';
import { BROAD, M, T, box, cone, cyl, flat, glow, leafMat, put, quad, textured } from './props3d';
import { hash2 } from './sprites';
import type { World } from './world';

const hex = (s: string) => Number.parseInt(s.replace('#', ''), 16);

function soilTex(wet: boolean): Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = wet ? '#3e2a1c' : '#6a4a30';
  g.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 8; y++) {
    g.fillStyle = wet ? 'rgba(20,12,8,0.55)' : 'rgba(50,32,18,0.5)';
    g.fillRect(0, y * 8 + 5, 64, 3);
    g.fillStyle = wet ? 'rgba(120,90,70,0.25)' : 'rgba(190,150,110,0.3)';
    g.fillRect(0, y * 8, 64, 1);
  }
  for (let i = 0; i < 120; i++) {
    g.fillStyle = wet ? 'rgba(10,6,4,0.45)' : 'rgba(40,26,14,0.4)';
    g.fillRect(Math.random() * 64, Math.random() * 64, 2, 1);
  }
  const t = Texture.from(c);
  t.source.style.scaleMode = 'linear';
  t.source.style.update();
  return t;
}

const SOIL = { dry: soilTex(false), wet: soilTex(true) };
let soilGeo: ReturnType<typeof box> | null = null;
const soilMat = new Map<string, Material3D>();
const soilMaterial = (wet: boolean, fert: boolean) => {
  const k = `${wet}${fert}`;
  let m = soilMat.get(k);
  if (!m) soilMat.set(k, (m = M({ baseColor: fert ? 0xb8a090 : 0xffffff, baseColorTexture: wet ? SOIL.wet : SOIL.dry, roughness: wet ? 0.35 : 0.95 })));
  return m;
};

const leafCard = new Map<string, Texture>();
function cropLeafTexture(): Texture {
  let t = leafCard.get('crop');
  if (!t) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.42;
      g.save();
      g.translate(32, 60);
      g.rotate(a + Math.PI / 2);
      g.fillStyle = i % 2 ? '#e8f2d8' : '#ffffff';
      g.beginPath();
      g.ellipse(0, -26, 6, 26 - Math.abs(i - 3) * 2, 0, 0, 7);
      g.fill();
      g.strokeStyle = 'rgba(40,70,30,0.6)';
      g.lineWidth = 1;
      g.stroke();
      g.restore();
    }
    t = Texture.from(c);
    t.source.style.scaleMode = 'linear';
    t.source.style.update();
    leafCard.set('crop', t);
  }
  return t;
}
const cropLeafMats = new Map<string, Material3D>();
const cropLeaf = (leaf: string) => {
  let m = cropLeafMats.get(leaf);
  if (!m) cropLeafMats.set(leaf, (m = M({ baseColor: hex(leaf), baseColorTexture: cropLeafTexture(), alphaMode: 'mask', alphaCutoff: 0.5, doubleSided: true, roughness: 1 })));
  return m;
};
const ball = new Map<number, SphereGeometry>();
const sphere = (r: number) => {
  let g = ball.get(r);
  if (!g) ball.set(r, (g = new SphereGeometry({ radius: r })));
  return g;
};

function buildCrop(def: { id: string; color: string; leaf: string; shape?: string }, stage: number, seed: number): Container3D {
  const root = new Container3D();
  const col = hex(def.color);
  put(root, sphere(0.2), soilMaterial(false, false), 0, 0.05, 0, { sy: 0.3, shadow: false });
  const leaves = [2, 3, 4, 5][stage];
  const size = [0.34, 0.5, 0.74, 0.86][stage];
  const mt = cropLeaf(def.leaf);
  if (def.id === 'wheat') {
    // stalks, green then gold, heavy with ears when ripe
    const n = [3, 5, 8, 10][stage];
    const stalk = stage === 3 ? flat(col, 0.9) : flat(hex(def.leaf), 0.9);
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + seed * 7;
      const rr = 0.04 + (i % 4) * 0.07;
      const hh = [0.22, 0.4, 0.62, 0.78][stage] * (0.85 + (i % 3) * 0.1);
      const st = put(root, cyl(0.012, 0.02, hh, 5), stalk, Math.cos(a) * rr, hh / 2, Math.sin(a) * rr, { shadow: false });
      st.rotation.set(Math.sin(a) * 0.08, 0, Math.cos(a) * 0.08);
      if (stage === 3) put(root, cone(0.045, 0.2, 5), flat(0xd4a83a, 0.8), Math.cos(a) * rr, hh + 0.07, Math.sin(a) * rr, { shadow: false });
    }
    return root;
  }
  for (let i = 0; i < leaves; i++) {
    const a = i * 2.2 + seed * 6;
    const q = put(root, quad(size), mt, Math.cos(a) * 0.05, size * 0.45, Math.sin(a) * 0.05);
    q.rotation.set(0, a, 0);
  }
  if (stage === 3) {
    const shape = def.shape ?? def.id;
    if (shape === 'tree') {
      put(root, cyl(0.04, 0.06, 0.5, 6), flat(0x6a4a2a, 0.9), 0, 0.25, 0);
      put(root, new SphereGeometry({ radius: 0.26 }), flat(hex(def.leaf), 0.9), 0, 0.62, 0, { sy: 0.9 });
      put(root, new SphereGeometry({ radius: 0.17 }), flat(hex(def.leaf), 0.85), 0.14, 0.52, 0.06);
    } else if (shape === 'hedge') {
      put(root, new SphereGeometry({ radius: 0.28 }), flat(hex(def.leaf), 0.95), 0, 0.22, 0, { sy: 0.8 });
      for (let i = 0; i < 4; i++) put(root, new SphereGeometry({ radius: 0.15 }), flat(hex(def.leaf), 0.9), Math.cos(i * 1.57) * 0.22, 0.2, Math.sin(i * 1.57) * 0.22);
    } else if (shape === 'grass') {
      for (let i = 0; i < 9; i++) put(root, cone(0.03, 0.34, 4), flat(hex(def.leaf), 0.9), Math.cos(i * 2.1) * 0.17, 0.17, Math.sin(i * 2.1) * 0.17);
    } else if (shape === 'carrot') {
      for (let i = 0; i < 3; i++) put(root, cone(0.07, 0.3, 6), flat(col, 0.5), Math.cos(i * 2.1) * 0.1, 0.1, Math.sin(i * 2.1) * 0.1).rotation.set(Math.PI, 0, 0);
    } else if (shape === 'tuber') {
      for (let i = 0; i < 3; i++) put(root, sphere(0.1), flat(col, 0.8), Math.cos(i * 2.1 + seed * 4) * 0.14, 0.09, Math.sin(i * 2.1 + seed * 4) * 0.14, { sy: 0.75, sx: 1.2 });
    } else if (shape === 'berry') {
      for (let i = 0; i < 6; i++) put(root, cone(0.045, 0.1, 6), flat(col, 0.4), Math.cos(i * 1.1 + seed * 5) * 0.18, 0.14 + (i % 2) * 0.05, Math.sin(i * 1.1 + seed * 5) * 0.18).rotation.set(Math.PI, 0, 0);
    } else if (shape === 'head') {
      put(root, sphere(0.2), flat(col, 0.8), 0, 0.2, 0, { sy: 0.9 });
      for (let i = 0; i < 4; i++) put(root, sphere(0.12), flat(hex(def.leaf), 0.8), Math.cos(i * 1.6) * 0.2, 0.14, Math.sin(i * 1.6) * 0.2, { sy: 0.5 });
    } else if (shape === 'stalk') {
      put(root, cyl(0.025, 0.03, 0.9, 6), flat(hex(def.leaf), 0.9), 0, 0.45, 0);
      for (const s of [-1, 1]) put(root, cyl(0.06, 0.05, 0.22, 6), flat(col, 0.5), s * 0.07, 0.5 + (s > 0 ? 0.1 : 0), 0.04);
    } else if (shape === 'root' || def.id === 'turnip') {
      put(root, sphere(0.17), flat(col, 0.5), 0, 0.12, 0, { sy: 0.9 });
      put(root, sphere(0.1), flat(def.id === 'turnip' ? 0xb070c0 : col, 0.5), 0, 0.2, 0, { sy: 0.4, shadow: false });
    } else if (shape === 'bush' || def.id === 'tomato') {
      for (let i = 0; i < 5; i++) put(root, sphere(0.09), flat(col, 0.35), Math.cos(i * 1.3 + seed * 5) * 0.2, 0.25 + (i % 3) * 0.12, Math.sin(i * 1.3 + seed * 5) * 0.2);
    } else if (shape === 'gourd' || def.id === 'pumpkin') {
      put(root, sphere(0.26), flat(col, 0.55), 0.04, 0.2, 0.04, { sy: 0.78 });
      put(root, cyl(0.03, 0.04, 0.1, 6), flat(0x5a7a30, 0.9), 0.04, 0.42, 0.04, { shadow: false });
    } else {
      for (let i = 0; i < 3; i++) put(root, sphere(0.1), flat(col, 0.5), Math.cos(i * 2.1) * 0.18, 0.2, Math.sin(i * 2.1) * 0.18);
    }
  }
  return root;
}

/** A farm animal or small creature, as a 3D figure (also used for the hen and the frog among the residents). */
export function buildAnimal(kind: string): Container3D {
  const root = new Container3D();
  if (kind === 'frog') {
    const skin = flat(0x5fae5a, 0.8);
    put(root, sphere(0.16), skin, 0, 0.14, 0, { sy: 0.7, sz: 1.2 });
    put(root, sphere(0.09), flat(0xcfe8a8, 0.8), 0, 0.1, 0.1, { sy: 0.6 });
    for (const x of [-1, 1]) {
      put(root, sphere(0.045), flat(0xf4f0c0, 0.6), x * 0.07, 0.27, 0.12);
      put(root, box(0.02, 0.02, 0.02), flat(0x1a1410), x * 0.07, 0.28, 0.16, { shadow: false });
      put(root, box(0.06, 0.04, 0.16), skin, x * 0.13, 0.03, -0.04, { shadow: false });
    }
    return root;
  }
  if (kind === 'cow') {
    const hide = flat(0xf3efe6, 0.9);
    const spot = flat(0x3a2e2a, 0.9);
    put(root, box(0.46, 0.4, 0.86), hide, 0, 0.5, 0);
    put(root, box(0.2, 0.18, 0.3), spot, 0.1, 0.62, 0.1, { shadow: false });
    put(root, box(0.2, 0.15, 0.2), spot, -0.12, 0.55, -0.2, { shadow: false });
    for (const [x, z] of [[-0.16, -0.34], [0.16, -0.34], [-0.16, 0.34], [0.16, 0.34]] as const) put(root, box(0.12, 0.34, 0.12), hide, x, 0.17, z);
    put(root, box(0.34, 0.3, 0.34), hide, 0, 0.66, 0.55);
    put(root, box(0.22, 0.14, 0.14), flat(0xf0b0b0, 0.8), 0, 0.58, 0.74);
    put(root, box(0.04, 0.04, 0.04), flat(0x1a1410), -0.1, 0.72, 0.72, { shadow: false });
    put(root, box(0.04, 0.04, 0.04), flat(0x1a1410), 0.1, 0.72, 0.72, { shadow: false });
    put(root, cyl(0.02, 0.03, 0.18, 5), flat(0xe8e0c8), -0.15, 0.86, 0.5).rotation.set(0, 0, 0.5);
    put(root, cyl(0.02, 0.03, 0.18, 5), flat(0xe8e0c8), 0.15, 0.86, 0.5).rotation.set(0, 0, -0.5);
    put(root, box(0.04, 0.34, 0.04), spot, 0, 0.45, -0.46, { shadow: false });
    put(root, box(0.16, 0.08, 0.2), flat(0xf0b0b0, 0.8), 0, 0.28, 0.2, { shadow: false });
    return root;
  }
  const simple = (body: number, belly: number, head: number, size: number, extra: (r: Container3D) => void): Container3D => {
    const b = flat(body, 0.9);
    put(root, sphere(0.2 * size), b, 0, 0.26 * size, 0, { sy: 0.85, sz: 1.3 });
    put(root, sphere(0.11 * size), flat(head, 0.9), 0, 0.4 * size, 0.2 * size);
    put(root, sphere(0.09 * size), flat(belly, 0.9), 0, 0.2 * size, 0.04 * size, { sy: 0.7 });
    for (const x of [-0.04, 0.04]) put(root, box(0.02, 0.02, 0.02), flat(0x1a1410), x * size, 0.43 * size, 0.3 * size, { shadow: false });
    for (const [x, z] of [[-0.1, -0.12], [0.1, -0.12], [-0.1, 0.12], [0.1, 0.12]] as const) put(root, cyl(0.025 * size, 0.025 * size, 0.14 * size, 5), flat(head, 0.9), x * size, 0.07 * size, z * size, { shadow: false });
    extra(root);
    return root;
  };
  if (kind === 'sheep') return simple(0xf4f0e6, 0xe8e2d4, 0x4a3f38, 1.15, (r) => { for (let i = 0; i < 4; i++) put(r, sphere(0.14), flat(0xfaf6ee, 0.95), Math.cos(i * 1.57) * 0.1, 0.34, Math.sin(i * 1.57) * 0.1 - 0.02); });
  if (kind === 'goat') return simple(0xcfc2a8, 0xe0d6c0, 0xb9ac92, 1.1, (r) => { for (const x of [-1, 1]) put(r, cone(0.025, 0.12, 5), flat(0x6a5a40, 0.8), x * 0.05, 0.56, 0.22).rotation.set(0, 0, -x * 0.3); put(r, cone(0.025, 0.08, 4), flat(0xe8e0c8, 0.8), 0, 0.33, 0.34).rotation.set(Math.PI, 0, 0); });
  if (kind === 'pig') return simple(0xf0a8b0, 0xf4b8c0, 0xf0a8b0, 1.1, (r) => { put(r, cyl(0.05, 0.05, 0.05, 8), flat(0xe88a96, 0.8), 0, 0.4, 0.36).rotation.set(Math.PI / 2, 0, 0); for (const x of [-1, 1]) put(r, cone(0.04, 0.07, 4), flat(0xe88a96, 0.8), x * 0.08, 0.52, 0.2); });
  if (kind === 'duck') return simple(0xf6f2e4, 0xf0ead8, 0xf6f2e4, 0.85, (r) => { put(r, cone(0.045, 0.1, 4), flat(0xf0a020, 0.6), 0, 0.33, 0.34).rotation.set(Math.PI / 2, 0, 0); });
  if (kind === 'rabbit') return simple(0xb4a89a, 0xe8e0d4, 0xb4a89a, 0.8, (r) => { for (const x of [-1, 1]) put(r, box(0.035, 0.18, 0.03), flat(0xb4a89a, 0.9), x * 0.04, 0.55, 0.14); put(r, sphere(0.05), flat(0xf4f0e8, 0.9), 0, 0.3, -0.24); });
  // chicken (and anything else small): a round body, head, beak, comb and tail
  const feather = flat(0xf5efe2, 0.9);
  put(root, sphere(0.17), feather, 0, 0.26, 0, { sy: 0.85, sz: 1.2 });
  put(root, sphere(0.1), feather, 0, 0.42, 0.14);
  put(root, cone(0.04, 0.09, 4), flat(0xf0a830, 0.6), 0, 0.41, 0.26, { shadow: false }).rotation.set(Math.PI / 2, 0, 0);
  put(root, box(0.03, 0.07, 0.08), flat(0xd63a2a, 0.7), 0, 0.53, 0.14, { shadow: false });
  put(root, sphere(0.1), flat(0xe8dcc4, 0.9), 0, 0.3, -0.18, { sy: 1.3, sz: 0.5 });
  put(root, box(0.02, 0.02, 0.02), flat(0x1a1410), -0.05, 0.45, 0.2, { shadow: false });
  put(root, box(0.02, 0.02, 0.02), flat(0x1a1410), 0.05, 0.45, 0.2, { shadow: false });
  for (const x of [-0.05, 0.05]) put(root, cyl(0.012, 0.012, 0.12, 4), flat(0xf0a830, 0.6), x, 0.07, 0.02, { shadow: false });
  return root;
}

const WOOD = textured(T.planks, 'chest', 1);
function buildChest(tier: string): Container3D {
  const root = new Container3D();
  const km = kayProp('dungeon', tier === 'gold' ? 'chest_gold' : 'chest');
  if (km) {
    const b = km.getLocalBounds().getSize();
    const k = (tier === 'silver' ? 1.0 : tier === 'gold' ? 1.15 : 0.85) / Math.max(b.x, b.z);
    km.scale.set(k, k, k);
    root.addChild(km);
    return root;
  }
  const gold = tier === 'gold';
  const silver = tier === 'silver';
  const band = gold ? M({ baseColor: 0xe8b830, metallic: 0.9, roughness: 0.3 }) : silver ? M({ baseColor: 0xd0d8e4, metallic: 0.9, roughness: 0.3 }) : flat(0x4a4e58, 0.4);
  put(root, box(0.8, 0.42, 0.52), gold ? flat(0x8a5a1c, 0.7) : WOOD, 0, 0.21, 0);
  const lid = put(root, cyl(0.26, 0.26, 0.8, 14), gold ? flat(0x8a5a1c, 0.7) : WOOD, 0, 0.47, 0);
  lid.rotation.set(0, 0, Math.PI / 2);
  lid.scale.set(0.9, 1, 1);
  put(root, box(0.84, 0.06, 0.1), band, 0, 0.25, 0.2);
  put(root, box(0.84, 0.06, 0.1), band, 0, 0.25, -0.2);
  put(root, box(0.1, 0.6, 0.55), band, -0.3, 0.3, 0);
  put(root, box(0.1, 0.6, 0.55), band, 0.3, 0.3, 0);
  put(root, box(0.14, 0.16, 0.06), gold ? glow(0xffd24a, 1.5) : flat(0xe0c860, 0.4), 0, 0.42, 0.29, { shadow: false });
  return root;
}

interface Soil {
  mesh: Mesh3D;
  wet: boolean;
  fert: boolean;
  seen: boolean;
}
interface Crop {
  root: Container3D;
  stage: number;
  seen: boolean;
  by: number;
}
interface Animal {
  root: Container3D;
  kind: string;
  seen: boolean;
}
interface ChestObj {
  root: Container3D;
  tier: string;
  seen: boolean;
  glint: Mesh3D;
}

export class Farm3D {
  private soil = new Map<string, Soil>();
  private crops = new Map<string, Crop>();
  private animals = new Map<string, Animal>();
  private chests = new Map<number, ChestObj>();
  private root = new Container3D();
  private glintMat = M({ baseColor: 0x201810, emissive: { color: 0xfff0b0, strength: 4 } });

  constructor(parent: Container3D) {
    parent.addChild(this.root);
  }

  private drop<K, V extends { seen: boolean; root?: Container3D; mesh?: Mesh3D }>(map: Map<K, V>): void {
    for (const [k, v] of map) {
      if (v.seen) {
        v.seen = false;
        continue;
      }
      const node = v.root ?? v.mesh;
      if (node) this.root.removeChild(node); // geometry and materials are shared: never destroyed
      map.delete(k);
    }
  }

  sync(village: VillageState | undefined, content: Content | undefined, time: number, world: World): void {
    if (village && content) {
      for (const plot of village.plots) {
        plot.tiles.forEach((t, i) => {
          const tx = plot.x0 + (i % plot.w);
          const ty = plot.y0 + Math.floor(i / plot.w);
          const key = `${tx},${ty}`;
          if (t.soil === 'tilled') {
            let s = this.soil.get(key);
            const wet = !!t.watered;
            const fert = !!t.fert;
            if (!s) {
              soilGeo ??= box(0.96, 0.07, 0.96);
              const mesh = new Mesh3D({ geometry: soilGeo, material: soilMaterial(wet, fert), castShadow: false, receiveShadow: true });
              mesh.position.set(tx, 0.035, ty);
              this.root.addChild(mesh);
              s = { mesh, wet, fert, seen: true };
              this.soil.set(key, s);
            } else if (s.wet !== wet || s.fert !== fert) {
              s.mesh.material = soilMaterial(wet, fert);
              s.wet = wet;
              s.fert = fert;
            }
            s.seen = true;
          }
          if (t.crop) {
            const def = content.cropById.get(t.crop.id);
            if (!def) return;
            const g = t.crop.growth;
            const stage = g >= 1 ? 3 : Math.min(2, Math.floor(g * 3));
            let c = this.crops.get(key);
            if (!c || c.stage !== stage) {
              if (c) this.root.removeChild(c.root);
              const r = buildCrop(def, stage, hash2(tx, ty));
              r.position.set(tx, 0.07, ty);
              this.root.addChild(r);
              c = { root: r, stage, seen: true, by: 0.07 };
              this.crops.set(key, c);
            }
            c.seen = true;
            // ripe crops bob a little so they read as ready
            if (stage === 3) c.root.position.y = c.by + Math.abs(Math.sin(time * 2.4 + tx * 1.7 + ty)) * 0.03;
            c.root.scale.y = stage === 3 ? 1 + Math.sin(time * 2.4 + tx) * 0.015 : 1;
          }
        });
      }
      // animals strolling in front of their pens
      for (const prop of world.props) {
        const pen = prop.id ? village.pens?.[prop.id] : undefined;
        if (!pen?.built) continue;
        pen.animals.forEach((a, ai) => {
          const key = `${prop.id}:${ai}`;
          let an = this.animals.get(key);
          if (!an || an.kind !== a.kind) {
            if (an) this.root.removeChild(an.root);
            const r = buildAnimal(a.kind);
            this.root.addChild(r);
            an = { root: r, kind: a.kind, seen: true };
            this.animals.set(key, an);
          }
          an.seen = true;
          const t = time * 0.35 + ai * 1.7;
          const ox = Math.sin(t) * 0.35;
          const oz = Math.cos(t * 0.8) * 0.25;
          const vx = Math.cos(t) * 0.35 * 0.35;
          const vz = -Math.sin(t * 0.8) * 0.25 * 0.8 * 0.35;
          an.root.position.set(prop.x + (ai % prop.w) + ox, a.kind === 'chicken' ? Math.abs(Math.sin(time * 6 + ai)) * 0.04 : 0, prop.y + prop.h + oz - 0.15 + Math.floor(ai / prop.w) * 0.35);
          an.root.rotation.y = Math.atan2(vx, vz);
        });
      }
    }
    this.drop(this.soil);
    this.drop(this.crops);
    this.drop(this.animals);
  }

  syncChests(chests: readonly Chest[] | undefined, time: number): void {
    for (const c of chests ?? []) {
      let o = this.chests.get(c.id);
      if (!o) {
        const r = buildChest(c.tier);
        const glint = new Mesh3D({ geometry: sphere(0.05), material: this.glintMat, castShadow: false, receiveShadow: false });
        glint.position.set(0.3, 0.75, 0.1);
        r.addChild(glint);
        this.root.addChild(r);
        o = { root: r, tier: c.tier, seen: true, glint };
        this.chests.set(c.id, o);
      }
      o.seen = true;
      const pop = Math.min(1, c.age / 0.3);
      o.root.position.set(c.x, (1 - pop) * 0.25 + groundHeight(c.x, c.y), c.y);
      o.root.rotation.y = 0.5;
      // it blinks out in its last seconds; a glint now and then says "take me"
      o.root.visible = c.life > 2 || Math.floor(time * 6) % 2 === 0;
      o.glint.visible = Math.sin(time * 3 + c.id) > 0.8;
    }
    this.drop(this.chests);
  }
}
void BROAD;
void leafMat;
void Matrix;
