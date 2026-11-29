import { describe, expect, it } from 'vitest';
import { fixedLayout } from './layout';
import { analyze2, routeErrors } from './graph';
import { piecesOf, railTwo, ringArc, ringPieces, transferTwo } from './testkit';

const L = fixedLayout();

describe('analyze2: networks', () => {
  it('finds a rail-only network of two exits', () => {
    const a = analyze2(L, railTwo());
    expect(a.networks).toEqual([{ exits: [7, 9], cells: [35, 36, 37, 38, 45] }]);
    expect(a.exitComp[7]).toBe(a.exitComp[9]);
    expect(a.exitComp.filter((x) => x === -1)).toHaveLength(10);
  });
  it('joins a rail exit and a road exit through a station', () => {
    expect(analyze2(L, transferTwo()).networks).toEqual([{ exits: [9, 10], cells: [21, 28, 35] }]);
  });
  it('joins exits through the stations of the specials', () => {
    // stThrough on 24 joins rail E-W and road N-S; the rail line reaches the rail exit 9 (cell 35) and the road reaches exit 10 (cell 21)
    const board = piecesOf([['railS', 35, 1], ['railC', 36, 3], ['railC', 29, 1], ['railS', 30, 1], ['stThrough', 31, 0]]);
    const a = analyze2(L, board);
    expect(a.compOf(31, 0)).toBe(a.exitComp[9]);
    const cross = analyze2(L, piecesOf([['railCross', 24, 0]]));
    expect(cross.comps).toHaveLength(1);
  });
  it('does not join rail and road through an overpass', () => {
    // via on 27: rail N-S joined to the rail exit above (cell 13), road E-W joined to the road exit east
    const a = analyze2(L, piecesOf([['railC', 13, 1], ['railS', 20, 0], ['via', 27, 0]]));
    expect(a.networks).toEqual([]);
    const rail = a.compOf(27, 0), road = a.compOf(27, 1);
    expect(rail).not.toBe(road);
    expect(a.comps[rail].exits).toEqual([3]);
    expect(a.comps[road].exits).toEqual([4]);
  });
  it('does not join a route to a neighbour of the other type: mismatched ends are simply not connected', () => {
    // a road line next to a rail line: the touching ends are not joined
    const a = analyze2(L, piecesOf([['railS', 35, 1], ['roadS', 36, 1], ['roadC', 21, 2]]));
    expect(a.networks).toEqual([]);
    expect(a.compOf(35, 0)).not.toBe(a.compOf(36, 0));
  });
  it('does not call a component without exits a network, and a single exit is no network', () => {
    const a = analyze2(L, piecesOf([['railC', 24, 0], ['railS', 25, 1]]));
    expect(a.comps).toEqual([{ exits: [], cells: [24, 25] }]);
    expect(a.networks).toEqual([]);
    expect(a.exitComp).toEqual(new Array(12).fill(-1));
    expect(analyze2(L, piecesOf([['railS', 35, 1]])).networks).toEqual([]);
  });
  it('orders networks by exits then lowest slot', () => {
    const a = analyze2(L, [...ringArc(0, 2), ...ringArc(4, 3), ...ringArc(8, 2)]);
    expect(a.networks.map((n) => n.exits)).toEqual([[4, 5, 6], [0, 1], [8, 9]]);
  });
  it('joins all twelve exits on the full ring', () => {
    expect(analyze2(L, ringPieces()).networks.map((n) => n.exits.length)).toEqual([12]);
  });
  it('treats an empty board', () => {
    const a = analyze2(L, []);
    expect(a.comps).toEqual([]);
    expect(a.networks).toEqual([]);
    expect(a.compOf(24, 0)).toBe(-1);
  });
});

describe('analyze2: only', () => {
  it('keeps the rail exits only and the road exits only', () => {
    const rail = analyze2(L, transferTwo(), { only: 'rail' });
    expect(rail.networks).toEqual([]);
    expect(rail.exitComp[9]).toBeGreaterThanOrEqual(0);
    expect(rail.exitComp[10]).toBe(-1);
    const road = analyze2(L, transferTwo(), { only: 'road' });
    expect(road.exitComp[9]).toBe(-1);
    expect(road.exitComp[10]).toBeGreaterThanOrEqual(0);
  });
});

describe('routeErrors: every error case', () => {
  const errs = (specs: Parameters<typeof piecesOf>[0]) => routeErrors(L, piecesOf(specs));
  it('counts an end facing an empty cell', () => {
    expect(errs([['railS', 24, 1]])).toEqual([{ cell: 24, dir: 1 }, { cell: 24, dir: 3 }]);
  });
  it('does not count an end facing the board edge at a non-exit position', () => {
    // cell 14 is on the left edge but has no exit: the west end is free, the east end faces an empty cell
    expect(errs([['railS', 14, 1]])).toEqual([{ cell: 14, dir: 1 }]);
    expect(errs([['roadC', 0, 2]])).toEqual([{ cell: 0, dir: 2 }]);       // corner: N... ends S and W; west faces the edge, south faces cell 7
  });
  it('does not count an end that faces an exit of its own type', () => {
    expect(errs([['roadS', 21, 1], ['roadS', 22, 1]])).toEqual([{ cell: 22, dir: 1 }]);
  });
  it('counts an end that faces an exit of the other type', () => {
    // cell 21 has a road exit on its west side; a rail piece there faces it
    expect(errs([['railS', 21, 1]])).toEqual([{ cell: 21, dir: 1 }, { cell: 21, dir: 3 }]);
  });
  it('counts both ends of a pair of mismatched neighbours', () => {
    expect(errs([['railS', 24, 1], ['roadS', 25, 1]])).toEqual([
      { cell: 24, dir: 1 }, { cell: 24, dir: 3 }, { cell: 25, dir: 1 }, { cell: 25, dir: 3 },
    ]);
  });
  it('counts an end that faces a blank side of a neighbour', () => {
    expect(errs([['railS', 24, 1], ['railS', 25, 0]])).toEqual([
      { cell: 24, dir: 1 }, { cell: 24, dir: 3 }, { cell: 25, dir: 0 }, { cell: 25, dir: 2 },
    ]);
  });
  it('does not count ends that are joined', () => {
    expect(routeErrors(L, railTwo())).toEqual([]);
    expect(routeErrors(L, transferTwo())).toEqual([]);
    expect(routeErrors(L, ringPieces())).toEqual([]);
  });
  it('counts every end of an overpass and a station separately', () => {
    expect(errs([['via', 24, 0]])).toHaveLength(4);
    expect(errs([['stCorner', 24, 0]])).toHaveLength(4);
  });
});
