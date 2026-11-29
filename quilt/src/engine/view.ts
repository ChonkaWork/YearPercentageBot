// What a phone receives (docs/PLAN.md 5). Nothing is hidden in this game; the view only adds what the UI should not recompute.
import type { GameState, GameView, PlayerView, Seat } from '../shared/types.ts';
import { holesOf, offersOf, passGain, resultOf, scoreOf, type Content } from './engine.ts';

export function viewFor(c: Content, s: GameState, seat: Seat): GameView {
  const player = (i: Seat): PlayerView => {
    const p = s.players[i];
    return { ...p, rows: [...p.rows], placed: p.placed.map((x) => ({ ...x })), holes: holesOf(c, p), score: scoreOf(c, s, i).total };
  };
  const playing = s.phase === 'play';
  return {
    v: 1, game: s.game, phase: s.phase, you: seat, turn: s.turn, yourTurn: playing && s.turn === seat, pending: s.pending, first: s.first,
    circle: [...s.circle],
    offers: playing && s.pending === 0 ? offersOf(c, s) : [],
    passGain: playing && s.pending === 0 ? passGain(c, s) : 0,
    players: [player(0), player(1)],
    latky: [...s.latky], cat: s.cat, last: s.last ? { ...s.last } : null, again: [...s.again],
    result: s.phase === 'done' ? resultOf(c, s) : null,
  };
}
