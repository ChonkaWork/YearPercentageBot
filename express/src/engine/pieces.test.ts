import { describe, expect, it } from 'vitest';
import type { Dir, PieceKind, Rot } from '../shared/types';
import { distinctRots, exitsOf, mirrorRot } from './index';

const KINDS: PieceKind[] = ['straight', 'curve', 'switch', 'cross', 'dcurve', 'halt', 'bridge', 'tunnelS', 'tunnelC'];
const ROTS: Rot[] = [0, 1, 2, 3];

// Hand-written: groups sorted ascending inside, in base order.
const TABLE: Record<PieceKind, Dir[][][]> = {
  straight: [[[0, 2]], [[1, 3]], [[0, 2]], [[1, 3]]],
  curve: [[[0, 1]], [[1, 2]], [[2, 3]], [[0, 3]]],
  switch: [[[0, 1, 2]], [[1, 2, 3]], [[0, 2, 3]], [[0, 1, 3]]],
  cross: [[[0, 1, 2, 3]], [[0, 1, 2, 3]], [[0, 1, 2, 3]], [[0, 1, 2, 3]]],
  dcurve: [[[0, 1], [2, 3]], [[1, 2], [0, 3]], [[2, 3], [0, 1]], [[0, 3], [1, 2]]],
  halt: [[[0, 2]], [[1, 3]], [[0, 2]], [[1, 3]]],
  bridge: [[[0, 2]], [[1, 3]], [[0, 2]], [[1, 3]]],
  tunnelS: [[[0, 2]], [[1, 3]], [[0, 2]], [[1, 3]]],
  tunnelC: [[[0, 1]], [[1, 2]], [[2, 3]], [[0, 3]]],
};

const norm = (gs: Dir[][]): string => gs.map((g) => g.slice().sort().join('')).sort().join('|');
const flip = (d: Dir): Dir => (d === 1 ? 3 : d === 3 ? 1 : d);

describe('pieces', () => {
  it('exitsOf matches the hand-written table for 9 kinds x 4 rotations', () => {
    for (const k of KINDS) for (const r of ROTS) expect(exitsOf(k, r)).toEqual(TABLE[k][r]);
  });

  it('exitsOf returns a fresh copy', () => {
    const a = exitsOf('straight', 0);
    a[0].push(1);
    expect(exitsOf('straight', 0)).toEqual([[0, 2]]);
  });

  it('mirrorRot equals the left-right flip for all 36 cases', () => {
    let n = 0;
    for (const k of KINDS) {
      for (const r of ROTS) {
        const flipped = exitsOf(k, r).map((g) => g.map(flip));
        expect(norm(exitsOf(k, mirrorRot(k, r)))).toBe(norm(flipped));
        n++;
      }
    }
    expect(n).toBe(36);
  });

  it('distinctRots lists rotations with different exit sets', () => {
    expect(distinctRots('straight')).toEqual([0, 1]);
    expect(distinctRots('cross')).toEqual([0]);
    expect(distinctRots('dcurve')).toEqual([0, 1]);
    expect(distinctRots('curve')).toEqual([0, 1, 2, 3]);
    expect(distinctRots('switch')).toEqual([0, 1, 2, 3]);
    expect(distinctRots('tunnelC')).toEqual([0, 1, 2, 3]);
    for (const k of KINDS) {
      const keys = distinctRots(k).map((r) => norm(exitsOf(k, r)));
      expect(new Set(keys).size).toBe(keys.length);
      for (const r of ROTS) expect(keys).toContain(norm(exitsOf(k, r)));
    }
  });
});
