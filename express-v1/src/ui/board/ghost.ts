// Pure ghost-preview logic (PLAN 5.2): which rotation a tapped cell gets, rotate, mirror, legal dots.
import { canPlace, distinctRots, exitsOf, legalActions, mirrorRot } from '../../engine';
import type { Action, BoardState, GameState, MapDef, PieceKind, Rot, Seat } from '../../shared/types';

export interface Ghost { cell: number; kind: PieceKind; rot: Rot; legal: boolean }

const norm = (r: number): Rot => (((r % 4) + 4) % 4) as Rot;
const sig = (kind: PieceKind, rot: Rot): string =>
  exitsOf(kind, rot).map((g) => g.join('')).sort().join('|');

/** Next rotation clockwise that looks different (so a straight piece turns on every tap). */
export function nextRot(kind: PieceKind, rot: Rot): Rot {
  const here = sig(kind, rot);
  for (let i = 1; i <= 4; i++) {
    const r = norm(rot + i);
    if (sig(kind, r) !== here) return r;
  }
  return rot;
}

/**
 * Rotation for a ghost dropped on `cell`: the preferred one when legal, otherwise the next legal rotation clockwise.
 * No legal rotation: the preferred one, flagged illegal (drawn red).
 */
export function placeGhost(map: MapDef, board: BoardState, kind: PieceKind, cell: number, preferred: Rot): Ghost {
  let r: Rot = preferred;
  const seen = new Set<string>();
  for (let i = 0; i < 4; i++) {
    const s = sig(kind, r);
    if (!seen.has(s)) {
      seen.add(s);
      if (canPlace(map, board, kind, cell, r)) return { cell, kind, rot: r, legal: true };
    }
    r = norm(r + 1);
  }
  return { cell, kind, rot: preferred, legal: false };
}

/** Rotate button / tap on the ghost: next rotation clockwise, legal or not. */
export function rotateGhost(map: MapDef, board: BoardState, g: Ghost): Ghost {
  const rot = nextRot(g.kind, g.rot);
  return { ...g, rot, legal: canPlace(map, board, g.kind, g.cell, rot) };
}

/** Mirror button: the rotation whose exits are the left-right flip. */
export function mirrorGhost(map: MapDef, board: BoardState, g: Ghost): Ghost {
  const rot = mirrorRot(g.kind, g.rot);
  return { ...g, rot, legal: canPlace(map, board, g.kind, g.cell, rot) };
}

/** Moves the ghost to another cell, keeping the current rotation when it is legal there. */
export function moveGhost(map: MapDef, board: BoardState, g: Ghost, cell: number): Ghost {
  return placeGhost(map, board, g.kind, cell, g.rot);
}

/** Cells where some rotation of `kind` is legal (the gold dots). For a floo die pass kind null: stations without a fireplace. */
export function legalCells(g: GameState, seat: Seat, die: 0 | 1 | 2 | 3, kind: PieceKind | null): Set<number> {
  const out = new Set<number>();
  const acts: Action[] = legalActions(g, seat, die);
  for (const a of acts) {
    if (a.t === 'floo') { if (kind === null) out.add(a.cell); }
    else if (kind !== null && a.kind === kind) out.add(a.cell);
  }
  return out;
}

export { distinctRots };
