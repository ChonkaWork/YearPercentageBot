import { describe, expect, it } from 'vitest';
import { RULES as R } from '../content/cards.ts';
import { applyIntent, legalIntents, newGame, resultOf } from '../engine/engine.ts';
import { scene } from '../engine/testkit.ts';
import { viewFor } from '../engine/view.ts';
import { rng } from '../shared/rng.ts';
import type { BotLevel, GameState, Seat } from '../shared/types.ts';
import { chooseIntent, randomIntent } from './bot.ts';

type Kind = BotLevel | 'random';

function play(seed: number, kinds: [Kind, Kind], first?: Seat): GameState {
  let s = newGame(R, seed, { first });
  const rnd = rng(seed);
  let guard = 0;
  while (s.phase === 'play') {
    if (++guard > 400) throw new Error('endless');
    const seat = s.turn;
    const view = viewFor(R, s, seat);
    const kind = kinds[seat];
    const intent = kind === 'random' ? randomIntent(R, view, rnd) : chooseIntent(R, view, kind);
    expect(legalIntents(R, s, seat)).toContainEqual(intent);
    const r = applyIntent(R, s, seat, intent, 0);
    if (!r.ok) throw new Error(`${kind}: ${r.error}`);
    s = r.state;
  }
  return s;
}

describe('bots', () => {
  it('make only legal moves and finish their games', () => {
    for (let seed = 1; seed <= 60; seed++) {
      play(seed, ['greedy', 'strong']);
      play(seed, ['strong', 'random']);
      play(seed, ['strong', 'strong']);
    }
  });
  it('are deterministic and decide the same from a view and from its JSON copy', () => {
    let s = newGame(R, 5);
    while (s.phase === 'play') {
      const view = viewFor(R, s, s.turn);
      for (const level of ['greedy', 'strong'] as BotLevel[]) {
        const a = chooseIntent(R, view, level);
        expect(chooseIntent(R, view, level)).toEqual(a);
        expect(chooseIntent(R, JSON.parse(JSON.stringify(view)), level)).toEqual(a);
      }
      const r = applyIntent(R, s, s.turn, chooseIntent(R, view, 'strong'), 0);
      if (!r.ok) throw new Error(r.error);
      s = r.state;
    }
  });
  it('cannot tell two games apart that differ only in the hidden order of the deck and of the jobs', () => {
    for (let seed = 1; seed <= 10; seed++) {
      let s = newGame(R, seed);
      while (s.phase === 'play') {
        const twin: GameState = { ...s, seed: 0, rs: 0, deck: s.deck.slice().sort(), pile: s.pile.slice().sort() };
        for (const level of ['greedy', 'strong'] as BotLevel[]) expect(chooseIntent(R, viewFor(R, twin, s.turn), level)).toEqual(chooseIntent(R, viewFor(R, s, s.turn), level));
        const r = applyIntent(R, s, s.turn, chooseIntent(R, viewFor(R, s, s.turn), 'strong'), 0);
        if (!r.ok) throw new Error(r.error);
        s = r.state;
      }
    }
  });
  it('strong beats greedy, greedy beats random', () => {
    let strong = 0; let greedy = 0;
    const n = 60;
    for (let seed = 1; seed <= n; seed++) {
      const a = resultOf(R, play(seed, seed % 2 ? ['strong', 'greedy'] : ['greedy', 'strong'], (seed % 4 < 2 ? 0 : 1)));
      if (a.winner === (seed % 2 ? 0 : 1)) strong += 1;
      if (resultOf(R, play(seed, ['greedy', 'random'])).winner === 0) greedy += 1;
    }
    expect(strong).toBeGreaterThanOrEqual(50);
    expect(greedy).toBeGreaterThanOrEqual(46);
  });
  it('take the job that wins the game with the last move', () => {
    const s = scene({ row: ['p50', 'p15', 'p16'], mine: ['p28', 'p29'], theirs: ['p01'], tasks: ['t03', 't16', 't15'], done: [['t02'], ['t06']], deckLeft: 0, turn: 0, opener: 1 });
    for (const level of ['greedy', 'strong'] as BotLevel[]) expect(chooseIntent(R, viewFor(R, s, 0), level)).toEqual({ t: 'call', role: 'r5', task: 't03' });
  });
  it('strong takes the boat people the opponent needs for «ten points»; greedy takes the bigger group', () => {
    // The opponent holds the three weavers of t16 and will call three boat people. Two cooks would be more useful to nobody.
    const s = scene({ row: ['p01', 'p02', 'p28', 'p29', 'p30'], mine: ['p31'], theirs: ['p15', 'p16', 'p17', 'p03'], tasks: ['t16', 't09', 't04'], flipsLeft: 0 });
    expect(chooseIntent(R, viewFor(R, s, 0), 'greedy')).toEqual({ t: 'call', role: 'r3', task: null });
    expect(chooseIntent(R, viewFor(R, s, 0), 'strong')).toEqual({ t: 'call', role: 'r1', task: null });
  });
  it('refuse to move out of turn', () => {
    const s = newGame(R, 1);
    expect(() => chooseIntent(R, viewFor(R, s, s.turn === 0 ? 1 : 0), 'strong')).toThrow();
  });
});
