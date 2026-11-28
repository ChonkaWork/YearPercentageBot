// Balance constants as the engine and the bots read them (PLAN 4.4).
// Defaults come from shared/constants.ts (frozen after WS0). WS2's tuned values live in TUNED below and are requested
// for shared/constants.ts in docs/requests/ws2-constants.md; once WS5 has moved them, TUNED can be emptied.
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

/** WS2 balance tuning (BALANCE.md, DEVIATIONS.md). Everything not listed keeps the shared default. */
export const TUNED: TuningPatch = {
  DELIVERY: 2,
  ORDER_FIRST: 10,
  ORDER_SECOND: 5,
  ORDER_TIDY_N: 8,
  TRACK_WEIGHTS: { straight: 4, curve: 4, switch: 1, halt: 1, cross: 1, dcurve: 1 },
  ORDER_N: { sixStations: 8 },
};

export const TUNING: Tuning = {
  DELIVERY: C.DELIVERY,
  HALT: C.HALT,
  ORDER_FIRST: C.ORDER_FIRST,
  ORDER_SECOND: C.ORDER_SECOND,
  LOOSE_END: C.LOOSE_END,
  ORDER_LONG_N: C.ORDER_LONG_N,
  ORDER_TIDY_N: C.ORDER_TIDY_N,
  ORDER_N: { twoLines: 2, sixStations: 6, twoBridges: 2, twoTunnels: 2, junctions: 2, threeHalts: 3 },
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
