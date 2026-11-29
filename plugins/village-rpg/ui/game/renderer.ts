import type { Vec2 } from '../data/model';
import { advanceTweens, easeInQuad, easeOutBack, easeOutCubic, lerp, progress, type Tween } from './anim/easing';
import { cycleDuration, frameAt } from './anim/clip';
import { IDLE_SPEED } from './anim/motion';
import { CHARACTER_SHEETS, proceduralAnim, sheetAnim, type CharacterAnim } from './characters';
import { TILE_H, TILE_W, screenToTile, tileToScreen } from './iso';
import { ITEM_DEFS, RARITY_COLOR } from './items';
import { ParticlePool, PType } from './particles';
import {
  beamSprite,
  drawGrassFringe,
  drawGroundTile,
  gemSprite,
  glowSprite,
  hash2,
  makeCanvas,
  propArt,
  swayFrames,
  talkSprite,
  shadowSprite,
  wheatSprite,
  type Palette,
  type Sprite,
} from './sprites';
import type { Ground, World } from './world';

/**
 * Isometric renderer built around caching:
 *
 *  - the whole ground (textured tiles, grass fringes, baked prop shadows) is
 *    drawn ONCE into an offscreen canvas and blitted with a single drawImage;
 *  - every prop, character animation frame, glow and gem is a pre-drawn
 *    sprite, so a frame is ~100 `drawImage` calls and no path filling;
 *  - only what intersects the view is drawn;
 *  - caches are rebuilt only when the render scale changes.
 *
 * Coordinates: "world px" = tileToScreen() output (CSS pixels, camera-free).
 * Device px = world px × scale, snapped to integers so blits stay 1:1.
 */

export interface PlayerView {
  x: number;
  y: number;
  moving: boolean;
  /** Current speed, tiles/s. */
  speed: number;
  /** Walk-cycle phase 0..1, advanced by distance travelled (anim/motion.ts). */
  phase: number;
  facing: 1 | -1;
}

export interface FrameState {
  world: World;
  player: PlayerView;
  lootTaken: ReadonlySet<string>;
  hover: Vec2 | null;
  target: Vec2 | null;
  time: number;
  dt: number;
}

const PLAYER: Palette = {
  skin: '#f1c9a5',
  hair: '#e8742a',
  tunic: '#c9a227',
  pants: '#4a3b2a',
  boots: '#3a2416',
  cape: '#2f6b3a',
  sword: true,
};

const NPC_PALETTES: Record<string, Palette> = {
  smith: { skin: '#e2b08a', hair: '#c4532b', tunic: '#8b5a3c', pants: '#3b2c22', boots: '#2a1a10', beard: true, apron: true },
  healer: { skin: '#f4d3b5', hair: '#e9c46a', tunic: '#ece6d6', pants: '#d8d0bc', boots: '#8a6a3a', hat: 'hood', hatColor: '#3d6fb5', staff: true },
  farmer: { skin: '#d9a77c', hair: '#6b4a2a', tunic: '#a68b5b', pants: '#5a4630', boots: '#3a2a1c', hat: 'straw' },
};

/** Gem flying from the ground into the player after a pickup. */
interface PickupFx {
  wx: number;
  wy: number;
  rarity: string;
  rarityIndex: number;
}

/** Text rising over the player ("+40 XP", "Level 2!"). */
interface FloatFx {
  sprite: Sprite;
  wx: number;
  wy: number;
}

interface BubbleState {
  /** 0..1, eased into the bubble's scale. */
  shown: number;
  facing: 1 | -1;
}

/** Talk bubbles pop in when the player comes this close (tiles). */
const NOTICE_RANGE = 3.5;

interface Drawable {
  depth: number;
  kind: 0 | 1 | 2 | 3 | 4; // prop, wheat, npc, loot, player
  index: number;
}

const SWAY_FRAMES = 9;

/** Frame index for a sway value in [-1, 1]. */
const swayIndex = (v: number) => Math.max(0, Math.min(SWAY_FRAMES - 1, Math.round(((v + 1) / 2) * (SWAY_FRAMES - 1))));

interface StaticProp {
  sprite: Sprite;
  /** Pre-sheared wind frames (trees). */
  frames?: Sprite[];
  wx: number;
  wy: number;
  depth: number;
  sway: boolean;
  /** Bounding box in world px for culling. */
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

interface Light {
  wx: number;
  wy: number;
  kind: 'window' | 'fire';
  seed: number;
}

/** Max side of one baked ground chunk, device px. Well under any GPU's texture limit. */
const GROUND_CHUNK = 1024;

export class Renderer {
  scale = 1;
  readonly particles = new ParticlePool(700);
  /** Camera centre in world px (smoothed toward the player). */
  cam = { x: 0, y: 0 };
  private camReady = false;

  private groundChunks: { canvas: HTMLCanvasElement; dx: number; dy: number }[] = [];
  private groundOrigin = { x: 0, y: 0 }; // world px of the ground layer's top-left
  private props: StaticProp[] = [];
  private wheat: { wx: number; wy: number; depth: number; v: number }[] = [];
  private wheatSprites: Sprite[][] = [];
  private chimneys: Vec2[] = [];
  private forges: Vec2[] = [];
  private lights: Light[] = [];
  private player!: CharacterAnim;
  private npcFrames = new Map<string, CharacterAnim>();
  /** Decoded sprite-sheet images by character id (see characters.ts). */
  private sheetImages = new Map<string, CanvasImageSource>();
  private pickups: Tween<PickupFx>[] = [];
  private floats: Tween<FloatFx>[] = [];
  private clicks: Tween<Vec2>[] = [];
  private bubbles = new Map<string, BubbleState>();
  private fx!: {
    shadow: Sprite;
    shadowSmall: Sprite;
    warm: Sprite;
    fire: Sprite;
    spark: Sprite;
    smoke: Sprite;
    mote: Sprite;
    dust: Sprite;
    sparkle: Sprite[];
    beams: Record<string, Sprite>;
    gems: Record<string, Sprite>;
    ring: Sprite;
    talk: Sprite;
  };
  private drawables: Drawable[] = [];
  private emit = { smoke: 0, spark: 0, dust: 0, sparkle: 0 };
  private viewW = 0;
  private viewH = 0;

  constructor(private readonly world: World) {}

  /** (Re)builds every cache at `scale` device px per CSS px. */
  build(scale: number): void {
    this.scale = scale;
    this.buildGround();
    this.buildProps();
    this.buildCharacters();
    this.buildFx();
  }

  // ── Cache building ──────────────────────────────────────────────────────

  private buildGround(): void {
    const { world, scale } = this;
    const pad = 4 * TILE_W;
    const minX = -world.height * (TILE_W / 2) - pad;
    const maxX = world.width * (TILE_W / 2) + pad;
    const minY = -TILE_H - pad / 2;
    const maxY = (world.width + world.height) * (TILE_H / 2) + pad / 2;
    this.groundOrigin = { x: minX, y: minY };

    // Pre-render tile variants once, then stamp them into every chunk.
    const tiles = new Map<string, HTMLCanvasElement>();
    const tileCanvas = (g: Ground, v: number) => {
      const key = `${g}${v}`;
      let t = tiles.get(key);
      if (!t) {
        t = makeCanvas((TILE_W + 4) * scale, (TILE_H + 4) * scale);
        const tc = t.getContext('2d')!;
        tc.scale(scale, scale);
        tc.translate(TILE_W / 2 + 2, TILE_H / 2 + 2);
        drawGroundTile(tc, g, v);
        tiles.set(key, t);
      }
      return t;
    };
    // The layer is split into chunks no larger than GROUND_CHUNK device px.
    // One big canvas would exceed the GPU's max texture size (often 4096) at
    // 2x, and the browser then falls back to a slow per-frame copy: measured
    // 8.9 ms/frame vs 0.5 ms. Each chunk only paints the tiles that touch it.
    const totalW = Math.ceil((maxX - minX) * scale);
    const totalH = Math.ceil((maxY - minY) * scale);
    this.groundChunks = [];
    for (let cy = 0; cy < totalH; cy += GROUND_CHUNK) {
      for (let cx = 0; cx < totalW; cx += GROUND_CHUNK) {
        const c = makeCanvas(Math.min(GROUND_CHUNK, totalW - cx), Math.min(GROUND_CHUNK, totalH - cy));
        const ctx = c.getContext('2d')!;
        const r = { x0: minX + cx / scale, y0: minY + cy / scale, x1: minX + (cx + c.width) / scale, y1: minY + (cy + c.height) / scale };
        ctx.scale(scale, scale);
        ctx.translate(-r.x0, -r.y0);
        this.paintGround(ctx, r, tileCanvas);
        this.groundChunks.push({ canvas: c, dx: cx, dy: cy });
      }
    }
  }

  private paintGround(ctx: CanvasRenderingContext2D, r: { x0: number; y0: number; x1: number; y1: number }, tileCanvas: (g: Ground, v: number) => HTMLCanvasElement): void {
    const { world } = this;
    const VARIANTS = 4;
    // Surroundings: darker meadow fading out, so the map edge is not a void.
    ctx.fillStyle = '#26381f';
    ctx.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);

    const visible = (x: number, y: number) => {
      const s = tileToScreen(x, y);
      return s.x + TILE_W > r.x0 && s.x - TILE_W < r.x1 && s.y + TILE_H > r.y0 && s.y - TILE_H < r.y1;
    };
    const stamp = (g: Ground, x: number, y: number, v: number) => {
      if (!visible(x, y)) return;
      const s = tileToScreen(x, y);
      ctx.drawImage(tileCanvas(g, v), s.x - TILE_W / 2 - 2, s.y - TILE_H / 2 - 2, TILE_W + 4, TILE_H + 4);
    };
    // A ring of grass around the playable area.
    for (let y = -4; y < world.height + 4; y++) {
      for (let x = -4; x < world.width + 4; x++) {
        const inside = x >= 0 && y >= 0 && x < world.width && y < world.height;
        stamp(inside ? world.ground[y][x] : 'grass', x, y, Math.floor(hash2(x, y) * VARIANTS));
      }
    }
    // Darken the outside ring so the play area reads as the lit centre.
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#0d150b';
    for (let y = -4; y < world.height + 4; y++) {
      for (let x = -4; x < world.width + 4; x++) {
        if ((x >= 0 && y >= 0 && x < world.width && y < world.height) || !visible(x, y)) continue;
        const s = tileToScreen(x, y);
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - TILE_H / 2 - 0.5);
        ctx.lineTo(s.x + TILE_W / 2 + 0.5, s.y);
        ctx.lineTo(s.x, s.y + TILE_H / 2 + 0.5);
        ctx.lineTo(s.x - TILE_W / 2 - 0.5, s.y);
        ctx.fill();
      }
    }
    ctx.restore();

    // Grass spilling over the edges of paths.
    for (let y = 0; y < world.height; y++) {
      for (let x = 0; x < world.width; x++) {
        const g = world.ground[y][x];
        if (g === 'grass' || !visible(x, y)) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nx = x + dx;
          const ny = y + dy;
          const ng = nx >= 0 && ny >= 0 && nx < world.width && ny < world.height ? world.ground[ny][nx] : 'grass';
          if (ng !== 'grass') continue;
          const s = tileToScreen(x, y);
          ctx.save();
          ctx.translate(s.x, s.y);
          drawGrassFringe(ctx, dx, dy, x * 131 + y * 17 + dx * 3 + dy * 5);
          ctx.restore();
        }
      }
    }

    // Baked soft shadows. Light comes from the upper left, so shadows fall
    // toward +x (screen lower right). Several low-alpha passes = soft edge.
    const shadowQuad = (x0: number, y0: number, x1: number, y1: number, grow: number) => {
      const a = tileToScreen(x0 - grow, y0 - grow);
      const b = tileToScreen(x1 + grow, y0 - grow);
      const cc = tileToScreen(x1 + grow, y1 + grow);
      const d = tileToScreen(x0 - grow, y1 + grow);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(cc.x, cc.y);
      ctx.lineTo(d.x, d.y);
      ctx.closePath();
      ctx.fill();
    };
    ctx.fillStyle = 'rgba(8,12,6,0.09)';
    for (const p of world.props) {
      const x0 = p.x - 0.5;
      const y0 = p.y - 0.5;
      const x1 = p.x + p.w - 0.5;
      const y1 = p.y + p.h - 0.5;
      for (let i = 0; i < 4; i++) {
        const g = 0.05 + i * 0.07;
        if (p.kind === 'house') shadowQuad(x0, y0, x1 + 1.4, y1, g);
        else if (p.kind === 'forge' || p.kind === 'well') shadowQuad(x0 + 0.1, y0 + 0.1, x1 + 0.6, y1 - 0.1, g);
        else if (p.kind === 'tree') {
          const s = tileToScreen(p.x + 0.7, p.y + 0.1);
          ctx.beginPath();
          ctx.ellipse(s.x, s.y, 30 + i * 4, 13 + i * 2, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind !== 'fence') shadowQuad(x0 + 0.2, y0 + 0.2, x1 + 0.2, y1 - 0.2, g * 0.6);
      }
    }
  }

  private buildProps(): void {
    const { world, scale } = this;
    const fenceAt = new Set(world.props.filter((p) => p.kind === 'fence').map((p) => `${p.x},${p.y}`));
    const cache = new Map<string, ReturnType<typeof propArt>>();
    this.props = [];
    this.chimneys = [];
    this.forges = [];
    this.lights = [];
    for (const p of world.props) {
      let dirs: { x: boolean; y: boolean } | undefined;
      let key: string;
      if (p.kind === 'fence') {
        dirs = {
          x: fenceAt.has(`${p.x - 1},${p.y}`) || fenceAt.has(`${p.x + 1},${p.y}`),
          y: fenceAt.has(`${p.x},${p.y - 1}`) || fenceAt.has(`${p.x},${p.y + 1}`),
        };
        key = `fence${dirs.x}${dirs.y}`;
      } else if (p.kind === 'house' || p.kind === 'tree') {
        key = `${p.kind}${p.x},${p.y}`; // unique art per instance
      } else {
        key = p.kind;
      }
      let art = cache.get(key);
      if (!art) {
        art = propArt(scale, p, dirs);
        cache.set(key, art);
      }
      const base = tileToScreen(p.x + (p.w - 1) / 2, p.y + (p.h - 1) / 2);
      const s = art.sprite;
      const frames = p.kind === 'tree' ? swayFrames(s, 0.03, SWAY_FRAMES) : undefined;
      this.props.push({
        sprite: s,
        frames,
        wx: base.x,
        wy: base.y,
        depth: p.x + p.w - 1 + p.y + p.h - 1,
        sway: p.kind === 'tree',
        minX: base.x - s.ax / scale - 8,
        minY: base.y - s.ay / scale,
        maxX: base.x + (s.canvas.width - s.ax) / scale + 8,
        maxY: base.y + (s.canvas.height - s.ay) / scale,
      });
      if (art.chimney) this.chimneys.push({ x: base.x + art.chimney.x, y: base.y + art.chimney.y });
      if (art.fire) this.forges.push({ x: base.x + art.fire.x, y: base.y + art.fire.y });
      for (const l of art.lights ?? []) this.lights.push({ wx: base.x + l.x, wy: base.y + l.y, kind: 'window', seed: l.x * 0.13 + l.y });
      if (art.fire) this.lights.push({ wx: base.x + art.fire.x, wy: base.y + art.fire.y, kind: 'fire', seed: 0 });
    }

    this.wheatSprites = [0, 1, 2].map((v) => swayFrames(wheatSprite(scale, v), 0.12, SWAY_FRAMES));
    this.wheat = [];
    for (let y = 0; y < world.height; y++) {
      for (let x = 0; x < world.width; x++) {
        if (world.ground[y][x] !== 'field' || world.blocked[y][x]) continue;
        const s = tileToScreen(x, y);
        this.wheat.push({ wx: s.x, wy: s.y, depth: x + y - 0.2, v: Math.floor(hash2(x, y) * 3) });
      }
    }
  }

  private buildCharacters(): void {
    const anim = (id: string, pal: Palette): CharacterAnim => {
      const sheet = CHARACTER_SHEETS[id];
      const img = this.sheetImages.get(id);
      if (sheet && img) {
        try {
          return sheetAnim(this.scale, sheet, img);
        } catch (e) {
          console.warn(`[village-rpg] sprite sheet for "${id}" rejected, using placeholder art:`, e);
        }
      }
      return proceduralAnim(this.scale, pal);
    };
    this.player = anim('player', PLAYER);
    this.npcFrames.clear();
    for (const n of this.world.npcs) {
      this.npcFrames.set(n.id, anim(n.id, NPC_PALETTES[n.id] ?? { skin: '#f1c9a5', hair: n.hair, tunic: n.body, pants: '#3b2c22', boots: '#2a1a10' }));
    }
  }

  /** Supplies decoded sheet images; rebuilds character sprites to use them. */
  setSheetImages(images: Map<string, CanvasImageSource>): void {
    this.sheetImages = images;
    this.buildCharacters();
  }

  private buildFx(): void {
    const s = this.scale;
    const beams: Record<string, Sprite> = {};
    const gems: Record<string, Sprite> = {};
    for (const [rarity, color] of Object.entries(RARITY_COLOR)) {
      beams[rarity] = beamSprite(s, color, rarity === 'mythic' ? 150 : rarity === 'epic' ? 110 : rarity === 'rare' ? 80 : 50);
      gems[rarity] = gemSprite(s, color);
    }
    const ringCanvas = makeCanvas(40 * s, 22 * s);
    const rc = ringCanvas.getContext('2d')!;
    rc.scale(s, s);
    rc.strokeStyle = '#8df58d';
    rc.lineWidth = 2;
    rc.beginPath();
    rc.ellipse(20, 11, 17, 8.5, 0, 0, Math.PI * 2);
    rc.stroke();
    rc.strokeStyle = 'rgba(141,245,141,0.35)';
    rc.lineWidth = 4;
    rc.stroke();
    this.fx = {
      shadow: shadowSprite(s, 15, 7),
      shadowSmall: shadowSprite(s, 10, 5),
      warm: glowSprite(s, 22, '#ffb347'),
      fire: glowSprite(s, 46, '#ff7a1f'),
      spark: glowSprite(s, 4, '#ffd27a', 0.3),
      smoke: glowSprite(s, 10, '#9a948c', 0.2),
      mote: glowSprite(s, 6, '#e8ff9a', 0.15),
      dust: glowSprite(s, 6, '#b8a47e', 0.2),
      sparkle: Object.values(RARITY_COLOR).map((c) => glowSprite(s, 5, c, 0.3)),
      beams,
      gems,
      ring: { canvas: ringCanvas, ax: Math.round(20 * s), ay: Math.round(11 * s) },
      talk: talkSprite(s),
    };
  }

  // ── Per frame ───────────────────────────────────────────────────────────

  /** CSS-pixel point on the canvas → fractional tile, using the current camera. */
  screenToTile(cx: number, cy: number): Vec2 {
    return screenToTile(cx - this.viewW / 2 + this.cam.x, cy - this.viewH / 2 + this.cam.y);
  }

  /** Loot picked up at `tile`: the gem hops up, then flies into the player. */
  pickup(tile: Vec2, defId: string): void {
    const s = tileToScreen(tile.x, tile.y);
    const rarity = ITEM_DEFS[defId]?.rarity ?? 'common';
    this.pickups.push({ t: 0, duration: 0.6, data: { wx: s.x, wy: s.y, rarity, rarityIndex: rarityIndex(defId) } });
  }

  /** Floating text over the player. Pre-rendered once, then just blitted. */
  floatText(text: string, color: string, at: Vec2): void {
    const S = this.scale;
    const font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    const probe = makeCanvas(1, 1).getContext('2d')!;
    probe.font = font;
    const w = Math.ceil(probe.measureText(text).width) + 8;
    const c = makeCanvas(w * S, 22 * S);
    const ctx = c.getContext('2d')!;
    ctx.scale(S, S);
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(10,8,6,0.9)';
    ctx.strokeText(text, w / 2, 11);
    ctx.fillStyle = color;
    ctx.fillText(text, w / 2, 11);
    const s = tileToScreen(at.x, at.y);
    // Stack texts that arrive together instead of overlapping.
    const stack = this.floats.filter((f) => f.t < 0.25).length;
    this.floats.push({ t: -stack * 0.18, duration: 1.3, data: { sprite: { canvas: c, ax: Math.round((w / 2) * S), ay: Math.round(11 * S) }, wx: s.x, wy: s.y - 74 } });
  }

  /** Expanding ring where the player clicked to move. */
  clickAt(tile: Vec2): void {
    this.clicks.push({ t: 0, duration: 0.45, data: { ...tile } });
  }

  /** Burst of sparkles where loot was picked up. */
  burst(tile: Vec2, rarityIndex: number): void {
    const s = tileToScreen(tile.x, tile.y);
    this.burstAt(s.x, s.y, 10, rarityIndex);
  }

  private burstAt(wx: number, wy: number, z: number, rarityIndex: number): void {
    const s = { x: wx, y: wy };
    for (let i = 0; i < 28; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 30 + Math.random() * 60;
      this.particles.spawn(PType.Sparkle, s.x, s.y, z, Math.cos(a) * v, Math.sin(a) * v * 0.5, 40 + Math.random() * 60, 0.6 + Math.random() * 0.5, 1, rarityIndex);
    }
  }

  private emitParticles(st: FrameState): void {
    const { dt } = st;
    const p = this.particles;
    const e = this.emit;
    e.smoke += dt;
    while (e.smoke > 0.35) {
      e.smoke -= 0.35;
      for (const c of this.chimneys) {
        p.spawn(PType.Smoke, c.x + (Math.random() - 0.5) * 4, c.y, 0, 3 + Math.random() * 3, 0, 16 + Math.random() * 8, 2.4, 0.35 + Math.random() * 0.15);
      }
    }
    e.spark += dt;
    while (e.spark > 0.12) {
      e.spark -= 0.12;
      for (const f of this.forges) {
        if (Math.random() < 0.6) {
          p.spawn(PType.Spark, f.x, f.y + 6, 4, (Math.random() - 0.3) * 50, (Math.random() - 0.2) * 20, 60 + Math.random() * 60, 0.7 + Math.random() * 0.5, 1);
        }
      }
    }
    // Ambient fireflies around the camera.
    if (p.countOf(PType.Mote) < 22 && Math.random() < dt * 8) {
      p.spawn(
        PType.Mote,
        this.cam.x + (Math.random() - 0.5) * this.viewW,
        this.cam.y + (Math.random() - 0.5) * this.viewH,
        10 + Math.random() * 40,
        0,
        0,
        0,
        4 + Math.random() * 4,
        0.6 + Math.random() * 0.6,
      );
    }
    // Footstep dust.
    if (st.player.moving) {
      e.dust += dt;
      while (e.dust > 0.09) {
        e.dust -= 0.09;
        const s = tileToScreen(st.player.x, st.player.y);
        p.spawn(PType.Dust, s.x + (Math.random() - 0.5) * 8, s.y + 2, 0, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 8, 4, 0.5, 0.5);
      }
    }
    // Loot sparkles rising through the beam.
    e.sparkle += dt;
    while (e.sparkle > 0.25) {
      e.sparkle -= 0.25;
      for (const l of st.world.loot) {
        if (st.lootTaken.has(l.id)) continue;
        const s = tileToScreen(l.x, l.y);
        const ri = rarityIndex(l.defId);
        p.spawn(PType.Sparkle, s.x + (Math.random() - 0.5) * 10, s.y, 4, 0, 0, 30 + Math.random() * 20, 1.2, 0.8, ri);
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, st: FrameState, cssW: number, cssH: number): void {
    this.viewW = cssW;
    this.viewH = cssH;
    const S = this.scale;

    // Smoothed camera, pixel-snapped in device space.
    const target = tileToScreen(st.player.x, st.player.y);
    target.y -= 20;
    if (!this.camReady) {
      this.cam = { ...target };
      this.camReady = true;
    } else {
      const k = 1 - Math.exp(-st.dt * 8);
      this.cam.x += (target.x - this.cam.x) * k;
      this.cam.y += (target.y - this.cam.y) * k;
    }
    const ox = Math.round((cssW / 2 - this.cam.x) * S);
    const oy = Math.round((cssH / 2 - this.cam.y) * S);
    const X = (wx: number) => Math.round(wx * S) + ox;
    const Y = (wy: number) => Math.round(wy * S) + oy;
    const view = {
      minX: this.cam.x - cssW / 2 - 8,
      maxX: this.cam.x + cssW / 2 + 8,
      minY: this.cam.y - cssH / 2 - 8,
      maxY: this.cam.y + cssH / 2 + 8,
    };

    this.emitParticles(st);
    this.particles.update(st.dt, st.time);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    const devW = ctx.canvas.width;
    const devH = ctx.canvas.height;

    // 1. Ground: blit the baked chunks that intersect the view (usually 4–9).
    const gx = X(this.groundOrigin.x);
    const gy = Y(this.groundOrigin.y);
    const last = this.groundChunks[this.groundChunks.length - 1];
    if (gx > 0 || gy > 0 || gx + last.dx + last.canvas.width < devW || gy + last.dy + last.canvas.height < devH) {
      ctx.fillStyle = '#1a2716';
      ctx.fillRect(0, 0, devW, devH);
    }
    for (const ch of this.groundChunks) {
      const x = gx + ch.dx;
      const y = gy + ch.dy;
      if (x >= devW || y >= devH || x + ch.canvas.width <= 0 || y + ch.canvas.height <= 0) continue;
      ctx.drawImage(ch.canvas, x, y);
    }

    // 2. Ground-level overlays: hover tile, move target, dust.
    if (st.hover) this.strokeTile(ctx, X, Y, st.hover, st.world.blocked[st.hover.y]?.[st.hover.x] ? 'rgba(255,120,120,0.7)' : 'rgba(255,255,255,0.6)');
    if (st.target) {
      const pulse = 0.75 + 0.25 * Math.sin(st.time * 8);
      this.strokeTile(ctx, X, Y, st.target, `rgba(141,245,141,${pulse})`, 0.6);
    }
    advanceTweens(this.clicks, st.dt);
    for (const c of this.clicks) {
      const t = progress(c);
      this.strokeTile(ctx, X, Y, c.data, `rgba(141,245,141,${(1 - t) * 0.9})`, lerp(0.3, 1.1, easeOutCubic(t)));
    }
    this.drawParticles(ctx, X, Y, view, true);

    // 3. Everything standing on the ground, depth sorted.
    const list = this.drawables;
    list.length = 0;
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      if (p.maxX < view.minX || p.minX > view.maxX || p.maxY < view.minY || p.minY > view.maxY) continue;
      list.push({ depth: p.depth, kind: 0, index: i });
    }
    for (let i = 0; i < this.wheat.length; i++) {
      const w = this.wheat[i];
      if (w.wx < view.minX - 40 || w.wx > view.maxX + 40 || w.wy < view.minY - 10 || w.wy > view.maxY + 40) continue;
      list.push({ depth: w.depth, kind: 1, index: i });
    }
    st.world.npcs.forEach((n, i) => list.push({ depth: n.x + n.y + 0.01, kind: 2, index: i }));
    st.world.loot.forEach((l, i) => {
      if (!st.lootTaken.has(l.id)) list.push({ depth: l.x + l.y - 0.05, kind: 3, index: i });
    });
    list.push({ depth: st.player.x + st.player.y + 0.02, kind: 4, index: 0 });
    list.sort((a, b) => a.depth - b.depth);

    for (const d of list) {
      switch (d.kind) {
        case 0: {
          const p = this.props[d.index];
          if (p.frames) {
            // Trees lean gently in the wind.
            this.blit(ctx, p.frames[swayIndex(Math.sin(st.time * 1.3 + p.wx * 0.05))], X(p.wx), Y(p.wy));
          } else {
            this.blit(ctx, p.sprite, X(p.wx), Y(p.wy));
          }
          break;
        }
        case 1: {
          const w = this.wheat[d.index];
          const v = Math.sin(st.time * 2.1 + w.wx * 0.04 + w.wy * 0.02);
          this.blit(ctx, this.wheatSprites[w.v][swayIndex(v)], X(w.wx), Y(w.wy));
          break;
        }
        case 2: {
          const n = st.world.npcs[d.index];
          const s = tileToScreen(n.x, n.y);
          const f = this.npcFrames.get(n.id)!;
          const b = this.bubbles.get(n.id) ?? { shown: 0, facing: -1 as const };
          // Notice the player: turn toward them and pop the talk bubble in.
          const near = Math.hypot(st.player.x - n.x, st.player.y - n.y) < NOTICE_RANGE;
          if (near) b.facing = st.player.x - st.player.y >= n.x - n.y ? 1 : -1;
          b.shown = Math.max(0, Math.min(1, b.shown + (near ? 1 : -1) * st.dt * 3.5));
          this.bubbles.set(n.id, b);
          const bx = X(s.x);
          const by = Y(s.y);
          this.blit(ctx, this.fx.shadow, bx, by);
          const breathe = f.breathe ? Math.round(Math.sin(st.time * 2 + n.x) * 0.8 * S) : 0;
          this.blit(ctx, frameAt(f.idle, st.time + n.x)[b.facing === 1 ? 0 : 1], bx, by + breathe);
          // Speech bubble: small and faint at a distance, pops to full size up close.
          const k = 0.55 + 0.45 * easeOutBack(b.shown);
          const my = by - Math.round((70 + Math.sin(st.time * 3 + n.y) * 3 + b.shown * 4) * S);
          ctx.globalAlpha = 0.55 + 0.45 * b.shown;
          this.blitScaled(ctx, this.fx.talk, bx, my, k);
          ctx.globalAlpha = 1;
          break;
        }
        case 3: {
          const l = st.world.loot[d.index];
          const s = tileToScreen(l.x, l.y);
          const rarity = ITEM_DEFS[l.defId]?.rarity ?? 'common';
          const bx = X(s.x);
          const by = Y(s.y);
          const pulse = 0.5 + 0.5 * Math.sin(st.time * 3 + l.x);
          this.blit(ctx, this.fx.shadowSmall, bx, by);
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.35 + pulse * 0.3;
          this.blit(ctx, this.fx.beams[rarity], bx, by);
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
          this.blit(ctx, this.fx.gems[rarity], bx, by - Math.round((16 + pulse * 4) * S));
          break;
        }
        case 4: {
          const pl = st.player;
          const s = tileToScreen(pl.x, pl.y);
          const bx = X(s.x);
          const by = Y(s.y);
          this.blit(ctx, this.fx.shadow, bx, by);
          this.blit(ctx, this.fx.ring, bx, by);
          const side = pl.facing === 1 ? 0 : 1;
          const a = this.player;
          // Walking (or finishing a step): pick the walk frame from the phase, so
          // legs move exactly as far as the body does. Otherwise idle.
          const stepping = pl.speed > IDLE_SPEED || (pl.phase !== 0 && pl.phase !== 0.5);
          const facings = stepping ? frameAt(a.walk, pl.phase * cycleDuration(a.walk)) : frameAt(a.idle, st.time);
          const breathe = !stepping && a.breathe ? Math.round(Math.sin(st.time * 2.2) * 0.8 * S) : 0;
          this.blit(ctx, facings[side], bx, by + breathe);
          break;
        }
      }
    }

    // 4. Light: additive glows for windows and the forge.
    ctx.globalCompositeOperation = 'lighter';
    for (const l of this.lights) {
      if (l.wx < view.minX - 50 || l.wx > view.maxX + 50 || l.wy < view.minY - 50 || l.wy > view.maxY + 50) continue;
      const flicker = l.kind === 'fire' ? 0.75 + 0.25 * Math.sin(st.time * 11) * Math.sin(st.time * 7.3) : 0.55 + 0.08 * Math.sin(st.time * 2 + l.seed);
      ctx.globalAlpha = flicker;
      this.blit(ctx, l.kind === 'fire' ? this.fx.fire : this.fx.warm, X(l.wx), Y(l.wy));
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    // 5. Tweened effects over everything.
    this.drawPickups(ctx, X, Y, st);
    this.drawFloats(ctx, X, Y, st);

    // 6. Airborne particles: smoke, sparks, fireflies, sparkles.
    this.drawParticles(ctx, X, Y, view, false);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  private blit(ctx: CanvasRenderingContext2D, s: Sprite, x: number, y: number): void {
    ctx.drawImage(s.canvas, x - s.ax, y - s.ay);
  }

  /** Scaled around the anchor. Only for short-lived pops; 1:1 `blit` is the fast path. */
  private blitScaled(ctx: CanvasRenderingContext2D, s: Sprite, x: number, y: number, k: number): void {
    if (Math.abs(k - 1) < 0.01) return this.blit(ctx, s, x, y);
    ctx.drawImage(s.canvas, x - s.ax * k, y - s.ay * k, s.canvas.width * k, s.canvas.height * k);
  }

  private drawPickups(ctx: CanvasRenderingContext2D, X: (n: number) => number, Y: (n: number) => number, st: FrameState): void {
    const S = this.scale;
    const head = tileToScreen(st.player.x, st.player.y);
    head.y -= 40;
    // Iterate a copy: finished pickups end in a burst at the player.
    for (const p of this.pickups) {
      if (p.t + st.dt >= p.duration) this.burstAt(head.x, head.y + 40, 40, p.data.rarityIndex);
    }
    advanceTweens(this.pickups, st.dt);
    for (const p of this.pickups) {
      const t = progress(p);
      let wx: number;
      let wy: number;
      let k: number;
      if (t < 0.4) {
        // Hop: rise with a little overshoot.
        const u = easeOutBack(t / 0.4);
        wx = p.data.wx;
        wy = p.data.wy - 18 - u * 26;
        k = 1 + u * 0.35;
      } else {
        // Fly into the player, accelerating, shrinking.
        const u = easeInQuad((t - 0.4) / 0.6);
        const sx = p.data.wx;
        const sy = p.data.wy - 44;
        wx = lerp(sx, head.x, u);
        wy = lerp(sy, head.y, u) - Math.sin(u * Math.PI) * 24;
        k = lerp(1.35, 0.4, u);
      }
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.7;
      this.blitScaled(ctx, this.fx.sparkle[p.data.rarityIndex] ?? this.fx.sparkle[0], X(wx), Y(wy), 3 * k);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      this.blitScaled(ctx, this.fx.gems[p.data.rarity], X(wx), Y(wy), k);
    }
    void S;
  }

  private drawFloats(ctx: CanvasRenderingContext2D, X: (n: number) => number, Y: (n: number) => number, st: FrameState): void {
    advanceTweens(this.floats, st.dt);
    for (const f of this.floats) {
      if (f.t < 0) continue; // queued behind another text
      const t = progress(f);
      const rise = easeOutCubic(t) * 34;
      const pop = t < 0.15 ? 0.6 + 0.4 * easeOutBack(t / 0.15) : 1;
      ctx.globalAlpha = t > 0.65 ? 1 - (t - 0.65) / 0.35 : 1;
      this.blitScaled(ctx, f.data.sprite, X(f.data.wx), Y(f.data.wy - rise), pop);
    }
    ctx.globalAlpha = 1;
  }

  private strokeTile(ctx: CanvasRenderingContext2D, X: (n: number) => number, Y: (n: number) => number, t: Vec2, color: string, size = 1): void {
    const s = tileToScreen(t.x, t.y);
    const cx = X(s.x);
    const cy = Y(s.y);
    const hw = (TILE_W / 2) * size * this.scale;
    const hh = (TILE_H / 2) * size * this.scale;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5 * this.scale;
    ctx.beginPath();
    ctx.moveTo(cx, cy - hh);
    ctx.lineTo(cx + hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx - hw, cy);
    ctx.closePath();
    ctx.stroke();
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    X: (n: number) => number,
    Y: (n: number) => number,
    view: { minX: number; maxX: number; minY: number; maxY: number },
    groundPass: boolean,
  ): void {
    const p = this.particles;
    const S = this.scale;
    for (let i = 0; i < p.count; i++) {
      const t = p.type[i];
      if ((t === PType.Dust) !== groundPass) continue;
      const wx = p.x[i];
      const wy = p.y[i] - p.z[i];
      if (wx < view.minX || wx > view.maxX || wy < view.minY || wy > view.maxY) continue;
      let sprite: Sprite;
      let additive = true;
      switch (t) {
        case PType.Spark:
          sprite = this.fx.spark;
          break;
        case PType.Smoke:
          sprite = this.fx.smoke;
          additive = false;
          break;
        case PType.Mote:
          sprite = this.fx.mote;
          break;
        case PType.Dust:
          sprite = this.fx.dust;
          additive = false;
          break;
        default:
          sprite = this.fx.sparkle[p.tint[i]] ?? this.fx.sparkle[0];
      }
      ctx.globalCompositeOperation = additive ? 'lighter' : 'source-over';
      ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha(i)));
      const size = p.size[i];
      const w = sprite.canvas.width * size;
      const h = sprite.canvas.height * size;
      ctx.drawImage(sprite.canvas, Math.round(wx * S) + (X(0) - 0) - w / 2, Math.round(wy * S) + Y(0) - h / 2, w, h);
    }
  }
}

function rarityIndex(defId: string): number {
  const r = ITEM_DEFS[defId]?.rarity ?? 'common';
  return Object.keys(RARITY_COLOR).indexOf(r);
}

export { rarityIndex };
