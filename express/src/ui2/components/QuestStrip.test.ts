import { describe, expect, it } from 'vitest';
import { progressDots, questRank } from './QuestStrip';

describe('quest strip helpers', () => {
  it('first is gold, later is silver, the same round is gold for both', () => {
    expect(questRank('ring', { ring: 3 }, {}, 'mine')).toBe('first');
    expect(questRank('ring', { ring: 3 }, { ring: 2 }, 'mine')).toBe('second');
    expect(questRank('ring', { ring: 3 }, { ring: 2 }, 'theirs')).toBe('first');
    expect(questRank('ring', { ring: 3 }, { ring: 3 }, 'mine')).toBe('first');
    expect(questRank('ring', { ring: 3 }, { ring: 3 }, 'theirs')).toBe('first');
    expect(questRank('ring', {}, { ring: 1 }, 'mine')).toBeNull();
  });
  it('dots run 0 to 3 and are full only when fulfilled', () => {
    expect(progressDots(0)).toBe(0);
    expect(progressDots(0.95)).toBeLessThan(4);
    expect([0.1, 0.4, 0.7, 0.95].map(progressDots)).toEqual([0, 1, 2, 3]);
    expect(progressDots(1)).toBe(3);
  });
});
