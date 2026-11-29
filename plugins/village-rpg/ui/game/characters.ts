/**
 * Character animation sets. Each character has an `idle` and a `walk` clip,
 * every frame in both facings. They come from one of two places:
 *
 *  1. an Aseprite sprite sheet registered in CHARACTER_SHEETS (real art), or
 *  2. the procedural placeholder art in sprites.ts (default).
 *
 * The renderer does not care which: it only sees clips of sprites.
 *
 * Adding real art for a character:
 *
 *   import heroJson from './assets/hero.json';
 *   import heroPng from './assets/hero.png?inline';   // Vite inlines it as a data URL
 *   CHARACTER_SHEETS.player = { json: heroJson, image: heroPng, pixelSize: 2 };
 *
 * The sheet needs `idle` and `walk` tags (see anim/aseprite.ts for the rest of
 * the conventions). `pixelSize` = CSS px per art pixel; 2 suits ~32 px tall
 * characters next to the current 64×32 tiles.
 */

import { cutSheet, findClip, parseAseprite, type AsepriteJson } from './anim/aseprite';
import { uniformClip, type Clip } from './anim/clip';
import { characterSprite, makeCanvas, mirror, WALK_FRAMES, type Palette, type Sprite } from './sprites';

export interface CharacterSheet {
  json: AsepriteJson;
  /** Image URL; a data URL from a `?inline` import keeps the bundle self-contained. */
  image: string;
  pixelSize: number;
}

/** Keyed by 'player' or an NPC id. Empty: everyone uses procedural art. */
export const CHARACTER_SHEETS: Record<string, CharacterSheet> = {};

/** [facing right, facing left] */
export type Facings = [Sprite, Sprite];

export interface CharacterAnim {
  idle: Clip<Facings>;
  /** Driven by walk phase (distance), not time: see anim/motion.ts. */
  walk: Clip<Facings>;
  /** Procedural idle has one frame; add a subtle breathing bob to it. */
  breathe: boolean;
}

export function proceduralAnim(scale: number, pal: Palette): CharacterAnim {
  const idle = characterSprite(scale, pal, 0, false);
  const walk: Facings[] = [];
  for (let f = 0; f < WALK_FRAMES; f++) {
    const s = characterSprite(scale, pal, f, true);
    walk.push([s, mirror(s)]);
  }
  return {
    idle: uniformClip('idle', [[idle, mirror(idle)] as Facings], 1),
    walk: uniformClip('walk', walk, WALK_FRAMES),
    breathe: true,
  };
}

/** Builds the animation set from a decoded sheet image. Throws on a malformed sheet. */
export function sheetAnim(scale: number, sheet: CharacterSheet, image: CanvasImageSource): CharacterAnim {
  const def = parseAseprite(sheet.json);
  const cut = cutSheet(image, def, sheet.pixelSize, scale, (w, h) => makeCanvas(w, h));
  const right = cut.map<Sprite>((c) => ({ canvas: c.canvas, ax: c.ax, ay: c.ay }));
  const mirrored = right.map(mirror);
  const toFacings = (name: string): Clip<Facings> | undefined => {
    const clip = findClip(def.clips, name);
    if (!clip) return undefined;
    const left = findClip(def.clips, `${name}_left`);
    return {
      ...clip,
      frames: clip.frames.map((f, i) => ({
        duration: f.duration,
        frame: [right[f.frame], left ? right[left.frames[i % left.frames.length].frame] : mirrored[f.frame]] as Facings,
      })),
    };
  };
  const walk = toFacings('walk');
  const idle = toFacings('idle') ?? (walk && { ...walk, name: 'idle', frames: walk.frames.slice(0, 1) });
  if (!walk || !idle) throw new Error('sprite sheet needs a "walk" tag (and ideally "idle")');
  return { idle, walk, breathe: idle.frames.length === 1 };
}

/** Decodes every registered sheet image. Failed ones are reported and skipped. */
export async function loadSheetImages(onError: (id: string, e: unknown) => void): Promise<Map<string, HTMLImageElement>> {
  const out = new Map<string, HTMLImageElement>();
  await Promise.all(
    Object.entries(CHARACTER_SHEETS).map(async ([id, sheet]) => {
      try {
        const img = new Image();
        img.src = sheet.image;
        await img.decode();
        out.set(id, img);
      } catch (e) {
        onError(id, e);
      }
    }),
  );
  return out;
}
