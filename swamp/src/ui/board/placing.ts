// The placing flow on touch (docs/PLAN.md 4.2): a pure reducer plus the helpers the board needs.
import { DX, DY, canPlace, idx, legalPlacements, type Grid } from '../../engine/land';
import type { Dir, Placement, TileDef, TileId } from '../../shared/types';
import { allowedRange, cellKey, inRange } from './window';

export interface Placing {
  tile: TileId;
  anchor: { x: number; y: number } | null;   // the cell the player tapped
  options: Placement[];                      // legal placements that cover the anchor
  index: number;                             // which option the ghost shows
}

export interface PlaceCtx {
  grid: Grid;
  tileOf(id: TileId): TileDef;
  size: number;
}

export type PlacingAction =
  | { type: 'select'; tile: TileId }
  | { type: 'tap'; x: number; y: number }
  | { type: 'rotate' }
  | { type: 'undo' };

const sameCells = (t: TileDef, p: Placement, q: Placement): boolean => {
  // physical duplicate: the same two cells carrying the same terrain and wisps
  const key = (r: Placement): string => {
    const a = `${r.x},${r.y},${t.a.t},${t.a.w}`;
    const b = `${r.x + DX[r.dir]},${r.y + DY[r.dir]},${t.b.t},${t.b.w}`;
    return a < b ? `${a}|${b}` : `${b}|${a}`;
  };
  return key(p) === key(q);
};

/** Direction from `anchor` to the other half of an option. */
export function otherDir(p: Placement, anchor: { x: number; y: number }): Dir {
  return (p.x === anchor.x && p.y === anchor.y ? p.dir : (p.dir + 2) % 4) as Dir;
}

/** Legal placements covering the cell: half a on it with dir 0..3, then half b on it with dir 0..3, duplicates removed. */
export function optionsFor(grid: Grid, tile: TileDef, anchor: { x: number; y: number }, size: number): Placement[] {
  const out: Placement[] = [];
  const add = (p: Placement): void => {
    if (!canPlace(grid, tile, p, size)) return;
    if (out.some((q) => sameCells(tile, p, q))) return;
    out.push(p);
  };
  for (let d = 0; d < 4; d++) add({ x: anchor.x, y: anchor.y, dir: d as Dir });
  for (let d = 0; d < 4; d++) add({ x: anchor.x - DX[d], y: anchor.y - DY[d], dir: d as Dir });
  return out;
}

/** The set of empty cells covered by at least one legal placement ("glowing" cells). */
export function glowCells(legal: readonly Placement[]): Set<string> {
  const s = new Set<string>();
  for (const p of legal) {
    s.add(cellKey(p.x, p.y));
    s.add(cellKey(p.x + DX[p.dir], p.y + DY[p.dir]));
  }
  return s;
}

export function legalOf(grid: Grid, tile: TileDef, size: number): Placement[] {
  return legalPlacements(grid, tile, size);
}

/** Why a cell that does not glow cannot be used. */
export function cellProblem(grid: Grid, x: number, y: number, size: number): 'occupied' | 'too_wide' | 'no_match' {
  if (grid.t[idx(x, y)] !== 0) return 'occupied';
  if (!inRange(allowedRange(grid, size), x, y)) return 'too_wide';
  return 'no_match';
}

export const selected = (s: Placing | null): Placement | null => (s && s.anchor ? s.options[s.index] ?? null : null);

export function reducePlacing(state: Placing | null, action: PlacingAction, ctx: PlaceCtx): Placing | null {
  switch (action.type) {
    case 'select':
      if (state && state.tile === action.tile) return null;
      return { tile: action.tile, anchor: null, options: [], index: 0 };
    case 'tap': {
      if (!state) return state;
      const anchor = { x: action.x, y: action.y };
      const options = optionsFor(ctx.grid, ctx.tileOf(state.tile), anchor, ctx.size);
      if (options.length === 0) return state;
      let index = 0;
      const before = selected(state);
      if (before && state.anchor) {
        const want = otherDir(before, state.anchor);
        const k = options.findIndex((o) => otherDir(o, anchor) === want);
        if (k >= 0) index = k;
      }
      return { tile: state.tile, anchor, options, index };
    }
    case 'rotate':
      if (!state || state.options.length < 2) return state;
      return { ...state, index: (state.index + 1) % state.options.length };
    case 'undo':
      if (!state) return state;
      if (state.anchor) return { tile: state.tile, anchor: null, options: [], index: 0 };
      return null;
  }
}
