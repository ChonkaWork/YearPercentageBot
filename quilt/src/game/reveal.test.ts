import { describe, expect, it } from 'vitest';
import type { Cell, Result } from '../shared/types';
import { frameAt, revealScript } from './reveal';

const sc = { thread: 10, holes: 0, holePenalty: 0, cat: 0, total: 10, spiders: 0, patches: 0, passes: 0 };
const result: Result = { scores: [sc, sc], winner: 0, decidedBy: 'score', titles: [2, 2], minutes: 20 };
const cells = (n: number): Cell[] => Array.from({ length: n }, (_, i) => [i % 8, Math.floor(i / 8)] as const);

describe('revealScript', () => {
  it('has the steps in order', () => {
    const s = revealScript(result, [cells(4), cells(2)], 0);
    expect(s.steps.map((x) => x.id)).toEqual(['rooster', 'quilts', 'moth', 'cat', 'total', 'table']);
    const at = s.steps.map((x) => x.at);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(at.slice(0, 3)).toEqual([0, 1600, 2800]);
    expect(s.totalMs).toBeLessThanOrEqual(10_500);
  });
  it('bites alternate between the quilts and every hole is eaten once', () => {
    const s = revealScript(result, [cells(3), cells(3)]);
    expect(s.bites.map((b) => b.seat)).toEqual([0, 1, 0, 1, 0, 1]);
    expect(s.bites).toHaveLength(6);
  });
  it('a lopsided pair still eats everything', () => {
    const s = revealScript(result, [cells(5), cells(1)]);
    expect(s.bites.filter((b) => b.seat === 0)).toHaveLength(5);
    expect(s.bites.filter((b) => b.seat === 1)).toHaveLength(1);
  });
  it('caps the interval at 180 ms and fits 3500 ms for many holes', () => {
    const few = revealScript(result, [cells(2), cells(2)]);
    expect(few.bites[1].at - few.bites[0].at).toBe(180);
    const many = revealScript(result, [cells(30), cells(30)]);
    const span = many.bites[59].at - many.bites[0].at;
    expect(span).toBeLessThanOrEqual(3500);
    expect(many.totalMs).toBeLessThanOrEqual(10_500);
  });
  it('no holes: no bites, still a moth step', () => {
    const s = revealScript(result, [[], []]);
    expect(s.bites).toEqual([]);
    expect(s.steps.find((x) => x.id === 'cat')!.at).toBeGreaterThan(s.steps.find((x) => x.id === 'moth')!.at);
  });
  it('the cat branch is carried in the script', () => {
    expect(revealScript(result, [[], []], 1).catTo).toBe(1);
    expect(revealScript(result, [[], []], null).catTo).toBeNull();
  });
});

describe('frameAt', () => {
  const s = revealScript(result, [cells(4), cells(4)], 0);
  it('follows the clock', () => {
    expect(frameAt(s, 0).step).toBe('rooster');
    expect(frameAt(s, 1700).threadK).toBeGreaterThan(0);
    expect(frameAt(s, 1700).step).toBe('quilts');
    const mid = frameAt(s, s.bites[3].at + 1);
    expect(mid.bitten).toEqual([2, 2]);
    expect(frameAt(s, s.totalMs).step).toBe('table');
    expect(frameAt(s, s.totalMs).totals).toBe(true);
    expect(frameAt(s, 0).totals).toBe(false);
  });
});
