import { describe, expect, it } from 'vitest';
import { analyze, legalActions, orderProgress, ORDER_IDS } from '../engine';
import { randomGame } from '../engine/testkit';
import type { Action, GameState, Seat } from '../shared/types';
import { Work, analyzeFast, fastMap, newAnalysis, progressFast } from './fast';
import { fastLegalActions } from './bot';

const key = (a: Action): string => JSON.stringify(a);

describe('fast analysis agrees with the engine', () => {
  it('network, deliveries, halts, loose ends and order progress match on random positions', () => {
    let checked = 0;
    const an = newAnalysis();
    const check = (g: GameState): void => {
      for (const seat of [0, 1] as Seat[]) {
        const map = g.maps[seat], board = g.players[seat].board;
        const ref = analyze(map, board);
        const work = Work.from(fastMap(map), board);
        analyzeFast(work, an);
        expect(Array.from(an.cellN, (x) => x === 1)).toEqual(ref.network);
        expect(an.stationsInN).toBe(ref.stationsInN.length);
        expect(an.delivering).toBe(ref.delivering.length);
        expect(an.halts).toBe(ref.haltsInN);
        expect(an.piecesInN).toBe(ref.piecesInN);
        expect(an.loose).toBe(ref.looseEnds.length);
        for (const id of ORDER_IDS) {
          expect(progressFast(id, work, an), id).toBeCloseTo(orderProgress(id, map, board), 9);
        }
        checked++;
      }
    };
    for (let s = 1; s <= 12; s++) randomGame(s, check);
    expect(checked).toBeGreaterThan(500);
  });

  it('enumerates exactly the legal actions of the engine', () => {
    let checked = 0;
    const check = (g: GameState): void => {
      if (g.phase !== 'place') return;
      for (const seat of [0, 1] as Seat[]) {
        for (const die of [0, 1, 2, 3] as const) {
          const a = legalActions(g, seat, die).map(key).sort();
          const b = fastLegalActions(g, seat, die).map(key).sort();
          expect(b).toEqual(a);
          checked++;
        }
      }
    };
    for (let s = 1; s <= 10; s++) randomGame(s, check);
    expect(checked).toBeGreaterThan(500);
  });
});
