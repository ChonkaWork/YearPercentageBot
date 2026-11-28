// Ruleset ids and the unions the hub and the client shell use to carry both games (PLAN-V2 3.2).
import type { GameState, Intent, IntentError } from './types';
import type { Game2State, Intent2, IntentError2 } from './types2';

export type RulesetId = 'pax' | 'night';
export const RULESET_IDS: RulesetId[] = ['pax', 'night'];
export type AnyGame = GameState | Game2State;            // discriminated by `v`: 1 or 2
export type AnyIntent = Intent | Intent2;
export type AnyIntentError = IntentError | IntentError2;
export const rulesOf = (g: AnyGame): RulesetId => (g.v === 2 ? 'night' : 'pax');
