import { describe, expect, it } from 'vitest';
import { RULES as R } from '../content/cards.ts';
import { rng } from '../shared/rng.ts';
import type { GameView } from '../shared/types.ts';
import { legalIntents, newGame } from './engine.ts';
import { applyEntry, entriesBetween, type Shown } from './replay.ts';
import { must } from './testkit.ts';
import { viewFor } from './view.ts';

const pick = (v: Shown): Shown => ({ row: v.row, tasks: v.tasks, camps: v.camps, deckLeft: v.deckLeft, gone: v.gone.slice().sort(), lastRound: v.lastRound });

describe('replay', () => {
  it('the log entries between two views lead exactly from one to the other, for one move or several, in 60 random games', () => {
    let plays = 0;
    for (let seed = 1; seed <= 60; seed++) {
      let s = newGame(R, seed);
      const rnd = rng(seed);
      let prev: GameView = viewFor(R, s, 0);
      while (s.phase === 'play') {
        const legal = legalIntents(R, s, s.turn);
        s = must(s, s.turn, legal[Math.floor(rnd() * legal.length)]);
        if (rnd() < 0.3 && s.phase === 'play') continue;          // this phone missed a frame
        const next = viewFor(R, s, 0);
        const es = entriesBetween(R, prev, next);
        if (!es) throw new Error('no entries');
        const before = JSON.stringify(prev);
        expect(pick(es.reduce<Shown>(applyEntry, prev))).toEqual(pick(next));
        expect(JSON.stringify(prev)).toBe(before);
        prev = next; plays += 1;
      }
    }
    expect(plays).toBeGreaterThan(1000);
  });
  it('gives up when the views do not belong together', () => {
    const s = newGame(R, 1); const v = viewFor(R, s, 0);
    expect(entriesBetween(R, null, v)).toBeNull();
    expect(entriesBetween(R, v, { ...v, game: 1 })).toBeNull();
    expect(entriesBetween(R, v, { ...v, seq: v.seq + 200 })).toBeNull();
    expect(entriesBetween(R, v, v)).toEqual([]);
  });
});
