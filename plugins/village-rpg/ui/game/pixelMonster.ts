/**
 * Monsters as pixel art (game/pixel.ts). `m` is the size factor from content
 * (`scale`): bigger monsters are drawn bigger, not just scaled up, so every
 * pixel stays the same size. Frame 0–3 is the idle cycle; `flash` is the
 * wind-up (reddened).
 */
import { GOLD, INK, Px, STEEL, rampOf, ramp3, type Ramp, type RGB } from './pixel';
import type { Sprite } from './sprites';

type Draw = (g: Px, cx: number, base: number, m: number, t: number, flash: boolean) => void;
const hot = (r: Ramp, flash: boolean): Ramp => (flash ? [[255, 214, 190], [226, 92, 70], [120, 36, 50]] : r);
const WHITE: RGB = [255, 247, 230];

function slime(g: Px, cx: number, base: number, m: number, t: number, flash: boolean): void {
  const sq = Math.sin(t) * 0.1;
  const rx = 15 * m * (1 + sq);
  const ry = 12 * m * (1 - sq);
  const body = hot(ramp3('#b8f0c8', '#62cf98', '#2f9a78'), flash);
  g.ellipse(cx, base - ry * 0.5, rx, ry * 1.1, body, { filter: (_x, y) => y <= base });
  // a darker core and a few bubbles
  g.ellipse(cx + 2 * m, base - 4 * m, 6 * m, 3.5 * m, [body[1], body[2], body[2]], { filter: (_x, y) => y <= base });
  for (const [bx, by] of [[-6, -5], [7, -9], [-9, -10]] as const) g.put(cx + bx * m, base + by * m, body[0]);
  // sheen
  g.fillRect(Math.round(cx - 9 * m), Math.round(base - 15 * m), Math.round(cx - 5 * m), Math.round(base - 14 * m), WHITE);
  g.fillRect(Math.round(cx - 9 * m), Math.round(base - 14 * m), Math.round(cx - 8 * m), Math.round(base - 11 * m), WHITE);
  g.put(cx - 3 * m, base - 16 * m, WHITE);
  // eyes and mouth
  for (const ex of [-5, 5]) {
    g.fillRect(Math.round(cx + ex * m - 1), Math.round(base - 11 * m), Math.round(cx + ex * m + 1), Math.round(base - 6 * m), INK);
    g.put(cx + ex * m - 1, base - 11 * m, WHITE);
  }
  g.fillRect(Math.round(cx - 2 * m), Math.round(base - 3.5 * m), Math.round(cx + 2 * m), Math.round(base - 3.5 * m), body[2]);
}

function wolf(g: Px, cx: number, base: number, m: number, t: number, flash: boolean, alpha = false): void {
  const fur = hot(ramp3('#9aa5c0', '#636e90', '#3d4466'), flash);
  const dark: Ramp = [fur[1], fur[2], [30, 34, 56]];
  const s = Math.sin(t);
  const swing = [s * 3, -s * 3, -s * 3, s * 3];
  const legX = [-9, -4, 6, 11];
  // back legs and front legs
  legX.forEach((lx, i) => {
    const back = i === 0 || i === 2;
    g.limb(cx + lx * m, base - 12 * m, cx + lx * m + swing[i] * m, base - 1, Math.max(3, 3.6 * m), back ? dark : fur);
    g.fillRect(Math.round(cx + lx * m + swing[i] * m - 1), base - 1, Math.round(cx + lx * m + swing[i] * m + 2), base, back ? dark[2] : fur[2]);
  });
  // tail: a curve that sways
  g.limb(cx - 14 * m, base - 17 * m, cx - 22 * m, base - 17 * m - 4 * m + s * 2, Math.max(3, 3.4 * m), fur);
  g.limb(cx - 22 * m, base - 21 * m + s * 2, cx - 25 * m, base - 14 * m, Math.max(2, 2.6 * m), dark);
  // body, ruff, belly
  g.ellipse(cx, base - 17 * m, 16 * m, 7.5 * m, fur);
  g.ellipse(cx + 9 * m, base - 18 * m, 8 * m, 8 * m, fur);
  g.ellipse(cx, base - 12 * m, 11 * m, 3 * m, [fur[0], fur[0], fur[1]], { filter: (_x, y) => y > base - 14 * m });
  // head, snout, ears, jaw
  g.ellipse(cx + 17 * m, base - 21 * m, 7 * m, 6 * m, fur);
  g.rect(Math.round(cx + 21 * m), Math.round(base - 20 * m), Math.round(cx + 28 * m), Math.round(base - 16 * m), [fur[0], fur[1], fur[2]]);
  g.fillRect(Math.round(cx + 27 * m), Math.round(base - 20 * m), Math.round(cx + 29 * m), Math.round(base - 19 * m), INK);
  g.limb(cx + 14 * m, base - 24 * m, cx + 13 * m, base - 31 * m, 3.4, fur);
  g.limb(cx + 19 * m, base - 24 * m, cx + 21 * m, base - 30 * m, 3.4, fur);
  g.put(cx + 14 * m, base - 28 * m, [230, 150, 150]);
  g.fillRect(Math.round(cx + 21 * m), Math.round(base - 15 * m), Math.round(cx + 27 * m), Math.round(base - 14 * m), WHITE); // fangs row
  g.fillRect(Math.round(cx + 19 * m), Math.round(base - 23 * m), Math.round(cx + 21 * m), Math.round(base - 22 * m), flash ? [255, 239, 106] : [159, 232, 255]);
  g.put(cx + 20 * m, base - 22 * m, WHITE);
  if (alpha) {
    // a bristling silver mane, a scar, burning eyes
    for (let i = 0; i < 8; i++) {
      const x = cx - 10 * m + i * 3.4 * m;
      g.limb(x, base - 22 * m, x + 1, base - 29 * m - (i % 2) * 2 * m, 3, [[232, 240, 252], [185, 196, 214], [120, 130, 156]]);
    }
    g.line(cx + 17 * m, base - 28 * m, cx + 21 * m, base - 20 * m, [210, 70, 60]);
    g.fillRect(Math.round(cx + 19 * m), Math.round(base - 23 * m), Math.round(cx + 21 * m), Math.round(base - 22 * m), [255, 60, 40]);
  }
}

function bat(g: Px, cx: number, base: number, m: number, t: number, flash: boolean): void {
  const body = hot(ramp3('#6a5a8a', '#3b3050', '#241c36'), flash);
  const wing = hot(ramp3('#8a76b4', '#554575', '#33284a'), flash);
  const flap = Math.sin(t * 2);
  const cy = base - 20 * m;
  for (const sd of [-1, 1]) {
    const tipX = cx + sd * 22 * m;
    const tipY = cy - 4 * m - flap * 9 * m;
    // membrane: lines from the shoulder fan out to the finger tips
    const tips: [number, number][] = [[tipX, tipY], [cx + sd * 18 * m, cy + 4 * m - flap * 4 * m], [cx + sd * 10 * m, cy + 8 * m]];
    for (let seg = 0; seg < tips.length - 1; seg++) {
      for (let j = 0; j <= 12; j++) {
        const px = tips[seg][0] + ((tips[seg + 1][0] - tips[seg][0]) * j) / 12;
        const py = tips[seg][1] + ((tips[seg + 1][1] - tips[seg][1]) * j) / 12;
        g.line(cx + sd * 3 * m, cy - 1, px, py, j % 4 === 0 ? wing[2] : wing[1]);
      }
    }
    g.line(cx + sd * 3 * m, cy - 2, tipX, tipY, wing[0]);
    g.line(cx + sd * 3 * m, cy - 1, tipX, tipY + 1, wing[2]);
    // scalloped hem
    for (let i = 0; i < 4; i++) g.put(tipX - sd * (i * 5 * m), tipY + 6 * m + (i % 2) * 2, wing[2]);
  }
  g.ellipse(cx, cy, 6 * m, 7.5 * m, body);
  g.ellipse(cx, cy - 7 * m, 5 * m, 4.5 * m, body);
  for (const ex of [-1, 1]) {
    g.limb(cx + ex * 3 * m, cy - 10 * m, cx + ex * 5 * m, cy - 16 * m, 3, body); // ears
    g.put(cx + ex * 2 * m, cy - 8 * m, flash ? [255, 239, 106] : [255, 90, 90]);
  }
  g.put(cx - 1, cy - 4 * m, WHITE);
  g.put(cx + 1, cy - 4 * m, WHITE);
}

function skeleton(g: Px, cx: number, base: number, m: number, t: number, flash: boolean, o: { bow?: boolean; knight?: boolean } = {}): void {
  const bone = hot(ramp3('#f6f0dc', '#d8d0b6', '#9a9078'), flash);
  const s = Math.sin(t);
  // legs
  for (const [dx, sw] of [[-3, s], [3, -s]] as const) {
    g.limb(cx + dx * m, base - 17 * m, cx + dx * m + sw * 2, base - 2, 3, bone);
    g.fillRect(Math.round(cx + dx * m + sw * 2 - 1), base - 1, Math.round(cx + dx * m + sw * 2 + 3), base, bone[2]);
  }
  // pelvis, spine, ribs
  g.rect(Math.round(cx - 5 * m), Math.round(base - 19 * m), Math.round(cx + 5 * m), Math.round(base - 16 * m), bone);
  g.fillRect(cx, Math.round(base - 31 * m), cx + 1, Math.round(base - 19 * m), bone[1]);
  for (let i = 0; i < 4; i++) {
    const y = Math.round(base - 30 * m + i * 3 * m);
    g.fillRect(Math.round(cx - (6 - i * 0.6) * m), y, Math.round(cx + (6 - i * 0.6) * m), y, bone[i === 0 ? 0 : 1]);
    g.fillRect(Math.round(cx - (6 - i * 0.6) * m), y + 1, Math.round(cx - (5 - i * 0.6) * m), y + 1, bone[2]);
    g.fillRect(Math.round(cx + (5 - i * 0.6) * m), y + 1, Math.round(cx + (6 - i * 0.6) * m), y + 1, bone[2]);
  }
  // arms (one holds the bow)
  g.limb(cx - 6 * m, base - 30 * m, cx - 9 * m, base - 18 * m + s, 2.4, bone);
  const hx = cx + 12 * m;
  g.limb(cx + 6 * m, base - 30 * m, hx, base - 24 * m, 2.4, bone);
  if (o.bow) {
    for (let a = -1.2; a <= 1.2; a += 0.12) g.put(hx + 3 + Math.cos(a) * 9 * m * 0.6, base - 25 * m + Math.sin(a) * 11 * m, [138, 106, 58]);
    g.line(hx + 3 + Math.cos(-1.2) * 9 * m * 0.6, base - 25 * m + Math.sin(-1.2) * 11 * m, hx + 3 + Math.cos(1.2) * 9 * m * 0.6, base - 25 * m + Math.sin(1.2) * 11 * m, [230, 230, 220]);
  }
  // skull
  g.ellipse(cx, base - 38 * m, 7.5 * m, 7 * m, bone);
  g.rect(Math.round(cx - 4 * m), Math.round(base - 33 * m), Math.round(cx + 4 * m), Math.round(base - 31 * m), bone);
  for (const ex of [-3, 3]) g.fillRect(Math.round(cx + ex * m - 1), Math.round(base - 40 * m), Math.round(cx + ex * m + 1), Math.round(base - 37 * m), INK);
  g.put(cx, base - 36 * m, INK);
  for (let i = -3; i <= 3; i += 2) g.put(cx + i * m, base - 32 * m, INK);
  if (flash) for (const ex of [-3, 3]) g.put(cx + ex * m, base - 39 * m, [255, 239, 106]);
  if (o.knight) {
    const steel = hot(STEEL, flash);
    g.ellipse(cx, base - 40 * m, 8.6 * m, 8 * m, steel, { topOnly: true });
    g.rect(Math.round(cx - 9 * m), Math.round(base - 41 * m), Math.round(cx + 9 * m), Math.round(base - 39 * m), [[138, 150, 168], [106, 118, 144], [67, 74, 110]]);
    g.fillRect(cx, Math.round(base - 40 * m), cx + 1, Math.round(base - 35 * m), steel[1]);
    g.limb(cx - 1, base - 46 * m, cx + 5 * m, base - 54 * m, 3, [[255, 138, 116], [192, 57, 43], [116, 38, 42]]);
    g.ellipse(cx - 7 * m, base - 30 * m, 5 * m, 3.5 * m, steel);
    g.ellipse(cx + 7 * m, base - 30 * m, 5 * m, 3.5 * m, steel);
    const sh = hot(ramp3('#6f8fcf', '#3f5f9a', '#2a3e6a'), flash);
    g.rect(Math.round(cx - 17 * m), Math.round(base - 30 * m), Math.round(cx - 7 * m), Math.round(base - 14 * m), sh);
    g.fillRect(Math.round(cx - 13 * m), Math.round(base - 27 * m), Math.round(cx - 11 * m), Math.round(base - 17 * m), GOLD[1]);
    g.fillRect(Math.round(cx - 16 * m), Math.round(base - 23 * m), Math.round(cx - 8 * m), Math.round(base - 22 * m), GOLD[1]);
    g.line(hx, base - 24 * m, hx + 4 * m, base - 52 * m, STEEL[0]);
    g.line(hx + 1, base - 24 * m, hx + 4 * m + 1, base - 52 * m, STEEL[1]);
    g.fillRect(Math.round(hx - 3), Math.round(base - 25 * m), Math.round(hx + 4), Math.round(base - 24 * m), GOLD[1]);
  }
}

function golem(g: Px, cx: number, base: number, m: number, t: number, flash: boolean, titan = false): void {
  const rock = hot(ramp3('#a7a9b2', '#7d7f86', '#55575e'), flash);
  const dark: Ramp = [rock[1], rock[2], [40, 42, 52]];
  const sway = Math.round(Math.sin(t) * 1.2);
  g.rect(Math.round(cx - 11 * m), Math.round(base - 20 * m), Math.round(cx - 3 * m), base - 1, dark);
  g.rect(Math.round(cx + 3 * m), Math.round(base - 20 * m), Math.round(cx + 11 * m), base - 1, dark);
  g.rect(Math.round(cx - 15 * m), Math.round(base - 46 * m + sway), Math.round(cx + 15 * m), Math.round(base - 18 * m), rock);
  for (const sd of [-1, 1]) {
    g.rect(Math.round(cx + sd * 20 * m - 5 * m), Math.round(base - 42 * m + sway), Math.round(cx + sd * 20 * m + 5 * m), Math.round(base - 14 * m), dark);
    g.rect(Math.round(cx + sd * 20 * m - 6 * m), Math.round(base - 16 * m), Math.round(cx + sd * 20 * m + 6 * m), Math.round(base - 6 * m), rock);
  }
  g.rect(Math.round(cx - 8 * m), Math.round(base - 58 * m + sway), Math.round(cx + 8 * m), Math.round(base - 46 * m + sway), rock);
  const eye: RGB = flash ? [255, 239, 106] : titan ? [127, 227, 255] : [255, 179, 71];
  g.fillRect(Math.round(cx - 5 * m), Math.round(base - 54 * m + sway), Math.round(cx - 3 * m), Math.round(base - 52 * m + sway), eye);
  g.fillRect(Math.round(cx + 3 * m), Math.round(base - 54 * m + sway), Math.round(cx + 5 * m), Math.round(base - 52 * m + sway), eye);
  // cracks and chips
  g.line(cx - 10 * m, base - 40 * m, cx - 6 * m, base - 30 * m, rock[2]);
  g.line(cx - 6 * m, base - 30 * m, cx - 9 * m, base - 22 * m, rock[2]);
  g.line(cx + 8 * m, base - 44 * m, cx + 11 * m, base - 34 * m, rock[2]);
  g.fillRect(Math.round(cx - 12 * m), Math.round(base - 44 * m + sway), Math.round(cx - 8 * m), Math.round(base - 43 * m + sway), rock[0]);
  g.fillRect(Math.round(cx - 2 * m), Math.round(base - 32 * m), Math.round(cx + 2 * m), Math.round(base - 31 * m), rock[2]);
  // moss
  for (const [x, y] of [[-13, -44], [9, -45], [-21, -16], [20, -16], [-8, -3]] as const) g.fillRect(Math.round(cx + x * m), Math.round(base + y * m), Math.round(cx + x * m + 4), Math.round(base + y * m + 1), [90, 150, 70]);
  if (titan) {
    const crys = flash ? ramp3('#ffd0c0', '#ff8a74', '#aa4a40') : ramp3('#d4f6ff', '#7fe3ff', '#3a8aa8');
    for (const [x, h] of [[-19, 13], [-13, 18], [14, 17], [20, 12]] as const) {
      g.limb(cx + x * m, base - 43 * m, cx + x * m + (x < 0 ? -1 : 1), base - (43 + h) * m, Math.max(3, 4 * m * 0.7), crys);
    }
    const glow = 0.5 + Math.sin(t) * 0.5;
    const rune: RGB = glow > 0.5 ? [160, 240, 255] : [90, 190, 230];
    g.line(cx - 7 * m, base - 38 * m, cx, base - 42 * m, rune);
    g.line(cx, base - 42 * m, cx + 7 * m, base - 38 * m, rune);
    g.line(cx, base - 42 * m, cx, base - 28 * m, rune);
    g.line(cx - 5 * m, base - 33 * m, cx + 5 * m, base - 33 * m, rune);
  }
}

function wraith(g: Px, cx: number, base: number, m: number, t: number, flash: boolean): void {
  const cloak = hot(ramp3('#c9d6f0', '#8a9ac4', '#4e5a86'), flash);
  const bob = Math.round(Math.sin(t) * 2);
  const top = base - 46 * m + bob;
  for (let y = Math.round(top); y <= base - 3; y++) {
    const tt = (y - top) / (base - 3 - top);
    const half = Math.max(1, Math.round((7 + Math.sin(Math.min(1, tt * 1.4) * Math.PI * 0.62) * 7) * m * (0.45 + Math.min(1, tt / 0.18) * 0.55)));
    for (let x = cx - half; x <= cx + half; x++) {
      // the lower robe dissolves: a coarse dither that thins toward the hem
      if (tt > 0.62 && ((x + y) % 2 === 0 || (x * 3 + y) % 5 < Math.round((tt - 0.62) * 12))) continue;
      g.put(x, y, x < cx - half + 2 ? cloak[0] : x > cx + half - 3 ? cloak[2] : tt < 0.3 ? cloak[0] : cloak[1]);
    }
  }
  // hood opening and eyes
  g.ellipse(cx, top + 10 * m, 5 * m, 6 * m, [[20, 22, 44], [16, 18, 36], [10, 12, 26]]);
  const eye: RGB = flash ? [255, 140, 120] : [140, 220, 255];
  g.fillRect(Math.round(cx - 3 * m), Math.round(top + 9 * m), Math.round(cx - 2 * m), Math.round(top + 11 * m), eye);
  g.fillRect(Math.round(cx + 2 * m), Math.round(top + 9 * m), Math.round(cx + 3 * m), Math.round(top + 11 * m), eye);
  // reaching wisps
  for (const sd of [-1, 1]) g.limb(cx + sd * 8 * m, top + 20 * m, cx + sd * 14 * m, top + 28 * m + bob, 3, [cloak[0], cloak[1], cloak[2]]);
}

function emberEater(g: Px, cx: number, base: number, m: number, t: number, flash: boolean, lord = false): void {
  const body = flash ? ramp3('#7a2a22', '#4a1a14', '#2a0e0c') : ramp3('#3a2e34', '#221a1e', '#120e12');
  const pulse = 0.5 + Math.sin(t) * 0.5;
  g.ellipse(cx, base - 36 * m, 27 * m, 38 * m, body, { filter: (_x, y) => y <= base - 1 });
  g.ellipse(cx, base - 70 * m, 12 * m, 10 * m, body); // the head
  g.ellipse(cx, base - 70 * m, 8 * m, 6 * m, [[44, 34, 40], [30, 22, 28], [18, 12, 18]]); // face in shadow
  for (const sd of [-1, 1]) {
    g.limb(cx + sd * 25 * m, base - 56 * m, cx + sd * 36 * m, base - 40 * m, 8 * m * 0.6 + 2, body);
    g.limb(cx + sd * 36 * m, base - 40 * m, cx + sd * 34 * m, base - 14 * m, 8 * m * 0.6 + 2, body);
    g.ellipse(cx + sd * 34 * m, base - 12 * m, 5 * m, 4 * m, body);
  }
  // furnace core
  const core = ramp3('#fff3b0', '#ff9b3a', '#c8401a');
  g.ellipse(cx, base - 44 * m, (13 + pulse * 2) * m, (13 + pulse * 2) * m, core, { hi: 0.2, lo: -0.4 });
  g.ellipse(cx, base - 44 * m, 6 * m, 6 * m, [[255, 255, 230], [255, 240, 170], [255, 210, 110]], { hi: 0.2, lo: -0.9 });
  const eye: RGB = flash ? [255, 241, 160] : [255, 155, 74];
  g.fillRect(Math.round(cx - 9 * m), Math.round(base - 74 * m), Math.round(cx - 5 * m), Math.round(base - 72 * m), eye);
  g.fillRect(Math.round(cx + 5 * m), Math.round(base - 74 * m), Math.round(cx + 9 * m), Math.round(base - 72 * m), eye);
  for (let i = 0; i < 6; i++) g.put(cx - 14 * m + i * 5 * m, base - 20 * m - (i % 2) * 6 * m, [200, 80, 40]); // embers on the skin
  if (lord) {
    const horn = flash ? ramp3('#fff1a0', '#ffd45a', '#c08a1a') : ramp3('#f0e8d8', '#d9d0c0', '#8a8070');
    for (const sd of [-1, 1]) {
      g.limb(cx + sd * 10 * m, base - 76 * m, cx + sd * 22 * m, base - 82 * m, 5, horn);
      g.limb(cx + sd * 22 * m, base - 82 * m, cx + sd * 24 * m, base - 98 * m, 4, horn);
      g.limb(cx + sd * 24 * m, base - 98 * m, cx + sd * 20 * m, base - 104 * m, 2.4, horn);
    }
    for (let i = 0; i < 5; i++) {
      const h = (11 + Math.sin(t * 2 + i * 1.7) * 4 + (i === 2 ? 6 : 0)) * m;
      const x = cx - 12 * m + i * 6 * m;
      g.limb(x, base - 78 * m, x, base - 78 * m - h, 3, [[255, 235, 150], [255, 160, 50], [210, 70, 30]]);
    }
    const crack: RGB = pulse > 0.5 ? [255, 190, 90] : [255, 140, 50];
    g.line(cx - 14 * m, base - 66 * m, cx - 18 * m, base - 52 * m, crack);
    g.line(cx - 18 * m, base - 52 * m, cx - 14 * m, base - 36 * m, crack);
    g.line(cx + 14 * m, base - 64 * m, cx + 19 * m, base - 50 * m, crack);
    g.line(cx + 19 * m, base - 50 * m, cx + 15 * m, base - 32 * m, crack);
  }
}

const KINDS: Record<string, { w: number; h: number; draw: Draw }> = {
  slime: { w: 40, h: 30, draw: slime },
  wolf: { w: 62, h: 44, draw: (g, cx, b, m, t, f) => wolf(g, cx, b, m, t, f) },
  alpha_wolf: { w: 62, h: 52, draw: (g, cx, b, m, t, f) => wolf(g, cx, b, m, t, f, true) },
  bat: { w: 54, h: 46, draw: bat },
  skeleton: { w: 44, h: 64, draw: (g, cx, b, m, t, f) => skeleton(g, cx, b, m, t, f, { bow: true }) },
  skeleton_nobow: { w: 44, h: 64, draw: (g, cx, b, m, t, f) => skeleton(g, cx, b, m, t, f) },
  knight: { w: 56, h: 70, draw: (g, cx, b, m, t, f) => skeleton(g, cx, b, m, t, f, { knight: true }) },
  golem: { w: 72, h: 66, draw: (g, cx, b, m, t, f) => golem(g, cx, b, m, t, f) },
  titan: { w: 78, h: 90, draw: (g, cx, b, m, t, f) => golem(g, cx, b, m, t, f, true) },
  wraith: { w: 44, h: 54, draw: wraith },
  ember_eater: { w: 92, h: 94, draw: (g, cx, b, m, t, f) => emberEater(g, cx, b, m, t, f) },
  cinder_lord: { w: 100, h: 118, draw: (g, cx, b, m, t, f) => emberEater(g, cx, b, m, t, f, true) },
};

export const hasPixelMonster = (kind: string): boolean => kind in KINDS;

export function pixelMonster(scale: number, kind: string, frame: number, flash: boolean, m = 1): Sprite {
  const spec = KINDS[kind];
  const k = Math.max(1, Math.round(scale));
  const W = Math.ceil(spec.w * m);
  const H = Math.ceil(spec.h * m);
  const cx = Math.floor(W / 2);
  const base = H - 3;
  const body = new Px(W, H);
  spec.draw(body, cx, base, m, (frame / 4) * Math.PI * 2, flash);
  body.outline();
  void ramp3;
  void rampOf;
  return body.toSprite(k, cx, base);
}
