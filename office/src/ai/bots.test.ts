import { describe, expect, it } from 'vitest';
import { applyIntentMut, newGame } from '../engine/engine';
import { playBots } from '../engine/testkit';
import { viewFor } from '../engine/view';
import { botStep, type BotLevel } from './bots';

const LEVELS: BotLevel[] = ['intern', 'assistant', 'manager'];

describe('bots', () => {
  for (const a of LEVELS) for (const b of LEVELS) {
    it(`${a} vs ${b}: 50 seeded games, every intent accepted, every game reaches done, turns stay short`, () => {
      for (let g = 0; g < 50; g++) {
        const r = playBots(1000 + g * 37, [a, b]);
        expect(r.state.phase).toBe('done');
        expect(r.winner).not.toBeNull();
        expect(r.rounds).toBeGreaterThanOrEqual(4);
        expect(r.rounds).toBeLessThanOrEqual(14);
        expect(r.maxTurn).toBeLessThanOrEqual(150);
      }
    });
  }

  it('botStep is deterministic for a view and does not touch it', () => {
    const s = newGame(5);
    applyIntentMut(s, 0, { t: 'start', on: true });
    applyIntentMut(s, 1, { t: 'start', on: true });
    for (const level of LEVELS) {
      const v = viewFor(s, 1);
      const before = JSON.stringify(v);
      const first = botStep(v, level);
      for (let i = 0; i < 5; i++) expect(botStep(viewFor(s, 1), level)).toEqual(first);
      expect(JSON.stringify(v)).toBe(before);
    }
  });

  const winRate = (strong: BotLevel, weak: BotLevel, games: number): number => {
    let wins = 0;
    for (let g = 0; g < games; g++) {
      const seat = g % 2;                                              // both seats
      const levels: [BotLevel, BotLevel] = seat === 0 ? [strong, weak] : [weak, strong];
      const r = playBots(7 + g * 101, levels);
      if (r.winner === seat) wins++;
    }
    return wins / games;
  };
  it('the manager beats the intern in at least 80% of 200 games', () => {
    expect(winRate('manager', 'intern', 200)).toBeGreaterThanOrEqual(0.8);
  });
  it('the manager beats the assistant in at least 60% of 200 games', () => {
    expect(winRate('manager', 'assistant', 200)).toBeGreaterThanOrEqual(0.6);
  });
});
