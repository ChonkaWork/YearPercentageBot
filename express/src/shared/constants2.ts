// Constants of «Нічний рейс» (PLAN-V2 4.2) with the final balance values (docs/BALANCE-V2.md; plan values in docs/DEVIATIONS-V2.md).
// Tunables are read at run time through engine2/tuning.ts (PLAN-V2 5.5).
export const ROUNDS2 = 7;
export const RAIL_WEIGHTS = { railS: 3, railC: 3, railT: 3 } as const;
export const ROAD_WEIGHTS = { roadS: 3, roadC: 3, roadT: 3 } as const;
export const FREE_WEIGHTS = { S: 3, C: 3, T: 3 } as const;
export const MAGIC2_WEIGHTS = { stS: 3, stC: 3, via: 1, owl: 1, wand: 1 } as const;
export const NET_SCALE = [0, 0, 2, 5, 9, 14, 19, 24, 29, 34, 39] as const;   // index = exits in the network
export const LINE_POINT = 1, RIBBON = 3, RIBBON_TIE = 1, RIBBON_MIN = 4;
export const CASTLE_CELL = 1, CASTLE_FULL = 2;
export const QUEST_FIRST = 7, QUEST_SECOND = 3;
export const QUEST_N = { fiveStops: 7, longBoth: 8 } as const;
export const LOOSE2 = 1;
export const SPECIALS_PER_ROUND = 1, SPECIALS_PER_GAME = 3;
export const CASTLE_CELLS = [16, 17, 18, 23, 24, 25, 30, 31, 32] as const;
/** The ten exit slots, clockwise. `side` is the Dir of the board edge the exit sits on. */
export const SLOTS = [ { cell: 2, side: 0 }, { cell: 4, side: 0 }, { cell: 13, side: 1 }, { cell: 27, side: 1 }, { cell: 41, side: 1 },
  { cell: 46, side: 2 }, { cell: 44, side: 2 }, { cell: 35, side: 3 }, { cell: 21, side: 3 }, { cell: 7, side: 3 } ] as const;
