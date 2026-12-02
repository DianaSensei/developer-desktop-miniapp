import { useEffect, useRef, type MutableRefObject } from 'react';
import { GAME_MONO } from '../fonts';
import type { Vec2 } from '../data/model';
import { ACCEL, advancePhase, approachSpeed, arrivalSpeed, DECEL, IDLE_SPEED, MAX_SPEED, settlePhase } from './anim/motion';
import { loadSheetImages } from './characters';
import { MonsterField, type Monster, type MonsterEnv } from './monsters';
import { screenAngle } from './combatFx';
import type { PoseKind } from './renderer';
import { Scene3D } from './scene3d';
import { ELEV_PX, getZoom, setElevation, setViewAngle, setZoom, setViewPivot, sideOf, unrotateDelta } from './iso';
import { elevationAt, hasHills, slopeAlong } from './terrain';
import { applyWorldState, canBuildAt, placement } from './building';
import { footprint as footprintOf } from '../sim/building';
import { pickNodeSpot } from './nodeSpots';
import { ChestField, type Chest } from './chests';
import { CONTENT } from '../sim/content';
import { ROOK_EVERY, ROOK_RANGE, ROOK_SHARE, bossAvailable, damageDealt, damageTaken, effectSum, scaleSkill, skillLevelOf } from '../sim/combat';
import { PIXEL_SCALE, initialQuality, nativeScale, qualityScales, stepQuality, type RenderQuality } from './quality';
import { convexHull, Renderer, type FrameState, type PlayerView } from './renderer';
import { plotAt } from '../sim/village';
import { adjacentWalkable, findPath, walkable, type Npc, type World } from './world';
import { npcAtTile, stepNpcs } from './npcMotion';

/** Effects the React layer can trigger in the canvas (level-up text, potion heal…). */
/** What the hotbar needs every few frames. */
export interface SkillStatus {
  inWilds: boolean;
  cd: Record<string, number>;
  guard: number;
  rally: number;
  invuln: number;
  /** Parry window and haste (frenzy) seconds left. */
  parry: number;
  haste: number;
  /** Health share (0–1) of the monster a skill would hit now, or null. */
  targetHp: number | null;
  x: number;
  y: number;
  dodgeCd: number;
  combo: number;
  comboLeft: number;
  lastCast: { id: string; at: number };
  fail: { id: string; reason: string; at: number };
  /** Where the wanderer faces (a tile direction), for the map arrow. */
  dir: { x: number; y: number };
  /** Living monsters and the chests lying about, for the maps. */
  mon: { x: number; y: number; boss: boolean }[];
  chests: { x: number; y: number; tier: string }[];
}

export interface GameFx {
  floatText(text: string, color: string, big?: boolean): void;
  /** Keyboard free cursor (Shift + direction): moves one tile in screen direction. */
  moveCursor(dx: number, dy: number): void;
  /** Hides the free cursor; returns whether one was shown. */
  clearCursor(): boolean;
  /** Fishing float on a water tile (null hides it); `bite` shows that a fish is on. */
  setBobber(b: { x: number; y: number; bite: boolean } | null): void;
  /** Uses a combat skill (hotbar key). */
  useSkill(id: string): void;
  /** For the hotbar: where the player is, cooldowns and buffs left (seconds). */
  skillStatus(): SkillStatus;
  /** The roll (X). */
  dodge(): void;
  /** Turns the view a quarter turn (Shift + Q / E): +1 clockwise, −1 the other way. Only with the 3D world. */
  rotateView(dir: 1 | -1): void;
  /** Zoom the camera by a step (positive = closer); 0 resets. 3D only. */
  zoomBy(step: number): void;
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
  onHurt?(monster: string, guard: number, mult?: number): void;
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
  /** The roll was used: pay for it in the engine; false = refused. */
  onDodge?(): boolean;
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
export function GameCanvas({ world, initialPos, keysRef, showStats = false, showTimers = true, quality: qualityMode = 'sharp', fxRef, farmRef, onFarmTile, isInteractive, onHoverTile, onMoved, onTalk, onHurt, onDefeat, onVisit, onSkill, onChest, onPlaceNode, placing, onPlace, onExplore, onDodge }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const host3dRef = useRef<HTMLDivElement>(null);
  // Latest props for the loop without restarting it.
  const live = useRef({ onMoved, onTalk, showStats, showTimers, onFarmTile, onHoverTile, isInteractive, qualityMode, onHurt, onDefeat, onVisit, onSkill, onChest, onPlaceNode, placing, onPlace, onExplore, onDodge });
  live.current = { onMoved, onTalk, showStats, showTimers, onFarmTile, onHoverTile, isInteractive, qualityMode, onHurt, onDefeat, onVisit, onSkill, onChest, onPlaceNode, placing, onPlace, onExplore, onDodge };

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
    /** Place at a given tile (drag-painting paths, fences, flowers, ponds…). */
    const placeAtTile = (t: Vec2): void => {
      const what = live.current.placing;
      if (what && farmRef?.current) live.current.onPlace?.(what, t.x, t.y);
    };
    let painting: { last: Vec2; moved: boolean } | null = null;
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
    let rookCd = 4;
    let attackTarget: Monster | null = null;
    const visited = new Set<string>();
    /** Close enough to hit a monster. */
    const BASE_RANGE = 2.1;
    let HIT_RANGE = BASE_RANGE;
    /** A monster this close is chased down when you press attack with nothing in reach. */
    const SEEK_RANGE = 4.6;
    // Combat state: skill cooldowns, buffs, the combo chain, the roll, hit-stop (a freeze of a few frames on impact).
    const cd: Record<string, number> = {};
    const buff = { guard: 0, guardReduce: 0, rally: 0, rallyMult: 1, invuln: 0, parry: 0, parryMult: 1.5, haste: 0, hasteMult: 1 };
    const combo = { n: 0, t: 0 };
    let dodgeCd = 0;
    /** The body's current action, for the animation: swing/thrust/spin/smash (attacks), roll, hurt, cast. */
    const pose = { kind: 'none' as PoseKind, t: 0, dur: 0.2, ang: 0, flip: 1 as 1 | -1, tool: undefined as string | undefined };
    const setPose = (kind: PoseKind, dur: number, ang = 0, flip: 1 | -1 = 1) => {
      pose.kind = kind;
      pose.t = 0;
      pose.dur = dur;
      pose.ang = ang;
      pose.flip = flip;
      pose.tool = undefined;
    };
    const weaponType = () => {
      const k = farmRef?.current?.village.combat.equip.weapon;
      return (k && CONTENT.goods.get(k)?.gear?.type) || 'sword';
    };
    let hitStop = 0;
    let lastCast = { id: '', at: 0 };
    let fail = { id: '', reason: '', at: 0 };
    /** A burst of velocity (tiles/s) that fades: lunges, rolls, dashes and knockback. */
    const imp = { x: 0, y: 0 };
    const impulse = (dx: number, dy: number, distance: number) => {
      const l = Math.hypot(dx, dy) || 1;
      const v0 = distance * 10; // it decays at e^(-10 t): total distance = v0 / 10
      imp.x = (dx / l) * v0;
      imp.y = (dy / l) * v0;
    };
    const failWith = (id: string, reason: string) => {
      const now = performance.now();
      // The slot shakes every time; the floating text only once in a while (it would pile up).
      if (reason !== fail.reason || now - fail.at > 900) renderer.floatText(reason, '#ff9f8a', player);
      fail = { id, reason, at: now };
    };
    /** The direction the player is heading or facing, as a tile vector. */
    const heading = (): Vec2 => {
      const keys = keysRef.current;
      let kx = 0;
      let ky = 0;
      if (keys.has('w') || keys.has('arrowup')) (kx -= 1), (ky -= 1);
      if (keys.has('s') || keys.has('arrowdown')) (kx += 1), (ky += 1);
      if (keys.has('a') || keys.has('arrowleft')) (kx -= 1), (ky += 1);
      if (keys.has('d') || keys.has('arrowright')) (kx += 1), (ky -= 1);
      ({ x: kx, y: ky } = unrotateDelta(kx, ky));
      if (kx || ky) return { x: kx, y: ky };
      return { x: dir.x || 1, y: dir.y || 1 };
    };
    const COLORS = { gold: '#ffe9a3', orange: '#ffb347', blue: '#8fd3ff', white: '#ffffff', red: '#ff6b5b', green: '#7bd88f' };
    /** A monster died: only zone monsters give rewards (summoned ones are just gone). */
    const defeated = (m: Monster) => {
      if (!m.owner) live.current.onDefeat?.(m.kind);
    };
    /** What the monsters ask of the game: damage to the player, effects, deaths. */
    const monsterEnv: MonsterEnv = {
      get night() {
        return renderer.night > 0.5;
      },
      bossAvailable: (k) => {
        const v = farmRef?.current?.village;
        return !!v && bossAvailable(v, k, CONTENT);
      },
      onBurnKill: (m) => defeated(m),
      onEvent: (kind, m, atk) => {
        const fx = renderer.cfx;
        const big = !!CONTENT.combat.monsters[m.kind].boss;
        if (kind === 'fire') fx.pop(m, '#c9a8ff', 0.8);
        else if (kind === 'slam') {
          const r = (atk?.radius ?? 1.5) + 0.2;
          fx.ring(m, r, '#ff8a5b', 0.45);
          fx.burst(m, '#c9b18a', big ? 14 : 8, 110, 40, 0.5, 2.4);
          fx.kick(big ? 6 : 3);
        } else if (kind === 'swing') fx.pop(m, '#ffd0c0', 0.7);
        else if (kind === 'leap' || kind === 'dash') fx.burst(m, '#d8d2c0', 6, 60, 30, 0.35, 2);
        else if (kind === 'summon') {
          fx.ring(m, 2.2, '#b48cff', 0.6);
          renderer.floatText('Triệu hồi!', '#c9a8ff', m, true);
        } else if (kind === 'enrage') {
          fx.ring(m, 3, '#ff3b3b', 0.7);
          fx.kick(8);
          fx.white = 0.6;
          renderer.floatText('Nổi điên!', '#ff5a4a', m, true);
        } else if (kind === 'stagger') {
          fx.pop(m, '#ffe9a3', 1.1);
          renderer.floatText('Choáng!', '#ffe9a3', m);
        }
      },
      onHit: (m, mult) => {
        const v = farmRef?.current?.village;
        if (!v) return;
        const fx = renderer.cfx;
        // A parry turns the blow back on whoever threw it.
        if (buff.parry > 0) {
          buff.parry = 0;
          renderer.floatText('Phản đòn!', '#ffe9a3', player, true);
          fx.ring(player, 1.6, '#ffe9a3', 0.45);
          fx.kick(5);
          hitStop = Math.max(hitStop, 0.09);
          if (m.state !== 'dead') {
            m.stun = Math.max(m.stun, 1.5);
            m.state = 'chase';
            m.atk = null;
            strike(m, buff.parryMult, '#ffe9a3', { heavy: true, force: 7 });
          }
          return;
        }
        // Rolling through a blow: no damage, and a short reward for the timing.
        if (buff.invuln > 0) {
          renderer.floatText('Né hoàn hảo!', '#9fd3f0', player, true);
          fx.pop(player, '#9fd3f0', 1.1);
          if (buff.rally < 2.5) (buff.rally = 2.5), (buff.rallyMult = Math.max(buff.rallyMult, 1.3));
          hitStop = Math.max(hitStop, 0.05);
          return;
        }
        if (Math.random() < effectSum(v, 'dodge', CONTENT)) return renderer.floatText('Né!', '#9fd3f0', player);
        const thorns = effectSum(v, 'thorns', CONTENT);
        if (thorns && m.state !== 'dead' && field.hit(m, thorns, player, 3, { env: monsterEnv })) defeated(m);
        else if (thorns) renderer.floatText(`Phản ${thorns}`, '#ffb347', m);
        const g = buff.guard > 0 ? buff.guardReduce : 0;
        const dmg = Math.max(1, Math.round(damageTaken(v, m.kind, CONTENT) * mult * (1 - g)));
        // Feedback: a heavier flash, shake and a shove for a harder blow; the shield shows what it absorbed.
        const boss = CONTENT.combat.monsters[m.kind].boss;
        renderer.floatText(g > 0 ? `Chặn −${dmg}` : `-${dmg}`, g > 0 ? '#9fd3f0' : '#ff6b5b', player, true);
        fx.hurt = Math.max(fx.hurt, g > 0 ? 0.35 : 1);
        fx.kick((g > 0 ? 3 : boss ? 9 : 6) * Math.min(1.6, mult));
        fx.burst(player, g > 0 ? '#bfe6ff' : '#ff6b5b', 10, 90, 50);
        hitStop = Math.max(hitStop, boss ? 0.09 : 0.06);
        setPose('hurt', 0.3, screenAngle(m.x - player.x, m.y - player.y));
        live.current.onHurt?.(m.kind, g, mult);
      },
    };
    /** One blow lands: damage, impact effects, shake and a hit-stop scaled to how hard it was. */
    const strike = (m: Monster, mult: number, color = COLORS.white, opts: { force?: number; heavy?: boolean; bleed?: boolean } = {}) => {
      const v = farmRef?.current?.village;
      if (!v || m.state === 'dead') return;
      const mdef = CONTENT.combat.monsters[m.kind];
      // Accuracy offsets the monster's evade; a miss still gives a little shove.
      if (Math.random() < Math.max(0, (mdef.evade ?? 0) - effectSum(v, 'accuracy', CONTENT))) {
        renderer.floatText('Trượt!', '#c9d3dd', m);
        renderer.cfx.pop(m, '#c9d3dd', 0.6);
        return;
      }
      const crit = Math.random() < effectSum(v, 'crit', CONTENT);
      const critMult = 2 + effectSum(v, 'critDmg', CONTENT);
      const dmg = Math.max(1, Math.round(damageDealt(v, m.kind, CONTENT) * mult * (buff.rally > 0 ? buff.rallyMult : 1) * (crit ? critMult : 1)));
      const bleedChance = effectSum(v, 'bleed', CONTENT);
      const bleeding = !!opts.bleed || (!!bleedChance && Math.random() < bleedChance);
      const killed = field.hit(m, dmg, player, (opts.force ?? 4.5 + mult * 1.5) * (1 + effectSum(v, 'knock', CONTENT)), { bleed: bleeding ? Math.max(1, Math.round(dmg * 0.25)) : 0, env: monsterEnv });
      if (bleeding && !killed) renderer.floatText('Chảy máu', '#ff4d4d', m);
      const big = crit || opts.heavy || dmg >= 20;
      renderer.floatText(crit ? `Chí mạng! ${dmg}` : String(dmg), killed ? '#ffd166' : crit ? '#ff9f43' : color, m, big);
      const fx = renderer.cfx;
      fx.burst(m, crit ? COLORS.orange : color, crit || opts.heavy ? 12 : 6, 100 + mult * 20, 50);
      fx.pop(m, crit ? COLORS.orange : COLORS.gold, crit || opts.heavy ? 1.3 : 0.9);
      fx.kick(1.6 + (crit ? 2 : 0) + (opts.heavy ? 2.5 : 0) + (killed ? 2.5 : 0));
      hitStop = Math.max(hitStop, 0.035 + (crit ? 0.03 : 0) + (opts.heavy ? 0.03 : 0) + (killed ? 0.05 : 0));
      if (opts.heavy || (killed && CONTENT.combat.monsters[m.kind].boss)) fx.white = 1;
      const burn = effectSum(v, 'burn', CONTENT);
      if (burn && !killed) (m.burn = burn), (m.burnT = 4);
      if (killed) {
        fx.ring(m, 1.6, COLORS.gold, 0.45);
        fx.burst(m, COLORS.gold, 16, 140, 90, 0.7, 2.6);
        defeated(m);
      }
    };
    /** An attack pressed during the cooldown fires the moment it ends (input buffer). */
    let buffered = 0;
    const attack = (m: Monster) => {
      if (m.state === 'dead') return;
      if (attackCd > 0) {
        if (attackCd < 0.2) buffered = 0.25; // pressed just before ready: keep it
        return;
      }
      {
        const v0 = farmRef?.current?.village;
        attackCd = CONTENT.combat.attackCooldown / Math.max(0.4, 1 + (v0 ? effectSum(v0, 'speed', CONTENT) : 0) + (buff.haste > 0 ? buff.hasteMult - 1 : 0));
      }
      // Combo: swings in quick succession chain; the last one hits harder and shakes the screen.
      const cfg = CONTENT.combat.combo;
      combo.n = combo.t > 0 ? Math.min(cfg.hits, combo.n + 1) : 1;
      combo.t = cfg.window;
      const last = combo.n === cfg.hits;
      const mult = cfg.mult[combo.n - 1];
      const lx = m.x - player.x;
      const ly = m.y - player.y;
      face(lx, ly);
      const ang = screenAngle(lx, ly);
      // Each swing of the chain comes from the other side.
      const flip = combo.n % 2 ? 1 : -1;
      setPose(weaponType() === 'spear' ? 'thrust' : weaponType() === 'hammer' ? 'smash' : 'swing', Math.min(0.3, CONTENT.combat.attackCooldown * 0.9), ang, flip as 1 | -1);
      renderer.cfx.arc(player, ang + flip * 0.25, last ? 34 : 26, last ? COLORS.orange : COLORS.gold, last ? 0.26 : 0.2, last ? 3.1 : 2.3, last ? 7 : 5);
      strike(m, mult, last ? COLORS.orange : COLORS.white, { heavy: last, force: (last ? 8 : 4.5) * (buff.haste > 0 ? 1.4 : 1) });
      if (last) renderer.floatText(`Liên hoàn ×${cfg.hits}!`, COLORS.orange, player, true);
    };
    /** Why a skill cannot be used now, or null. Chosen target is returned through `out`. */
    const useSkill = (id: string) => {
      const base = CONTENT.combat.skills[id];
      const v = farmRef?.current?.village;
      if (!base || !v || !v.combat.learned.includes(id)) return;
      const sk = scaleSkill(base, skillLevelOf(v, id)); // the level makes it stronger, longer and quicker to come back
      if ((cd[id] ?? 0) > 0) return failWith(id, `${sk.name}: còn ${Math.ceil(cd[id])}s`);
      const near = (r: number) => field.list.filter((m) => m.state !== 'dead' && Math.hypot(m.x - player.x, m.y - player.y) <= r);
      const target = focusMonster ?? field.nearest(player, 3.8);
      const needsTarget = sk.effect === 'strike' || sk.effect === 'stun' || sk.effect === 'rend' || sk.effect === 'execute';
      if (needsTarget && !target) return failWith(id, 'Không có mục tiêu gần');
      if ((sk.effect === 'sweep' || sk.effect === 'quake') && !near(sk.radius ?? 2).length) return failWith(id, 'Không có quái trong tầm');
      if (sk.effect === 'execute' && target && target.hp / target.maxHp > (sk.below ?? 0.4)) return failWith(id, `Mục tiêu còn quá khỏe (dưới ${Math.round((sk.below ?? 0.4) * 100)}% máu)`);
      if (!live.current.onSkill?.(id)) return failWith(id, 'Không đủ thể lực');
      cd[id] = sk.cooldown;
      lastCast = { id, at: performance.now() };
      const mult = sk.mult ?? 1;
      const fx = renderer.cfx;
      {
        const tgt = target ? screenAngle(target.x - player.x, target.y - player.y) : screenAngle(heading().x, heading().y);
        const k = sk.effect;
        if (k === 'strike' || k === 'rend' || k === 'execute' || k === 'wave') setPose('swing', 0.32, tgt, 1);
        else if (k === 'lunge' || k === 'dash') setPose('thrust', 0.35, tgt);
        else if (k === 'sweep') setPose('spin', 0.45, 0);
        else if (k === 'quake' || k === 'stun') setPose('smash', 0.45, tgt);
        else setPose('cast', 0.5, 0);
      }
      switch (sk.effect) {
        case 'strike': {
          const lx = target!.x - player.x;
          const ly = target!.y - player.y;
          face(lx, ly);
          const ang = screenAngle(lx, ly);
          fx.arc(player, ang, 40, COLORS.orange, 0.3, 3.6, 9);
          fx.ring(target!, 1.5, COLORS.orange, 0.4);
          fx.kick(3);
          strike(target!, mult, COLORS.orange, { heavy: true, force: 10 });
          break;
        }
        case 'stun': {
          face(target!.x - player.x, target!.y - player.y);
          target!.stun = sk.seconds ?? 2;
          fx.ring(target!, 1.8, COLORS.blue, 0.5);
          fx.burst(target!, COLORS.blue, 10, 80, 60);
          renderer.floatText('Choáng!', COLORS.blue, target!, true);
          strike(target!, mult, COLORS.blue, { heavy: true, force: 3 });
          break;
        }
        case 'rend': {
          const lx = target!.x - player.x;
          const ly = target!.y - player.y;
          face(lx, ly);
          fx.arc(player, screenAngle(lx, ly), 36, '#ff4d4d', 0.28, 3.2, 8);
          strike(target!, mult, '#ff6b6b', { heavy: true, force: 5, bleed: true });
          break;
        }
        case 'execute': {
          const lx = target!.x - player.x;
          const ly = target!.y - player.y;
          face(lx, ly);
          fx.arc(player, screenAngle(lx, ly), 44, '#ffd1d1', 0.34, 3.6, 10);
          fx.ring(target!, 1.8, '#ff3b3b', 0.5);
          fx.white = 0.5;
          strike(target!, mult, '#ff9b9b', { heavy: true, force: 9 });
          break;
        }
        case 'quake': {
          const r = sk.radius ?? 2.6;
          fx.ring(player, r + 0.3, '#c9b18a', 0.5, 0.4);
          fx.ring(player, r * 0.6, '#ffb347', 0.35, 0.4);
          fx.burst(player, '#b8a27c', 18, 140, 50, 0.6, 3);
          fx.kick(8);
          hitStop = Math.max(hitStop, 0.08);
          for (const m of near(r)) {
            m.stun = Math.max(m.stun, sk.seconds ?? 1.2);
            strike(m, mult, '#ffb347', { heavy: true, force: 10 });
          }
          break;
        }
        case 'lunge': {
          const h = heading();
          const l = Math.hypot(h.x, h.y) || 1;
          const ux = h.x / l;
          const uy = h.y / l;
          const tiles = sk.tiles ?? 4;
          face(ux, uy);
          fx.streak(player, { x: player.x + ux * tiles, y: player.y + uy * tiles }, '#bfe6ff', 0.35);
          fx.arc(player, screenAngle(ux, uy), 36, COLORS.blue, 0.3, 3.2, 8);
          buff.invuln = Math.max(buff.invuln, 0.5);
          impulse(ux, uy, tiles);
          for (const m of field.list) {
            if (m.state === 'dead') continue;
            const rx = m.x - player.x;
            const ry = m.y - player.y;
            const along = rx * ux + ry * uy;
            const side = Math.abs(rx * -uy + ry * ux);
            if (along > -0.3 && along <= tiles + 0.8 && side < 1.1) strike(m, mult, '#bfe6ff', { heavy: true, force: 6 });
          }
          break;
        }
        case 'parry':
          buff.parry = sk.seconds ?? 0.7;
          buff.parryMult = mult;
          fx.ring(player, 1.3, '#ffe9a3', 0.35);
          renderer.floatText('Giữ thế!', '#ffe9a3', player);
          break;
        case 'frenzy':
          buff.haste = sk.seconds ?? 6;
          buff.hasteMult = mult;
          fx.ring(player, 1.6, '#ffd166', 0.5);
          fx.burst(player, '#ffd166', 14, 80, 80, 0.7);
          renderer.floatText(`Đánh nhanh +${Math.round((mult - 1) * 100)}%`, '#ffd166', player, true);
          break;
        case 'sweep': {
          const r = sk.radius ?? 2;
          fx.ring(player, r + 0.4, COLORS.orange, 0.42, 0.4);
          fx.arc(player, 0, 30, COLORS.gold, 0.3, Math.PI * 2, 8);
          fx.kick(4);
          for (const m of near(r)) strike(m, mult, COLORS.orange, { heavy: true, force: 9 });
          break;
        }
        case 'wave': {
          const h = heading();
          const l = Math.hypot(h.x, h.y) || 1;
          const ux = h.x / l;
          const uy = h.y / l;
          face(ux, uy);
          const len = sk.radius ?? 4;
          fx.wave(player, ux, uy, len + 0.5, '#9ab8ff', 0.4);
          for (let i = 1; i <= len; i++) fx.burst({ x: player.x + ux * i, y: player.y + uy * i }, '#bcd0ff', 3, 50, 30, 0.5);
          fx.kick(3);
          for (const m of field.list) {
            if (m.state === 'dead') continue;
            const rx = m.x - player.x;
            const ry = m.y - player.y;
            const along = rx * ux + ry * uy;
            const side = Math.abs(rx * -uy + ry * ux);
            if (along > 0 && along <= len + 0.5 && side < 1) strike(m, mult, '#b8c8ff', { heavy: true, force: 8 });
          }
          break;
        }
        case 'dash': {
          const h = heading();
          const l = Math.hypot(h.x, h.y) || 1;
          const tiles = sk.tiles ?? 3;
          const to = { x: player.x + (h.x / l) * tiles, y: player.y + (h.y / l) * tiles };
          impulse(h.x, h.y, tiles);
          buff.invuln = Math.max(buff.invuln, 0.45);
          fx.streak(player, to, COLORS.blue, 0.3);
          fx.burst(player, '#c9b99a', 8, 60, 30, 0.5, 3);
          renderer.floatText('Lướt!', COLORS.blue, player);
          break;
        }
        case 'guard':
          buff.guard = sk.seconds ?? 4;
          buff.guardReduce = sk.reduce ?? 0.5;
          fx.ring(player, 1.4, COLORS.blue, 0.45);
          fx.burst(player, '#bfe6ff', 10, 60, 50);
          renderer.floatText(`Thủ thế −${Math.round((sk.reduce ?? 0.5) * 100)}% sát thương`, COLORS.blue, player);
          break;
        case 'rally':
          buff.rally = sk.seconds ?? 8;
          buff.rallyMult = mult;
          fx.ring(player, 1.6, COLORS.orange, 0.5);
          fx.burst(player, COLORS.orange, 14, 80, 90, 0.7);
          fx.kick(2);
          renderer.floatText(`Tăng công +${Math.round((mult - 1) * 100)}%`, COLORS.orange, player, true);
          break;
        case 'heal':
          fx.ring(player, 1.3, COLORS.green, 0.5);
          fx.burst(player, COLORS.green, 14, 30, 110, 0.9);
          renderer.floatText(`+${sk.hp} máu`, '#ff8a8a', player, true);
          break;
      }
    };
    /** The roll (X): a quick step in the heading with a window where nothing can hurt you. */
    const dodge = () => {
      const c = CONTENT.combat.dodge;
      if (dodgeCd > 0) return failWith('dodge', `Né: còn ${dodgeCd.toFixed(1)}s`);
      if (!live.current.onDodge?.()) return failWith('dodge', 'Không đủ thể lực để lăn');
      dodgeCd = c.cooldown;
      const h = heading();
      const l = Math.hypot(h.x, h.y) || 1;
      impulse(h.x, h.y, c.distance);
      buff.invuln = Math.max(buff.invuln, c.iframes);
      setPose('roll', Math.max(0.3, c.iframes + 0.05), 0, player.facing);
      player.path = [];
      renderer.cfx.streak(player, { x: player.x + (h.x / l) * c.distance, y: player.y + (h.y / l) * c.distance }, '#cfe8ff', 0.28);
      renderer.cfx.burst(player, '#c9b99a', 8, 70, 30, 0.5, 3);
    };
    const player: PlayerView & { path: Vec2[]; talkTo: Npc | null; farmTarget: Vec2 | null } = {
      x: initialPos.x,
      y: initialPos.y,
      moving: false,
      speed: 0,
      phase: 0,
      facing: 1,
      heading: Math.PI / 4,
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
    // The 3D world (PixiJS 3D) loads in the background; until it is up, or if WebGL is missing, the 2D renderer draws everything.
    let scene3d: Scene3D | null = null;
    const host3d = host3dRef.current;
    let off3d = false;
    let creating3d = false;
    let err3d = '';
    try {
      off3d = localStorage.getItem('village-rpg:pref:3d') === 'off';
    } catch {
      // storage blocked: 3D stays on
    }
    if (host3d && !off3d) {
      creating3d = true;
      Scene3D.create(host3d, world)
        .then((sc) => {
          creating3d = false;
          if (disposed) return sc.destroy();
          scene3d = sc;
          renderer.scene3d = sc;
        })
        .catch((e) => {
          creating3d = false;
          err3d = String((e as Error)?.message ?? e).slice(0, 90);
          console.warn('[village-rpg] 3D unavailable, drawing in 2D', e);
          renderer.floatText(`3D không khởi động (${err3d.slice(0, 60)}) — đang vẽ 2D`, '#ff9f8a', player, true);
        });
    }
    void loadSheetImages((id, e) => console.warn(`[village-rpg] could not load sprite sheet "${id}":`, e)).then((imgs) => {
      if (!disposed && imgs.size) renderer.setSheetImages(imgs);
    });
    if (fxRef) {
      fxRef.current = {
        floatText: (text, color, big) => renderer.floatText(text, color, player, big),
        rotateView: (d) => {
          if (renderer.scene3d) viewTarget += d;
          else renderer.floatText(off3d ? 'Xoay camera cần chế độ 3D (đang tắt trong cài đặt)' : creating3d ? 'Cảnh 3D đang khởi động, thử lại sau vài giây' : err3d ? `3D không chạy: ${err3d}` : 'Xoay camera cần 3D: máy hoặc trình duyệt này không chạy được WebGL', '#ffd166', player);
        },
        zoomBy: (s) => {
          if (!renderer.scene3d) return;
          zoomGoal = s === 0 ? 1 : Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round((zoomGoal + s * 0.2) * 100) / 100));
          try {
            localStorage.setItem('village-rpg:zoom', String(zoomGoal));
          } catch {
            /* no storage */
          }
        },
        moveCursor: (dxIn, dyIn) => {
          // The arrow keys are screen-aligned: turn them into tile steps for the current view.
          const r = unrotateDelta(dxIn, dyIn);
          const dx = Math.round(r.x);
          const dy = Math.round(r.y);
          kbMode = true;
          const from = cursor ?? aim ?? { x: Math.round(player.x), y: Math.round(player.y) };
          cursor = { x: Math.max(0, Math.min(world.width - 1, from.x + dx)), y: Math.max(0, Math.min(world.height - 1, from.y + dy)) };
          focusKey = ''; // force a fresh hint
        },
        setBobber: (b) => {
          bobber = b;
        },
        useSkill,
        dodge,
        skillStatus: () => ({ inWilds: player.x >= world.wildsX - 1, cd: { ...cd }, guard: buff.guard, rally: buff.rally, invuln: buff.invuln, parry: buff.parry, haste: buff.haste, targetHp: (() => { const t = focusMonster ?? field.nearest(player, 3.8); return t ? t.hp / t.maxHp : null; })(), x: player.x, y: player.y, dodgeCd, combo: combo.t > 0 ? combo.n : 0, comboLeft: combo.t, lastCast, fail, dir: { x: dir.x, y: dir.y }, mon: field.list.filter((m) => m.state !== 'dead' && !m.owner && Math.hypot(m.x - player.x, m.y - player.y) < 32).map((m) => ({ x: m.x, y: m.y, boss: !!CONTENT.combat.monsters[m.kind].boss })), chests: chests.list.map((c) => ({ x: c.x, y: c.y, tier: c.tier })) }),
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

    const propById = new Map<string, (typeof world.props)[number]>();
    /** Mouse position → tile under it, using the renderer's camera. */
    const tileAt = (e: MouseEvent): Vec2 => {
      const r = canvas.getBoundingClientRect();
      const mx = e.clientX - r.left;
      const my = e.clientY - r.top;
      // Trees, rocks, ore and herbs are tall: pointing at the crown or the boulder picks that node, not the ground tile behind it.
      if (renderer.scene3d) {
        const vil = farmRef?.current?.village;
        let best: { x: number; y: number; depth: number } | null = null;
        if (propById.size !== world.props.length) for (const q of world.props) if (q.id) propById.set(q.id, q);
        const around = renderer.screenToTile(mx, my);
        for (const n of world.nodes) {
          if (n.type === 'pond') continue;
          if (Math.abs(n.x - around.x) > 9 || Math.abs(n.y - around.y) > 9) continue; // far from the pointer: skip the costlier tests
          const prop = propById.get(n.id);
          if (!prop || prop.hidden || (vil && (vil.nodes[n.id]?.stock ?? 1) < 1)) continue;
          const v = renderer.tileToView(n.x, n.y);
          const zz = getZoom();
          const [halfW0, up0] = n.type === 'wood' || n.type === 'ash' ? [46, 125] : n.type === 'herb' || n.type === 'grain' ? [24, 36] : [34, 52];
          const halfW = halfW0 * zz;
          const up = up0 * zz;
          if (Math.abs(mx - v.x) > halfW || my < v.y - up || my > v.y + 10 * zz) continue;
          if (!best || v.y > best.depth) best = { x: n.x, y: n.y, depth: v.y };
        }
        if (best) return { x: best.x, y: best.y };
        // Workshops: pointing at any part of the building (its footprint or its raised body) picks it.
        // The auto-farm machine stands among the crops: pointing at its body picks it, not the tile behind it.
        const pickables = [...world.stations, ...world.structures.filter((q) => CONTENT.building.buildables[q.kind]?.inPlot).map((q) => ({ id: q.kind, x: q.x, y: q.y }))];
        for (const stn of pickables) {
          const body = [...world.props, ...world.structures].find((q) => q.x === stn.x && q.y === stn.y);
          if (!body || body.hidden) continue;
          const pts: Vec2[] = [];
          for (const [cx, cy] of [[body.x - 0.5, body.y - 0.5], [body.x + body.w - 0.5, body.y - 0.5], [body.x + body.w - 0.5, body.y + body.h - 0.5], [body.x - 0.5, body.y + body.h - 0.5]]) {
            const g = renderer.tileToView(cx, cy);
            pts.push(g, { x: g.x, y: g.y - 1.6 * ELEV_PX * getZoom() });
          }
          const hull = convexHull(pts);
          let inside = hull.length > 2;
          for (let i = 0; inside && i < hull.length; i++) {
            const a = hull[i];
            const b = hull[(i + 1) % hull.length];
            if ((b.x - a.x) * (my - a.y) - (b.y - a.y) * (mx - a.x) < 0) inside = false;
          }
          if (inside) return { x: stn.x, y: stn.y };
        }
      }
      const t = renderer.screenToTile(mx, my);
      return { x: Math.round(t.x), y: Math.round(t.y) };
    };

    /** Works a tile: the body chops, mines, digs or picks as the tile asks, then the farm layer acts. */
    const touch = (t: Vec2): void => {
      const n = world.nodes.find((q) => q.x === t.x && q.y === t.y);
      const kind = n ? ({ wood: 'chop', ash: 'chop', stone: 'mine', ore: 'mine', herb: 'pick', grain: 'pick' } as Record<string, PoseKind>)[n.type] : isFarmTile(t) ? 'dig' : undefined;
      if (kind) {
        face(t.x - player.x, t.y - player.y);
        setPose(kind, 0.6, 0, 1);
        pose.tool = ({ chop: 'axe', mine: 'pickaxe', dig: 'hoe', pick: '' } as Record<string, string>)[kind];
      }
      live.current.onFarmTile?.(t);
    };

    /** Work a plot tile / node / workshop: right away if in reach, else walk over first. */
    const goFarm = (t: Vec2): void => {
      player.talkTo = null;
      if (Math.hypot(t.x - player.x, t.y - player.y) <= REACH) {
        player.path = [];
        player.farmTarget = null;
        touch(t);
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

    /** True when the pointer is over a HUD panel (minimap, status…): those sit above the canvas and must not steer the hero. */
    const overHud = (e: MouseEvent): boolean => {
      const host = canvas.parentElement?.parentElement ?? document;
      for (const el of Array.from(host.querySelectorAll<HTMLElement>('[data-hud]'))) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return true;
      }
      return false;
    };
    const onMove = (e: MouseEvent) => {
      if (overHud(e)) {
        if (hover) (hover = null), live.current.onHoverTile?.(null, null);
        return;
      }
      const t = tileAt(e);
      const r = canvas.getBoundingClientRect();
      if (kbMode) {
        kbMode = false;
        hover = null; // re-report the mouse tile below
      }
      if (!hover || hover.x !== t.x || hover.y !== t.y) live.current.onHoverTile?.(t, { x: e.clientX - r.left, y: e.clientY - r.top }, false);
      hover = t;
      // Placing with the button held: paint along the tiles swept over (the first tile too).
      if (painting && e.buttons & 1 && live.current.placing && live.current.placing !== '__demolish' && (painting.last.x !== t.x || painting.last.y !== t.y)) {
        if (!painting.moved) placeAtTile(painting.last);
        placeAtTile(t);
        painting.moved = true;
        painting.last = t;
        suppressClick = true;
      }
      // Dragging across the field: collect each plot tile swept over.
      if (drag && e.buttons & 1 && isPlot(t) && !drag.tiles.some((q) => q.x === t.x && q.y === t.y)) {
        drag.tiles.push(t);
        drag.moved = true;
      }
    };
    const onDown = (e: MouseEvent) => {
      if (e.button !== 0 || overHud(e)) return;
      kbMode = false;
      const t = tileAt(e);
      painting = live.current.placing ? { last: t, moved: false } : null;
      drag = !live.current.placing && isPlot(t) && !npcAtTile(world, t) ? { tiles: [t], moved: false } : null;
    };
    const onUp = () => {
      painting = null;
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
      if (overHud(e)) return;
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
    // Dragging a building from the build panel onto the map: the ghost follows, dropping places it.
    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('text/x-build')) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      const t = tileAt(e as unknown as MouseEvent);
      if (!hover || hover.x !== t.x || hover.y !== t.y) hover = t;
    };
    const onDrop = (e: DragEvent) => {
      const what = e.dataTransfer?.getData('text/x-build');
      if (!what) return;
      e.preventDefault();
      const t = tileAt(e as unknown as MouseEvent);
      hover = t;
      if (farmRef?.current) live.current.onPlace?.(what, t.x, t.y);
    };
    canvas.addEventListener('dragover', onDragOver);
    canvas.addEventListener('drop', onDrop);
    const onWheel = (e: WheelEvent): void => {
      if (!renderer.scene3d) return;
      e.preventDefault();
      fxRef?.current?.zoomBy(e.deltaY < 0 ? 1 : -1);
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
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
          if (n.hidden) continue;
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
      else if (focus) touch(focus);
      // The tile changed state (tilled → planted…): refresh its hint.
      if (kbMode) reportFocus();
    };
    /** Turn only on a clear sideways component, so straight up/down moves do not flicker. */
    const face = (dx: number, dy: number) => {
      const side = sideOf(dx, dy);
      if (Math.abs(side) > 0.15 * Math.hypot(dx, dy)) player.facing = side > 0 ? 1 : -1;
      if (dx || dy) player.heading = Math.atan2(dx, dy);
    };

    // View turning (Shift + Q / E): the angle eases to the next quarter turn.
    setViewPivot((world.width - 1) / 2, (world.height - 1) / 2);
    setElevation(hasHills ? elevationAt : null);
    setViewAngle(0);
    const ZOOM_MIN = 0.6;
    const ZOOM_MAX = 1.8;
    let zoomGoal = 1;
    try {
      const z = Number(localStorage.getItem('village-rpg:zoom'));
      if (z >= ZOOM_MIN && z <= ZOOM_MAX) zoomGoal = z;
    } catch {
      /* no storage */
    }
    setZoom(1);
    let viewTarget = 0;
    let viewAng = 0;
    // A turn is a timed ease-in-out (smootherstep), not a chase: it starts and stops gently and always takes the same time.
    const TURN_SECONDS = 1.0;
    let turnFrom = 0;
    let turnGoal = 0;
    let turnT = 1;
    const updateView = (dt: number) => {
      if (renderer.scene3d) {
        const cur = getZoom();
        if (Math.abs(cur - zoomGoal) > 0.001) setZoom(cur + (zoomGoal - cur) * Math.min(1, dt * 10));
        else if (cur !== zoomGoal) setZoom(zoomGoal);
      } else if (getZoom() !== 1) setZoom(1);
      if (!renderer.scene3d && viewTarget !== 0) viewTarget = 0; // no 3D, no turning: the 2D sprites cannot turn
      const goal = (viewTarget * Math.PI) / 2;
      if (goal !== turnGoal) {
        turnFrom = viewAng;
        turnGoal = goal;
        turnT = 0;
      }
      if (turnT >= 1) return;
      turnT = Math.min(1, turnT + Math.min(dt, 0.05) / TURN_SECONDS);
      const u = turnT * turnT * turnT * (turnT * (turnT * 6 - 15) + 10);
      viewAng = turnFrom + (turnGoal - turnFrom) * u;
      if (turnT >= 1) {
        viewAng = turnGoal;
        if (Math.abs(viewTarget) >= 4) {
          viewTarget -= Math.sign(viewTarget) * 4;
          viewAng = (viewTarget * Math.PI) / 2;
          turnGoal = viewAng;
        }
      }
      setViewAngle(viewAng);
    };

    /** Speed factor from what the hero stands on: paved paths and bridges are faster than bare ground; the village's cobbled road a little. */
    const footing = (): number => {
      const tx = Math.round(player.x);
      const ty = Math.round(player.y);
      const st = world.structures.find((q) => q.x === tx && q.y === ty);
      const def = st && CONTENT.building.buildables[st.kind];
      // Uphill is slower, downhill a little faster.
      const slope = hasHills ? Math.max(0.65, Math.min(1.25, 1 - 0.55 * slopeAlong(player.x, player.y, dir.x, dir.y))) : 1;
      if (def?.speed) return def.speed * slope;
      return (world.ground[ty]?.[tx] === 'stone' ? 1.1 : 1) * slope;
    };

    const step = (dt: number) => {
      updateView(dt);
      const wasMoving = player.moving;
      const fv = farmRef?.current?.village;
      world.openStage = fv?.beacon.stage ?? 0;
      world.flags = fv?.story.flags;
      attackCd = Math.max(0, attackCd - dt);
      if (pose.kind !== 'none' && (pose.t += dt) >= pose.dur) pose.kind = 'none';
      HIT_RANGE = BASE_RANGE + (fv ? effectSum(fv, 'range', CONTENT) : 0);
      if (buffered > 0) {
        buffered -= dt;
        if (attackCd === 0) {
          buffered = 0;
          const t = focusMonster ?? field.nearest(player, HIT_RANGE);
          if (t) attack(t);
        }
      }
      for (const k of Object.keys(cd)) cd[k] = Math.max(0, cd[k] - dt);
      combo.t = Math.max(0, combo.t - dt);
      dodgeCd = Math.max(0, dodgeCd - dt);
      buff.guard = Math.max(0, buff.guard - dt);
      buff.rally = Math.max(0, buff.rally - dt);
      buff.parry = Math.max(0, buff.parry - dt);
      buff.haste = Math.max(0, buff.haste - dt);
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
      ({ x: kx, y: ky } = unrotateDelta(kx, ky));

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
        const wantX = (kx / len) * MAX_SPEED * footing();
        const wantY = (ky / len) * MAX_SPEED * footing();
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
        player.speed = approachSpeed(player.speed, Math.min(MAX_SPEED * footing(), Math.max(0.6, arrivalSpeed(remaining))), dt);
        let move = player.speed * dt;
        const ft = player.farmTarget;
        if (ft && Math.hypot(ft.x - player.x, ft.y - player.y) <= REACH - 0.3) {
          // Close enough: stop short of the tile and work it.
          player.path = [];
          player.speed = 0;
          player.farmTarget = null;
          target = null;
          touch(ft);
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

      // Impulses (lunge, roll, dash, knockback): slide along, stopping at walls, fading fast.
      if (imp.x || imp.y) {
        const nx = player.x + imp.x * dt;
        const ny = player.y + imp.y * dt;
        if (ok(nx, ny)) (player.x = nx), (player.y = ny);
        else if (ok(nx, player.y)) (player.x = nx), (imp.y = 0);
        else if (ok(player.x, ny)) (player.y = ny), (imp.x = 0);
        else imp.x = imp.y = 0;
        const k = Math.exp(-dt * 10);
        imp.x *= k;
        imp.y *= k;
        if (Math.abs(imp.x) + Math.abs(imp.y) < 0.2) imp.x = imp.y = 0;
        player.speed = Math.max(player.speed, Math.hypot(imp.x, imp.y) * 0.5);
      }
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
      if (farm) stepNpcs(world, farm.content, farm.village.gameMs, player, dt, farm.village);
      if (farm) {
        chests.update(dt, player);
        field.update(dt, player, monsterEnv);
        // Rook, if you hid him in the forest, throws a knife at what comes near you every few seconds.
        rookCd -= dt;
        if (rookCd <= 0 && fv?.story.flags?.rook_met === 'help') {
          let target: Monster | null = null;
          let best = ROOK_RANGE;
          for (const m of field.list) {
            if (m.owner || m.state === 'dead') continue;
            const dd = Math.hypot(m.x - player.x, m.y - player.y);
            if (dd < best) (target = m), (best = dd);
          }
          if (target) {
            rookCd = ROOK_EVERY;
            const dmg = Math.max(1, Math.round(damageDealt(fv, target.kind, CONTENT) * ROOK_SHARE));
            const killed = field.hit(target, dmg, player, 0, { env: monsterEnv });
            renderer.floatText(`Rook ${dmg}`, '#b8d8a0', target);
            renderer.cfx.pop(target, '#b8d8a0', 0.8);
            if (killed) defeated(target);
          } else rookCd = 0.5;
        }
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
        } else if (!player.path.length && !imp.x && !imp.y) attackTarget = null;
      }
      updateFocus();
      // E / Space / Enter: act on the target. Held while walking along a row,
      // it works each new plot tile stepped in front of (like a mouse sweep).
      if (keys.delete('x')) dodge();
      const tap = keys.delete('tap');
      const down = tap || keys.has('e') || keys.has(' ') || keys.has('enter');
      if (down) kbMode = true;
      if (down && (focus || focusNpc)) {
        if (!interactHeld || tap) interact();
        else if (focusMonster) attack(focusMonster); // held: keep swinging
        else if (!cursor && !focusNpc && focus && focusKey !== lastActedKey && isPlot(focus)) interact();
      }
      // Attack with nothing in reach: in the wilds the player walks up to the nearest monster.
      if (down && !focus && !focusNpc && !live.current.placing && player.x >= world.wildsX - 1 && attackCd === 0) {
        const m = field.nearest(player, SEEK_RANGE);
        if (m) {
          face(m.x - player.x, m.y - player.y);
          // Walk up to it like a click would (no lunge, no jump), then strike.
          const dest = adjacentWalkable(world, { x: Math.round(m.x), y: Math.round(m.y) }, player);
          const path = dest && findPath(world, player, dest);
          if (path) (player.path = path), (attackTarget = m), (target = dest);
        }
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
      // Hit-stop: gameplay nearly freezes for a few frames on a heavy blow; effects and the camera keep running.
      const gdt = hitStop > 0 ? dt * 0.06 : dt;
      hitStop = Math.max(0, hitStop - dt * 2.5); // hit-stop freezes for a much shorter moment
      step(gdt);
      if (kbMode && focus) {
        // The camera follows the player: keep the prompt on its tile.
        const p = renderer.tileToView(focus.x, focus.y);
        if (Math.hypot(p.x - reported.x, p.y - reported.y) > 3 && now - reported.at > 80) reportFocus();
      }
      renderer.render(ctx, { weapon: weaponType(), ghost: (() => {
        const what = live.current.placing;
        const t = ghostTile();
        const farm2 = farmRef?.current;
        if (what === '__demolish') {
          // Demolish mode: the building under the pointer shows red.
          const b = t && [...world.props, ...world.structures].find((p) => !p.hidden && p.kind !== 'tree' && (CONTENT.building.defaults?.[p.kind] || p.id?.startsWith('struct:') || p.kind === 'coop' || p.kind === 'barn') && t.x >= p.x && t.x < p.x + p.w && t.y >= p.y && t.y < p.y + p.h);
          return b ? { what: b.kind, x: b.x, y: b.y, w: b.w, h: b.h, ok: false } : null;
        }
        const f = what ? footprintOf(what, CONTENT, placement.rot) : null;
        if (!what || !t || !f || !farm2) return null;
        return { what, x: t.x, y: t.y, w: f.w, h: f.h, ok: canBuildAt(world, farm2.village, what, t.x, t.y, placement.rot).ok };
      })(), chests: chests.list, focusChest: kbMode ? focusChest : null, monsters: field.list, projectiles: field.bolts, buffs: { guard: buff.guard, rally: buff.rally, invuln: buff.invuln, parry: buff.parry, haste: buff.haste }, pose: pose.kind === 'none' ? undefined : { kind: pose.kind, k: Math.min(1, pose.t / pose.dur), ang: pose.ang, flip: pose.flip, weapon: pose.tool ?? weaponType(), dur: pose.dur }, focusMonster: kbMode ? focusMonster : null, world, player, lootTaken: NO_LOOT, hover: kbMode ? null : hover, target, focus: kbMode ? focus : null, cursor: kbMode ? cursor : null, aim: kbMode && !cursor ? aim : null, timers: live.current.showTimers, bobber, queue: drag?.moved ? drag.tiles : queue, time, dt, farm: farmRef?.current ?? undefined }, size.w, size.h);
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
      // `canvas.dataset.spawn = "wolf"` (DevTools / tests) drops a monster 3 tiles ahead of the player.
      if (canvas.dataset.spawn) {
        const h = heading();
        const l = Math.hypot(h.x, h.y) || 1;
        for (const k of canvas.dataset.spawn.split(',')) field.spawnAt(k, player.x + (h.x / l) * 3, player.y + (h.y / l) * 3);
        delete canvas.dataset.spawn;
      }
      // `canvas.dataset.chest = "gold,silver,wood"` does the same for chests.
      if (canvas.dataset.chest) {
        const h = heading();
        const l = Math.hypot(h.x, h.y) || 1;
        canvas.dataset.chest.split(',').forEach((tier, i) => chests.list.push({ id: 9000 + chests.list.length + i, tier, x: player.x + (h.x / l) * 3 + i * 1.3, y: player.y + (h.y / l) * 3 - i * 1.3, life: 60, age: 1 }));
        delete canvas.dataset.chest;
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
        // Bottom left: the one corner the HUD leaves free. A small two-line diagnostic.
        const fx0 = 12;
        const fy0 = Math.round(size.h - 12 - 34);
        ctx.beginPath();
        ctx.roundRect(fx0, fy0, 196, 34, 6);
        ctx.fill();
        ctx.font = `10px ${GAME_MONO}`;
        ctx.textAlign = 'left';
        ctx.fillStyle = stats.fps >= 55 || stats.fps === 0 ? '#7bd88f' : stats.fps >= 40 ? '#e9c46a' : '#ff8a7a';
        ctx.fillText(`${stats.fps.toFixed(0)} fps  ${quality.avgMs.toFixed(1)} ms/frame`, fx0 + 8, fy0 + 14);
        ctx.fillStyle = '#d6d3cb';
        ctx.fillText(`${renderer.scale}x ${mode} · particles ${renderer.particles.count}`, fx0 + 8, fy0 + 27);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      disposed = true;
      renderer.scene3d = null;
      scene3d?.destroy();
      setViewAngle(0);
      setZoom(1);
      canvas.removeEventListener('wheel', onWheel);
      if (fxRef) fxRef.current = null;
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('mousemove', onMove);
      canvas.removeEventListener('mouseleave', onLeave);
      canvas.removeEventListener('click', onClick);
      setElevation(null);
      canvas.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      canvas.removeEventListener('dragover', onDragOver);
      canvas.removeEventListener('drop', onDrop);
      // Remember where the player stood even if they were mid-walk.
      live.current.onMoved({ x: Math.round(player.x * 100) / 100, y: Math.round(player.y * 100) / 100 });
    };
    // initialPos is read once per mount; the parent remounts (key) to teleport.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world, keysRef]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={host3dRef} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#1a2716' }} />
      <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', cursor: 'pointer' }} />
    </div>
  );
}
