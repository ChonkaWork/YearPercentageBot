import { describe, expect, it } from 'vitest';
import { fixtureLayout } from './layout';
import { analyze2 } from './graph';
import { kingsThree, piecesOf, railTwo, ringArc, ringPieces, squareLoop, transferTwo, usePlanDefaults2 } from './testkit';

usePlanDefaults2();
const L = fixtureLayout();

describe('analyze2: networks', () => {
  it('finds a rail-only network of two exits', () => {
    const a = analyze2(L, railTwo());
    expect(a.networks).toEqual([{ exits: [5, 7], cells: [35, 36, 37, 38, 39, 46] }]);
    expect(a.exitComp[5]).toBe(a.exitComp[7]);
    expect(a.exitComp.filter((x) => x === -1)).toHaveLength(8);
    expect(a.loose).toEqual([]);
  });
  it('joins a rail exit and a road exit through the transfer stS', () => {
    const a = analyze2(L, transferTwo());
    expect(a.networks).toEqual([{ exits: [7, 8], cells: [21, 28, 35] }]);
  });
  it('does not join them through a via', () => {
    // via on 27: rail N-S joined to slot 2 above, road E-W joined to the burrow exit slot 3
    const a = analyze2(L, piecesOf([['railC', 13, 1], ['railS', 20, 0], ['via', 27, 0]]));
    expect(a.networks).toEqual([]);
    const rail = a.compOf(27, 0), road = a.compOf(27, 1);
    expect(rail).not.toBe(road);
    expect(a.comps[rail].exits).toEqual([2]);
    expect(a.comps[road].exits).toEqual([3]);
    expect(a.comps[rail].cells).toContain(27);
    expect(a.comps[road].cells).toEqual([27]);
  });
  it('does not join the two groups of weave, twinRail or duo', () => {
    for (const kind of ['weave', 'twinRail', 'twinRoad', 'duo'] as const) {
      const a = analyze2(L, piecesOf([[kind, 24, 0]]));
      expect(a.comps).toHaveLength(2);
      expect(a.compOf(24, 0)).not.toBe(a.compOf(24, 1));
    }
    const a = analyze2(L, piecesOf([['twinRail', 4, 0]]));   // north exit of slot 1 belongs to group 0 only
    expect(a.comps.map((c) => c.exits)).toEqual([[1], []]);
  });
  it('joins three exits through kingsX', () => {
    const a = analyze2(L, kingsThree());
    expect(a.networks).toHaveLength(1);
    expect(a.networks[0].exits).toEqual([5, 7, 8]);
    expect(a.compOf(35, 0)).toBe(0);
  });
  it('does not call a component without exits a network', () => {
    const a = analyze2(L, piecesOf([['railC', 24, 0], ['railS', 25, 1]]));
    expect(a.comps).toEqual([{ exits: [], cells: [24, 25] }]);
    expect(a.networks).toEqual([]);
    expect(a.exitComp).toEqual(new Array(10).fill(-1));
    expect(analyze2(L, piecesOf([['railS', 35, 1]])).networks).toEqual([]);   // one exit only
  });
  it('orders networks by exits then lowest slot', () => {
    const a = analyze2(L, [...ringArc(0, 2), ...ringArc(4, 3), ...ringArc(7, 2)]);
    expect(a.networks.map((n) => n.exits)).toEqual([[4, 5, 6], [0, 1], [7, 8]]);
  });
  it('treats an empty board', () => {
    const a = analyze2(L, []);
    expect(a.comps).toEqual([]);
    expect(a.networks).toEqual([]);
    expect(a.lit).toEqual([]);
    expect(a.cycles).toBe(0);
    expect(a.compOf(24, 0)).toBe(-1);
  });
});

describe('analyze2: only', () => {
  it('keeps the rail exits only and the road exits only', () => {
    const rail = analyze2(L, transferTwo(), { only: 'rail' });
    expect(rail.networks).toEqual([]);
    expect(rail.exitComp[7]).toBeGreaterThanOrEqual(0);
    expect(rail.exitComp[8]).toBe(-1);
    expect(rail.comps.flatMap((c) => c.cells)).toEqual([28, 35]);   // the road-only cell 21 is not in the rail graph
    const road = analyze2(L, transferTwo(), { only: 'road' });
    expect(road.exitComp[7]).toBe(-1);
    expect(road.exitComp[8]).toBeGreaterThanOrEqual(0);
  });
  it('connects two rail exits across a station only through rail', () => {
    // exits 7 (rail) and 5 (rail) joined by kingsX's rail through-line in the rail-only graph
    const a = analyze2(L, kingsThree(), { only: 'rail' });
    expect(a.networks).toEqual([{ exits: [5, 7], cells: [35, 36, 37, 38, 39, 46] }]);
    const road = analyze2(L, kingsThree(), { only: 'road' });
    expect(road.networks).toEqual([]);
  });
  it('does not connect two same-net exits through a road bridge in the middle', () => {
    // rail exit 7 -> stS(28) -> road piece 21 (slot 8 road) vs a rail exit beyond the road would need another transfer
    const a = analyze2(L, transferTwo(), { only: 'rail' });
    expect(a.exitComp[7]).not.toBe(a.exitComp[8]);
  });
});

describe('analyze2: cycles', () => {
  it('counts 0 for a line, 1 for a loop and 2 for a double loop', () => {
    expect(analyze2(L, railTwo()).cycles).toBe(0);
    expect(analyze2(L, squareLoop()).cycles).toBe(1);
    expect(analyze2(L, piecesOf([['railC', 8, 1], ['railT', 9, 1], ['railC', 10, 2], ['railC', 15, 0], ['railT', 16, 3], ['railC', 17, 3]])).cycles).toBe(2);
    expect(analyze2(L, []).cycles).toBe(0);
  });
  it('counts the full ring and ignores exit slots', () => {
    expect(analyze2(L, ringPieces()).cycles).toBe(1);
    expect(analyze2(L, ringArc(0, 5)).cycles).toBe(0);
  });
  it('does not count a via crossing as a loop', () => {
    expect(analyze2(L, piecesOf([['via', 24, 0], ['railS', 17, 0], ['railS', 31, 0], ['roadS', 23, 1], ['roadS', 25, 1]])).cycles).toBe(0);
  });
});

describe('analyze2: castle and loose ends', () => {
  it('lights only cells in a served component', () => {
    expect(analyze2(L, piecesOf([['railS', 24, 1]])).lit).toEqual([]);
    const served = piecesOf([['railS', 35, 1], ['railC', 36, 3], ['railC', 29, 1], ['railS', 30, 1], ['railS', 31, 1], ['railS', 32, 1]]);
    expect(analyze2(L, served).lit).toEqual([30, 31, 32]);
  });
  it('reports loose ends sorted by cell then direction', () => {
    const a = analyze2(L, piecesOf([['railS', 25, 0], ['railS', 24, 1]]));
    expect(a.loose).toEqual([{ cell: 24, dir: 1 }, { cell: 24, dir: 3 }, { cell: 25, dir: 0 }, { cell: 25, dir: 2 }]);
  });
});
