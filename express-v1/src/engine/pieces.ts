import type { Dir, PieceKind, Rot } from '../shared/types';

/** All 9 piece kinds, in the order of PLAN 1.2. */
export const PIECE_KINDS: readonly PieceKind[] = [
  'straight', 'curve', 'switch', 'cross', 'dcurve', 'halt', 'bridge', 'tunnelS', 'tunnelC',
];

export const opposite = (d: Dir): Dir => ((d + 2) % 4) as Dir;

const BASE: Record<PieceKind, Dir[][]> = {
  straight: [[0, 2]],
  curve: [[0, 1]],
  switch: [[0, 1, 2]],
  cross: [[0, 1, 2, 3]],
  dcurve: [[0, 1], [2, 3]],
  halt: [[0, 2]],
  bridge: [[0, 2]],
  tunnelS: [[0, 2]],
  tunnelC: [[0, 1]],
};

const ROTS: Rot[] = [0, 1, 2, 3];

function rotated(kind: PieceKind, rot: Rot): Dir[][] {
  return BASE[kind].map((g) => g.map((d) => ((d + rot) % 4) as Dir).sort((a, b) => a - b));
}

const TABLE: Record<PieceKind, Dir[][][]> = {} as Record<PieceKind, Dir[][][]>;
const MASKS: Record<PieceKind, number[]> = {} as Record<PieceKind, number[]>;
for (const k of PIECE_KINDS) {
  TABLE[k] = ROTS.map((r) => rotated(k, r));
  MASKS[k] = ROTS.map((r) => TABLE[k][r].reduce((m, g) => g.reduce((mm, d) => mm | (1 << d), m), 0));
}

/** Shared, read-only exit groups (hot paths). Never mutate the result. */
export function groupsOf(kind: PieceKind, rot: Rot): readonly (readonly Dir[])[] {
  return TABLE[kind][rot];
}
/** Bitmask of all exits (bit d set when the piece has an exit on side d). */
export function exitMask(kind: PieceKind, rot: Rot): number {
  return MASKS[kind][rot];
}
/** Index of the group that holds exit `d`, or -1. */
export function groupIndexOf(kind: PieceKind, rot: Rot, d: Dir): number {
  const gs = TABLE[kind][rot];
  for (let i = 0; i < gs.length; i++) if (gs[i].includes(d)) return i;
  return -1;
}

/** Exit groups of a piece: each group sorted ascending, groups in base order. Fresh copy. */
export function exitsOf(kind: PieceKind, rot: Rot): Dir[][] {
  return TABLE[kind][rot].map((g) => g.slice());
}

const key = (groups: readonly (readonly Dir[])[]): string =>
  groups.map((g) => g.slice().sort((a, b) => a - b).join('')).sort().join('|');

const flip = (d: Dir): Dir => (d === 1 ? 3 : d === 3 ? 1 : d);

/** Rotation whose exit groups equal the left-right flip (swap E and W) of `exitsOf(kind, rot)`. */
export function mirrorRot(kind: PieceKind, rot: Rot): Rot {
  const want = key(TABLE[kind][rot].map((g) => g.map(flip)));
  for (const r of ROTS) if (key(TABLE[kind][r]) === want) return r;
  return rot; // unreachable for the 9 kinds
}

/** Rotations that give different exit sets (first of each class). */
export function distinctRots(kind: PieceKind): Rot[] {
  const seen = new Set<string>();
  const out: Rot[] = [];
  for (const r of ROTS) {
    const k = key(TABLE[kind][r]);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(r);
    }
  }
  return out;
}

export const isTunnel = (k: PieceKind): boolean => k === 'tunnelS' || k === 'tunnelC';
