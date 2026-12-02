/**
 * Dialogue portraits: a bust of each resident drawn as pixel art (game/pixel.ts)
 * with four expressions. 72×80 art pixels, scaled up by a whole number.
 */
import { GOLD, INK, Px, STEEL, WOOD, rampOf, ramp3, type Ramp, type RGB } from './pixel';

export type Mood = 'normal' | 'smile' | 'angry' | 'sad';

interface Look {
  skin: string;
  hair: string;
  eye: string;
  /** Hair: short, long, bun, wild, none (bald, hair only at the sides). */
  style: 'short' | 'long' | 'bun' | 'wild' | 'none';
  outfit: string;
  trim?: string;
  beard?: 'short' | 'long';
  hat?: 'straw' | 'hood' | 'iron' | 'mining';
  hatColor?: string;
  headband?: string;
  scarf?: string;
  apron?: boolean;
  broad?: boolean;
  wrinkles?: boolean;
  scar?: boolean;
  earring?: boolean;
  plume?: boolean;
}

export const LOOKS: Record<string, Look> = {
  hero: { skin: '#f1c9a5', hair: '#e8742a', eye: '#3f8a5a', style: 'short', outfit: '#c9a227', scarf: '#b3412e' },
  smith: { skin: '#e2b08a', hair: '#c4532b', eye: '#6a4630', style: 'wild', outfit: '#8b5a3c', beard: 'short', headband: '#c0392b', apron: true, broad: true },
  healer: { skin: '#f4d3b5', hair: '#e9c46a', eye: '#3f8aa8', style: 'long', outfit: '#ece6d6', trim: '#3d6fb5', hat: 'hood', hatColor: '#3d6fb5' },
  farmer: { skin: '#d9a77c', hair: '#8a7a64', eye: '#6a4630', style: 'short', outfit: '#a68b5b', hat: 'straw', scarf: '#b3412e', wrinkles: true },
  merchant: { skin: '#e8b994', hair: '#2b1d14', eye: '#3a2a22', style: 'bun', outfit: '#7a3e6a', trim: '#e0b04a', earring: true },
  guard: { skin: '#f1c9a5', hair: '#3b2a1e', eye: '#4a6fa8', style: 'short', outfit: '#5a6b7d', trim: '#aab1bd', hat: 'iron', scar: true, plume: true },
  herbalist: { skin: '#e9c4a2', hair: '#1f1a17', eye: '#4a8a4a', style: 'long', outfit: '#5f8a4a', headband: '#e9c46a', scarf: '#d9c28a' },
  hermit: { skin: '#cfa883', hair: '#d8dccc', eye: '#8fb4c8', style: 'none', outfit: '#4f6a4a', beard: 'long', hat: 'hood', hatColor: '#3f5a3a', wrinkles: true },
  builder: { skin: '#d6a47c', hair: '#6b4a2a', eye: '#6a4630', style: 'short', outfit: '#8a6a3a', beard: 'short', headband: '#c9a227', apron: true, broad: true },
  hunter: { skin: '#e2b08a', hair: '#3b2a1e', eye: '#4a6a3a', style: 'long', outfit: '#4f6a3a', hat: 'hood', hatColor: '#3f5a3a', scar: true },
  fisher: { skin: '#d9a77c', hair: '#c9a64a', eye: '#3f6fa8', style: 'short', outfit: '#3d6fb5', hat: 'straw', scarf: '#e0b04a' },
  miner: { skin: '#d6a47c', hair: '#8a3a1a', eye: '#6a4630', style: 'short', outfit: '#7a5a3c', beard: 'short', hat: 'mining', broad: true },
  baker: { skin: '#f0cba8', hair: '#8a5a3a', eye: '#4a6a8a', style: 'bun', outfit: '#e8d8b8', trim: '#d9a05a', apron: true },
  lira: { skin: '#e8b994', hair: '#5a3a22', eye: '#6a4630', style: 'long', outfit: '#9a6a3a', trim: '#e9c46a', scarf: '#c9a227' },
  zeph: { skin: '#cfa883', hair: '#cfd2c4', eye: '#8a8ac8', style: 'none', outfit: '#4a4a6a', beard: 'long', hat: 'hood', hatColor: '#3a3a5a', wrinkles: true },
  valdor: { skin: '#e2b08a', hair: '#2b1d14', eye: '#8a3a3a', style: 'short', outfit: '#6a2a2a', trim: '#c9a227', hat: 'iron', scar: true },
  rook: { skin: '#d9a77c', hair: '#2b1d14', eye: '#4a5a3a', style: 'short', outfit: '#4a5a4a', hat: 'hood', hatColor: '#3a4a3a', scarf: '#c9a64a' },
  veyra: { skin: '#9fcf9a', hair: '#2f5a3a', eye: '#e0c050', style: 'long', outfit: '#2f5a3a', trim: '#8fd08a', hat: 'hood', hatColor: '#24472e', wrinkles: true },
  neris: { skin: '#9fbfa0', hair: '#2a4a3a', eye: '#d0c050', style: 'long', outfit: '#4a6a5a', hat: 'hood', hatColor: '#3a5a4a', scarf: '#8fd0b0' },
  naiya: { skin: '#a8c8d8', hair: '#6a9a8a', eye: '#e0f0f8', style: 'long', outfit: '#3a5a7a', trim: '#8fc0e0', hat: 'hood', hatColor: '#2a4a6a', wrinkles: true },
  hen: { skin: '#f4e4c8', hair: '#d9a05a', eye: '#2b1d14', style: 'none', outfit: '#f0e0b0', hat: 'hood', hatColor: '#d9a05a' },
  frog: { skin: '#7fc07f', hair: '#2a5a2a', eye: '#f0e060', style: 'none', outfit: '#4a8a4a', hat: 'hood', hatColor: '#3a6a3a' },
  skadira: { skin: '#e4eef8', hair: '#f0f4ff', eye: '#7ac0f0', style: 'long', outfit: '#bcd4e8', trim: '#e8f4ff', hat: 'hood', hatColor: '#9ab8d8', wrinkles: true },
  ordun: { skin: '#8a8e96', hair: '#5a5e66', eye: '#f0d060', style: 'none', outfit: '#6a6e76', beard: 'long', broad: true, wrinkles: true },
  kalrath: { skin: '#c8603a', hair: '#e0602a', eye: '#f0d060', style: 'long', outfit: '#8a2a1a', trim: '#e8a050', hat: 'hood', hatColor: '#5a1a10', wrinkles: true, broad: true },
  statue: { skin: '#9a9ea8', hair: '#6a6e76', eye: '#4a4e56', style: 'none', outfit: '#8a8e96', broad: true },
  isolde: { skin: '#f4e4e0', hair: '#e8e4f0', eye: '#8a9ad8', style: 'long', outfit: '#d8d4e8', trim: '#b8a8e8', hat: 'hood', hatColor: '#c8c0e0' },
  nomad: { skin: '#c99a6a', hair: '#3b2a1e', eye: '#3a2a22', style: 'none', outfit: '#c8a870', hat: 'hood', hatColor: '#c8a870', beard: 'short', wrinkles: true, scarf: '#a85a3a' },
};

const W = 72;
const H = 84;

export function portraitSprite(id: string, mood: Mood = 'normal', scale = 4): HTMLCanvasElement {
  const L = LOOKS[id] ?? LOOKS.hero;
  const k = Math.max(1, Math.round(scale));
  const g = new Px(W, H);
  // Big shapes get softer bands, so a face is not cut by one hard diagonal.
  const E = (cx: number, cy: number, rx: number, ry: number, r: Ramp, o: { filter?: (x: number, y: number) => boolean; topOnly?: boolean } = {}) => g.ellipse(cx, cy, rx, ry, r, { hi: 0.72, lo: -0.5, ...o });
  const cx = 36;
  const skin = rampOf(L.skin);
  const hair = rampOf(L.hair);
  const outfit = rampOf(L.outfit);
  const hy = 38; // head centre
  const hrx = 17.5;
  const hry = 20;

  // ── shoulders and chest
  const sw = L.broad ? 33 : 28;
  E(cx, 94, sw, 26, outfit, { filter: (_x, y) => y >= 60 });
  g.fillRect(cx - 12, 62, cx + 12, 64, outfit[2]);
  if (L.trim) {
    const tr = rampOf(L.trim);
    for (let y = 62; y < 84; y++) {
      const t = (y - 62) / 22;
      g.put(cx - 7 - Math.round(t * 5), y, tr[1]);
      g.put(cx + 7 + Math.round(t * 5), y, tr[1]);
    }
  }
  if (L.apron) g.rect(cx - 14, 70, cx + 14, 83, ramp3('#6b4a34', '#4a3424', '#2f2016'));
  if (L.hat === 'iron') {
    E(cx, 66, 22, 7, STEEL, { filter: (_x, y) => y >= 60 && y <= 72 }); // gorget
    g.fillRect(cx - 20, 70, cx + 20, 71, STEEL[2]);
  }
  // neck and collar
  g.rect(cx - 6, 54, cx + 6, 64, [skin[1], skin[2], skin[2]]);
  g.fillRect(cx - 6, 54, cx + 6, 58, skin[2]); // shadow under the chin
  g.fillRect(cx - 4, 62, cx + 4, 64, skin[1]);
  if (L.scarf) {
    const sc = rampOf(L.scarf);
    g.rect(cx - 12, 59, cx + 12, 66, sc);
    g.fillRect(cx - 12, 63, cx + 12, 63, sc[2]);
    g.limb(cx + 6, 66, cx + 10, 78, 5, sc);
  }

  // back hair for long styles, behind the head
  if (L.style === 'long' || L.style === 'bun') {
    if (L.style === 'long') E(cx, 50, 21, 28, hair, { filter: (x, y) => (Math.abs(x - cx) > 12 && y > 36 && y < 76) || y < 40 });
  }
  // ── head
  E(cx - 17, hy + 2, 3.2, 4.2, skin); // ears
  E(cx + 17, hy + 2, 3.2, 4.2, skin);
  g.put(cx - 17, hy + 2, skin[2]);
  g.put(cx + 17, hy + 2, skin[2]);
  E(cx, hy, hrx, hry, skin);

  // ── hair
  const line = (x: number) => hy - 7 + (((x - cx + 40) % 7) === 0 ? 3 : 0) + (((x - cx + 40) % 5) === 0 ? 1 : 0) + Math.round(Math.abs(x - cx) / 6);
  if (L.style !== 'none' && L.hat !== 'iron' && L.hat !== 'mining') {
    E(cx, hy - 4, 19.5, 17, hair, {
      filter: (x, y) => y <= line(x) || Math.abs(x - cx) > 15 && y < hy + 8,
    });
    for (let i = 0; i < 7; i++) g.line(cx - 14 + i * 4.6, hy - 19 + (i % 2), cx - 12 + i * 4.6, hy - 9, hair[0]);
    if (L.style === 'wild') for (const sx of [-14, -7, 0, 7, 14]) g.limb(cx + sx, hy - 17, cx + sx + sx / 5, hy - 25 - Math.abs(sx % 3), 4, hair);
    if (L.style === 'bun') E(cx, hy - 25, 8, 6, hair);
  }
  if (L.style === 'none') E(cx, hy - 2, 19.2, 16, hair, { filter: (x, y) => Math.abs(x - cx) > 14 && y > hy - 6 && y < hy + 12 });

  // ── face
  const ey = hy + 1;
  const mood2 = mood;
  const iris = rampOf(L.eye);
  for (const side of [-1, 1]) {
    const ex = cx + side * 8;
    E(ex, ey, 4.6, 4, ramp3('#ffffff', '#f4efe6', '#c8c0cc'));
    E(ex + side * 0.5, ey + 0.4, 2.8, 3.1, iris);
    g.fillRect(ex, ey, ex + (side > 0 ? 0 : -0), ey + 1, INK);
    g.put(ex - 1, ey - 1, [255, 255, 255]);
    g.put(ex + 1, ey + 1, iris[0]);
    // lids: a dark line along the top, lashes at the outer corner
    g.line(ex - 4, ey - 3, ex + 4, ey - 3, INK);
    g.put(ex + side * 5, ey - 3, INK);
    g.put(ex + side * 5, ey - 4, INK);
    // brows
    const by = ey - 8;
    const slant = mood2 === 'angry' ? 2 : mood2 === 'sad' ? -2 : 0;
    const bc: RGB = L.hat === 'hood' && L.style === 'none' ? hair[1] : hair[2];
    for (let i = -4; i <= 4; i++) g.fillRect(ex + i, by + Math.round((side * -i * slant) / 4) - (mood2 === 'smile' ? 1 : 0), ex + i, by + 1 + Math.round((side * -i * slant) / 4) - (mood2 === 'smile' ? 1 : 0), bc);
    if (L.wrinkles) {
      g.line(ex - 4, ey + 5, ex + 2, ey + 6, skin[2]);
    }
  }
  if (mood2 === 'smile') for (const side of [-1, 1]) g.line(cx + side * 12, ey + 7, cx + side * 10, ey + 11, skin[2]);
  // nose
  g.fillRect(cx, ey + 4, cx, ey + 10, skin[2]);
  g.fillRect(cx - 1, ey + 11, cx + 1, ey + 11, skin[2]);
  g.put(cx - 1, ey + 5, skin[0]);
  // blush
  for (const side of [-1, 1]) E(cx + side * 12, ey + 8, 3, 1.8, ramp3('#f4a89a', '#e88a7e', '#c8665e'));
  // mouth
  const my = hy + 15;
  const lip = ramp3('#d86a62', '#b84a4a', '#7a2a30');
  if (mood2 === 'smile') {
    g.line(cx - 6, my - 1, cx - 3, my + 2, lip[2]);
    g.line(cx - 3, my + 2, cx + 3, my + 2, lip[2]);
    g.line(cx + 3, my + 2, cx + 6, my - 1, lip[2]);
    g.fillRect(cx - 3, my + 1, cx + 3, my + 1, [255, 247, 230]);
  } else if (mood2 === 'angry') {
    g.line(cx - 5, my + 2, cx - 2, my, lip[2]);
    g.line(cx - 2, my, cx + 2, my, lip[2]);
    g.line(cx + 2, my, cx + 5, my + 2, lip[2]);
  } else if (mood2 === 'sad') {
    g.line(cx - 4, my + 1, cx - 1, my - 1, lip[2]);
    g.line(cx - 1, my - 1, cx + 1, my - 1, lip[2]);
    g.line(cx + 1, my - 1, cx + 4, my + 1, lip[2]);
  } else {
    g.fillRect(cx - 4, my, cx + 4, my, lip[1]);
    g.fillRect(cx - 3, my + 1, cx + 3, my + 1, lip[2]);
  }
  if (L.scar) g.line(cx + 6, hy - 8, cx + 12, hy + 8, [190, 110, 100]);
  if (L.earring) {
    g.fillRect(cx - 18, hy + 7, cx - 17, hy + 9, GOLD[1]);
    g.fillRect(cx + 17, hy + 7, cx + 18, hy + 9, GOLD[1]);
  }

  // ── beards
  if (L.beard) {
    const long = L.beard === 'long';
    E(cx, hy + 14, 15.5, long ? 26 : 11, hair, { filter: (x, y) => y >= hy + 9 && !(y < my + 4 && Math.abs(x - cx) < 6 && y > my - 3) && Math.abs(x - cx) < 15 - (y < hy + 14 ? 1 : 0) });
    // moustache over the lip
    E(cx - 5, my - 2, 6, 3, hair);
    E(cx + 5, my - 2, 6, 3, hair);
    if (!long) g.fillRect(cx - 3, my, cx + 3, my + 1, lip[1]);
    else g.fillRect(cx - 2, my, cx + 2, my + 1, lip[2]);
  }

  // ── headwear
  if (L.headband) {
    const hb = rampOf(L.headband);
    g.rect(cx - 19, hy - 13, cx + 19, hy - 9, hb);
    g.fillRect(cx + 19, hy - 12, cx + 24, hy - 7, hb[1]);
    g.fillRect(cx + 19, hy - 7, cx + 22, hy - 3, hb[2]);
  }
  if (L.hat === 'straw') {
    const straw = ramp3('#f3dc9a', '#d9c28a', '#a58a52');
    E(cx, hy - 14, 31, 8, straw);
    E(cx, hy - 20, 16, 12, straw, { topOnly: true });
    g.rect(cx - 16, hy - 19, cx + 16, hy - 15, ramp3('#d9704a', '#a8492c', '#74262a'));
    for (let x = cx - 28; x < cx + 28; x += 4) g.put(x, hy - 14, straw[2]);
  } else if (L.hat === 'hood') {
    const hc = rampOf(L.hatColor ?? '#3d6fb5');
    E(cx, hy - 3, 24, 25, hc, { filter: (x, y) => y < hy - 9 || Math.abs(x - cx) > 15 });
    g.rect(cx - 24, hy + 4, cx - 17, hy + 36, hc);
    g.rect(cx + 17, hy + 4, cx + 24, hy + 36, hc);
    g.fillRect(cx - 17, hy - 11, cx + 17, hy - 10, hc[2]);
  } else if (L.hat === 'iron') {
    E(cx, hy - 3, 21, 20, STEEL, { topOnly: true });
    g.rect(cx - 21, hy - 4, cx + 21, hy - 1, ramp3('#8a96a8', '#6a7690', '#434a6e'));
    g.rect(cx - 3, hy - 3, cx + 3, hy + 10, STEEL);
    g.fillRect(cx - 21, hy - 3, cx - 15, hy + 6, STEEL[1]);
    g.fillRect(cx + 15, hy - 3, cx + 21, hy + 6, STEEL[1]);
    if (L.plume) {
      for (let i = 0; i < 12; i++) g.fillRect(cx - 2 + i, hy - 22 - Math.round(Math.sin(i / 3) * 3), cx + 1 + i, hy - 19 - Math.round(Math.sin(i / 3) * 3), i % 3 ? [200, 60, 50] : [255, 110, 90]);
    }
  } else if (L.hat === 'mining') {
    const mh = ramp3('#ffd75a', '#d9a21f', '#8a5f14');
    E(cx, hy - 3, 21, 19, mh, { topOnly: true });
    g.rect(cx - 22, hy - 4, cx + 22, hy - 1, ramp3('#c08a1a', '#a77a14', '#6a4a0e'));
    E(cx + 8, hy - 16, 5, 5, ramp3('#ffffff', '#fff3b0', '#e0c060'));
    g.fillRect(cx - 12, hy - 8, cx - 11, hy - 8, [255, 255, 255]);
  }
  if (L.hat === 'mining') for (let i = 0; i < 6; i++) g.put(cx - 14 + i * 5, hy + 12 + (i % 2), [90, 70, 60]); // soot
  g.outline();
  void WOOD;
  return g.toSprite(k, 0, 0).canvas;
}
