import { describe, expect, it } from 'vitest';
import { CameraRig, POLAR_MAX, POLAR_MIN } from './camera.ts';
import { cellPoint, pick, project, type PickCtx, type PickRect } from './pick.ts';
import { TOP, cellX, cellZ } from './layout.ts';

const rect: PickRect = { left: 0, top: 0, width: 360, height: 476 };
const mk = (levels: number[] = new Array(25).fill(0), witch: number[] = [], act: number[] = []): PickCtx => {
  const w = new Array(25).fill(false), a = new Array(25).fill(false);
  witch.forEach((c) => (w[c] = true)); act.forEach((c) => (a[c] = true));
  return { levels, witch: w, actionable: a };
};
const rig = (az = 0, pol = (50 * Math.PI) / 180, zoom = 1): CameraRig => {
  const r = new CameraRig(0);
  r.resize(rect.width, rect.height);
  r.set({ azimuth: az, polar: pol, distance: zoom * r.fitDist });
  return r;
};

describe('pick', () => {
  it('a ray straight down hits the cell under it, for all 25 cells', () => {
    const r = new CameraRig(0);
    r.resize(rect.width, rect.height);
    r.mode = 'top';
    r.set({ polar: 0.01, azimuth: 0 });
    const ctx = mk();
    const out = { x: 0, y: 0 };
    for (let c = 0; c < 25; c++) {
      project(r.cam, rect, cellX(c), 0.03, cellZ(c), out);
      expect(pick(out.x, out.y, r.cam, rect, ctx)).toEqual({ cell: c, exact: true });
    }
  });

  it('every cell has a tappable point from the default view and from polar 74 at five azimuths', () => {
    const levels = new Array(25).fill(0);
    const ctx = mk(levels);
    for (const az of [0, 1.2, 2.5, 3.14, 4.7]) {
      const r = rig(az, POLAR_MAX);
      for (let c = 0; c < 25; c++) {
        const p = cellPoint(c, r.cam, rect, ctx);
        expect(p, `cell ${c} az ${az}`).not.toBeNull();
        expect(pick(p!.x, p!.y, r.cam, rect, ctx)?.cell, `cell ${c} az ${az}`).toBe(c);
      }
    }
    const r0 = rig();
    for (let c = 0; c < 25; c++) expect(pick(cellPoint(c, r0.cam, rect, ctx)!.x, cellPoint(c, r0.cam, rect, ctx)!.y, r0.cam, rect, ctx)?.cell).toBe(c);
  });

  it('a tap on a witch hat picks her cell, not the cell behind it', () => {
    const r = rig(0, POLAR_MAX);
    const c = 12; // centre cell
    const ctx = mk(new Array(25).fill(0), [c]);
    const out = { x: 0, y: 0 };
    project(r.cam, rect, cellX(c), 0.75, cellZ(c), out);
    expect(pick(out.x, out.y, r.cam, rect, ctx)?.cell).toBe(c);
  });

  it('the ground fallback catches a tap just beside the mountain', () => {
    const r = rig();
    const ctx = mk();
    const out = { x: 0, y: 0 };
    project(r.cam, rect, 2.8, 0, 0, out); // 0.3 beyond the right edge
    const p = pick(out.x, out.y, r.cam, rect, ctx);
    expect(p).toEqual({ cell: 14, exact: false });
    project(r.cam, rect, 4, 0, 0, out);
    expect(pick(out.x, out.y, r.cam, rect, ctx)).toBeNull();
  });

  it('the 30 px assist picks the nearest actionable cell, and marks it inexact', () => {
    const r = rig(0, POLAR_MAX);
    const levels = new Array(25).fill(0);
    const ctx = mk(levels, [], [2]);
    const out = { x: 0, y: 0 };
    // top centre of far cell 22 (x 2, row 5 -> z -2); tap 20 px beside it (inside the neighbour's footprint or beyond)
    const c = 22;
    project(r.cam, rect, cellX(c), TOP[0] + 0.02, cellZ(c), out);
    const ctx2 = mk(levels, [], [c]);
    const p = pick(out.x + 20, out.y - 4, r.cam, rect, ctx2);
    expect(p?.cell).toBe(c);
    // an exact tap on an actionable cell is exact
    expect(pick(out.x, out.y, r.cam, rect, ctx2)).toEqual({ cell: c, exact: true });
    void ctx;
  });

  it('occlusion: a tap on a tall tower that hides an actionable cell means the tower', () => {
    const r = rig(0, POLAR_MAX);
    const levels = new Array(25).fill(0);
    levels[17] = 4; // in front of 22 (x 2, row 4 -> z -1; row 5 -> z -2)
    const ctx = mk(levels, [], [22]);
    const out = { x: 0, y: 0 };
    project(r.cam, rect, cellX(17), 1.3, cellZ(17), out); // the pumpkin body
    expect(pick(out.x, out.y, r.cam, rect, ctx)?.cell).toBe(17);
  });
});

describe('camera', () => {
  it('fit for the two reference sizes', () => {
    const a = new CameraRig(0); a.resize(360, 396);
    expect(a.fitDist).toBeGreaterThan(13.2); expect(a.fitDist).toBeLessThan(13.6);
    const b = new CameraRig(0); b.resize(412, 700);
    expect(b.fitDist).toBeGreaterThan(19); expect(b.fitDist).toBeLessThan(21);
  });
  it('clamps polar, zoom and wraps azimuth', () => {
    const r = new CameraRig(0); r.resize(360, 476);
    r.set({ polar: 0.1 }); expect(r.pol).toBeCloseTo(POLAR_MIN);
    r.set({ polar: 3 }); expect(r.pol).toBeCloseTo(POLAR_MAX);
    r.set({ distance: 1 }); expect(r.zoom).toBeCloseTo(0.55);
    r.set({ distance: 1000 }); expect(r.zoom).toBeCloseTo(1.15);
    r.set({ azimuth: -1 }); expect(r.az).toBeGreaterThan(5);
  });
  it('default azimuth per viewer', () => {
    expect(new CameraRig(0).az).toBe(0);
    expect(new CameraRig(1).az).toBeCloseTo(Math.PI);
  });
  it('top view is almost straight down', () => {
    const r = new CameraRig(0); r.resize(360, 476);
    const t = r.topAngles();
    expect(t.pol).toBeLessThan(0.01);
    r.mode = 'top'; r.set({ azimuth: t.az, polar: t.pol });
    expect(r.cam.position.y).toBeGreaterThan(r.fitDist * 0.99);
  });
});
