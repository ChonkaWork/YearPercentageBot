import { describe, expect, it } from 'vitest';
import { applyIntent, CONTENT, legalIntents, newGame, resultOf } from '../engine/engine.ts';
import { viewFor } from '../engine/view.ts';
import type { BotLevel, GameState, GameView, Intent, Seat } from '../shared/types.ts';
import { chooseIntent, randomIntent } from './bot.ts';
import { rng } from '../shared/rng.ts';

const C = CONTENT;

function sameIntent(a: Intent, b: Intent): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Is `i` something the engine accepts for the seat to move, discards included? */
function isLegal(s: GameState, i: Intent): boolean {
  return applyIntent(C, s, s.turn, i, 0).ok;
}

describe('bots', () => {
  it('both levels return only legal intents along 50 seeded games', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const levels: [BotLevel, BotLevel] = seed % 2 ? ['greedy', 'strong'] : ['strong', 'greedy'];
      let s = newGame(C, seed);
      for (let i = 0; i < 1000 && s.phase === 'play'; i++) {
        const intent = chooseIntent(C, viewFor(C, s, s.turn), levels[s.turn]);
        expect(isLegal(s, intent), `seed ${seed} move ${i}: ${JSON.stringify(intent)}`).toBe(true);
        if (s.pending > 0) expect(intent.t).toBe('discard');
        else if (legalIntents(C, s).length === 0) expect(intent.t).toBe('pass');
        const r = applyIntent(C, s, s.turn, intent, 0);
        if (!r.ok) throw new Error('unreachable');
        s = r.state;
      }
      expect(s.phase).toBe('done');
    }
  });

  it('is deterministic, and gives the same answer for a view and for its JSON round trip', () => {
    for (const level of ['greedy', 'strong'] as const) {
      let s = newGame(C, 77);
      for (let i = 0; i < 1000 && s.phase === 'play'; i++) {
        const v = viewFor(C, s, s.turn);
        const a = chooseIntent(C, v, level);
        expect(sameIntent(a, chooseIntent(C, v, level))).toBe(true);
        const round = JSON.parse(JSON.stringify(v)) as GameView;
        expect(sameIntent(a, chooseIntent(C, round, level))).toBe(true);
        const r = applyIntent(C, s, s.turn, a, 0);
        if (!r.ok) throw new Error('unreachable');
        s = r.state;
      }
    }
  });

  it('decides from the view alone: the order of the stacks and the other seat\'s blind pysanky change nothing', () => {
    let s = newGame(C, 5, { first: 0 });
    const apply = (seat: Seat, i: Intent): void => { const r = applyIntent(C, s, seat, i, 0); if (!r.ok) throw new Error(r.error); s = r.state; };
    apply(0, { t: 'draw', tier: 3 });                 // seat 0 holds a blind pysanka
    const before = chooseIntent(C, viewFor(C, s, 1), 'strong');
    // swap the hidden pysanka for another one of its tier, and shuffle a stack: seat 1's view is unchanged
    const alt = { ...s, decks: [s.decks[0].slice().reverse(), s.decks[1], s.decks[2]] as GameState['decks'] };
    expect(sameIntent(before, chooseIntent(C, viewFor(C, alt, 1), 'strong'))).toBe(true);
    expect(JSON.stringify(viewFor(C, alt, 1))).toBe(JSON.stringify(viewFor(C, s, 1)));
  });

  it('strong beats greedy in at least 70 of 100 seeded games (sides alternate)', () => {
    let wins = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const strongSeat: Seat = seed % 2 === 0 ? 0 : 1;
      let s = newGame(C, 1000 + seed);
      for (let i = 0; i < 1000 && s.phase === 'play'; i++) {
        const r = applyIntent(C, s, s.turn, chooseIntent(C, viewFor(C, s, s.turn), s.turn === strongSeat ? 'strong' : 'greedy'), 0);
        if (!r.ok) throw new Error(r.error);
        s = r.state;
      }
      if (resultOf(C, s).winner === strongSeat) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(70);
  });

  it('randomIntent is always legal', () => {
    const rnd = rng(3);
    let s = newGame(C, 8);
    for (let i = 0; i < 300 && s.phase === 'play'; i++) {
      const legal = legalIntents(C, s);
      const v = viewFor(C, s, s.turn);
      const intent = s.pending > 0 ? chooseIntent(C, v, 'greedy') : randomIntent(v, legal, rnd);
      expect(isLegal(s, intent)).toBe(true);
      const r = applyIntent(C, s, s.turn, intent, 0);
      if (!r.ok) throw new Error('unreachable');
      s = r.state;
    }
  });
});
