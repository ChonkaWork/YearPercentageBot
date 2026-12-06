// Picking by pure maths (docs/PLAN.md 5.6): every part is a flat shape with an outward normal in the space of the clock or of the door; the ray
// of a tap is carried into that space and cut with the plane. No meshes, no raycaster, no WebGL (the tests build a bare camera).
import { Matrix4, Vector3, type PerspectiveCamera } from 'three';
import type { PartId } from './api';
import { DIAL, DOOR, DRAWER, FLAP, OPENING, ROSETTE_X, ROSETTE_Y, ROSETTE_Z, clockMatrix, doorMatrix } from './layout';

export interface PickRect { left: number; top: number; width: number; height: number }
/** The state that decides what can be hit: the logical flags of the model and the animated positions. */
export interface PickCtx {
  tilt: number;              // 0 standing .. 1 lying (animated)
  doorAngle: number;         // 0 shut .. DOOR.open (animated)
  drawerOff: number;         // 0 .. DRAWER.travel (animated)
  backOpen: boolean;
  tilted: boolean;
  drawerOpen: boolean;
  bFlap: 'shut' | 'open';
}
export const ASSIST_PX = 28;

interface Shape {
  part: PartId;
  space: 'clock' | 'door';
  axis: 0 | 1 | 2;          // the normal's axis in the space of the shape
  sign: 1 | -1;             // the normal's direction
  at: number;               // the plane's coordinate along `axis`
  a: [number, number];      // bounds along the first of the two other axes (x for axis y or z, y for axis x)
  b: [number, number];      // bounds along the second (y for axis z, z for axis x or y)
  disc?: boolean;           // a disc inside the bounds instead of the rectangle
  opening?: boolean;        // the ray must come through the door opening
  on: boolean;              // can be hit now
}

/** Every shape of the clock for this state. */
export function shapesOf(c: PickCtx): Shape[] {
  const tilted = c.tilted;
  const free = !tilted;
  const s: Shape[] = [];
  const disc = (part: PartId, cx: number, cy: number, z: number, r: number): Shape => ({ part, space: 'clock', axis: 2, sign: 1, at: z, a: [cx - r, cx + r], b: [cy - r, cy + r], disc: true, on: free });
  s.push(disc('dial', DIAL.x, DIAL.y, 0.7, 0.98));
  ROSETTE_X.forEach((x, i) => s.push(disc(`rosette${i}` as PartId, x, ROSETTE_Y, ROSETTE_Z + 0.03, 0.24)));
  const front = DRAWER.front + c.drawerOff;
  s.push({ part: 'drawer', space: 'clock', axis: 2, sign: 1, at: front, a: [-0.8, 0.8], b: [0.32, 0.76], on: free });
  s.push({ part: 'drawer', space: 'clock', axis: 1, sign: 1, at: DRAWER.trayTop, a: [-0.75, 0.75], b: [front - 1.24, front - 0.04], on: free && c.drawerOpen });
  const wall = { w: DOOR.w, h: DOOR.h };
  s.push({ part: 'backdoor', space: 'door', axis: 2, sign: -1, at: -0.031, a: [-wall.w, 0], b: [-wall.h / 2, wall.h / 2], on: free });
  s.push({ part: 'backdoor', space: 'door', axis: 2, sign: 1, at: 0.031, a: [-wall.w, 0], b: [-wall.h / 2, wall.h / 2], on: free && c.backOpen });
  s.push({ part: 'plate', space: 'door', axis: 2, sign: 1, at: 0.036, a: [-1.75, -0.25], b: [-0.45, 0.45], on: free && c.backOpen });
  s.push({ part: 'bflap', space: 'clock', axis: 1, sign: 1, at: FLAP.y, a: [-FLAP.x, FLAP.x], b: [FLAP.z0, FLAP.z1], opening: true, on: free && c.backOpen && c.bFlap === 'shut' });
  s.push({ part: 'letter', space: 'clock', axis: 1, sign: 1, at: FLAP.y - 0.02, a: [-FLAP.x, FLAP.x], b: [FLAP.z0, FLAP.z1], opening: true, on: free && c.backOpen && c.bFlap === 'open' });
  s.push({ part: 'under', space: 'clock', axis: 1, sign: -1, at: 0, a: [-1.7, 1.7], b: [-0.95, 0.95], on: tilted });
  return s;
}

const ax = (v: Vector3, i: 0 | 1 | 2): number => (i === 0 ? v.x : i === 1 ? v.y : v.z);
const others = (axis: 0 | 1 | 2): [0 | 1 | 2, 0 | 1 | 2] => (axis === 2 ? [0, 1] : axis === 1 ? [0, 2] : [1, 2]);

interface Frame { cam: PerspectiveCamera; rect: PickRect; o: Vector3; d: Vector3; clock: Matrix4; door: Matrix4; clockInv: Matrix4; doorInv: Matrix4 }
const frame: Frame = { cam: null as unknown as PerspectiveCamera, rect: { left: 0, top: 0, width: 1, height: 1 }, o: new Vector3(), d: new Vector3(), clock: new Matrix4(), door: new Matrix4(), clockInv: new Matrix4(), doorInv: new Matrix4() };
const lo = new Vector3(), ld = new Vector3(), tmp = new Vector3();

function setFrame(cam: PerspectiveCamera, rect: PickRect, c: PickCtx): Frame {
  frame.cam = cam; frame.rect = rect;
  clockMatrix(c.tilt, frame.clock);
  doorMatrix(c.tilt, c.doorAngle, frame.door);
  frame.clockInv.copy(frame.clock).invert();
  frame.doorInv.copy(frame.door).invert();
  return frame;
}
function setRay(f: Frame, x: number, y: number): void {
  const nx = ((x - f.rect.left) / f.rect.width) * 2 - 1;
  const ny = -(((y - f.rect.top) / f.rect.height) * 2 - 1);
  f.o.setFromMatrixPosition(f.cam.matrixWorld);
  f.d.set(nx, ny, 0.5).unproject(f.cam).sub(f.o).normalize();
}

/** The distance along the current ray at which it hits `sh` (in world units, the transforms are rigid), or -1. */
function hit(f: Frame, sh: Shape): number {
  const inv = sh.space === 'door' ? f.doorInv : f.clockInv;
  lo.copy(f.o).applyMatrix4(inv);
  ld.copy(f.d).transformDirection(inv);
  const da = ax(ld, sh.axis);
  if (da * sh.sign >= -1e-9) return -1;
  const t = (sh.at - ax(lo, sh.axis)) / da;
  if (t <= 0) return -1;
  tmp.copy(ld).multiplyScalar(t).add(lo);
  const [ua, va] = others(sh.axis);
  const u = ax(tmp, ua), v = ax(tmp, va);
  if (sh.disc) {
    const cu = (sh.a[0] + sh.a[1]) / 2, cv = (sh.b[0] + sh.b[1]) / 2, r = (sh.a[1] - sh.a[0]) / 2;
    if ((u - cu) * (u - cu) + (v - cv) * (v - cv) > r * r) return -1;
  } else if (u < sh.a[0] || u > sh.a[1] || v < sh.b[0] || v > sh.b[1]) return -1;
  if (sh.opening) {
    // the ray must have come in through the open back door: it crosses the door plane inside the opening before it reaches the floor
    if (ld.z <= 1e-9) return -1;
    const tc = (OPENING.z - lo.z) / ld.z;
    if (tc <= 0 || tc >= t) return -1;
    const cx = lo.x + ld.x * tc, cy = lo.y + ld.y * tc;
    if (Math.abs(cx) > OPENING.x || cy < OPENING.y0 || cy > OPENING.y1) return -1;
  }
  return t;
}

/** The nearest hit of the current ray: the shape and the distance. */
function nearest(f: Frame, shapes: Shape[]): { sh: Shape; t: number } | null {
  let best: { sh: Shape; t: number } | null = null;
  for (const sh of shapes) {
    if (!sh.on) continue;
    const t = hit(f, sh);
    if (t > 0 && (!best || t < best.t)) best = { sh, t };
  }
  return best;
}

const world = new Vector3();
const pt = { x: 0, y: 0 };
/** A point of a shape (in its own space) as client coordinates, or null when it is behind the camera. */
function toClient(f: Frame, sh: Shape, u: number, v: number): { x: number; y: number } | null {
  const [ua, va] = others(sh.axis);
  const p = [0, 0, 0];
  p[sh.axis] = sh.at; p[ua] = u; p[va] = v;
  world.set(p[0], p[1], p[2]).applyMatrix4(sh.space === 'door' ? f.door : f.clock).project(f.cam);
  if (world.z > 1 || world.z < -1) return null;
  pt.x = f.rect.left + ((world.x + 1) / 2) * f.rect.width;
  pt.y = f.rect.top + ((1 - world.y) / 2) * f.rect.height;
  return pt;
}

/** True when the shape faces the camera (and, for the floor parts, the camera is behind the door). */
function facing(f: Frame, sh: Shape): boolean {
  const inv = sh.space === 'door' ? f.doorInv : f.clockInv;
  lo.setFromMatrixPosition(f.cam.matrixWorld).applyMatrix4(inv);
  if ((ax(lo, sh.axis) - sh.at) * sh.sign <= 0) return false;
  if (sh.opening) { lo.setFromMatrixPosition(f.cam.matrixWorld).applyMatrix4(f.clockInv); if (lo.z >= OPENING.z) return false; }
  return true;
}

/** What a tap at client (x, y) hits: the nearest shape, else the nearest centre of a facing part within ASSIST_PX. */
export function pickPart(cam: PerspectiveCamera, rect: PickRect, x: number, y: number, c: PickCtx): PartId | null {
  const f = setFrame(cam, rect, c);
  const shapes = shapesOf(c);
  setRay(f, x, y);
  const n = nearest(f, shapes);
  if (n) return n.sh.part;
  let best: PartId | null = null, bd = ASSIST_PX * ASSIST_PX;
  for (const sh of shapes) {
    if (!sh.on || !facing(f, sh)) continue;
    const p = toClient(f, sh, (sh.a[0] + sh.a[1]) / 2, (sh.b[0] + sh.b[1]) / 2);
    if (!p) continue;
    const dd = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (dd <= bd) { bd = dd; best = sh.part; }
  }
  return best;
}

/** The world point a tap hits on a part, or null when it hits none (used by the double-tap focus). */
export function hitPoint(cam: PerspectiveCamera, rect: PickRect, x: number, y: number, c: PickCtx): Vector3 | null {
  const f = setFrame(cam, rect, c);
  setRay(f, x, y);
  const n = nearest(f, shapesOf(c));
  return n ? f.o.clone().addScaledVector(f.d, n.t) : null;
}

/** A client point that picks `part` (the middle of it when that works, else a point near the middle), or null when it cannot be tapped now. */
export function partPoint(cam: PerspectiveCamera, rect: PickRect, part: PartId, c: PickCtx): { x: number; y: number } | null {
  const f = setFrame(cam, rect, c);
  const tries: [number, number][] = [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3], [0.6, 0], [-0.6, 0], [0.3, 0.3], [-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9], [0.9, 0.9], [-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9]];
  for (const sh of shapesOf(c)) {
    if (sh.part !== part || !sh.on || !facing(f, sh)) continue;
    const cu = (sh.a[0] + sh.a[1]) / 2, cv = (sh.b[0] + sh.b[1]) / 2, hu = (sh.a[1] - sh.a[0]) / 2, hv = (sh.b[1] - sh.b[0]) / 2;
    for (const [fu, fv] of tries) {
      const p = toClient(f, sh, cu + fu * hu, cv + fv * hv);
      if (!p) continue;
      if (p.x < rect.left || p.x > rect.left + rect.width || p.y < rect.top || p.y > rect.top + rect.height) continue;
      const out = { x: p.x, y: p.y };
      setRay(f, out.x, out.y);
      const n = nearest(f, shapesOf(c));
      if (n && n.sh.part === part) return out;
    }
  }
  return null;
}
