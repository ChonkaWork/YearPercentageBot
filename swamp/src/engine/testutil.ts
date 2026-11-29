// Helpers shared by the engine, bot and session tests.
import { chooseMove } from '../ai/bots';
import { rng } from '../shared/rng';
import type { BotKind, GameState, Seat } from '../shared/types';
import { applyIntent, newGame, turnOf } from './engine';
import { sightOf } from './sight';
import { viewFor } from './view';

/** Starts a game: both seats ready. */
export function started(seed: number, opts: { first?: Seat; bonuses?: boolean; now?: number } = {}): GameState {
  let s = newGame({ seed, first: opts.first, options: { bonuses: opts.bonuses ?? true } });
  for (const seat of [0, 1] as Seat[]) {
    const r = applyIntent(s, seat, { t: 'ready', on: true }, opts.now ?? 1000);
    if (!r.ok) throw new Error(r.error);
    s = r.state;
  }
  return s;
}

/** Plays one bot move for the seat on turn; throws when the engine refuses it. */
export function botStep(s: GameState, kinds: [BotKind, BotKind], now: number): GameState {
  const seat = turnOf(s);
  if (seat === null) throw new Error('nobody is on turn');
  const move = chooseMove(kinds[seat], sightOf(viewFor(s, seat), seat), rng(s.seed + s.seq));
  const r = applyIntent(s, seat, move, now);
  if (!r.ok) throw new Error(`engine refused a bot move: ${r.error} ${JSON.stringify(move)}`);
  return r.state;
}

export function playOut(s: GameState, kinds: [BotKind, BotKind], now = 5000): GameState {
  let t = now;
  while (s.phase === 'play') { s = botStep(s, kinds, t); t += 1000; }
  return s;
}
