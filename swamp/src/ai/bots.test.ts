import { describe, expect, it } from 'vitest';
import { resultOf } from '../engine/result';
import { playOut, started } from '../engine/testutil';
import type { BotKind, Seat } from '../shared/types';

const GAMES = 200;

describe('bots against the engine', () => {
  it('only return moves the engine accepts, in every pairing, and every game reaches done', () => {
    const pairs: [BotKind, BotKind][] = [['toad', 'toad'], ['crone', 'crone'], ['crone', 'toad'], ['toad', 'crone']];
    for (const kinds of pairs) {
      for (let i = 0; i < GAMES / 4; i++) {
        const done = playOut(started(1000 + i, { first: (i & 1) as Seat, bonuses: i % 5 !== 0 }), kinds);   // botStep throws on a refused move
        expect(done.phase).toBe('done');
        expect(resultOf(done).totals[0]).toBeGreaterThan(0);
      }
    }
  });

  it(`the crone beats the toad in at least 60% of ${GAMES} games (a draw counts half)`, () => {
    let wins = 0;
    for (let i = 0; i < GAMES; i++) {
      const croneSeat: Seat = (i & 1) as Seat;
      const kinds: [BotKind, BotKind] = croneSeat === 0 ? ['crone', 'toad'] : ['toad', 'crone'];
      const done = playOut(started(5000 + i * 7919, { first: ((i >> 1) & 1) as Seat }), kinds);
      const w = resultOf(done).winner;
      wins += w === null ? 0.5 : w === croneSeat ? 1 : 0;
    }
    expect(wins / GAMES).toBeGreaterThanOrEqual(0.6);
  });
});
