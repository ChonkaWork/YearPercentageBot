// Pure touch maths: hit testing by position (not by element) and the slide scheme.
export type TouchId = 'left' | 'right' | 'boost' | 'brake' | 'gas';

export interface TouchTarget {
  id: TouchId;
  shape: 'rect' | 'circle';
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Distance from a point to the target's edge; 0 when inside. */
export function distanceTo(t: TouchTarget, px: number, py: number): number {
  if (t.shape === 'circle') {
    const r = Math.min(t.w, t.h) / 2;
    return Math.max(0, Math.hypot(px - (t.x + t.w / 2), py - (t.y + t.h / 2)) - r);
  }
  const dx = Math.max(t.x - px, 0, px - (t.x + t.w));
  const dy = Math.max(t.y - py, 0, py - (t.y + t.h));
  return Math.hypot(dx, dy);
}

/**
 * The target nearest to the point within `slop` pixels, or null. Nearest wins, so a thumb sliding
 * across the gap between two buttons switches at the middle of the gap.
 */
export function hitTest(targets: readonly TouchTarget[], px: number, py: number, slop: number): TouchId | null {
  let best: TouchId | null = null;
  let bestD = Infinity;
  for (const t of targets) {
    const d = distanceTo(t, px, py);
    if (d <= slop && d < bestD) {
      best = t.id;
      bestD = d;
    }
  }
  return best;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** `slide` scheme (1.10): steer = clamp((x - downX) / (0.09 * stageWidth), -1, 1). */
export function slideSteer(x: number, downX: number, stageWidth: number): number {
  if (!(stageWidth > 0)) return 0;
  return clamp((x - downX) / (0.09 * stageWidth), -1, 1);
}

/** Screen-space pointer delta -> stage-space x delta (play sideways rotates the stage 90 degrees clockwise). */
export function stageDeltaX(dxScreen: number, dyScreen: number, rotated: boolean): number {
  return rotated ? dyScreen : dxScreen;
}

export interface PointerRec {
  /** 'hit' pointers are resolved by position each move; 'pad' pointers drive the slide steer. */
  mode: 'hit' | 'pad';
  target: TouchId | null;
  slide: number;
}

export interface TouchFlags {
  left: boolean;
  right: boolean;
  boost: boolean;
  brake: boolean;
  gas: boolean;
  slide: number;
}

/** Union of all active pointers into the shared TouchState shape. */
export function foldPointers(recs: Iterable<PointerRec>, out: TouchFlags): void {
  out.left = out.right = out.boost = out.brake = out.gas = false;
  let slide = 0;
  for (const r of recs) {
    if (r.mode === 'pad') {
      if (Math.abs(r.slide) > Math.abs(slide)) slide = r.slide;
    } else if (r.target) out[r.target] = true;
  }
  out.slide = slide;
}
