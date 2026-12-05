import { describe, expect, it } from 'vitest';
import { CONTENT } from '../content/cards.ts';
import type { Seat } from '../shared/types.ts';
import { payout, type Table } from './engine.ts';
import { chanceOf, deltasBySum, expectedDelta, THROWS } from './odds.ts';

const C = CONTENT;

describe('odds', () => {
  it('THROWS sum to 1 for one and two dice', () => {
    for (const n of [1, 2] as const) {
      expect(THROWS[n].reduce((a, t) => a + t.p, 0)).toBeCloseTo(1, 12);
      expect(THROWS[n]).toHaveLength(n === 1 ? 6 : 36);
    }
    expect(THROWS[2].filter((t) => t.double)).toHaveLength(6);
    expect(THROWS[1].some((t) => t.double)).toBe(false);
  });
  it('chanceOf', () => {
    expect(chanceOf([7], 2)).toBeCloseTo(6 / 36, 12);
    expect(chanceOf([5, 6], 2)).toBeCloseTo(9 / 36, 12);
    expect(chanceOf([11, 12], 2)).toBeCloseTo(3 / 36, 12);
    expect(chanceOf([7], 1)).toBe(0);
    expect(chanceOf([5, 6], 1)).toBeCloseTo(2 / 6, 12);
    expect(chanceOf([1, 2, 3, 4, 5, 6], 1)).toBeCloseTo(1, 12);
  });
  const tables: [string, Table, Seat][] = [
    ['start', { coins: [2, 2], cards: [{ herbs: 1, bakery: 1 }, { herbs: 1, bakery: 1 }], marks: [[], []] }, 0],
    ['lures and special', { coins: [3, 9], cards: [{ herbs: 2, kiosk: 1, inspector: 1, blogger: 1 }, { sweets: 2, truck: 1, hens: 3, cheese: 1 }], marks: [['stove', 'terrace'], ['recipe']] }, 1],
    ['rich', { coins: [40, 0], cards: [{ varenyky: 2, borshch: 2, banquet: 1, apiary: 3, coffee: 2 }, { kiosk: 3, sweets: 1 }], marks: [['stove', 'terrace', 'recipe', 'table'], []] }, 0],
  ];
  for (const [name, t, roller] of tables) {
    it(`expectedDelta equals the average of payout over all throws: ${name}`, () => {
      for (const dice of [1, 2] as const) {
        const e = expectedDelta(C, t, roller, dice);
        const want: [number, number] = [0, 0];
        for (const th of THROWS[dice]) {
          const { coins } = payout(C, t, roller, th.sum);
          want[0] += th.p * (coins[0] - t.coins[0]);
          want[1] += th.p * (coins[1] - t.coins[1]);
        }
        expect(e[0]).toBeCloseTo(want[0], 10);
        expect(e[1]).toBeCloseTo(want[1], 10);
      }
      expect(deltasBySum(C, t, roller)).toHaveLength(13);
    });
  }
});
