/**
 * Characters drawn as pixel art (game/pixel.ts), driven by the same Palette as
 * before: build, robe, hat, helmet, props. Facing right; the renderer mirrors
 * it. 1 art pixel = 1 CSS pixel at the default zoom, so a person is ~58 px tall.
 */
import { GOLD, INK, Px, STEEL, WOOD, hexRgb, rampOf, ramp3, type Ramp, type RGB } from './pixel';
import { WALK_FRAMES, type CharPose, type Palette, type Sprite } from './sprites';

const W = 56;
const H = 100;
const CX = 26;
const B = 94; // baseline: the feet

export function pixelCharacter(scale: number, pal: Palette, frame: number, walking: boolean, pose?: CharPose): Sprite {
  const k = Math.max(1, Math.round(scale));
  const g = new Px(W, H);
  const phase = walking ? (frame / WALK_FRAMES) * Math.PI * 2 : 0;
  const sw = Math.sin(phase);
  const lift = walking ? Math.round(Math.abs(Math.cos(phase)) * 1.4) : 0;
  const crouch = pose?.crouch ?? 0;
  const yb = B - lift + crouch;
  const broad = pal.build === 'broad';
  const stooped = pal.build === 'stooped';
  const tw = broad ? 12 : 9;
  const hx = stooped ? 3 : 0;
  const hd = stooped ? 4 : 0;

  const skin = rampOf(pal.skin);
  const hair = rampOf(pal.hair);
  const tunic = rampOf(pal.tunic);
  const pants = rampOf(pal.pants);
  const boots = rampOf(pal.boots);
  const trim = pal.trim ? rampOf(pal.trim) : null;
  const dark = (r: Ramp): RGB => r[2];

  // ── cape behind everything
  if (pal.cape) {
    const cape = rampOf(pal.cape);
    for (let y = yb - 36; y <= yb - 8; y++) {
      const t = (y - (yb - 36)) / 28;
      const x0 = CX - tw - 3 - Math.round(t * 4 + (walking ? sw * 2 * t : 0));
      for (let x = x0; x <= CX - tw + 5; x++) g.put(x, y, x === x0 || y > yb - 11 ? cape[2] : x < x0 + 3 ? cape[1] : cape[0] === cape[1] ? cape[1] : x < x0 + 2 ? cape[0] : cape[1]);
    }
    for (let x = CX - tw - 7; x <= CX - tw + 5; x++) g.put(x, yb - 8, cape[2]);
  }
  // ── sword hilt over the shoulder (the blade is on the back)
  if (pal.sword) {
    g.line(CX - 3, yb - 22, CX - tw - 5, yb - 54, STEEL[1]);
    g.line(CX - 2, yb - 22, CX - tw - 4, yb - 54, STEEL[0]);
    g.fillRect(CX - tw - 9, yb - 57, CX - tw - 3, yb - 56, GOLD[1]);
    g.fillRect(CX - tw - 7, yb - 61, CX - tw - 6, yb - 58, WOOD[1]);
    g.put(CX - tw - 7, yb - 62, GOLD[0]);
  }

  // ── back arm
  const shY = yb - 34 + (stooped ? hd : 0);
  const armLen = 15;
  const aF = pose ? pose.armF : walking ? -sw * 0.55 : 0.04;
  const aB = pose?.armB ?? (walking ? sw * 0.55 : -0.04);
  const handAt = (sx: number, a: number): [number, number] => [sx - Math.sin(a) * armLen, shY + Math.cos(a) * armLen];
  const drawArm = (sx: number, a: number, sleeve: Ramp) => {
    const [hxp, hyp] = handAt(sx, a);
    const mx = sx + (hxp - sx) * 0.72;
    const my = shY + (hyp - shY) * 0.72;
    g.limb(sx, shY, mx, my, 6, sleeve);
    if (trim) g.limb(mx - (hxp - sx) * 0.12, my - (hyp - shY) * 0.12, mx, my, 6, trim);
    g.limb(mx, my, hxp, hyp, 4, skin);
    g.put(hxp, hyp + 1, skin[2]);
  };
  const backSleeve: Ramp = [tunic[1], tunic[2], dark(tunic)];
  drawArm(CX - tw + 1, aB, backSleeve);

  // ── legs (or a robe)
  const stance = pose?.stance ?? 0;
  const hipY = yb - 19;
  const legs: [number, number, boolean][] = [
    [CX - 4 - stance, -sw * 4, true],
    [CX + 4 + stance, sw * 4, false],
  ];
  if (!pal.robe) {
    for (const [lx, sx, back] of legs) {
      const fx = lx + Math.round(sx);
      const up = walking && ((back ? -sw : sw) > 0.5) ? 2 : 0;
      const col: Ramp = back ? [pants[1], pants[2], dark(pants)] : pants;
      g.limb(lx, hipY, fx, B - 5 - up, 6, col);
      // boot: cuff, shaft and a toe
      const bc: Ramp = back ? [boots[1], boots[2], dark(boots)] : boots;
      g.rect(fx - 3, B - 6 - up, fx + 3, B - 1 - up, bc);
      g.fillRect(fx + 3, B - 3 - up, fx + 5, B - 1 - up, bc[1]);
      g.fillRect(fx - 3, B - 6 - up, fx + 3, B - 6 - up, boots[0]);
    }
  }

  // ── torso
  const top = yb - 38 + hd;
  g.rect(CX - tw, top, CX + tw, yb - 17, tunic);
  // round the shoulders: clear the corner pixels
  for (const [x, y] of [[CX - tw, top], [CX + tw, top], [CX - tw, top + 1], [CX + tw, top + 1]] as const) clear(g, x, y);
  // a seam, a collar and a hem
  g.fillRect(CX + tw - 3, top + 3, CX + tw - 3, yb - 19, tunic[2]);
  g.fillRect(CX - 3, top, CX + 3, top + 2, skin[1]);
  g.fillRect(CX - 3, top + 3, CX + 3, top + 3, tunic[2]);
  g.fillRect(CX - tw, yb - 18, CX + tw, yb - 18, tunic[2]);
  if (trim) g.fillRect(CX - tw + 1, yb - 17, CX + tw - 1, yb - 17, trim[1]);
  if (pal.robe) {
    // robe: wider and down to the boots, swaying with the step
    const sway = walking ? Math.round(sw * 2) : 0;
    for (let y = yb - 17; y <= B - 3; y++) {
      const t = (y - (yb - 17)) / (B - 3 - (yb - 17));
      const half = tw + 1 + Math.round(t * 5);
      for (let x = CX - half + Math.round(sway * t); x <= CX + half + Math.round(sway * t); x++) {
        const edge = x === CX - half + Math.round(sway * t);
        const r2 = x >= CX + half + Math.round(sway * t) - 1;
        g.put(x, y, r2 ? tunic[2] : edge ? tunic[0] : tunic[1]);
      }
    }
    g.fillRect(CX - 1, yb - 15, CX, B - 5, tunic[2]);
    if (trim) g.fillRect(CX - tw - 5, B - 4, CX + tw + 7, B - 3, trim[1]);
    g.fillRect(CX - 5, B - 2, CX - 1, B - 1, boots[1]);
    g.fillRect(CX + 2, B - 2, CX + 7, B - 1, boots[1]);
  }
  // belt with a buckle
  const belt = ramp3('#6a4a30', '#3a2a1c', '#241810');
  g.fillRect(CX - tw, yb - 24, CX + tw, yb - 22, belt[1]);
  g.fillRect(CX - tw, yb - 24, CX + tw, yb - 24, belt[0]);
  g.fillRect(CX - 2, yb - 25, CX + 2, yb - 21, GOLD[1]);
  g.fillRect(CX - 1, yb - 24, CX + 1, yb - 22, GOLD[2]);
  if (pal.apron) {
    const ap = ramp3('#6b4a34', '#4a3424', '#2f2016');
    g.rect(CX - tw + 3, yb - 34, CX + tw - 3, yb - 11, ap);
    g.fillRect(CX - 2, yb - 30, CX + 2, yb - 27, ap[2]);
  }
  if (pal.scarf) {
    const sc = rampOf(pal.scarf);
    g.rect(CX - 6, top - 1, CX + 7, top + 3, sc);
    g.limb(CX - 5, top + 3, CX - 9 - (walking ? Math.round(sw * 2) : 0), top + 13, 3, sc);
  }

  // ── front arm over the torso
  drawArm(CX + tw - 1, aF, tunic);
  const [fhx, fhy] = handAt(CX + tw - 1, aF);

  // ── head
  const cxh = CX + 2 + hx;
  const cyh = yb - 48 + hd;
  g.rect(CX - 3 + hx, yb - 42 + hd, CX + 4 + hx, yb - 37 + hd, [skin[1], skin[2], dark(skin)]); // neck
  g.ellipse(cxh, cyh, 11.5, 11, skin);
  g.fillRect(cxh - 12, cyh + 1, cxh - 11, cyh + 4, skin[1]); // ear
  g.put(cxh - 11, cyh + 2, skin[2]);
  const hairlineY = (x: number) => cyh - 4 + ((x - cxh) > 5 ? 1 : 0) + (((x - cxh + 30) % 5) === 0 ? 2 : 0) + ((x - cxh) < -6 ? 6 : 0);
  if (pal.hat !== 'hood' && !pal.helmet) {
    g.ellipse(cxh - 1, cyh - 3, 12.5, 10.5, hair, { filter: (x, y) => y <= hairlineY(x) || x <= cxh - 8 });
    // strands
    for (let i = 0; i < 4; i++) g.line(cxh - 7 + i * 4, cyh - 12 + (i % 2), cxh - 5 + i * 4, cyh - 5, hair[0]);
  }
  // face: eyes with a highlight, brows, nose, mouth, blush
  const ey = cyh + 1;
  for (const ex of [cxh + 1, cxh + 8]) {
    g.fillRect(ex, ey, ex + 1, ey + 3, INK);
    g.put(ex + 1, ey, [255, 247, 230]);
    g.put(ex, ey + 3, [58, 38, 60]);
    g.fillRect(ex - 1, ey - 3, ex + 2, ey - 3, pal.hat === 'hood' || pal.helmet ? skin[2] : hair[2]);
  }
  g.put(cxh + 11, cyh + 5, skin[2]);
  g.fillRect(cxh + 5, cyh + 8, cxh + 7, cyh + 8, [150, 70, 70]);
  g.fillRect(cxh - 1, cyh + 5, cxh, cyh + 6, [230, 140, 125]);
  g.fillRect(cxh + 10, cyh + 5, cxh + 10, cyh + 6, skin[2]);
  if (pal.beard || pal.longBeard) {
    const ext = pal.longBeard ? 15 : 7;
    g.ellipse(cxh + 1, cyh + 9, 10.5, ext, hair, { filter: (x, y) => y >= cyh + 5 && !(y <= cyh + 9 && x > cxh + 3 && x < cxh + 9 && y < cyh + 9) });
    g.fillRect(cxh + 4, cyh + 8, cxh + 8, cyh + 8, [150, 70, 70]);
  }
  if (pal.headband) {
    const hb = rampOf(pal.headband);
    g.rect(cxh - 12, cyh - 8, cxh + 11, cyh - 6, hb);
    g.fillRect(cxh - 15, cyh - 6, cxh - 12, cyh - 3, hb[1]);
  }
  if (pal.hat === 'straw') {
    const straw = ramp3('#f3dc9a', '#d9c28a', '#a58a52');
    g.ellipse(cxh, cyh - 9, 20, 5, straw);
    g.ellipse(cxh, cyh - 13, 10, 8, straw, { topOnly: true });
    g.fillRect(cxh - 10, cyh - 11, cxh + 10, cyh - 9, ramp3('#c0603a', '#a8492c', '#74262a')[1]);
  } else if (pal.hat === 'hood') {
    const hc = rampOf(pal.hatColor ?? '#3d6fb5');
    g.ellipse(cxh - 1, cyh - 1, 14, 13, hc, { filter: (x, y) => y < cyh - 5 || x < cxh - 7 });
    g.rect(cxh - 15, cyh + 4, cxh - 9, cyh + 14, hc);
    g.fillRect(cxh - 13, cyh - 8, cxh + 11, cyh - 7, hc[2]);
  }
  if (pal.helmet) {
    const mine = pal.helmet === 'mining';
    const hm: Ramp = mine ? ramp3('#ffd75a', '#d9a21f', '#8a5f14') : STEEL;
    g.ellipse(cxh, cyh - 2, 13, 12.5, hm, { topOnly: true });
    g.rect(cxh - 14, cyh - 3, cxh + 13, cyh, mine ? ramp3('#c08a1a', '#a77a14', '#6a4a0e') : ramp3('#8a96a8', '#6a7690', '#434a6e'));
    if (mine) {
      g.ellipse(cxh + 9, cyh - 10, 3.5, 3.5, ramp3('#ffffff', '#fff3b0', '#e0c060'));
    } else {
      g.fillRect(cxh + 4, cyh, cxh + 6, cyh + 9, STEEL[1]); // nose guard
      g.limb(cxh - 1, cyh - 14, cxh + 3, cyh - 22, 3, ramp3('#ff8a74', '#c0392b', '#74262a'));
    }
    if (!mine) g.fillRect(cxh - 12, cyh - 1, cxh - 6, cyh + 4, hair[1]);
  }

  // ── things carried
  const prop = pal.prop;
  if (prop === 'hammer') {
    g.line(fhx, fhy, fhx + 12, fhy - 26, WOOD[1]);
    g.line(fhx + 1, fhy, fhx + 13, fhy - 26, WOOD[0]);
    g.rect(fhx + 6, fhy - 36, fhx + 20, fhy - 26, STEEL);
  } else if (prop === 'hoe') {
    g.line(fhx, fhy + 8, fhx + 8, fhy - 46, WOOD[1]);
    g.line(fhx + 1, fhy + 8, fhx + 9, fhy - 46, WOOD[0]);
    g.rect(fhx + 8, fhy - 50, fhx + 20, fhy - 46, STEEL);
  } else if (prop === 'spear') {
    g.line(fhx, fhy + 12, fhx + 4, fhy - 58, WOOD[1]);
    g.line(fhx + 1, fhy + 12, fhx + 5, fhy - 58, WOOD[0]);
    for (let i = 0; i < 9; i++) g.fillRect(fhx + 4 - Math.floor(i / 3), fhy - 59 - i, fhx + 6 + Math.floor(i / 3), fhy - 59 - i, STEEL[i < 3 ? 1 : 0]);
  } else if (prop === 'pickaxe') {
    g.line(fhx, fhy + 2, fhx + 10, fhy - 30, WOOD[1]);
    g.line(fhx + 1, fhy + 2, fhx + 11, fhy - 30, WOOD[0]);
    for (let i = -10; i <= 10; i++) g.fillRect(fhx + 10 + i, fhy - 32 + Math.floor((i * i) / 18), fhx + 10 + i, fhy - 30 + Math.floor((i * i) / 18), i > 6 ? STEEL[2] : STEEL[1]);
  } else if (prop === 'cane') {
    g.line(fhx, fhy + 12, fhx + 1, fhy - 22, WOOD[1]);
    g.line(fhx + 1, fhy + 12, fhx + 2, fhy - 22, WOOD[0]);
    g.line(fhx + 1, fhy - 23, fhx + 6, fhy - 24, WOOD[1]);
    g.line(fhx + 6, fhy - 24, fhx + 7, fhy - 20, WOOD[1]);
  } else if (prop === 'basket') {
    const bk = ramp3('#d9a566', '#b98650', '#7a5230');
    g.ellipse(CX - tw - 4, yb - 13, 8, 7, bk);
    g.fillRect(CX - tw - 11, yb - 16, CX - tw + 3, yb - 16, bk[2]);
    for (const dx of [-8, -4, 0]) g.limb(CX - tw - 4 + dx, yb - 17, CX - tw - 3 + dx, yb - 24, 3, ramp3('#9be08a', '#5fae5a', '#2f7a45'));
  } else if (prop === 'satchel') {
    const lea = ramp3('#b8814a', '#8a5a30', '#4a3020');
    g.line(CX - tw + 1, top + 2, CX + tw - 2, yb - 18, lea[2]);
    g.line(CX - tw + 2, top + 2, CX + tw - 1, yb - 18, lea[1]);
    g.rect(CX + tw - 7, yb - 24, CX + tw + 3, yb - 11, lea);
    g.fillRect(CX + tw - 3, yb - 20, CX + tw - 1, yb - 18, GOLD[1]);
  } else if (pal.staff) {
    g.line(fhx, fhy + 14, fhx + 1, fhy - 40, WOOD[1]);
    g.line(fhx + 1, fhy + 14, fhx + 2, fhy - 40, WOOD[0]);
    g.ellipse(fhx + 2, fhy - 45, 5, 5, ramp3('#fff3b0', '#ffd45a', '#c08a1a'));
  }
  if (pal.shield) {
    const sh = ramp3('#6f8fcf', '#4a5f8a', '#2e3c5a');
    g.ellipse(CX - tw - 4, yb - 27, 8, 12, sh);
    g.ellipse(CX - tw - 4, yb - 27, 3, 3, GOLD);
  }
  g.outline();
  return g.toSprite(k, CX, B);
}

function clear(g: Px, x: number, y: number): void {
  // a transparent pixel: Px has no erase, so rebuild through the internal buffer by overwriting alpha
  (g as unknown as { d: Uint8ClampedArray }).d[(y * g.w + x) * 4 + 3] = 0;
}
