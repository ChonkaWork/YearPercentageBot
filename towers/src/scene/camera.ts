// Camera maths (docs/PLAN.md 5.4): spherical position around a fixed target, limits, fit, default and top views. No WebGL here.
import { PerspectiveCamera, Vector3 } from 'three';
import type { CameraMode, CameraState, } from './api.ts';
import type { Seat } from '../shared/types.ts';
import { TARGET_Y } from './layout.ts';

export const VFOV = 36;
export const POLAR_MIN = (6 * Math.PI) / 180;
export const POLAR_MAX = (74 * Math.PI) / 180;
export const POLAR_DEFAULT = (50 * Math.PI) / 180;
export const POLAR_TOP = (0.5 * Math.PI) / 180;
export const ZOOM_MIN = 0.55;
export const ZOOM_MAX = 1.15;
export const TARGET = new Vector3(0, TARGET_Y, 0);
const TAU = Math.PI * 2;

/** The distance at which a sphere of radius 3.75 around the target fills the narrower viewport dimension. */
export function fit(aspect: number): number {
  const vf = (VFOV * Math.PI) / 180;
  const hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
  return 3.75 / Math.sin(Math.min(vf, hf) / 2);
}
export const defaultAzimuth = (viewer: Seat): number => (viewer === 1 ? Math.PI : 0);
export const clampPolar = (p: number): number => Math.min(POLAR_MAX, Math.max(POLAR_MIN, p));
export const clampZoom = (z: number): number => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
export const wrapAngle = (a: number): number => { a %= TAU; return a < 0 ? a + TAU : a; };
/** Shortest signed difference b - a. */
export const angleDelta = (a: number, b: number): number => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

/** Where the camera sits for these spherical coordinates. */
export function placeCamera(cam: PerspectiveCamera, az: number, pol: number, r: number): void {
  cam.position.set(TARGET.x + r * Math.sin(pol) * Math.sin(az), TARGET.y + r * Math.cos(pol), TARGET.z + r * Math.sin(pol) * Math.cos(az));
  cam.lookAt(TARGET);
  cam.updateMatrixWorld(true);
}

/** The camera state of the scene: orbit angles, the zoom as a fraction of `fit`, the mode. */
export class CameraRig {
  readonly cam = new PerspectiveCamera(VFOV, 1, 0.5, 120);
  az = 0;
  pol = POLAR_DEFAULT;
  zoom = 1;
  mode: CameraMode = 'orbit';
  aspect = 1;
  viewer: Seat = 0;
  /** Orbit angles to return to when leaving the top view. */
  saved = { az: 0, pol: POLAR_DEFAULT, zoom: 1 };

  constructor(viewer: Seat = 0) { this.viewer = viewer; this.reset(); }

  get fitDist(): number { return fit(this.aspect); }
  get distance(): number { return this.zoom * this.fitDist; }

  resize(w: number, h: number): void {
    this.aspect = Math.max(0.1, w / Math.max(1, h));
    this.cam.aspect = this.aspect;
    this.cam.updateProjectionMatrix();
    this.apply();
  }
  apply(): void { placeCamera(this.cam, this.az, this.pol, this.distance); }

  reset(): void {
    this.mode = 'orbit';
    this.az = defaultAzimuth(this.viewer);
    this.pol = POLAR_DEFAULT;
    this.zoom = 1;
    this.saved = { az: this.az, pol: this.pol, zoom: this.zoom };
    this.apply();
  }
  /** Top view orbit angles for the viewer. */
  topAngles(): { az: number; pol: number } { return { az: defaultAzimuth(this.viewer), pol: POLAR_TOP }; }

  state(): CameraState { return { azimuth: this.az, polar: this.pol, distance: this.distance, mode: this.mode }; }

  /** Applies a partial state with the limits of 5.4 (the top view allows its own polar angle). */
  set(c: Partial<CameraState>): void {
    if (c.azimuth !== undefined) this.az = wrapAngle(c.azimuth);
    if (c.polar !== undefined) this.pol = this.mode === 'top' ? Math.min(POLAR_MAX, Math.max(POLAR_TOP, c.polar)) : clampPolar(c.polar);
    if (c.distance !== undefined) this.zoom = clampZoom(c.distance / this.fitDist);
    if (c.mode !== undefined) this.mode = c.mode;
    this.apply();
  }
}
