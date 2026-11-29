import { describe, expect, it } from 'vitest';
import type { RevealStep } from '../../shared/types';
import { REVEAL, finalFrame, regionEdges, revealFrame, stepStarts, totalMs } from './revealFrame';

const steps: RevealStep[] = [
  { k: 'head', seat: 0, points: 1, running: [1, 0] },
  { k: 'region', seat: 1, region: 0, points: 6, running: [1, 6] },
  { k: 'region', seat: 0, region: 1, points: 8, running: [9, 6] },
  { k: 'bonus', seat: 0, bonus: 'cosy', points: 5, running: [14, 6] },
];

describe('revealFrame', () => {
  it('is before the first step during the lead', () => {
    expect(revealFrame(steps, 0)).toMatchObject({ index: -1, running: [0, 0], finished: false });
    expect(revealFrame(steps, REVEAL.lead - 1).index).toBe(-1);
  });

  it('steps start where stepStarts says, with the durations of the plan', () => {
    const s = stepStarts(steps);
    expect(s).toEqual([500, 1200, 2300, 3400, 4300]);
    expect(revealFrame(steps, 500).index).toBe(0);
    expect(revealFrame(steps, 1199).index).toBe(0);
    expect(revealFrame(steps, 1200).index).toBe(1);
    expect(revealFrame(steps, 3400).index).toBe(3);
    expect(totalMs(steps)).toBe(4300 + REVEAL.end);
  });

  it('counts up inside a region step between 300 and 800 ms and holds after', () => {
    const at = (t: number) => revealFrame(steps, 1200 + t).running;
    expect(at(0)).toEqual([1, 0]);
    expect(at(300)).toEqual([1, 0]);
    expect(at(550)).toEqual([1, 3]);
    expect(at(800)).toEqual([1, 6]);
    expect(at(1099)).toEqual([1, 6]);
  });

  it('never goes backwards and the counters are monotonic', () => {
    let prev: [number, number] = [0, 0];
    for (let t = 0; t <= totalMs(steps) + 100; t += 17) {
      const r = revealFrame(steps, t).running;
      expect(r[0]).toBeGreaterThanOrEqual(prev[0]);
      expect(r[1]).toBeGreaterThanOrEqual(prev[1]);
      prev = r;
    }
  });

  it('after the last step: index = steps.length, the totals, the banner after the closing hold', () => {
    const a = revealFrame(steps, 4300 + 100);
    expect(a).toMatchObject({ index: 4, running: [14, 6], finished: false });
    expect(revealFrame(steps, totalMs(steps))).toMatchObject({ index: 4, running: [14, 6], finished: true });
    expect(finalFrame(steps).finished).toBe(true);
  });

  it('copes with no steps', () => {
    expect(revealFrame([], 0).index).toBe(-1);
    expect(revealFrame([], 10_000)).toMatchObject({ index: 0, finished: true, running: [0, 0] });
  });
});

describe('regionEdges', () => {
  it('a single cell has four edges, two joined cells six', () => {
    expect(regionEdges([[0, 0]])).toHaveLength(4);
    expect(regionEdges([[0, 0], [1, 0]])).toHaveLength(6);
    expect(regionEdges([[0, 0], [1, 0], [0, 1], [1, 1]])).toHaveLength(8);
  });
});
