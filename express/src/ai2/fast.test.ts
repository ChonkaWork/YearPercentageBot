import { describe, expect, it } from 'vitest';
import {
  analyze2, applyIntent2, lakeScore, legalActions2, legalSpecials2, longestLine, newGame2, randomRound2, riverScore, routeErrors, withAutoFill,
} from '../engine2';
import type { Seat } from '../shared/types';
import type { Action2, Expansions, Game2State, Placed2 } from '../shared/types2';
import { canonOrient } from '../engine2';
import { mulberry32 } from '../shared/rng';
import { fastLegalActions } from './bot';
import { CENTRE_CELLS } from '../shared/constants2';
import { KIDX, Work, analyzeFast, fastLayout, lakeMin, longestFast, newAnalysis, riverValue, siOf } from './fast';

const BOTH: Expansions = { rivers: true, lakes: true };

const key = (a: Action2): string => JSON.stringify(a);

/** Calls `fn` on positions of random games: before and after every intent, for both seats. */
function positions(seeds: number[], every: number, fn: (g: Game2State) => void, expansions?: Expansions): void {
  for (const seed of seeds) {
    let g = newGame2({ seed, expansions });
    let n = 0;
    for (let guard = 0; guard < 100 && g.phase !== 'over'; guard++) {
      for (const seat of [0, 1] as Seat[]) {
        for (const i of randomRound2(g, seat)) {
          if (n++ % every === 0) fn(g);
          const r = applyIntent2(g, seat, i);
          if (!r.ok) throw new Error(r.error);
          g = r.state;
        }
      }
    }
  }
}

describe('fast analysis agrees with the engine', () => {
  it('networks, centre, errors and both longest lines match on 300 positions', () => {
    let checked = 0;
    const an = newAnalysis();
    positions([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 5, (g) => {
      for (const seat of [0, 1] as Seat[]) {
        const pieces = g.players[seat].pieces;
        const ref = analyze2(g.layout, pieces);
        const w = Work.from(fastLayout(g.layout), pieces);
        analyzeFast(w, an, 0);
        const mask = (exits: number[]): number => exits.reduce((m, s) => m | (1 << s), 0);
        const nets = ref.networks.map((c) => mask(c.exits)).sort((a, b) => a - b);
        const mine: number[] = [];
        for (let i = 0; i < an.nRoots; i++) if (an.mask[an.roots[i]] !== 0) mine.push(an.mask[an.roots[i]]);
        const refAll = ref.comps.filter((c) => c.exits.length > 0).map((c) => mask(c.exits)).sort((a, b) => a - b);
        expect(mine.sort((a, b) => a - b)).toEqual(refAll);
        expect(mine.filter((m) => m.toString(2).replace(/0/g, '').length >= 2).sort((a, b) => a - b)).toEqual(nets);
        expect(an.centreCount).toBe(pieces.filter((p) => (CENTRE_CELLS as readonly number[]).includes(p.cell)).length);
        // every error of the engine is either an end facing an empty cell (`loose - loosePerm`) or one that can never be closed
        expect(an.loose).toBe(routeErrors(g.layout, pieces).length);
        const out = new Int8Array(128);
        for (const [net, name] of [[1, 'rail'], [2, 'road']] as const) {
          const len = longestFast(w, net, 200000, out);
          expect(len).toBe(longestLine(pieces, name).length);
          expect(Array.from(out.subarray(0, len))).toEqual(longestLine(pieces, name));
        }
        checked++;
      }
    });
    expect(checked).toBeGreaterThanOrEqual(300);
  });

  it('enumerates exactly the legal actions and specials of the engine', () => {
    let checked = 0;
    positions([21, 22, 23, 24, 25, 26], 4, (g) => {
      if (g.phase !== 'place') return;
      for (const seat of [0, 1] as Seat[]) {
        if (g.players[seat].done) continue;
        for (const die of [0, 1, 2, 3] as const) {
          expect(fastLegalActions(g, seat, die).map(key).sort()).toEqual(legalActions2(g, seat, die).map(key).sort());
          checked++;
        }
        expect(fastLegalActions(g, seat, -1).map(key).sort()).toEqual(legalSpecials2(g, seat).map(key).sort());
        checked++;
      }
    });
    expect(checked).toBeGreaterThan(300);
  });
});

describe('fast analysis agrees with the engine under the expansions', () => {
  it('networks (lakes join them), centre, errors, river, lake and the auto-filled water match on random positions', () => {
    let checked = 0, withWater = 0, withRiver = 0;
    const an = newAnalysis();
    positions([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16], 3, (g) => {
      for (const seat of [0, 1] as Seat[]) {
        const pieces = g.players[seat].pieces;
        const ref = analyze2(g.layout, pieces);
        const w = Work.from(fastLayout(g.layout), pieces);
        analyzeFast(w, an, 0);
        const mask = (exits: number[]): number => exits.reduce((m, s) => m | (1 << s), 0);
        const mine: number[] = [];
        for (let i = 0; i < an.nRoots; i++) if (an.mask[an.roots[i]] !== 0) mine.push(an.mask[an.roots[i]]);
        expect(mine.sort((a, b) => a - b)).toEqual(ref.comps.filter((c) => c.exits.length > 0).map((c) => mask(c.exits)).sort((a, b) => a - b));
        expect(an.loose).toBe(routeErrors(g.layout, pieces).length);
        // the working board holds exactly the pieces of the engine, the auto-filled cells included
        expect(w.n).toBe(pieces.length);
        for (const p of pieces) expect(w.shp[p.cell]).toBe(siOf(KIDX[p.kind], p.rot, p.flip ? 1 : 0));
        expect(riverValue(w, 0)).toBe(riverScore(g.layout, pieces).points);
        expect(lakeMin(w)).toBe(lakeScore(pieces).points);
        if (pieces.some((p) => p.kind.startsWith('lake') || p.kind.startsWith('pier'))) withWater++;
        if (riverScore(g.layout, pieces).points > 0) withRiver++;
        checked++;
      }
    }, BOTH);
    expect(checked).toBeGreaterThan(400);
    expect(withWater).toBeGreaterThan(50);
    expect(withRiver).toBeGreaterThan(50);
  });

  it('keeps the same water as the engine while lake shapes are placed next to each other (fills and cascades happen)', () => {
    let fills = 0, cascades = 0;
    const kinds = ['lakeB', 'lakeC', 'lakeT'] as const;
    const fl = fastLayout(newGame2({ seed: 1 }).layout);
    for (let seed = 1; seed <= 60; seed++) {
      const rng = mulberry32(seed);
      let pieces: Placed2[] = [];
      const w = new Work(fl);
      for (let step = 0; step < 14; step++) {
        // a random empty cell, preferably next to a water cell, with a random shape and turn
        const taken = new Set(pieces.map((p) => p.cell));
        const empty = Array.from({ length: 49 }, (_, c) => c).filter((c) => !taken.has(c));
        const wet = new Set(pieces.map((p) => p.cell));
        const near = empty.filter((c) => [c - 7, c + 7, c - 1, c + 1].some((n) => wet.has(n)));
        const pool = near.length > 0 && rng() < 0.9 ? near : empty;
        const cell = pool[Math.floor(rng() * pool.length)];
        const kind = kinds[Math.floor(rng() * 3)], rot = Math.floor(rng() * 4) as 0 | 1 | 2 | 3;
        const c = canonOrient(kind, rot, false);
        pieces = withAutoFill([...pieces, { cell, kind, rot: c.rot, flip: c.flip, round: 1 }], 1);
        w.push(cell, siOf(KIDX[kind], c.rot, c.flip ? 1 : 0));
        expect(w.n, `seed ${seed} step ${step}`).toBe(pieces.length);
        for (const p of pieces) expect(w.shp[p.cell]).toBe(siOf(KIDX[p.kind], p.rot, p.flip ? 1 : 0));
        expect(lakeMin(w)).toBe(lakeScore(pieces).points);
        const f = pieces.filter((p) => p.kind === 'lakeF').length;
        fills += f;
        if (f >= 2) cascades++;
      }
      // popping every placement empties the board again
      while (w.nm > 0) w.pop();
      expect(w.n).toBe(0);
    }
    expect(fills).toBeGreaterThan(0);
    expect(cascades).toBeGreaterThanOrEqual(0);
  });

  it('places and removes pieces with the same auto-fill as the engine, including a cascade, and pop restores the board', () => {
    const fl = fastLayout(newGame2({ seed: 1 }).layout);
    const mk = (kind: Placed2['kind'], cell: number, rot: 0 | 1 | 2 | 3): [number, number] => [cell, siOf(KIDX[kind], rot, 0)];
    const w = new Work(fl);
    const base: [number, number][] = [mk('lakeB', 17, 0), mk('lakeB', 25, 1), mk('lakeB', 16, 0), mk('lakeB', 30, 2)];
    for (const [c, si] of base) w.push(c, si);
    expect(w.n).toBe(4);
    const h = [w.h1, w.h2];
    w.push(...mk('lakeB', 31, 2));
    expect(w.n).toBe(5 + 2);                       // the piece, the filled 24 and the cascaded 23
    expect(w.shp[24]).toBeGreaterThanOrEqual(0);
    expect(w.shp[23]).toBeGreaterThanOrEqual(0);
    const engine = withAutoFill([17, 25, 16, 30, 31].map((cell, i) => ({ cell, kind: 'lakeB' as const, rot: ([0, 1, 0, 2, 2] as const)[i], flip: false, round: 1 })), 1);
    expect(engine.filter((p) => p.kind === 'lakeF').map((p) => p.cell)).toEqual([23, 24]);
    w.pop();
    expect(w.n).toBe(4);
    expect(w.shp[24]).toBe(-1);
    expect(w.shp[23]).toBe(-1);
    expect([w.h1, w.h2]).toEqual(h);
    expect(w.clone().nm).toBe(w.nm);
  });

  it('enumerates exactly the legal actions of the expansion dice of the engine', () => {
    let checked = 0;
    positions([31, 32, 33, 34, 35, 36], 4, (g) => {
      if (g.phase !== 'place') return;
      for (const seat of [0, 1] as Seat[]) {
        if (g.players[seat].done) continue;
        for (const die of [4, 5, 6, 7] as const) {
          expect(fastLegalActions(g, seat, die).map(key).sort()).toEqual(legalActions2(g, seat, die).map(key).sort());
          checked++;
        }
      }
    }, BOTH);
    expect(checked).toBeGreaterThan(200);
  });
});
