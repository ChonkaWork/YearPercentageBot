// Rendering on demand (docs/PLAN.md 5.8, copied from towers): no permanent requestAnimationFrame loop. A frame runs when the scene is dirty or while a
// tween or inertia is active; then the loop stops by itself and `idle` is true.
import { Tweens } from './tween.ts';

export class Loop {
  readonly tweens = new Tweens();
  frames = 0;
  lastFrameMs = 0;
  idle = true;
  /** Frames that must still be drawn back to back (the quality warm-up). */
  keepFrames = 0;
  /** Called with the delta between two back-to-back frames, for the quality measurement. */
  onSample: ((dtMs: number) => void) | null = null;
  /** Extra per-frame work (inertia); return true while it needs more frames. */
  step: ((now: number) => boolean) | null = null;
  private raf = 0;
  private inTick = false;
  private prev = 0;
  private chained = false;

  constructor(private render: () => void) {}

  invalidate(): void {
    if (this.inTick || this.raf) return;
    this.idle = false;
    this.chained = false;
    this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    this.raf = 0;
    this.inTick = true;
    const t0 = performance.now();
    this.tweens.step(now);
    const more = this.step ? this.step(now) : false;
    this.render();
    this.frames++;
    this.lastFrameMs = performance.now() - t0;
    if (this.chained && this.onSample) this.onSample(now - this.prev);
    this.prev = now;
    if (this.keepFrames > 0) this.keepFrames--;
    this.inTick = false;
    if (this.tweens.active > 0 || more || this.keepFrames > 0) {
      this.chained = true;
      this.raf = requestAnimationFrame(this.tick);
    } else {
      this.idle = true;
      this.chained = false;
    }
  };

  dispose(): void {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.tweens.clear();
  }
}
