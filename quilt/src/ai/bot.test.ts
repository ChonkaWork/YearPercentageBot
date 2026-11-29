import { describe, expect, it } from 'vitest';
import { applyIntent, CONTENT, newGame, resultOf } from '../engine/engine';
import type { BotLevel, GameState, Seat } from '../shared/types';
import { chooseIntent } from './bot';

/** Plays a whole game with the given levels; every move must be accepted by the engine. */
function play(seed: number, levels: [BotLevel, BotLevel], params: { depth?: number } = {}): GameState {
  let s = newGame(CONTENT, seed, { now: 0 });
  for (let i = 0; i < 400 && s.phase === 'play'; i++) {
    const seat: Seat = s.turn;
    const intent = chooseIntent(CONTENT, s, seat, levels[seat], params);
    const r = applyIntent(CONTENT, s, seat, intent, i);
    expect(r.ok, `move ${i} of seed ${seed}: ${JSON.stringify(intent)}`).toBe(true);
    if (!r.ok) break;
    s = r.state;
  }
  expect(s.phase).toBe('done');
  return s;
}

describe('bots', () => {
  it('greedy returns only legal intents along 50 seeded games', () => {
    for (let seed = 1; seed <= 50; seed++) play(seed, ['greedy', 'greedy']);
  });
  it('strong returns only legal intents along 50 seeded games (depth 2)', () => {
    for (let seed = 1; seed <= 50; seed++) play(seed, ['strong', 'strong'], { depth: 2 });
  });
  it('is deterministic', () => {
    const a = play(7, ['strong', 'greedy'], { depth: 2 });
    const b = play(7, ['strong', 'greedy'], { depth: 2 });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
  it('strong beats greedy in at least 60 of 100 seeded games at depth 2', () => {
    let wins = 0;
    for (let i = 0; i < 100; i++) {
      const strongSeat = (i % 2) as Seat;
      const levels: [BotLevel, BotLevel] = strongSeat === 0 ? ['strong', 'greedy'] : ['greedy', 'strong'];
      const s = play(1000 + i, levels, { depth: 2 });
      if (resultOf(CONTENT, s).winner === strongSeat) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(60);
  });
});

