/**
 * The player and the residents as KayKit adventurers: one of six models, a tint,
 * and a tool or weapon in the hand. Clips are picked from what the game is doing
 * (standing, walking, running, a combat pose) and blended so nothing snaps.
 */
import { Container3D, Mesh3D, type AnimationState, type Model3D } from '@pixi/3d';
import type { Anim } from './chars3d';
import { Character3D } from './chars3d';
import { kayCharacter, kayHas, kayProp, skinnedMesh, type KayChar } from './kay';
import { M, box, cone, cyl, flat, put } from './props3d';

export interface KayLook {
  char: KayChar;
  /** Size next to the other residents (default 1): a hen or a frog is small. */
  size?: number;
  tint?: number;
  /** Held in the right hand: a KayKit weapon name, or a plain tool built here. */
  hand?: string;
  /** Held in the left hand. */
  off?: string;
  /** Idle clip. */
  idle?: string;
}

/** The residents. Two share a model and differ by tint and what they hold. */
export const KAY_LOOKS: Record<string, KayLook> = {
  player: { char: 'Rogue' },
  smith: { char: 'Barbarian', hand: 'hammer' },
  healer: { char: 'Mage', hand: 'wand', idle: 'Idle_B' },
  farmer: { char: 'Ranger', hand: 'hoe' },
  merchant: { char: 'Rogue_Hooded', tint: 0xe0b0f0, hand: 'mug_full', idle: 'Idle_B' },
  guard: { char: 'Knight', hand: 'spear', off: 'shield_badge_color' },
  herbalist: { char: 'Rogue_Hooded', hand: 'basket' },
  hermit: { char: 'Mage', tint: 0xb4d0a8, hand: 'cane', idle: 'Idle_B' },
  builder: { char: 'Barbarian', tint: 0xe0c090, hand: 'hammer' },
  hunter: { char: 'Ranger', hand: 'dagger', off: 'bow' },
  fisher: { char: 'Rogue_Hooded', tint: 0x9fc4ff, hand: 'basket', idle: 'Idle_B' },
  miner: { char: 'Barbarian', tint: 0xc4b4a0, hand: 'pickaxe' },
  baker: { char: 'Rogue_Hooded', tint: 0xf0e0c0, hand: 'basket' },
  lira: { char: 'Rogue', tint: 0xe0c0a0, hand: 'basket' },
  zeph: { char: 'Mage', tint: 0xa8a8d8, hand: 'cane', idle: 'Idle_B' },
  valdor: { char: 'Knight', tint: 0xd09090, hand: 'sword_1handed', off: 'shield_badge_color' },
  rook: { char: 'Rogue_Hooded', tint: 0xa8b8a0, hand: 'dagger' },
  veyra: { char: 'Mage', tint: 0x9fe0a0, hand: 'staff', idle: 'Idle_B' },
  neris: { char: 'Rogue_Hooded', tint: 0x9fd0b8, hand: 'basket' },
  naiya: { char: 'Mage', tint: 0x8fc0e0, hand: 'staff', idle: 'Idle_B' },
  hen: { char: 'Rogue', tint: 0xf0e0b0, size: 0.45, hand: undefined },
  frog: { char: 'Rogue_Hooded', tint: 0x7fc07f, size: 0.4 },
  skadira: { char: 'Mage', tint: 0xcfe8ff, hand: 'staff', idle: 'Idle_B' },
  ordun: { char: 'Barbarian', tint: 0x9a9ea8, size: 1.7, hand: 'axe_2handed' },
  kalrath: { char: 'Barbarian', tint: 0xe8806a, size: 1.7, hand: 'axe_2handed' },
  statue: { char: 'Barbarian', tint: 0x9a9ea8, size: 1.1 },
  isolde: { char: 'Mage', tint: 0xf0ecff, hand: 'wand', idle: 'Idle_B' },
  nomad: { char: 'Mage', tint: 0xe0c090, hand: 'cane', idle: 'Idle_B' },
};

/** What the game's weapon types hold in the hand. */
const WEAPON_HAND: Record<string, string> = { axe: 'axe_1handed', pickaxe: 'pickaxe', hoe: 'hoe', sword: 'sword_1handed', blade: 'sword_1handed', dagger: 'dagger', hammer: 'axe_2handed', spear: 'spear', staff: 'staff', bow: 'bow' };

/** Held with their long side up when the arm hangs (blades keep pointing forward). */
const UPRIGHT = new Set(['staff', 'spear', 'hammer', 'hoe', 'pickaxe', 'cane', 'axe_2handed', 'sword_2handed', 'mug_full', 'bow']);

const SCALE = 0.7; // KayKit figures stand ~2.3 units tall; the village's are ~1.5

const wood = () => flat(0x6b4423, 0.9);
const steel = () => M({ baseColor: 0xd8dee8, metallic: 0.8, roughness: 0.3 });

/** Tools KayKit has no model for, built from boxes; they stand along +Y from the hand. */
function plainTool(name: string): Container3D | null {
  const g = new Container3D();
  if (name === 'spear') {
    put(g, cyl(0.025, 0.025, 1.7, 6), wood(), 0, 0.5, 0, { shadow: false });
    put(g, cone(0.08, 0.34, 5), steel(), 0, 1.5, 0);
  } else if (name === 'hammer') {
    put(g, cyl(0.03, 0.03, 0.9, 6), wood(), 0, 0.3, 0, { shadow: false });
    put(g, box(0.36, 0.22, 0.22), steel(), 0, 0.82, 0);
  } else if (name === 'hoe') {
    put(g, cyl(0.025, 0.025, 1.4, 6), wood(), 0, 0.45, 0, { shadow: false });
    put(g, box(0.24, 0.15, 0.04), steel(), 0.08, 1.15, 0);
  } else if (name === 'pickaxe') {
    put(g, cyl(0.03, 0.03, 0.9, 6), wood(), 0, 0.3, 0, { shadow: false });
    const h = put(g, box(0.6, 0.08, 0.08), steel(), 0, 0.78, 0);
    h.rotation.z = 0.12;
  } else if (name === 'cane') {
    put(g, cyl(0.025, 0.025, 1.0, 6), wood(), 0, 0.3, 0, { shadow: false });
  } else if (name === 'basket') {
    put(g, cyl(0.2, 0.15, 0.2, 10), flat(0xa8793f, 0.9), 0, -0.05, 0);
  } else return null;
  return g;
}

/** Heading of the clip's strike: where in the clip (0..1) the blow lands, and the span we play around it. */
const WINDOW: Record<string, [number, number]> = {
  Melee_1H_Attack_Slice_Horizontal: [0.12, 0.62],
  Melee_1H_Attack_Slice_Diagonal: [0.12, 0.62],
  Melee_1H_Attack_Stab: [0.1, 0.6],
  Melee_1H_Attack_Chop: [0.1, 0.62],
  Melee_2H_Attack_Chop: [0.12, 0.7],
  Melee_2H_Attack_Stab: [0.1, 0.6],
  Melee_2H_Attack_Spin: [0.05, 0.85],
  Ranged_Magic_Shoot: [0.05, 0.75],
  Ranged_Magic_Spellcasting: [0.05, 0.9],
  Hit_A: [0, 0.9],
  Chop: [0.05, 0.8],
  Pickaxe: [0.05, 0.8],
  Dig: [0.05, 0.8],
  PickUp: [0, 0.8],
  Dodge_Forward: [0, 1],
};

function clipFor(a: Anim, weapon: string): { name: string; once: boolean } {
  const p = a.pose;
  if (p) {
    if (p.kind === 'chop') return { name: 'Chop', once: true };
    if (p.kind === 'mine') return { name: 'Pickaxe', once: true };
    if (p.kind === 'dig') return { name: 'Dig', once: true };
    if (p.kind === 'pick') return { name: 'PickUp', once: true };
    if (p.kind === 'hurt') return { name: 'Hit_A', once: true };
    if (p.kind === 'roll') return { name: 'Dodge_Forward', once: true };
    if (p.kind === 'spin') return { name: 'Melee_2H_Attack_Spin', once: true };
    if (p.kind === 'cast') return { name: 'Ranged_Magic_Shoot', once: true };
    if (p.kind === 'smash') return { name: 'Melee_2H_Attack_Chop', once: true };
    if (p.kind === 'thrust') return { name: weapon === 'spear' ? 'Melee_2H_Attack_Stab' : 'Melee_1H_Attack_Stab', once: true };
    if (p.kind === 'swing') return { name: weapon === 'dagger' ? 'Melee_1H_Attack_Chop' : p.flip > 0 ? 'Melee_1H_Attack_Slice_Horizontal' : 'Melee_1H_Attack_Slice_Diagonal', once: true };
    if (p.kind === 'guard') return { name: 'Melee_Blocking', once: false };
  }
  if (a.guard) return { name: 'Melee_Blocking', once: false };
  if (!a.moving && a.extra === 1) return { name: 'Waving', once: false };
  if (a.moving) return { name: a.speed > 3.2 ? 'Running_A' : 'Walking_A', once: false };
  return { name: '', once: false };
}

/** Matrix elements of a bone in the space of the skinned mesh's parent. */
function boneMatrix(model: Model3D, bone: string): Float32Array | null {
  const sk = model.skeletons[0] as unknown as { updateWorld(): void; indexOf(l: string): number; _nodeWorldMatrix: Float32Array };
  if (!sk) return null;
  sk.updateWorld();
  const i = sk.indexOf(bone);
  return sk._nodeWorldMatrix.subarray(i * 16, i * 16 + 16);
}

function place(node: Container3D, m: Float32Array): void {
  const sx = Math.hypot(m[0], m[1], m[2]);
  const sy = Math.hypot(m[4], m[5], m[6]);
  const sz = Math.hypot(m[8], m[9], m[10]);
  const r00 = m[0] / sx, r10 = m[1] / sx, r20 = m[2] / sx;
  const r01 = m[4] / sy, r11 = m[5] / sy, r21 = m[6] / sy;
  const r02 = m[8] / sz, r12 = m[9] / sz, r22 = m[10] / sz;
  const tr = r00 + r11 + r22;
  let x: number, y: number, z: number, w: number;
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2;
    w = s / 4;
    x = (r21 - r12) / s;
    y = (r02 - r20) / s;
    z = (r10 - r01) / s;
  } else if (r00 > r11 && r00 > r22) {
    const s = Math.sqrt(1 + r00 - r11 - r22) * 2;
    w = (r21 - r12) / s;
    x = s / 4;
    y = (r01 + r10) / s;
    z = (r02 + r20) / s;
  } else if (r11 > r22) {
    const s = Math.sqrt(1 + r11 - r00 - r22) * 2;
    w = (r02 - r20) / s;
    x = (r01 + r10) / s;
    y = s / 4;
    z = (r12 + r21) / s;
  } else {
    const s = Math.sqrt(1 + r22 - r00 - r11) * 2;
    w = (r10 - r01) / s;
    x = (r02 + r20) / s;
    y = (r12 + r21) / s;
    z = s / 4;
  }
  node.position.set(m[12], m[13], m[14]);
  node.quaternion.set(x, y, z, w);
  node.scale.set(sx, sy, sz);
}

interface Want {
  name: string;
  once: boolean;
  key?: string;
  speed?: number;
}
interface RigOpts {
  scale?: number;
  choose?: (a: Anim) => Want;
}

export function buildKayHuman(look: KayLook, weapon?: string, opts: RigOpts = {}): Character3D | null {
  const k = kayCharacter(look.char, look.tint);
  if (!k) return null;
  const { model, player } = k;
  const c = new Character3D((a, ch) => animate(a, ch));
  const S = opts.scale ?? SCALE;
  model.scale.set(S, S, S);
  c.yaw.addChild(model);

  const skin = skinnedMesh(model);
  const holder = skin?.parent ?? model;
  const make = (name: string | undefined): Container3D | null => {
    if (!name) return null;
    const n = kayHas('weapons', name) ? kayProp('weapons', name) : plainTool(name);
    if (!n) return null;
    const wrap = new Container3D();
    wrap.addChild(n);
    // The hand hangs with the slot's +Y pointing forward; things held upright turn a quarter about Z.
    if (UPRIGHT.has(name)) n.rotation.z = Math.PI / 2;
    holder.addChild(wrap);
    return wrap;
  };
  const base = look.hand ?? WEAPON_HAND[weapon ?? 'sword'] ?? 'sword_1handed';
  const hands = new Map<string, Container3D | null>();
  const handFor = (name: string | undefined): Container3D | null => {
    if (!name) return null;
    if (!hands.has(name)) {
      const w = make(name);
      if (w) w.visible = false;
      hands.set(name, w);
    }
    return hands.get(name) ?? null;
  };
  handFor(base);
  const off = make(look.off);

  const live = new Map<string, { st: AnimationState; w: number }>();
  let last = -1;
  let lastKind = '';
  let lastK = 0;
  const idle = look.idle ?? 'Idle_A';

  function animate(a: Anim, ch: Character3D): void {
    const dt = last < 0 ? 1 / 60 : Math.min(0.1, Math.max(0, a.time - last));
    last = a.time;
    const want: Want = opts.choose ? opts.choose(a) : clipFor(a, weapon ?? '');
    const target = want.name || idle;
    // A fresh pose restarts its clip.
    const p = a.pose;
    const key = want.key ?? p?.kind ?? '';
    const fresh = want.once && (key !== lastKind || (!!p && p.k < lastK - 0.2));
    lastKind = key;
    lastK = p?.k ?? 0;
    let entry = live.get(target);
    if (!entry) {
      const st = player.getState(target);
      entry = { st, w: want.once ? 0.35 : 0 };
      live.set(target, entry);
      st.loop = !want.once;
      st.animationSpeed = 1;
      st.weight = entry.w;
      const dur = st.animation.duration;
      const win = WINDOW[target];
      st.gotoAndPlay(want.once && win ? win[0] * dur : 0);
      if (want.once && win && p) st.animationSpeed = ((win[1] - win[0]) * dur) / Math.max(0.12, p.dur ?? 0.3);
    } else if (fresh && want.once) {
      const st = entry.st;
      const dur = st.animation.duration;
      const win = WINDOW[target];
      st.loop = false;
      st.gotoAndPlay(win ? win[0] * dur : 0);
      if (win && p) st.animationSpeed = ((win[1] - win[0]) * dur) / Math.max(0.12, p.dur ?? 0.3);
      entry.w = Math.max(entry.w, 0.5);
    }
    if (!want.once) entry.st.animationSpeed = want.speed ?? (a.moving ? Math.max(0.7, Math.min(1.6, a.speed / (target === 'Running_A' ? 4.2 : 2.0))) : 1);
    for (const [name, e] of live) {
      const goal = name === target ? 1 : 0;
      e.w += (goal - e.w) * Math.min(1, dt * (want.once ? 16 : 9));
      e.st.weight = Math.max(0.0001, e.w);
      if (goal === 0 && e.w < 0.03) {
        e.st.stop();
        live.delete(name);
      }
    }
    player.update({ deltaMS: dt * 1000 } as never);
    const work = a.pose && ['chop', 'mine', 'dig', 'pick'].includes(a.pose.kind);
    const held = work ? WEAPON_HAND[a.pose!.weapon] : base;
    const hand = handFor(held);
    for (const [n, h] of hands) if (h) h.visible = n === held;
    if (hand || off) {
      const m = boneMatrix(model, 'handslot.r');
      if (m && hand) place(hand, m);
      const ml = boneMatrix(model, 'handslot.l');
      if (ml && off) place(off, ml);
    }
    void ch;
  }
  c.collect();
  void Mesh3D;
  return c;
}

/** Skeleton monsters on the KayKit skeleton models, with the clips picked from what the monster is doing. */
const SKELETONS: Record<string, { look: KayLook; bow?: boolean }> = {
  skeleton: { look: { char: 'Skeleton_Rogue', hand: 'dagger', off: 'bow', idle: 'Skeletons_Idle' }, bow: true },
  skeleton_nobow: { look: { char: 'Skeleton_Minion', hand: 'dagger', idle: 'Skeletons_Idle' } },
  knight: { look: { char: 'Skeleton_Warrior', hand: 'sword_1handed', off: 'shield_round_color', idle: 'Skeletons_Idle' } },
  wraith: { look: { char: 'Skeleton_Mage', tint: 0x9fc4ff, hand: 'staff', idle: 'Skeletons_Idle' } },
};

export const hasKayMonster = (sprite: string): boolean => sprite in SKELETONS;

export function buildKayMonster(sprite: string, m: number): Character3D | null {
  const spec = SKELETONS[sprite];
  if (!spec) return null;
  const choose = (a: Anim): Want => {
    const s = a.state;
    if (s === 'dead') return { name: 'Skeletons_Death', once: true, key: 'dead' };
    if (s === 'stagger') return { name: 'Hit_A', once: true, key: 'stagger' };
    if (s === 'windup' || s === 'act' || s === 'recover') {
      const t = a.atk ?? 'swing';
      if (t === 'slam') return { name: 'Melee_2H_Attack_Chop', once: true, key: t };
      if (t === 'bolt' || t === 'volley') return { name: spec.bow ? 'Ranged_Bow_Release' : 'Ranged_Magic_Shoot', once: true, key: t };
      if (t === 'summon') return { name: 'Ranged_Magic_Summon', once: true, key: t };
      if (t === 'charge') return { name: 'Running_A', once: false, speed: 1.3 };
      return { name: 'Melee_1H_Attack_Slice_Horizontal', once: true, key: t };
    }
    if (a.moving) return { name: 'Skeletons_Walking', once: false, speed: 1.15 };
    return { name: '', once: false };
  };
  return buildKayHuman(spec.look, undefined, { scale: SCALE * m, choose });
}
