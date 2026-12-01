/**
 * Characters as small 3D figures with joints: head, torso, two arms, two legs,
 * a cape or robe, hats, helmets and tools in hand. They walk, stand, swing,
 * thrust, smash, cast, guard, flinch and roll by moving those joints.
 */
import { Container3D, Material3D, Mesh3D } from '@pixi/3d';
import { POSES } from './poses';
import { M, box, cone, cyl, flat, glow, put } from './props3d';
import type { Palette } from './sprites';
import { SphereGeometry, IcosahedronGeometry, CapsuleGeometry } from '@pixi/3d';

const hex = (s: string) => Number.parseInt(s.replace('#', ''), 16);
const lighten = (c: number, f: number) => {
  const r = Math.min(255, ((c >> 16) & 255) * f);
  const g = Math.min(255, ((c >> 8) & 255) * f);
  const b = Math.min(255, (c & 255) * f);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
};

const balls = new Map<string, SphereGeometry>();
export const sph = (r: number) => {
  const k = String(r);
  let g = balls.get(k);
  if (!g) balls.set(k, (g = new SphereGeometry({ radius: r })));
  return g;
};
const capsules = new Map<string, CapsuleGeometry>();
export const cap = (r: number, h: number) => {
  const k = `${r},${h}`;
  let g = capsules.get(k);
  if (!g) capsules.set(k, (g = new CapsuleGeometry({ radius: r, height: h })));
  return g;
};
const icos = new Map<string, IcosahedronGeometry>();
export const ico = (r: number, d = 1) => {
  const k = `${r},${d}`;
  let g = icos.get(k);
  if (!g) icos.set(k, (g = new IcosahedronGeometry({ radius: r, detail: d })));
  return g;
};

const FLASH_WHITE = M({ baseColor: 0xffffff, emissive: { color: 0xffffff, strength: 1.4 } });
const FLASH_RED = M({ baseColor: 0xff7060, emissive: { color: 0xff3020, strength: 1.2 } });

/** What a model needs each frame. */
export interface Anim {
  time: number;
  moving: boolean;
  /** Walk phase 0..1 (distance based) or time based for monsters. */
  phase: number;
  speed: number;
  pose?: { kind: string; k: number; ang: number; flip: 1 | -1; weapon: string; dur?: number };
  guard?: boolean;
  flash?: 'none' | 'hit' | 'wind';
  /** A monster's own state tag, for models with attack animations. */
  state?: string;
  /** The attack a monster is using (swing, slam, bolt…). */
  atk?: string;
  extra?: number;
}

export class Character3D {
  readonly root = new Container3D();
  /** Everything that turns to face a heading. */
  readonly yaw = new Container3D();
  meshes: { mesh: Mesh3D; mat: Material3D }[] = [];
  heading = 0;
  constructor(public animate: (a: Anim, c: Character3D) => void) {
    this.root.addChild(this.yaw);
  }
  /** Registers every mesh under the yaw node so flashes can swap materials. */
  collect(): void {
    this.meshes = [];
    const walk = (n: Container3D) => {
      for (const c of n.children) {
        if (c instanceof Mesh3D) this.meshes.push({ mesh: c, mat: c.material as Material3D });
        if (c instanceof Container3D) walk(c);
      }
    };
    walk(this.yaw);
  }
  private flashMode: 'none' | 'hit' | 'wind' = 'none';
  setFlash(mode: 'none' | 'hit' | 'wind'): void {
    if (mode === this.flashMode) return;
    this.flashMode = mode;
    const m = mode === 'hit' ? FLASH_WHITE : mode === 'wind' ? FLASH_RED : null;
    for (const e of this.meshes) e.mesh.material = m ?? e.mat;
  }
}

export interface HumanSpec {
  pal: Palette;
  /** Who this is ('player' or a resident id): picks a KayKit model when those are loaded. */
  who?: string;
  weapon?: string;
  /** A sword shows on the back when nothing is wielded. */
}

const poseAt = (kind: string, k: number): { armF: number; armB: number; crouch: number; stance: number } => {
  const list = POSES[kind];
  if (!list) return { armF: 0, armB: 0, crouch: 0, stance: 0 };
  const f = Math.max(0, Math.min(0.999, k)) * list.length;
  const i = Math.min(list.length - 1, Math.floor(f));
  const j = Math.min(list.length - 1, i + 1);
  const t = f - i;
  const a = list[i];
  const b = list[j];
  const l = (x = 0, y = 0) => x + (y - x) * t;
  return { armF: l(a.armF, b.armF), armB: l(a.armB ?? 0, b.armB ?? 0), crouch: l(a.crouch, b.crouch), stance: l(a.stance, b.stance) };
};

export function buildHuman(spec: HumanSpec): Character3D {
  const pal = spec.pal;
  const broad = pal.build === 'broad';
  const stooped = pal.build === 'stooped';
  const skin = flat(hex(pal.skin), 0.7);
  const hair = flat(hex(pal.hair), 0.8);
  const tunic = flat(hex(pal.tunic), 0.9);
  const tunicDark = flat(lighten(hex(pal.tunic), 0.7), 0.9);
  const pants = flat(hex(pal.pants), 0.9);
  const boots = flat(hex(pal.boots), 0.8);
  const trim = pal.trim ? flat(hex(pal.trim), 0.7) : null;
  const tw = broad ? 0.64 : 0.5;
  const ink = flat(0x1b1420, 0.6);

  const c = new Character3D((a, self) => {
    const phase = a.moving ? a.phase * Math.PI * 2 : 0;
    const sw = Math.sin(phase);
    let armF = a.moving ? -sw * 0.8 : 0.05;
    let armB = a.moving ? sw * 0.8 : -0.05;
    let crouch = 0;
    let stance = 0;
    let twist = 0;
    let tumble = 0;
    let lean = stooped ? 0.28 : 0;
    const p = a.pose;
    if (p) {
      const kind = p.kind === 'spin' ? 'swing' : p.kind === 'roll' ? '' : p.kind;
      if (kind) {
        const pp = poseAt(kind === 'hurt' ? 'hurt' : kind, kind === 'hurt' ? 0 : Math.min(1, p.k * (kind === 'swing' || kind === 'thrust' || kind === 'smash' ? 1.2 : 1)));
        armF = pp.armF;
        armB = pp.armB;
        crouch = pp.crouch * 0.03;
        stance = pp.stance * 0.015;
      }
      if (p.kind === 'swing' || p.kind === 'smash') twist = p.flip * (p.k - 0.5) * 0.9;
      if (p.kind === 'thrust') lean += 0.25;
      if (p.kind === 'hurt') lean -= 0.5 * (1 - p.k);
      if (p.kind === 'roll') tumble = p.k * Math.PI * 2;
      if (p.kind === 'spin') twist = p.k * Math.PI * 2;
      if (p.kind === 'cast') lean -= 0.12;
    } else if (a.guard) {
      armF = -1.95;
      armB = -1.4;
      crouch = 0.03;
      stance = 0.04;
    }
    const bob = a.moving ? Math.abs(Math.cos(phase)) * 0.05 : Math.sin(a.time * 2.2 + 1) * 0.012;
    parts.body.position.y = 0.52 - crouch + bob;
    parts.body.rotation.set(lean, twist, 0);
    parts.root.rotation.x = tumble;
    parts.root.position.y = tumble ? 0.6 : 0;
    parts.armF.rotation.x = armF;
    parts.armB.rotation.x = armB;
    parts.legF.rotation.x = a.moving ? sw * 0.85 : 0;
    parts.legB.rotation.x = a.moving ? -sw * 0.85 : 0;
    parts.legF.position.x = 0.1 + stance;
    parts.legB.position.x = -0.1 - stance;
    parts.legF.position.y = 0.5 - crouch * 0.5;
    parts.legB.position.y = 0.5 - crouch * 0.5;
    if (parts.weapon) {
      const phi = 0.3 - 0.55 * armF;
      parts.weapon.rotation.x = phi - armF;
    }
    if (parts.cape) parts.cape.rotation.x = 0.1 + (a.moving ? 0.35 + Math.sin(phase * 2) * 0.1 : Math.sin(a.time * 1.6) * 0.03);
    if (parts.robe) parts.robe.rotation.x = a.moving ? Math.sin(phase) * 0.06 : 0;
    parts.head.rotation.x = -lean * 0.5;
    void self;
  });
  const y = c.yaw;
  const root = new Container3D();
  y.addChild(root);
  const body = new Container3D();
  body.position.y = 0.52;
  root.addChild(body);
  const parts: { root: Container3D; body: Container3D; armF: Container3D; armB: Container3D; legF: Container3D; legB: Container3D; head: Container3D; weapon?: Container3D; cape?: Container3D; robe?: Container3D } = {
    root,
    body,
    armF: new Container3D(),
    armB: new Container3D(),
    legF: new Container3D(),
    legB: new Container3D(),
    head: new Container3D(),
  };

  // legs, or a robe down to the boots
  for (const [leg, x] of [[parts.legF, 0.1], [parts.legB, -0.1]] as const) {
    leg.position.set(x, 0.5, 0);
    root.addChild(leg);
    if (!pal.robe) {
      put(leg, cyl(0.085, 0.075, 0.5, 8), pants, 0, -0.25, 0);
      put(leg, box(0.17, 0.1, 0.26), boots, 0, -0.47, 0.04);
      put(leg, box(0.19, 0.06, 0.18), boots, 0, -0.38, 0);
    } else {
      put(leg, box(0.15, 0.08, 0.24), boots, 0, -0.46, 0.04);
    }
  }
  if (pal.robe) {
    const robe = new Container3D();
    robe.position.y = 0.52;
    root.addChild(robe);
    parts.robe = robe;
    const r = put(robe, cone(0.42, 0.75, 14), tunic, 0, -0.34, 0, { shadow: true });
    r.rotation.y = 0;
    if (trim) put(robe, cyl(0.43, 0.43, 0.06, 14), trim, 0, -0.68, 0, { shadow: false });
  }

  // torso, belt, collar, apron, cape
  put(body, box(tw, 0.56, 0.3), tunic, 0, 0.28, 0);
  put(body, box(tw + 0.02, 0.07, 0.32), flat(0x3a2a1c, 0.7), 0, 0.04, 0, { shadow: false });
  put(body, box(0.1, 0.08, 0.03), flat(0xe0b04a, 0.3), 0, 0.04, 0.17, { shadow: false });
  put(body, box(0.22, 0.05, 0.02), tunicDark, 0, 0.55, 0.14, { shadow: false });
  if (trim) put(body, box(tw + 0.02, 0.04, 0.32), trim, 0, 0.55, 0, { shadow: false });
  if (pal.apron) put(body, box(tw * 0.8, 0.5, 0.05), flat(0x4a3424, 0.9), 0, 0.2, 0.17);
  if (pal.cape) {
    const cape = new Container3D();
    cape.position.set(0, 0.52, -0.16);
    body.addChild(cape);
    parts.cape = cape;
    put(cape, box(tw * 0.9, 0.78, 0.04), flat(hex(pal.cape), 0.85), 0, -0.38, -0.02);
  }
  if (pal.scarf) {
    const sc = flat(hex(pal.scarf), 0.85);
    put(body, cyl(0.2, 0.22, 0.1, 10), sc, 0, 0.58, 0, { shadow: false });
    put(body, box(0.1, 0.34, 0.05), sc, -0.14, 0.38, 0.14, { shadow: false });
  }
  if (pal.prop === 'satchel') {
    put(body, box(0.06, 0.62, 0.04), flat(0x4a3020, 0.9), 0, 0.3, 0.16).rotation.z = 0.7;
    put(body, box(0.22, 0.2, 0.1), flat(0x8a5a30, 0.9), tw / 2 + 0.05, 0.05, 0.05);
  }
  if (pal.prop === 'basket') {
    put(body, cyl(0.16, 0.12, 0.16, 10), flat(0xb98650, 0.9), -tw / 2 - 0.12, 0.0, 0.05);
    for (let i = 0; i < 3; i++) put(body, cone(0.03, 0.2, 4), flat(0x5fae5a, 0.9), -tw / 2 - 0.12 + (i - 1) * 0.06, 0.16, 0.05, { shadow: false });
  }

  // arms with sleeve, cuff and hand
  const shoulderX = tw / 2 + 0.08;
  for (const [arm, x] of [[parts.armF, shoulderX], [parts.armB, -shoulderX]] as const) {
    arm.position.set(x, 0.5, 0);
    body.addChild(arm);
    put(arm, cyl(0.075, 0.065, 0.34, 8), arm === parts.armB ? tunicDark : tunic, 0, -0.17, 0);
    if (trim) put(arm, cyl(0.078, 0.078, 0.05, 8), trim, 0, -0.32, 0, { shadow: false });
    put(arm, cyl(0.06, 0.055, 0.16, 8), skin, 0, -0.41, 0, { shadow: false });
    put(arm, sph(0.07), skin, 0, -0.5, 0.01, { shadow: false });
  }

  // wielded weapon, in the front hand
  const handPivot = new Container3D();
  handPivot.position.set(0, -0.5, 0.02);
  parts.armF.addChild(handPivot);
  parts.weapon = handPivot;
  const wp = spec.weapon ?? (pal.sword ? 'sword' : '');
  const steel = M({ baseColor: 0xd8dee8, metallic: 0.8, roughness: 0.3 });
  const wood = flat(0x6b4423, 0.9);
  if (pal.prop === 'hammer' || wp === 'hammer') {
    put(handPivot, cyl(0.03, 0.03, 0.8, 6), wood, 0, 0.3, 0, { shadow: false });
    put(handPivot, box(0.34, 0.2, 0.2), steel, 0, 0.74, 0);
  } else if (pal.prop === 'hoe') {
    put(handPivot, cyl(0.025, 0.025, 1.3, 6), wood, 0, 0.5, 0, { shadow: false });
    put(handPivot, box(0.22, 0.14, 0.04), steel, 0.08, 1.1, 0);
  } else if (pal.prop === 'spear' || wp === 'spear') {
    put(handPivot, cyl(0.025, 0.025, 1.5, 6), wood, 0, 0.5, 0, { shadow: false });
    put(handPivot, cone(0.07, 0.3, 5), steel, 0, 1.4, 0);
  } else if (pal.prop === 'pickaxe') {
    put(handPivot, cyl(0.03, 0.03, 0.8, 6), wood, 0, 0.3, 0, { shadow: false });
    const h = put(handPivot, box(0.5, 0.07, 0.07), steel, 0, 0.72, 0);
    h.rotation.z = 0.12;
  } else if (pal.prop === 'cane') {
    put(handPivot, cyl(0.025, 0.025, 0.9, 6), wood, 0, 0.3, 0, { shadow: false });
    put(handPivot, box(0.16, 0.04, 0.04), wood, 0.05, 0.76, 0, { shadow: false });
  } else if (pal.staff) {
    put(handPivot, cyl(0.025, 0.025, 1.4, 6), wood, 0, 0.5, 0, { shadow: false });
    put(handPivot, sph(0.1), glow(0xffd45a, 2), 0, 1.25, 0, { shadow: false });
  } else if (wp === 'dagger') {
    put(handPivot, box(0.05, 0.05, 0.12), wood, 0, 0.02, 0, { shadow: false });
    put(handPivot, box(0.04, 0.34, 0.015), steel, 0, 0.22, 0);
    put(handPivot, box(0.14, 0.03, 0.04), flat(0xe0b04a, 0.3), 0, 0.06, 0, { shadow: false });
  } else if (wp === 'blade') {
    put(handPivot, box(0.05, 0.05, 0.14), wood, 0, 0.02, 0, { shadow: false });
    put(handPivot, box(0.05, 0.62, 0.02), M({ baseColor: 0xbfe0ff, metallic: 0.8, roughness: 0.25, emissive: { color: 0x8fc0ff, strength: 0.6 } }), 0, 0.38, 0);
    put(handPivot, box(0.18, 0.04, 0.05), flat(0xe0b04a, 0.3), 0, 0.07, 0, { shadow: false });
  } else if (wp === 'sword') {
    put(handPivot, box(0.05, 0.05, 0.14), wood, 0, 0.02, 0, { shadow: false });
    put(handPivot, box(0.06, 0.62, 0.02), steel, 0, 0.38, 0);
    put(handPivot, box(0.2, 0.04, 0.05), flat(0xe0b04a, 0.3), 0, 0.07, 0, { shadow: false });
  }
  if (pal.shield) {
    const sh = new Container3D();
    sh.position.set(0, -0.3, 0.1);
    parts.armB.addChild(sh);
    const d = put(sh, cyl(0.3, 0.3, 0.05, 14), flat(0x4a5f8a, 0.5), -0.08, 0, 0);
    d.rotation.z = Math.PI / 2;
    const boss = put(sh, sph(0.07), flat(0xe0b04a, 0.3), -0.11, 0, 0, { shadow: false });
    void boss;
  }

  // head: neck, skull, face, ears, hair, headwear
  const head = parts.head;
  head.position.set(0, 0.6 + (stooped ? -0.04 : 0), stooped ? 0.08 : 0);
  body.addChild(head);
  put(head, cyl(0.07, 0.08, 0.1, 8), skin, 0, 0.02, 0, { shadow: false });
  put(head, sph(0.27), skin, 0, 0.27, 0);
  put(head, sph(0.05), skin, -0.27, 0.25, 0, { shadow: false });
  put(head, sph(0.05), skin, 0.27, 0.25, 0, { shadow: false });
  for (const x of [-0.1, 0.1]) {
    put(head, box(0.075, 0.095, 0.04), ink, x, 0.26, 0.24, { shadow: false });
    put(head, box(0.025, 0.03, 0.02), flat(0xfff7e6, 0.4), x + 0.015, 0.29, 0.265, { shadow: false });
    put(head, box(0.1, 0.025, 0.03), pal.hat === 'hood' || pal.helmet ? skin : hair, x, 0.35, 0.235, { shadow: false });
  }
  put(head, box(0.04, 0.06, 0.04), flat(lighten(hex(pal.skin), 0.85), 0.7), 0, 0.2, 0.27, { shadow: false });
  put(head, box(0.1, 0.02, 0.02), flat(0x9a4a4a, 0.6), 0, 0.13, 0.25, { shadow: false });
  for (const x of [-0.16, 0.16]) put(head, sph(0.04), flat(0xe88a7e, 0.8), x, 0.19, 0.2, { shadow: false });
  if (!pal.helmet && pal.hat !== 'hood') {
    put(head, sph(0.29), hair, 0, 0.33, -0.03, { sy: 0.82 });
    put(head, box(0.34, 0.09, 0.08), hair, 0, 0.42, 0.18, { shadow: false });
    put(head, sph(0.25), hair, 0, 0.2, -0.14, { sy: 1.0 });
  }
  if (pal.beard || pal.longBeard) {
    put(head, sph(0.2), hair, 0, 0.1, 0.1, { sy: pal.longBeard ? 1.8 : 0.9, sz: 0.8 });
    put(head, box(0.2, 0.05, 0.05), hair, 0, 0.17, 0.26, { shadow: false });
  }
  if (pal.headband) put(head, cyl(0.285, 0.285, 0.06, 14), flat(hex(pal.headband), 0.8), 0, 0.38, 0, { shadow: false });
  if (pal.hat === 'straw') {
    const straw = flat(0xd9c28a, 0.9);
    put(head, cyl(0.5, 0.5, 0.04, 16), straw, 0, 0.42, 0);
    put(head, cyl(0.2, 0.24, 0.2, 14), straw, 0, 0.54, 0);
    put(head, cyl(0.245, 0.245, 0.05, 14), flat(0xa8492c, 0.8), 0, 0.46, 0, { shadow: false });
  } else if (pal.hat === 'hood') {
    const hc = flat(hex(pal.hatColor ?? '#3d6fb5'), 0.9);
    put(head, sph(0.33), hc, 0, 0.3, -0.04, { sy: 0.95 });
    put(head, box(0.5, 0.45, 0.16), hc, 0, 0.1, -0.2);
    put(head, box(0.34, 0.06, 0.06), hc, 0, 0.42, 0.18, { shadow: false });
  }
  if (pal.helmet === 'iron') {
    put(head, sph(0.3), M({ baseColor: 0xaab6c6, metallic: 0.8, roughness: 0.35 }), 0, 0.33, 0, { sy: 0.9 });
    put(head, box(0.04, 0.22, 0.04), M({ baseColor: 0x8a96a8, metallic: 0.8, roughness: 0.4 }), 0, 0.24, 0.29, { shadow: false });
    put(head, cone(0.06, 0.28, 5), flat(0xc0392b, 0.7), 0, 0.68, -0.05, { shadow: false });
  } else if (pal.helmet === 'mining') {
    put(head, sph(0.3), flat(0xd9a21f, 0.6), 0, 0.33, 0, { sy: 0.85 });
    put(head, cyl(0.33, 0.33, 0.04, 14), flat(0xa77a14, 0.6), 0, 0.28, 0, { shadow: false });
    put(head, sph(0.07), glow(0xfff3b0, 3), 0.1, 0.5, 0.25, { shadow: false });
  }
  c.collect();
  return c;
}
