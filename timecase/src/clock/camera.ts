// Camera maths (docs/PLAN.md 5.5): an orbit around `target`, the limits, the panning box, the named views. No WebGL here.
import { PerspectiveCamera, Vector3 } from 'three';
import type { CameraState } from './api';
import { DEG, TAU } from './layout';

export const FOV = 35;
export const POLAR_MIN = 35 * DEG;
export const POLAR_MAX = 100 * DEG;
export const DIST_MIN = 2.2;
export const DIST_MAX = 15;
export const FOCUS_DIST = 3.6;
/** 3.6 as in the plan; a canvas too narrow to show the whole dial (2.15 units wide) is looked at from further away, so that no sign is cut off. */
export function focusDistance(aspect: number): number { return Math.min(7, Math.max(FOCUS_DIST, 2.15 / (2 * Math.tan((FOV * DEG) / 2) * Math.max(0.2, aspect)))); }
export const PAN_BOX = { x: 1.6, y0: 0, y1: 5.4, z: 1.0 } as const;
export const FRONT = { azimuth: 20 * DEG, polar: 78 * DEG, target: [0, 2.6, 0] as [number, number, number] };
export const BACK = { azimuth: 200 * DEG, polar: 78 * DEG, target: [0, 2.6, 0] as [number, number, number] };
export const TILTED = { azimuth: 0, polar: 85 * DEG, distance: 6, target: [0, 0.95, 0] as [number, number, number] };
/** The back view once the door is open: higher up, so that the floor of the cavity can be seen through the opening. */
export const BACK_OPEN = { azimuth: 205 * DEG, polar: 58 * DEG, distance: 7, target: [0, 2.3, 0] as [number, number, number] };

/** 11.5 for a phone-like or wider canvas; further away for a narrower one, so that the footprint (3.4 wide) always fits. */
export function defaultDistance(aspect: number): number {
  return Math.min(DIST_MAX, aspect >= 0.7 ? 11.5 : 11.5 * (0.7 / Math.max(0.3, aspect)));
}
export const wrapAngle = (a: number): number => { a %= TAU; return a < 0 ? a + TAU : a; };
export const angleDelta = (a: number, b: number): number => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const clampPolar = (p: number): number => Math.min(POLAR_MAX, Math.max(POLAR_MIN, p));
export const clampDist = (d: number): number => Math.min(DIST_MAX, Math.max(DIST_MIN, d));

export class CameraRig {
  readonly cam = new PerspectiveCamera(FOV, 1, 0.3, 80);
  az = FRONT.azimuth;
  pol = FRONT.polar;
  dist = 11.5;
  readonly target = new Vector3(...FRONT.target);
  aspect = 1;
  height = 1;

  resize(w: number, h: number): void {
    this.aspect = Math.max(0.1, w / Math.max(1, h));
    this.height = Math.max(1, h);
    this.cam.aspect = this.aspect;
    this.cam.updateProjectionMatrix();
    this.apply();
  }

  apply(): void {
    const s = Math.sin(this.pol);
    this.cam.position.set(this.target.x + this.dist * s * Math.sin(this.az), this.target.y + this.dist * Math.cos(this.pol), this.target.z + this.dist * s * Math.cos(this.az));
    this.cam.lookAt(this.target);
    this.cam.updateMatrixWorld(true);
  }

  state(): CameraState { return { azimuth: this.az, polar: this.pol, distance: this.dist, target: [this.target.x, this.target.y, this.target.z] }; }

  clampTarget(): void {
    const t = this.target;
    t.x = Math.min(PAN_BOX.x, Math.max(-PAN_BOX.x, t.x));
    t.y = Math.min(PAN_BOX.y1, Math.max(PAN_BOX.y0, t.y));
    t.z = Math.min(PAN_BOX.z, Math.max(-PAN_BOX.z, t.z));
  }

  /** Applies a partial state with every limit. */
  set(c: Partial<CameraState>): void {
    if (c.azimuth !== undefined) this.az = wrapAngle(c.azimuth);
    if (c.polar !== undefined) this.pol = clampPolar(c.polar);
    if (c.distance !== undefined) this.dist = clampDist(c.distance);
    if (c.target) { this.target.set(c.target[0], c.target[1], c.target[2]); this.clampTarget(); }
    this.apply();
  }

  /** Moves the target in the camera plane by a drag of (dx, dy) pixels: the point under the fingers stays under them. */
  pan(dx: number, dy: number): void {
    const worldPerPx = (2 * this.dist * Math.tan((FOV * DEG) / 2)) / this.height;
    const e = this.cam.matrixWorld.elements;
    // columns 0 and 1 of the camera matrix are its right and up vectors
    this.target.x += (-dx * e[0] + dy * e[4]) * worldPerPx;
    this.target.y += (-dx * e[1] + dy * e[5]) * worldPerPx;
    this.target.z += (-dx * e[2] + dy * e[6]) * worldPerPx;
    this.clampTarget();
    this.apply();
  }
}

/** Looking at the dial from the top part of the canvas, while a sheet covers the bottom: the hands sheet. */
export const HANDS_VIEW = { azimuth: 0, polar: 82 * DEG, distance: 6, target: [0, 2.68, 0.3] as [number, number, number] };
/** Looking at the drawer from above, in the top part of the canvas: the drawer sheet. */
export const DRAWER_VIEW = { azimuth: 18 * DEG, polar: 60 * DEG, distance: 6, target: [0, 0, 0.7] as [number, number, number] };
