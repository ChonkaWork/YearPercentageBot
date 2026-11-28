import type { MagicFace, TrackFace } from './types';

export const GRID = 7, ROUNDS = 7;
export const TRACK_WEIGHTS: Record<TrackFace, number> = { straight: 3, curve: 3, switch: 2, halt: 2, cross: 1, dcurve: 1 };
export const MAGIC_FACES: MagicFace[] = ['bridge', 'tunnel', 'wand', 'owl', 'floo', 'willow'];
export const MAGIC_WEIGHTS: Record<MagicFace, number> = { bridge: 1, tunnel: 1, wand: 1, owl: 1, floo: 1, willow: 1 };
export const DELIVERY = 3, HALT = 1, ORDER_FIRST = 8, ORDER_SECOND = 4, LOOSE_END = 1;
export const ORDER_LONG_N = 14, ORDER_TIDY_N = 10;
export const MAPGEN = { lakeCells: 3, forestCells: 3, sameColourMinDist: 4, sameColourMaxDist: 9, stationDepotMinDist: 2 } as const;
export const HUB_PORT = 5191;
