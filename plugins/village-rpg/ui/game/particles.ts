/**
 * Fixed-capacity particle pool in typed arrays: no allocation per particle,
 * no garbage collection pauses in the frame loop. Positions are world pixels
 * (already projected), `z` is height above the ground in pixels.
 */

export const PType = { Spark: 0, Smoke: 1, Mote: 2, Dust: 3, Sparkle: 4, Rain: 5, Fog: 6, Snow: 7 } as const;
export type PType = (typeof PType)[keyof typeof PType];

export class ParticlePool {
  readonly capacity: number;
  count = 0;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly z: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  readonly vz: Float32Array;
  readonly life: Float32Array;
  readonly maxLife: Float32Array;
  readonly size: Float32Array;
  readonly seed: Float32Array;
  readonly type: Uint8Array;
  readonly tint: Uint8Array;

  constructor(capacity = 600) {
    this.capacity = capacity;
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.z = new Float32Array(capacity);
    this.vx = new Float32Array(capacity);
    this.vy = new Float32Array(capacity);
    this.vz = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.maxLife = new Float32Array(capacity);
    this.size = new Float32Array(capacity);
    this.seed = new Float32Array(capacity);
    this.type = new Uint8Array(capacity);
    this.tint = new Uint8Array(capacity);
  }

  /** Adds a particle; silently drops it when the pool is full. */
  spawn(type: PType, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, tint = 0): void {
    if (this.count >= this.capacity) return;
    const i = this.count++;
    this.type[i] = type;
    this.x[i] = x;
    this.y[i] = y;
    this.z[i] = z;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.vz[i] = vz;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.size[i] = size;
    this.seed[i] = Math.random() * 100;
    this.tint[i] = tint;
  }

  countOf(type: PType): number {
    let n = 0;
    for (let i = 0; i < this.count; i++) if (this.type[i] === type) n++;
    return n;
  }

  update(dt: number, time: number): void {
    let i = 0;
    while (i < this.count) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.kill(i);
        continue; // the last particle moved into slot i
      }
      switch (this.type[i]) {
        case PType.Spark:
          this.vz[i] -= 260 * dt; // gravity
          break;
        case PType.Smoke:
          this.vx[i] += 6 * dt; // gentle wind
          this.size[i] += 0.35 * dt;
          break;
        case PType.Mote:
          this.vx[i] = Math.sin(time * 0.9 + this.seed[i]) * 10;
          this.vz[i] = Math.cos(time * 1.3 + this.seed[i]) * 6;
          break;
        case PType.Dust:
          this.vx[i] *= 1 - 3 * dt;
          this.vy[i] *= 1 - 3 * dt;
          this.size[i] += 0.6 * dt;
          break;
        case PType.Sparkle:
          this.vz[i] -= 40 * dt;
          break;
        case PType.Rain:
          if (this.z[i] <= 0) {
            this.kill(i);
            continue;
          }
          break;
        case PType.Snow:
          if (this.z[i] <= 0) {
            this.kill(i);
            continue;
          }
          this.vx[i] = -60 + Math.sin(time * 1.7 + this.seed[i] * 9) * 40; // wind-driven, swirling
          break;
        case PType.Fog:
          this.vx[i] = 6 + Math.sin(time * 0.2 + this.seed[i]) * 4;
          break;
      }
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      this.z[i] += this.vz[i] * dt;
      if (this.z[i] < 0 && this.type[i] === PType.Spark) {
        this.z[i] = 0;
        this.vz[i] *= -0.35;
        this.vx[i] *= 0.6;
      }
      i++;
    }
  }

  /** Swap-remove: O(1), order does not matter for particles. */
  private kill(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.type[i] = this.type[last];
    this.x[i] = this.x[last];
    this.y[i] = this.y[last];
    this.z[i] = this.z[last];
    this.vx[i] = this.vx[last];
    this.vy[i] = this.vy[last];
    this.vz[i] = this.vz[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.size[i] = this.size[last];
    this.seed[i] = this.seed[last];
    this.tint[i] = this.tint[last];
  }

  /** 0→1→0 fade over a particle's life. */
  alpha(i: number): number {
    const t = this.life[i] / this.maxLife[i];
    switch (this.type[i]) {
      case PType.Smoke:
        return Math.min(1, (1 - t) * 4) * t * 0.4;
      case PType.Mote:
        return Math.sin(t * Math.PI) * (0.55 + 0.45 * Math.sin(this.seed[i] * 7 + t * 20));
      case PType.Dust:
        return t * 0.5;
      case PType.Rain:
        return 0.55;
      case PType.Snow:
        return 0.85;
      case PType.Fog:
        return Math.sin(t * Math.PI) * 0.22;
      default:
        return Math.min(1, t * 2);
    }
  }
}
