import { useEffect, useRef, type MutableRefObject } from 'react';
import { GAME_MONO } from '../fonts';
import type { Vec2 } from '../data/model';
import { ACCEL, advancePhase, approachSpeed, arrivalSpeed, DECEL, IDLE_SPEED, MAX_SPEED, settlePhase } from './anim/motion';
import { loadSheetImages } from './characters';
import { initialQuality, qualityScales, stepQuality } from './quality';
import { Renderer, type FrameState, type PlayerView } from './renderer';
import { plotAt } from '../sim/village';
import { adjacentWalkable, findPath, walkable, type Npc, type World } from './world';
import { npcAtTile, stepNpcs } from './npcMotion';

/** Effects the React layer can trigger in the canvas (level-up text, potion heal…). */
export interface GameFx {
  floatText(text: string, color: string): void;
}

interface Props {
  world: World;
  initialPos: Vec2;
  /** Keys currently held (WASD / arrows), owned by the parent so it controls focus. */
  keysRef: MutableRefObject<Set<string>>;
  /** Draw the FPS / frame-time / render-scale readout (F3). */
  showStats?: boolean;
  /** Filled in by the canvas while mounted. */
  fxRef?: MutableRefObject<GameFx | null>;
  /** Farm + clock to draw; read every frame, so updates need no re-render. */
  farmRef?: MutableRefObject<FrameState['farm'] | null>;
  /** A plot tile, resource node or workshop was clicked and the player is now next to it. */
  onFarmTile?(tile: Vec2): void;
  /** Whether a tile holds something to interact with besides plot tiles (nodes, workshops). */
  isInteractive?(tile: Vec2): boolean;
  /** The tile under the mouse changed (null = left the canvas). */
  onHoverTile?(tile: Vec2 | null, screen: { x: number; y: number } | null): void;
  onMoved(pos: Vec2): void;
  onTalk(npc: Npc): void;
}

/**
 * The game view: owns the frame loop and the player's live position. React
 * state is only touched on discrete events (stopped moving, picked up loot,
 * talked to someone) so a 60 fps loop never re-renders the React tree.
 */
export function GameCanvas({ world, initialPos, keysRef, showStats = false, fxRef, farmRef, onFarmTile, isInteractive, onHoverTile, onMoved, onTalk }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Latest props for the loop without restarting it.
  const live = useRef({ onMoved, onTalk, showStats, onFarmTile, onHoverTile, isInteractive });
  live.current = { onMoved, onTalk, showStats, onFarmTile, onHoverTile, isInteractive };

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const player: PlayerView & { path: Vec2[]; talkTo: Npc | null; farmTarget: Vec2 | null } = {
      x: initialPos.x,
      y: initialPos.y,
      moving: false,
      speed: 0,
      phase: 0,
      facing: 1,
      path: [],
      talkTo: null,
      farmTarget: null,
    };
    /** Close enough to work a plot tile without stepping on it. */
    const REACH = 1.5;
    /** Close enough to talk to a resident. */
    const TALK_RANGE = 2.2;
    const isFarmTile = (t: Vec2) =>
      (!!farmRef?.current && plotAt(farmRef.current.village, t.x, t.y) !== null) || !!live.current.isInteractive?.(t);
    /** Velocity for keyboard movement (tiles/s), eased toward the input direction. */
    const vel = { x: 0, y: 0 };
    let hover: Vec2 | null = null;
    let target: Vec2 | null = null;
    let size = { w: 0, h: 0 };
    let raf = 0;
    let last = performance.now();
    let time = 0;
    const NO_LOOT: ReadonlySet<string> = new Set();

    // Render resolution steps down on slow machines (see quality.ts).
    const scales = qualityScales(window.devicePixelRatio || 1);
    let quality = initialQuality();
    const renderer = new Renderer(world);
    renderer.build(scales[0]);
    // Real sprite sheets (if any are registered) replace placeholder art once decoded.
    let disposed = false;
    void loadSheetImages((id, e) => console.warn(`[village-rpg] could not load sprite sheet "${id}":`, e)).then((imgs) => {
      if (!disposed && imgs.size) renderer.setSheetImages(imgs);
    });
    if (fxRef) {
      fxRef.current = { floatText: (text, color) => renderer.floatText(text, color, player) };
    }
    const stats = { fps: 0, frames: 0, acc: 0, work: 0 };
    let justRebuilt = false;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      size = { w: r.width, h: r.height };
      canvas.width = Math.max(1, Math.round(r.width * renderer.scale));
      canvas.height = Math.max(1, Math.round(r.height * renderer.scale));
      // Sprites are pre-scaled; blits are 1:1, smoothing only matters for particles.
      ctx.imageSmoothingEnabled = true;
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    /** Mouse position → tile under it, using the renderer's camera. */
    const tileAt = (e: MouseEvent): Vec2 => {
      const r = canvas.getBoundingClientRect();
      const t = renderer.screenToTile(e.clientX - r.left, e.clientY - r.top);
      return { x: Math.round(t.x), y: Math.round(t.y) };
    };

    const onMove = (e: MouseEvent) => {
      const t = tileAt(e);
      const r = canvas.getBoundingClientRect();
      if (!hover || hover.x !== t.x || hover.y !== t.y) live.current.onHoverTile?.(t, { x: e.clientX - r.left, y: e.clientY - r.top });
      hover = t;
    };
    const onLeave = () => {
      hover = null;
      live.current.onHoverTile?.(null, null);
    };
    const onClick = (e: MouseEvent) => {
      const t = tileAt(e);
      // Residents walk around: a click near one talks to them, before anything else.
      const npc = npcAtTile(world, t);
      if (npc) {
        player.farmTarget = null;
        const at = { x: Math.round(npc.x), y: Math.round(npc.y) };
        if (Math.hypot(npc.x - player.x, npc.y - player.y) <= TALK_RANGE) {
          player.path = [];
          player.talkTo = null;
          live.current.onTalk(npc);
          return;
        }
        const dest = adjacentWalkable(world, at, player);
        const path = dest && findPath(world, player, dest);
        if (!path) return;
        player.path = path;
        player.talkTo = npc;
        target = dest;
        renderer.clickAt(dest);
        return;
      }
      if (isFarmTile(t)) {
        player.talkTo = null;
        if (Math.hypot(t.x - player.x, t.y - player.y) <= REACH) {
          player.path = [];
          player.farmTarget = null;
          live.current.onFarmTile?.(t);
          return;
        }
        // Plot tiles can be walked on; trees, rocks and workshops are approached from beside.
        const dest = walkable(world, t.x, t.y) ? t : adjacentWalkable(world, t, player);
        const path = dest && findPath(world, player, dest);
        if (!path) return;
        player.path = path;
        player.farmTarget = t;
        target = dest;
        renderer.clickAt(t);
        return;
      }
      player.farmTarget = null;
      player.talkTo = null;
      const path = findPath(world, player, t);
      if (!path) return;
      player.path = path;
      target = t;
      renderer.clickAt(t);
    };
    canvas.addEventListener('mousemove', onMove);
    canvas.addEventListener('mouseleave', onLeave);
    canvas.addEventListener('click', onClick);

    const ok = (x: number, y: number) => walkable(world, Math.round(x), Math.round(y));
    /** Turn only on a clear sideways component, so straight up/down moves do not flicker. */
    const face = (dx: number, dy: number) => {
      const side = dx - dy;
      if (Math.abs(side) > 0.15 * Math.hypot(dx, dy)) player.facing = side > 0 ? 1 : -1;
    };

    const step = (dt: number) => {
      const wasMoving = player.moving;
      const startX = player.x;
      const startY = player.y;
      const keys = keysRef.current;
      // Screen-aligned WASD on an isometric grid: "up" is −x −y.
      let kx = 0;
      let ky = 0;
      if (keys.has('w') || keys.has('arrowup')) (kx -= 1), (ky -= 1);
      if (keys.has('s') || keys.has('arrowdown')) (kx += 1), (ky += 1);
      if (keys.has('a') || keys.has('arrowleft')) (kx -= 1), (ky += 1);
      if (keys.has('d') || keys.has('arrowright')) (kx += 1), (ky -= 1);

      if (kx || ky || (!player.path.length && (vel.x || vel.y))) {
        if (kx || ky) {
          player.path = [];
          player.talkTo = null;
          player.farmTarget = null;
          target = null;
        }
        // Steer the velocity toward the input: accelerate, turn in an arc,
        // and glide to a stop on release instead of snapping.
        const len = Math.hypot(kx, ky) || 1;
        const wantX = (kx / len) * MAX_SPEED;
        const wantY = (ky / len) * MAX_SPEED;
        const dvx = wantX - vel.x;
        const dvy = wantY - vel.y;
        const dl = Math.hypot(dvx, dvy);
        const maxDv = (kx || ky ? ACCEL : DECEL) * dt;
        if (dl <= maxDv) {
          vel.x = wantX;
          vel.y = wantY;
        } else {
          vel.x += (dvx / dl) * maxDv;
          vel.y += (dvy / dl) * maxDv;
        }
        const nx = player.x + vel.x * dt;
        const ny = player.y + vel.y * dt;
        if (ok(nx, ny)) (player.x = nx), (player.y = ny);
        else if (ok(nx, player.y)) (player.x = nx), (vel.y = 0);
        else if (ok(player.x, ny)) (player.y = ny), (vel.x = 0);
        else vel.x = vel.y = 0;
        player.speed = Math.hypot(vel.x, vel.y);
        if (player.speed < 0.05) vel.x = vel.y = player.speed = 0;
        if (kx || ky) face(kx, ky);
      } else if (player.path.length) {
        // Follow the path: accelerate out, cap speed by the distance left so
        // the arrival eases out, carry leftover movement across tiles.
        let remaining = Math.hypot(player.path[0].x - player.x, player.path[0].y - player.y);
        for (let i = 1; i < player.path.length; i++) {
          remaining += Math.hypot(player.path[i].x - player.path[i - 1].x, player.path[i].y - player.path[i - 1].y);
        }
        player.speed = approachSpeed(player.speed, Math.min(MAX_SPEED, Math.max(0.6, arrivalSpeed(remaining))), dt);
        let move = player.speed * dt;
        const ft = player.farmTarget;
        if (ft && Math.hypot(ft.x - player.x, ft.y - player.y) <= REACH - 0.3) {
          // Close enough: stop short of the tile and work it.
          player.path = [];
          player.speed = 0;
          player.farmTarget = null;
          target = null;
          live.current.onFarmTile?.(ft);
          move = 0;
        }
        while (move > 0 && player.path.length) {
          const next = player.path[0];
          const dx = next.x - player.x;
          const dy = next.y - player.y;
          const dist = Math.hypot(dx, dy);
          face(dx, dy);
          if (dist <= move) {
            player.x = next.x;
            player.y = next.y;
            player.path.shift();
            move -= dist;
          } else {
            player.x += (dx / dist) * move;
            player.y += (dy / dist) * move;
            move = 0;
          }
        }
        if (!player.path.length) {
          player.speed = 0;
          target = null;
          if (player.farmTarget) {
            live.current.onFarmTile?.(player.farmTarget);
            player.farmTarget = null;
          }
          const npc = player.talkTo;
          player.talkTo = null;
          if (npc) {
            // They may have walked on while we came over: follow once more if so.
            if (Math.hypot(npc.x - player.x, npc.y - player.y) <= TALK_RANGE) live.current.onTalk(npc);
            else {
              const dest = adjacentWalkable(world, { x: Math.round(npc.x), y: Math.round(npc.y) }, player);
              const path = dest && findPath(world, player, dest);
              if (path?.length) {
                player.path = path;
                player.talkTo = npc;
                target = dest;
              }
            }
          }
        }
      } else {
        player.speed = 0;
      }

      // Walk cycle follows distance travelled; on stopping, finish the step.
      const moved = Math.hypot(player.x - startX, player.y - startY);
      if (moved > 0) player.phase = advancePhase(player.phase, moved);
      if (player.speed <= IDLE_SPEED) player.phase = settlePhase(player.phase, dt);
      player.moving = player.speed > IDLE_SPEED;

      const farm = farmRef?.current;
      if (farm) stepNpcs(world, farm.content, farm.village.gameMs, player, dt);
      if (wasMoving && !player.moving) {
        live.current.onMoved({ x: Math.round(player.x * 100) / 100, y: Math.round(player.y * 100) / 100 });
      }
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const intervalMs = now - last;
      const dt = Math.min(0.05, intervalMs / 1000);
      last = now;
      // Do no work while the window is hidden or this tool is not on screen.
      if (document.visibilityState === 'hidden' || size.w === 0) return;
      const t0 = performance.now();
      time += dt;
      step(dt);
      renderer.render(ctx, { world, player, lootTaken: NO_LOOT, hover, target, time, dt, farm: farmRef?.current ?? undefined }, size.w, size.h);
      const work = performance.now() - t0;

      // `canvas.dataset.forceScale` (settable from DevTools) pins the render
      // scale for profiling; otherwise adapt. A long gap (tab switch,
      // breakpoint) says nothing about render cost, so it is ignored.
      const forced = Number(canvas.dataset.forceScale);
      if (forced > 0) {
        if (renderer.scale !== forced) {
          renderer.build(forced);
          resize();
        }
      } else if (intervalMs < 500 && !justRebuilt) {
        // Gaps over 0.5 s are a tab switch or a breakpoint, not render cost; a slow
        // machine's 100 ms frames are exactly what this must see.
        const prev = quality.level;
        quality = stepQuality(quality, work, intervalMs, scales.length);
        if (quality.level !== prev) {
          renderer.build(scales[quality.level]);
          resize();
          justRebuilt = true; // the next interval includes the rebuild itself
          return;
        }
      }
      justRebuilt = false;

      stats.frames++;
      stats.acc += intervalMs;
      stats.work += work;
      if (stats.acc >= 500) {
        stats.fps = (stats.frames * 1000) / stats.acc;
        (canvas.dataset as DOMStringMap).fps = stats.fps.toFixed(1);
        (canvas.dataset as DOMStringMap).work = (stats.work / stats.frames).toFixed(2);
        (canvas.dataset as DOMStringMap).scale = String(renderer.scale);
        // Camera centre in world px: lets automated tests map tiles to screen points.
        (canvas.dataset as DOMStringMap).cam = `${Math.round(renderer.cam.x)},${Math.round(renderer.cam.y)}`;
        (canvas.dataset as DOMStringMap).q = `L${quality.level} int${quality.avgInterval.toFixed(0)} useless${quality.intervalUseless} probe${quality.probe ? 1 : 0} ceil${quality.ceiling}`;
        stats.frames = 0;
        stats.acc = 0;
        stats.work = 0;
      }
      if (live.current.showStats) {
        const S = renderer.scale;
        ctx.setTransform(S, 0, 0, S, 0, 0);
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(size.w - 212, size.h - 58, 200, 46);
        ctx.font = `11px ${GAME_MONO}`;
        ctx.textAlign = 'left';
        ctx.fillStyle = stats.fps >= 55 || stats.fps === 0 ? '#7bd88f' : stats.fps >= 40 ? '#e9c46a' : '#ff8a7a';
        ctx.fillText(`${stats.fps.toFixed(0)} fps  ${quality.avgMs.toFixed(1)} ms/frame`, size.w - 204, size.h - 40);
        ctx.fillStyle = '#d6d3cb';
        ctx.fillText(`scale ${renderer.scale}x  particles ${renderer.particles.count}`, size.w - 204, size.h - 22);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      disposed = true;
      if (fxRef) fxRef.current = null;
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('mousemove', onMove);
      canvas.removeEventListener('mouseleave', onLeave);
      canvas.removeEventListener('click', onClick);
      // Remember where the player stood even if they were mid-walk.
      live.current.onMoved({ x: Math.round(player.x * 100) / 100, y: Math.round(player.y * 100) / 100 });
    };
    // initialPos is read once per mount; the parent remounts (key) to teleport.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world, keysRef]);

  return <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block', cursor: 'pointer' }} />;
}
