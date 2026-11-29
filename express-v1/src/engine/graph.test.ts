import { describe, expect, it } from 'vitest';
import type { Spec } from './testkit';
import { H, V, boardOf, mapOf, ordMap } from './testkit';
import { analyze } from './index';

// ORD map: depot 21 (col0,row3); r 23+9; g 25+11; b 27+13; y 37+39.
const map = ordMap();

describe('graph: deliveries', () => {
  it('a pair connected by track delivers', () => {
    const a = analyze(map, boardOf([H(22), V(16)]));
    expect(a.delivering).toEqual(['r']);
    expect(a.stationsInN).toEqual([9, 23]);
    expect(a.network[22]).toBe(true);
    expect(a.network[21]).toBe(true);
    expect(a.network[5]).toBe(false);
    expect(a.groupInN(22, 0)).toBe(true);
    expect(a.groupInN(22, 1)).toBe(false);
    expect(a.groupInN(0, 0)).toBe(false);
    expect(a.looseEnds).toEqual([]);
    expect(a.piecesInN).toBe(2);
  });

  it('half a pair does not deliver', () => {
    expect(analyze(map, boardOf([H(22)])).delivering).toEqual([]);
  });

  it('through another station', () => {
    // depot - 22 - 23 - station b(24) - 25 - 26 - r(27); b(24) - 17 - r(10)
    const m = mapOf({ 21: 'D', 24: 'b', 10: 'r', 27: 'r', 6: 'b' });
    const a = analyze(m, boardOf([H(22), H(23), V(17), H(25), H(26)]));
    expect(a.delivering).toEqual(['r']);
    expect(a.stationsInN).toEqual([10, 24, 27]);
  });

  it('through a cross', () => {
    const m = mapOf({ 21: 'D', 9: 'r', 25: 'r' });
    const a = analyze(m, boardOf([H(22), ['cross', 23, 0], V(16), H(24)]));
    expect(a.delivering).toEqual(['r']);
    expect(a.piecesInN).toBe(4);
    expect(a.cycles).toBe(0);
  });

  it('not through the two separate groups of a dcurve', () => {
    const m = mapOf({ 21: 'D', 9: 'r', 25: 'r' });
    // dcurve rot0: groups [N,E] and [S,W]; depot side enters the [S,W] group only
    const specs: Spec[] = [H(22), ['dcurve', 23, 0], V(16), H(24)];
    const a = analyze(m, boardOf(specs));
    expect(a.delivering).toEqual([]);
    expect(a.stationsInN).toEqual([]);
    expect(a.piecesInN).toBe(2); // the straight at 22 and one group of the dcurve
    expect(a.groupInN(23, 0)).toBe(false);
    expect(a.groupInN(23, 1)).toBe(true); // the [S,W] group touches 22
    expect(a.network[23]).toBe(true);
    expect(a.network[16]).toBe(false);
    // and the two groups really are separate nodes: a loop through them is no cycle
    expect(a.cycles).toBe(0);
  });

  it('via Floo (and not without it)', () => {
    const m = mapOf({ 21: 'D', 9: 'r', 27: 'r' });
    const b = boardOf([], { floo: [9, 27] });
    expect(analyze(m, b).delivering).toEqual(['r']);
    expect(analyze(m, b, { floo: true }).stationsInN).toEqual([9, 27]);
    expect(analyze(m, b, { floo: false }).delivering).toEqual([]);
    expect(analyze(m, boardOf([], { floo: [9] })).delivering).toEqual([]);
  });

  it('a pair connected to each other but not to the depot does not deliver', () => {
    const m = mapOf({ 21: 'D', 9: 'r', 11: 'r' });
    const a = analyze(m, boardOf([H(10)]));
    expect(a.delivering).toEqual([]);
    expect(a.stationsInN).toEqual([]);
    expect(a.network[10]).toBe(false);
    expect(a.piecesInN).toBe(0);
  });

  it('stations are not joined to each other or to the depot by adjacency alone', () => {
    const m = mapOf({ 21: 'D', 22: 'r', 23: 'r' });
    expect(analyze(m, boardOf([])).delivering).toEqual([]);
    expect(analyze(m, boardOf([])).stationsInN).toEqual([]);
  });
});

describe('graph: halts, loose ends, cycles', () => {
  it('halts count only inside N', () => {
    const a = analyze(map, boardOf([H(22, 'halt'), V(40, 'halt')]));
    expect(a.haltsInN).toBe(1); // 22 touches the depot; 40 floats
    const b = analyze(map, boardOf([H(22, 'halt'), H(24, 'halt')]));
    expect(b.haltsInN).toBe(2); // 24 touches station 23 (in N) on its W side
    expect(b.piecesInN).toBe(2);
  });

  it('loose ends at an edge, at empty terrain, at a blank side', () => {
    const m = mapOf({ 21: 'D' });
    const edge = analyze(m, boardOf([V(3)]));
    expect(edge.looseEnds).toEqual([{ cell: 3, dir: 0 }, { cell: 3, dir: 2 }]);
    const empty = analyze(m, boardOf([H(22)]));
    expect(empty.looseEnds).toEqual([{ cell: 22, dir: 1 }]); // W faces the depot
    const blank = analyze(m, boardOf([H(24), V(25)]));
    expect(blank.looseEnds).toEqual([
      { cell: 24, dir: 1 }, { cell: 24, dir: 3 }, { cell: 25, dir: 0 }, { cell: 25, dir: 2 },
    ]);
    // a connected exit is not loose
    const ok = analyze(m, boardOf([H(24), H(25)]));
    expect(ok.looseEnds.map((l) => `${l.cell}:${l.dir}`)).toEqual(['24:3', '25:1']);
    // pieces outside N count too
    expect(analyze(m, boardOf([V(45)])).looseEnds).toHaveLength(2);
  });

  it('cycles: 0, 1 and 2', () => {
    const m = mapOf({ 21: 'D' });
    expect(analyze(m, boardOf([H(22), H(23)])).cycles).toBe(0);
    // 2x2 ring of curves at 16,17,23,24
    const ring1: Spec[] = [['curve', 16, 1], ['curve', 17, 2], ['curve', 24, 3], ['curve', 23, 0]];
    expect(analyze(m, boardOf(ring1)).cycles).toBe(1);
    expect(analyze(m, boardOf(ring1.slice(0, 3))).cycles).toBe(0);
    // 2x3 ladder
    const ring2: Spec[] = [
      ['curve', 16, 1], ['curve', 17, 2], ['switch', 23, 0], ['switch', 24, 2], ['curve', 30, 0], ['curve', 31, 3],
    ];
    expect(analyze(m, boardOf(ring2)).cycles).toBe(2);
  });

  it('cycles ignore Floo edges', () => {
    const m = mapOf({ 21: 'D', 9: 'r', 27: 'r' });
    expect(analyze(m, boardOf([], { floo: [9, 27] })).cycles).toBe(0);
  });
});
