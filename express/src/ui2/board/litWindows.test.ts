import { describe, expect, it } from 'vitest';
import { FIXTURE_BOARD, FIXTURE_LAYOUT } from '../../content2/fixtures';
import { canonOrient } from '../../engine2/pieces';
import type { Kind2, Placed2 } from '../../shared/types2';
import { litCastleCells } from './litWindows';

const P = (cell: number, kind: Kind2, rot: 0 | 1 | 2 | 3, flip = false): Placed2 => ({ cell, kind, ...canonOrient(kind, rot, flip), round: 1 });

describe('litCastleCells', () => {
  it('lights exactly the served castle cells of the fixture board (16 and 23)', () => {
    expect(litCastleCells(FIXTURE_LAYOUT, FIXTURE_BOARD)).toEqual([16, 23]);
  });
  it('an empty board lights nothing', () => {
    expect(litCastleCells(FIXTURE_LAYOUT, [])).toEqual([]);
  });
  it('a castle piece that no exit reaches stays dark', () => {
    expect(litCastleCells(FIXTURE_LAYOUT, [P(24, 'railS', 0)])).toEqual([]);
  });
  it('a rail chain from a rail exit lights the castle cell it passes', () => {
    // slot 1 = hogsmeade (rail) at cell 4, north side: chain down column 4: cells 4, 11, 18 (castle)
    const pieces = [P(4, 'railS', 0), P(11, 'railS', 0), P(18, 'railS', 0)];
    expect(litCastleCells(FIXTURE_LAYOUT, pieces)).toEqual([18]);
  });
  it('a road piece next to a rail exit does not connect', () => {
    expect(litCastleCells(FIXTURE_LAYOUT, [P(4, 'roadS', 0), P(11, 'roadS', 0), P(18, 'roadS', 0)])).toEqual([]);
  });
  it('a via passes the road under the rail without joining them', () => {
    // road from slot 0 (cauldron road at cell 2) down column 2 through a via at cell 16; rail stays unconnected
    const road = [P(2, 'roadS', 0), P(9, 'roadS', 0), P(16, 'via', 1), P(23, 'roadS', 0)];
    expect(litCastleCells(FIXTURE_LAYOUT, road)).toEqual([16, 23]);
  });
});
