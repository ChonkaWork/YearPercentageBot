import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../shared/rng';
import type { Placed2 } from '../shared/types2';
import { LONGEST_CAP, lastLongestExpansions, longestLine } from './longest';
import { KINDS2, orientsOf } from './pieces';
import { lineOf, piecesOf, ringPieces, squareLoop } from './testkit';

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
  it('passes a three-way piece only once', () => {
    const y = piecesOf([['railT', 24, 1], ['railS', 23, 1], ['railS', 25, 1], ['railS', 31, 0]]);
    expect(longestLine(y, 'rail')).toHaveLength(3);
  });
  it('never uses a segment twice: there and back does not count', () => {
    const line = longestLine(lineOf('rail', 14, 3, true), 'rail');
    expect(line).toEqual([14, 15, 16]);
  });
  it('counts a closed loop once round: a loop of 12 cells scores 12', () => {
    expect(longestLine(squareLoop(), 'rail')).toHaveLength(12);
    expect(new Set(longestLine(squareLoop(), 'rail')).size).toBe(12);
  });
});

describe('longestLine: crossing itself', () => {
  // A crossroads on 24 whose north and east arms are joined by a small loop (17, 18, 25); a stem goes west (23) and south (31).
  const figure = (kind: 'roadCross' | 'railCross', s: 'roadS' | 'railS', c: 'roadC' | 'railC'): Placed2[] => piecesOf([
    [kind, 24, 0], [c, 17, 1], [c, 18, 2], [c, 25, 3], [s, 23, 1], [s, 31, 0],
  ]);
  it('counts a crossroads cell again when the line passes through it along other segments', () => {
    const line = longestLine(figure('roadCross', 'roadS', 'roadC'), 'road');
    expect(line).toHaveLength(7);                                  // 6 segments, 7 cell passages
    expect(line.filter((c) => c === 24)).toHaveLength(2);          // the crossroads is passed twice
    expect([...line].sort((a, b) => a - b)).toEqual([17, 18, 23, 24, 24, 25, 31]);
  });
  it('does the same for a rail crossroads', () => {
    const line = longestLine(figure('railCross', 'railS', 'railC'), 'rail');
    expect(line).toHaveLength(7);
    expect(line.filter((c) => c === 24)).toHaveLength(2);
  });
  it('would only count the crossroads once without the loop', () => {
    const plain = piecesOf([['roadCross', 24, 0], ['roadS', 23, 1], ['roadS', 25, 1], ['roadS', 17, 0], ['roadS', 31, 0]]);
    expect(longestLine(plain, 'road')).toHaveLength(3);
  });
  it('steps between the cells along adjacent cells and never reuses a segment', () => {
    const line = longestLine(figure('roadCross', 'roadS', 'roadC'), 'road');
    const seen = new Set<string>();
    for (let i = 1; i < line.length; i++) {
      expect(Math.abs(line[i] - line[i - 1])).toSatisfy((d: number) => d === 1 || d === 7);
      const key = [line[i - 1], line[i]].sort((a, b) => a - b).join('-');
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });
});

describe('longestLine: overpasses and stations', () => {
  it('counts an overpass cell once for each line that runs through it', () => {
    const via = piecesOf([['railS', 17, 0], ['via', 24, 0], ['railS', 31, 0], ['roadS', 23, 1], ['roadS', 25, 1]]);
    expect(longestLine(via, 'rail')).toEqual([17, 24, 31]);
    expect(longestLine(via, 'road')).toEqual([23, 24, 25]);
  });
  it('does not pass from rail into road at a station: the line of one net ends there, the station counts', () => {
    const st = piecesOf([['stS', 24, 1], ['railS', 25, 1], ['railS', 26, 1], ['roadS', 23, 1], ['roadS', 22, 1]]);
    expect(longestLine(st, 'rail')).toEqual([24, 25, 26]);
    expect(longestLine(st, 'road')).toEqual([22, 23, 24]);
  });
  it('lets a station that sits in the middle of a line of its net not break it', () => {
    // stThrough has road N-S and rail E-W: the rail line runs through it
    const t = piecesOf([['railS', 23, 1], ['stThrough', 24, 0], ['railS', 25, 1], ['roadS', 17, 0], ['roadS', 31, 0]]);
    expect(longestLine(t, 'rail')).toEqual([23, 24, 25]);
    expect(longestLine(t, 'road')).toEqual([17, 24, 31]);
  });
  it('passes a fork between any two of its three road ends, once, and ends on the rail end', () => {
    // roadFork rot 0: road N, E, S and rail W
    const k = piecesOf([['roadFork', 24, 0], ['roadS', 17, 0], ['roadS', 31, 0], ['roadS', 25, 1], ['railS', 23, 1]]);
    expect(longestLine(k, 'road')).toEqual([17, 24, 25]);
    expect(longestLine(k, 'rail')).toEqual([23, 24]);
  });
  it('turns at a corner station', () => {
    const c = piecesOf([['stCorner', 24, 0], ['roadS', 17, 0], ['roadS', 25, 1], ['railS', 31, 0], ['railS', 23, 1]]);
    expect(longestLine(c, 'road')).toEqual([17, 24, 25]);
    expect(longestLine(c, 'rail')).toEqual([23, 24, 31]);
  });
});

describe('longestLine: ties and determinism', () => {
  it('breaks ties by lowest start cell, then the first line found', () => {
    const apart = [...lineOf('rail', 35, 2, true), ...lineOf('rail', 14, 2, true)];
    expect(longestLine(apart, 'rail')).toEqual([14, 15]);
    const y = piecesOf([['railT', 24, 1], ['railS', 23, 1], ['railS', 25, 1], ['railS', 31, 0]]);
    expect(longestLine(y, 'rail')).toEqual([23, 24, 25]);
  });
  it('is deterministic whatever the order of the pieces', () => {
    const ring = ringPieces();
    expect(longestLine(ring, 'rail')).toEqual(longestLine(ring.slice().reverse(), 'rail'));
  });
  it('connects across a ring of both nets only within one net', () => {
    const ring = ringPieces();
    const rail = longestLine(ring, 'rail'), road = longestLine(ring, 'road');
    expect(rail.length).toBeGreaterThan(0);
    expect(road.length).toBeGreaterThan(0);
    expect(rail.length + road.length).toBeLessThanOrEqual(ring.length + 12);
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
  it('stays within the expansion cap on full random boards', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const board = full(seed);
      for (const net of ['rail', 'road'] as const) {
        const t0 = performance.now();
        const line = longestLine(board, net);
        const ms = performance.now() - t0;
        expect(lastLongestExpansions()).toBeLessThanOrEqual(LONGEST_CAP);
        // wall clock is only a coarse guard (the suite runs in parallel); the expansion cap above is the real bound
        expect(ms).toBeLessThan(500);
        for (let i = 1; i < line.length; i++) expect(Math.abs(line[i] - line[i - 1])).toSatisfy((d: number) => d === 1 || d === 7);
      }
    }
  });
  it('stops at the cap on a board built to explode, still returning a valid line fast', () => {
    const board: Placed2[] = Array.from({ length: 49 }, (_, cell) => ({ cell, kind: 'railCross' as const, rot: 0 as const, flip: false, round: 1 }));
    const t0 = performance.now();
    const line = longestLine(board, 'rail');
    expect(performance.now() - t0).toBeLessThan(500);
    expect(lastLongestExpansions()).toBeLessThanOrEqual(LONGEST_CAP);
    expect(line.length).toBeGreaterThan(40);
    for (let i = 1; i < line.length; i++) expect(Math.abs(line[i] - line[i - 1])).toSatisfy((d: number) => d === 1 || d === 7);
  });
});
