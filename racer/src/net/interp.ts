// Remote car sampling (3.7): ring of the last 6 accepted snapshots, interpolation, bounded extrapolation,
// decaying velocity and a smoothed display value. Pure: race time comes in through arguments.
import { DT } from '../shared/constants';
import { approach, clamp } from '../shared/math';

export interface Snapshot {
  t: number;
  s: number;
  x: number;
  v: number;
  flags: number;
}
export interface Sampled {
  s: number;
  x: number;
  v: number;
  flags: number;
}

const RING = 6;
const BEHIND_MS = 500;
const AHEAD_MS = 250;
const DECAY = 10; // m/s^2 after the extrapolation window
const X_RATE = 3; // per second
const SNAP_M = 60;

export class RemoteInterp {
  private ring: Snapshot[] = [];
  private dispS = 0;
  private dispX = 0;
  private inited = false;
  private out: Sampled = { s: 0, x: 0, v: 0, flags: 0 };

  reset(): void {
    this.ring.length = 0;
    this.inited = false;
  }
  get count(): number {
    return this.ring.length;
  }
  newest(): Snapshot | null {
    return this.ring.length ? this.ring[this.ring.length - 1] : null;
  }
  /** False (ignored) unless `t` is newer than the newest snapshot. */
  push(t: number, s: number, x: number, v: number, flags: number): boolean {
    const n = this.newest();
    if (n && !(t > n.t)) return false;
    if (!Number.isFinite(t + s + x + v + flags)) return false;
    this.ring.push({ t, s, x, v, flags });
    if (this.ring.length > RING) this.ring.shift();
    return true;
  }

  /** Unsmoothed value at race time `ownT` (exposed for tests). */
  rawAt(ownT: number): Sampled | null {
    const ring = this.ring;
    const n = ring.length;
    if (!n) return null;
    const newest = ring[n - 1];
    const T = clamp(ownT, newest.t - BEHIND_MS, Number.POSITIVE_INFINITY);
    const o = this.out;
    if (T <= newest.t) {
      if (n === 1 || T <= ring[0].t) {
        const a = T <= ring[0].t ? ring[0] : newest;
        o.s = a.s;
        o.v = a.v;
        o.flags = a.flags;
        o.x = newest.x;
        return o;
      }
      let i = n - 1;
      while (i > 0 && ring[i - 1].t >= T) i--;
      const a = ring[i - 1];
      const b = ring[i];
      const f = b.t > a.t ? (T - a.t) / (b.t - a.t) : 1;
      o.s = a.s + (b.s - a.s) * f;
      o.v = a.v + (b.v - a.v) * f;
      o.flags = b.flags;
      o.x = newest.x;
      return o;
    }
    const extra = Math.min(T - newest.t, 60000);
    const v0 = newest.v;
    o.flags = newest.flags;
    o.x = newest.x;
    if (extra <= AHEAD_MS) {
      o.s = newest.s + (v0 * extra) / 1000;
      o.v = v0;
    } else {
      const base = newest.s + v0 * (AHEAD_MS / 1000);
      const tau = (extra - AHEAD_MS) / 1000;
      const stop = v0 / DECAY;
      const t2 = Math.min(tau, stop);
      o.s = base + v0 * t2 - 0.5 * DECAY * t2 * t2;
      o.v = Math.max(0, v0 - DECAY * tau);
    }
    return o;
  }

  /** Call once per tick. Returns a reused object, or null while nothing has been received. */
  sample(ownT: number, dt: number = DT): Sampled | null {
    const raw = this.rawAt(ownT);
    if (!raw) return null;
    if (!this.inited) {
      this.dispS = raw.s;
      this.dispX = raw.x;
      this.inited = true;
    } else {
      const err = raw.s - this.dispS;
      const ae = Math.abs(err);
      if (ae > SNAP_M) this.dispS = raw.s;
      else this.dispS += clamp(err, -Math.max(2, 0.25 * ae), Math.max(2, 0.25 * ae));
      this.dispX = approach(this.dispX, raw.x, X_RATE * dt);
    }
    raw.s = this.dispS;
    raw.x = this.dispX;
    return raw;
  }
}
