// Patch geometry: orientations, bit rows, fitting. Pure, no I/O. Used by the engine, the bots and the UI (ghost preview).
import type { Cell, PieceDef, Rot } from '../shared/types.ts';

export interface Orient {
  rot: Rot; flip: boolean;
  cells: Cell[];        // normalised: min x = min y = 0, sorted by y then x
  w: number; h: number;
  rows: number[];       // h bitmasks, bit x set when (x, row) is a cell
}

export const LATKA_CELLS: readonly Cell[] = [[0, 0]];

/** Mirrors horizontally when `flip`, then turns clockwise `rot` quarter turns, then normalises to the top-left corner. */
export function orient(cells: readonly Cell[], rot: Rot, flip: boolean): Orient {
  let pts = cells.map(([x, y]) => [flip ? -x : x, y] as [number, number]);
  for (let i = 0; i < rot; i++) pts = pts.map(([x, y]) => [-y, x] as [number, number]);
  const minX = Math.min(...pts.map((q) => q[0]));
  const minY = Math.min(...pts.map((q) => q[1]));
  const norm = pts.map(([x, y]) => [x - minX, y - minY] as [number, number]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const w = Math.max(...norm.map((q) => q[0])) + 1;
  const h = Math.max(...norm.map((q) => q[1])) + 1;
  const rows = new Array<number>(h).fill(0);
  for (const [x, y] of norm) rows[y] |= 1 << x;
  return { rot, flip, cells: norm, w, h, rows };
}

const cache = new Map<string, Orient[]>();

/** The distinct orientations of a patch (1 to 8), in a stable order: flip false before true, rot ascending. */
export function orientations(piece: Pick<PieceDef, 'id' | 'cells'>): Orient[] {
  const key = piece.id + ':' + piece.cells.map((c) => c.join(',')).join(';');
  const hit = cache.get(key);
  if (hit) return hit;
  const seen = new Set<string>();
  const out: Orient[] = [];
  for (const flip of [false, true]) {
    for (const rot of [0, 1, 2, 3] as const) {
      const o = orient(piece.cells, rot, flip);
      const sig = o.w + '|' + o.rows.join(',');
      if (seen.has(sig)) continue;
      seen.add(sig);
      out.push(o);
    }
  }
  cache.set(key, out);
  return out;
}

/** True when the oriented patch with its top-left corner at (x, y) is inside the quilt and covers only empty cells. */
export function fitsAt(rows: readonly number[], o: Pick<Orient, 'rows' | 'w' | 'h'>, x: number, y: number, grid: number): boolean {
  if (!Number.isInteger(x) || !Number.isInteger(y)) return false;
  if (x < 0 || y < 0 || x + o.w > grid || y + o.h > grid) return false;
  for (let r = 0; r < o.h; r++) if ((rows[y + r] & (o.rows[r] << x)) !== 0) return false;
  return true;
}

export function stamp(rows: readonly number[], o: Pick<Orient, 'rows' | 'h'>, x: number, y: number): number[] {
  const out = rows.slice();
  for (let r = 0; r < o.h; r++) out[y + r] |= o.rows[r] << x;
  return out;
}

/** Some orientation fits somewhere. */
export function anyFit(rows: readonly number[], piece: Pick<PieceDef, 'id' | 'cells'>, grid: number): boolean {
  for (const o of orientations(piece)) {
    for (let y = 0; y + o.h <= grid; y++) for (let x = 0; x + o.w <= grid; x++) if (fitsAt(rows, o, x, y, grid)) return true;
  }
  return false;
}

export function countFilled(rows: readonly number[]): number {
  let n = 0;
  for (let v of rows) while (v) { v &= v - 1; n++; }
  return n;
}

/** A fully covered size x size square exists. */
export function hasSquare(rows: readonly number[], size: number, grid: number): boolean {
  const full = (1 << size) - 1;
  for (let y = 0; y + size <= grid; y++) {
    for (let x = 0; x + size <= grid; x++) {
      let ok = true;
      for (let r = 0; r < size && ok; r++) if (((rows[y + r] >> x) & full) !== full) ok = false;
      if (ok) return true;
    }
  }
  return false;
}

// ---------- helpers for the placement UI (docs/PLAN.md 4) ----------

export interface Spot { o: Orient; x: number; y: number }

/** Keeps a patch inside the quilt. */
export function clampSpot(o: Pick<Orient, 'w' | 'h'>, x: number, y: number, grid: number): { x: number; y: number } {
  return { x: Math.max(0, Math.min(grid - o.w, x)), y: Math.max(0, Math.min(grid - o.h, y)) };
}

/** Legal positions of one orientation, nearest to (x, y) first (Manhattan distance; ties: upper, then more to the left). */
function legalNear(rows: readonly number[], o: Orient, x: number, y: number, grid: number, maxCheb: number): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  for (let yy = 0; yy + o.h <= grid; yy++) {
    for (let xx = 0; xx + o.w <= grid; xx++) {
      if (Math.max(Math.abs(xx - x), Math.abs(yy - y)) > maxCheb) continue;
      if (!fitsAt(rows, o, xx, yy, grid)) continue;
      const d = Math.abs(xx - x) + Math.abs(yy - y);
      if (d < bestD) { bestD = d; best = { x: xx, y: yy }; }
    }
  }
  return best;
}

/**
 * The magnet: where a patch dropped at (x, y) should settle. A legal drop stays; an illegal one slides to the nearest
 * legal position at most `reach` cells away (default 1, diagonals included); otherwise null and the patch stays put, shown as illegal.
 */
export function magnet(rows: readonly number[], o: Orient, x: number, y: number, grid: number, reach = 1): { x: number; y: number } | null {
  if (fitsAt(rows, o, x, y, grid)) return { x, y };
  return legalNear(rows, o, x, y, grid, reach);
}

/**
 * Where a freshly picked patch appears: base orientation at the legal position nearest to the middle of the quilt;
 * if the base orientation fits nowhere, the first orientation (in `orientations` order) that fits. Null: fits nowhere.
 */
export function firstSpot(rows: readonly number[], piece: Pick<PieceDef, 'id' | 'cells'>, grid: number): Spot | null {
  for (const o of orientations(piece)) {
    const at = legalNear(rows, o, Math.floor((grid - o.w) / 2), Math.floor((grid - o.h) / 2), grid, grid);
    if (at) return { o, x: at.x, y: at.y };
  }
  return null;
}

/**
 * Rotate or flip in place: the new orientation keeps the centre of the bounding box (rounded down), is clamped into
 * the quilt and then pulled by the magnet. Always returns a position inside the quilt; it may be illegal.
 */
export function reorient(rows: readonly number[], from: Spot, to: Orient, grid: number): Spot {
  const cx = from.x + from.o.w / 2;
  const cy = from.y + from.o.h / 2;
  const c = clampSpot(to, Math.floor(cx - to.w / 2 + 0.5), Math.floor(cy - to.h / 2 + 0.5), grid);
  const m = magnet(rows, to, c.x, c.y, grid);
  return { o: to, x: (m ?? c).x, y: (m ?? c).y };
}

/** Cells of a placed patch in quilt coordinates. */
export function cellsAt(o: Pick<Orient, 'cells'>, x: number, y: number): Cell[] {
  return o.cells.map(([cx, cy]) => [cx + x, cy + y] as const);
}
