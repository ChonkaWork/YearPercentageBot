import { describe, expect, it } from 'vitest';
import type { Final2, Placed2, QuestId } from '../shared/types2';
import { fixtureLayout } from './layout';
import { decideWinner2, finalScores, questPoints, scoreBoard } from './scoring';
import { applyTuning2, netPoints, TUNING2 } from './tuning';
import { gameWith, lineOf, piecesOf, ringArc, ringPieces, serpentine, usePlanDefaults2 } from './testkit';

usePlanDefaults2();
const L = fixtureLayout();
/** The scale of PLAN-V2 4.2, which `usePlanDefaults2` installs (the shipped scale is tuned, see constants2). */
const NET_SCALE = [0, 0, 2, 5, 8, 12, 16, 21, 27, 33, 40];

describe('network points', () => {
  it('scores NET_SCALE for every n on constructed boards', () => {
    for (let n = 2; n <= 10; n++) {
      const b = scoreBoard(L, ringArc(n === 10 ? 0 : 3, n));
      expect(b.networks).toHaveLength(1);
      expect(b.networks[0].exits).toHaveLength(n);
      expect(b.networks[0].points).toBe(NET_SCALE[n]);
      expect(b.netPoints).toBe(NET_SCALE[n]);
    }
    expect(scoreBoard(L, ringPieces()).networks[0].points).toBe(40);
  });
  it('gives the same value for every start of an arc', () => {
    for (let from = 0; from < 10; from++) {
      expect(scoreBoard(L, ringArc(from, 5)).netPoints).toBe(12);
    }
  });
  it('sums several networks and lists them most exits first', () => {
    const b = scoreBoard(L, [...ringArc(0, 2), ...ringArc(4, 3)]);
    expect(b.networks.map((n) => n.points)).toEqual([5, 2]);
    expect(b.netPoints).toBe(7);
  });
  it('scores a lone exit and an empty board as nothing', () => {
    expect(scoreBoard(L, []).netPoints).toBe(0);
    expect(scoreBoard(L, piecesOf([['railS', 35, 1]])).networks).toEqual([]);
  });
  it('is convex and reads the tuned table', () => {
    const s = NET_SCALE;
    for (let n = 3; n <= 10; n++) expect(s[n] - s[n - 1]).toBeGreaterThanOrEqual(s[n - 1] - s[n - 2]);
    expect(2 * s[3]).toBeLessThan(s[6]);
    applyTuning2({ NET_SCALE: [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1] });
    expect(netPoints(4)).toBe(1);
    expect(scoreBoard(L, ringArc(0, 4)).netPoints).toBe(1);
    applyTuning2({ NET_SCALE: [...NET_SCALE] });
    expect(TUNING2.NET_SCALE[4]).toBe(8);
  });
});

describe('lines and ribbons', () => {
  const lens = (rail: [number, number], road: [number, number]) => {
    const board = (r: number, d: number): Placed2[] => [...(r ? lineOf('rail', 14, r, true) : []), ...(d ? lineOf('road', 28, d, true) : [])];
    const f = finalScores(gameWith([board(rail[0], road[0]), board(rail[1], road[1])]));
    return { f, ribbons: [[f[0].railRibbon, f[1].railRibbon], [f[0].roadRibbon, f[1].roadRibbon]] };
  };
  it('scores one point per cell of the longest line', () => {
    const { f } = lens([5, 3], [2, 6]);
    expect([f[0].rail.points, f[0].road.points, f[1].rail.points, f[1].road.points]).toEqual([5, 2, 3, 6]);
    expect(f[0].rail.cells).toEqual([14, 15, 16, 17, 18]);
  });
  it('gives the ribbon to the longer line', () => {
    expect(lens([5, 4], [6, 8]).ribbons).toEqual([[3, 0], [0, 3]]);
  });
  it('gives both a small ribbon for a tie of at least the minimum', () => {
    expect(lens([4, 4], [6, 6]).ribbons).toEqual([[1, 1], [1, 1]]);
  });
  it('gives nothing below the minimum, also for a tie', () => {
    expect(lens([3, 2], [3, 3]).ribbons).toEqual([[0, 0], [0, 0]]);
  });
  it('handles zero lengths', () => {
    expect(lens([0, 0], [0, 0]).ribbons).toEqual([[0, 0], [0, 0]]);
    expect(lens([4, 0], [0, 5]).ribbons).toEqual([[3, 0], [0, 3]]);
  });
  it('reads the tuned ribbon values', () => {
    applyTuning2({ RIBBON: 5, RIBBON_TIE: 0, RIBBON_MIN: 3 });
    expect(lens([3, 2], [4, 4]).ribbons).toEqual([[5, 0], [0, 0]]);
    applyTuning2({ RIBBON: 3, RIBBON_TIE: 1, RIBBON_MIN: 4 });
  });
});

describe('Hogwarts windows', () => {
  it('lights nothing in an unserved component', () => {
    expect(scoreBoard(L, piecesOf([['railS', 24, 1], ['railS', 25, 1]])).castle).toEqual({ cells: [], full: false, points: 0 });
  });
  it('lights served cells one point each', () => {
    const served = piecesOf([['railS', 35, 1], ['railC', 36, 3], ['railC', 29, 1], ['railS', 30, 1], ['railS', 31, 1], ['railS', 32, 1]]);
    expect(scoreBoard(L, served).castle).toEqual({ cells: [30, 31, 32], full: false, points: 3 });
  });
  it('adds CASTLE_FULL when all nine are lit', () => {
    expect(scoreBoard(L, serpentine()).castle).toEqual({ cells: [16, 17, 18, 23, 24, 25, 30, 31, 32], full: true, points: 11 });
  });
  it('does not light a cell whose group has no exit in a served component (via road group)', () => {
    // via on 24: its rail group is served through the serpentine, the castle cell is lit by it anyway
    expect(scoreBoard(L, serpentine('via', 0)).castle.cells).not.toContain(24);   // via rot0 is N-S, the line runs E-W: the cell is cut off
  });
});

describe('loose ends', () => {
  it('counts an exit toward an empty neighbour', () => {
    expect(scoreBoard(L, piecesOf([['railS', 24, 0]])).loose).toEqual([{ cell: 24, dir: 0 }, { cell: 24, dir: 2 }]);
  });
  it('counts an exit toward a blank side', () => {
    const b = scoreBoard(L, piecesOf([['railS', 24, 1], ['railS', 25, 0]]));
    expect(b.loose).toContainEqual({ cell: 24, dir: 1 });
  });
  it('does not count the plain map edge', () => {
    expect(scoreBoard(L, piecesOf([['railS', 14, 1]])).loose).toEqual([{ cell: 14, dir: 1 }]);
  });
  it('does not count a board exit', () => {
    expect(scoreBoard(L, piecesOf([['railS', 35, 1]])).loose).toEqual([{ cell: 35, dir: 1 }]);
  });
  it('does not count joined exits', () => {
    expect(scoreBoard(L, piecesOf([['railS', 14, 1], ['railS', 15, 1]])).loose).toEqual([{ cell: 15, dir: 1 }]);
  });
  it('costs LOOSE2 each in the total', () => {
    applyTuning2({ LOOSE2: 3 });
    const f = finalScores(gameWith([piecesOf([['railS', 24, 0]]), []]));
    expect(f[0].total).toBe(1 - 2 * 3);
    applyTuning2({ LOOSE2: 1 });
  });
});

describe('quest points', () => {
  const g = (a: Partial<Record<QuestId, number>>, b: Partial<Record<QuestId, number>>) =>
    gameWith([[], []], { quests: ['express', 'fiveStops', 'heart'], questsDone: [a, b] });
  it('pays 6 for the first and 3 for a later fulfilment', () => {
    const game = g({ express: 2 }, { express: 4 });
    expect(questPoints(game, 0)[0]).toEqual({ id: 'express', round: 2, points: 6 });
    expect(questPoints(game, 1)[0]).toEqual({ id: 'express', round: 4, points: 3 });
  });
  it('pays 6 and 6 in the same round', () => {
    const game = g({ express: 3 }, { express: 3 });
    expect(questPoints(game, 0)[0].points).toBe(6);
    expect(questPoints(game, 1)[0].points).toBe(6);
  });
  it('pays 6 when only one fulfils and nothing when nobody does', () => {
    const game = g({ heart: 7 }, {});
    expect(questPoints(game, 0).map((q) => q.points)).toEqual([0, 0, 6]);
    expect(questPoints(game, 1)).toEqual([{ id: 'express', round: null, points: 0 }, { id: 'fiveStops', round: null, points: 0 }, { id: 'heart', round: null, points: 0 }]);
  });
  it('lists the quests in game order and reads the tuned values', () => {
    applyTuning2({ QUEST_FIRST: 8, QUEST_SECOND: 2 });
    const game = g({ express: 2 }, { express: 5 });
    expect([questPoints(game, 0)[0].points, questPoints(game, 1)[0].points]).toEqual([8, 2]);
    applyTuning2({ QUEST_FIRST: 6, QUEST_SECOND: 3 });
  });
});

describe('finalScores and the total', () => {
  it('adds every category and subtracts loose ends', () => {
    const game = gameWith([serpentine(), []], { questsDone: [{ express: 3, heart: 5 }, { express: 3, fiveStops: 2 }] });
    const [a, b] = finalScores(game);
    expect(a.rail.points).toBe(12);
    expect(a.castle.points).toBe(11);
    expect(a.loose).toEqual([{ cell: 18, dir: 1 }]);
    expect(a.railRibbon).toBe(3);
    expect(a.questPoints).toBe(12);
    expect(a.netPoints).toBe(0);
    expect(a.total).toBe(12 + 11 + 3 + 12 - 1);
    expect(b.total).toBe(12);
    expect(b.quests.map((q) => q.points)).toEqual([6, 6, 0]);
  });
  it('can go negative and is not clamped', () => {
    const f = finalScores(gameWith([piecesOf([['railS', 24, 0], ['roadC', 10, 0]]), []]));
    expect(f[0].total).toBeLessThan(0);
  });
  it('has exactly the fields of Final2', () => {
    const f = finalScores(gameWith([ringPieces(), serpentine()]));
    expect(Object.keys(f[0]).sort()).toEqual(['castle', 'loose', 'netPoints', 'networks', 'questPoints', 'quests', 'rail', 'railRibbon', 'road', 'roadRibbon', 'total']);
  });
});

describe('decideWinner2', () => {
  const fin = (total: number, loose: number, exits: number): Final2 => ({
    networks: exits ? [{ exits: Array.from({ length: exits }, (_, i) => i), cells: [], points: 0 }] : [], netPoints: 0,
    rail: { cells: [], points: 0 }, road: { cells: [], points: 0 }, railRibbon: 0, roadRibbon: 0,
    castle: { cells: [], full: false, points: 0 }, quests: [], questPoints: 0,
    loose: Array.from({ length: loose }, () => ({ cell: 0, dir: 0 as const })), total,
  });
  it('picks the higher total', () => {
    expect(decideWinner2([fin(30, 5, 2), fin(29, 0, 9)])).toBe(0);
    expect(decideWinner2([fin(20, 0, 9), fin(21, 5, 2)])).toBe(1);
  });
  it('breaks a tie by fewer loose ends', () => {
    expect(decideWinner2([fin(30, 3, 9), fin(30, 2, 2)])).toBe(1);
    expect(decideWinner2([fin(30, 1, 2), fin(30, 2, 9)])).toBe(0);
  });
  it('then by more exits in the largest network', () => {
    expect(decideWinner2([fin(30, 2, 3), fin(30, 2, 5)])).toBe(1);
    expect(decideWinner2([fin(30, 2, 6), fin(30, 2, 0)])).toBe(0);
  });
  it('shares the win otherwise', () => {
    expect(decideWinner2([fin(30, 2, 4), fin(30, 2, 4)])).toBe('tie');
    expect(decideWinner2([fin(0, 0, 0), fin(0, 0, 0)])).toBe('tie');
  });
});
