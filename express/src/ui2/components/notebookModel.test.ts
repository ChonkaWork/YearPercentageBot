import { describe, expect, it } from 'vitest';
import { applyIntent2, newGame2, questPoints, randomRound2, scoreBoard } from '../../engine2';
import { fixtureLayout } from '../../engine2/layout';
import { gameWith, ringArc, serpentine, transferTwo } from '../../engine2/testkit';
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
  it('values equal scoreBoard and questPoints for my seat', () => {
    for (const seed of [1, 2, 3, 4]) {
      const g = playedGame(seed, 4);
      for (const seat of [0, 1] as Seat[]) {
        const m = notebookRows(g, seat, true);
        const b = scoreBoard(g.layout, g.players[seat].pieces);
        const qs = questPoints(g, seat);
        const row = (id: string) => m.rows.find((r) => r.id === id)!;
        expect(m.rows.map((r) => r.id)).toEqual(['networks', 'rail', 'road', 'castle', 'quests', 'loose']);
        expect(row('networks').count).toBe(b.networks.length);
        expect(row('networks').points).toBe(b.netPoints);
        expect(row('rail').count).toBe(b.rail.cells.length);
        expect(row('rail').points).toBe(b.rail.points);
        expect(row('road').points).toBe(b.road.points);
        expect(row('castle').count).toBe(b.castle.cells.length);
        expect(row('castle').points).toBe(b.castle.points);
        expect(row('loose').count).toBe(b.loose.length);
        expect(row('loose').points).toBe(-b.loose.length);
        expect(row('quests').points).toBe(qs.reduce((t, q) => t + q.points, 0));
        expect(row('quests').items.map((i) => (i.kind === 'quest' ? i.id : ''))).toEqual(qs.map((q) => q.id));
      }
    }
  });

  it('networks list their exits and points; highlights are the counted cells', () => {
    const g = gameWith([transferTwo(), serpentine()]);
    const m = notebookRows(g, 0, true);
    const nets = m.rows[0];
    expect(nets.items).toEqual([expect.objectContaining({ kind: 'network', exits: 2, points: 2 })]);
    expect(nets.highlight?.cells).toEqual([21, 28, 35]);
    const castle = notebookRows(gameWith([[], serpentine()]), 1, true).rows[3];
    expect(castle.count).toBe(9);
    expect(castle.points).toBe(11);
    expect(castle.highlight?.tone).toBe('castle');
  });

  it('has no sum, no ribbons, no opponent data', () => {
    const g = gameWith([ringArc(0, 5), transferTwo()], { layout: fixtureLayout() });
    const m = notebookRows(g, 0, true);
    expect(m.ribbons).toBeNull();
    expect(keysOf(m).filter((k) => /total|sum|grand|ribbon.*[a-z]/i.test(k.replace(/^ribbons$/, '')))).toEqual([]);
    expect(keysOf(m)).not.toContain('final');
    // what the other seat has changes nothing
    const other = gameWith([ringArc(0, 5), []], { layout: fixtureLayout() });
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
