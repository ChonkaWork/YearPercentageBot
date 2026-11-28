// Pure ghost-preview logic of the night screen (PLAN-V2 7.2): which orientation a tapped cell gets, rotate, flip, legal dots.
// Legality is injected (`GhostCtx.canPlace`, default the engine's `canPlace2`), so the logic is tested with a local fake.
import { canPlace2, canonOrient, orientsOf, type Orient, type PlaceCheck } from '../../engine2';
import type { Rot } from '../../shared/types';
import type { Kind2, Layout2, Placed2 } from '../../shared/types2';

export type CanPlace2Fn = (layout: Layout2, pieces: Placed2[], kind: Kind2, cell: number, rot: Rot, flip: boolean) => PlaceCheck;

export interface GhostCtx {
  layout: Layout2;
  pieces: Placed2[];
  /** Legality check with the engine's signature. Defaults to `canPlace2`. */
  canPlace?: CanPlace2Fn;
}

export interface Ghost2 {
  cell: number;
  kind: Kind2;
  rot: Rot;
  flip: boolean;
  legal: boolean;
  /** Why the ghost is illegal (`'ok'` when legal): shown in the toast. */
  reason: PlaceCheck;
}

const check = (ctx: GhostCtx, kind: Kind2, cell: number, o: Orient): PlaceCheck =>
  (ctx.canPlace ?? canPlace2)(ctx.layout, ctx.pieces, kind, cell, o.rot, o.flip);

const make = (ctx: GhostCtx, kind: Kind2, cell: number, o: Orient): Ghost2 => {
  const reason = check(ctx, kind, cell, o);
  return { cell, kind, rot: o.rot, flip: o.flip, legal: reason === 'ok', reason };
};

/** True when the flip button changes the piece (a symmetric kind such as `railS` or `kingsX` has nothing to flip). */
export function canFlip2(kind: Kind2): boolean {
  return orientsOf(kind).some((o) => {
    const f = canonOrient(kind, o.rot, !o.flip);
    return f.rot !== o.rot || f.flip !== o.flip;
  });
}

/**
 * The orientation for a ghost dropped on `cell`: the preferred one when legal, otherwise the next legal orientation in
 * `orientsOf` order (cyclic from the preferred one). None legal: the preferred one, flagged illegal with its reason (drawn red).
 */
export function placeGhost2(ctx: GhostCtx, kind: Kind2, cell: number, preferred: Orient): Ghost2 {
  const list = orientsOf(kind);
  const pref = canonOrient(kind, preferred.rot, preferred.flip);
  const start = Math.max(0, list.findIndex((o) => o.rot === pref.rot && o.flip === pref.flip));
  for (let i = 0; i < list.length; i++) {
    const o = list[(start + i) % list.length];
    if (check(ctx, kind, cell, o) === 'ok') return { cell, kind, rot: o.rot, flip: o.flip, legal: true, reason: 'ok' };
  }
  return make(ctx, kind, cell, pref);
}

/** Next rotation clockwise with the same flip, skipping duplicates (a straight piece turns on every tap). Legal or not. */
export function rotateGhost2(ctx: GhostCtx, g: Ghost2): Ghost2 {
  const cur = canonOrient(g.kind, g.rot, g.flip);
  const same = orientsOf(g.kind).filter((o) => o.flip === cur.flip);
  const i = same.findIndex((o) => o.rot === cur.rot);
  const next = same.length > 0 ? same[(i + 1) % same.length] : cur;
  return make(ctx, g.kind, g.cell, next);
}

/** Flip button: toggles `flip`, keeps `rot`, then takes the canonical orientation of that layout. */
export function flipGhost2(ctx: GhostCtx, g: Ghost2): Ghost2 {
  return make(ctx, g.kind, g.cell, canonOrient(g.kind, g.rot, !g.flip));
}

/** A ghost dragged to another cell keeps its orientation when legal there. */
export function moveGhost2(ctx: GhostCtx, g: Ghost2, cell: number): Ghost2 {
  return placeGhost2(ctx, g.kind, cell, { rot: g.rot, flip: g.flip });
}

/** Cells where some orientation of `kind` is legal (the gold dots). */
export function legalCells2(ctx: GhostCtx, kind: Kind2): Set<number> {
  const out = new Set<number>();
  const list = orientsOf(kind);
  for (let cell = 0; cell < 49; cell++) {
    if (list.some((o) => check(ctx, kind, cell, o) === 'ok')) out.add(cell);
  }
  return out;
}
