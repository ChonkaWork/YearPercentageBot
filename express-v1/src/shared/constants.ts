import type { MagicFace, TrackFace } from './types';

// Node-only experiment override (CHUH_GRID / CHUH_ROUNDS, see docs/SIZE8-EXPERIMENT.md). The browser has no `process`, so it always gets 7 / 7.
const envInt = (name: string, d: number): number => {
  const v = Number((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[name]);
  return Number.isInteger(v) && v >= 5 && v <= 12 ? v : d;
};
export const GRID = envInt('CHUH_GRID', 7), ROUNDS = envInt('CHUH_ROUNDS', 7);
export const TRACK_WEIGHTS: Record<TrackFace, number> = { straight: 4, curve: 4, switch: 1, halt: 1, cross: 1, dcurve: 1 };
export const MAGIC_FACES: MagicFace[] = ['bridge', 'tunnel', 'wand', 'owl', 'floo', 'willow'];
export const MAGIC_WEIGHTS: Record<MagicFace, number> = { bridge: 1, tunnel: 1, wand: 1, owl: 1, floo: 1, willow: 1 };
export const DELIVERY = 2, HALT = 1, ORDER_FIRST = 10, ORDER_SECOND = 5, LOOSE_END = 1;
export const ORDER_LONG_N = 14, ORDER_TIDY_N = 8;
export const MAPGEN = { lakeCells: 3, forestCells: 3, sameColourMinDist: 5, sameColourMaxDist: 10, stationDepotMinDist: 4 } as const;
export const HUB_PORT = 5231;
