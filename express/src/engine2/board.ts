// Board geometry and per-orientation shape tables (PLAN-V2 2.1, 4.3). Pure.
import type { Dir, Rot } from '../shared/types';
import type { Exit2, Kind2, Placed2, Wire } from '../shared/types2';
import { exitsOf2, KINDS2 } from './pieces';

const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const NEIGH = new Int8Array(49 * 4).fill(-1);
for (let c = 0; c < 49; c++) {
  const x = c % 7, y = Math.floor(c / 7);
  for (let d = 0; d < 4; d++) {
    const nx = x + DX[d], ny = y + DY[d];
    if (nx >= 0 && nx < 7 && ny >= 0 && ny < 7) NEIGH[c * 4 + d] = ny * 7 + nx;
  }
}

/** Neighbour cell in direction `d`, or null off the board. */
export function neighbour2(cell: number, d: Dir): number | null {
  const n = NEIGH[cell * 4 + d];
  return n < 0 ? null : n;
}

/** Direction from `a` to the neighbouring cell `b`, or null when they do not touch. */
export function dirBetween(a: number, b: number): Dir | null {
  for (let d = 0; d < 4; d++) if (NEIGH[a * 4 + d] === b) return d as Dir;
  return null;
}

/** 49 entries, `null` for an empty cell. */
export function grid2(pieces: Placed2[]): (Placed2 | null)[] {
  const g: (Placed2 | null)[] = new Array(49).fill(null);
  for (const p of pieces) g[p.cell] = p;
  return g;
}

/** Exit facts of one orientation, indexed by direction. */
export interface Shape {
  /** Net of the exit on each side, or null for a blank side. */
  facing: readonly (Wire | null)[];
  /** Group index of the exit on each side, or -1. */
  groupAt: readonly number[];
  groups: readonly (readonly Exit2[])[];
  /** Per group: contains both nets. */
  station: readonly boolean[];
}

const SHAPES: Shape[] = [];
KINDS2.forEach((kind, ki) => {
  for (let rot = 0; rot < 4; rot++) {
    for (let f = 0; f < 2; f++) {
      const groups = exitsOf2(kind, rot as Rot, f === 1);
      const facing: (Wire | null)[] = [null, null, null, null];
      const groupAt = [-1, -1, -1, -1];
      groups.forEach((g, gi) => g.forEach((e) => { facing[e.dir] = e.net; groupAt[e.dir] = gi; }));
      SHAPES[ki * 8 + rot * 2 + f] = {
        facing, groupAt, groups,
        station: groups.map((g) => g.some((e) => e.net === 'rail') && g.some((e) => e.net === 'road')),
      };
    }
  }
});
const KIND_INDEX: Record<string, number> = {};
KINDS2.forEach((k, i) => { KIND_INDEX[k] = i; });

/** Cached shape tables of an orientation (no allocation). */
export function shapeOf(kind: Kind2, rot: Rot, flip: boolean): Shape {
  return SHAPES[KIND_INDEX[kind] * 8 + rot * 2 + (flip ? 1 : 0)];
}

export const opposite = (d: number): Dir => ((d + 2) % 4) as Dir;
