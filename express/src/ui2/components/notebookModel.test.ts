import { describe, expect, it } from 'vitest';
import { applyIntent2, newGame2, randomRound2, scoreBoard } from '../../engine2';
import { fixedLayout } from '../../engine2/layout';
import { gameWith, piecesOf, ringArc, serpentine, transferTwo } from '../../engine2/testkit';
import type { Seat } from '../../shared/types';
import type { Game2State } from '../../shared/types2';
import { notebookRows } from './notebookModel';

const keysOf = (x: unknown, out: string[] = []): string[] => {
  if (Array.isArray(x)) x.forEach((v) => keysOf(v, out));
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { out.push(k); keysOf(v, out); }
  return out;
};

function playedGame(seed: number, rounds: number): Game2State {
  let g = newGame2({ seed });
  for (let r = 0; r < rounds; r++) for (const seat of [0, 1] as Seat[]) for (const i of randomRound2(g, seat)) {
    const res = applyIntent2(g, seat, i);
    if (!res.ok) throw new Error(res.error);
    g = res.state;
  }
  return g;
}

describe('notebookRows', () => {
  it('values equal scoreBoard for my seat', () => {
    for (const seed of [1, 2, 3, 4]) {
      const g = playedGame(seed, 4);
      for (const seat of [0, 1] as Seat[]) {
        const m = notebookRows(g, seat, true);
        const b = scoreBoard(g.layout, g.players[seat].pieces);
        const row = (id: string) => m.rows.find((r) => r.id === id)!;
        expect(m.rows.map((r) => r.id)).toEqual(['networks', 'road', 'rail', 'centre', 'errors']);
        expect(row('networks').count).toBe(b.networks.length);
        expect(row('networks').points).toBe(b.netPoints);
        expect(row('rail').count).toBe(b.rail.cells.length);
        expect(row('rail').points).toBe(b.rail.points);
        expect(row('road').points).toBe(b.road.points);
        expect(row('centre').count).toBe(b.centre.cells.length);
        expect(row('centre').points).toBe(b.centre.points);
        expect(row('errors').count).toBe(b.errors.length);
        expect(row('errors').points).toBe(-b.errors.length);
      }
    }
  });

  it('networks list their exits and points; highlights are the counted cells', () => {
    const g = gameWith([transferTwo(), serpentine()]);
    const m = notebookRows(g, 0, true);
    const nets = m.rows[0];
    expect(nets.items).toEqual([expect.objectContaining({ exits: 2, points: 4 })]);
    expect(nets.highlight?.cells).toEqual([21, 28, 35]);
    const centre = notebookRows(gameWith([[], serpentine()]), 1, true).rows[3];
    expect(centre.count).toBe(9);
    expect(centre.points).toBe(9);
    expect(centre.highlight?.tone).toBe('castle');
  });

  it('has no sum and no opponent data', () => {
    const g = gameWith([ringArc(0, 5), transferTwo()], { layout: fixedLayout() });
    const m = notebookRows(g, 0, true);
    expect(keysOf(m).filter((k) => /total|sum|grand|ribbon|quest/i.test(k))).toEqual([]);
    expect(keysOf(m)).not.toContain('final');
    // what the other seat has changes nothing
    const other = gameWith([ringArc(0, 5), []], { layout: fixedLayout() });
    expect(notebookRows(other, 0, true)).toEqual(notebookRows(g, 0, true));
  });

  it('with hints off every value is null', () => {
    const g = playedGame(7, 5);
    const m = notebookRows(g, 0, false);
    expect(m.hints).toBe(false);
    for (const r of m.rows) {
      expect(r.count).toBeNull();
      expect(r.points).toBeNull();
      expect(r.items).toEqual([]);
      expect(r.highlight).toBeNull();
    }
  });
});

describe('notebookRows with the expansions', () => {
  const exp = { rivers: true, lakes: true };
  const board = gameWith([piecesOf([['riverS', 2, 0], ['riverS', 9, 0], ['lakeT', 24, 1], ['pierRail', 17, 0]]), []], { expansions: exp });
  it('adds the river and lake rows before the errors, with the engine values', () => {
    const m = notebookRows(board, 0, true);
    expect(m.rows.map((r) => r.id)).toEqual(['networks', 'road', 'rail', 'centre', 'river', 'lake', 'errors']);
    const b = scoreBoard(board.layout, board.players[0].pieces, exp);
    const row = (id: string) => m.rows.find((r) => r.id === id)!;
    expect(row('river').points).toBe(b.river?.points);
    expect(row('river').count).toBe(2);
    expect(row('river').highlight?.tone).toBe('water');
    expect(row('lake').points).toBe(b.lake?.points);
    expect(row('lake').highlight?.cells).toEqual(b.lake?.cells);
  });
  it('shows only the rows of the expansions that are on, and with hints off no values', () => {
    const rivers = gameWith([[], []], { expansions: { rivers: true, lakes: false } });
    expect(notebookRows(rivers, 0, true).rows.map((r) => r.id)).toEqual(['networks', 'road', 'rail', 'centre', 'river', 'errors']);
    const lakes = gameWith([[], []], { expansions: { rivers: false, lakes: true } });
    expect(notebookRows(lakes, 0, true).rows.map((r) => r.id)).toEqual(['networks', 'road', 'rail', 'centre', 'lake', 'errors']);
    expect(notebookRows(board, 0, false).rows.map((r) => r.id)).toContain('river');
    expect(notebookRows(board, 0, false).rows.every((r) => r.points === null)).toBe(true);
  });
});
