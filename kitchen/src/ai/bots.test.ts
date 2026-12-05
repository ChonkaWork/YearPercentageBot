import { describe, expect, it } from 'vitest';
import { chooseIntent } from './bots';
import { applyIntent, CONTENT, newGame } from '../engine/engine';
import { viewFor } from '../engine/view';
import type { BotLevel, GameState, Seat } from '../shared/types';

/** Plays one game; `levels[seat]` decides each seat. Returns the final state; throws on an illegal intent. */
function play(seed: number, levels: [BotLevel, BotLevel], first?: Seat): GameState {
  let s = newGame(CONTENT, seed, { first, now: 1 });
  for (let guard = 0; guard < 2000 && s.phase === 'play'; guard++) {
    const seat = s.turn;
    const intent = chooseIntent(CONTENT, s, seat, levels[seat]);
    const r = applyIntent(CONTENT, s, seat, intent, 1);
    if (!r.ok) throw new Error(`illegal ${JSON.stringify(intent)} (${r.error}) at seq ${s.seq}, seed ${seed}`);
    s = r.state;
  }
  expect(s.phase).toBe('done');
  return s;
}

describe('bots', () => {
  it('only legal intents, both levels, 100 seeded games', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const lv: [BotLevel, BotLevel] = seed % 2 ? ['greedy', 'smart'] : ['smart', 'greedy'];
      play(seed, lv);
    }
  });

  it('are deterministic, and the same on a state and on its view', () => {
    let s = newGame(CONTENT, 9, { now: 1 });
    for (let i = 0; i < 40 && s.phase === 'play'; i++) {
      for (const level of ['greedy', 'smart'] as const) {
        const a = chooseIntent(CONTENT, s, s.turn, level);
        expect(chooseIntent(CONTENT, s, s.turn, level)).toEqual(a);
        expect(chooseIntent(CONTENT, viewFor(CONTENT, s, s.turn), s.turn, level)).toEqual(a);
      }
      const r = applyIntent(CONTENT, s, s.turn, chooseIntent(CONTENT, s, s.turn, 'smart'), 1);
      if (!r.ok) throw new Error(r.error);
      s = r.state;
    }
  });

  it('smart beats greedy in at least 105 of 200 seeded games (seats and the first turn alternate)', () => {
    let smartWins = 0;
    for (let g = 0; g < 200; g++) {
      const smartSeat: Seat = g % 2 === 0 ? 0 : 1;
      const first: Seat = (g >> 1) % 2 === 0 ? 0 : 1;
      const levels: [BotLevel, BotLevel] = smartSeat === 0 ? ['smart', 'greedy'] : ['greedy', 'smart'];
      const s = play(1000 + g, levels, first);
      if (s.winner === smartSeat) smartWins++;
    }
    expect(smartWins).toBeGreaterThanOrEqual(105);
  });
});
