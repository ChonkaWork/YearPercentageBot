import { describe, expect, it } from 'vitest';
import { TUNING } from '../engine/tuning';
import { howToCards, orderRewardText, plural } from './uk';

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

  it('plural forms', () => {
    expect([1, 2, 5, 11, 21, 22].map((n) => plural(n, 'бал', 'бали', 'балів'))).toEqual(['бал', 'бали', 'балів', 'балів', 'бал', 'бали']);
  });
});
