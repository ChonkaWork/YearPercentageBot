import { describe, expect, it } from 'vitest';
import { tileOf } from '../content/tiles';
import { RULES } from '../shared/constants';
import { botStep, started } from './testutil';
import { newGame, turnOf } from './engine';
import { gridOf, scoreGrid } from './land';
import { viewFor } from './view';

describe('viewFor', () => {
  it('never carries the deck or the seed, and matches counts and scores through a whole game', () => {
    for (const seat of [0, 1] as const) {
      let s = started(42);
      for (;;) {
        const v = viewFor(s, seat);
        const json = JSON.stringify(v);
        expect(Object.keys(v)).not.toContain('deck');
        expect(Object.keys(v)).not.toContain('seed');
        expect(json).not.toContain('"deck"');
        expect(json).not.toContain('"seed"');
        expect(v.deckLeft).toBe(s.deck.length);
        expect(v.seat).toBe(seat);
        expect(v.rules).toEqual(RULES);
        expect(v.turn).toBe(turnOf(s));
        expect(v.scores).toEqual([scoreGrid(gridOf(s.lands[0], tileOf)), scoreGrid(gridOf(s.lands[1], tileOf))]);
        expect(v.result === null).toBe(s.phase !== 'done');
        if (s.phase !== 'play') break;
        s = botStep(s, ['crone', 'toad'], 4000);
      }
    }
  });
  it('shows the setup view, with the next row public', () => {
    const s = newGame({ seed: 8 });
    const v = viewFor(s, 1);
    expect(v.phase).toBe('setup');
    expect(v.turn).toBeNull();
    expect(v.nextRow).toEqual(s.nextRow);
    expect(v.deckLeft).toBe(24);
  });
  it('does not alias the state', () => {
    const s = started(3);
    const v = viewFor(s, 0);
    v.row[0].by = 1;
    v.lands[0].push({ tile: 't01', x: 1, y: 0, dir: 0, round: 1 });
    expect(s.row[0].by).toBeNull();
    expect(s.lands[0]).toHaveLength(0);
  });
});
