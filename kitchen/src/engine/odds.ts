// Dice odds and expected payouts. Used by the bots, the sim and the UI (the «шанс» line on a card).
import type { Content, Seat } from '../shared/types.ts';
import { payout, type Table } from './engine.ts';

/** Every throw of 1 or 2 dice with its chance. */
export interface Throw { dice: number[]; sum: number; p: number; double: boolean }
export const THROWS: Record<1 | 2, Throw[]> = { 1: [], 2: [] };
for (let a = 1; a <= 6; a++) {
  THROWS[1].push({ dice: [a], sum: a, p: 1 / 6, double: false });
  for (let b = 1; b <= 6; b++) THROWS[2].push({ dice: [a, b], sum: a + b, p: 1 / 36, double: a === b });
}

/** Chance that a throw of `dice` dice sums to one of `nums`. */
export function chanceOf(nums: readonly number[], dice: 1 | 2): number {
  let p = 0;
  for (const t of THROWS[dice]) if (nums.includes(t.sum)) p += t.p;
  return p;
}

/** Coin change of both seats for each sum 1..12 when `roller` throws (index = sum; 0 unused). */
export function deltasBySum(c: Content, t: Table, roller: Seat): [number, number][] {
  const out: [number, number][] = [[0, 0]];
  for (let sum = 1; sum <= 12; sum++) {
    const { coins } = payout(c, t, roller, sum);
    out.push([coins[0] - t.coins[0], coins[1] - t.coins[1]]);
  }
  return out;
}

/** Expected coin change of both seats for one throw of `dice` dice by `roller` (no second throw). */
export function expectedDelta(c: Content, t: Table, roller: Seat, dice: 1 | 2): [number, number] {
  const by = deltasBySum(c, t, roller);
  const e: [number, number] = [0, 0];
  for (const th of THROWS[dice]) { e[0] += th.p * by[th.sum][0]; e[1] += th.p * by[th.sum][1]; }
  return e;
}
