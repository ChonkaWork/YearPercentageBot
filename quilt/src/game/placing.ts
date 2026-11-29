// The placement interaction of docs/PLAN.md 4 as pure functions. The UI keeps one `Placing` in the store and replaces it with the result of these.
import { RULES, pieceOf } from '../content/pieces';
import { clampSpot, fitsAt, firstSpot, magnet, orient, reorient, type Orient, type Spot } from '../engine/geometry';
import type { Cell, Intent, PieceDef, PieceId, Rot } from '../shared/types';

export type Placing =
  | { kind: 'piece'; piece: PieceId; spot: Spot; legal: boolean }
  | { kind: 'latka'; x: number | null; y: number | null };

export const GRID = RULES.grid;
export const TAP_MAX_MOVE = 10;       // px
export const TAP_MAX_MS = 350;

/** 4.1: the patch appears in a legal place. Null when it fits nowhere. */
export function pickPiece(rows: readonly number[], piece: PieceDef): Placing | null {
  const spot = firstSpot(rows, piece, GRID);
  return spot ? { kind: 'piece', piece: piece.id, spot, legal: true } : null;
}

export function isLegal(rows: readonly number[], spot: Spot): boolean {
  return fitsAt(rows, spot.o, spot.x, spot.y, GRID);
}

function withSpot(rows: readonly number[], p: Extract<Placing, { kind: 'piece' }>, spot: Spot): Placing {
  return { ...p, spot, legal: isLegal(rows, spot) };
}

/** 4.2 drag: the patch moves by whole cells from where the drag started, never leaving the quilt. No magnet while dragging. */
export function dragTo(rows: readonly number[], p: Extract<Placing, { kind: 'piece' }>, start: Spot, dxCells: number, dyCells: number): Placing {
  const c = clampSpot(start.o, start.x + dxCells, start.y + dyCells, GRID);
  return withSpot(rows, p, { o: start.o, x: c.x, y: c.y });
}

/** 4.2 tap: the middle of the bounding box lands on the tapped cell. */
export function tapAt(rows: readonly number[], p: Extract<Placing, { kind: 'piece' }>, cx: number, cy: number): Placing {
  const o = p.spot.o;
  const c = clampSpot(o, cx - Math.floor((o.w - 1) / 2), cy - Math.floor((o.h - 1) / 2), GRID);
  return withSpot(rows, p, { o, x: c.x, y: c.y });
}

/** 4.2 magnet, after a drag or a tap. `moved` tells the UI to tick. */
export function settle(rows: readonly number[], p: Extract<Placing, { kind: 'piece' }>): { placing: Placing; moved: boolean } {
  const { o, x, y } = p.spot;
  if (fitsAt(rows, o, x, y, GRID)) return { placing: withSpot(rows, p, p.spot), moved: false };
  const m = magnet(rows, o, x, y, GRID);
  if (!m) return { placing: withSpot(rows, p, p.spot), moved: false };
  return { placing: withSpot(rows, p, { o, x: m.x, y: m.y }), moved: m.x !== x || m.y !== y };
}

/** 4.3 */
export function rotated(rows: readonly number[], p: Extract<Placing, { kind: 'piece' }>): Placing {
  const o = p.spot.o;
  const next = orient(pieceOf(p.piece).cells, ((o.rot + 1) % 4) as Rot, o.flip);
  return withSpot(rows, p, reorient(rows, p.spot, next, GRID));
}

export function flipped(rows: readonly number[], p: Extract<Placing, { kind: 'piece' }>): Placing {
  const o = p.spot.o;
  const next = orient(pieceOf(p.piece).cells, o.rot, !o.flip);
  return withSpot(rows, p, reorient(rows, p.spot, next, GRID));
}

/** 4.6 */
export function buyIntent(p: Extract<Placing, { kind: 'piece' }>): Intent {
  return { t: 'buy', piece: p.piece, rot: p.spot.o.rot, flip: p.spot.o.flip, x: p.spot.x, y: p.spot.y };
}

// ---------- the bonus patch (4.7) ----------

export function isEmptyCell(rows: readonly number[], x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < GRID && y < GRID && ((rows[y] >> x) & 1) === 0;
}

export function latkaTap(rows: readonly number[], p: Extract<Placing, { kind: 'latka' }>, x: number, y: number): { placing: Placing; ok: boolean } {
  if (!isEmptyCell(rows, x, y)) return { placing: p, ok: false };
  return { placing: { kind: 'latka', x, y }, ok: true };
}

/** Dragging the 1x1 ghost: it moves cell by cell and may rest on a covered cell only while dragging; the confirm button needs an empty one. */
export function latkaDrag(p: Extract<Placing, { kind: 'latka' }>, start: { x: number; y: number }, dx: number, dy: number): Placing {
  void p;
  return { kind: 'latka', x: Math.max(0, Math.min(GRID - 1, start.x + dx)), y: Math.max(0, Math.min(GRID - 1, start.y + dy)) };
}

export function latkaReady(rows: readonly number[], p: Extract<Placing, { kind: 'latka' }>): boolean {
  return p.x !== null && p.y !== null && isEmptyCell(rows, p.x, p.y);
}

// ---------- drawing helpers ----------

/** Base cells turned and mirrored like `orient`, but in the original order and without sorting, so that decorations stay on "their" cells. */
export function orderedCells(cells: readonly Cell[], rot: Rot, flip: boolean): Cell[] {
  let pts = cells.map(([x, y]) => [flip ? -x : x, y] as [number, number]);
  for (let i = 0; i < rot; i++) pts = pts.map(([x, y]) => [-y, x] as [number, number]);
  const minX = Math.min(...pts.map((q) => q[0]));
  const minY = Math.min(...pts.map((q) => q[1]));
  return pts.map(([x, y]) => [x - minX, y - minY] as const);
}

/** Cells of a patch on the quilt that lie on covered cells (for the hatch of an illegal spot). */
export function clashCells(rows: readonly number[], o: Pick<Orient, 'cells'>, x: number, y: number): Cell[] {
  return o.cells.filter(([cx, cy]) => {
    const qx = cx + x, qy = cy + y;
    return qx < 0 || qy < 0 || qx >= GRID || qy >= GRID || ((rows[qy] >> qx) & 1) === 1;
  });
}

// ---------- keeping the placing state honest ----------

import type { GameView } from '../shared/types';

/**
 * After every snapshot: a placement survives only while it is my turn and its patch is still for sale (so it survives a reconnect);
 * a waiting bonus patch opens the latka mode by itself.
 */
export function reconcilePlacing(view: GameView | null, placing: Placing | null): Placing | null {
  if (!view || view.phase !== 'play' || !view.yourTurn) return null;
  if (view.pending > 0) return placing?.kind === 'latka' ? placing : { kind: 'latka', x: null, y: null };
  if (!placing || placing.kind === 'latka') return null;
  return view.offers.some((o) => o.piece === placing.piece) ? placing : null;
}
