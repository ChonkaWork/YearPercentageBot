import { describe, expect, it } from 'vitest';
import { centerOn, clampPan, clampScale, doubleTapTarget, fitScale, fitView, MAX_ZOOM, pageAt, pinch, softClampPan, zoomAround, type View } from './zoom';

const stage = { w: 360, h: 480 };
const page = { w: 1440, h: 3000 };
const fit = fitScale(stage.w);

describe('zoom maths', () => {
  it('fit is stage width over 1440', () => { expect(fit).toBeCloseTo(0.25); });
  it('clampScale keeps [fit, 8 fit]', () => {
    expect(clampScale(0.01, fit)).toBe(fit);
    expect(clampScale(100, fit)).toBe(MAX_ZOOM * fit);
    expect(clampScale(0.5, fit)).toBe(0.5);
  });
  it('zoomAround keeps the anchored page point still', () => {
    const v: View = { scale: fit, tx: 0, ty: 0 };
    for (const [px, py, f] of [[100, 200, 2], [10, 470, 3.3], [350, 5, 1.6], [180, 240, 0.5]] as const) {
      const before = pageAt(v, px, py);
      const z = zoomAround(v, f, px, py, fit);
      const after = pageAt(z, px, py);
      if (z.scale !== v.scale) { expect(after.x).toBeCloseTo(before.x, 6); expect(after.y).toBeCloseTo(before.y, 6); }
    }
  });
  it('zoomAround never leaves the scale range', () => {
    let v: View = { scale: fit, tx: 0, ty: 0 };
    for (let i = 0; i < 20; i++) v = zoomAround(v, 1.6, 100, 100, fit);
    expect(v.scale).toBeCloseTo(MAX_ZOOM * fit, 9);
    for (let i = 0; i < 40; i++) v = zoomAround(v, 1 / 1.6, 100, 100, fit);
    expect(v.scale).toBeCloseTo(fit, 9);
  });
  it('clampPan: a page wider than the stage stays flush, a narrower one is centred', () => {
    const big = clampPan({ scale: 4 * fit, tx: 500, ty: 500 }, stage, page);
    expect(big.tx).toBe(0); expect(big.ty).toBe(0);
    const far = clampPan({ scale: 4 * fit, tx: -99999, ty: -99999 }, stage, page);
    expect(far.tx).toBeCloseTo(stage.w - page.w * 4 * fit); expect(far.ty).toBeCloseTo(stage.h - page.h * 4 * fit);
    const small = clampPan({ scale: fit, tx: 40, ty: 0 }, stage, { w: 1440, h: 800 });
    expect(small.tx).toBe(0); expect(small.ty).toBeCloseTo((480 - 200) / 2);
  });
  it('bounds hold at both ends of the scale range for any pan', () => {
    for (const k of [1, 8]) for (const t of [-1e5, -300, 0, 300, 1e5]) {
      const v = clampPan({ scale: k * fit, tx: t, ty: t }, stage, page);
      const w = page.w * v.scale; const h = page.h * v.scale;
      expect(v.tx).toBeLessThanOrEqual(Math.max(0, (stage.w - w) / 2) + 1e-9);
      expect(v.tx + w).toBeGreaterThanOrEqual(Math.min(stage.w, (stage.w + w) / 2) - 1e-9);
      expect(v.ty).toBeLessThanOrEqual(Math.max(0, (stage.h - h) / 2) + 1e-9);
      expect(v.ty + h).toBeGreaterThanOrEqual(Math.min(stage.h, (stage.h + h) / 2) - 1e-9);
    }
  });
  it('softClampPan allows 0.35x overscroll, at most 60 px', () => {
    const v = softClampPan({ scale: 4 * fit, tx: 100, ty: 1000 }, stage, page);
    expect(v.tx).toBeCloseTo(35); expect(v.ty).toBe(60);
    expect(softClampPan({ scale: 4 * fit, tx: -20, ty: -20 }, stage, page).tx).toBe(-20);
  });
  it('doubleTapTarget toggles between 3.6x fit and fit', () => {
    const v = fitView(stage, page, fit);
    const z = doubleTapTarget(v, 180, 100, stage, page, fit);
    expect(z.scale).toBeCloseTo(3.6 * fit);
    const back = doubleTapTarget(z, 180, 100, stage, page, fit);
    expect(back.scale).toBeCloseTo(fit);
  });
  it('pinch moves the anchored point with the midpoint', () => {
    const v: View = { scale: 2 * fit, tx: -50, ty: -80 };
    const old = { x: 150, y: 200 }; const nu = { x: 170, y: 190 };
    const before = pageAt(v, old.x, old.y);
    const z = pinch(v, old, nu, 1.5, fit);
    const after = pageAt(z, nu.x, nu.y);
    expect(after.x).toBeCloseTo(before.x, 6); expect(after.y).toBeCloseTo(before.y, 6);
  });
  it('centerOn puts the page point in the middle where the bounds allow', () => {
    const v = centerOn(4 * fit, 700, 900, stage, page, fit);
    const p = pageAt(v, stage.w / 2, stage.h / 2);
    expect(p.x).toBeCloseTo(700); expect(p.y).toBeCloseTo(900);
  });
});
