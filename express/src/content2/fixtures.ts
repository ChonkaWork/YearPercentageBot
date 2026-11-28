// Hand-made fixtures for V1-V6 to render and test against before (and next to) the real engine (PLAN-V2 2.1, 8.1).
import { SLOTS } from '../shared/constants2';
import type { Rot } from '../shared/types';
import type { BoardExit, Kind2, Layout2, Net, Placed2, PlaceId2 } from '../shared/types2';
import { canonOrient } from '../engine2/pieces';
import { PLACES2 } from './places2';

/** Slots 0..9 of `FIXTURE_LAYOUT` in order (PLAN-V2 2.1). */
const FIXTURE_PLACES: PlaceId2[] = ['cauldron', 'hogsmeade', 'gringotts', 'burrow', 'diagon', 'shack', 'privet',
  'platform', 'godric', 'quidditch'];

/** The fixed layout of how-to pictures and engine tests. Nets come from the places. */
export const FIXTURE_LAYOUT: Layout2 = {
  exits: FIXTURE_PLACES.map((place, slot): BoardExit => ({
    slot, cell: SLOTS[slot].cell, side: SLOTS[slot].side, net: PLACES2[place].net as Net, place,
  })),
};

const P = (round: number, cell: number, kind: Kind2, rot: Rot, flip = false): Placed2 => {
  const c = canonOrient(kind, rot, flip);
  return { cell, kind, rot: c.rot, flip: c.flip, round };
};

/**
 * A legal board of 20 pieces on `FIXTURE_LAYOUT`, built over 5 rounds (at most 4 dice and one special per round):
 *
 * - network A, rail, 2 exits (slots 1 and 2): cells 4, 11, 12, 13. Cell 12 is a `via`: the rail runs over a road;
 * - network B, 3 exits, rail and road joined by the transfer `stC` on cell 47 (slots 3, 4, 5): cells 27, 34, 40, 41, 46, 47;
 *   the road over the `via` (cells 5, 19, 26) feeds into it at cell 27 without joining the rail;
 * - network C, 2 exits (slots 8 road and 9 rail) joined by the special `kingsX` on cell 23 in the castle: cells 7, 8, 9, 16, 21, 22, 23;
 * - exactly one loose end: the south exit of the `kingsX` on cell 23 points at the empty cell 30.
 * Both nets, two station kinds (`stC`, `kingsX`), one `via`, one special, castle cells 16 and 23 lit.
 * Pieces are stored in canonical orientation. This is a fixture, not engine output: V1 asserts it is legal.
 */
export const FIXTURE_BOARD: Placed2[] = [
  // round 1
  P(1, 4, 'railS', 0), P(1, 27, 'roadT', 1), P(1, 46, 'railC', 1), P(1, 7, 'railS', 1),
  // round 2
  P(2, 21, 'roadS', 1), P(2, 11, 'railC', 0), P(2, 34, 'roadS', 0), P(2, 47, 'stC', 3),
  // round 3 (the special is the 5th piece)
  P(3, 8, 'railS', 1), P(3, 22, 'roadS', 1), P(3, 13, 'railS', 1), P(3, 41, 'roadT', 3), P(3, 23, 'kingsX', 3),
  // round 4
  P(4, 40, 'roadC', 1), P(4, 9, 'railC', 2), P(4, 26, 'roadC', 0), P(4, 12, 'via', 1),
  // round 5
  P(5, 16, 'railS', 0), P(5, 19, 'roadS', 0), P(5, 5, 'roadS', 0),
];

/** The cell of the loose end in `FIXTURE_BOARD` and its direction (south of the `kingsX`). */
export const FIXTURE_LOOSE = { cell: 23, dir: 2 } as const;
