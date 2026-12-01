/**
 * Clouds for the 3D world: puffy clouds drifting with the wind, and their shadows on the
 * ground. Over an area where it rains they are bigger and dark. The sky is endless: a grid of
 * cloud cells moves with the wind and only the cells near the camera get a cloud from a small pool.
 */
import { Container3D, CylinderGeometry, Material3D, Mesh3D, SphereGeometry } from '@pixi/3d';
import { ELEV_PX, tileToScreen } from './iso';

const CELL = 15;
const RADIUS = 46;
const POOL = 64;
const HEIGHT = 10;
const WIND = 0.7; // tiles per second, towards +x

const h01 = (a: number, b: number, c: number) => {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

interface Cloud {
  root: Container3D;
  puffs: Mesh3D[];
  mat: Material3D;
  shadow: Mesh3D;
  key: string;
}

export class Sky3D {
  private readonly root = new Container3D();
  private readonly pool: Cloud[] = [];
  private readonly live = new Map<string, Cloud>();
  private readonly shadowMat = new Material3D({ baseColor: 0x000000, alpha: 0.2, alphaMode: 'blend', roughness: 1 });
  private t = 0;

  constructor(parent: Container3D) {
    parent.addChild(this.root);
    const puffGeo = new SphereGeometry({ radius: 1 });
    const shadowGeo = new CylinderGeometry({ radiusTop: 1, radiusBottom: 1, height: 0.01, radialSegments: 20 });
    for (let i = 0; i < POOL; i++) {
      const mat = new Material3D({ baseColor: 0xffffff, alpha: 0.7, alphaMode: 'blend', roughness: 1, metallic: 0 });
      const root = new Container3D();
      const puffs: Mesh3D[] = [];
      for (let k = 0; k < 5; k++) {
        const m = new Mesh3D({ geometry: puffGeo, material: mat, castShadow: false, receiveShadow: false });
        puffs.push(m);
        root.addChild(m);
      }
      const shadow = new Mesh3D({ geometry: shadowGeo, material: this.shadowMat, castShadow: false, receiveShadow: false });
      root.visible = false;
      shadow.visible = false;
      this.root.addChild(root, shadow);
      this.pool.push({ root, puffs, mat, shadow, key: '' });
    }
  }

  /**
   * @param cover 0..1 how cloudy the sky is in general
   * @param storm 0..1 at a spot: how much it rains there (dark, big clouds)
   * @param fx, fz where the camera looks (tiles)
   */
  update(dt: number, cover: number, storm: (x: number, z: number) => number, fx: number, fz: number): void {
    this.t += dt;
    const centre = tileToScreen(fx, fz);
    const shift = WIND * this.t;
    const need = new Set<string>();
    const i0 = Math.floor((fx - RADIUS - shift) / CELL);
    const i1 = Math.floor((fx + RADIUS - shift) / CELL);
    const j0 = Math.floor((fz - RADIUS) / CELL);
    const j1 = Math.floor((fz + RADIUS) / CELL);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const u = (i + 0.15 + h01(i, j, 1) * 0.7) * CELL;
        const z = (j + 0.15 + h01(i, j, 2) * 0.7) * CELL;
        const x = u + shift;
        if ((x - fx) ** 2 + (z - fz) ** 2 > RADIUS * RADIUS) continue;
        const s = storm(x, z);
        if (h01(i, j, 3) < Math.max(cover * 0.8, s)) need.add(`${i},${j}`);
      }
    }
    for (const [k, c] of this.live) {
      if (need.has(k)) continue;
      c.root.visible = false;
      c.shadow.visible = false;
      this.live.delete(k);
    }
    for (const k of need) {
      let c = this.live.get(k);
      if (!c) {
        c = this.pool.find((p) => !p.root.visible);
        if (!c) continue;
        c.key = k;
        this.live.set(k, c);
        const [i, j] = k.split(',').map(Number);
        const n = c.puffs.length;
        for (let p = 0; p < n; p++) {
          const a = h01(i, j, 10 + p) * 6.28;
          const r = 0.4 + h01(i, j, 20 + p) * 1.6;
          c.puffs[p].position.set(Math.cos(a) * r * 1.6, h01(i, j, 30 + p) * 0.5, Math.sin(a) * r);
          const sc = 1.1 + h01(i, j, 40 + p) * 1.1;
          c.puffs[p].scale.set(sc * 1.5, sc * 0.65, sc);
        }
        c.root.visible = true;
        c.shadow.visible = true;
      }
      const [i, j] = k.split(',').map(Number);
      const u = (i + 0.15 + h01(i, j, 1) * 0.7) * CELL;
      const z = (j + 0.15 + h01(i, j, 2) * 0.7) * CELL;
      const x = u + shift;
      const s = storm(x, z);
      const big = 1 + s * 0.5;
      c.root.position.set(x, HEIGHT - s * 1.5, z);
      c.root.scale.set(big, big, big);
      // grey-white to slate as the storm grows
      const g = Math.round(255 - s * 150);
      c.mat.baseColor = (g << 16) | (Math.round(g * 1.02 > 255 ? 255 : g * 1.02) << 8) | Math.min(255, Math.round(g * 1.08));
      // Clouds that would sit over the middle of the screen (the hero) fade away.
      const at = tileToScreen(x, z);
      const dx = (at.x - centre.x) / 340;
      const dy = (at.y - HEIGHT * ELEV_PX - centre.y) / 230;
      const near = Math.min(1, Math.max(0.1, (Math.hypot(dx, dy) - 0.55) / 0.7));
      c.mat.alpha = (0.55 + s * 0.2) * near;
      c.shadow.position.set(x + 2, 0.04, z + 2);
      c.shadow.scale.set(6.5 * big, 1, 4.5 * big);
    }
  }
}
