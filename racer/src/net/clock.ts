// Guest countdown alignment (3.7). Pure: time comes in through arguments only.
import { COUNTDOWN_MS, SIM_HZ } from '../shared/constants';

/** Tick at which the engine's race clock reads 0 (GO): COUNTDOWN_MS * SIM_HZ / 1000. */
export const GO_TICK = (COUNTDOWN_MS * SIM_HZ) / 1000;

export class CountdownClock {
  private best = Number.NEGATIVE_INFINITY;
  private samples = 0;
  private seenAt: number | null = null;

  reset(): void {
    this.best = Number.NEGATIVE_INFINITY;
    this.samples = 0;
    this.seenAt = null;
  }
  /** First time the guest saw the host in `count` (transport time). */
  begin(nowMs: number): void {
    if (this.seenAt === null) this.seenAt = nowMs;
  }
  get started(): boolean {
    return this.seenAt !== null;
  }
  get sampleCount(): number {
    return this.samples;
  }
  /** One host packet received at `nowMs` carrying the host's race time `hostTMs`. Keeps the least-latency sample. */
  sample(hostTMs: number, nowMs: number): void {
    if (!Number.isFinite(hostTMs) || !Number.isFinite(nowMs)) return;
    const offset = hostTMs - nowMs;
    if (offset > this.best) this.best = offset;
    this.samples++;
  }
  /**
   * Estimated host race time. Without a sample it free-runs from the first sight of `count` at -COUNTDOWN_MS
   * (the fallback of 3.7; a later sample replaces it only when it is larger).
   */
  estimate(nowMs: number): number {
    const fallback = this.seenAt === null ? -COUNTDOWN_MS : -COUNTDOWN_MS + (nowMs - this.seenAt);
    if (this.samples === 0) return fallback;
    return nowMs + this.best;
  }
}

/** Engine tick whose clock reads `estMs` (never beyond GO_TICK, never below 0). */
export function tickForRaceTime(estMs: number): number {
  const t = GO_TICK + Math.floor((estMs * SIM_HZ) / 1000);
  return t < 0 ? 0 : t > GO_TICK ? GO_TICK : t;
}
