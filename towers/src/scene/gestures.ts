// One-finger orbit with inertia, two-finger pinch, tap, mouse drag and wheel (docs/PLAN.md 5.5). Our own 150 lines, no OrbitControls.
import { clampPolar, clampZoom, wrapAngle, type CameraRig } from './camera.ts';

export interface GestureHooks {
  invalidate(): void;
  onTap(x: number, y: number): void;
  /** A user gesture takes the camera: stop any running camera tween. */
  grab(): void;
}

interface Ptr { id: number; x: number; y: number; sx: number; sy: number; t0: number }

export class Gestures {
  private ptrs = new Map<number, Ptr>();
  private dragged = false;
  private pinching = false;
  private tapOk = true;
  private d0 = 1;
  private zoom0 = 1;
  private samples: { t: number; da: number; dp: number }[] = [];
  private vAz = 0;
  private vPol = 0;
  private inertiaUntil = 0;
  private cleanup: (() => void)[] = [];

  constructor(private el: HTMLElement, private rig: CameraRig, private hooks: GestureHooks) {
    el.style.touchAction = 'none';
    const on = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void, opts?: AddEventListenerOptions) => {
      el.addEventListener(type, fn as EventListener, opts);
      this.cleanup.push(() => el.removeEventListener(type, fn as EventListener, opts));
    };
    on('pointerdown', this.down);
    on('pointermove', this.move);
    on('pointerup', this.up);
    on('pointercancel', this.cancel);
    on('wheel', this.wheel, { passive: false });
    on('contextmenu', (e) => e.preventDefault());
  }

  dispose(): void { this.cleanup.forEach((f) => f()); this.cleanup = []; this.ptrs.clear(); }

  private down = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { this.el.setPointerCapture(e.pointerId); } catch { /* synthetic events have no active pointer */ }
    this.vAz = this.vPol = 0;
    const now = performance.now();
    this.ptrs.set(e.pointerId, { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t0: now });
    if (this.ptrs.size === 1) { this.dragged = false; this.tapOk = true; this.pinching = false; this.samples.length = 0; this.hooks.grab(); }
    if (this.ptrs.size === 2) {
      this.pinching = true; this.tapOk = false;
      const [a, b] = [...this.ptrs.values()];
      this.d0 = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
      this.zoom0 = this.rig.zoom;
      this.hooks.grab();
    }
  };

  private move = (e: PointerEvent): void => {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (this.pinching && this.ptrs.size >= 2) {
      const [a, b] = [...this.ptrs.values()];
      const d = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
      this.rig.zoom = clampZoom(this.zoom0 * (this.d0 / d));
      this.rig.apply();
      this.hooks.invalidate();
      return;
    }
    if (this.ptrs.size !== 1) return;
    const thresh = e.pointerType === 'mouse' ? 4 : 10;
    if (!this.dragged && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > thresh) { this.dragged = true; this.tapOk = false; }
    if (!this.dragged) return;
    if (this.rig.mode === 'top') return;
    const da = -dx * 0.0085, dp = -dy * 0.0065;
    this.rig.az = wrapAngle(this.rig.az + da);
    this.rig.pol = clampPolar(this.rig.pol + dp);
    this.rig.apply();
    const t = performance.now();
    this.samples.push({ t, da, dp });
    while (this.samples.length && t - this.samples[0].t > 80) this.samples.shift();
    this.hooks.invalidate();
  };

  private up = (e: PointerEvent): void => {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    this.ptrs.delete(e.pointerId);
    try { this.el.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    const now = performance.now();
    if (this.ptrs.size === 0) {
      if (this.tapOk && !this.dragged && !this.pinching && now - p.t0 <= 350 && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 10) {
        this.hooks.onTap(e.clientX, e.clientY);
      } else if (this.dragged && !this.pinching && this.rig.mode === 'orbit') {
        const recent = this.samples.filter((s) => now - s.t <= 80);
        if (recent.length) {
          const sa = recent.reduce((a, s) => a + s.da, 0), sp = recent.reduce((a, s) => a + s.dp, 0);
          const span = Math.max(16, now - recent[0].t);
          const cap = (v: number) => Math.max(-0.08, Math.min(0.08, v));
          this.vAz = cap((sa / span) * 16.7); this.vPol = cap((sp / span) * 16.7);
          this.inertiaUntil = now + 500;
          this.hooks.invalidate();
        }
      }
      this.pinching = false;
    } else if (this.ptrs.size === 1) {
      // one finger left after a pinch: it no longer orbits or taps until lifted
      this.pinching = true;
    }
  };

  private cancel = (e: PointerEvent): void => {
    this.ptrs.delete(e.pointerId);
    if (this.ptrs.size === 0) { this.pinching = false; this.dragged = false; }
  };

  private wheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.hooks.grab();
    this.rig.zoom = clampZoom(this.rig.zoom * (1 + e.deltaY * 0.001));
    this.rig.apply();
    this.hooks.invalidate();
  };

  /** Per-frame inertia: 0.90 per frame, stops below 0.0005 rad/frame or after 500 ms. Returns true while moving. */
  step = (now: number): boolean => {
    if (this.vAz === 0 && this.vPol === 0) return false;
    if (now > this.inertiaUntil + 50 || (Math.abs(this.vAz) < 0.0005 && Math.abs(this.vPol) < 0.0005) || this.ptrs.size > 0) { this.vAz = this.vPol = 0; return false; }
    this.rig.az = wrapAngle(this.rig.az + this.vAz);
    this.rig.pol = clampPolar(this.rig.pol + this.vPol);
    this.rig.apply();
    this.vAz *= 0.9; this.vPol *= 0.9;
    return true;
  };
  stop(): void { this.vAz = this.vPol = 0; }
}
