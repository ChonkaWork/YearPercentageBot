// Hand-built positions for the tests of the composer, the board model and the debug API (not imported by the app).
import { newGame, viewFor } from '../engine/engine.ts';
import type { GameState, GameView, PowerId, Seat } from '../shared/types.ts';

export interface PositionSpec {
  board?: Record<number, number>;
  witches?: [[number, number], [number, number]];
  powers?: [PowerId | null, PowerId | null];
  charges?: [number, number];
  web?: [number, number];
  turn?: Seat;
  seed?: number;
}

/** A game in the play phase from a spec; `first` is the seat on turn. */
export function position(s: PositionSpec = {}): GameState {
  const powers = s.powers ?? [null, null];
  const g = newGame(s.seed ?? 11, { powers: powers[0] !== null || powers[1] !== null, now: 0 });
  g.phase = 'play';
  g.offer = [];
  g.turn = s.turn ?? 0;
  g.first = g.turn;
  g.witches = s.witches ?? [[12, 0], [24, 4]];
  g.powers = powers;
  g.charges = s.charges ?? [powers[0] ? 1 : 0, powers[1] ? 1 : 0];
  g.web = s.web ?? [-1, -1];
  for (const [c, l] of Object.entries(s.board ?? {})) g.board[Number(c)] = l;
  g.log = [];
  g.seq = 5;
  return g;
}

export const viewOf = (s: PositionSpec = {}, seat?: Seat): GameView => {
  const g = position(s);
  return viewFor(g, seat ?? g.turn);
};
