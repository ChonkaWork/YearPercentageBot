import { describe, expect, it } from 'vitest';
import {
  analyze2, applyIntent2, legalActions2, legalSpecials2, longestLine, newGame2, questProgress, QUEST_IDS, randomRound2,
} from '../engine2';
import type { Seat } from '../shared/types';
import type { Action2, Game2State } from '../shared/types2';
import { fastLegalActions } from './bot';
import { Work, analyzeFast, fastLayout, longestFast, newAnalysis, progressFast, QuestScratch } from './fast';

const key = (a: Action2): string => JSON.stringify(a);

/** Calls `fn` on positions of random games: before and after every intent, for both seats. */
function positions(seeds: number[], every: number, fn: (g: Game2State) => void): void {
  for (const seed of seeds) {
    let g = newGame2({ seed });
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
  it('networks, lit cells, loose ends, cycles, lines and all ten quest progress values match on 300 positions', () => {
    let checked = 0;
    const an = newAnalysis();
    const qs = new QuestScratch();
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
        expect(Array.from({ length: 49 }, (_, c) => (an.litCell[c] === 1 ? c : -1)).filter((c) => c >= 0)).toEqual(ref.lit);
        expect(an.loose).toBe(ref.loose.length);
        expect(an.cycles).toBe(ref.cycles);
        qs.reset();
        for (const id of QUEST_IDS) expect(progressFast(id, w, an, qs), id).toBeCloseTo(questProgress(id, g.layout, pieces), 9);
        const out = new Int8Array(64);
        for (const [net, name] of [[1, 'rail'], [2, 'road']] as const) {
          const len = longestFast(w, net, 200000, out);
          expect(len).toBe(longestLine(pieces, name).length);
          const cells = Array.from(out.subarray(0, len));
          expect(new Set(cells).size).toBe(len);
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
