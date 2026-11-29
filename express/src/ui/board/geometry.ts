// Pure geometry for drawing (PLAN 5.3): rails as SVG path strings, shared by the board, dice, mini board and how-to demos.
import { exitsOf } from '../../engine/pieces';
import { GRID } from '../../shared/constants';
import type { Dir, PieceKind, Rot } from '../../shared/types';

export const CELL = 100;
export const BOARD_SIZE = GRID * CELL;
/** Edge midpoints N E S W of a cell. */
export const MID: readonly (readonly [number, number])[] = [[50, 0], [100, 50], [50, 100], [0, 50]];
const CORNER: Record<string, readonly [number, number]> = { '0,1': [100, 0], '1,2': [100, 100], '2,3': [0, 100], '0,3': [0, 0] };

export const cellX = (cell: number): number => (cell % GRID) * CELL;
export const cellY = (cell: number): number => Math.floor(cell / GRID) * CELL;
export const cellCentre = (cell: number): { x: number; y: number } => ({ x: cellX(cell) + 50, y: cellY(cell) + 50 });

/** Cell under a point in board units, or null outside. */
export function cellAtPoint(x: number, y: number): number | null {
  if (x < 0 || y < 0 || x >= BOARD_SIZE || y >= BOARD_SIZE) return null;
  return Math.floor(y / CELL) * GRID + Math.floor(x / CELL);
}

export interface Traversal { a: Dir; b: Dir; d: string }

/** The drawn way between two exits of one group: a straight line (opposite sides) or a quarter circle (adjacent sides). */
export function traversal(a: Dir, b: Dir): Traversal {
  const [x0, y0] = MID[a], [x1, y1] = MID[b];
  if ((a + 2) % 4 === b) return { a, b, d: `M${x0} ${y0}L${x1} ${y1}` };
  const [cx, cy] = CORNER[[a, b].sort((p, q) => p - q).join(',')];
  const cross = (x0 - cx) * (y1 - cy) - (y0 - cy) * (x1 - cx);
  return { a, b, d: `M${x0} ${y0}A50 50 0 0 ${cross > 0 ? 1 : 0} ${x1} ${y1}` };
}

/** Every exit pair inside every group of the piece: a switch has 3, a cross 6, a dcurve 2 (one per group). */
export function traversals(kind: PieceKind, rot: Rot): Traversal[] {
  const out: Traversal[] = [];
  for (const group of exitsOf(kind, rot)) {
    for (let i = 0; i < group.length; i++) for (let j = i + 1; j < group.length; j++) out.push(traversal(group[i], group[j]));
  }
  return out;
}

const STUB = 24;
/** Direction vectors N E S W. */
const VEC: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/**
 * What to draw for a piece: `rails` are visible rail paths; `hidden` are the dotted hints of a tunnel's hidden part;
 * `stubs` are the short rails that enter a tunnel portal.
 */
export function trackPaths(kind: PieceKind, rot: Rot): { rails: string[]; branch: string[]; hidden: string[] } {
  const ts = traversals(kind, rot);
  // In a group of three or four exits the straight ways are the main rails and the quarter-circle ways are drawn as thin branches.
  const big = exitsOf(kind, rot).some((g) => g.length >= 3);
  if (kind === 'tunnelS' || kind === 'tunnelC') {
    const rails: string[] = [];
    for (const g of exitsOf(kind, rot)) {
      for (const d of g) {
        const [x, y] = MID[d];
        rails.push(`M${x} ${y}L${x - VEC[d][0] * STUB} ${y - VEC[d][1] * STUB}`);
      }
    }
    return { rails, branch: [], hidden: ts.map((t) => t.d) };
  }
  if (big) {
    return {
      rails: ts.filter((t) => (t.a + 2) % 4 === t.b).map((t) => t.d),
      branch: ts.filter((t) => (t.a + 2) % 4 !== t.b).map((t) => t.d),
      hidden: [],
    };
  }
  return { rails: ts.map((t) => t.d), branch: [], hidden: [] };
}

/** Exits of a piece as a flat list of directions. */
export const exitDirs = (kind: PieceKind, rot: Rot): Dir[] => exitsOf(kind, rot).flat();

/** A rail stub that runs from an edge into a station or depot cell. */
export function stationStub(d: Dir): string {
  const [x, y] = MID[d];
  return `M${x} ${y}L${50 + VEC[d][0] * 30} ${50 + VEC[d][1] * 30}`;
}

export const vec = (d: Dir): readonly [number, number] => VEC[d];
