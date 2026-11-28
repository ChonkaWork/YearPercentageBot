// Balance constants as the engine and the bots read them (PLAN-V2 5.5). Initial values are the constants of
// `shared/constants2.ts` (4.2); V4 owns this file afterwards. Engine code never reads `constants2` for a tunable directly.
import * as C from '../shared/constants2';
import type { MagicFace2, Shape } from '../shared/types2';

export interface Tuning2 {
  NET_SCALE: number[];
  LINE_POINT: number;
  RIBBON: number;
  RIBBON_TIE: number;
  RIBBON_MIN: number;
  CASTLE_CELL: number;
  CASTLE_FULL: number;
  QUEST_FIRST: number;
  QUEST_SECOND: number;
  QUEST_N: { fiveStops: number; threeTransfers: number; tidyPieces: number; longBoth: number };
  LOOSE2: number;
  SPECIALS_PER_ROUND: number;
  SPECIALS_PER_GAME: number;
  RAIL_WEIGHTS: Record<'railS' | 'railC' | 'railT', number>;
  ROAD_WEIGHTS: Record<'roadS' | 'roadC' | 'roadT', number>;
  FREE_WEIGHTS: Record<Shape, number>;
  MAGIC2_WEIGHTS: Record<MagicFace2, number>;
}

type Tuning2Patch = Partial<{ [K in keyof Tuning2]: Tuning2[K] extends number ? number : Tuning2[K] extends number[] ? number[] : Partial<Tuning2[K]> }>;

/**
 * Balance overrides on top of the shared constants (V4, `docs/BALANCE-V2.md`; every change is logged in `docs/DEVIATIONS-V2.md`).
 * V7 copies these into `shared/constants2.ts` and the section 9 texts.
 */
export const TUNED2: Tuning2Patch = {
  NET_SCALE: [0, 0, 2, 5, 9, 14, 19, 24, 29, 34, 39],
  QUEST_FIRST: 7,
  QUEST_N: { fiveStops: 7, threeTransfers: 5, longBoth: 8 },
  RAIL_WEIGHTS: { railT: 3 },
  ROAD_WEIGHTS: { roadT: 3 },
  FREE_WEIGHTS: { T: 3 },
  MAGIC2_WEIGHTS: { via: 1 },
};

export const TUNING2: Tuning2 = {
  NET_SCALE: [...C.NET_SCALE],
  LINE_POINT: C.LINE_POINT,
  RIBBON: C.RIBBON,
  RIBBON_TIE: C.RIBBON_TIE,
  RIBBON_MIN: C.RIBBON_MIN,
  CASTLE_CELL: C.CASTLE_CELL,
  CASTLE_FULL: C.CASTLE_FULL,
  QUEST_FIRST: C.QUEST_FIRST,
  QUEST_SECOND: C.QUEST_SECOND,
  QUEST_N: { ...C.QUEST_N },
  LOOSE2: C.LOOSE2,
  SPECIALS_PER_ROUND: C.SPECIALS_PER_ROUND,
  SPECIALS_PER_GAME: C.SPECIALS_PER_GAME,
  RAIL_WEIGHTS: { ...C.RAIL_WEIGHTS },
  ROAD_WEIGHTS: { ...C.ROAD_WEIGHTS },
  FREE_WEIGHTS: { ...C.FREE_WEIGHTS },
  MAGIC2_WEIGHTS: { ...C.MAGIC2_WEIGHTS },
};

/** Overwrites tunables in place (balance experiments; objects merge key by key, arrays are replaced). */
export function applyTuning2(o: Tuning2Patch): void {
  const t = TUNING2 as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(o)) {
    if (Array.isArray(v)) {
      const a = t[k] as number[];
      a.length = 0;
      a.push(...(v as number[]));
    } else if (v !== null && typeof v === 'object') Object.assign(t[k] as object, v);
    else t[k] = v;
  }
}

/** Points of a network with `n` exits (clamped to the table). */
export function netPoints(n: number): number {
  const s = TUNING2.NET_SCALE;
  return s[Math.max(0, Math.min(n, s.length - 1))];
}
applyTuning2(TUNED2);
