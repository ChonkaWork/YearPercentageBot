// The numbers of the clock (docs/PLAN.md 5.2) and the transforms derived from them. Shared by the world, the picking and the tests; no WebGL here.
import { Matrix4 } from 'three';

export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;

export { ROSETTE_X } from './consts';
export const ROSETTE_Y = 1.1;
export const ROSETTE_Z = 0.83;
export const ROSETTE_R = 0.15;
export const ROSETTE_PRESS = 0.03;

export const DIAL = { x: 0, y: 3.55, z: 0.66, r: 0.92 } as const;
export const DRAWER = { y: 0.54, front: 0.852, w: 1.6, h: 0.44, travel: 0.95, trayTop: 0.7 } as const;
export const DOOR = { hingeX: 1.0, y: 2.6, z: -0.65, w: 2.0, h: 2.2, open: -110 * DEG } as const;
export const OPENING = { x: 1.0, y0: 1.5, y1: 3.7, z: -0.65 } as const;
export const FLAP = { y: 1.36, x: 0.65, z0: -0.55, z1: 0.25, hingeZ: 0.25, open: 75 * DEG } as const;
export const TILT_RISE = 0.95;

/** Radians about +z (counter-clockwise seen from the front), so a clockwise hand has a negative angle. */
export function handAngles(h: number, m: number): { hour: number; minute: number } {
  return { minute: -6 * DEG * m, hour: -(30 * DEG * (h % 12) + 0.5 * DEG * m) };
}

/** Signed difference to - from on the circle, in (-pi, pi]. */
export function shortest(from: number, to: number): number {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d <= -Math.PI) d += TAU;
  return d;
}

/** The clock group: lying on its back (-90 degrees about x) and raised, by `k` from 0 (standing) to 1 (lying). */
export function clockMatrix(k: number, out = new Matrix4()): Matrix4 {
  return out.makeRotationX(-Math.PI / 2 * k).setPosition(0, TILT_RISE * k, 0);
}
/** The door pivot (its hinge) in world space, given the clock tilt `k` and the door angle (0 shut, DOOR.open open). */
export function doorMatrix(k: number, angle: number, out = new Matrix4()): Matrix4 {
  const local = new Matrix4().makeRotationY(angle).setPosition(DOOR.hingeX, DOOR.y, DOOR.z);
  return out.copy(clockMatrix(k)).multiply(local);
}
