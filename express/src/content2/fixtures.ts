// Hand-made fixtures for the UI, the how-to pictures and tests (classic rules): the fixed layout and a legal board of 19 pieces.
import { fixedLayout } from '../engine2/layout';
import { canonOrient } from '../engine2/pieces';
import type { Rot } from '../shared/types';
import type { Kind2, Layout2, Placed2 } from '../shared/types2';

/** The fixed layout of every game (also the how-to pictures and the engine tests). */
export const FIXTURE_LAYOUT: Layout2 = fixedLayout();

const P = (round: number, cell: number, kind: Kind2, rot: Rot, flip = false): Placed2 => {
  const c = canonOrient(kind, rot, flip);
  return { cell, kind, rot: c.rot, flip: c.flip, round };
};

/**
 * A legal board of 19 pieces on `FIXTURE_LAYOUT`, built over 5 rounds (at most 4 dice and one special per round):
 *
 * - rail, exits 7 and 9 (south and west): cells 35, 36, 37, 38, 45;
 * - rail and road joined by the station `stC` on cell 7, exits 10 and 11 (west side): cells 7, 14, 21;
 * - rail and road joined by the station `stS` on cell 2, exits 0 and 1 (top): cells 1, 2, 3;
 * - rail and road joined by the station `stS` on cell 20, exits 3 and 4 (east side): cells 13, 20, 27;
 * - from cell 27 a road runs west over an overpass (`via` on 26, its rail ends dangling) to the special crossroads on cell 25, which
 *   a small loop of four curves (18, 17, 24 and the crossroads) closes: the longest road passes the crossroads twice.
 * Four networks of two exits, one overpass, one station of each kind, one special. Errors: the south end of the crossroads and the two
 * rail ends of the overpass (`FIXTURE_ERRORS`). Pieces are stored in canonical orientation. This is a fixture, not engine output.
 */
export const FIXTURE_BOARD: Placed2[] = [
  // round 1
  P(1, 35, 'railS', 1), P(1, 1, 'roadC', 0), P(1, 13, 'railC', 1), P(1, 7, 'stC', 3, true),
  // round 2
  P(2, 36, 'railS', 1), P(2, 14, 'roadS', 0), P(2, 3, 'railC', 3), P(2, 27, 'roadT', 3),
  // round 3
  P(3, 37, 'railS', 1), P(3, 21, 'roadC', 3), P(3, 20, 'stS', 0), P(3, 2, 'stS', 1),
  // round 4 (the special is the 5th piece)
  P(4, 38, 'railC', 2), P(4, 45, 'railS', 0), P(4, 26, 'via', 0), P(4, 18, 'roadC', 2), P(4, 25, 'roadCross', 0),
  // round 5
  P(5, 24, 'roadC', 0), P(5, 17, 'roadC', 1),
];

/** The route ends of `FIXTURE_BOARD` that join nothing and do not face the edge: the crossroads' south end and the overpass' rail ends. */
export const FIXTURE_ERRORS = [{ cell: 25, dir: 2 }, { cell: 26, dir: 0 }, { cell: 26, dir: 2 }] as const;

/**
 * Expansion fixtures (how-to pictures). `RIVER_BOARD`: a river that runs from the top edge to the bottom edge (column 2) under a road
 * bridge (cell 16, road 15 and 17) and a rail bridge (cell 37, rail 36 and 38). `LAKE_BOARD`: a lake with two piers that join two rail
 * networks into one (rail exits 3 and 13 above, 45 and 35 below, the lake in the middle). Not engine output.
 */
export const RIVER_BOARD: Placed2[] = [
  P(1, 2, 'riverS', 0), P(1, 9, 'riverS', 0), P(2, 16, 'bridgeRoad', 0), P(2, 15, 'roadS', 1), P(2, 17, 'roadS', 1),
  P(2, 23, 'riverS', 0), P(2, 30, 'riverS', 0), P(3, 37, 'bridgeRail', 0), P(3, 36, 'railS', 1), P(3, 38, 'railS', 1), P(3, 44, 'riverS', 0),
];
export const LAKE_BOARD: Placed2[] = [
  P(1, 3, 'railS', 0), P(1, 10, 'railT', 0), P(1, 11, 'railS', 1), P(1, 12, 'railS', 1), P(1, 13, 'railS', 1),
  P(2, 45, 'railS', 0), P(2, 38, 'railT', 2), P(2, 37, 'railS', 1), P(2, 36, 'railS', 1), P(2, 35, 'railS', 1),
  P(3, 17, 'pierRail', 0), P(3, 31, 'pierRail', 2), P(3, 24, 'lakeT', 1),
];
