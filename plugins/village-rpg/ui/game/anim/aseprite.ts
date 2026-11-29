/**
 * Loader for Aseprite sprite sheets (File → Export Sprite Sheet, with
 * "JSON Data" on; either the Hash or the Array layout, trimmed or not).
 *
 * Conventions an artist needs to follow:
 *  - one tag per animation, named e.g. `idle`, `walk`, `attack`;
 *  - draw characters facing RIGHT; left is mirrored automatically, unless the
 *    sheet also has a `<tag>_left` tag, which is then used as is;
 *  - the feet go where the sprite stands. By default that is the bottom
 *    centre of the frame; add a slice named `pivot` with a pivot point to
 *    place it exactly.
 */

import type { Clip, Direction } from './clip';

export interface AseFrameRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface AseFrame {
  filename?: string;
  frame: AseFrameRect;
  rotated?: boolean;
  trimmed?: boolean;
  spriteSourceSize: AseFrameRect;
  sourceSize: { w: number; h: number };
  /** Milliseconds. */
  duration: number;
}

export interface AsepriteJson {
  frames: Record<string, AseFrame> | AseFrame[];
  meta: {
    size?: { w: number; h: number };
    frameTags?: { name: string; from: number; to: number; direction: string; repeat?: string }[];
    slices?: { name: string; keys: { frame: number; bounds: AseFrameRect; pivot?: { x: number; y: number } }[] }[];
  };
}

/** One frame of the sheet: where it is, and where it goes in its full-size cell. */
export interface SheetFrame {
  src: AseFrameRect;
  /** Offset of `src` inside the untrimmed cell. */
  dx: number;
  dy: number;
  cellW: number;
  cellH: number;
}

export interface SheetDef {
  frames: SheetFrame[];
  clips: Clip<number>[]; // frames hold indexes into `frames`
  /** Feet position inside a cell, in sheet pixels. */
  pivot: { x: number; y: number };
}

const DIRECTIONS: Direction[] = ['forward', 'reverse', 'pingpong', 'pingpong_reverse'];

export class AsepriteFormatError extends Error {
  constructor(message: string) {
    super(`Aseprite sheet: ${message}`);
    this.name = 'AsepriteFormatError';
  }
}

/** Parses the exported JSON into frame rects and per-tag clips. Pure. */
export function parseAseprite(json: AsepriteJson): SheetDef {
  if (!json || typeof json !== 'object' || !json.frames || !json.meta) throw new AsepriteFormatError('missing "frames" or "meta"');
  // Hash layout keeps export order in key order; Array layout is already ordered.
  const raw: AseFrame[] = Array.isArray(json.frames) ? json.frames : Object.values(json.frames);
  if (raw.length === 0) throw new AsepriteFormatError('no frames');

  const frames: SheetFrame[] = raw.map((f, i) => {
    if (f.rotated) throw new AsepriteFormatError(`frame ${i} is rotated; export without rotation`);
    return {
      src: f.frame,
      dx: f.spriteSourceSize?.x ?? 0,
      dy: f.spriteSourceSize?.y ?? 0,
      cellW: f.sourceSize?.w ?? f.frame.w,
      cellH: f.sourceSize?.h ?? f.frame.h,
    };
  });

  const tags = json.meta.frameTags ?? [];
  const clips: Clip<number>[] = (tags.length ? tags : [{ name: 'default', from: 0, to: raw.length - 1, direction: 'forward' }]).map((t) => {
    if (t.from < 0 || t.to >= raw.length || t.from > t.to) throw new AsepriteFormatError(`tag "${t.name}" points outside the frames`);
    const direction = (DIRECTIONS as string[]).includes(t.direction) ? (t.direction as Direction) : 'forward';
    const out: Clip<number> = { name: t.name, direction, loop: !t.repeat || t.repeat === '0', frames: [] };
    for (let i = t.from; i <= t.to; i++) out.frames.push({ frame: i, duration: Math.max(1, raw[i].duration ?? 100) / 1000 });
    return out;
  });

  const pivotSlice = json.meta.slices?.find((s) => s.name.toLowerCase() === 'pivot');
  const key = pivotSlice?.keys[0];
  const pivot = key
    ? { x: key.bounds.x + (key.pivot?.x ?? key.bounds.w / 2), y: key.bounds.y + (key.pivot?.y ?? key.bounds.h) }
    : { x: frames[0].cellW / 2, y: frames[0].cellH };

  return { frames, clips, pivot };
}

/** Minimal canvas surface the cutter needs, so tests can pass a fake. */
export interface CanvasLike {
  width: number;
  height: number;
  getContext(kind: '2d'): {
    imageSmoothingEnabled: boolean;
    drawImage(img: unknown, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): void;
  } | null;
}

export interface CutFrame<C> {
  canvas: C;
  /** Anchor (feet) inside the canvas, device px. */
  ax: number;
  ay: number;
}

/**
 * Cuts every frame out of the sheet image into its own canvas, scaled by
 * `pixelSize × renderScale` with nearest-neighbour sampling so pixel art stays
 * crisp. Frames are cut once; playback is then plain 1:1 blits.
 */
export function cutSheet<C extends CanvasLike>(
  image: unknown,
  def: SheetDef,
  pixelSize: number,
  renderScale: number,
  createCanvas: (w: number, h: number) => C,
): CutFrame<C>[] {
  const k = pixelSize * renderScale;
  return def.frames.map((f) => {
    const c = createCanvas(Math.ceil(f.cellW * k), Math.ceil(f.cellH * k));
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, f.src.x, f.src.y, f.src.w, f.src.h, Math.round(f.dx * k), Math.round(f.dy * k), Math.round(f.src.w * k), Math.round(f.src.h * k));
    return { canvas: c, ax: Math.round(def.pivot.x * k), ay: Math.round(def.pivot.y * k) };
  });
}

/** Finds a clip by name, case-insensitively. */
export function findClip<F>(clips: Clip<F>[], name: string): Clip<F> | undefined {
  const n = name.toLowerCase();
  return clips.find((c) => c.name.toLowerCase() === n);
}
