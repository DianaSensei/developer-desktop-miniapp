import { useEffect, useRef, type MutableRefObject } from 'react';
import type { Vec2 } from '../data/model';
import { screenToTile, tileToScreen } from './iso';
import { render, type PlayerView } from './renderer';
import { adjacentWalkable, findPath, walkable, type LootSpot, type Npc, type World } from './world';

const SPEED = 4; // tiles per second

interface Props {
  world: World;
  initialPos: Vec2;
  lootTaken: ReadonlySet<string>;
  /** Keys currently held (WASD / arrows), owned by the parent so it controls focus. */
  keysRef: MutableRefObject<Set<string>>;
  onMoved(pos: Vec2): void;
  onLoot(spot: LootSpot): void;
  onTalk(npc: Npc): void;
}

/**
 * The game view: owns the frame loop and the player's live position. React
 * state is only touched on discrete events (stopped moving, picked up loot,
 * talked to someone) so a 60 fps loop never re-renders the React tree.
 */
export function GameCanvas({ world, initialPos, lootTaken, keysRef, onMoved, onLoot, onTalk }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Latest props for the loop without restarting it.
  const live = useRef({ lootTaken, onMoved, onLoot, onTalk });
  live.current = { lootTaken, onMoved, onLoot, onTalk };

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const player: PlayerView & { path: Vec2[]; talkTo: Npc | null } = {
      x: initialPos.x,
      y: initialPos.y,
      moving: false,
      walkT: 0,
      facing: 1,
      path: [],
      talkTo: null,
    };
    let hover: Vec2 | null = null;
    let target: Vec2 | null = null;
    let size = { w: 0, h: 0 };
    let raf = 0;
    let last = performance.now();
    let time = 0;
    const pickedThisSession = new Set<string>();

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const r = canvas.getBoundingClientRect();
      size = { w: r.width, h: r.height };
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    /** Mouse position → tile under it, using the same camera math as `render`. */
    const tileAt = (e: MouseEvent): Vec2 => {
      const r = canvas.getBoundingClientRect();
      const cam = tileToScreen(player.x, player.y);
      const wx = e.clientX - r.left - (size.w / 2 - cam.x);
      const wy = e.clientY - r.top - (size.h / 2 - cam.y + 20);
      const t = screenToTile(wx, wy);
      return { x: Math.round(t.x), y: Math.round(t.y) };
    };

    const onMove = (e: MouseEvent) => {
      hover = tileAt(e);
    };
    const onLeave = () => {
      hover = null;
    };
    const onClick = (e: MouseEvent) => {
      const t = tileAt(e);
      const npc = world.npcs.find((n) => n.x === t.x && n.y === t.y) ?? null;
      const dest = npc ? adjacentWalkable(world, npc, player) : t;
      if (!dest) return;
      const path = findPath(world, player, dest);
      if (!path) return;
      player.path = path;
      player.talkTo = npc;
      target = dest;
      if (!path.length && npc) {
        player.talkTo = null;
        live.current.onTalk(npc);
      }
    };
    canvas.addEventListener('mousemove', onMove);
    canvas.addEventListener('mouseleave', onLeave);
    canvas.addEventListener('click', onClick);

    const step = (dt: number) => {
      const wasMoving = player.moving;
      const keys = keysRef.current;
      // Screen-aligned WASD on an isometric grid: "up" is −x −y.
      let kx = 0;
      let ky = 0;
      if (keys.has('w') || keys.has('arrowup')) (kx -= 1), (ky -= 1);
      if (keys.has('s') || keys.has('arrowdown')) (kx += 1), (ky += 1);
      if (keys.has('a') || keys.has('arrowleft')) (kx -= 1), (ky += 1);
      if (keys.has('d') || keys.has('arrowright')) (kx += 1), (ky -= 1);

      if (kx || ky) {
        player.path = [];
        player.talkTo = null;
        target = null;
        const len = Math.hypot(kx, ky);
        const nx = player.x + (kx / len) * SPEED * dt;
        const ny = player.y + (ky / len) * SPEED * dt;
        const ok = (x: number, y: number) => walkable(world, Math.round(x), Math.round(y));
        if (ok(nx, ny)) (player.x = nx), (player.y = ny);
        else if (ok(nx, player.y)) player.x = nx;
        else if (ok(player.x, ny)) player.y = ny;
        player.moving = true;
        player.facing = kx - ky >= 0 ? 1 : -1;
      } else if (player.path.length) {
        const next = player.path[0];
        const dx = next.x - player.x;
        const dy = next.y - player.y;
        const dist = Math.hypot(dx, dy);
        const move = SPEED * dt;
        if (dist <= move) {
          player.x = next.x;
          player.y = next.y;
          player.path.shift();
        } else {
          player.x += (dx / dist) * move;
          player.y += (dy / dist) * move;
        }
        player.facing = dx - dy >= 0 ? 1 : -1;
        player.moving = true;
        if (!player.path.length) {
          target = null;
          if (player.talkTo) {
            live.current.onTalk(player.talkTo);
            player.talkTo = null;
          }
        }
      } else {
        player.moving = false;
      }
      if (player.moving) player.walkT += dt;

      const tx = Math.round(player.x);
      const ty = Math.round(player.y);
      for (const spot of world.loot) {
        if (spot.x === tx && spot.y === ty && !live.current.lootTaken.has(spot.id) && !pickedThisSession.has(spot.id)) {
          pickedThisSession.add(spot.id);
          live.current.onLoot(spot);
        }
      }
      if (wasMoving && !player.moving) {
        live.current.onMoved({ x: Math.round(player.x * 100) / 100, y: Math.round(player.y * 100) / 100 });
      }
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      // Do no work while the window is hidden or this tool is not on screen.
      if (document.visibilityState === 'hidden' || size.w === 0) return;
      time += dt;
      step(dt);
      render(ctx, { world, player, lootTaken: live.current.lootTaken, hover, target, time }, size.w, size.h);
    };
    raf = requestAnimationFrame(frame);

    return () => {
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
