// Picking by pure maths (docs/PLAN.md 5.6): column boxes, ground fallback, actionable assist, occlusion rule. No meshes, no WebGL.
import { Vector3, type PerspectiveCamera } from 'three';
import type { Cell } from '../shared/types.ts';
import { PLATE_BOTTOM, PUMPKIN_H, TOP, WITCH_H, cellAt, cellX, cellZ, floorsOf } from './layout.ts';

export interface PickRect { left: number; top: number; width: number; height: number }
export interface PickCtx {
  /** 25 board values: 0..3 floors, 4 = pumpkin. */
  levels: ArrayLike<number>;
  /** true where a witch (or a witch ghost) stands. */
  witch: ArrayLike<boolean | number>;
  /** true where a tap means something (a mark other than `last`, or one of my selectable witches). */
  actionable: ArrayLike<boolean | number>;
}
export interface Picked { cell: Cell; exact: boolean }

export const ASSIST_PX = 30;
const GROUND_MARGIN = 0.4;

const o = new Vector3();
const d = new Vector3();
const p = new Vector3();

/** Top of the pick column of a cell. */
export function columnTop(level: number, hasWitch: boolean): number {
  let h = TOP[floorsOf(level)];
  if (level >= 4) h += PUMPKIN_H;
  if (hasWitch) h += WITCH_H;
  return Math.max(h, 0.1);
}

function setRay(cam: PerspectiveCamera, rect: PickRect, x: number, y: number): void {
  const nx = ((x - rect.left) / rect.width) * 2 - 1;
  const ny = -(((y - rect.top) / rect.height) * 2 - 1);
  o.setFromMatrixPosition(cam.matrixWorld);
  d.set(nx, ny, 0.5).unproject(cam).sub(o).normalize();
}

/** Slab test of the current ray against one axis-aligned box; returns the entry distance or -1. */
function slab(minx: number, miny: number, minz: number, maxx: number, maxy: number, maxz: number): number {
  let t0 = 0, t1 = Infinity;
  const ox = [o.x, o.y, o.z], dx = [d.x, d.y, d.z];
  const mn = [minx, miny, minz], mx = [maxx, maxy, maxz];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(dx[i]) < 1e-9) {
      if (ox[i] < mn[i] || ox[i] > mx[i]) return -1;
    } else {
      let a = (mn[i] - ox[i]) / dx[i], b = (mx[i] - ox[i]) / dx[i];
      if (a > b) { const s = a; a = b; b = s; }
      if (a > t0) t0 = a;
      if (b < t1) t1 = b;
      if (t0 > t1) return -1;
    }
  }
  return t0;
}

/** Exact hit: the nearest column the ray passes through, or -1. Uses the ray set by setRay. */
function columnHit(ctx: PickCtx): Cell {
  let best = -1, bt = Infinity;
  for (let c = 0; c < 25; c++) {
    const cx = cellX(c), cz = cellZ(c);
    const t = slab(cx - 0.5, PLATE_BOTTOM, cz - 0.5, cx + 0.5, columnTop(ctx.levels[c], !!ctx.witch[c]), cz + 0.5);
    if (t >= 0 && t < bt) { bt = t; best = c; }
  }
  return best;
}

/** Projects a world point to client coordinates. */
export function project(cam: PerspectiveCamera, rect: PickRect, wx: number, wy: number, wz: number, out: { x: number; y: number }): { x: number; y: number } {
  p.set(wx, wy, wz).project(cam);
  out.x = rect.left + ((p.x + 1) / 2) * rect.width;
  out.y = rect.top + ((1 - p.y) / 2) * rect.height;
  return out;
}

const pa = { x: 0, y: 0 };
const pb = { x: 0, y: 0 };
const topCentre = (cam: PerspectiveCamera, rect: PickRect, ctx: PickCtx, c: Cell, out: { x: number; y: number }) =>
  project(cam, rect, cellX(c), TOP[floorsOf(ctx.levels[c])] + (ctx.levels[c] >= 4 ? PUMPKIN_H : 0) + 0.02, cellZ(c), out);

/** The cell a tap at client (x, y) means, or null. */
export function pick(x: number, y: number, cam: PerspectiveCamera, rect: PickRect, ctx: PickCtx): Picked | null {
  setRay(cam, rect, x, y);
  let cand = columnHit(ctx);
  let exact = true;
  if (cand < 0 && d.y < -1e-6) {
    const t = -o.y / d.y;
    const gx = o.x + d.x * t, gz = o.z + d.z * t;
    if (Math.abs(gx) <= 2.5 + GROUND_MARGIN && Math.abs(gz) <= 2.5 + GROUND_MARGIN) {
      cand = cellAt(Math.max(-2.49, Math.min(2.49, gx)), Math.max(-2.49, Math.min(2.49, gz)));
      exact = false;
    }
  }
  if (cand >= 0 && ctx.actionable[cand]) return { cell: cand, exact };
  // assist: the nearest actionable cell within ASSIST_PX of the tap
  let near = -1, nd = ASSIST_PX * ASSIST_PX;
  for (let c = 0; c < 25; c++) {
    if (!ctx.actionable[c]) continue;
    topCentre(cam, rect, ctx, c, pa);
    const dd = (pa.x - x) * (pa.x - x) + (pa.y - y) * (pa.y - y);
    if (dd <= nd) { nd = dd; near = c; }
  }
  if (near >= 0) {
    if (cand < 0) return { cell: near, exact: false };
    topCentre(cam, rect, ctx, cand, pb);
    const dc = (pb.x - x) * (pb.x - x) + (pb.y - y) * (pb.y - y);
    if (nd < dc) return { cell: near, exact: false };
  }
  return cand >= 0 ? { cell: cand, exact } : null;
}

/** A client point that picks `cell` by a column hit (for tests and `cellPoint`), or null when the cell is hidden or off screen. */
export function cellPoint(cell: Cell, cam: PerspectiveCamera, rect: PickRect, ctx: PickCtx): { x: number; y: number } | null {
  const cx = cellX(cell), cz = cellZ(cell);
  const top = columnTop(ctx.levels[cell], !!ctx.witch[cell]);
  const surf = TOP[floorsOf(ctx.levels[cell])] + (ctx.levels[cell] >= 4 ? PUMPKIN_H : 0);
  const tries: [number, number, number][] = [];
  for (const h of [surf + 0.02, top - 0.05, (surf + top) / 2, 0.05]) {
    tries.push([cx, h, cz]);
    for (const [ox, oz] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) tries.push([cx + ox, h, cz + oz]);
  }
  const out = { x: 0, y: 0 };
  let first: { x: number; y: number } | null = null;
  for (const [wx, wy, wz] of tries) {
    project(cam, rect, wx, wy, wz, out);
    if (out.x < rect.left || out.x > rect.left + rect.width || out.y < rect.top || out.y > rect.top + rect.height) continue;
    if (!first) first = { x: out.x, y: out.y };
    setRay(cam, rect, out.x, out.y);
    if (columnHit(ctx) === cell) return { x: out.x, y: out.y };
  }
  return first;
}
