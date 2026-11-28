import { hash32 } from '../shared/rng';
import type { MapPair } from '../shared/types';
import pairs from './mapPairs.json';

export const MAP_PAIRS: MapPair[] = pairs as MapPair[];

/** A rematch (gameIndex + 1) replays the same pair with swapped maps; two games later the next pair comes up. */
export function pairForGame(seed: number, gameIndex: number): { pair: MapPair; swap: boolean } {
  const idx = (hash32(seed) + Math.floor(gameIndex / 2)) % MAP_PAIRS.length;
  return { pair: MAP_PAIRS[idx], swap: gameIndex % 2 === 1 };
}
