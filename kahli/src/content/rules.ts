// The numbers of «Кахлі» (docs/PLAN.md 2). Final: builders do not change them.
import { COLORS, type Color, type Rules } from '../shared/types.ts';

/**
 * A stove layout from a step: the kind at (row, col) is COLORS[(col + step * row) mod 5].
 * Any step 1..4 gives every kind once per row and once per column.
 * Step 2 is ours («хід коня»): every kind also appears once on each diagonal, and two tiles of a kind never touch, not even by a corner.
 * Steps 1, 3 and 4 exist only for the sim's comparison (`npm run sim -- --layout 1`).
 */
export function layoutOf(step: number): Color[][] {
  return [0, 1, 2, 3, 4].map((r) => [0, 1, 2, 3, 4].map((c) => COLORS[(c + step * r) % 5]));
}

export const RULES: Rules = {
  perColor: 20,
  trays: 5,
  perTray: 4,
  shelves: [1, 2, 3, 4, 5],
  floor: [1, 1, 2, 2, 2, 3, 3],
  bonusRow: 2,
  bonusCol: 7,
  bonusColor: 10,
  layout: layoutOf(2),
  logKeep: 120,
};
