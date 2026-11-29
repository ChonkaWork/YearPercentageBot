import { describe, expect, it } from 'vitest';
import type { Dir, PieceKind, Rot } from '../shared/types';
import {
  buildPath as realBuildPath, diffCompletions as realDiff, distinctRots, exitsOf, loopThrough as realLoop, mirrorRot, neighbour, pointAt,
  routeBetween as realRoute,
} from './index';
import type { RouteStep, TrainPath } from './index';
import type { BoardState, MapDef } from '../shared/types';
import { GRID } from '../shared/constants';
import { opposite } from './pieces';
import type { Spec } from './testkit';
import { H, V, T, unT, boardOf, mapOf, ordMap } from './testkit';

// Cells in this file are T-cells (the 7-wide drawing of the old board, see testkit `T`); these shims convert at the engine boundary.
const tStep = (st: RouteStep): RouteStep => ({ ...st, cell: T(st.cell) });
const uStep = (st: RouteStep): RouteStep => ({ ...st, cell: unT(st.cell) });
const routeBetween = (m: MapDef, b: BoardState, from: number, to: number): RouteStep[] | null => {
  const r = realRoute(m, b, T(from), T(to));
  return r && r.map(uStep);
};
const buildPath = (m: MapDef, b: BoardState, steps: RouteStep[]): TrainPath => {
  const p = realBuildPath(m, b, steps.map(tStep));
  return { ...p, segs: p.segs.map((s) => ({ ...s, cell: unT(s.cell) })), stops: p.stops.map((s) => ({ ...s, cell: unT(s.cell) })) };
};
const loopThrough = (m: MapDef, b: BoardState, cell: number): number[] | null => realLoop(m, b, T(cell))?.map(unT) ?? null;
const diffCompletions = (...a: Parameters<typeof realDiff>): ReturnType<typeof realDiff> =>
  realDiff(a[0], a[1], a[2], a[3], a[4]).map((c) => {
    if (c.kind === 'loop') return { ...c, cells: c.cells.map(unT) };
    return 'from' in c ? { ...c, from: unT(c.from), to: unT(c.to) } : c;
  });

const KINDS: PieceKind[] = ['straight', 'curve', 'switch', 'cross', 'dcurve', 'halt', 'bridge', 'tunnelS', 'tunnelC'];
const ROTS: Rot[] = [0, 1, 2, 3];
const VEC: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const angleOf = (d: Dir): number => Math.atan2(VEC[d][1], VEC[d][0]);
const angDiff = (a: number, b: number): number => {
  let d = (a - b) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return Math.abs(d);
};

function checkContiguous(path: ReturnType<typeof buildPath>): void {
  for (let i = 1; i < path.segs.length; i++) {
    const a = path.segs[i - 1], b = path.segs[i];
    expect(Math.hypot(a.x1 - b.x0, a.y1 - b.y0), `seg ${i}`).toBeLessThan(0.001);
  }
}

describe('paths through every piece', () => {
  // piece in the middle (3,3) = cell 24, stations on its four sides
  const map = mapOf({ 0: 'D', 17: 'r', 25: 'g', 31: 'b', 23: 'y' });
  const MID = T(24);

  for (const kind of KINDS) {
    it(`${kind}: every rotation and mirror, every ordered exit pair in a group`, () => {
      let cases = 0;
      for (const r0 of ROTS) {
        for (const rot of [r0, mirrorRot(kind, r0)]) {
          const board = boardOf([[kind, 24, rot] as Spec]);
          for (const group of exitsOf(kind, rot)) {
            for (const a of group) {
              for (const b of group) {
                if (a === b) continue;
                const startCell = neighbour(MID, a) as number;
                const endCell = neighbour(MID, b) as number;
                const steps: RouteStep[] = [
                  { cell: startCell, enter: null, exit: opposite(a) },
                  { cell: MID, enter: a, exit: b },
                  { cell: endCell, enter: opposite(b), exit: null },
                ];
                const path = realBuildPath(map, board, steps);
                checkContiguous(path);
                const piece = path.segs.filter((s) => s.cell === MID);
                expect(piece).toHaveLength(1);
                const adjacent = (a + 2) % 4 !== b;
                expect(piece[0].len).toBeCloseTo(adjacent ? 25 * Math.PI : 100, 6);
                expect(piece[0].kind.endsWith(adjacent ? 'arc' : 'line')).toBe(true);
                expect(piece[0].kind.startsWith('hidden')).toBe(kind === 'tunnelS' || kind === 'tunnelC');
                expect(path.length).toBeCloseTo(piece[0].len + 100, 6);
                // headings at the cell borders are perpendicular to the border
                const into = pointAt(path, 50 + 1e-6);
                const out = pointAt(path, 50 + piece[0].len - 1e-6);
                expect(angDiff(into.angle, angleOf(opposite(a))), 'entry heading').toBeLessThan(1e-3);
                expect(angDiff(out.angle, angleOf(b)), 'exit heading').toBeLessThan(1e-3);
                // the end points lie on the cell borders
                const cx = (MID % GRID) * 100, cy = Math.floor(MID / GRID) * 100;
                const mid = [[50, 0], [100, 50], [50, 100], [0, 50]];
                expect(piece[0].x0 - cx).toBeCloseTo(mid[a][0], 6);
                expect(piece[0].y0 - cy).toBeCloseTo(mid[a][1], 6);
                expect(piece[0].x1 - cx).toBeCloseTo(mid[b][0], 6);
                expect(piece[0].y1 - cy).toBeCloseTo(mid[b][1], 6);
                cases++;
              }
            }
          }
        }
      }
      expect(cases).toBeGreaterThan(0);
      expect(distinctRots(kind).length).toBeGreaterThan(0);
    });
  }
});

describe('pointAt', () => {
  const SNAKE: Spec[] = [
    H(22), H(23), H(24), H(25), H(26), ['curve', 27, 3], V(20), V(13), ['curve', 6, 2], H(5), H(4), H(3), H(2), H(1),
  ];
  const map = mapOf({ 21: 'D' });
  const board = boardOf(SNAKE);

  it('is continuous: samples 2 units apart move at most 2.01', () => {
    const steps = routeBetween(map, board, 21, 1) as RouteStep[];
    expect(steps).not.toBeNull();
    expect(steps.map((s) => s.cell)).toEqual([21, 22, 23, 24, 25, 26, 27, 20, 13, 6, 5, 4, 3, 2, 1]);
    const path = buildPath(map, board, steps);
    checkContiguous(path);
    expect(path.length).toBeCloseTo(1200 + 50 * Math.PI, 6);
    let prev = pointAt(path, 0);
    expect(prev.x).toBeCloseTo(50, 6); // centre of the depot (0,3)
    for (let d = 2; d <= path.length; d += 2) {
      const p = pointAt(path, d);
      expect(Math.hypot(p.x - prev.x, p.y - prev.y)).toBeLessThanOrEqual(2.01);
      prev = p;
    }
    const end = pointAt(path, path.length + 100);
    expect(end.x).toBeCloseTo(150, 6); // centre of cell 1 = (1,0)
    expect(end.y).toBeCloseTo(50, 6);
    expect(pointAt(path, -5)).toEqual(pointAt(path, 0));
  });

  it('empty paths do not throw', () => {
    expect(pointAt({ segs: [], length: 0, stops: [] }, 10)).toEqual({ x: 0, y: 0, angle: 0, hidden: false });
  });
});

describe('stops, tunnels, bridges, floo', () => {
  it('stations (and the depot) are stops at their centre; halts stop mid-cell', () => {
    const m = ordMap();
    const b = boardOf([H(22, 'halt'), V(16)]);
    const steps = routeBetween(m, b, 21, 9) as RouteStep[];
    const path = buildPath(m, b, steps);
    expect(path.stops.map((s) => s.cell)).toEqual([21, 22, 23, 9]);
    expect(path.stops[0].at).toBe(0);
    expect(path.stops[1].at).toBeCloseTo(50 + 50, 6); // middle of the halt: 50 (depot half) + 50
    expect(path.stops[2].at).toBeCloseTo(50 + 100 + 50, 6);
    const p = pointAt(path, path.stops[2].at);
    expect([p.x, p.y]).toEqual([250, 350]);
    expect(path.stops[3].at).toBeCloseTo(path.length, 6);
  });

  it('tunnels are hidden, bridges are not', () => {
    const m = ordMap({ 16: '^', 22: '~' });
    const b = boardOf([H(22, 'bridge'), V(16, 'tunnelS')]);
    const path = buildPath(m, b, routeBetween(m, b, 21, 9) as RouteStep[]);
    expect(path.segs.filter((s) => s.cell === 22).map((s) => s.kind)).toEqual(['line']);
    expect(path.segs.filter((s) => s.cell === 16).map((s) => s.kind)).toEqual(['hidden-line']);
    const half = path.stops[1].at + 100; // centre of the tunnel cell (stops: depot, station 23, station 9)
    expect(pointAt(path, half).hidden).toBe(true);
    expect(pointAt(path, 10).hidden).toBe(false);
    const c = ordMap({ 16: '^' });
    const bc = boardOf([H(22), ['tunnelC', 16, 2]]);
    expect(buildPath(c, bc, [{ cell: 23, enter: 3, exit: 0 }, { cell: 16, enter: 2, exit: 3 }, { cell: 15, enter: 1, exit: null }])
      .segs.filter((s) => s.cell === 16)[0].kind).toBe('hidden-arc');
  });

  it('a Floo route has exactly one jump between the fireplaces', () => {
    const m = ordMap();
    const b = boardOf([V(16)], { floo: [23] });
    const steps = routeBetween(m, b, 21, 9) as RouteStep[];
    expect(steps).toEqual([
      { cell: 21, enter: null, exit: null, floo: true },
      { cell: 23, enter: null, exit: 0 },
      { cell: 16, enter: 2, exit: 0 },
      { cell: 9, enter: 2, exit: null },
    ]);
    const path = buildPath(m, b, steps);
    const jumps = path.segs.filter((s) => s.kind === 'jump');
    expect(jumps).toHaveLength(1);
    expect(jumps[0]).toMatchObject({ x0: 50, y0: 350, x1: 250, y1: 350, len: 0 });
    checkContiguous(path);
    expect(path.length).toBeCloseTo(50 + 100 + 50, 6);
    expect(path.stops.map((s) => s.cell)).toEqual([21, 23, 9]);
    expect(path.stops[0].at).toBe(0);
    expect(path.stops[1].at).toBe(0);
  });
});

describe('routeBetween', () => {
  it('returns the shortest route with enter/exit sides', () => {
    const m = mapOf({ 21: 'D', 23: 'r' });
    const direct = H(22);
    const detour: Spec[] = [['curve', 14, 1], H(15), ['curve', 16, 2]];
    const both = routeBetween(m, boardOf([direct, ...detour]), 21, 23) as RouteStep[];
    expect(both.map((s) => s.cell)).toEqual([21, 22, 23]);
    const only = routeBetween(m, boardOf(detour), 21, 23) as RouteStep[];
    expect(only).toEqual([
      { cell: 21, enter: null, exit: 0 },
      { cell: 14, enter: 2, exit: 1 },
      { cell: 15, enter: 3, exit: 1 },
      { cell: 16, enter: 3, exit: 2 },
      { cell: 23, enter: 0, exit: null },
    ]);
    expect(routeBetween(m, boardOf([direct]), 21, 21)).toEqual([{ cell: 21, enter: null, exit: null }]);
  });

  it('returns null when not connected, for empty cells, and across the two groups of a dcurve', () => {
    const m = ordMap();
    const line = boardOf([H(22), V(16), H(24), V(18)]);
    expect(routeBetween(m, line, 21, 39)).toBeNull();
    expect(routeBetween(m, line, 5, 21)).toBeNull();
    expect(routeBetween(m, line, 21, 5)).toBeNull();
    const dm = mapOf({ 21: 'D', 9: 'r', 25: 'r', 37: 'y' });
    const dc = boardOf([H(22), ['dcurve', 23, 0], V(16), H(24)]);
    expect(routeBetween(dm, dc, 21, 9)).toBeNull(); // W side group is [S,W]; N is in the other group
    expect(routeBetween(dm, dc, 21, 25)).toBeNull();
    const via = boardOf([H(22), ['dcurve', 23, 0], V(30)]);
    const r = routeBetween(dm, via, 21, 37) as RouteStep[];
    expect(r.map((s) => s.cell)).toEqual([21, 22, 23, 30, 37]);
    expect(r[2]).toEqual({ cell: 23, enter: 3, exit: 2 });
  });

  it('goes through other stations, straight or turning', () => {
    const m = ordMap();
    const t = boardOf([H(22), H(24), V(18)]);
    const r = routeBetween(m, t, 21, 11) as RouteStep[];
    expect(r.map((s) => s.cell)).toEqual([21, 22, 23, 24, 25, 18, 11]);
    expect(r[2]).toMatchObject({ cell: 23, enter: 3, exit: 1 }); // straight through station 23
    expect(r[4]).toMatchObject({ cell: 25, enter: 3, exit: 0 }); // turns inside station 25
  });
});

describe('loopThrough', () => {
  const m = mapOf({ 21: 'D' });
  const ring: Spec[] = [['curve', 16, 1], ['curve', 17, 2], ['curve', 24, 3], ['curve', 23, 0]];
  it('finds the cycle, starting and ending at the cell', () => {
    const c = loopThrough(m, boardOf(ring), 23) as number[];
    expect(c[0]).toBe(23);
    expect(c[c.length - 1]).toBe(23);
    expect(c).toHaveLength(5);
    expect(new Set(c)).toEqual(new Set([16, 17, 23, 24]));
    for (let i = 1; i < c.length; i++) {
      expect(Math.abs((c[i] % 7) - (c[i - 1] % 7)) + Math.abs(Math.floor(c[i] / 7) - Math.floor(c[i - 1] / 7))).toBe(1); // T-cells
    }
  });
  it('null when the cell is on no cycle', () => {
    expect(loopThrough(m, boardOf(ring.slice(0, 3)), 16)).toBeNull();
    expect(loopThrough(m, boardOf(ring), 40)).toBeNull();
    expect(loopThrough(m, boardOf([H(22), ...ring]), 22)).toBeNull();
  });
});

describe('diffCompletions', () => {
  const m = ordMap(); // hogwarts 23
  const none = ['sixStations', 'threeHalts', 'tidy'] as const;

  it('a pair', () => {
    const r = diffCompletions(m, boardOf([H(22)]), boardOf([H(22), V(16)]), [...none], {});
    expect(r).toEqual([{ kind: 'pair', color: 'r', from: 23, to: 9 }]);
  });

  it('an order', () => {
    expect(diffCompletions(m, boardOf([]), boardOf([H(22)]), ['directHogwarts', 'twoLines', 'tidy'], {}))
      .toEqual([{ kind: 'order', order: 'directHogwarts', from: 21, to: 23 }]);
    const before = boardOf([H(22, 'halt'), H(24, 'halt')]);
    const after = boardOf([H(22, 'halt'), H(24, 'halt'), H(26, 'halt')]);
    expect(diffCompletions(m, before, after, [...none], {}))
      .toEqual([{ kind: 'order', order: 'threeHalts', from: 21, to: 26 }]);
  });

  it('an order already scored earlier is not announced again', () => {
    expect(diffCompletions(m, boardOf([]), boardOf([H(22)]), ['directHogwarts', 'twoLines', 'tidy'], { directHogwarts: 1 })).toEqual([]);
  });

  it('a loop', () => {
    const plain = mapOf({ 21: 'D' });
    const before = boardOf([['curve', 16, 1], ['curve', 17, 2], ['curve', 24, 3]]);
    const after = boardOf([['curve', 16, 1], ['curve', 17, 2], ['curve', 24, 3], ['curve', 23, 0]]);
    const r = diffCompletions(plain, before, after, [], {});
    expect(r).toHaveLength(1);
    expect(r[0].kind).toBe('loop');
    const cells = (r[0] as { kind: 'loop'; cells: number[] }).cells;
    expect(cells[0]).toBe(23);
    expect(cells[cells.length - 1]).toBe(23);
    expect(diffCompletions(plain, after, before, [], {})).toEqual([]);
  });

  it('pair + order from one action are merged into one run', () => {
    const before = boardOf([V(16)]);
    const after = boardOf([V(16), H(22)]);
    const r = diffCompletions(m, before, after, ['directHogwarts', 'twoLines', 'tidy'], {});
    expect(r).toEqual([
      { kind: 'pair', color: 'r', from: 23, to: 9 },
      { kind: 'order', order: 'directHogwarts', from: 23, to: 9 },
    ]);
  });

  it('a fireplace can complete a pair', () => {
    const r = diffCompletions(m, boardOf([], { floo: [9] }), boardOf([], { floo: [9, 23] }), [...none], {});
    expect(r).toEqual([{ kind: 'pair', color: 'r', from: 9, to: 23 }]);
  });

  it('nothing on an ordinary placement, and nothing for the inverse (undo)', () => {
    expect(diffCompletions(m, boardOf([H(22)]), boardOf([H(22), H(24)]), [...none], {})).toEqual([]);
    expect(diffCompletions(m, boardOf([]), boardOf([V(40)]), [...none], {})).toEqual([]);
    const a = boardOf([H(22)]);
    const b = boardOf([H(22), V(16)]);
    expect(diffCompletions(m, b, a, [...none], {})).toEqual([]);
    expect(diffCompletions(m, boardOf([H(22)]), boardOf([]), ['directHogwarts'], {})).toEqual([]);
  });
});
