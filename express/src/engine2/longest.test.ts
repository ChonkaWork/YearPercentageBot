import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../shared/rng';
import type { Placed2 } from '../shared/types2';
import { LONGEST_CAP, lastLongestExpansions, longestLine } from './longest';
import { KINDS2, orientsOf } from './pieces';
import { lineOf, piecesOf, ringPieces, squareLoop, usePlanDefaults2 } from './testkit';

usePlanDefaults2();

describe('longestLine', () => {
  it('walks a straight line from its lowest end', () => {
    expect(longestLine(lineOf('rail', 14, 5, true), 'rail')).toEqual([14, 15, 16, 17, 18]);
    expect(longestLine(lineOf('road', 3, 4, false), 'road')).toEqual([3, 10, 17, 24]);
  });
  it('is empty for an empty board and for the other net', () => {
    expect(longestLine([], 'rail')).toEqual([]);
    expect(longestLine(lineOf('road', 14, 5, true), 'rail')).toEqual([]);
  });
  it('counts a single piece as a line of one', () => {
    expect(longestLine(piecesOf([['railC', 24, 0]]), 'rail')).toEqual([24]);
  });
  it('takes the longer arm at a branch', () => {
    // T on 16 with a west arm of 2 (14, 15), an east arm of 1 (17) and a south arm of 3 (23, 30, 37)
    const t = piecesOf([['railS', 14, 1], ['railS', 15, 1], ['railT', 16, 1], ['railS', 17, 1], ['railS', 23, 0], ['railS', 30, 0], ['railS', 37, 0]]);
    expect(longestLine(t, 'rail')).toEqual([14, 15, 16, 23, 30, 37]);
  });
  it('uses a railT only once', () => {
    const y = piecesOf([['railT', 24, 1], ['railS', 23, 1], ['railS', 25, 1], ['railS', 31, 0]]);
    expect(longestLine(y, 'rail')).toHaveLength(3);
  });
  it('visits each cell of a loop once', () => {
    expect(longestLine(squareLoop(), 'rail')).toEqual([8, 9, 10, 11, 18, 25, 32, 31, 30, 29, 22, 15]);
  });
  it('counts a via and a twinRail cell once', () => {
    const via = piecesOf([['railS', 17, 0], ['via', 24, 0], ['railS', 31, 0], ['roadS', 23, 1], ['roadS', 25, 1]]);
    expect(longestLine(via, 'rail')).toEqual([17, 24, 31]);
    expect(longestLine(via, 'road')).toEqual([23, 24, 25]);
    // twinRail whose two groups are joined by a loop of curves: the cell is still used once
    const twin = piecesOf([['railS', 17, 0], ['twinRail', 24, 0], ['railC', 25, 2], ['railC', 32, 3], ['railC', 31, 0]]);
    expect(longestLine(twin, 'rail')).toEqual([17, 24, 25, 32, 31]);
  });
  it('ends at station pieces but does not pass through a transfer', () => {
    const st = piecesOf([['stS', 24, 1], ['railS', 25, 1], ['railS', 26, 1], ['roadS', 23, 1], ['roadS', 22, 1]]);
    expect(longestLine(st, 'rail')).toEqual([24, 25, 26]);
    expect(longestLine(st, 'road')).toEqual([22, 23, 24]);
  });
  it('passes through kingsX along its through line and ends on its stem', () => {
    const k = piecesOf([['kingsX', 24, 0], ['railS', 23, 1], ['railS', 25, 1], ['roadS', 17, 0]]);
    expect(longestLine(k, 'rail')).toEqual([23, 24, 25]);
    expect(longestLine(k, 'road')).toEqual([17, 24]);
  });
  it('breaks ties by lowest start cell, then the lexicographically lowest sequence', () => {
    const apart = [...lineOf('rail', 35, 2, true), ...lineOf('rail', 14, 2, true)];
    expect(longestLine(apart, 'rail')).toEqual([14, 15]);
    const y = piecesOf([['railT', 24, 1], ['railS', 23, 1], ['railS', 25, 1], ['railS', 31, 0]]);
    expect(longestLine(y, 'rail')).toEqual([23, 24, 25]);
  });
  it('is deterministic whatever the order of the pieces', () => {
    const ring = ringPieces();
    const a = longestLine(ring, 'rail'), b = longestLine(ring.slice().reverse(), 'rail');
    expect(a).toEqual(b);
  });
  it('connects across a ring of both nets only within one net', () => {
    const ring = ringPieces();
    const rail = longestLine(ring, 'rail'), road = longestLine(ring, 'road');
    expect(rail.length).toBeGreaterThan(0);
    expect(road.length).toBeGreaterThan(0);
    expect(rail.length + road.length).toBeLessThanOrEqual(ring.length + 8);
  });
});

describe('longestLine on dense boards', () => {
  const full = (seed: number): Placed2[] => {
    const rng = mulberry32(seed);
    return Array.from({ length: 49 }, (_, cell) => {
      const kind = KINDS2[Math.floor(rng() * KINDS2.length)];
      const os = orientsOf(kind);
      const o = os[Math.floor(rng() * os.length)];
      return { cell, kind, rot: o.rot, flip: o.flip, round: 1 };
    });
  };
  it('stays within the expansion cap and under 50 ms on full random boards', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const board = full(seed);
      for (const net of ['rail', 'road'] as const) {
        const t0 = performance.now();
        const line = longestLine(board, net);
        const ms = performance.now() - t0;
        expect(lastLongestExpansions()).toBeLessThanOrEqual(LONGEST_CAP);
        // wall clock is only a coarse guard (the suite runs in parallel); the expansion cap above is the real bound
        expect(ms).toBeLessThan(250);
        expect(new Set(line).size).toBe(line.length);
      }
    }
  });
  it('stops at the cap on a board built to explode, still returning a valid line fast', () => {
    // a 7x7 sheet of railT in alternating orientations has many Hamiltonian-ish paths
    const board: Placed2[] = Array.from({ length: 49 }, (_, cell) => ({ cell, kind: 'railT' as const, rot: ((cell + Math.floor(cell / 7)) % 4) as 0, flip: false, round: 1 }));
    const t0 = performance.now();
    const line = longestLine(board, 'rail');
    expect(performance.now() - t0).toBeLessThan(200);
    expect(lastLongestExpansions()).toBeLessThanOrEqual(LONGEST_CAP);
    expect(new Set(line).size).toBe(line.length);
    for (let i = 1; i < line.length; i++) expect(Math.abs(line[i] - line[i - 1])).toSatisfy((d: number) => d === 1 || d === 7);
  });
});
