import { describe, expect, it } from 'vitest';
import { TUNING } from '../engine/tuning';
import { GRID, ROUNDS } from '../shared/constants';
import { fmt, howToCards, orderRewardText, plural, UK } from './uk';

describe('scoring texts follow the tuned numbers', () => {
  it('the passenger, order and final cards quote TUNING', () => {
    const t = { ...TUNING, DELIVERY: 3, HALT: 2, ORDER_FIRST: 12, ORDER_SECOND: 6, LOOSE_END: 1 };
    const cards = howToCards(t).map((c) => c.body).join('\n');
    expect(cards).toContain('3 пасажири');
    expect(cards).toContain('2 × 3 + 3 × 2 = 12');
    expect(cards).toContain('12 балів');
    expect(cards).toContain('6 балів');
    expect(orderRewardText(t)).toBe('Перший машиніст отримує 12, другий - 6. Упоралися в одному раунді - обоє по 12.');
  });

  it('the live tuning gives the engine values in the text', () => {
    const cards = howToCards();
    expect(cards[3].body).toContain(`${TUNING.DELIVERY} `);
    expect(cards[5].body).toContain(`${TUNING.ORDER_FIRST}`);
  });

  it('the round label and the first how-to card follow GRID and ROUNDS (8x8, eight rounds)', () => {
    expect(fmt(UK.roundLabel, { n: 3 })).toBe('Раунд 3 / 8');
    expect(fmt(UK.roundOf, { n: 3, total: 7 })).toBe('Раунд 3 / 7');
    expect(GRID).toBe(8);
    expect(howToCards()[0].body).toContain('Мапа 8×8 і вісім раундів');
    expect(ROUNDS).toBe(8);
  });

  it('plural forms', () => {
    expect([1, 2, 5, 11, 21, 22].map((n) => plural(n, 'бал', 'бали', 'балів'))).toEqual(['бал', 'бали', 'балів', 'балів', 'бал', 'бали']);
  });
});
