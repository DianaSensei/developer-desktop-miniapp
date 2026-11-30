import { describe, expect, it } from 'vitest';
import { AsepriteFormatError, cutSheet, findClip, parseAseprite, type AsepriteJson, type CanvasLike } from './aseprite';
import { cycleDuration, frameIndexAt, playOrder, uniformClip, type Clip } from './clip';
import { advanceTweens, damp, easeInOutCubic, easeOutBack, easeOutCubic, linear, type Tween } from './easing';
import { advancePhase, approachSpeed, arrivalSpeed, MAX_SPEED, settlePhase, STRIDE } from './motion';

describe('easing', () => {
  it('starts at 0 and ends at 1', () => {
    for (const e of [linear, easeOutCubic, easeInOutCubic, easeOutBack]) {
      expect(e(0)).toBeCloseTo(0);
      expect(e(1)).toBeCloseTo(1);
    }
  });

  it('easeOutBack overshoots before settling', () => {
    const peak = Math.max(...Array.from({ length: 50 }, (_, i) => easeOutBack(i / 49)));
    expect(peak).toBeGreaterThan(1);
  });

  it('damp is frame-rate independent', () => {
    let a = 0;
    for (let i = 0; i < 60; i++) a = damp(a, 10, 5, 1 / 60);
    let b = 0;
    for (let i = 0; i < 30; i++) b = damp(b, 10, 5, 1 / 30);
    expect(a).toBeCloseTo(b, 5);
  });

  it('advanceTweens drops finished tweens in place', () => {
    const list: Tween<string>[] = [
      { t: 0, duration: 0.1, data: 'short' },
      { t: 0, duration: 1, data: 'long' },
    ];
    advanceTweens(list, 0.2);
    expect(list.map((t) => t.data)).toEqual(['long']);
  });
});

describe('clips', () => {
  it('play order honours Aseprite directions', () => {
    expect(playOrder(4, 'forward')).toEqual([0, 1, 2, 3]);
    expect(playOrder(4, 'reverse')).toEqual([3, 2, 1, 0]);
    expect(playOrder(4, 'pingpong')).toEqual([0, 1, 2, 3, 2, 1]);
    expect(playOrder(4, 'pingpong_reverse')).toEqual([3, 2, 1, 0, 1, 2]);
  });

  it('uses per-frame durations and loops', () => {
    const clip: Clip<string> = {
      name: 'blink',
      direction: 'forward',
      loop: true,
      frames: [
        { frame: 'open', duration: 1 },
        { frame: 'shut', duration: 0.1 },
      ],
    };
    expect(cycleDuration(clip)).toBeCloseTo(1.1);
    expect(frameIndexAt(clip, 0.5)).toBe(0);
    expect(frameIndexAt(clip, 1.05)).toBe(1);
    expect(frameIndexAt(clip, 1.15)).toBe(0); // looped
  });

  it('one-shot clips hold the last frame', () => {
    const clip = uniformClip('swing', ['a', 'b', 'c'], 10, false);
    expect(frameIndexAt(clip, 5)).toBe(2);
  });
});

describe('locomotion', () => {
  it('accelerates to full speed in a fraction of a second, never past it', () => {
    let v = 0;
    let t = 0;
    while (v < MAX_SPEED && t < 1) {
      v = approachSpeed(v, MAX_SPEED, 1 / 60);
      t += 1 / 60;
    }
    expect(v).toBe(MAX_SPEED);
    expect(t).toBeLessThan(0.3);
  });

  it('arrival speed lets the character stop exactly at the target', () => {
    // Simulate following a 3-tile path: speed capped by distance left.
    let pos = 0;
    let v = 0;
    let peak = 0;
    for (let i = 0; i < 600 && pos < 3; i++) {
      v = approachSpeed(v, Math.min(MAX_SPEED, Math.max(0.6, arrivalSpeed(3 - pos))), 1 / 60);
      peak = Math.max(peak, v);
      pos = Math.min(3, pos + v / 60);
    }
    expect(pos).toBe(3);
    expect(peak).toBe(MAX_SPEED);
    // Arrived slowly (eased out), not at full speed.
    expect(v).toBeLessThan(MAX_SPEED * 0.6);
  });

  it('walk phase advances by distance: one stride = one cycle', () => {
    expect(advancePhase(0, STRIDE)).toBeCloseTo(0);
    expect(advancePhase(0, STRIDE / 2)).toBeCloseTo(0.5);
    expect(advancePhase(0.9, 0.2 * STRIDE)).toBeCloseTo(0.1);
  });

  it('settles to the nearest feet-together pose when stopping', () => {
    let p = 0.4;
    for (let i = 0; i < 60; i++) p = settlePhase(p, 1 / 60);
    expect(p).toBe(0.5);
    p = 0.92;
    for (let i = 0; i < 60; i++) p = settlePhase(p, 1 / 60);
    expect(p).toBe(0);
  });
});

const SHEET: AsepriteJson = {
  frames: {
    'hero 0.aseprite': { frame: { x: 0, y: 0, w: 20, h: 30 }, rotated: false, trimmed: true, spriteSourceSize: { x: 6, y: 2, w: 20, h: 30 }, sourceSize: { w: 32, h: 32 }, duration: 100 },
    'hero 1.aseprite': { frame: { x: 20, y: 0, w: 20, h: 30 }, rotated: false, trimmed: true, spriteSourceSize: { x: 6, y: 2, w: 20, h: 30 }, sourceSize: { w: 32, h: 32 }, duration: 100 },
    'hero 2.aseprite': { frame: { x: 40, y: 0, w: 20, h: 30 }, rotated: false, trimmed: true, spriteSourceSize: { x: 6, y: 2, w: 20, h: 30 }, sourceSize: { w: 32, h: 32 }, duration: 250 },
  },
  meta: {
    size: { w: 60, h: 30 },
    frameTags: [
      { name: 'idle', from: 0, to: 0, direction: 'forward' },
      { name: 'walk', from: 1, to: 2, direction: 'pingpong' },
    ],
    slices: [{ name: 'pivot', keys: [{ frame: 0, bounds: { x: 15, y: 30, w: 2, h: 2 }, pivot: { x: 1, y: 1 } }] }],
  },
};

describe('Aseprite sheets', () => {
  it('parses frames, tags, durations and the pivot slice', () => {
    const def = parseAseprite(SHEET);
    expect(def.frames).toHaveLength(3);
    expect(def.frames[1]).toEqual({ src: { x: 20, y: 0, w: 20, h: 30 }, dx: 6, dy: 2, cellW: 32, cellH: 32 });
    const walk = findClip(def.clips, 'WALK')!;
    expect(walk.direction).toBe('pingpong');
    expect(walk.frames.map((f) => [f.frame, f.duration])).toEqual([[1, 0.1], [2, 0.25]]);
    expect(def.pivot).toEqual({ x: 16, y: 31 });
  });

  it('accepts the Array layout and defaults the pivot to bottom centre', () => {
    const arr: AsepriteJson = { frames: Object.values(SHEET.frames), meta: { frameTags: [] } };
    const def = parseAseprite(arr);
    expect(def.clips.map((c) => c.name)).toEqual(['default']);
    expect(def.pivot).toEqual({ x: 16, y: 32 });
  });

  it('rejects rotated frames and tags outside the sheet', () => {
    const rotated = structuredClone(SHEET);
    (rotated.frames as Record<string, { rotated: boolean }>)['hero 0.aseprite'].rotated = true;
    expect(() => parseAseprite(rotated)).toThrow(AsepriteFormatError);
    const badTag = structuredClone(SHEET);
    badTag.meta.frameTags![1].to = 9;
    expect(() => parseAseprite(badTag)).toThrow(/outside/);
  });

  it('cuts each frame into its untrimmed cell, scaled with nearest-neighbour', () => {
    const calls: number[][] = [];
    let smoothing: boolean | undefined;
    const fake = (w: number, h: number): CanvasLike => ({
      width: w,
      height: h,
      getContext: () => ({
        set imageSmoothingEnabled(v: boolean) {
          smoothing = v;
        },
        get imageSmoothingEnabled() {
          return smoothing ?? true;
        },
        drawImage: (_img: unknown, ...args: number[]) => void calls.push(args),
      }),
    });
    const out = cutSheet('IMG', parseAseprite(SHEET), 2, 1.5, fake);
    expect(out).toHaveLength(3);
    expect(out[0].canvas.width).toBe(96); // 32 px × 2 × 1.5
    expect(smoothing).toBe(false);
    // Source rect of frame 1, placed at its trim offset (6,2)×3.
    expect(calls[1]).toEqual([20, 0, 20, 30, 18, 6, 60, 90]);
    expect([out[0].ax, out[0].ay]).toEqual([48, 93]);
  });
});
