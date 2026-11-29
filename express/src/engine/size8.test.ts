// The 8x8 board (docs/SIZE8-EXPERIMENT.md): the far edge, the constants and the rejection of old 7x7 data.
import { describe, expect, it } from 'vitest';
import { GRID, ROUNDS } from '../shared/constants';
import type { BoardState, MapDef } from '../shared/types';
import { analyze, canPlace, decodeGame, encodeGame, neighbour } from './index';
import { CELLS } from './board';
import { LEGACY_7X7_GAME } from './legacy7.fixture';
import { game } from './testkit';

const board = (pieces: BoardState['pieces']): BoardState => ({ pieces, floo: [], willows: [] });
const cell = (x: number, y: number): number => y * GRID + x;

describe('board size', () => {
  it('is 8x8 with 8 rounds', () => {
    expect(GRID).toBe(8);
    expect(ROUNDS).toBe(8);
    expect(CELLS).toBe(64);
  });

  it('neighbours stop at the last row and column, not before', () => {
    expect(neighbour(cell(6, 3), 1)).toBe(cell(7, 3));
    expect(neighbour(cell(7, 3), 1)).toBeNull();
    expect(neighbour(cell(3, 6), 2)).toBe(cell(3, 7));
    expect(neighbour(cell(3, 7), 2)).toBeNull();
    expect(neighbour(cell(7, 7), 1)).toBeNull();
    expect(neighbour(cell(7, 7), 2)).toBeNull();
    expect(neighbour(cell(0, 4), 3)).toBeNull();
    expect(neighbour(cell(7, 0), 0)).toBeNull();
  });

  it('a station in the far corner can be reached and delivers', () => {
    // depot in the bottom-left corner (0,7); red stations in the bottom-right corner (7,7) and at (7,5); the other colours sit in the top rows
    const rows = Array.from({ length: GRID }, () => '.'.repeat(GRID).split(''));
    const st = (x: number, y: number, color: 'r' | 'g' | 'b' | 'y', place: MapDef['stations'][number]['place']) => { rows[y][x] = color; return { cell: cell(x, y), color, place }; };
    rows[7][0] = 'D';
    const stations = [
      st(7, 7, 'r', 'hogwarts'), st(7, 5, 'r', 'diagon'), st(1, 0, 'g', 'burrow'), st(3, 0, 'g', 'hagrid'),
      st(1, 1, 'b', 'shack'), st(3, 1, 'b', 'godric'), st(1, 2, 'y', 'gringotts'), st(3, 2, 'y', 'cauldron'),
    ];
    const map: MapDef = { id: 'far', rows: rows.map((r) => r.join('')), stations, depot: cell(0, 7) };
    const last = cell(7, 7);
    const pieces: BoardState['pieces'] = [];
    for (let x = 1; x <= 6; x++) pieces.push({ cell: cell(x, 7), kind: 'straight', rot: 1, round: 1 });
    pieces.push({ cell: cell(7, 6), kind: 'straight', rot: 0, round: 1 });
    // the column piece at (7,6) joins the corner station (7,7) with station (7,5); the row reaches the corner station from the west
    const a = analyze(map, board(pieces));
    expect(a.network[last]).toBe(true);
    expect(a.stationsInN).toContain(last);
    expect(a.stationsInN).toContain(cell(7, 5));
    expect(a.delivering).toEqual(['r']);
    expect(a.looseEnds).toEqual([]);
    // a straight at the end of the last column and of the last row has its far exit on the edge: loose
    const edge = analyze(map, board([{ cell: cell(7, 6), kind: 'straight', rot: 1, round: 1 }]));
    expect(edge.looseEnds).toEqual([{ cell: cell(7, 6), dir: 1 }, { cell: cell(7, 6), dir: 3 }]);
    // legality at the new edge
    expect(canPlace(map, board([]), 'straight', cell(1, 7), 1)).toBe(true);       // W exit faces the depot at (0,7)
    expect(canPlace(map, board([]), 'straight', cell(7, 6), 0)).toBe(true);        // N-S between the two red stations
    expect(canPlace(map, board([]), 'straight', cell(5, 7), 1)).toBe(false);      // faces nothing
    expect(canPlace(map, board([]), 'straight', CELLS, 1)).toBe(false);
  });
});

describe('old saves', () => {
  it('a game saved by the 7x7 build does not decode', () => {
    expect(JSON.parse(LEGACY_7X7_GAME).maps[0].rows).toHaveLength(7);
    expect(decodeGame(LEGACY_7X7_GAME)).toBeNull();
  });
  it('a game of this build round-trips and has GRID rows', () => {
    const g = game({ seed: 4 });
    expect(g.maps[0].rows).toHaveLength(GRID);
    expect(decodeGame(encodeGame(g))).toEqual(g);
  });
});
