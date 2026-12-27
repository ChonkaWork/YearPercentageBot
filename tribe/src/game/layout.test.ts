import { describe, expect, it } from 'vitest';
import { FIXED, layoutFor, ZONE } from './layout';

const total = (W: number, H: number): number => { const L = layoutFor(W, H); return FIXED + L.hintH + 2 * L.cardH; };

describe('layout', () => {
  it('the sizes of PLAN 4.3', () => {
    expect(layoutFor(360, 560)).toMatchObject({ hintH: 20, cardH: 116, cardW: 83 });
    expect(layoutFor(360, 600)).toMatchObject({ hintH: 36, cardH: 128, cardW: 83 });
    expect(layoutFor(360, 640)).toMatchObject({ hintH: 36, cardH: 148, cardW: 83, jobW: 112, jobH: 62, cellW: 64 });
    expect(layoutFor(412, 839)).toMatchObject({ hintH: 36, cardH: 150, cardW: 96 });
  });
  it('everything fits the height and the width', () => {
    for (const [W, H] of [[360, 560], [360, 600], [360, 640], [412, 839], [430, 932]]) {
      expect(total(W, H)).toBeLessThanOrEqual(H);
      const L = layoutFor(W, H);
      expect(4 * L.cardW + 3 * ZONE.gap + 16).toBeLessThanOrEqual(W);
      expect(3 * L.jobW + 2 * ZONE.gap + 16).toBeLessThanOrEqual(W);
      expect(5 * L.cellW + 4 * ZONE.gap + 16).toBeLessThanOrEqual(W);
      expect(L.cellW).toBeGreaterThanOrEqual(44);
    }
  });
  it('a wide window keeps the column of a phone', () => { expect(layoutFor(1280, 800).W).toBe(430); });
});
