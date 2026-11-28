// Pure projection maths for the segment renderer (no canvas, fully testable).
import { SEG_LEN } from '../shared/constants';
import type { Quality } from '../shared/types';

export const NEAR = 1; // metres; segments are clipped against this plane
export const CAM_HEIGHT = 2.6;
export const CAM_BACK = 7.5;
export const CAM_X_FACTOR = 0.85;
/** Visual curve strength: lateral metres accumulated per segment^2 per unit of curve. */
export const CURVE_K = 0.0125;
export const MAX_DRAW = 224;

export const DRAW_DISTANCE: Readonly<Record<Quality, number>> = { low: 110, medium: 160, high: 220 };
export const DPR_CAP: Readonly<Record<Quality, number>> = { low: 1, medium: 1.5, high: 2 };
export const WIDTH_CAP: Readonly<Record<Quality, number>> = { low: 960, medium: 1280, high: 1600 };

/** Focal length in backing pixels (90 degrees horizontal on wide screens, limited on tall ones). */
export function focalLength(w: number, h: number): number {
  return Math.max(w * 0.5, h * 0.72);
}

/** Pixels per metre at depth z. */
export function scaleAt(f: number, z: number): number {
  return f / z;
}

/** Screen y of a point `relY` metres above the camera eye at depth z. */
export function projectY(cy: number, f: number, relY: number, z: number): number {
  return cy - (relY * f) / z;
}

export function projectX(cx: number, f: number, relX: number, z: number): number {
  return cx + (relX * f) / z;
}

/**
 * Fraction (0..1) of a sprite's height that is visible when everything below
 * screen row `clipTop` is hidden by nearer ground (a hill crest). Sprites stand
 * on `destY + destH`, so the visible part is the top slice.
 */
export function visibleFraction(destY: number, destH: number, clipTop: number): number {
  if (destH <= 0) return 0;
  const f = (clipTop - destY) / destH;
  return f <= 0 ? 0 : f >= 1 ? 1 : f;
}

/** A segment is hidden when its far edge is not above the highest row already covered. */
export function segmentHidden(farY: number, top: number): boolean {
  return farY >= top;
}

export function fogIndex(n: number, count: number): number {
  const k = Math.floor(Math.pow(n / count, 0.75) * 16);
  return k > 15 ? 15 : k;
}

export interface Backing {
  w: number;
  h: number;
  dpr: number;
}

export function backingSize(cssW: number, cssH: number, dpr: number, q: Quality): Backing {
  let d = Math.min(Math.max(dpr, 0.5), DPR_CAP[q]);
  const cap = WIDTH_CAP[q];
  if (cssW * d > cap) d = cap / cssW;
  return { w: Math.max(1, Math.round(cssW * d)), h: Math.max(1, Math.round(cssH * d)), dpr: d };
}

/**
 * Road height at `ws` metres (0..len) through a Catmull-Rom curve over the segment vertices. The track
 * itself is piecewise linear, so the slope jumps at every 4 m vertex; a camera riding that would get a
 * vertical-velocity kick every ~3 frames at speed. The spline is C1 and stays within millimetres of the
 * chords, so the eye never sinks into the (linear) road.
 */
export function smoothHeight(y: ArrayLike<number>, segCount: number, wMeters: number): number {
  const u = wMeters / SEG_LEN;
  const i0 = Math.floor(u);
  const t = u - i0;
  const a = y[(i0 - 1 + segCount) % segCount];
  const b = y[i0 % segCount];
  const c = y[(i0 + 1) % segCount];
  const d = y[(i0 + 2) % segCount];
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

/** Frame-rate independent one-pole low-pass coefficient. */
export function lowpassK(dt: number, rate: number): number {
  return 1 - Math.exp(-dt * rate);
}
