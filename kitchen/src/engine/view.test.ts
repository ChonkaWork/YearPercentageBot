import { describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bots.ts';
import { CONTENT } from '../content/cards.ts';
import type { Seat } from '../shared/types.ts';
import { applyIntent, newGame } from './engine.ts';
import { viewFor } from './view.ts';

describe('viewFor', () => {
  it('has no seed key at any step of a full bot game, for both seats; result only in done; yourTurn matches', () => {
    for (const seed of [3, 11]) {
      let s = newGame(CONTENT, seed, { now: 0 });
      let guard = 0;
      const check = (): void => {
        for (const seat of [0, 1] as Seat[]) {
          const v = viewFor(CONTENT, s, seat);
          const raw = JSON.stringify(v);
          expect('seed' in v).toBe(false);
          expect(raw).not.toContain('"seed"');
          expect(raw).not.toContain(`"seed":${s.seed}`);
          expect(v.you).toBe(seat);
          expect(v.yourTurn).toBe(s.phase === 'play' && s.turn === seat);
          expect(v.result !== null).toBe(s.phase === 'done');
        }
      };
      check();
      while (s.phase === 'play' && guard++ < 5000) {
        const r = applyIntent(CONTENT, s, s.turn, chooseIntent(CONTENT, s, s.turn, seed === 3 ? 'greedy' : 'smart'), 0);
        if (!r.ok) throw new Error(r.error);
        s = r.state;
        check();
      }
      expect(s.phase).toBe('done');
    }
  });
});
