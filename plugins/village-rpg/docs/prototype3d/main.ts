import { CapsuleGeometry, ConeGeometry, CubeGeometry, CylinderGeometry, DirectionalLight, IcosahedronGeometry, Material3D, Mesh3D, PlaneGeometry, PointLight, SphereGeometry, View3D, Container3D } from '@pixi/3d';
import { BloomEffect } from '@pixi/3d/extras';
import { Application, Matrix, Texture } from 'pixi.js';

// ── procedural textures (hard-edged, hand-made by code)
function tex(size: number, paint: (g: CanvasRenderingContext2D, s: number) => void): Texture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d')!, size);
  return Texture.from(c);
}
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const grass = tex(256, (g, s) => {
  g.fillStyle = '#5b8a3c'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 2600; i++) { const l = 30 + rnd() * 28; g.fillStyle = `hsl(${88 + rnd() * 24},${40 + rnd() * 20}%,${l}%)`; g.fillRect(rnd() * s, rnd() * s, 2, 3 + rnd() * 3); }
});
const cobble = tex(256, (g, s) => {
  g.fillStyle = '#4a4036'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 90; i++) { const x = rnd() * s, y = rnd() * s, r = 9 + rnd() * 9; const v = 90 + rnd() * 50; g.fillStyle = `rgb(${v + 20},${v + 8},${v - 18})`; g.beginPath(); g.ellipse(x, y, r, r * 0.8, rnd() * 3, 0, 7); g.fill(); g.strokeStyle = 'rgba(30,24,20,.8)'; g.lineWidth = 2; g.stroke(); }
});
const bricks = tex(256, (g, s) => {
  g.fillStyle = '#6a5040'; g.fillRect(0, 0, s, s);
  for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) { const ox = (y % 2) * 16; const v = rnd() * 40; g.fillStyle = `rgb(${170 + v},${86 + v * 0.5},${60 + v * 0.3})`; g.fillRect(x * 32 + ox + 1, y * 16 + 1, 30, 14); }
});
const planks = tex(256, (g, s) => {
  g.fillStyle = '#b98650'; g.fillRect(0, 0, s, s);
  for (let x = 0; x < 16; x++) { const v = rnd() * 30; g.fillStyle = `rgb(${180 + v},${130 + v * 0.7},${80 + v * 0.4})`; g.fillRect(x * 16 + 1, 0, 14, s); for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(70,40,20,.35)'; g.fillRect(x * 16 + 2 + rnd() * 10, rnd() * s, 1, 8 + rnd() * 16); } }
});
const tiles = tex(256, (g, s) => {
  g.fillStyle = '#7a3a22'; g.fillRect(0, 0, s, s);
  for (let y = 0; y < 14; y++) for (let x = 0; x < 9; x++) { const ox = (y % 2) * 14; const v = rnd() * 36; g.fillStyle = `rgb(${190 + v * 0.5},${96 + v * 0.5},${58 + v * 0.3})`; g.beginPath(); g.roundRect(x * 28 + ox, y * 18, 26, 17, 5); g.fill(); }
});

for (const t of [grass, cobble, bricks, planks, tiles]) { t.source.style.addressMode = 'repeat'; t.source.style.update(); }
(async () => {
  const app = new Application();
  await app.init({ width: 1280, height: 720, backgroundColor: 0x9db8cf, antialias: true });
  document.body.appendChild(app.canvas);
  const bloom = new BloomEffect({ intensity: 0.9, radius: 0.6, threshold: 0.95 });
  const view = new View3D({
    autoResize: true,
    shadowQuality: 'high',
    environment: { skyColor: 0xcfdcff, groundColor: 0x4a3d33, intensity: 0.55 },
    fog: { type: 'linear', color: 0x9db8cf, near: 45, far: 110 },
    background: 0x9db8cf,
    passes: [bloom],
  });
  app.stage.addChild(view);

  const sun = new DirectionalLight({ color: 0xffe2b8, intensity: 3.2, castShadow: true });
  sun.rotation.set(-0.95, 0.7, 0);
  view.root.addChild(sun);

  const world = new Container3D();
  view.root.addChild(world);
  const M = (o: ConstructorParameters<typeof Material3D>[0]) => new Material3D({ metallic: 0, roughness: 0.85, ...o });
  const add = (m: Mesh3D, x: number, y: number, z: number, o: { ry?: number; sx?: number; sy?: number; sz?: number; cast?: boolean } = {}) => {
    m.position.set(x, y, z);
    m.rotation.y = o.ry ?? 0;
    m.scale.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
    m.castShadow = o.cast ?? true;
    m.receiveShadow = true;
    world.addChild(m);
    return m;
  };

  // ground, paths, pond
  const ground = new Mesh3D({ geometry: new PlaneGeometry({ width: 120, height: 120 }), material: M({ baseColor: 0xffffff, baseColorTexture: grass, uvTransform: new Matrix().scale(24, 24) }), rotation: { x: -Math.PI / 2, y: 0, z: 0 }, castShadow: false, receiveShadow: true });
  world.addChild(ground);
  const path = (w: number, d: number, x: number, z: number) => add(new Mesh3D({ geometry: new CubeGeometry({ width: w, height: 0.08, depth: d }), material: M({ baseColor: 0xffffff, baseColorTexture: cobble, roughness: 0.7, uvTransform: new Matrix().scale(6, 1) }) }), x, 0.04, z, { cast: false });
  path(24, 3, 0, 0); path(3, 22, 0, 2);
  add(new Mesh3D({ geometry: new CylinderGeometry({ radiusTop: 3.4, radiusBottom: 3.4, height: 0.1, radialSegments: 32 }), material: M({ baseColor: 0x3f86b0, roughness: 0.15, metallic: 0.1 }) }), 8, 0.07, 6, { cast: false });
  add(new Mesh3D({ geometry: new CylinderGeometry({ radiusTop: 3.9, radiusBottom: 3.9, height: 0.06, radialSegments: 32 }), material: M({ baseColor: 0x7a7468 }) }), 8, 0.03, 6, { cast: false });

  // houses: walls + hip roof + chimney + door + windows
  const house = (x: number, z: number, w: number, d: number, style: 'wood' | 'brick', ry = 0) => {
    const g = new Container3D();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    world.addChild(g);
    const wallsTex = style === 'brick' ? bricks : planks;
    const part = (m: Mesh3D, px: number, py: number, pz: number, rot = 0) => { m.position.set(px, py, pz); m.rotation.y = rot; m.castShadow = true; m.receiveShadow = true; g.addChild(m); return m; };
    part(new Mesh3D({ geometry: new CubeGeometry({ width: w, height: 3, depth: d }), material: M({ baseColor: style === 'brick' ? 0xb8c4d8 : 0xffffff, baseColorTexture: wallsTex }) }), 0, 1.5, 0);
    part(new Mesh3D({ geometry: new CubeGeometry({ width: w + 0.3, height: 0.5, depth: d + 0.3 }), material: M({ baseColor: 0x77726a }) }), 0, 0.25, 0);
    const r = Math.max(w, d) * 0.72;
    const roof = part(new Mesh3D({ geometry: new ConeGeometry({ radius: r, height: 2.6, radialSegments: 4 }), material: M({ baseColor: 0xffffff, baseColorTexture: tiles, roughness: 0.6 }) }), 0, 3 + 1.3, 0, Math.PI / 4);
    roof.scale.set(w / Math.max(w, d) * 1.06, 1, d / Math.max(w, d) * 1.06);
    part(new Mesh3D({ geometry: new CubeGeometry({ width: 0.8, height: 2, depth: 0.8 }), material: M({ baseColor: 0x8a8278 }) }), w * 0.25, 4.6, -d * 0.2);
    part(new Mesh3D({ geometry: new CubeGeometry({ width: 1.1, height: 2, depth: 0.15 }), material: M({ baseColor: 0x4a3020 }) }), 0, 1.1, d / 2 + 0.05);
    for (const wx of [-w * 0.3, w * 0.3]) part(new Mesh3D({ geometry: new CubeGeometry({ width: 0.9, height: 0.9, depth: 0.12 }), material: M({ baseColor: 0x201810, emissive: { color: 0xffc060, strength: 1.6 } }) }), wx, 1.9, d / 2 + 0.05);
    return g;
  };
  house(-9, -7, 6, 5, 'wood', 0.1);
  house(10, -8, 7, 6, 'brick', -0.15);
  house(-10, 10, 5, 6, 'wood', 0.6);

  // trees and rocks
  const tree = (x: number, z: number, s = 1) => {
    add(new Mesh3D({ geometry: new CylinderGeometry({ radiusTop: 0.22 * s, radiusBottom: 0.3 * s, height: 1.6 * s }), material: M({ baseColor: 0x5a3a24 }) }), x, 0.8 * s, z);
    for (let i = 0; i < 3; i++) add(new Mesh3D({ geometry: new ConeGeometry({ radius: (1.5 - i * 0.34) * s, height: 1.9 * s, radialSegments: 9 }), material: M({ baseColor: [0x2f6b3a, 0x3a7d44, 0x4a8d4c][i] }) }), x, (1.9 + i * 1.05) * s, z);
  };
  for (const [x, z, s] of [[-16, -2, 1.2], [-14, 4, 1], [16, 2, 1.3], [14, 9, 1], [-5, -14, 1.1], [3, -16, 1.3], [19, -4, 1.2], [-18, 13, 1.1], [6, 15, 1], [-3, 17, 1.2]] as const) tree(x, z, s);
  for (const [x, z, s] of [[5, 4, 0.8], [12, 3, 1.2], [-7, 3, 0.9], [-3, -6, 0.6]] as const) add(new Mesh3D({ geometry: new IcosahedronGeometry({ radius: 0.7 * s, detail: 1 }), material: M({ baseColor: 0x8b8a86, roughness: 0.95 }) }), x, 0.4 * s, z, { sy: 0.7, ry: x });

  // barrels, crates, a cart, a well
  for (const [x, z] of [[-6, -3], [-5.2, -3.4]] as const) add(new Mesh3D({ geometry: new CylinderGeometry({ radiusTop: 0.45, radiusBottom: 0.5, height: 1 }), material: M({ baseColor: 0xffffff, baseColorTexture: planks }) }), x, 0.5, z);
  add(new Mesh3D({ geometry: new CubeGeometry({ width: 1, height: 1, depth: 1 }), material: M({ baseColor: 0xffffff, baseColorTexture: planks }) }), -4.2, 0.5, -3.2, { ry: 0.4 });
  add(new Mesh3D({ geometry: new CylinderGeometry({ radiusTop: 1, radiusBottom: 1.1, height: 1, radialSegments: 16 }), material: M({ baseColor: 0x8b8a86 }) }), 5.5, 0.5, -3);
  add(new Mesh3D({ geometry: new CylinderGeometry({ radiusTop: 0.75, radiusBottom: 0.75, height: 0.08, radialSegments: 16 }), material: M({ baseColor: 0x2f78a8, roughness: 0.1 }) }), 5.5, 0.96, -3, { cast: false });

  // lamps with warm light and bloom
  const lamp = (x: number, z: number) => {
    add(new Mesh3D({ geometry: new CylinderGeometry({ radiusTop: 0.08, radiusBottom: 0.1, height: 2.8 }), material: M({ baseColor: 0x2a2420 }) }), x, 1.4, z);
    add(new Mesh3D({ geometry: new SphereGeometry({ radius: 0.28 }), material: M({ baseColor: 0x201810, emissive: { color: 0xffb54a, strength: 4 } }) }), x, 2.95, z, { cast: false });
    const l = new PointLight({ color: 0xffa94a, intensity: 18, range: 9 });
    l.position.set(x, 3, z);
    world.addChild(l);
  };
  lamp(-2.5, -3); lamp(2.5, 3.5); lamp(2.5, -3); lamp(-2.5, 9);

  // figures: capsule body, head, hair
  const person = (x: number, z: number, tunic: number, hair: number, ry = 0) => {
    add(new Mesh3D({ geometry: new CapsuleGeometry({ radius: 0.28, height: 1.2 }), material: M({ baseColor: tunic }) }), x, 0.8, z, { ry });
    add(new Mesh3D({ geometry: new SphereGeometry({ radius: 0.26 }), material: M({ baseColor: 0xf1c9a5 }) }), x, 1.62, z);
    add(new Mesh3D({ geometry: new SphereGeometry({ radius: 0.28 }), material: M({ baseColor: hair }) }), x, 1.7, z - 0.04, { sy: 0.8 });
  };
  person(1.4, 0.8, 0xc9a227, 0xe8742a); person(-1.6, -1.2, 0x8b5a3c, 0xc4532b); person(4, 2.5, 0x7a3e6a, 0x2b1d14, 1); person(-3.4, 5.5, 0x5f8a4a, 0x1f1a17);

  // camera: high angle, like the references
  view.camera.fov = 32;
  view.camera.position.set(-26, 24, 32);
  view.camera.lookAt({ x: 0, y: 0.5, z: 0 });
  (window as any).ready = true;
})();
