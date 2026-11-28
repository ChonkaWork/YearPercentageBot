// The V0 fixtures checked against the real engine (PLAN-V2 8.1: "V1 asserts it is legal").
import { describe, expect, it } from 'vitest';
import { analyze2 } from '../engine2/graph';
import { fixtureLayout, netPatternOk } from '../engine2/layout';
import { canPlace2 } from '../engine2/legal';
import { isSpecial } from '../engine2/pieces';
import { questFulfilled } from '../engine2/quests';
import { scoreBoard } from '../engine2/scoring';
import type { Placed2 } from '../shared/types2';
import { FIXTURE_BOARD, FIXTURE_LAYOUT, FIXTURE_LOOSE } from './fixtures';

describe('fixtures against engine2', () => {
  it('FIXTURE_LAYOUT equals the engine fixture layout and satisfies the layout rules', () => {
    expect(FIXTURE_LAYOUT).toEqual(fixtureLayout());
    expect(netPatternOk(FIXTURE_LAYOUT.exits.map((e) => e.net))).toBe(true);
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
  it('has the advertised shape: networks, one loose end, lit windows, a station', () => {
    const a = analyze2(FIXTURE_LAYOUT, FIXTURE_BOARD);
    expect(a.networks.map((n) => n.exits)).toEqual([[3, 4, 5], [1, 2], [8, 9]]);
    expect(a.loose).toEqual([FIXTURE_LOOSE]);
    expect(a.lit).toEqual([16, 23]);
    const s = scoreBoard(FIXTURE_LAYOUT, FIXTURE_BOARD);
    expect(s.netPoints).toBe(5 + 2 + 2);
    expect(FIXTURE_BOARD.some((p) => isSpecial(p.kind))).toBe(true);
    expect(questFulfilled('crossTown', FIXTURE_LAYOUT, FIXTURE_BOARD)).toBe(false);
  });
});
