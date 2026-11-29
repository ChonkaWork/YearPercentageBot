// Balance constants as the engine and the bots read them (PLAN 4.4).
// Values come from shared/constants.ts (tuned by WS2, moved there by WS5); ORDER_N has no home in shared.
import * as C from '../shared/constants';
import type { MagicFace, TrackFace } from '../shared/types';

export interface Tuning {
  DELIVERY: number;
  HALT: number;
  ORDER_FIRST: number;
  ORDER_SECOND: number;
  LOOSE_END: number;
  ORDER_LONG_N: number;
  ORDER_TIDY_N: number;
  /** Count thresholds of the orders. */
  ORDER_N: { twoLines: number; sixStations: number; twoBridges: number; twoTunnels: number; junctions: number; threeHalts: number };
  TRACK_WEIGHTS: Record<TrackFace, number>;
  MAGIC_WEIGHTS: Record<MagicFace, number>;
}

type TuningPatch = Partial<{ [K in keyof Tuning]: Tuning[K] extends object ? Partial<Tuning[K]> : Tuning[K] }>;

/** Balance overrides on top of the shared constants. Empty since WS5 moved the tuned values into shared/constants.ts. */
export const TUNED: TuningPatch = {};

export const TUNING: Tuning = {
  DELIVERY: C.DELIVERY,
  HALT: C.HALT,
  ORDER_FIRST: C.ORDER_FIRST,
  ORDER_SECOND: C.ORDER_SECOND,
  LOOSE_END: C.LOOSE_END,
  ORDER_LONG_N: C.ORDER_LONG_N,
  ORDER_TIDY_N: C.ORDER_TIDY_N,
  ORDER_N: { twoLines: 2, sixStations: 8, twoBridges: 2, twoTunnels: 2, junctions: 2, threeHalts: 3 },
  TRACK_WEIGHTS: { ...C.TRACK_WEIGHTS },
  MAGIC_WEIGHTS: { ...C.MAGIC_WEIGHTS },
};

/** Overwrites tunables in place (balance experiments; objects are merged key by key). */
export function applyTuning(o: TuningPatch): void {
  const t = TUNING as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(o)) {
    if (v !== null && typeof v === 'object') Object.assign(t[k] as object, v);
    else t[k] = v;
  }
}
applyTuning(TUNED);
