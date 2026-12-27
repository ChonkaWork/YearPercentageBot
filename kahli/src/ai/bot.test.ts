import { describe, expect, it } from 'vitest';
import { RULES as R } from '../content/rules.ts';
import { applyIntent, legalIntents, newGame, resultOf } from '../engine/engine.ts';
import { viewFor } from '../engine/view.ts';
import { rng } from '../shared/rng.ts';
import type { BotLevel, GameState, Seat } from '../shared/types.ts';
import { chooseIntent, randomIntent } from './bot.ts';

const FAST = { nodes: 300 };      // the tests check legality and order of strength, not the shipped budget

function seatToAct(s: GameState): Seat { return s.phase === 'draft' ? s.turn : (legalIntents(R, s, 0).length > 0 ? 0 : 1); }

function play(seed: number, levels: [BotLevel | 'random', BotLevel | 'random'], free: boolean, first?: Seat): GameState {
  let s = newGame(R, seed, { free, first });
  const rnd = rng(seed);
  let guard = 0;
  while (s.phase !== 'done') {
    if (++guard > 1000) throw new Error('endless');
    const seat = seatToAct(s);
    const view = viewFor(R, s, seat);
    const level = levels[seat];
    const intent = level === 'random' ? randomIntent(R, view, rnd) : chooseIntent(R, view, level, FAST);
    expect(legalIntents(R, s, seat)).toContainEqual(intent);
    const r = applyIntent(R, s, seat, intent, 0);
    if (!r.ok) throw new Error(`${level}: ${r.error}`);
    s = r.state;
  }
  return s;
}

describe('bots', () => {
  it('make only legal moves and finish their games on both stoves', () => {
    for (let seed = 1; seed <= 12; seed++) for (const free of [false, true]) {
      play(seed, ['greedy', 'strong'], free);
      play(seed, ['strong', 'random'], free);
    }
  });
  it('are deterministic and decide the same from a view and from its JSON copy', () => {
    let s = newGame(R, 5);
    for (let i = 0; i < 12; i++) {
      const seat = seatToAct(s);
      const view = viewFor(R, s, seat);
      for (const level of ['greedy', 'strong'] as BotLevel[]) {
        const a = chooseIntent(R, view, level, FAST);
        expect(chooseIntent(R, view, level, FAST)).toEqual(a);
        expect(chooseIntent(R, JSON.parse(JSON.stringify(view)), level, FAST)).toEqual(a);
      }
      const r = applyIntent(R, s, seat, chooseIntent(R, view, 'strong', FAST), 0);
      if (!r.ok) throw new Error(r.error);
      s = r.state;
    }
  });
  it('strong beats greedy, greedy beats random', () => {
    let strong = 0, greedy = 0;
    const n = 40;
    for (let seed = 1; seed <= n; seed++) {
      const a = resultOf(R, play(seed, seed % 2 ? ['strong', 'greedy'] : ['greedy', 'strong'], false, (seed % 4 < 2 ? 0 : 1)));
      if (a.winner === (seed % 2 ? 0 : 1)) strong += 1;
      const b = resultOf(R, play(seed, ['greedy', 'random'], seed % 2 === 0));
      if (b.winner === 0) greedy += 1;
    }
    expect(strong).toBeGreaterThanOrEqual(26);
    expect(greedy).toBeGreaterThanOrEqual(38);
  });
});
