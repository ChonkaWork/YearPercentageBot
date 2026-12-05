// What a phone gets: the state without the seed (the dice come from it), from one seat's side.
import type { Content, GameState, GameView, Seat } from '../shared/types.ts';
import { resultOf } from './engine.ts';

export function viewFor(c: Content, s: GameState, seat: Seat): GameView {
  const { seed: _seed, ...open } = s;
  return {
    ...open, you: seat, yourTurn: s.phase === 'play' && s.turn === seat,
    result: s.phase === 'done' ? resultOf(c, s) : null,
  };
}
