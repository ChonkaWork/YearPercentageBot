import { describe, expect, it } from 'vitest';
import { CENTRE_CELLS, NETWORK_POINTS } from '../shared/constants2';
import type { Final2 } from '../shared/types2';
import { fixedLayout } from './layout';
import { decideWinner2, finalScores, netPoints, scoreBoard } from './scoring';
import { gameWith, piecesOf, railTwo, ringArc, ringPieces, transferTwo } from './testkit';

const L = fixedLayout();
const score = (specs: Parameters<typeof piecesOf>[0]) => scoreBoard(L, piecesOf(specs));

describe('networks and the table', () => {
  it('has the table of the rules: 1 -> 0, 2 -> 4, 3 -> 8 ... 11 -> 40, 12 -> 45', () => {
    expect(NETWORK_POINTS).toEqual([0, 0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 45]);
    const want: Record<number, number> = { 1: 0, 2: 4, 3: 8, 4: 12, 5: 16, 6: 20, 7: 24, 8: 28, 9: 32, 10: 36, 11: 40, 12: 45 };
    for (const [n, p] of Object.entries(want)) expect(netPoints(Number(n))).toBe(p);
    expect(netPoints(0)).toBe(0);
    expect(netPoints(20)).toBe(45);
  });
  it('scores a network by the distinct exits it joins', () => {
    for (let k = 2; k <= 11; k++) {
      const b = scoreBoard(L, ringArc(0, k));
      expect(b.networks).toHaveLength(1);
      expect(b.networks[0].exits).toHaveLength(k);
      expect(b.netPoints).toBe(NETWORK_POINTS[k]);
    }
    expect(scoreBoard(L, ringPieces()).netPoints).toBe(45);
  });
  it('gives nothing for a network of one exit', () => {
    const b = score([['railS', 35, 1]]);
    expect(b.netPoints).toBe(0);
  });
  it('sums the networks: two separate networks score each by its own table value', () => {
    const b = scoreBoard(L, [...ringArc(0, 2), ...ringArc(4, 3), ...ringArc(8, 2)]);
    expect(b.networks.map((n) => n.exits.length)).toEqual([3, 2, 2]);
    expect(b.netPoints).toBe(8 + 4 + 4);
  });
  it('joins rail and road in one network through a station, and not through an overpass', () => {
    expect(scoreBoard(L, transferTwo()).netPoints).toBe(4);
    const viaBoard = piecesOf([['railC', 13, 1], ['railS', 20, 0], ['via', 27, 0]]);
    expect(scoreBoard(L, viaBoard).netPoints).toBe(0);
  });
});

describe('the centre', () => {
  it('gives one point per filled cell of the nine central cells, rows 2-4 and columns 2-4', () => {
    expect([...CENTRE_CELLS]).toEqual([16, 17, 18, 23, 24, 25, 30, 31, 32]);
    expect(score([]).centre.points).toBe(0);
    const b = score([['railS', 24, 0], ['roadS', 16, 0], ['railS', 32, 0], ['railS', 0, 0], ['railS', 8, 0], ['railS', 38, 0]]);
    expect(b.centre).toEqual({ cells: [16, 24, 32], points: 3 });
  });
  it('counts a filled cell whatever is on it, connected or not', () => {
    expect(score([['railC', 17, 0]]).centre.points).toBe(1);
    const all = CENTRE_CELLS.map((c) => ['railS', c, 0] as ['railS', number, 0]);
    expect(score(all).centre.points).toBe(9);
  });
});

describe('errors', () => {
  it('costs one point per route end that joins nothing and does not face the board edge', () => {
    expect(score([['railS', 24, 1]]).errors).toHaveLength(2);
    expect(score([['railS', 24, 1]]).total).toBe(/* rail 1, centre 1, errors -2 */ 1 + 1 - 2);
  });
  it('is free to point at the plain board edge', () => {
    expect(score([['railS', 14, 1]]).errors).toHaveLength(1);
  });
  it('is an error to face an exit of the other type, but not an exit of its own', () => {
    expect(score([['railS', 21, 1]]).errors).toHaveLength(2);
    expect(score([['roadS', 21, 1]]).errors).toHaveLength(1);
  });
  it('is an error to face a mismatched neighbour end', () => {
    expect(score([['railS', 24, 1], ['roadS', 25, 1]]).errors).toHaveLength(4);
  });
});

describe('the lines and the total', () => {
  it('scores a joined rail line: networks + rail + road + centre - errors', () => {
    const b = scoreBoard(L, railTwo());
    expect(b).toMatchObject({ netPoints: 4, centre: { points: 0 }, errors: [], total: 4 + 5 });
    expect(b.rail.points).toBe(5);
    expect(b.road.points).toBe(0);
  });
  it('counts a station cell for both its lines', () => {
    const b = scoreBoard(L, transferTwo());
    expect(b.rail.points).toBe(2);
    expect(b.road.points).toBe(2);
    expect(b.total).toBe(4 + 2 + 2);
  });
  it('counts a crossroads cell again in the longest road', () => {
    const board = piecesOf([['roadCross', 24, 0], ['roadC', 17, 1], ['roadC', 18, 2], ['roadC', 25, 3], ['roadS', 23, 1], ['roadS', 31, 0]]);
    const b = scoreBoard(L, board);
    expect(b.road.points).toBe(7);
    expect(b.road.cells.filter((c) => c === 24)).toHaveLength(2);
    expect(b.centre.points).toBe(6);   // 17, 18, 23, 24, 25 and 31 are all central cells
  });
  it('is the sum of its parts on every final', () => {
    const g = gameWith([ringPieces(), railTwo()]);
    const [a, b] = finalScores(g);
    for (const f of [a, b]) expect(f.total).toBe(f.netPoints + f.rail.points + f.road.points + f.centre.points - f.errors.length);
    expect(a.netPoints).toBe(45);
  });
});

describe('the winner', () => {
  const fin = (total: number, errors: number): Final2 => ({
    networks: [], netPoints: 0, rail: { cells: [], points: 0 }, road: { cells: [], points: 0 }, centre: { cells: [], points: 0 },
    errors: Array.from({ length: errors }, (_, i) => ({ cell: i, dir: 0 as const })), total,
  });
  it('goes to the higher total', () => {
    expect(decideWinner2([fin(30, 5), fin(29, 0)])).toBe(0);
    expect(decideWinner2([fin(10, 0), fin(11, 9)])).toBe(1);
  });
  it('goes to the player with fewer errors on a tie', () => {
    expect(decideWinner2([fin(20, 3), fin(20, 1)])).toBe(1);
    expect(decideWinner2([fin(20, 0), fin(20, 4)])).toBe(0);
  });
  it('is a shared win when total and errors are equal', () => {
    expect(decideWinner2([fin(20, 2), fin(20, 2)])).toBe('tie');
  });
});
