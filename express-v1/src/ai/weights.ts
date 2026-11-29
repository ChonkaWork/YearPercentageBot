// Bot evaluation weights (PLAN 4.1) and the search width. Tunable per PLAN 4.4.
import type { Color } from '../shared/types';

export interface Weights {
  delivery: number;
  future: number;
  piecesPerRound: number;
  halt: number;
  order: number;
  mobility: number;
  /** Cost multiplier of a loose end, indexed by round (index 0 unused). */
  loose: number[];
  /** Walking costs of `need` (PLAN 4.1: piece outside N 0, empty plain 1, empty lake/forest/willow 3). */
  pieceCost: number;
  plainCost: number;
  terrainCost: number;
  /** Per-colour multiplier of delivery value (all 1 for the standard bot). */
  colour: Record<Color, number>;
}

export const BEAM = 30;

export const DEFAULT_WEIGHTS: Weights = {
  delivery: 1,
  future: 0.7,
  piecesPerRound: 2.5,
  halt: 0.8,
  order: 0.6,
  mobility: 0.15,
  loose: [0, 1, 1, 1, 1, 1.2, 1.3, 1.3],
  pieceCost: 1,
  plainCost: 1,
  terrainCost: 3,
  colour: { r: 1, g: 1, b: 1, y: 1 },
};
