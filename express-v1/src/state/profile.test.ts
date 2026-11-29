import { describe, expect, it } from 'vitest';
import { defaultProfile, PROFILE_MAX_COUNT, PROFILE_MAX_SEED, recordGame, sanitizeProfile } from './profile';

describe('profile', () => {
  it('defaults are all zero', () => {
    expect(defaultProfile()).toEqual({ games: 0, wins: 0, best: 0, lastSeed: 0 });
  });

  it('sanitises counts and the seed', () => {
    expect(sanitizeProfile({ games: 3, wins: 2, best: 41, lastSeed: 123 })).toEqual({ games: 3, wins: 2, best: 41, lastSeed: 123 });
    expect(sanitizeProfile({ games: -4, wins: 2.9, best: 1e20, lastSeed: 1e12 })).toEqual({
      games: 0,
      wins: 2,
      best: PROFILE_MAX_COUNT,
      lastSeed: PROFILE_MAX_SEED,
    });
    expect(sanitizeProfile({ games: 'many', wins: null, best: NaN, lastSeed: [] })).toEqual(defaultProfile());
  });

  it('non-objects give the defaults and unknown fields are dropped', () => {
    expect(sanitizeProfile(null)).toEqual(defaultProfile());
    expect(sanitizeProfile('x')).toEqual(defaultProfile());
    expect(sanitizeProfile({ games: 1, nickname: 'x' })).not.toHaveProperty('nickname');
  });

  it('recordGame counts games and wins, keeps the best score and the last seed', () => {
    let p = defaultProfile();
    p = recordGame(p, { won: true, score: 31, seed: 900 });
    expect(p).toEqual({ games: 1, wins: 1, best: 31, lastSeed: 900 });
    p = recordGame(p, { won: false, score: 12, seed: 5 });
    expect(p).toEqual({ games: 2, wins: 1, best: 31, lastSeed: 5 });
    p = recordGame(p, { won: true, score: 40, seed: 77 });
    expect(p).toEqual({ games: 3, wins: 2, best: 40, lastSeed: 77 });
  });

  it('recordGame is pure and sanitises its input', () => {
    const before = defaultProfile();
    const after = recordGame(before, { won: false, score: -5, seed: 2.7 });
    expect(before).toEqual(defaultProfile());
    expect(after).toEqual({ games: 1, wins: 0, best: 0, lastSeed: 2 });
  });
});
