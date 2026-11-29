import { describe, expect, it } from 'vitest';
import { FIXTURE_BOARD } from '../../content2/fixtures';
import { canonOrient } from '../../engine2/pieces';
import type { Kind2, Placed2 } from '../../shared/types2';
import { filledCentreCells } from './litWindows';

const P = (cell: number, kind: Kind2, rot: 0 | 1 | 2 | 3, flip = false): Placed2 => ({ cell, kind, ...canonOrient(kind, rot, flip), round: 1 });

describe('filledCentreCells', () => {
  it('lights the filled central cells of the fixture board', () => {
    expect(filledCentreCells(FIXTURE_BOARD)).toEqual([17, 18, 24, 25]);
  });
  it('an empty board lights nothing, and cells outside the centre do not count', () => {
    expect(filledCentreCells([])).toEqual([]);
    expect(filledCentreCells([P(0, 'railS', 0), P(15, 'railS', 0), P(33, 'railS', 0)])).toEqual([]);
  });
  it('lights a central cell whatever is on it, joined or not', () => {
    expect(filledCentreCells([P(24, 'railS', 0), P(16, 'roadC', 1)])).toEqual([16, 24]);
  });
});
