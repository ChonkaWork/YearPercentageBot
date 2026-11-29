import { describe, expect, it } from 'vitest';
import { MAGIC_WEIGHTS, TRACK_WEIGHTS } from './constants';
import { hash32, mulberry32, pickWeighted, shuffle } from './rng';

describe('mulberry32', () => {
  it('is deterministic with fixed first values', () => {
    const a = mulberry32(12345);
    expect([a(), a(), a()]).toEqual(FIRST_12345);
    const b = mulberry32(12345);
    expect([b(), b(), b()]).toEqual(FIRST_12345);
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });
  it('stays in [0, 1)', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 10000; i++) {
      const v = r();
      expect(v >= 0 && v < 1).toBe(true);
    }
  });
});

describe('hash32', () => {
  it('is deterministic and order sensitive', () => {
    expect(hash32(1, 2, 3)).toBe(hash32(1, 2, 3));
    expect(hash32(1, 2)).not.toBe(hash32(2, 1));
    expect(hash32(5)).not.toBe(hash32(5, 0));
    expect(hash32(2026, 7)).toBe(HASH_2026_7);
  });
  it('returns unsigned 32-bit integers', () => {
    for (let i = 0; i < 1000; i++) {
      const h = hash32(i, -i);
      expect(Number.isInteger(h) && h >= 0 && h < 2 ** 32).toBe(true);
    }
  });
});

describe('pickWeighted', () => {
  function shares<K extends string>(weights: Record<K, number>): Record<K, number> {
    const rng = mulberry32(hash32(99, 1));
    const n = 120000;
    const counts = {} as Record<K, number>;
    for (const k of Object.keys(weights) as K[]) counts[k] = 0;
    for (let i = 0; i < n; i++) counts[pickWeighted(rng, weights)]++;
    for (const k of Object.keys(weights) as K[]) counts[k] /= n;
    return counts;
  }
  it('matches the track die weights within 1%', () => {
    const total = Object.values(TRACK_WEIGHTS).reduce((a, b) => a + b, 0);
    const s = shares(TRACK_WEIGHTS);
    for (const k of Object.keys(TRACK_WEIGHTS) as (keyof typeof TRACK_WEIGHTS)[]) {
      expect(Math.abs(s[k] - TRACK_WEIGHTS[k] / total)).toBeLessThan(0.01);
    }
  });
  it('matches the magic die weights within 1%', () => {
    const s = shares(MAGIC_WEIGHTS);
    for (const k of Object.keys(MAGIC_WEIGHTS) as (keyof typeof MAGIC_WEIGHTS)[]) {
      expect(Math.abs(s[k] - 1 / 6)).toBeLessThan(0.01);
    }
  });
});

describe('shuffle', () => {
  it('returns a permutation, does not mutate, and is deterministic', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const copy = input.slice();
    const out = shuffle(mulberry32(3), input);
    expect(input).toEqual(copy);
    expect(out.slice().sort((x, y) => x - y)).toEqual(copy);
    expect(shuffle(mulberry32(3), input)).toEqual(out);
  });
});

const FIRST_12345: number[] = [0.9797282677609473, 0.3067522644996643, 0.484205421525985];
const HASH_2026_7 = 2156666438;
