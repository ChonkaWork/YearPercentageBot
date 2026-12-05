import { describe, expect, it } from 'vitest';
import { Tweens, easeOutBounce } from './tween.ts';
import { TOP, cellAt, cellX, cellZ, surfaceY } from './layout.ts';
import { planCue, type Shown } from './animate.ts';
import { World } from './world.ts';
import type { Cell, StepDone } from '../shared/types.ts';
import type { Ghost } from './api.ts';

describe('layout', () => {
  it('TOP and cell <-> world', () => {
    expect(TOP).toEqual([0, 0.42, 0.78, 1.08]);
    expect(cellX(0)).toBe(-2); expect(cellZ(0)).toBe(2);
    expect(cellX(24)).toBe(2); expect(cellZ(24)).toBe(-2);
    for (let c = 0; c < 25; c++) expect(cellAt(cellX(c), cellZ(c))).toBe(c);
    expect(cellAt(2.6, 0)).toBe(-1);
    expect(surfaceY(4)).toBeCloseTo(1.55);
  });
});

describe('tween', () => {
  it('runs to 1, calls done once, chains from callbacks, finishes zero durations at once', () => {
    const t = new Tweens();
    const seen: number[] = []; let done = 0;
    t.add(100, (k) => k, (k) => seen.push(k), () => { done++; t.add(50, (k) => k, () => {}, () => { done += 10; }); }, 0);
    t.step(50); expect(seen[seen.length - 1]).toBeCloseTo(0.5);
    t.step(100); expect(done).toBe(1); expect(t.active).toBe(1);
    t.step(160); expect(done).toBe(11); expect(t.active).toBe(0);
    let z = 0; t.add(0, (k) => k, (k) => { z = k; });
    expect(z).toBe(1);
    expect(easeOutBounce(1)).toBeCloseTo(1);
  });
});

const model = (board: number[], witches: [[Cell, Cell], [Cell, Cell]]) => ({ board, witches, winner: null });
const B = (o: Record<number, number> = {}) => { const b = new Array(25).fill(0); for (const k in o) b[+k] = o[k]; return b; };

describe('planCue', () => {
  const steps: StepDone[] = [
    { k: 'move', w: 0, from: 6, to: 7, fromLevel: 0, toLevel: 0, jump: false },
    { k: 'build', w: 0, at: 8, level: 1, self: false, far: false },
  ];
  it('animates every step from a fresh state', () => {
    const shown: Shown = { levels: B(), witches: [[6, 0], [24, 20]], ghosts: [] };
    const ops = planCue(shown, { seat: 0, steps }, model(B({ 8: 1 }), [[7, 0], [24, 20]]));
    expect(ops?.map((o) => o.op)).toEqual(['move', 'build']);
  });
  it('skips what is already displayed (own turn preview) and solidifies a ghost', () => {
    const ghosts: Ghost[] = [{ cell: 8, kind: 'build', level: 1, seat: 0 }];
    const shown: Shown = { levels: B(), witches: [[7, 0], [24, 20]], ghosts };
    const ops = planCue(shown, { seat: 0, steps }, model(B({ 8: 1 }), [[7, 0], [24, 20]]));
    expect(ops).toHaveLength(1);
    expect(ops![0]).toMatchObject({ op: 'build', solidify: true });
  });
  it('returns null when the cue does not lead to the model (a jump of seq: snap)', () => {
    const shown: Shown = { levels: B(), witches: [[6, 0], [24, 20]], ghosts: [] };
    expect(planCue(shown, { seat: 0, steps }, model(B({ 8: 1, 9: 2 }), [[7, 0], [24, 20]]))).toBeNull();
  });
  it('adds the flight when the model has a winner', () => {
    const shown: Shown = { levels: B({ 7: 3 }), witches: [[6, 0], [24, 20]], ghosts: [] };
    const st: StepDone[] = [{ k: 'move', w: 0, from: 6, to: 7, fromLevel: 2, toLevel: 3, jump: false }];
    const ops = planCue(shown, { seat: 0, steps: st }, { board: B({ 7: 3 }), witches: [[7, 0], [24, 20]], winner: { seat: 0, w: 0 } });
    expect(ops?.map((o) => o.op)).toEqual(['move', 'fly']);
  });
  it('plans a butt, a raze and a pumpkin', () => {
    const st: StepDone[] = [
      { k: 'move', w: 0, from: 6, to: 7, fromLevel: 0, toLevel: 0, jump: false },
      { k: 'butt', w: 0, victim: 0, from: 8, to: 9, fromLevel: 0, toLevel: 0 },
    ];
    const shown: Shown = { levels: B(), witches: [[6, 0], [8, 20]], ghosts: [] };
    expect(planCue(shown, { seat: 0, steps: st }, model(B(), [[7, 0], [9, 20]]))?.map((o) => o.op)).toEqual(['move', 'butt']);
    const shown2: Shown = { levels: B({ 3: 3 }), witches: [[6, 0], [24, 20]], ghosts: [] };
    expect(planCue(shown2, { seat: 0, steps: [{ k: 'build', w: 0, at: 3, level: 4, self: false, far: false }] }, model(B({ 3: 4 }), [[6, 0], [24, 20]]))?.[0]).toMatchObject({ op: 'build', level: 4 });
    const shown3: Shown = { levels: B({ 3: 2 }), witches: [[6, 0], [24, 20]], ghosts: [] };
    expect(planCue(shown3, { seat: 0, steps: [{ k: 'raze', w: 0, at: 3, level: 1 }] }, model(B({ 3: 1 }), [[6, 0], [24, 20]]))?.[0]).toMatchObject({ op: 'raze' });
  });
});

describe('triangle budget', () => {
  it('a full board stays within 4500 triangles', () => {
    const w = new World(0, null, false);
    const lv = new Array(25).fill(3);
    for (const c of [0, 6, 12, 18, 24, 3, 7, 11, 21, 14, 20]) lv[c] = 4;
    w.setLevels(lv);
    w.placeWitches([[1, 2], [23, 24]], null, null);
    w.setMarks(Array.from({ length: 12 }, (_, i) => ({ cell: i, kind: 'move' as const })), null, -1);
    const t = w.triangles();
    expect(t).toBeLessThanOrEqual(4500);
    w.dispose();
  });
  it('a board of 25 pumpkins is counted honestly', () => {
    const w = new World(0, null, false);
    w.setLevels(new Array(25).fill(4));
    w.placeWitches([[-1, -1], [-1, -1]], null, null);
    // informational: the worst case a game cannot reach (at most about 8 pumpkins happen in practice)
    expect(w.triangles()).toBeLessThan(8000);
    w.dispose();
  });
});
