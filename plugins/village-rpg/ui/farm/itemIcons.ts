/**
 * Drawn icons for items, one 32×32 picture each, replacing the emoji so that
 * what you see is what the item is (a wolf pelt looks like a pelt, an iron
 * sword like an iron sword). Templates take a few colours; the cache keeps
 * each as a data URL, drawn once.
 */
type Ctx = CanvasRenderingContext2D;
const OUT = 'rgba(20,14,10,0.85)';

function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

const path = (ctx: Ctx, pts: [number, number][], fill?: string, stroke = OUT, lw = 1.4) => {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.stroke();
};
const ell = (ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string, stroke = OUT, rot = 0) => {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
};
const shine = (ctx: Ctx, x: number, y: number, rx: number, ry: number) => ell(ctx, x, y, rx, ry, 'rgba(255,255,255,0.45)', '', -0.4);

const bowl = (ctx: Ctx, content: string, topping?: (c: Ctx) => void) => {
  ell(ctx, 16, 14, 11, 5, shade(content, 0.8));
  ell(ctx, 16, 13, 9.5, 4, content, '');
  topping?.(ctx);
  path(ctx, [[5, 15], [27, 15], [24, 25], [8, 25]], '#d9d2c0');
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(8, 21, 16, 3);
  shine(ctx, 11, 18, 2, 1.2);
};

function sword(ctx: Ctx, blade: string, guard = '#c9a227', grip = '#5a3f28', length = 22) {
  ctx.save();
  ctx.translate(16, 16);
  ctx.rotate(-Math.PI / 4);
  path(ctx, [[-2.2, 6], [2.2, 6], [2.2, 6 - length], [0, 6 - length - 4], [-2.2, 6 - length]], blade);
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(-0.6, 6 - length, 1.2, length - 2);
  path(ctx, [[-6, 6], [6, 6], [6, 8.5], [-6, 8.5]], guard);
  path(ctx, [[-1.8, 8.5], [1.8, 8.5], [1.8, 14], [-1.8, 14]], grip);
  ell(ctx, 0, 15, 2.4, 2.4, guard);
  ctx.restore();
}

function armor(ctx: Ctx, body: string, trim: string) {
  path(ctx, [[10, 5], [14, 7], [18, 7], [22, 5], [28, 9], [24, 14], [23, 12], [23, 27], [9, 27], [9, 12], [8, 14], [4, 9]], body);
  path(ctx, [[14, 7], [18, 7], [16, 11]], shade(body, 0.6), shade(body, 0.5), 1);
  ctx.fillStyle = trim;
  ctx.fillRect(9, 22, 14, 2.4);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(11, 12, 2, 9);
}

function charm(ctx: Ctx, gem: string, cord = '#7a5c2a') {
  ctx.strokeStyle = cord;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(16, 11, 8, Math.PI * 0.15, Math.PI * 0.85, true);
  ctx.moveTo(8.2, 13);
  ctx.quadraticCurveTo(8, 4, 16, 3);
  ctx.quadraticCurveTo(24, 4, 23.8, 13);
  ctx.stroke();
  path(ctx, [[16, 13], [22, 19], [16, 28], [10, 19]], gem);
  path(ctx, [[16, 13], [22, 19], [16, 19]], 'rgba(255,255,255,0.35)', 'rgba(0,0,0,0)', 0);
}

function fish(ctx: Ctx, body: string, belly: string, fin: string) {
  ctx.beginPath();
  ctx.moveTo(26, 16);
  ctx.lineTo(31, 9);
  ctx.lineTo(31, 23);
  ctx.closePath();
  ctx.fillStyle = fin;
  ctx.fill();
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ell(ctx, 15, 16, 12, 7, body);
  ell(ctx, 15, 19, 10, 3.2, belly, '');
  path(ctx, [[11, 10], [17, 5], [20, 10]], fin);
  ell(ctx, 7.5, 14.5, 1.6, 1.6, '#fff', OUT);
  ctx.fillStyle = '#111';
  ctx.fillRect(7, 14, 1.4, 1.4);
}

const TEMPLATES: Record<string, (c: Ctx) => void> = {
  'res:log': (c) => {
    path(c, [[3, 11], [26, 11], [26, 24], [3, 24]], '#8a5a30');
    ell(c, 26, 17.5, 4.5, 6.5, '#d7b07a');
    ell(c, 26, 17.5, 2.6, 4, '#c19558', '#8a5a30');
    c.strokeStyle = 'rgba(0,0,0,0.25)';
    c.lineWidth = 1;
    for (const y of [14, 17.5, 21]) {
      c.beginPath();
      c.moveTo(5, y);
      c.lineTo(22, y);
      c.stroke();
    }
  },
  'res:stone': (c) => {
    ell(c, 11, 20, 8, 6, '#8d8b86');
    ell(c, 21, 19, 8, 7, '#a3a19a');
    ell(c, 16, 14, 7, 5, '#b9b6ad');
    shine(c, 13, 12, 3, 1.6);
  },
  'mat:plank': (c) => {
    for (let i = 0; i < 3; i++) path(c, [[4, 7 + i * 7.5], [28, 7 + i * 7.5], [28, 13 + i * 7.5], [4, 13 + i * 7.5]], i % 2 ? '#b98650' : '#a87740');
    c.strokeStyle = 'rgba(60,35,15,0.4)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(8, 10); c.lineTo(20, 10); c.moveTo(12, 17.5); c.lineTo(24, 17.5);
    c.stroke();
  },
  'mat:fence': (c) => {
    for (const x of [6, 16, 26]) path(c, [[x - 2, 7], [x + 2, 7], [x + 2, 28], [x - 2, 28]], '#9a6a3a');
    path(c, [[3, 11], [29, 11], [29, 15], [3, 15]], '#b98650');
    path(c, [[3, 19], [29, 19], [29, 23], [3, 23]], '#b98650');
  },
  'mat:iron_bar': (c) => {
    path(c, [[4, 20], [22, 20], [28, 14], [10, 14]], '#c4c9d1');
    path(c, [[4, 20], [22, 20], [22, 26], [4, 26]], '#8a919c');
    path(c, [[22, 20], [28, 14], [28, 20], [22, 26]], '#6f7681');
    c.fillStyle = 'rgba(255,255,255,0.5)';
    c.fillRect(8, 15.5, 12, 1.4);
  },
  'res:iron_ore': (c) => {
    ell(c, 13, 19, 9, 7, '#4c4a4f');
    ell(c, 21, 18, 7, 6, '#625f66');
    c.fillStyle = '#d0803f';
    for (const [x, y] of [[9, 17], [14, 21], [20, 15], [22, 20], [17, 18]]) c.fillRect(x, y, 3, 2.2);
  },
  'res:herb': (c) => {
    c.strokeStyle = '#2f6e3a';
    c.lineWidth = 1.6;
    for (const x of [10, 16, 22]) { c.beginPath(); c.moveTo(16, 28); c.quadraticCurveTo(x, 18, x, 8 + Math.abs(x - 16) / 2); c.stroke(); }
    for (const [x, y, r] of [[10, 9, 5], [16, 6, 5.5], [22, 10, 5]] as const) ell(c, x, y, r, r * 0.65, '#4aa35a', OUT, x < 16 ? -0.6 : x > 16 ? 0.6 : 0);
    ell(c, 16, 22, 2.6, 2.6, '#e9f5c9');
  },
  'res:slime_gel': (c) => {
    path(c, [[6, 24], [8, 14], [16, 7], [24, 14], [26, 24]], '#7fdca0');
    ell(c, 16, 24, 10, 3.4, '#3f9d6a');
    ell(c, 12, 17, 2.4, 3.2, '#10301f', '');
    ell(c, 20, 17, 2.4, 3.2, '#10301f', '');
    shine(c, 12, 12, 3.6, 2);
  },
  'res:wolf_pelt': (c) => {
    path(c, [[6, 8], [26, 8], [29, 14], [25, 18], [28, 25], [20, 23], [16, 28], [12, 23], [4, 25], [7, 18], [3, 14]], '#5a606e');
    c.fillStyle = 'rgba(255,255,255,0.18)';
    for (const [x, y] of [[10, 12], [18, 11], [14, 17], [21, 17], [16, 22]]) c.fillRect(x, y, 4, 1.4);
  },
  'res:wolf_fang': (c) => {
    path(c, [[8, 6], [20, 6], [24, 8], [14, 28]], '#f2efe6');
    path(c, [[8, 6], [20, 6], [18, 9], [11, 9]], '#c9a96a');
    c.fillStyle = 'rgba(255,255,255,0.7)';
    c.fillRect(13, 10, 1.6, 9);
  },
  'res:bone': (c) => {
    c.save(); c.translate(16, 16); c.rotate(-Math.PI / 4);
    path(c, [[-2, -9], [2, -9], [2, 9], [-2, 9]], '#efe9d8');
    ell(c, -3, -10, 3, 3, '#efe9d8', '#a89a78'); ell(c, 3, -10, 3, 3, '#efe9d8', '#a89a78');
    ell(c, -3, 10, 3, 3, '#efe9d8', '#a89a78'); ell(c, 3, 10, 3, 3, '#efe9d8', '#a89a78');
    c.restore();
  },
  'res:shadow_essence': (c) => {
    ell(c, 16, 17, 10, 10, '#35205a');
    ell(c, 16, 17, 7, 7, '#5b3aa6', '');
    c.strokeStyle = '#c3a8ff';
    c.lineWidth = 1.6;
    c.beginPath(); c.arc(16, 17, 4, 0.5, 4.8); c.stroke();
    ell(c, 12, 11, 2.6, 1.6, 'rgba(255,255,255,0.5)', '', -0.5);
  },
  'res:ember_core': (c) => {
    const g = c.createRadialGradient(16, 17, 2, 16, 17, 12);
    g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#ff8a3c'); g.addColorStop(1, '#a3260f');
    c.fillStyle = g;
    path(c, [[16, 3], [27, 13], [23, 27], [9, 27], [5, 13]], '#d6451a');
    ell(c, 16, 17, 7, 7, '#ffd27a', '');
    ell(c, 16, 17, 3.4, 3.4, '#fff7d6', '');
  },
  'farm:fertilizer': (c) => {
    path(c, [[7, 8], [25, 8], [27, 27], [5, 27]], '#a8895a');
    path(c, [[7, 8], [25, 8], [24, 12], [8, 12]], '#6f5a38');
    ell(c, 16, 19, 5, 5, '#5aa35a', '');
    c.fillStyle = '#e9f5c9';
    c.fillRect(14, 16, 4, 6);
  },
  'tool:hoe': (c) => {
    c.save(); c.translate(16, 16); c.rotate(-0.7);
    path(c, [[-1.4, -14], [1.4, -14], [1.4, 14], [-1.4, 14]], '#9a6a3a');
    path(c, [[-1.4, -14], [10, -14], [10, -9], [1.4, -10]], '#aeb4bd');
    c.restore();
  },
  'tool:can': (c) => {
    path(c, [[7, 12], [21, 12], [22, 26], [6, 26]], '#6fa0c8');
    path(c, [[21, 16], [30, 9], [31, 12], [22, 21]], '#6fa0c8');
    c.strokeStyle = '#3f6f98'; c.lineWidth = 2;
    c.beginPath(); c.arc(12, 10, 5, Math.PI, 0); c.stroke();
    shine(c, 10, 17, 2, 3.4);
  },
  'tool:axe': (c) => {
    c.save(); c.translate(16, 16); c.rotate(-0.6);
    path(c, [[-1.4, -14], [1.4, -14], [1.4, 14], [-1.4, 14]], '#9a6a3a');
    path(c, [[1.4, -13], [10, -16], [11, -4], [1.4, -6]], '#aeb4bd');
    c.restore();
  },
  'tool:pick': (c) => {
    c.save(); c.translate(16, 17); c.rotate(-0.6);
    path(c, [[-1.4, -12], [1.4, -12], [1.4, 14], [-1.4, 14]], '#9a6a3a');
    c.strokeStyle = OUT; c.fillStyle = '#aeb4bd'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(-13, -8); c.quadraticCurveTo(0, -17, 13, -8); c.lineTo(11, -6); c.quadraticCurveTo(0, -12, -11, -6); c.closePath(); c.fill(); c.stroke();
    c.restore();
  },
  'animal:egg': (c) => { ell(c, 16, 17, 8, 10, '#f6efe1'); shine(c, 13, 12, 2.4, 3.6); },
  'animal:milk': (c) => {
    path(c, [[10, 10], [22, 10], [23, 27], [9, 27]], '#f4f6f8');
    path(c, [[12, 5], [20, 5], [22, 10], [10, 10]], '#c8d4e0');
    c.fillStyle = '#7ab0e0'; c.fillRect(10, 16, 13, 6);
    shine(c, 12, 14, 1.4, 5);
  },
  'food:bread': (c) => {
    ell(c, 16, 19, 12, 8, '#c58a45');
    ell(c, 16, 17, 10, 6, '#dba15a', '');
    c.strokeStyle = '#a56a2c'; c.lineWidth = 1.6;
    for (const x of [10, 16, 22]) { c.beginPath(); c.moveTo(x - 2, 14); c.lineTo(x + 1, 20); c.stroke(); }
  },
  'food:turnip_stew': (c) => bowl(c, '#d98a3a', (g) => { ell(g, 12, 13, 2.4, 1.6, '#f3ece0', ''); ell(g, 19, 12, 2.4, 1.6, '#f3ece0', ''); }),
  'food:tomato_soup': (c) => bowl(c, '#d9402f', (g) => ell(g, 16, 12.5, 2.4, 1.2, '#4aa35a', '')),
  'food:pumpkin_pie': (c) => {
    path(c, [[3, 20], [29, 20], [26, 27], [6, 27]], '#c58a45');
    ell(c, 16, 19, 13, 6, '#e08a2a');
    ell(c, 16, 18, 10, 4, '#f0a844', '');
    c.fillStyle = '#c58a45'; for (const x of [6, 11, 16, 21, 26]) c.fillRect(x - 1, 22, 2, 3);
  },
  'food:grilled_fish': (c) => {
    c.strokeStyle = '#9a6a3a'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(3, 27); c.lineTo(29, 5); c.stroke();
    c.save(); c.translate(16, 16); c.rotate(-0.7); c.scale(0.8, 0.8); c.translate(-16, -16);
    fish(c, '#b9733a', '#e0a860', '#9a5a2a'); c.restore();
  },
  'food:fish_soup': (c) => bowl(c, '#d9a24f', (g) => { ell(g, 14, 12.5, 4, 1.4, '#e8c9a0', ''); ell(g, 21, 13, 2, 1.2, '#d9402f', ''); }),
  'food:omelette': (c) => { ell(c, 16, 18, 13, 8, '#c9c3b6'); ell(c, 16, 17, 11, 6.2, '#f4d35e'); ell(c, 14, 15.5, 4, 1.6, '#f9e79a', ''); },
  'food:milk_pudding': (c) => {
    path(c, [[8, 12], [24, 12], [26, 26], [6, 26]], '#f7e9c6');
    ell(c, 16, 12, 8, 3.2, '#f7e9c6'); ell(c, 16, 11, 6, 2, '#8a5a30', '');
    ell(c, 21, 8.5, 2.4, 2.4, '#d9402f');
  },
  'food:herb_tea': (c) => {
    path(c, [[6, 12], [22, 12], [20, 25], [8, 25]], '#e9e3d4');
    ell(c, 14, 12, 8, 2.6, '#6aa84f');
    c.strokeStyle = OUT; c.lineWidth = 1.6; c.beginPath(); c.arc(23, 17, 4, -1.2, 1.4); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.moveTo(11, 8); c.quadraticCurveTo(9, 5, 12, 3); c.stroke();
  },
  'food:heal_potion': (c) => {
    path(c, [[13, 4], [19, 4], [19, 11], [24, 20], [22, 27], [10, 27], [8, 20], [13, 11]], 'rgba(230,240,245,0.9)');
    path(c, [[9.5, 19], [22.5, 19], [22, 26], [10, 26]], '#e04b5a', '#e04b5a', 0.5);
    path(c, [[12, 3], [20, 3], [20, 6], [12, 6]], '#a8895a');
    shine(c, 12, 20, 1.2, 4);
  },
  'gear:wood_sword': (c) => sword(c, '#b98650', '#7a5230', '#4a2f1b', 20),
  'gear:hunter_spear': (c) => {
    c.save(); c.translate(16, 16); c.rotate(-Math.PI / 4);
    path(c, [[-1.2, -10], [1.2, -10], [1.2, 15], [-1.2, 15]], '#8a5a30');
    path(c, [[0, -17], [3.6, -9], [0, -10], [-3.6, -9]], '#c4c9d1');
    c.restore();
  },
  'gear:war_hammer': (c) => {
    c.save(); c.translate(16, 16); c.rotate(-Math.PI / 4);
    path(c, [[-1.3, -8], [1.3, -8], [1.3, 16], [-1.3, 16]], '#8a5a30');
    path(c, [[-7, -14], [7, -14], [7, -4], [-7, -4]], '#9aa3ad');
    path(c, [[-7, -14], [7, -14], [7, -11], [-7, -11]], '#c4c9d1');
    c.restore();
  },
  'gear:serrated_blade': (c) => {
    sword(c, '#d9dee6', '#9a6a3a', '#4a2f1b', 22);
    for (const [x, y] of [[20, 9], [18, 12], [16, 15]]) path(c, [[x, y], [x + 2.6, y + 0.6], [x + 0.6, y + 2.6]], '#aab1bd');
  },
  'gear:iron_sword': (c) => sword(c, '#cfd4dc', '#8a919c'),
  'gear:moon_blade': (c) => { sword(c, '#cfe0ff', '#7f86ff', '#2b2b5a', 24); ell(c, 25, 7, 2.2, 2.2, 'rgba(210,225,255,0.8)', ''); },
  'gear:bone_dagger': (c) => sword(c, '#efe9d8', '#a89a78', '#5a3f28', 14),
  'gear:cloth_armor': (c) => armor(c, '#8a7a5a', '#6a5a3a'),
  'gear:wolf_coat': (c) => armor(c, '#5a606e', '#8a92a6'),
  'gear:iron_armor': (c) => armor(c, '#aab1bd', '#6f7681'),
  'gear:thorn_mail': (c) => { armor(c, '#6a737f', '#3c4350'); c.fillStyle = '#c4c9d1'; for (const [x, y] of [[8, 9], [24, 9], [16, 16], [11, 20], [21, 20]]) path(c, [[x - 1.4, y + 2], [x, y - 3], [x + 1.4, y + 2]], '#d9dde3', OUT, 0.8); },
  'gear:shadow_cloak': (c) => armor(c, '#3a2a5a', '#7a5cc4'),
  'gear:fang_charm': (c) => charm(c, '#f2efe6'),
  'gear:lantern_charm': (c) => charm(c, '#ffd36a'),
  'gear:ember_charm': (c) => charm(c, '#ff7a3c', '#6a3a1a'),
  'gear:herb_amulet': (c) => charm(c, '#5aa35a'),
  'gear:hunter_ring': (c) => {
    ell(c, 16, 19, 8, 8, 'rgba(0,0,0,0)', '#c9a227');
    c.strokeStyle = '#c9a227'; c.lineWidth = 3.4; c.beginPath(); c.arc(16, 19, 7, 0, Math.PI * 2); c.stroke();
    path(c, [[16, 3], [21, 8], [16, 13], [11, 8]], '#5aa3e0');
  },
};

const FISH: Record<string, [string, string, string]> = {
  'fish:carp': ['#c9a05a', '#f0d9a0', '#a87a3a'],
  'fish:perch': ['#6a9a5a', '#e8e0a0', '#d9402f'],
  'fish:trout': ['#8aa0b8', '#f0c9d0', '#5a7090'],
  'fish:catfish': ['#5a5a66', '#a8a8b0', '#3c3c46'],
  'fish:koi': ['#f2f2f2', '#ffd9c0', '#e8602f'],
};

const cache = new Map<string, string | null>();

/** A data-URL picture for the item, or null when it has no drawn icon (the glyph is used then). */
export function itemIconUrl(key: string): string | null {
  if (cache.has(key)) return cache.get(key)!;
  let url: string | null = null;
  const draw = TEMPLATES[key] ?? (FISH[key] ? (c: Ctx) => fish(c, ...FISH[key]) : undefined);
  if (draw && typeof document !== 'undefined') {
    const S = 2;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 32 * S;
    const ctx = cv.getContext('2d');
    if (ctx) {
      ctx.scale(S, S);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(16, 29, 10, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
      draw(ctx);
      try {
        url = cv.toDataURL('image/png');
      } catch {
        url = null;
      }
    }
  }
  cache.set(key, url);
  return url;
}
