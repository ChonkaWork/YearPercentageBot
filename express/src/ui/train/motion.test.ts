import { describe, expect, it } from 'vitest';
import { buildPath, pointAt } from '../../engine/path';
import type { TrainPath } from '../../engine/path';
import { routeBetween } from '../../engine/routes';
import { H, T, boardOf, mapOf } from '../../engine/testkit';
import {
  EASE_UNITS, MIN_FRAC, STOP_DIP, cruiseSpeed, pathData, pointInto, preparePath, runWindow, speedAt, travelTime,
  windowProfile, type PointOut,
} from './motion';

const mk = (length: number, stops: number[] = []): TrainPath => ({
  segs: [], length, stops: stops.map((at) => ({ at, cell: 0 })),
});

describe('speedAt', () => {
  const p = mk(1000);
  const c = 300;
  it('eases in over the first 120 units and out over the last 120', () => {
    expect(speedAt(0, p, c)).toBeCloseTo(c * MIN_FRAC, 6);
    expect(speedAt(EASE_UNITS, p, c)).toBeCloseTo(c, 6);
    expect(speedAt(500, p, c)).toBeCloseTo(c, 6);
    expect(speedAt(1000 - EASE_UNITS, p, c)).toBeCloseTo(c, 6);
    expect(speedAt(1000, p, c)).toBeCloseTo(c * MIN_FRAC, 6);
    for (let d = 0; d < EASE_UNITS; d += 10) expect(speedAt(d + 10, p, c)).toBeGreaterThanOrEqual(speedAt(d, p, c));
    for (let d = 880; d < 1000; d += 10) expect(speedAt(d + 10, p, c)).toBeLessThanOrEqual(speedAt(d, p, c));
  });
  it('dips to 40% at an intermediate stop, not at the ends', () => {
    const q = mk(1000, [0, 500, 1000]);
    expect(speedAt(500, q, c)).toBeCloseTo(c * STOP_DIP, 6);
    expect(speedAt(430, q, c)).toBeGreaterThan(speedAt(480, q, c));
    expect(speedAt(120, q, c)).toBeCloseTo(c, 6);
  });
  it('is never zero between the ends, whatever the stops', () => {
    const q = mk(300, [100, 110, 200]);
    for (let d = 0; d <= 300; d += 1) expect(speedAt(d, q, 200)).toBeGreaterThan(0);
  });
  it('a run lasts 2.2-5.5 s for lengths 150-2500', () => {
    for (const L of [150, 200, 300, 500, 800, 1200, 1700, 2100, 2500]) {
      for (const stops of [[], [L / 2], [L * 0.3, L * 0.7]]) {
        const q = mk(L, stops);
        const t = travelTime(q, cruiseSpeed(L, q.stops));
        expect(t, `L=${L} stops=${stops.length}`).toBeGreaterThanOrEqual(2.2);
        expect(t, `L=${L} stops=${stops.length}`).toBeLessThanOrEqual(5.5);
      }
    }
  });
});

describe('path helpers', () => {
  const map = mapOf({ 21: 'D', 25: 'r', 3: 'r', 28: 'g', 14: 'g', 40: 'b', 41: 'b', 6: 'y', 48: 'y' });
  const board = boardOf([H(22), ['curve', 23, 1], ['curve', 30, 3], H(29, 'tunnelS'), H(28)]);
  const steps = routeBetween(map, boardOf([H(22), H(23), H(24)]), T(21), T(25))!;
  const path = buildPath(map, boardOf([H(22), H(23), H(24)]), steps);

  it('pointInto matches the engine pointAt everywhere', () => {
    const pp = preparePath(path);
    const out: PointOut = { x: 0, y: 0, angle: 0, hidden: false, cell: -1 };
    for (let d = 0; d <= path.length; d += 7.3) {
      const a = pointAt(path, d);
      pointInto(pp, d, out);
      expect(out.x).toBeCloseTo(a.x, 6);
      expect(out.y).toBeCloseTo(a.y, 6);
      expect(out.angle).toBeCloseTo(a.angle, 6);
      expect(out.hidden).toBe(a.hidden);
    }
  });
  it('the run window stops short of the stations at both ends', () => {
    const w = runWindow(path);
    expect(w.start).toBe(32);
    expect(w.end).toBe(path.length - 32);
    const prof = windowProfile(path, w);
    expect(prof.length).toBe(w.end - w.start);
  });
  it('pathData is one continuous M..L path for a straight route', () => {
    const d = pathData(path);
    expect(d.startsWith('M')).toBe(true);
    expect(d.match(/M/g)).toHaveLength(1);
    void board;
  });
});
