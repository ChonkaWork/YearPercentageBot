import { describe, expect, it } from 'vitest';
import { pointAt } from '../engine/path';
import { buildPath2 } from './path';
import { fixtureLayout } from './layout';
import { analyze2 } from './graph';
import { diffLinks } from './links';
import { diameterRoute, lineSteps, routeBetween2, waveOrder } from './routes';
import type { EdgeStep2 } from './routes';
import { longestLine } from './longest';
import { kingsThree, piecesOf, railTwo, ringArc, ringPieces, serpentine, transferTwo, usePlanDefaults2 } from './testkit';

usePlanDefaults2();
const L = fixtureLayout();

describe('routeBetween2', () => {
  it('routes between two slots with edge markers', () => {
    const r = routeBetween2(L, railTwo(), { slot: 7 }, { slot: 5 }) as EdgeStep2[];
    expect(r.map((s) => s.cell)).toEqual([35, 36, 37, 38, 39, 46]);
    expect(r[0]).toEqual({ cell: 35, enter: 3, exit: 1, netIn: 'rail', netOut: 'rail', station: false, edge: 'in' });
    expect(r[1]).toEqual({ cell: 36, enter: 3, exit: 1, netIn: 'rail', netOut: 'rail', station: false });
    expect(r[4]).toMatchObject({ cell: 39, enter: 3, exit: 2 });
    expect(r[5]).toEqual({ cell: 46, enter: 0, exit: 2, netIn: 'rail', netOut: 'rail', station: false, edge: 'out' });
  });
  it('routes through a transfer with a net change at the station step', () => {
    const r = routeBetween2(L, transferTwo(), { slot: 7 }, { slot: 8 }) as EdgeStep2[];
    expect(r.map((s) => s.cell)).toEqual([35, 28, 21]);
    expect(r[1]).toEqual({ cell: 28, enter: 2, exit: 0, netIn: 'rail', netOut: 'road', station: true });
    expect(r[2]).toMatchObject({ cell: 21, enter: 2, exit: 3, netIn: 'road', netOut: 'road', edge: 'out' });
  });
  it('starts and ends inside a cell', () => {
    const r = routeBetween2(L, railTwo(), { cell: 36 }, { cell: 39 }) as EdgeStep2[];
    expect(r.map((s) => s.cell)).toEqual([36, 37, 38, 39]);
    expect(r[0]).toMatchObject({ enter: null, netIn: null, exit: 1, netOut: 'rail' });
    expect(r[0].edge).toBeUndefined();
    expect(r[3]).toMatchObject({ enter: 3, netIn: 'rail', exit: null, netOut: null });
    expect(routeBetween2(L, railTwo(), { cell: 36 }, { cell: 36 })).toEqual([
      { cell: 36, enter: null, exit: null, netIn: null, netOut: null, station: false }]);
  });
  it('mixes a slot and a cell', () => {
    const r = routeBetween2(L, railTwo(), { slot: 7 }, { cell: 38 }) as EdgeStep2[];
    expect(r[0].edge).toBe('in');
    expect(r[r.length - 1].exit).toBeNull();
  });
  it('returns null when not connected, unattached or the same slot', () => {
    expect(routeBetween2(L, railTwo().filter((p) => p.cell !== 38), { slot: 7 }, { slot: 5 })).toBeNull();
    expect(routeBetween2(L, railTwo(), { slot: 7 }, { slot: 0 })).toBeNull();
    expect(routeBetween2(L, railTwo(), { slot: 7 }, { slot: 7 })).toBeNull();
    expect(routeBetween2(L, railTwo(), { cell: 0 }, { cell: 36 })).toBeNull();
    expect(routeBetween2(L, [], { slot: 1 }, { slot: 2 })).toBeNull();
  });
  it('takes the shortest way round the ring', () => {
    const ring = ringPieces();
    expect((routeBetween2(L, ring, { slot: 0 }, { slot: 1 }) as EdgeStep2[]).map((s) => s.cell)).toEqual([2, 3, 4]);
    const back = routeBetween2(L, ring, { slot: 1 }, { slot: 0 }) as EdgeStep2[];
    expect(back.map((s) => s.cell)).toEqual([4, 3, 2]);
    expect(back[1].station).toBe(true);
  });
  it('does not cross a via between nets', () => {
    const board = piecesOf([['railC', 13, 1], ['railS', 20, 0], ['via', 27, 0]]);
    expect(routeBetween2(L, board, { slot: 2 }, { slot: 3 })).toBeNull();
  });
});

describe('lineSteps', () => {
  it('starts and ends inside the end cells', () => {
    const cells = longestLine(piecesOf([['railS', 14, 1], ['railS', 15, 1], ['railS', 16, 1]]), 'rail');
    const s = lineSteps(piecesOf([['railS', 14, 1], ['railS', 15, 1], ['railS', 16, 1]]), cells, 'rail');
    expect(s).toEqual([
      { cell: 14, enter: null, exit: 1, netIn: null, netOut: 'rail', station: false },
      { cell: 15, enter: 3, exit: 1, netIn: 'rail', netOut: 'rail', station: false },
      { cell: 16, enter: 3, exit: null, netIn: 'rail', netOut: null, station: false },
    ]);
  });
  it('marks a station through-line and a single cell', () => {
    const k = piecesOf([['kingsX', 24, 0], ['railS', 23, 1], ['railS', 25, 1]]);
    expect(lineSteps(k, [23, 24, 25], 'rail').map((s) => s.station)).toEqual([false, true, false]);
    expect(lineSteps(k, [24], 'rail')).toEqual([{ cell: 24, enter: null, exit: null, netIn: null, netOut: null, station: true }]);
    expect(lineSteps(k, [], 'rail')).toEqual([]);
  });
});

describe('diameterRoute and waveOrder', () => {
  it('routes between the two exits farthest apart', () => {
    const r = diameterRoute(L, kingsThree(), analyze2(L, kingsThree()).networks[0]);
    expect(r[0].cell).toBe(46);
    expect(r[r.length - 1].cell).toBe(21);
    expect(r).toHaveLength(8);
    expect(r[0].edge).toBe('in');
    expect(r[r.length - 1].edge).toBe('out');
  });
  it('is empty for fewer than two exits', () => {
    expect(diameterRoute(L, railTwo(), { exits: [7], cells: [] })).toEqual([]);
  });
  it('waves from the lowest slot by distance in cells', () => {
    const net = analyze2(L, kingsThree()).networks[0];
    const w = waveOrder(L, kingsThree(), net);
    expect(w).toEqual([{ cell: 46, d: 0 }, { cell: 39, d: 1 }, { cell: 38, d: 2 }, { cell: 37, d: 3 }, { cell: 36, d: 4 },
      { cell: 35, d: 5 }, { cell: 28, d: 6 }, { cell: 21, d: 7 }]);
    expect(new Set(w.map((x) => x.cell))).toEqual(new Set(net.cells));
    expect(waveOrder(L, [], { exits: [], cells: [] })).toEqual([]);
  });
});

function checkPath(steps: EdgeStep2[]): void {
  const vp = buildPath2(L, ringPieces(), steps);
  const segs = vp.path.segs;
  let total = 0;
  for (let i = 0; i < segs.length; i++) {
    total += segs[i].len;
    if (i > 0) {
      expect(segs[i].x0).toBeCloseTo(segs[i - 1].x1, 6);
      expect(segs[i].y0).toBeCloseTo(segs[i - 1].y1, 6);
      // headings match across the border (compare the tangent just before and after)
      const d = segs.slice(0, i).reduce((s, x) => s + x.len, 0);
      const a = pointAt(vp.path, d - 0.01).angle, b = pointAt(vp.path, d + 0.01).angle;
      expect(Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))).toBeLessThan(0.05);
    }
  }
  expect(vp.path.length).toBeCloseTo(total, 6);
}

describe('buildPath2', () => {
  it('builds a continuous path with the 45-unit stubs outside the board', () => {
    const steps = routeBetween2(L, railTwo(), { slot: 7 }, { slot: 5 }) as EdgeStep2[];
    const vp = buildPath2(L, railTwo(), steps);
    expect(vp.startNet).toBe('rail');
    expect(vp.switches).toEqual([]);
    const segs = vp.path.segs;
    expect(segs[0]).toMatchObject({ kind: 'line', len: 45, x0: -45, y0: 550, x1: 0, y1: 550 });   // west exit of cell 35 (x 0, y 5 -> mid y 550)
    expect(segs[segs.length - 1]).toMatchObject({ kind: 'line', len: 45, x0: 450, y0: 700, x1: 450, y1: 745 });   // south exit of cell 46
    // 4 straights (100), one arc (25 pi), the cell 35 line is a full traversal, the cell 46 one too
    expect(vp.path.length).toBeCloseTo(45 + 100 * 4 + 25 * Math.PI + 100 + 45, 6);
    expect(vp.path.stops[0]).toEqual({ at: 0, cell: 35 });
    expect(vp.path.stops[vp.path.stops.length - 1].at).toBeCloseTo(vp.path.length, 6);
    expect(vp.cellAt.map((c) => c.cell)).toEqual([35, 36, 37, 38, 39, 46]);
    expect(vp.cellAt[0].at).toBe(45);
    for (let i = 1; i < vp.cellAt.length; i++) expect(vp.cellAt[i].at).toBeGreaterThan(vp.cellAt[i - 1].at);
    const p0 = pointAt(vp.path, 0);
    expect(p0.x).toBeCloseTo(-45, 6);
    const p1 = pointAt(vp.path, vp.path.length);
    expect(p1.y).toBeCloseTo(745, 6);
  });
  it('puts a stop and a switch at a transfer', () => {
    const steps = routeBetween2(L, transferTwo(), { slot: 7 }, { slot: 8 }) as EdgeStep2[];
    const vp = buildPath2(L, transferTwo(), steps);
    expect(vp.startNet).toBe('rail');
    expect(vp.switches).toHaveLength(1);
    expect(vp.switches[0]).toMatchObject({ cell: 28, from: 'rail', to: 'road' });
    // the stop sits in the middle of the straight line through cell 28
    const sw = vp.switches[0].at;
    expect(vp.path.stops.some((s) => Math.abs(s.at - sw) < 1e-9 && s.cell === 28)).toBe(true);
    const pt = pointAt(vp.path, sw);
    expect(pt.x).toBeCloseTo(50, 6);
    expect(pt.y).toBeCloseTo(450, 6);
    checkPath(steps);
  });
  it('starts on the road for a road route and handles a corner transfer', () => {
    const steps = routeBetween2(L, ringPieces(), { slot: 1 }, { slot: 0 }) as EdgeStep2[];
    const vp = buildPath2(L, ringPieces(), steps);
    expect(vp.startNet).toBe('rail');
    expect(vp.switches.map((s) => [s.from, s.to])).toEqual([['rail', 'road']]);
  });
  it('is continuous with matching headings for every pair of exits of the ring', () => {
    const ring = ringPieces();
    for (let a = 0; a < 10; a++) {
      for (let b = 0; b < 10; b++) {
        if (a === b) continue;
        const steps = routeBetween2(L, ring, { slot: a }, { slot: b }) as EdgeStep2[];
        expect(steps).not.toBeNull();
        checkPath(steps);
      }
    }
  });
  it('builds a path for a line inside cells and for an empty route', () => {
    const board = serpentine();
    const cells = longestLine(board, 'rail');
    const vp = buildPath2(L, board, lineSteps(board, cells, 'rail'));
    expect(vp.path.segs[0].len).toBe(50);   // starts at the centre of the first cell
    expect(vp.cellAt).toHaveLength(12);
    expect(vp.switches).toEqual([]);
    const e = buildPath2(L, board, []);
    expect(e.path).toEqual({ segs: [], length: 0, stops: [] });
    expect(e.startNet).toBe('rail');
  });
});

describe('diffLinks', () => {
  const part = (cells: number[]) => railTwo().filter((p) => cells.includes(p.cell));
  it('links a newly attached exit to the exit it joined', () => {
    const before = part([35, 36, 37, 38, 39]);
    const after = railTwo();
    expect(diffLinks(L, before, after)).toEqual({ links: [{ slots: [5, 7], via: 'rail' }], castleFull: false });
  });
  it('names the newly joined exit first, whichever end was added', () => {
    const before = part([36, 37, 38, 39, 46]);
    expect(diffLinks(L, before, railTwo()).links).toEqual([{ slots: [7, 5], via: 'rail' }]);
  });
  it('reports mixed links over a transfer', () => {
    const before = transferTwo().filter((p) => p.cell !== 28);
    expect(diffLinks(L, before, transferTwo()).links).toEqual([{ slots: [7, 8], via: 'mixed' }]);
  });
  it('emits one link when two networks merge: lowest slot of the smaller side to its nearest exit', () => {
    const before = [...ringArc(0, 2), ...ringArc(2, 2)];
    const after = ringArc(0, 4);
    expect(analyze2(L, before).networks).toHaveLength(2);
    expect(diffLinks(L, before, after).links).toEqual([{ slots: [0, 2], via: 'mixed' }]);
  });
  it('emits two links at most when a piece joins three parts', () => {
    const before = kingsThree().filter((p) => p.kind !== 'kingsX');
    const ev = diffLinks(L, before, kingsThree());
    expect(ev.links).toEqual([{ slots: [5, 7], via: 'rail' }, { slots: [7, 8], via: 'mixed' }]);
  });
  it('emits nothing for growth without new exits, for no change and for removal', () => {
    expect(diffLinks(L, part([35, 36, 37]), part([35, 36, 37, 38])).links).toEqual([]);
    expect(diffLinks(L, railTwo(), railTwo()).links).toEqual([]);
    expect(diffLinks(L, railTwo(), part([35, 36])).links).toEqual([]);
    expect(diffLinks(L, [], []).links).toEqual([]);
  });
  it('reports castleFull once, when the ninth window lights', () => {
    const full = serpentine();
    const almost = full.filter((p) => p.cell !== 18);
    expect(diffLinks(L, almost, full).castleFull).toBe(true);
    expect(diffLinks(L, full, full).castleFull).toBe(false);
    expect(diffLinks(L, full, almost).castleFull).toBe(false);
    expect(diffLinks(L, [], almost).castleFull).toBe(false);
  });
});
