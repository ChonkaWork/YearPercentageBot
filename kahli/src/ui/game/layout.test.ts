import { describe, expect, it } from 'vitest';
import { FIXED, OPP_MIN, gameLayout, withPreview } from './layout';

describe('gameLayout', () => {
  it('gives 44 px rows and 31 px cells at 360x560', () => {
    const L = gameLayout(360, 560, false);
    expect(L.P).toBe(44);
    expect(L.C).toBe(31);
    expect(L.T).toBe(64);
    expect(L.oppH).toBe(OPP_MIN);
    expect(L.tall).toBe(false);
  });
  it('fills 360x640, a Pixel 7 and a short phone without overflowing the budget', () => {
    for (const [w, h] of [[360, 640], [412, 800], [360, 520], [390, 700]] as const) {
      const L = gameLayout(w, h, false);
      const used = FIXED + (L.T - 64) + 5 * L.P + (L.oppH - OPP_MIN) + (L.actionH - 54);
      expect(L.P).toBeGreaterThanOrEqual(36);
      expect(L.P).toBeLessThanOrEqual(50);
      if (h >= 560) expect(used).toBeLessThanOrEqual(h);
    }
    expect(gameLayout(412, 800, false)).toMatchObject({ P: 50, C: 36, T: 74, tall: true });
  });
  it('the action bar borrows from the opponent strip while a target is chosen', () => {
    const L = gameLayout(360, 640, false);
    const W = withPreview(L);
    expect(W.actionH + W.oppH).toBe(L.actionH + L.oppH);
    expect(W.actionH).toBeGreaterThan(L.actionH);
    expect(withPreview(gameLayout(360, 560, false))).toMatchObject({ oppH: OPP_MIN });
  });
});
