// The fixtures checked against the real engine: the board is legal round by round and has the advertised shape.
import { describe, expect, it } from 'vitest';
import { analyze2, routeErrors } from '../engine2/graph';
import { fixedLayout } from '../engine2/layout';
import { canPlace2 } from '../engine2/legal';
import { isSpecial } from '../engine2/pieces';
import { scoreBoard } from '../engine2/scoring';
import type { Placed2 } from '../shared/types2';
import { FIXTURE_BOARD, FIXTURE_ERRORS, FIXTURE_LAYOUT } from './fixtures';

describe('fixtures against engine2', () => {
  it('FIXTURE_LAYOUT is the fixed layout', () => {
    expect(FIXTURE_LAYOUT).toEqual(fixedLayout());
  });
  it('FIXTURE_BOARD is legal under canPlace2, round by round', () => {
    const placed: Placed2[] = [];
    for (let round = 1; round <= 5; round++) {
      let todo = FIXTURE_BOARD.filter((p) => p.round === round);
      expect(todo.length).toBeLessThanOrEqual(5);
      expect(todo.filter((p) => isSpecial(p.kind)).length).toBeLessThanOrEqual(1);
      while (todo.length) {
        const next = todo.find((p) => canPlace2(FIXTURE_LAYOUT, placed, p.kind, p.cell, p.rot, p.flip) === 'ok');
        expect(next, `round ${round}: nothing placeable among cells ${todo.map((p) => p.cell)}`).toBeDefined();
        placed.push(next as Placed2);
        todo = todo.filter((p) => p !== next);
      }
    }
    expect(placed).toHaveLength(FIXTURE_BOARD.length);
  });
  it('has the advertised shape: four networks, the errors, a crossroads passed twice, a station and a special', () => {
    const a = analyze2(FIXTURE_LAYOUT, FIXTURE_BOARD);
    expect(a.networks.map((n) => n.exits)).toEqual([[0, 1], [3, 4], [7, 9], [10, 11]]);
    expect(routeErrors(FIXTURE_LAYOUT, FIXTURE_BOARD)).toEqual(FIXTURE_ERRORS);
    const s = scoreBoard(FIXTURE_LAYOUT, FIXTURE_BOARD);
    expect(s.netPoints).toBe(16);
    expect(s.road.cells.filter((c) => c === 25)).toHaveLength(2);
    expect(s.errors).toHaveLength(3);
    expect(FIXTURE_BOARD.some((p) => isSpecial(p.kind))).toBe(true);
  });
});
