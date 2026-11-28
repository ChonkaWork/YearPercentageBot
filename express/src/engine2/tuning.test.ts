import { describe, expect, it } from 'vitest';
import * as C from '../shared/constants2';
import { applyTuning2, netPoints, TUNING2 } from './tuning';
import { usePlanDefaults2 } from './testkit';
import * as api from './index';

describe('TUNING2', () => {
  it('starts from the constants of PLAN-V2 4.2 (or the tuned values V4 recorded)', () => {
    expect(TUNING2.NET_SCALE.length).toBe(C.NET_SCALE.length);
    expect(TUNING2.QUEST_N.tidyPieces).toBeTypeOf('number');
  });
  describe('with the plan defaults', () => {
    usePlanDefaults2();
    it('has exactly the plan numbers', () => {
      expect(TUNING2.NET_SCALE).toEqual([0, 0, 2, 5, 8, 12, 16, 21, 27, 33, 40]);
      expect([TUNING2.RIBBON, TUNING2.RIBBON_TIE, TUNING2.RIBBON_MIN, TUNING2.CASTLE_FULL, TUNING2.QUEST_FIRST, TUNING2.QUEST_SECOND]).toEqual([3, 1, 4, 2, 6, 3]);
      expect(TUNING2.QUEST_N).toEqual({ fiveStops: 5, threeTransfers: 3, tidyPieces: 12, longBoth: 6 });
      expect([TUNING2.SPECIALS_PER_ROUND, TUNING2.SPECIALS_PER_GAME, TUNING2.LOOSE2, TUNING2.LINE_POINT, TUNING2.CASTLE_CELL]).toEqual([1, 3, 1, 1, 1]);
      expect(TUNING2.MAGIC2_WEIGHTS).toEqual({ stS: 3, stC: 3, via: 2, owl: 1, wand: 1 });
    });
    it('merges objects, replaces arrays and clamps netPoints', () => {
      applyTuning2({ QUEST_N: { tidyPieces: 10 }, NET_SCALE: [0, 0, 3] });
      expect(TUNING2.QUEST_N).toEqual({ fiveStops: 5, threeTransfers: 3, tidyPieces: 10, longBoth: 6 });
      expect(netPoints(2)).toBe(3);
      expect(netPoints(9)).toBe(3);
      expect(netPoints(-1)).toBe(0);
    });
  });
  it('restores the previous values after usePlanDefaults2', () => {
    expect(TUNING2.QUEST_N.tidyPieces).toBe(C.QUEST_N.tidyPieces);
  });
});

describe('engine2 index', () => {
  it('exports the whole API of PLAN-V2 4.3 and 6.1 as working functions', () => {
    const names = ['KINDS2', 'DIE_KINDS', 'SPECIAL_KINDS', 'exitsOf2', 'orientsOf', 'canonOrient', 'isStationKind', 'isSpecial', 'stationGroups',
      'drawLayout', 'exitAt', 'slotOfPlace', 'grid2', 'neighbour2', 'canPlace2', 'kindsForDie2', 'usedDice2', 'legalActions2', 'hasLegalAction2',
      'specialsLeft', 'legalSpecials2', 'analyze2', 'longestLine', 'QUEST_IDS', 'QUEST_GROUP', 'questFulfilled', 'questProgress', 'drawQuests',
      'scoreBoard', 'questPoints', 'finalScores', 'decideWinner2', 'rollRound2', 'newGame2', 'applyIntent2', 'redactFor2', 'routeBetween2',
      'lineSteps', 'diameterRoute', 'waveOrder', 'pointAt', 'buildPath2', 'diffLinks', 'encodeGame2', 'decodeGame2', 'randomRound2', 'TUNING2'];
    for (const n of names) expect((api as Record<string, unknown>)[n], n).toBeDefined();
    expect(api.neighbour2(0, 0)).toBeNull();
    expect(api.neighbour2(0, 1)).toBe(1);
    expect(api.grid2([])).toHaveLength(49);
  });
});
