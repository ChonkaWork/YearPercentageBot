import { describe, expect, it } from 'vitest';
import { handSlots, heightOf, layoutFor, SIDE } from './layout.ts';

describe('the layout of the table (docs/PLAN.md 4.6)', () => {
  it('has the sizes the plan names', () => {
    expect(layoutFor(360, 560, false)).toMatchObject({ exH: 147, handH: 105, hintH: 30, gap: 4, colW: 112, storeW: 83, cardW: 65, figure: 69 });
    expect(layoutFor(360, 560, true)).toMatchObject({ exH: 128, handH: 92, roamH: 32, gap: 4, figure: 50 });
    expect(layoutFor(360, 640, false)).toMatchObject({ exH: 156, handH: 132, hintH: 36, gap: 8, figure: 78 });
    expect(layoutFor(360, 640, true)).toMatchObject({ exH: 156, handH: 123, gap: 5 });
  });
  it('fits every phone from 360x560 to 430x900, in both directions', () => {
    for (let H = 560; H <= 900; H += 1) for (const W of [360, 375, 390, 412, 430]) for (const roam of [false, true]) {
      const l = layoutFor(W, H, roam); const inner = W - 2 * SIDE;
      expect(heightOf(l), `${W}x${H} ${roam}`).toBeLessThanOrEqual(H);
      expect(3 * l.colW + 8).toBeLessThanOrEqual(inner);
      expect(4 * l.storeW + 12).toBeLessThanOrEqual(inner);
      expect(5 * l.cardW + 16).toBeLessThanOrEqual(inner);
      expect(l.figure).toBeGreaterThanOrEqual(50);
      expect(l.gap).toBeLessThanOrEqual(10);
    }
  });
  it('never gets smaller when the phone gets taller', () => {
    for (let H = 601; H <= 900; H++) for (const roam of [false, true]) {
      const a = layoutFor(390, H - 1, roam); const b = layoutFor(390, H, roam);
      expect(b.exH).toBeGreaterThanOrEqual(a.exH); expect(b.handH).toBeGreaterThanOrEqual(a.handH);
    }
  });
  it('stops at the width of a large phone', () => { expect(layoutFor(1280, 800, false)).toEqual(layoutFor(430, 800, false)); });
  it('lays the hand side by side up to five, and overlaps evenly inside the screen from six on', () => {
    expect(handSlots(5, 344, 65).x).toEqual([1.5, 70.5, 139.5, 208.5, 277.5]);
    for (let n = 1; n <= 12; n++) {
      const { x, step, w } = handSlots(n, 344, 65);
      expect(x).toHaveLength(n);
      expect(x[0]).toBeGreaterThanOrEqual(0);
      expect(x[n - 1] + w).toBeLessThanOrEqual(344.1);
      if (n > 5) expect(step).toBeLessThan(65); else expect([step, w]).toEqual([69, 65]);
    }
    // with seven cards only a few pixels of each are covered
    const seven = handSlots(7, 344, 65); expect(seven.w - seven.step).toBeLessThan(7);
    expect(handSlots(0, 344, 65).x).toEqual([]);
  });
});
