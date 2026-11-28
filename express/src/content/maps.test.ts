import { describe, expect, it } from 'vitest';
import { hash32 } from '../shared/rng';
import { MAP_PAIRS, pairForGame } from './maps';

describe('pairForGame', () => {
  it('a rematch replays the same pair with swapped maps, two games later the next pair', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const g0 = pairForGame(seed, 0), g1 = pairForGame(seed, 1), g2 = pairForGame(seed, 2), g3 = pairForGame(seed, 3);
      expect(g0.swap).toBe(false);
      expect(g1.swap).toBe(true);
      expect(g1.pair).toBe(g0.pair);
      expect(g2.swap).toBe(false);
      expect(g3.pair).toBe(g2.pair);
      const i0 = MAP_PAIRS.indexOf(g0.pair);
      expect(i0).toBe(hash32(seed) % MAP_PAIRS.length);
      expect(MAP_PAIRS.indexOf(g2.pair)).toBe((i0 + 1) % MAP_PAIRS.length);
    }
  });
  it('different seeds spread over the pairs', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) seen.add(pairForGame(seed, 0).pair.id);
    expect(seen.size).toBe(MAP_PAIRS.length);
  });
});
