import { useEffect, useRef, type MutableRefObject } from 'react';
import { GAME_MONO } from '../fonts';
import type { Vec2 } from '../data/model';
import { ACCEL, advancePhase, approachSpeed, arrivalSpeed, DECEL, IDLE_SPEED, MAX_SPEED, settlePhase } from './anim/motion';
import { loadSheetImages } from './characters';
import { MonsterField, type Monster } from './monsters';
import { applyWorldState, canBuildAt } from './building';
import { footprint as footprintOf } from '../sim/building';
import { pickNodeSpot } from './nodeSpots';
import { ChestField, type Chest } from './chests';
import { CONTENT } from '../sim/content';
import { bossAvailable, damageDealt, damageTaken, effectSum } from '../sim/combat';
import { PIXEL_SCALE, initialQuality, nativeScale, qualityScales, stepQuality, type RenderQuality } from './quality';
import { Renderer, type FrameState, type PlayerView } from './renderer';
import { plotAt } from '../sim/village';
import { adjacentWalkable, findPath, walkable, type Npc, type World } from './world';
import { npcAtTile, stepNpcs } from './npcMotion';

/** Effects the React layer can trigger in the canvas (level-up text, potion heal…). */
export interface GameFx {
  floatText(text: string, color: string): void;
  /** Keyboard free cursor (Shift + direction): moves one tile in screen direction. */
  moveCursor(dx: number, dy: number): void;
  /** Hides the free cursor; returns whether one was shown. */
  clearCursor(): boolean;
  /** Fishing float on a water tile (null hides it); `bite` shows that a fish is on. */
  setBobber(b: { x: number; y: number; bite: boolean } | null): void;
  /** Uses a combat skill (hotbar key). */
  useSkill(id: string): void;
  /** For the hotbar: where the player is, cooldowns and buffs left (seconds). */
  skillStatus(): { inWilds: boolean; cd: Record<string, number>; guard: number; rally: number; x: number; y: number };
  /** Puts the player at a tile (fainting carries you home); monsters calm down. */
  teleport(x: number, y: number): void;
}

/** What the keyboard target is when it is a monster (for the prompt). */
export interface MonsterHint {
  /** Monster id, or the chest's tier. */
  id?: string;
  kind?: 'chest';
  name: string;
  hp: number;
  maxHp: number;
}

interface Props {
  world: World;
  initialPos: Vec2;
  /** Keys currently held (WASD / arrows), owned by the parent so it controls focus. */
  keysRef: MutableRefObject<Set<string>>;
  /** Draw the FPS / frame-time / render-scale readout (F3). */
  showStats?: boolean;
  /** Countdown labels over crops, workshops and bare nodes. */
  showTimers?: boolean;
  /** Render resolution policy (see quality.ts). */
  quality?: RenderQuality;
  /** Filled in by the canvas while mounted. */
  fxRef?: MutableRefObject<GameFx | null>;
  /** Farm + clock to draw; read every frame, so updates need no re-render. */
  farmRef?: MutableRefObject<FrameState['farm'] | null>;
  /** A plot tile, resource node or workshop was clicked and the player is now next to it. */
  onFarmTile?(tile: Vec2): void;
  /** Whether a tile holds something to interact with besides plot tiles (nodes, workshops). */
  isInteractive?(tile: Vec2): boolean;
  /** The tile under the mouse changed (null = left the canvas). */
  onHoverTile?(tile: Vec2 | null, screen: { x: number; y: number } | null, keyboard?: boolean, monster?: MonsterHint): void;
  /** A monster's swing landed. */
  onHurt?(monster: string, guard: number): void;
  /** A combat skill was triggered: pay for it in the engine; false = refused. */
  onSkill?(skill: string): boolean;
  /** Building: what is being placed (a pen id or buildable id), or null. */
  placing?: string | null;
  /** E / click while placing: put it with its top-left corner at (x, y). */
  onPlace?(what: string, x: number, y: number): void;
  /** The player saw new map cells (fog of war). */
  onExplore?(cells: number[]): void;
  /** A node that is due back has a new spot. */
  onPlaceNode?(node: string, x: number, y: number): void;
  /** A chest was opened (tier). */
  onChest?(tier: string): void;
  /** A monster was defeated by the player. */
  onDefeat?(monster: string): void;
  /** The player reached a named story place. */
  onVisit?(place: string): void;
  onMoved(pos: Vec2): void;
  onTalk(npc: Npc): void;
}

/**
 * The game view: owns the frame loop and the player's live position. React
 * state is only touched on discrete events (stopped moving, picked up loot,
 * talked to someone) so a 60 fps loop never re-renders the React tree.
 */
export function GameCanvas({ world, initialPos, keysRef, showStats = false, showTimers = true, quality: qualityMode = 'sharp', fxRef, farmRef, onFarmTile, isInteractive, onHoverTile, onMoved, onTalk, onHurt, onDefeat, onVisit, onSkill, onChest, onPlaceNode, placing, onPlace, onExplore }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Latest props for the loop without restarting it.
  const live = useRef({ onMoved, onTalk, showStats, showTimers, onFarmTile, onHoverTile, isInteractive, qualityMode, onHurt, onDefeat, onVisit, onSkill, onChest, onPlaceNode, placing, onPlace, onExplore });
  live.current = { onMoved, onTalk, showStats, showTimers, onFarmTile, onHoverTile, isInteractive, qualityMode, onHurt, onDefeat, onVisit, onSkill, onChest, onPlaceNode, placing, onPlace, onExplore };

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const field = new MonsterField(world, CONTENT.combat.monsters, CONTENT.combat.zones);
    let lastCell = { c: -1, r: -1 };
    let lastExploreAt = 0;
    const asked = new Set<number>();
    const chests = new ChestField(world, CONTENT.combat.chests);
    let focusMonster: Monster | null = null;
    let focusChest: Chest | null = null;
    /** Where the placement ghost sits: the free cursor, else the mouse, else the tile in front. */
    const ghostTile = (): Vec2 | null => cursor ?? (kbMode ? aim : hover);
    const tryPlace = (): boolean => {
      const what = live.current.placing;
      const farm = farmRef?.current;
      const t = ghostTile();
      if (!what || !farm || !t) return false;
      live.current.onPlace?.(what, t.x, t.y);
      return true;
    };
    const openChest = (c: Chest) => {
      chests.remove(c);
      renderer.floatText(CONTENT.combat.chests.tiers[c.tier]?.name ?? 'Rương', '#ffd166', c);
      live.current.onChest?.(c.tier);
    };
    let attackCd = 0;
    let attackTarget: Monster | null = null;
    const visited = new Set<string>();
    /** Close enough to hit a monster. */
    const HIT_RANGE = 1.7;
    // Skill state: cooldowns, buffs, brief invulnerability after a dash.
    const cd: Record<string, number> = {};
    const buff = { guard: 0, guardReduce: 0, rally: 0, rallyMult: 1, invuln: 0 };
    const strike = (m: Monster, mult: number, color = '#ffffff') => {
      const v = farmRef?.current?.village;
      if (!v || m.state === 'dead') return;
      const crit = Math.random() < effectSum(v, 'crit', CONTENT);
      const dmg = Math.max(1, Math.round(damageDealt(v, m.kind, CONTENT) * mult * (buff.rally > 0 ? buff.rallyMult : 1) * (crit ? 2 : 1)));
      const killed = field.hit(m, dmg, player);
      renderer.floatText(crit ? `Chí mạng! ${dmg}` : String(dmg), killed ? '#ffd166' : crit ? '#ff9f43' : color, m);
      const burn = effectSum(v, 'burn', CONTENT);
      if (burn && !killed) (m.burn = burn), (m.burnT = 4);
      if (killed) live.current.onDefeat?.(m.kind);
    };
    /** An attack pressed during the cooldown fires the moment it ends (input buffer). */
    let buffered = 0;
    const attack = (m: Monster) => {
      if (m.state === 'dead') return;
      if (attackCd > 0) {
        if (attackCd < 0.25) buffered = 0.25; // pressed just before ready: keep it
        return;
      }
      attackCd = CONTENT.combat.attackCooldown;
      // A short lunge toward the target so a swing feels connected.
      const lx = m.x - player.x;
      const ly = m.y - player.y;
      const ld = Math.hypot(lx, ly);
      if (ld > 1.1) {
        const nx = player.x + (lx / ld) * Math.min(0.35, ld - 1.1);
        const ny = player.y + (ly / ld) * Math.min(0.35, ld - 1.1);
        if (ok(nx, ny)) (player.x = nx), (player.y = ny);
      }
      face(m.x - player.x, m.y - player.y);
      renderer.slash({ x: (m.x + player.x) / 2, y: (m.y + player.y) / 2 });
      strike(m, 1);
    };
    const useSkill = (id: string) => {
      const sk = CONTENT.combat.skills[id];
      const v = farmRef?.current?.village;
      if (!sk || !v || !v.combat.learned.includes(id)) return;
      if ((cd[id] ?? 0) > 0) return renderer.floatText(`${sk.name}: còn ${Math.ceil(cd[id])}s`, '#bfb6a3', player);
      const near = (r: number) => field.list.filter((m) => m.state !== 'dead' && Math.hypot(m.x - player.x, m.y - player.y) <= r);
      const target = focusMonster ?? field.nearest(player, 2.8);
      const needsTarget = sk.effect === 'strike' || sk.effect === 'stun';
      const needsAny = sk.effect === 'sweep' || sk.effect === 'wave';
      if (needsTarget && !target) return renderer.floatText('Không có mục tiêu gần', '#bfb6a3', player);
      if (needsAny && !near(sk.radius ?? 2).length && sk.effect === 'sweep') return renderer.floatText('Không có quái trong tầm', '#bfb6a3', player);
      if (!live.current.onSkill?.(id)) return;
      cd[id] = sk.cooldown;
      const mult = sk.mult ?? 1;
      switch (sk.effect) {
        case 'strike':
          face(target!.x - player.x, target!.y - player.y);
          renderer.slash({ x: (target!.x + player.x) / 2, y: (target!.y + player.y) / 2 });
          strike(target!, mult, '#ffb347');
          break;
        case 'stun':
          face(target!.x - player.x, target!.y - player.y);
          target!.stun = sk.seconds ?? 2;
          renderer.floatText('Choáng!', '#9fd3f0', target!);
          strike(target!, mult, '#9fd3f0');
          break;
        case 'sweep':
          renderer.slash({ x: player.x + 0.6, y: player.y });
          renderer.slash({ x: player.x - 0.6, y: player.y });
          for (const m of near(sk.radius ?? 2)) strike(m, mult, '#ffb347');
          break;
        case 'wave': {
          const dx = dir.x || 1;
          const dy = dir.y || 1;
          const len = Math.hypot(dx, dy);
          const ux = dx / len;
          const uy = dy / len;
          for (let i = 1; i <= (sk.radius ?? 4); i++) renderer.slash({ x: player.x + ux * i, y: player.y + uy * i });
          for (const m of field.list) {
            if (m.state === 'dead') continue;
            const rx = m.x - player.x;
            const ry = m.y - player.y;
            const along = rx * ux + ry * uy;
            const side = Math.abs(rx * -uy + ry * ux);
            if (along > 0 && along <= (sk.radius ?? 4) + 0.5 && side < 0.9) strike(m, mult, '#b8c8ff');
          }
          break;
        }
        case 'dash': {
          const dx = dir.x || 1;
          const dy = dir.y || 1;
          const len = Math.hypot(dx, dy);
          let moved = 0;
          for (let i = 1; i <= 12 * (sk.tiles ?? 3); i++) {
            const nx = player.x + (dx / len) * 0.25;
            const ny = player.y + (dy / len) * 0.25;
            if (!ok(nx, ny)) break;
            player.x = nx;
            player.y = ny;
            moved += 0.25;
            if (moved >= (sk.tiles ?? 3)) break;
          }
          player.path = [];
          buff.invuln = 0.5;
          renderer.floatText('Lướt!', '#9fd3f0', player);
          break;
        }
        case 'guard':
          buff.guard = sk.seconds ?? 4;
          buff.guardReduce = sk.reduce ?? 0.5;
          renderer.floatText('Thủ thế', '#9fd3f0', player);
          break;
        case 'rally':
          buff.rally = sk.seconds ?? 8;
          buff.rallyMult = mult;
          renderer.floatText('Tăng công!', '#ffb347', player);
          break;
        case 'heal':
          renderer.floatText(`+${sk.hp} máu`, '#ff8a8a', player);
          break;
      }
    };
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
    /** Last direction walked on the grid; the keyboard target is the tile in front. */
    const dir = { x: 1, y: 1 };
    /** True after keyboard input, false after mouse input: shows the keyboard target. */
    let kbMode = false;
    let focus: Vec2 | null = null;
    let focusNpc: Npc | null = null;
    let focusKey = '';
    let interactHeld = false;
    /** Free keyboard cursor (Shift + direction), like pointing with the mouse. */
    let cursor: Vec2 | null = null;
    /** Tile directly in front of the player (shown faintly in keyboard mode). */
    let aim: Vec2 | null = null;
    let reported = { x: 0, y: 0, at: 0 };
    let bobber: { x: number; y: number; bite: boolean } | null = null;
    let lastActedKey = '';
    /** Plot tiles swept by a mouse drag, worked in order. */
    let queue: Vec2[] = [];
    let drag: { tiles: Vec2[]; moved: boolean } | null = null;
    let suppressClick = false;
    const isPlot = (t: Vec2) => !!farmRef?.current && plotAt(farmRef.current.village, t.x, t.y) !== null;
    let size = { w: 0, h: 0 };
    let raf = 0;
    let last = performance.now();
    let time = 0;
    const NO_LOOT: ReadonlySet<string> = new Set();

    // Render resolution steps down on slow machines (see quality.ts).
    const scales = qualityScales(window.devicePixelRatio || 1);
    let quality = initialQuality();
    let mode = live.current.qualityMode;
    const fixedScale = (m: RenderQuality) => (m === 'pixel' ? PIXEL_SCALE : m === 'sharp' ? nativeScale(window.devicePixelRatio || 1) : m === 'fast' ? 1 : 0);
    /** Pixel style: drawn at half size and enlarged without smoothing, so every art pixel is a chunky square. */
    const applyStyle = () => {
      canvas.style.imageRendering = mode === 'pixel' ? 'pixelated' : 'auto';
      canvas.style.filter = mode === 'pixel' ? 'saturate(1.14) contrast(1.05)' : '';
    };
    const renderer = new Renderer(world);
    renderer.build(fixedScale(mode) || scales[0]);
    applyStyle();
    // Real sprite sheets (if any are registered) replace placeholder art once decoded.
    let disposed = false;
    void loadSheetImages((id, e) => console.warn(`[village-rpg] could not load sprite sheet "${id}":`, e)).then((imgs) => {
      if (!disposed && imgs.size) renderer.setSheetImages(imgs);
    });
    if (fxRef) {
      fxRef.current = {
        floatText: (text, color) => renderer.floatText(text, color, player),
        moveCursor: (dx, dy) => {
          kbMode = true;
          const from = cursor ?? aim ?? { x: Math.round(player.x), y: Math.round(player.y) };
          cursor = { x: Math.max(0, Math.min(world.width - 1, from.x + dx)), y: Math.max(0, Math.min(world.height - 1, from.y + dy)) };
          focusKey = ''; // force a fresh hint
        },
        setBobber: (b) => {
          bobber = b;
        },
        useSkill,
        skillStatus: () => ({ inWilds: player.x >= world.wildsX - 1, cd: { ...cd }, guard: buff.guard, rally: buff.rally, x: player.x, y: player.y }),
        teleport: (x, y) => {
          player.x = x;
          player.y = y;
          player.path = [];
          player.farmTarget = null;
          player.talkTo = null;
          attackTarget = null;
          vel.x = vel.y = 0;
          field.calm();
        },
        clearCursor: () => {
          const had = cursor !== null;
          cursor = null;
          focusKey = '';
          return had;
        },
      };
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

    /** Work a plot tile / node / workshop: right away if in reach, else walk over first. */
    const goFarm = (t: Vec2): void => {
      player.talkTo = null;
      if (Math.hypot(t.x - player.x, t.y - player.y) <= REACH) {
        player.path = [];
        player.farmTarget = null;
        live.current.onFarmTile?.(t);
        nextQueued();
        return;
      }
      // Plot tiles can be walked on; trees, rocks and workshops are approached from beside.
      const dest = walkable(world, t.x, t.y) ? t : adjacentWalkable(world, t, player);
      const path = dest && findPath(world, player, dest);
      if (!path) return nextQueued();
      player.path = path;
      player.farmTarget = t;
      target = dest;
      renderer.clickAt(t);
    };
    /** After one dragged tile is worked, move on to the next. */
    const nextQueued = () => {
      const t = queue.shift();
      if (t) goFarm(t);
    };

    const onMove = (e: MouseEvent) => {
      const t = tileAt(e);
      const r = canvas.getBoundingClientRect();
      if (kbMode) {
        kbMode = false;
        hover = null; // re-report the mouse tile below
      }
      if (!hover || hover.x !== t.x || hover.y !== t.y) live.current.onHoverTile?.(t, { x: e.clientX - r.left, y: e.clientY - r.top }, false);
      hover = t;
      // Dragging across the field: collect each plot tile swept over.
      if (drag && e.buttons & 1 && isPlot(t) && !drag.tiles.some((q) => q.x === t.x && q.y === t.y)) {
        drag.tiles.push(t);
        drag.moved = true;
      }
    };
    const onDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      kbMode = false;
      const t = tileAt(e);
      drag = isPlot(t) && !npcAtTile(world, t) ? { tiles: [t], moved: false } : null;
    };
    const onUp = () => {
      if (drag?.moved) {
        // A sweep, not a click: work every tile in the order swept.
        suppressClick = true;
        queue = drag.tiles;
        player.farmTarget = null;
        nextQueued();
      }
      drag = null;
    };
    const onLeave = () => {
      hover = null;
      // A dialog opening under a resting mouse fires mouseleave; the keyboard
      // prompt (target, fishing) must stay.
      if (!kbMode) live.current.onHoverTile?.(null, null);
    };
    const onClick = (e: MouseEvent) => {
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      queue = [];
      kbMode = false;
      if (live.current.placing) {
        hover = tileAt(e);
        kbMode = false;
        tryPlace();
        return;
      }
      const t = tileAt(e);
      // A monster under the click: hit it if close, else walk up to it.
      const mon = field.at(t);
      if (mon) {
        player.farmTarget = null;
        player.talkTo = null;
        if (Math.hypot(mon.x - player.x, mon.y - player.y) <= HIT_RANGE) {
          player.path = [];
          attack(mon);
          return;
        }
        const dest = adjacentWalkable(world, { x: Math.round(mon.x), y: Math.round(mon.y) }, player);
        const path = dest && findPath(world, player, dest);
        if (path) (player.path = path), (attackTarget = mon), (target = dest);
        return;
      }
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
      if (isFarmTile(t)) return goFarm(t);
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
    canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);

    const ok = (x: number, y: number) => walkable(world, Math.round(x), Math.round(y));

    /**
     * Keyboard target, by fixed rules (also listed in the H help):
     *  1. a free cursor (Shift + direction) targets its tile;
     *  2. else a resident within reach;
     *  3. else the tile directly in front of you (the direction you last
     *     walked), if there is something to do there;
     *  4. else the plot tile you stand on;
     *  5. else nothing — the faint outline shows where you face.
     */
    const updateFocus = () => {
      const px = Math.round(player.x);
      const py = Math.round(player.y);
      aim = { x: px + dir.x, y: py + dir.y };
      let npc: Npc | null = null;
      let tile: Vec2 | null = null;
      // A monster within reach comes first: it is the one thing that will not wait.
      focusMonster = cursor ? field.at(cursor) : field.nearest(player, HIT_RANGE + 0.3);
      focusChest = focusMonster ? null : cursor ? chests.nearest(cursor, 0.8) : chests.nearest(player, 1.8);
      if (focusMonster) {
        tile = { x: Math.round(focusMonster.x), y: Math.round(focusMonster.y) };
      } else if (focusChest) {
        tile = { x: Math.round(focusChest.x), y: Math.round(focusChest.y) };
      } else if (cursor) {
        npc = npcAtTile(world, cursor);
        tile = cursor;
      } else {
        let nd = 1.6;
        for (const n of world.npcs) {
          const d = Math.hypot(n.x - player.x, n.y - player.y);
          if (d < nd) (npc = n), (nd = d);
        }
        if (npc) tile = { x: Math.round(npc.x), y: Math.round(npc.y) };
        else if (isFarmTile(aim)) tile = aim;
        else if (isPlot({ x: px, y: py })) tile = { x: px, y: py };
      }
      focusNpc = npc;
      focus = tile;
      const key = (cursor ? 'cur:' : '') + (focusMonster ? `mon:${focusMonster.id}:${Math.ceil(focusMonster.hp)}` : focusChest ? `chest:${focusChest.id}` : npc ? `npc:${npc.id}` : tile ? `${tile.x},${tile.y}` : '');
      if (key !== focusKey) {
        focusKey = key;
        if (kbMode) reportFocus();
      }
    };
    /** Keyboard mode: the hover hint follows the target instead of the mouse. */
    const reportFocus = () => {
      if (!focus) return live.current.onHoverTile?.(null, null);
      const p = renderer.tileToView(focus.x, focus.y);
      reported = { x: p.x, y: p.y, at: performance.now() };
      const m = focusMonster;
      const ch = focusChest;
      const mh = m
        ? { id: m.kind, name: CONTENT.combat.monsters[m.kind].name, hp: Math.ceil(m.hp), maxHp: m.maxHp }
        : ch
          ? { id: ch.tier, kind: 'chest' as const, name: CONTENT.combat.chests.tiers[ch.tier]?.name ?? 'Rương', hp: 0, maxHp: 0 }
          : undefined;
      live.current.onHoverTile?.(focus, { x: p.x, y: p.y - (m && CONTENT.combat.monsters[m.kind].boss ? 120 : 50) }, true, mh);
    };
    const interact = () => {
      if (tryPlace()) return;
      lastActedKey = focusKey;
      queue = [];
      player.path = [];
      player.farmTarget = null;
      player.talkTo = null;
      target = null;
      if (focusMonster) {
        attack(focusMonster);
      } else if (focusChest && Math.hypot(focusChest.x - player.x, focusChest.y - player.y) <= 2.2) {
        openChest(focusChest);
      } else if (cursor) {
        // Like a click on the cursor's tile: walk there if needed, then act.
        const t = cursor;
        const npc = focusNpc;
        if (npc) {
          if (Math.hypot(npc.x - player.x, npc.y - player.y) <= TALK_RANGE) live.current.onTalk(npc);
          else {
            const dest = adjacentWalkable(world, { x: Math.round(npc.x), y: Math.round(npc.y) }, player);
            const path = dest && findPath(world, player, dest);
            if (path) (player.path = path), (player.talkTo = npc), (target = dest);
          }
        } else if (isFarmTile(t)) goFarm(t);
        else {
          const path = findPath(world, player, t);
          if (path) (player.path = path), (target = t);
        }
      } else if (focusNpc) live.current.onTalk(focusNpc);
      else if (focus) live.current.onFarmTile?.(focus);
      // The tile changed state (tilled → planted…): refresh its hint.
      if (kbMode) reportFocus();
    };
    /** Turn only on a clear sideways component, so straight up/down moves do not flicker. */
    const face = (dx: number, dy: number) => {
      const side = dx - dy;
      if (Math.abs(side) > 0.15 * Math.hypot(dx, dy)) player.facing = side > 0 ? 1 : -1;
    };

    const step = (dt: number) => {
      const wasMoving = player.moving;
      const fv = farmRef?.current?.village;
      world.openStage = fv?.beacon.stage ?? 0;
      attackCd = Math.max(0, attackCd - dt);
      if (buffered > 0) {
        buffered -= dt;
        if (attackCd === 0) {
          buffered = 0;
          const t = focusMonster ?? field.nearest(player, HIT_RANGE);
          if (t) attack(t);
        }
      }
      for (const k of Object.keys(cd)) cd[k] = Math.max(0, cd[k] - dt);
      buff.guard = Math.max(0, buff.guard - dt);
      buff.rally = Math.max(0, buff.rally - dt);
      buff.invuln = Math.max(0, buff.invuln - dt);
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
          queue = [];
          kbMode = true;
          cursor = null;
          dir.x = Math.sign(kx);
          dir.y = Math.sign(ky);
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
          nextQueued();
        }
        while (move > 0 && player.path.length) {
          const next = player.path[0];
          const dx = next.x - player.x;
          const dy = next.y - player.y;
          const dist = Math.hypot(dx, dy);
          face(dx, dy);
          if (dist > 0.01) (dir.x = Math.sign(Math.round(dx / dist))), (dir.y = Math.sign(Math.round(dy / dist)));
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
            const ft = player.farmTarget;
            player.farmTarget = null;
            live.current.onFarmTile?.(ft);
            nextQueued();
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
      if (farm) {
        // Resource nodes that vanished / came back: keep the map in step, and place the ones due back.
        if (applyWorldState(world, farm.village)) {
          renderer.setStructures();
          renderer.refreshNodes();
        }
        for (const [id, n] of Object.entries(farm.village.nodes)) {
          if (!n.place) continue;
          const at = pickNodeSpot(world, farm.village, id, player);
          if (at) live.current.onPlaceNode?.(id, at.x, at.y);
        }
      }
      if (farm) {
        // Fog of war: the cells around the player become known (reported at most once a second).
        const cell = 8;
        const cols = Math.ceil(world.width / cell);
        const rows = Math.ceil(world.height / cell);
        const pc = Math.floor(player.x / cell);
        const pr = Math.floor(player.y / cell);
        if (pc !== lastCell.c || pr !== lastCell.r || performance.now() - lastExploreAt > 1500) {
          const fresh: number[] = [];
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
            const c = pc + dc;
            const r = pr + dr;
            if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
            const i = r * cols + c;
            if (farm.village.explored[i] !== '1' && !asked.has(i)) fresh.push(i);
          }
          lastCell = { c: pc, r: pr };
          lastExploreAt = performance.now();
          if (fresh.length) {
            for (const i of fresh) asked.add(i);
            live.current.onExplore?.(fresh);
          }
        }
      }
      if (farm) stepNpcs(world, farm.content, farm.village.gameMs, player, dt);
      if (farm) {
        const v = farm.village;
        chests.update(dt, player);
        field.update(dt, player, {
          night: renderer.night > 0.5,
          bossAvailable: (k) => bossAvailable(v, k, CONTENT),
          onBurnKill: (m) => live.current.onDefeat?.(m.kind),
          onHit: (m) => {
            if (buff.invuln > 0) return renderer.floatText('Né!', '#9fd3f0', player);
            if (Math.random() < effectSum(v, 'dodge', CONTENT)) return renderer.floatText('Né!', '#9fd3f0', player);
            const thorns = effectSum(v, 'thorns', CONTENT);
            if (thorns && m.state !== 'dead' && field.hit(m, thorns, player)) live.current.onDefeat?.(m.kind);
            else if (thorns) renderer.floatText(`Phản ${thorns}`, '#ffb347', m);
            const g = buff.guard > 0 ? buff.guardReduce : 0;
            renderer.floatText(`-${Math.max(1, Math.round(damageTaken(v, m.kind, CONTENT) * (1 - g)))}`, '#ff6b5b', player);
            live.current.onHurt?.(m.kind, g);
          },
        });
        for (const pl of world.places) {
          const near = Math.hypot(pl.x - player.x, pl.y - player.y) <= pl.r;
          if (near && !visited.has(pl.id)) {
            visited.add(pl.id);
            live.current.onVisit?.(pl.id);
          } else if (!near) visited.delete(pl.id);
        }
      }
      if (attackTarget) {
        const m = attackTarget;
        if (m.state === 'dead') attackTarget = null;
        else if (Math.hypot(m.x - player.x, m.y - player.y) <= HIT_RANGE) {
          player.path = [];
          target = null;
          attackTarget = null;
          attack(m);
        } else if (!player.path.length) attackTarget = null;
      }
      updateFocus();
      // E / Space / Enter: act on the target. Held while walking along a row,
      // it works each new plot tile stepped in front of (like a mouse sweep).
      const tap = keys.delete('tap');
      const down = tap || keys.has('e') || keys.has(' ') || keys.has('enter');
      if (down) kbMode = true;
      if (down && (focus || focusNpc)) {
        if (!interactHeld || tap) interact();
        else if (focusMonster) attack(focusMonster); // held: keep swinging
        else if (!cursor && !focusNpc && focus && focusKey !== lastActedKey && isPlot(focus)) interact();
      }
      interactHeld = down;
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
      if (kbMode && focus) {
        // The camera follows the player: keep the prompt on its tile.
        const p = renderer.tileToView(focus.x, focus.y);
        if (Math.hypot(p.x - reported.x, p.y - reported.y) > 3 && now - reported.at > 80) reportFocus();
      }
      renderer.render(ctx, { ghost: (() => {
        const what = live.current.placing;
        const t = ghostTile();
        const farm2 = farmRef?.current;
        const f = what ? footprintOf(what, CONTENT) : null;
        if (!what || !t || !f || !farm2) return null;
        return { what, x: t.x, y: t.y, w: f.w, h: f.h, ok: canBuildAt(world, farm2.village, what, t.x, t.y).ok };
      })(), chests: chests.list, focusChest: kbMode ? focusChest : null, monsters: field.list, focusMonster: kbMode ? focusMonster : null, world, player, lootTaken: NO_LOOT, hover: kbMode ? null : hover, target, focus: kbMode ? focus : null, cursor: kbMode ? cursor : null, aim: kbMode && !cursor ? aim : null, timers: live.current.showTimers, bobber, queue: drag?.moved ? drag.tiles : queue, time, dt, farm: farmRef?.current ?? undefined }, size.w, size.h);
      const work = performance.now() - t0;

      // `canvas.dataset.forceScale` (settable from DevTools) pins the render
      // scale for profiling; otherwise adapt. A long gap (tab switch,
      // breakpoint) says nothing about render cost, so it is ignored.
      if (live.current.qualityMode !== mode) {
        // Setting changed: start the new policy from its best scale.
        mode = live.current.qualityMode;
        quality = initialQuality();
        renderer.build(fixedScale(mode) || scales[0]);
        applyStyle();
        resize();
        justRebuilt = true;
        return;
      }
      const forced = Number(canvas.dataset.forceScale) || fixedScale(mode);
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
        ctx.fillText(`scale ${renderer.scale}x ${mode}  particles ${renderer.particles.count}`, size.w - 204, size.h - 22);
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
      canvas.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      // Remember where the player stood even if they were mid-walk.
      live.current.onMoved({ x: Math.round(player.x * 100) / 100, y: Math.round(player.y * 100) / 100 });
    };
    // initialPos is read once per mount; the parent remounts (key) to teleport.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world, keysRef]);

  return <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block', cursor: 'pointer' }} />;
}
