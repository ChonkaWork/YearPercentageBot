// Pure orientation and coordinate maths for the Stage (4.4).
export interface OrientationInput {
  portrait: boolean;
  requireLandscape: boolean;
  forceRotate: boolean;
}

export interface OrientationMode {
  /** The stage content is rotated 90 degrees clockwise ("play sideways"). */
  rotated: boolean;
  /** The "Rotate your phone" overlay is shown. */
  overlay: boolean;
}

/** Decision table: forceRotate only acts in portrait, and only on screens that require landscape. */
export function orientationMode(i: OrientationInput): OrientationMode {
  const need = i.requireLandscape && i.portrait;
  return { rotated: need && i.forceRotate, overlay: need && !i.forceRotate };
}

/**
 * Rotated stage: stage (sx, sy) sits at screen (vw - sy, sx) (rotate(90deg) about the top-left, then
 * translateX(vw)). Inverse used for raw pointer coordinates.
 */
export function screenToStage(clientX: number, clientY: number, vw: number, rotated: boolean): { x: number; y: number } {
  return rotated ? { x: clientY, y: vw - clientX } : { x: clientX, y: clientY };
}

export function stageToScreen(sx: number, sy: number, vw: number, rotated: boolean): { x: number; y: number } {
  return rotated ? { x: vw - sy, y: sx } : { x: sx, y: sy };
}

export function viewportSize(): { w: number; h: number } {
  if (typeof window === 'undefined') return { w: 0, h: 0 };
  const vv = window.visualViewport;
  return { w: Math.round(vv?.width ?? window.innerWidth), h: Math.round(vv?.height ?? window.innerHeight) };
}

let rotatedNow = false;
export function setRotatedNow(on: boolean): void {
  rotatedNow = on;
}

/** Converts a raw pointer position to stage coordinates (identity unless play sideways is active). */
export function toStage(clientX: number, clientY: number): { x: number; y: number } {
  return screenToStage(clientX, clientY, viewportSize().w, rotatedNow);
}
