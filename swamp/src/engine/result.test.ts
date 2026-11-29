import { describe, expect, it } from 'vitest';
import { RULES } from '../shared/constants';
import type { Dir, GameState, PlacedTile, Seat } from '../shared/types';
import { newGame } from './engine';
import { resultOf } from './result';
import { playOut, started } from './testutil';

/** A done state with hand-made lands: each land is a list of [tile id, x, y, dir]. Legality is not checked. */
function doneWith(lands: [Array<[string, number, number, Dir]>, Array<[string, number, number, Dir]>],
  o: { first?: Seat; bonuses?: boolean; drowned?: [string[], string[]]; started?: number; finished?: number } = {}): GameState {
  const s = newGame({ seed: 1, first: o.first ?? 0, options: { bonuses: o.bonuses ?? true } });
  const mk = (l: Array<[string, number, number, Dir]>): PlacedTile[] => l.map(([tile, x, y, dir], i) => ({ tile, x, y, dir, round: 1 + (i >> 1) }));
  return { ...s, phase: 'done', round: 8, lands: [mk(lands[0]), mk(lands[1])], drowned: o.drowned ?? [[], []],
    startedAt: o.started ?? 0, finishedAt: o.finished ?? 61000 };
}
// Handy tiles: t10 = bog|bog (no wisps), t34 = bog1|bog0, t14 = lake|lake, t11 = wood|wood, t13 = moor|moor.

describe('resultOf', () => {
  it('totals = regions + bonuses + head start; zero-point regions are listed', () => {
    const s = playOut(started(5, { first: 1 }), ['crone', 'toad']);
    const r = resultOf(s);
    for (const i of [0, 1] as const) {
      expect(r.regionPoints[i]).toBe(r.regions[i].reduce((a, x) => a + x.points, 0));
      expect(r.totals[i]).toBe(r.regionPoints[i] + r.bonuses[i].cosy + r.bonuses[i].frugal + r.headStart[i]);
      expect(r.regions[i].every((x) => x.points === x.size * x.wisps)).toBe(true);
    }
    expect(r.headStart).toEqual([0, RULES.headStart]);
    expect(r.minutes).toBe(Math.ceil(((s.finishedAt as number) - 1000) / 60000));
    expect(r.steps[r.steps.length - 1].running).toEqual(r.totals);
  });
  it('bonuses off gives zero bonuses; head start stays', () => {
    const s = doneWith([[], []], { bonuses: false, first: 0 });
    const r = resultOf(s);
    expect(r.bonuses).toEqual([{ cosy: 0, frugal: 0 }, { cosy: 0, frugal: 0 }]);
    expect(r.totals).toEqual([1, 0]);
  });
  it('earns cosy and frugal', () => {
    const ring: Array<[string, number, number, Dir]> = [['t10', 1, -1, 1], ['t10', 1, 1, 2], ['t10', -1, 1, 3], ['t10', -1, -1, 0]];
    const s = doneWith([ring, []], { first: 1, drowned: [[], ['t01']] });
    const r = resultOf(s);
    expect(r.bonuses[0]).toEqual({ cosy: 5, frugal: 5 });
    expect(r.bonuses[1]).toEqual({ cosy: 0, frugal: 0 });
    expect(r.totals).toEqual([10, 1]);
  });

  describe('tie-breaks', () => {
    type L = Array<[string, number, number, Dir]>;
    // t34 = bog1|bog (2 cells, 1 wisp: 2 pts); t10 = bog|bog (0 pts); t15 = bog|grave1; t16 = lake|grave1; t17 = bog|garden1
    it('score decides first', () => {
      const r = resultOf(doneWith([[['t34', 1, 0, 0]], []], { first: 1, bonuses: false }));
      expect(r.totals).toEqual([2, 1]);
      expect(r.winner).toBe(0);
      expect(r.decidedBy).toBe('score');
    });
    it('equal totals: the larger largest region wins', () => {
      // seat 0 (first, +1): bog pair, 0 pts, largest 2 -> 1.  seat 1: a lone grave cell with a wisp, 1 pt, largest 1 -> 1.
      const r = resultOf(doneWith([[['t10', 1, 0, 0]], [['t16', 0, 1, 1]]], { first: 0, bonuses: false }));
      expect(r.totals).toEqual([1, 1]);
      expect(r.winner).toBe(0);
      expect(r.decidedBy).toBe('region');
    });
    it('then more wisps in the land win', () => {
      // seat 0 (+1): t15 -> bog(1,0) 0 pts, grave(2,0) 1x1 1 wisp = 1 pt; total 2, largest 1, wisps 1.
      // seat 1: t15 and t17 apart: two lone wisp cells = 2 pts, largest 1, wisps 2; total 2.
      const seat1: L = [['t15', 1, 0, 0], ['t17', 0, 1, 1]];
      const r = resultOf(doneWith([[['t15', 1, 0, 0]], seat1], { first: 0, bonuses: false }));
      expect(r.totals).toEqual([2, 2]);
      expect(r.regions[1].reduce((m, x) => Math.max(m, x.size), 0)).toBe(1);
      expect(r.winner).toBe(1);
      expect(r.decidedBy).toBe('wisps');
    });
    it('a draw when score, largest region and wisps are all equal', () => {
      // seat 0 (+1): bog pair 0 pts and a lone grave wisp 1 pt -> 2; largest 2; wisps 1.  seat 1: bog pair with a wisp: 2 pts; largest 2; wisps 1.
      const seat0: L = [['t10', 1, 0, 0], ['t16', 0, 1, 1]];
      const r = resultOf(doneWith([seat0, [['t34', 1, 0, 0]]], { first: 0, bonuses: false }));
      expect(r.totals).toEqual([2, 2]);
      expect(r.winner).toBeNull();
      expect(r.decidedBy).toBe('draw');
    });
  });

  describe('steps (PLAN 2.7)', () => {
    type L = Array<[string, number, number, Dir]>;
    const regionSeats = (r: ReturnType<typeof resultOf>): number[] => r.steps.filter((x) => x.k === 'region').map((x) => x.seat);
    it('head first, ascending per seat, alternating from the poorer seat, last running = totals', () => {
      const s0: L = [['t34', 1, 0, 0], ['t34', -1, 0, 2], ['t10', 0, 1, 1]];   // two bog pairs with a wisp (2 + 2) and a dry one
      const s1: L = [['t14', 1, 0, 0], ['t37', 0, 1, 1]];                      // dry lake pair; grave 1 cell with 2 wisps = 2
      const r = resultOf(doneWith([s0, s1], { first: 0, bonuses: false }));
      expect(r.steps[0]).toEqual({ k: 'head', seat: 0, points: 1, running: [1, 0] });
      expect(regionSeats(r)).toEqual([1, 0, 0]);                               // seat 1 is poorer (2 < 4)
      expect(r.steps[r.steps.length - 1].running).toEqual(r.totals);
      for (const seat of [0, 1] as const) {
        const pts = r.steps.filter((x) => x.k === 'region' && x.seat === seat).map((x) => x.points);
        expect(pts).toEqual([...pts].sort((a, b) => a - b));
      }
      for (const st of r.steps) if (st.k === 'region') expect(r.regions[st.seat][st.region].points).toBe(st.points);
    });
    it('equal region points: the seat `first` starts', () => {
      const one: L = [['t34', 1, 0, 0]];
      for (const first of [0, 1] as Seat[]) {
        expect(regionSeats(resultOf(doneWith([one, one], { first, bonuses: false })))).toEqual([first, 1 - first]);
      }
    });
    it('equal points inside one land: terrain order, then the smallest cell (y, then x)', () => {
      const names = (land: L): string[] => {
        const r = resultOf(doneWith([land, []], { first: 0, bonuses: false }));
        return r.steps.filter((x) => x.k === 'region').map((x) => {
          if (x.k !== 'region') return '';
          const reg = r.regions[0][x.region];
          const c = reg.cells.reduce((m, q) => (q[1] < m[1] || (q[1] === m[1] && q[0] < m[0]) ? q : m));
          return `${reg.terrain}@${c[0]},${c[1]}`;
        });
      };
      // bog pair (2 pts) east, grave cell with 2 wisps (2 pts) south; the dry bog cell scores nothing and is not a step
      expect(names([['t34', 1, 0, 0], ['t37', 0, 1, 1]])).toEqual(['bog@1,0', 'grave@0,2']);
      // two bog pairs of 2 pts: the one with the smaller y, then smaller x, first
      expect(names([['t34', 1, 0, 0], ['t34', -1, 0, 2]])).toEqual(['bog@-2,0', 'bog@1,0']);
      expect(names([['t34', 1, 0, 0], ['t34', 0, 1, 1]])).toEqual(['bog@1,0', 'bog@0,1']);
    });
    it('bonus steps come last: the starting seat first, cosy before frugal', () => {
      const ring: L = [['t10', 1, -1, 1], ['t10', 1, 1, 2], ['t10', -1, 1, 3], ['t10', -1, -1, 0]];
      for (const first of [0, 1] as Seat[]) {
        const r = resultOf(doneWith([ring, ring], { first }));
        const ks = r.steps.map((x) => x.k);
        const at = ks.indexOf('bonus');
        expect(ks.slice(at).every((k) => k === 'bonus')).toBe(true);
        const names = r.steps.slice(at).map((x) => (x.k === 'bonus' ? `${x.seat}${x.bonus}` : ''));
        const b = (1 - first) as Seat;
        expect(names).toEqual([`${first}cosy`, `${first}frugal`, `${b}cosy`, `${b}frugal`]);
        expect(r.steps[r.steps.length - 1].running).toEqual(r.totals);
      }
    });
    it('the richer seat finishes the regions alone', () => {
      const poor: L = [['t34', 1, 0, 0]];
      const rich: L = [['t34', 1, 0, 0], ['t34', -1, 0, 2], ['t34', 0, 1, 1]];
      expect(regionSeats(resultOf(doneWith([rich, poor], { first: 0, bonuses: false })))).toEqual([1, 0, 0, 0]);
    });
  });
});
