import { describe, expect, it } from 'vitest';
import type { Kind } from '../shared/types.ts';
import { CARDS, CONTENT, LANDMARKS, RULES } from './cards.ts';
import { CARD_TEXT, MARK_TEXT } from './uk.ts';

const sorted = (xs: string[]): string[] => xs.slice().sort();
const KINDS: Kind[] = ['supplier', 'station', 'lure', 'special'];

describe('content', () => {
  it('has 14 cards with unique ids equal to the keys of CARD_TEXT', () => {
    expect(CARDS).toHaveLength(14);
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(14);
    expect(sorted(CARDS.map((c) => c.id))).toEqual(sorted(Object.keys(CARD_TEXT)));
  });
  it('has 5 upgrades equal to the keys of MARK_TEXT, the star last and the dearest', () => {
    expect(LANDMARKS).toHaveLength(5);
    expect(sorted(LANDMARKS.map((m) => m.id))).toEqual(sorted(Object.keys(MARK_TEXT)));
    expect(LANDMARKS.at(-1)!.id).toBe('star');
    expect(LANDMARKS.at(-1)!.cost).toBe(Math.max(...LANDMARKS.map((m) => m.cost)));
  });
  it('every follow price is above 0 and below its cost', () => {
    for (const m of LANDMARKS) {
      expect(m.follow).toBeGreaterThan(0);
      expect(m.follow).toBeLessThan(m.cost);
    }
  });
  it('every card works on consecutive sums 1..12, one or two long', () => {
    for (const c of CARDS) {
      expect(c.nums.length).toBeGreaterThanOrEqual(1);
      expect(c.nums.length).toBeLessThanOrEqual(2);
      for (const n of c.nums) { expect(n).toBeGreaterThanOrEqual(1); expect(n).toBeLessThanOrEqual(12); }
      for (let i = 1; i < c.nums.length; i++) expect(c.nums[i]).toBe(c.nums[i - 1] + 1);
    }
  });
  it('within one family no number is used twice, and suppliers, stations and lures have cards on both sides of 6/7', () => {
    for (const k of KINDS) {
      const fam = CARDS.filter((c) => c.kind === k);
      const used = fam.flatMap((c) => c.nums);
      expect(new Set(used).size).toBe(used.length);
      if (k === 'special') continue;   // the specials all sit on the high sums by design (BALANCE.md)
      expect(used.some((n) => n <= 6)).toBe(true);
      expect(used.some((n) => n >= 7)).toBe(true);
    }
  });
  it('copies are even, specials have exactly 2', () => {
    for (const c of CARDS) {
      expect(c.copies % 2).toBe(0);
      if (c.kind === 'special') expect(c.copies).toBe(2);
    }
  });
  it('starting cards exist and every bankPer names a family that has cards', () => {
    for (const id of RULES.startCards) expect(CARDS.some((c) => c.id === id)).toBe(true);
    for (const c of CARDS) if (c.effect.k === 'bankPer') {
      const per = c.effect.per;
      expect(CARDS.some((x) => x.kind === per)).toBe(true);
    }
  });
  it('content id is stable for saves', () => {
    expect(CONTENT.id).toBe('kitchen-1');
  });
});
