// Pure zoom and pan maths of the document viewer (docs/PLAN.md 4.3). No DOM here, so it is unit-tested (zoom.test.ts).
// `scale` is screen px per page px; `tx, ty` are the screen px of the page's top-left corner inside the stage.

export const PAGE_W = 1440;
export const MAX_ZOOM = 8;          // times the fit scale
export const DOUBLE_TAP_IN = 3.6;   // times the fit scale
export const DOUBLE_TAP_LIMIT = 2.4;
export const STEP = 1.6;            // the + and - buttons
export const OVERSCROLL = 0.35;
export const OVERSCROLL_MAX = 60;

export interface View { scale: number; tx: number; ty: number }
export interface Size { w: number; h: number }

export const fitScale = (stageW: number): number => stageW / PAGE_W;

export const clampScale = (s: number, fit: number): number => Math.min(MAX_ZOOM * fit, Math.max(fit, s));

/** Multiplies the scale by `factor` so that the page point under the stage point (px, py) stays under it. */
export function zoomAround(v: View, factor: number, px: number, py: number, fit: number): View {
  const scale = clampScale(v.scale * factor, fit);
  const k = scale / v.scale;
  return { scale, tx: px - (px - v.tx) * k, ty: py - (py - v.ty) * k };
}

function clampAxis(t: number, stage: number, scaled: number): number {
  if (scaled <= stage) return (stage - scaled) / 2;
  return Math.min(0, Math.max(stage - scaled, t));
}

/** Keeps the page inside the stage: centred along an axis where it is smaller, flush to the edges where it is larger. */
export function clampPan(v: View, stage: Size, page: Size): View {
  return { scale: v.scale, tx: clampAxis(v.tx, stage.w, page.w * v.scale), ty: clampAxis(v.ty, stage.h, page.h * v.scale) };
}

function softAxis(t: number, stage: number, scaled: number): number {
  const hard = clampAxis(t, stage, scaled);
  const over = t - hard;
  if (over === 0) return t;
  const eased = Math.min(OVERSCROLL_MAX, Math.abs(over) * OVERSCROLL);
  return hard + Math.sign(over) * eased;
}

/** The clamp used during a drag: overscroll at 0.35x, at most 60 px; it springs back to `clampPan` on release. */
export function softClampPan(v: View, stage: Size, page: Size): View {
  return { scale: v.scale, tx: softAxis(v.tx, stage.w, page.w * v.scale), ty: softAxis(v.ty, stage.h, page.h * v.scale) };
}

/** The page point (logical px) under a stage point. */
export function pageAt(v: View, px: number, py: number): { x: number; y: number } {
  return { x: (px - v.tx) / v.scale, y: (py - v.ty) / v.scale };
}

/** A view at `scale` that puts the page point (x, y) in the middle of the stage, clamped. */
export function centerOn(scale: number, x: number, y: number, stage: Size, page: Size, fit: number): View {
  const s = clampScale(scale, fit);
  return clampPan({ scale: s, tx: stage.w / 2 - x * s, ty: stage.h / 2 - y * s }, stage, page);
}

/** Double tap: in to 3.6x fit around the tap when below 2.4x fit, otherwise back to fit. */
export function doubleTapTarget(v: View, px: number, py: number, stage: Size, page: Size, fit: number): View {
  if (v.scale < DOUBLE_TAP_LIMIT * fit) {
    const z = zoomAround(v, (DOUBLE_TAP_IN * fit) / v.scale, px, py, fit);
    return clampPan(z, stage, page);
  }
  return clampPan({ scale: fit, tx: 0, ty: 0 }, stage, page);
}

export const fitView = (stage: Size, page: Size, fit: number): View => clampPan({ scale: fit, tx: 0, ty: 0 }, stage, page);

/** The pinch: the page point under the old midpoint moves with the new midpoint, scaled by the ratio of finger distances. */
export function pinch(v: View, oldMid: { x: number; y: number }, newMid: { x: number; y: number }, ratio: number, fit: number): View {
  const z = zoomAround(v, ratio, oldMid.x, oldMid.y, fit);
  return { scale: z.scale, tx: z.tx + (newMid.x - oldMid.x), ty: z.ty + (newMid.y - oldMid.y) };
}
