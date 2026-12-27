// Whole bot games for the tests of this folder: every state with the intent that was applied to it.
import { chooseIntent } from '../ai/bot';
import { RULES } from '../content/cards';
import { applyIntent, newGame } from '../engine/engine';
import { viewFor } from '../engine/view';
import type { GameState, Intent, Seat } from '../shared/types';

export interface Move { before: GameState; seat: Seat; intent: Intent; after: GameState }

export function playGame(seed: number): Move[] {
  let s = newGame(RULES, seed, { now: 0 });
  const moves: Move[] = [];
  while (s.phase === 'play' && moves.length < 400) {
    const seat = s.turn;
    const intent = chooseIntent(RULES, viewFor(RULES, s, seat), seed % 3 === 0 ? 'strong' : 'greedy');
    const r = applyIntent(RULES, s, seat, intent, 0);
    if (!r.ok) throw new Error(r.error);
    moves.push({ before: s, seat, intent, after: r.state });
    s = r.state;
  }
  return moves;
}

export const SEEDS = Array.from({ length: 30 }, (_, i) => i + 1);
