// A fixed pool of particles (PLAN 5.4, A10): steam puffs and gold sparkles. Nothing is allocated while it runs;
// the layer owns one SVG element per slot and only changes its transform and opacity.
export const STEAM = 0;
export const SPARK = 1;

export class ParticlePool {
  readonly size: number;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  readonly age: Float32Array;
  readonly life: Float32Array;
  readonly kind: Uint8Array;
  readonly scale0: Float32Array;
  /** Next slot to reuse (the oldest is overwritten when the pool is full). */
  private head = 0;

  constructor(size: number) {
    this.size = size;
    this.x = new Float32Array(size); this.y = new Float32Array(size);
    this.vx = new Float32Array(size); this.vy = new Float32Array(size);
    this.age = new Float32Array(size).fill(1); this.life = new Float32Array(size).fill(1);
    this.kind = new Uint8Array(size); this.scale0 = new Float32Array(size);
  }

  emit(kind: number, x: number, y: number, vx: number, vy: number, lifeMs: number, scale: number): void {
    const i = this.head;
    this.head = (this.head + 1) % this.size;
    this.x[i] = x; this.y[i] = y; this.vx[i] = vx; this.vy[i] = vy;
    this.age[i] = 0; this.life[i] = lifeMs; this.kind[i] = kind; this.scale0[i] = scale;
  }

  /** Advances all live particles. Returns how many are alive. */
  step(dtMs: number): number {
    let alive = 0;
    const dt = dtMs / 1000;
    for (let i = 0; i < this.size; i++) {
      if (this.age[i] >= this.life[i]) continue;
      this.age[i] += dtMs;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      if (this.age[i] < this.life[i]) alive++;
    }
    return alive;
  }

  isAlive(i: number): boolean {
    return this.age[i] < this.life[i];
  }

  /** 0..1 progress of a particle's life. */
  t(i: number): number {
    return Math.min(1, this.age[i] / this.life[i]);
  }

  clear(): void {
    this.age.fill(1); this.life.fill(1);
  }
}
