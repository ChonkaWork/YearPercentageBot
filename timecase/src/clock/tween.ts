// A 40-line tween manager (docs/PLAN.md 5.8, copied from towers). No library. A duration of 0 finishes synchronously.
export type Ease = (t: number) => number;

export const linear: Ease = (t) => t;
export const easeInOut: Ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const easeIn: Ease = (t) => t * t;
export const easeOutCubic: Ease = (t) => 1 - Math.pow(1 - t, 3);
export const easeOutBack: Ease = (t) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
export const easeOutBounce: Ease = (t) => {
  const n1 = 7.5625, d1 = 2.75;
  if (t < 1 / d1) return n1 * t * t;
  if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
  if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
  return n1 * (t -= 2.625 / d1) * t + 0.984375;
};

interface Tw { t0: number; ms: number; ease: Ease; up: (k: number) => void; done?: () => void; dead: boolean }

export class Tweens {
  private list: Tw[] = [];
  private now = 0;
  private stepping = false;
  /** Starts a tween. `onUpdate` gets the eased progress 0..1 and always gets a final 1 before `onDone`. Returns a cancel function. */
  add(ms: number, ease: Ease, up: (k: number) => void, done?: () => void, now = this.stepping ? this.now : performance.now()): () => void {
    if (ms <= 0) {
      up(1);
      done?.();
      return () => {};
    }
    const tw: Tw = { t0: now, ms, ease, up, done, dead: false };
    this.list.push(tw);
    up(0);
    return () => { tw.dead = true; };
  }
  get active(): number { return this.list.length; }
  /** Advance to time `now` (ms). Tweens added from callbacks start at `now`. */
  step(now: number): void {
    this.now = now;
    this.stepping = true;
    const cur = this.list;
    this.list = [];
    const keep: Tw[] = [];
    for (const tw of cur) {
      if (tw.dead) continue;
      const k = Math.min(1, Math.max(0, (now - tw.t0) / tw.ms));
      tw.up(tw.ease(k));
      if (k >= 1) {
        if (!tw.dead) tw.up(1);
        tw.done?.();
      } else keep.push(tw);
    }
    // callbacks may have pushed new tweens into this.list
    this.list = keep.concat(this.list);
    this.stepping = false;
  }
  clear(): void { for (const t of this.list) t.dead = true; this.list = []; }
}
