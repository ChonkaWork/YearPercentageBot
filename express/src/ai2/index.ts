// Bots of «Нічний рейс» (PLAN-V2 5.1, 5.2). V0 stub: V4 replaces it. Imports `shared`, `engine2`, `content2` only.
import type { Seat } from '../shared/types';
import type { Game2State, Intent2 } from '../shared/types2';

export type BotLevel2 = 'random' | 'greedy' | 'strong';

/** Evaluation weights (PLAN-V2 5.1). Start values are in V4's `weights.ts`. */
export interface Weights2 {
  future: number; piecesPerRound: number; transferCost: number; line: number; lineOpen: number; ribbon: number;
  castle: number; castleReach: number; quest: number; specialHold: number; mobility: number; noise: number;
  specialMin: number; loose: number[];
}

/** All intents for the current phase: actions then 'done' in 'place'; ['ready'] in 'sealed'; [] in 'over'. */
export function botRound2(_g: Game2State, _seat: Seat, _level: BotLevel2, _w?: Weights2, _beam?: number): Intent2[] {
  throw new Error('not implemented: botRound2');
}
