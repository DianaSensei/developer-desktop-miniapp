/**
 * Monsters as small 3D models with moving parts. `id` picks the colours (frost
 * wolf, bog slime…), `sprite` the body plan, `m` the size from content.
 */
import { buildKayMonster, hasKayMonster } from './kayChars';
import { kayReady } from './kay';
import { Container3D, Material3D } from '@pixi/3d';
import { Character3D, cap, ico, sph, type Anim } from './chars3d';
import { M, box, cone, cyl, flat, glow, put } from './props3d';

const hex = (s: number) => s;
const C = {
  slime: { body: 0x62cf98, dark: 0x2f9a78, light: 0xb8f0c8 },
  bog_slime: { body: 0x8a9a3c, dark: 0x4a5a22, light: 0xcad87a },
  rock_slime: { body: 0x8a8a92, dark: 0x4a4a54, light: 0xc4c4cc },
  wolf: { fur: 0x636e90, dark: 0x3d4466, light: 0x9aa5c0, eye: 0x9fe8ff },
  frost_wolf: { fur: 0xa8c8e8, dark: 0x6a8ab0, light: 0xe0f0ff, eye: 0x80f0ff },
  ember_wolf: { fur: 0xa8482c, dark: 0x5a2418, light: 0xe88a50, eye: 0xffd24a },
  alpha_wolf: { fur: 0x4a5070, dark: 0x2a2f4a, light: 0x8a96b8, eye: 0xff3b2b },
};
const pick = <T>(id: string, table: Record<string, T>, fallback: T): T => (table as Record<string, T>)[id] ?? fallback;

type Build = (id: string, m: number) => Character3D;

const slime: Build = (id, m) => {
  const col = pick(id, C, C.slime) as typeof C.slime;
  const jelly = M({ baseColor: col.body, roughness: 0.15, alphaMode: 'blend', alpha: 0.9, emissive: { color: col.dark, strength: 0.25 } });
  const core = flat(col.dark, 0.4);
  const rock = id === 'rock_slime';
  const c = new Character3D((a, self) => {
    const sq = Math.sin(a.time * 3 + a.phase * 6) * 0.08 + (a.state === 'windup' ? -0.18 : 0) + (a.state === 'act' ? 0.2 : 0);
    body.scale.set(1 + sq, 1 - sq, 1 + sq);
    body.position.y = 0.02 + (a.moving ? Math.abs(Math.sin(a.time * 7)) * 0.1 : 0);
    void self;
  });
  const body = new Container3D();
  c.yaw.addChild(body);
  put(body, sph(0.5), rock ? flat(col.body, 0.9) : jelly, 0, 0.3, 0, { sy: 0.78 });
  put(body, sph(0.22), core, 0.05, 0.22, 0.05, { sy: 0.7, shadow: false });
  for (const [x, y, z] of [[-0.18, 0.1, 0.2], [0.22, 0.5, -0.1], [-0.25, 0.4, -0.15]] as const) put(body, sph(0.05), flat(col.light, 0.2), x, y, z, { shadow: false });
  put(body, sph(0.09), flat(0xffffff, 0.1), -0.17, 0.52, 0.23, { sy: 0.6, shadow: false });
  for (const x of [-0.16, 0.16]) {
    put(body, sph(0.075), flat(0xffffff, 0.3), x, 0.32, 0.4, { shadow: false });
    put(body, sph(0.045), flat(0x1b1420, 0.3), x, 0.32, 0.45, { shadow: false });
  }
  put(body, box(0.12, 0.02, 0.02), flat(col.dark, 0.5), 0, 0.2, 0.46, { shadow: false });
  c.root.scale.set(m, m, m);
  c.collect();
  return c;
};

const wolf: Build = (id, m) => {
  const col = pick(id, C, C.wolf) as typeof C.wolf;
  const fur = flat(col.fur, 0.95);
  const dark = flat(col.dark, 0.95);
  const light = flat(col.light, 0.95);
  const legs: Container3D[] = [];
  const c = new Character3D((a) => {
    const t = a.moving ? a.time * 10 : 0;
    legs.forEach((l, i) => (l.rotation.x = a.moving ? Math.sin(t + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.8 : 0));
    tail.rotation.y = Math.sin(a.time * 6) * 0.35;
    tail.rotation.x = -0.6 + (a.state === 'windup' ? 0.5 : 0);
    body.position.y = 0.45 + (a.moving ? Math.abs(Math.sin(t)) * 0.05 : 0);
    body.rotation.x = a.state === 'windup' ? 0.28 : a.state === 'act' ? -0.25 : 0;
    head.rotation.x = a.state === 'windup' ? 0.3 : 0;
  });
  const body = new Container3D();
  c.yaw.addChild(body);
  put(body, cap(0.2, 0.62), fur, 0, 0, 0, { sx: 1, sy: 1 }).rotation.x = Math.PI / 2;
  put(body, sph(0.24), light, 0, -0.06, 0.22, { sy: 0.7, shadow: false });
  const head = new Container3D();
  head.position.set(0, 0.12, 0.48);
  body.addChild(head);
  put(head, sph(0.2), fur, 0, 0, 0);
  put(head, box(0.17, 0.12, 0.24), light, 0, -0.05, 0.2);
  put(head, box(0.06, 0.04, 0.04), flat(0x1b1420, 0.4), 0, 0, 0.33, { shadow: false });
  for (const x of [-0.1, 0.1]) {
    put(head, cone(0.06, 0.2, 4), fur, x, 0.24, -0.02);
    put(head, box(0.05, 0.04, 0.03), glow(col.eye, 2.5), x * 0.9, 0.06, 0.17, { shadow: false });
  }
  put(head, box(0.14, 0.02, 0.12), flat(0xf4f0e6, 0.4), 0, -0.1, 0.22, { shadow: false });
  const tail = new Container3D();
  tail.position.set(0, 0.1, -0.5);
  body.addChild(tail);
  put(tail, cone(0.07, 0.5, 5), dark, 0, -0.25, 0).rotation.x = 0;
  for (const [x, z, i] of [[-0.14, 0.3, 0], [0.14, 0.3, 1], [-0.14, -0.3, 2], [0.14, -0.3, 3]] as const) {
    const l = new Container3D();
    l.position.set(x, -0.05, z);
    body.addChild(l);
    legs.push(l);
    put(l, cyl(0.055, 0.045, 0.42, 6), i < 2 ? fur : dark, 0, -0.2, 0);
    put(l, box(0.1, 0.05, 0.14), dark, 0, -0.43, 0.03, { shadow: false });
  }
  if (id === 'alpha_wolf') {
    for (let i = 0; i < 7; i++) put(body, cone(0.05, 0.28, 4), M({ baseColor: 0xdfe8f6, roughness: 0.6 }), 0, 0.22 + (i % 2) * 0.03, 0.4 - i * 0.14, { shadow: false });
  }
  c.root.scale.set(m, m, m);
  c.collect();
  return c;
};

const bat: Build = (_id, m) => {
  const body = flat(0x3b3050, 0.9);
  const memb = M({ baseColor: 0x6a5890, roughness: 0.8, doubleSided: true });
  const wings: Container3D[] = [];
  const c = new Character3D((a) => {
    const f = Math.sin(a.time * 14);
    wings[0].rotation.z = 0.2 + f * 0.9;
    wings[1].rotation.z = -0.2 - f * 0.9;
    root.position.y = 0.85 + Math.sin(a.time * 3) * 0.12;
    root.rotation.x = a.state === 'act' ? 0.7 : 0;
  });
  const root = new Container3D();
  c.yaw.addChild(root);
  put(root, sph(0.18), body, 0, 0, 0, { sy: 1.15 });
  put(root, sph(0.14), body, 0, 0.18, 0.06);
  for (const x of [-1, 1]) {
    put(root, cone(0.04, 0.12, 4), body, x * 0.08, 0.32, 0.04);
    put(root, box(0.03, 0.03, 0.02), glow(0xff5a5a, 2), x * 0.05, 0.2, 0.18, { shadow: false });
    const w = new Container3D();
    w.position.set(x * 0.1, 0.05, 0);
    root.addChild(w);
    wings.push(w);
    put(w, box(0.55, 0.02, 0.32), memb, x * 0.28, 0, -0.03);
    put(w, box(0.5, 0.025, 0.025), body, x * 0.28, 0.01, 0.12, { shadow: false });
  }
  c.root.scale.set(m, m, m);
  c.collect();
  return c;
};

const skeleton = (opts: { bow?: boolean; knight?: boolean }): Build => (_id, m) => {
  const bone = flat(0xe0d9bf, 0.85);
  const boneD = flat(0xa89e82, 0.85);
  const steel = M({ baseColor: 0xaab6c6, metallic: 0.8, roughness: 0.35 });
  const limbs: Container3D[] = [];
  const c = new Character3D((a) => {
    const s = a.moving ? Math.sin(a.time * 8) : 0;
    legsF.rotation.x = s * 0.7;
    legsB.rotation.x = -s * 0.7;
    armF.rotation.x = a.state === 'windup' ? -1.6 : a.state === 'act' ? -1.2 : opts.bow ? -1.2 : -s * 0.5;
    armB.rotation.x = opts.knight ? -0.4 : s * 0.5;
    body.position.y = 0.66 + (a.moving ? Math.abs(Math.cos(a.time * 8)) * 0.03 : 0);
    void limbs;
  });
  const body = new Container3D();
  c.yaw.addChild(body);
  const legsF = new Container3D();
  const legsB = new Container3D();
  legsF.position.set(0.09, 0.66, 0);
  legsB.position.set(-0.09, 0.66, 0);
  c.yaw.addChild(legsF, legsB);
  for (const l of [legsF, legsB]) {
    put(l, cyl(0.035, 0.03, 0.62, 6), bone, 0, -0.31, 0);
    put(l, box(0.08, 0.04, 0.14), boneD, 0, -0.64, 0.03, { shadow: false });
  }
  put(body, box(0.26, 0.12, 0.14), bone, 0, 0, 0);
  put(body, box(0.04, 0.5, 0.04), bone, 0, 0.3, 0);
  for (let i = 0; i < 4; i++) put(body, box(0.3 - i * 0.02, 0.035, 0.18), i % 2 ? boneD : bone, 0, 0.18 + i * 0.1, 0, { shadow: false });
  const armF = new Container3D();
  const armB = new Container3D();
  armF.position.set(0.2, 0.5, 0);
  armB.position.set(-0.2, 0.5, 0);
  body.addChild(armF, armB);
  for (const a of [armF, armB]) {
    put(a, cyl(0.03, 0.025, 0.46, 6), bone, 0, -0.23, 0);
    put(a, sph(0.04), bone, 0, -0.48, 0, { shadow: false });
  }
  put(body, sph(0.17), bone, 0, 0.7, 0);
  put(body, box(0.18, 0.1, 0.16), bone, 0, 0.58, 0.04);
  for (const x of [-0.065, 0.065]) put(body, box(0.06, 0.07, 0.04), flat(0x1b1420, 0.4), x, 0.72, 0.15, { shadow: false });
  put(body, box(0.14, 0.015, 0.03), flat(0x1b1420, 0.4), 0, 0.57, 0.14, { shadow: false });
  if (opts.bow) {
    const bw = put(armF, cyl(0.02, 0.02, 0.7, 5), flat(0x8a6a3a, 0.9), 0, -0.5, 0.18, { shadow: false });
    bw.rotation.x = 0;
    put(armF, box(0.015, 0.7, 0.015), flat(0xe8e8dc, 0.5), 0, -0.5, 0.1, { shadow: false });
  }
  if (opts.knight) {
    put(body, sph(0.2), steel, 0, 0.76, 0, { sy: 0.9 });
    put(body, box(0.04, 0.16, 0.04), steel, 0, 0.66, 0.18, { shadow: false });
    put(body, cone(0.05, 0.3, 5), flat(0xc0392b, 0.7), 0, 0.98, -0.04, { shadow: false });
    put(body, sph(0.12), steel, 0.22, 0.52, 0, { shadow: false });
    put(body, sph(0.12), steel, -0.22, 0.52, 0, { shadow: false });
    put(armB, box(0.05, 0.5, 0.4), flat(0x3f5f9a, 0.5), -0.06, -0.3, 0.1);
    put(armB, box(0.06, 0.3, 0.06), flat(0xe0b04a, 0.3), -0.1, -0.3, 0.1, { shadow: false });
    put(armF, box(0.05, 0.8, 0.02), steel, 0, -0.9, 0.05);
    put(armF, box(0.2, 0.04, 0.04), flat(0xe0b04a, 0.3), 0, -0.52, 0.05, { shadow: false });
  }
  c.root.scale.set(m, m, m);
  c.collect();
  return c;
};

const golem = (titan: boolean): Build => (_id, m) => {
  const rock = flat(0x7d7f86, 0.95);
  const dark = flat(0x55575e, 0.95);
  const c = new Character3D((a) => {
    const s = a.moving ? Math.sin(a.time * 4) : 0;
    legL.rotation.x = s * 0.4;
    legR.rotation.x = -s * 0.4;
    armL.rotation.x = a.state === 'windup' ? -2.2 : a.state === 'act' ? -0.6 : -s * 0.3;
    armR.rotation.x = a.state === 'windup' ? -2.2 : a.state === 'act' ? -0.6 : s * 0.3;
    body.position.y = 0.6 + Math.abs(s) * 0.04;
    (eyes.material as Material3D).emissive!.strength = 1.5 + Math.sin(a.time * 3) * 0.6;
  });
  const body = new Container3D();
  c.yaw.addChild(body);
  const legL = new Container3D();
  const legR = new Container3D();
  legL.position.set(-0.2, 0.62, 0);
  legR.position.set(0.2, 0.62, 0);
  c.yaw.addChild(legL, legR);
  for (const l of [legL, legR]) put(l, box(0.3, 0.62, 0.34), dark, 0, -0.31, 0);
  put(body, box(0.82, 0.78, 0.5), rock, 0, 0.4, 0);
  put(body, box(0.5, 0.1, 0.3), flat(0x5a8a48, 1), -0.1, 0.8, 0.05, { shadow: false });
  put(body, box(0.4, 0.4, 0.4), rock, 0, 1.0, 0.03);
  const eyes = put(body, box(0.3, 0.07, 0.04), M({ baseColor: 0x201810, emissive: { color: titan ? 0x7fe3ff : 0xffb347, strength: 2 } }), 0, 1.04, 0.24, { shadow: false });
  const armL = new Container3D();
  const armR = new Container3D();
  armL.position.set(-0.56, 0.72, 0);
  armR.position.set(0.56, 0.72, 0);
  body.addChild(armL, armR);
  for (const a of [armL, armR]) {
    put(a, box(0.26, 0.72, 0.3), dark, 0, -0.34, 0);
    put(a, box(0.34, 0.3, 0.36), rock, 0, -0.78, 0);
  }
  if (titan) {
    for (const [x, h, r] of [[-0.5, 0.7, -0.25], [-0.3, 0.95, -0.1], [0.3, 0.9, 0.1], [0.5, 0.65, 0.25]] as const) {
      const cr = put(body, cone(0.1, h, 5), M({ baseColor: 0x7fe3ff, roughness: 0.1, emissive: { color: 0x7fe3ff, strength: 1.2 }, alphaMode: 'blend', alpha: 0.9 }), x, 0.95 + h / 2 - 0.1, -0.05, { shadow: false });
      cr.rotation.z = r;
    }
    put(body, box(0.3, 0.04, 0.03), glow(0x7fe3ff, 2.5), 0, 0.5, 0.26, { shadow: false });
    put(body, box(0.04, 0.3, 0.03), glow(0x7fe3ff, 2.5), 0, 0.42, 0.26, { shadow: false });
  }
  c.root.scale.set(m, m, m);
  c.collect();
  return c;
};

const wraith: Build = (_id, m) => {
  const cloak = M({ baseColor: 0x8a9ac4, roughness: 0.8, alphaMode: 'blend', alpha: 0.88, emissive: { color: 0x4a5a9a, strength: 0.35 } });
  const c = new Character3D((a) => {
    root.position.y = 0.45 + Math.sin(a.time * 2.2) * 0.12;
    root.rotation.z = Math.sin(a.time * 1.4) * 0.06;
    armL.rotation.x = a.state === 'windup' ? -1.6 : -0.5 + Math.sin(a.time * 2) * 0.2;
    armR.rotation.x = a.state === 'windup' ? -1.6 : -0.5 - Math.sin(a.time * 2) * 0.2;
  });
  const root = new Container3D();
  c.yaw.addChild(root);
  put(root, cone(0.5, 1.1, 10), cloak, 0, 0.55, 0);
  put(root, sph(0.3), cloak, 0, 1.2, 0, { sy: 1.1 });
  put(root, sph(0.22), flat(0x10142a, 0.9), 0, 1.2, 0.12, { sy: 1.1, shadow: false });
  for (const x of [-0.09, 0.09]) put(root, box(0.07, 0.1, 0.04), glow(0x8cdcff, 3), x, 1.22, 0.3, { shadow: false });
  const armL = new Container3D();
  const armR = new Container3D();
  armL.position.set(-0.3, 0.95, 0.05);
  armR.position.set(0.3, 0.95, 0.05);
  root.addChild(armL, armR);
  for (const a of [armL, armR]) put(a, cone(0.08, 0.6, 6), cloak, 0, -0.3, 0).rotation.x = Math.PI;
  c.root.scale.set(m, m, m);
  c.collect();
  return c;
};

const eater = (lord: boolean): Build => (_id, m) => {
  const skin = flat(0x2a2024, 0.85);
  const c = new Character3D((a) => {
    const s = a.moving ? Math.sin(a.time * 3.5) : 0;
    body.position.y = 0.2 + Math.abs(s) * 0.05;
    armL.rotation.x = a.state === 'windup' ? -2.4 : a.state === 'act' ? -0.4 : -0.3 + s * 0.3;
    armR.rotation.x = a.state === 'windup' ? -2.4 : a.state === 'act' ? -0.4 : -0.3 - s * 0.3;
    const p = 1 + Math.sin(a.time * 3) * 0.1;
    coreM.scale.set(p, p, p);
    (coreM.material as Material3D).emissive!.strength = 3 + Math.sin(a.time * 3) * 1.2;
  });
  const body = new Container3D();
  c.yaw.addChild(body);
  put(body, ico(0.85, 1), skin, 0, 0.95, 0, { sy: 1.3, sx: 0.9 });
  put(body, sph(0.45), skin, 0, 1.95, 0.1);
  const coreM = put(body, sph(0.3), M({ baseColor: 0x201810, emissive: { color: 0xff8a3a, strength: 3 } }), 0, 1.05, 0.62, { shadow: false });
  for (const x of [-0.18, 0.18]) put(body, box(0.14, 0.07, 0.05), glow(0xff9b4a, 3), x, 2.0, 0.5, { shadow: false });
  const armL = new Container3D();
  const armR = new Container3D();
  armL.position.set(-0.8, 1.5, 0);
  armR.position.set(0.8, 1.5, 0);
  body.addChild(armL, armR);
  for (const a of [armL, armR]) {
    put(a, cyl(0.17, 0.14, 1.1, 8), skin, 0, -0.55, 0);
    put(a, sph(0.24), skin, 0, -1.15, 0);
  }
  for (const x of [-0.3, 0.3]) put(body, cyl(0.2, 0.22, 0.4, 8), skin, x, 0.2, 0, { shadow: false });
  if (lord) {
    const horn = flat(0xe0d6c4, 0.7);
    for (const sd of [-1, 1]) {
      put(body, cone(0.1, 0.8, 6), horn, sd * 0.38, 2.45, 0.05).rotation.z = -sd * 0.5;
    }
    for (let i = 0; i < 5; i++) put(body, cone(0.07, 0.4 + (i === 2 ? 0.25 : 0), 5), glow(0xff9a2a, 2.5), -0.3 + i * 0.15, 2.5, 0, { shadow: false });
  }
  c.root.scale.set(m, m, m);
  c.collect();
  return c;
};

const PLANS: Record<string, Build> = {
  slime,
  wolf,
  alpha_wolf: wolf,
  bat,
  skeleton: skeleton({ bow: true }),
  skeleton_nobow: skeleton({}),
  knight: skeleton({ knight: true }),
  golem: golem(false),
  titan: golem(true),
  wraith,
  ember_eater: eater(false),
  cinder_lord: eater(true),
};
export const hasMonster3D = (sprite: string): boolean => sprite in PLANS;
export function buildMonster(id: string, sprite: string, m: number): Character3D {
  if (kayReady() && hasKayMonster(sprite)) {
    const c = buildKayMonster(sprite, m);
    if (c) return c;
  }
  return (PLANS[sprite] ?? slime)(id, m);
}
void hex;
