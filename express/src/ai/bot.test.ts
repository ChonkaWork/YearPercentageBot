import { describe, expect, it } from 'vitest';
import { applyIntent, hasLegalAction, legalWillowCells, newGame, usedDice } from '../engine';
import { MAP_PAIRS } from '../content/maps';
import { boardOf, withBoard } from '../engine/testkit';
import type { GameState, Intent, Seat } from '../shared/types';
import { botRound, evaluate, VARIANTS, VARIANT_NAMES, DEFAULT_WEIGHTS, willowPick } from './index';
import type { BotLevel } from './index';

function must(g: GameState, seat: Seat, i: Intent): GameState {
  const r = applyIntent(g, seat, i);
  if (!r.ok) throw new Error(`rejected ${JSON.stringify(i)}: ${r.error}`);
  return r.state;
}

/** Plays a whole game; `onTurn` sees every state in which a seat is about to receive its intents. */
function playGame(seed: number, a: BotLevel, b: BotLevel, onTurn?: (g: GameState, seat: Seat, intents: Intent[]) => void, sameMap = false): GameState {
  let g = newGame({ seed, pair: MAP_PAIRS[seed % MAP_PAIRS.length], swap: seed % 2 === 1, sameMap });
  const lv = [a, b];
  for (let guard = 0; guard < 100 && g.phase !== 'over'; guard++) {
    for (const seat of [0, 1] as Seat[]) {
      const intents = botRound(g, seat, lv[seat]);
      onTurn?.(g, seat, intents);
      for (const i of intents) g = must(g, seat, i);
    }
  }
  expect(g.phase).toBe('over');
  return g;
}

describe('botRound', () => {
  for (const level of ['random', 'greedy', 'strong'] as BotLevel[]) {
    it(`${level}: every intent list is accepted and no usable die is left unused (100 games)`, () => {
      let turns = 0, willows = 0;
      for (let seed = 1; seed <= 100; seed++) {
        playGame(seed, level, level, (g, seat, intents) => {
          turns++;
          if (g.phase === 'willow') { willows += intents.length; return; }
          expect(intents[intents.length - 1]).toEqual({ t: 'done' });
          let t = g;
          for (const i of intents.slice(0, -1)) t = must(t, seat, i);
          const used = usedDice(t.players[seat], t.dice);
          for (let d = 0; d < 4; d++) if (!used[d]) expect(hasLegalAction(t, seat, d as 0 | 1 | 2 | 3)).toBe(false);
        });
      }
      expect(turns).toBeGreaterThan(1000);
      expect(willows).toBeGreaterThan(0);
    }, 180_000);
  }

  it('returns nothing when the seat has nothing to do', () => {
    let g = newGame({ seed: 3, pair: MAP_PAIRS[0], swap: false });
    if (g.phase === 'willow') g = must(must(g, 0, botRound(g, 0, 'strong')[0]), 1, botRound(g, 1, 'strong')[0]);
    for (const i of botRound(g, 0, 'strong')) g = must(g, 0, i);
    expect(botRound(g, 0, 'strong')).toEqual([]);
  });

  it('is deterministic', () => {
    const g = newGame({ seed: 11, pair: MAP_PAIRS[1], swap: true });
    expect(botRound(g, 0, 'strong')).toEqual(botRound(g, 0, 'strong'));
    expect(botRound(g, 1, 'greedy')).toEqual(botRound(g, 1, 'greedy'));
  });

  it('100 strong-vs-strong games run in under 60 s', () => {
    const t = Date.now();
    for (let seed = 1; seed <= 100; seed++) playGame(seed, 'strong', 'strong');
    // wall clock is only a coarse guard: the suite runs files in parallel and the machine may be busy (8x8 boards take ~30 s alone)
    expect(Date.now() - t).toBeLessThan(60_000);
  }, 90_000);

  it('strong beats greedy at least 60% over 200 games', () => {
    let wins = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const strongSeat: Seat = seed % 2 === 0 ? 0 : 1;
      const g = playGame(seed, strongSeat === 0 ? 'strong' : 'greedy', strongSeat === 0 ? 'greedy' : 'strong');
      wins += g.winner === strongSeat ? 1 : g.winner === 'tie' ? 0.5 : 0;
    }
    expect(wins / 200).toBeGreaterThanOrEqual(0.6);
  }, 120_000);

  it('with the floo cap and the same map for both seats, strong still beats greedy at least 60% over 120 games', () => {
    let wins = 0, floos = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const strongSeat: Seat = seed % 2 === 0 ? 0 : 1;
      const g = playGame(seed, strongSeat === 0 ? 'strong' : 'greedy', strongSeat === 0 ? 'greedy' : 'strong', undefined, true);
      expect(g.maps[0]).toEqual(g.maps[1]);
      floos += g.players[0].board.floo.length > 0 ? 1 : 0;
      wins += g.winner === strongSeat ? 1 : g.winner === 'tie' ? 0.5 : 0;
    }
    expect(floos).toBeGreaterThan(0);
    expect(wins / 120).toBeGreaterThanOrEqual(0.6);
  }, 120_000);

  it('greedy beats random at least 85% over 200 games', () => {
    let wins = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const gs: Seat = seed % 2 === 0 ? 0 : 1;
      const g = playGame(seed, gs === 0 ? 'greedy' : 'random', gs === 0 ? 'random' : 'greedy');
      wins += g.winner === gs ? 1 : g.winner === 'tie' ? 0.5 : 0;
    }
    expect(wins / 200).toBeGreaterThanOrEqual(0.85);
  }, 120_000);
});

describe('willow pick', () => {
  it('picks a legal cell on the opponent map for every level, and the bot plays the willow phase', () => {
    let found = 0;
    for (let seed = 1; seed < 80 && found < 5; seed++) {
      let g = newGame({ seed, pair: MAP_PAIRS[seed % MAP_PAIRS.length], swap: false });
      if (g.phase !== 'willow') continue;
      found++;
      for (const level of ['random', 'greedy', 'strong'] as BotLevel[]) {
        for (const seat of [0, 1] as Seat[]) {
          const cell = willowPick(g, seat, level);
          expect(cell).not.toBeNull();
          expect(legalWillowCells(g, seat === 0 ? 1 : 0)).toContain(cell);
          expect(botRound(g, seat, level)).toEqual([{ t: 'willow', cell }]);
        }
      }
      g = must(g, 0, botRound(g, 0, 'strong')[0]);
      expect(botRound(g, 0, 'strong')).toEqual([]);
      g = must(g, 1, botRound(g, 1, 'strong')[0]);
      expect(g.phase).toBe('place');
    }
    expect(found).toBeGreaterThan(0);
  });
});

describe('evaluate and variants', () => {
  it('a delivering board is worth more than an empty one, and variants are distinct weight sets', () => {
    const g0 = newGame({ seed: 5, pair: MAP_PAIRS[0], swap: false });
    let g = g0;
    for (let round = 0; round < 3; round++) {
      for (const seat of [0, 1] as Seat[]) for (const i of botRound(g, seat, 'strong')) g = must(g, seat, i);
      if (g.phase === 'willow') for (const seat of [0, 1] as Seat[]) for (const i of botRound(g, seat, 'strong')) g = must(g, seat, i);
    }
    // same round, same dice: the played board against an empty one (the horizon shrinks every round, so g0 itself is no fair baseline)
    expect(evaluate(g, 0)).toBeGreaterThan(evaluate(withBoard(g, 0, boardOf([])), 0));
    expect(VARIANT_NAMES.sort()).toEqual(['haltLover', 'noDeliveries', 'noOrders', 'oneColour', 'tidyOnly']);
    expect(VARIANTS.noDeliveries.delivery).toBe(0);
    expect(VARIANTS.noOrders.order).toBe(0);
    expect(VARIANTS.haltLover.halt).toBe(3);
    expect(VARIANTS.oneColour.colour).toEqual({ r: 1, g: 0, b: 0, y: 0 });
    expect(VARIANTS.tidyOnly.loose.slice(1).every((x) => x === 1.5)).toBe(true);
    expect(DEFAULT_WEIGHTS.delivery).toBe(1);
  });
});
