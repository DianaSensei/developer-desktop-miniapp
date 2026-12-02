/**
 * Combat effects: everything that makes a swing, a skill or a hit visible.
 * Short-lived shapes (rings, sweeps, a crescent that flies, a streak, a flash)
 * and sparks, drawn additively over the world, plus the screen shake and the
 * red flash when the player is hurt. Positions are tiles; the renderer passes
 * its tile → screen mapping to `draw`.
 */
import type { Vec2 } from '../data/model';
import { TILE_H, TILE_W, getZoom, rotateDelta, tileToScreen } from './iso';

interface Ring {
  x: number;
  y: number;
  r0: number;
  r1: number;
  t: number;
  dur: number;
  color: string;
  fill: boolean;
}
interface Arc {
  x: number;
  y: number;
  ang: number;
  r: number;
  span: number;
  t: number;
  dur: number;
  color: string;
  width: number;
}
interface Wave {
  x: number;
  y: number;
  dx: number;
  dy: number;
  len: number;
  t: number;
  dur: number;
  color: string;
}
interface Streak {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
  dur: number;
  color: string;
}
interface Spark {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  t: number;
  dur: number;
  color: string;
  size: number;
  g: number;
}
interface Star {
  x: number;
  y: number;
  t: number;
  dur: number;
  color: string;
  size: number;
}

/** Screen angle (radians) of a tile-space direction. */
export const screenAngle = (dx: number, dy: number) => {
  const r = rotateDelta(dx, dy);
  return Math.atan2((r.x + r.y) * (TILE_H / 2), (r.x - r.y) * (TILE_W / 2));
};

export class CombatFx {
  private rings: Ring[] = [];
  private arcs: Arc[] = [];
  private waves: Wave[] = [];
  private streaks: Streak[] = [];
  private sparks: Spark[] = [];
  private stars: Star[] = [];
  /** Screen shake strength in CSS px, decaying. */
  shake = 0;
  /** Red flash after the player is hit, 0–1. */
  hurt = 0;
  /** A white flash over everything for a heavy blow, 0–1. */
  white = 0;

  ring(at: Vec2, r1: number, color: string, dur = 0.4, r0 = 0.3, fill = true): void {
    this.rings.push({ x: at.x, y: at.y, r0, r1, t: 0, dur, color, fill });
  }

  /** A sweeping slash around `at`, centred on screen angle `ang`. */
  arc(at: Vec2, ang: number, r: number, color: string, dur = 0.2, span = 2.2, width = 5): void {
    this.arcs.push({ x: at.x, y: at.y, ang, r, span, t: 0, dur, color, width });
  }

  /** A crescent that flies from `at` along tile direction (dx, dy) for `len` tiles. */
  wave(at: Vec2, dx: number, dy: number, len: number, color: string, dur = 0.35): void {
    const l = Math.hypot(dx, dy) || 1;
    this.waves.push({ x: at.x, y: at.y, dx: dx / l, dy: dy / l, len, t: 0, dur, color });
  }

  streak(from: Vec2, to: Vec2, color: string, dur = 0.25): void {
    this.streaks.push({ x0: from.x, y0: from.y, x1: to.x, y1: to.y, t: 0, dur, color });
  }

  /** Sparks flying out of `at` (`up` > 0 makes them rise, as for healing). */
  burst(at: Vec2, color: string, n = 8, speed = 90, up = 40, dur = 0.45, size = 2.2): void {
    const s = tileToScreen(at.x, at.y);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.6);
      this.sparks.push({ x: s.x, y: s.y, z: 14, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5, vz: up * (0.4 + Math.random()), t: 0, dur: dur * (0.6 + Math.random() * 0.6), color, size, g: up > 0 ? -20 : 220 });
    }
  }

  /** A starburst flash on impact. */
  pop(at: Vec2, color: string, size = 1): void {
    this.stars.push({ x: at.x, y: at.y, t: 0, dur: 0.16, color, size });
  }

  /** Short camera shake. */
  kick(px: number): void {
    this.shake = Math.max(this.shake, px * 0.2); // screen shake is kept very light
  }

  update(dt: number): void {
    const step = <T extends { t: number; dur: number }>(a: T[]) => {
      for (const e of a) e.t += dt;
      return a.filter((e) => e.t < e.dur);
    };
    this.rings = step(this.rings);
    this.arcs = step(this.arcs);
    this.waves = step(this.waves);
    this.streaks = step(this.streaks);
    this.stars = step(this.stars);
    for (const p of this.sparks) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vz -= p.g * dt;
      if (p.z < 0) (p.z = 0), (p.vz *= -0.3), (p.vx *= 0.6), (p.vy *= 0.6);
    }
    this.sparks = this.sparks.filter((p) => p.t < p.dur);
    this.shake = Math.max(0, this.shake - dt * 22);
    this.hurt = Math.max(0, this.hurt - dt * 1.5);
    this.white = Math.max(0, this.white - dt * 3);
  }

  /** Where the camera is pushed this frame (CSS px). */
  shakeOffset(): { x: number; y: number } {
    if (this.shake < 0.2) return { x: 0, y: 0 };
    // A smooth wobble that dies away, not a new random jump every frame (that reads as flicker).
    const t = performance.now() / 1000;
    return { x: Math.sin(t * 31) * this.shake, y: Math.cos(t * 27) * this.shake * 0.6 };
  }

  /** Draws every effect. X / Y turn world px into canvas px; S is the render scale. */
  draw(ctx: CanvasRenderingContext2D, X: (n: number) => number, Y: (n: number) => number, S: number): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Rings: an expanding ellipse lying on the ground.
    for (const r of this.rings) {
      const k = r.t / r.dur;
      const e = 1 - (1 - k) * (1 - k);
      const rad = r.r0 + (r.r1 - r.r0) * e;
      const sp = tileToScreen(r.x, r.y);
      const rx = rad * (TILE_W / 2) * 1.414 * S * getZoom();
      const ry = rad * (TILE_H / 2) * 1.414 * S * getZoom();
      if (r.fill) {
        ctx.globalAlpha = 0.18 * (1 - k);
        ctx.fillStyle = r.color;
        ctx.beginPath();
        ctx.ellipse(X(sp.x), Y(sp.y), rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 0.85 * (1 - k);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = (3.5 - 2.5 * k) * S;
      ctx.beginPath();
      ctx.ellipse(X(sp.x), Y(sp.y), rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Slash arcs: a bright head sweeping across with a fading tail.
    for (const a of this.arcs) {
      const k = a.t / a.dur;
      const sp = tileToScreen(a.x, a.y);
      const cx = X(sp.x);
      const cy = Y(sp.y) - 14 * S;
      const head = a.ang - a.span / 2 + a.span * Math.min(1, k * 1.25);
      const tail = Math.max(a.ang - a.span / 2, head - a.span * 0.7);
      ctx.strokeStyle = a.color;
      ctx.lineCap = 'round';
      for (const [w, al] of [[a.width * 2.4, 0.18], [a.width * 1.4, 0.45], [a.width * 0.6, 1]] as const) {
        ctx.globalAlpha = al * (1 - k * k);
        ctx.lineWidth = w * S;
        ctx.beginPath();
        // The arc is squashed vertically to lie in the isometric view.
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, 0.62);
        ctx.arc(0, 0, a.r * S, tail, head);
        ctx.restore();
        ctx.stroke();
      }
    }
    // Waves: a crescent flying along the line with a trail behind it.
    for (const w of this.waves) {
      const k = w.t / w.dur;
      const dist = w.len * (1 - (1 - k) * (1 - k));
      const sp = tileToScreen(w.x + w.dx * dist, w.y + w.dy * dist);
      const back = tileToScreen(w.x + w.dx * Math.max(0, dist - w.len * 0.45), w.y + w.dy * Math.max(0, dist - w.len * 0.45));
      const ang = screenAngle(w.dx, w.dy);
      const x = X(sp.x);
      const y = Y(sp.y) - 12 * S;
      ctx.globalAlpha = 0.5 * (1 - k);
      ctx.strokeStyle = w.color;
      ctx.lineWidth = 9 * S;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(X(back.x), Y(back.y) - 12 * S);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.globalAlpha = 1 - k * 0.6;
      ctx.lineWidth = 4 * S;
      ctx.beginPath();
      ctx.arc(x - Math.cos(ang) * 6 * S, y - Math.sin(ang) * 6 * S * 0.62, 15 * S, ang - 1.1, ang + 1.1);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6 * S;
      ctx.beginPath();
      ctx.arc(x - Math.cos(ang) * 6 * S, y - Math.sin(ang) * 6 * S * 0.62, 15 * S, ang - 0.8, ang + 0.8);
      ctx.stroke();
    }
    // Streaks: speed lines left by a dash or a roll.
    for (const s of this.streaks) {
      const k = s.t / s.dur;
      const a = tileToScreen(s.x0, s.y0);
      const b = tileToScreen(s.x1, s.y1);
      ctx.strokeStyle = s.color;
      ctx.lineCap = 'round';
      for (const off of [-6, 0, 6]) {
        ctx.globalAlpha = (off === 0 ? 0.8 : 0.4) * (1 - k);
        ctx.lineWidth = (off === 0 ? 4 : 2) * S;
        ctx.beginPath();
        ctx.moveTo(X(a.x), Y(a.y) - (12 + off) * S);
        ctx.lineTo(X(a.x + (b.x - a.x) * Math.min(1, 0.4 + k * 0.6)), Y(a.y + (b.y - a.y) * Math.min(1, 0.4 + k * 0.6)) - (12 + off) * S);
        ctx.stroke();
      }
    }
    // Starbursts on impact.
    for (const s of this.stars) {
      const k = s.t / s.dur;
      const sp = tileToScreen(s.x, s.y);
      const cx = X(sp.x);
      const cy = Y(sp.y) - 14 * S;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2.4 * S;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath();
      const rad = (6 + 16 * k) * s.size * S;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r0 = rad * 0.35;
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.7);
        ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.7);
      }
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, (4 - 3 * k) * s.size * S, 0, Math.PI * 2);
      ctx.fill();
    }
    // Sparks.
    for (const p of this.sparks) {
      const k = p.t / p.dur;
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = p.color;
      const sz = p.size * (1 - k * 0.5) * S;
      ctx.fillRect(X(p.x) - sz / 2, Y(p.y) - p.z * S - sz / 2, sz, sz);
    }
    ctx.restore();
  }

  /** Full-screen overlays: red when hurt (and while nearly dead), white for a heavy blow. */
  drawOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, lowHp: number, time: number): void {
    const hurt = Math.max(this.hurt, lowHp > 0 ? lowHp * (0.2 + 0.05 * Math.sin(time * 2)) : 0);
    if (hurt > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.hypot(w, h) * 0.55);
      g.addColorStop(0, 'rgba(200,20,20,0)');
      g.addColorStop(1, `rgba(200,20,20,${Math.min(0.3, hurt * 0.3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (this.white > 0.01) {
      ctx.fillStyle = `rgba(255,255,255,${this.white * 0.05})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
}
