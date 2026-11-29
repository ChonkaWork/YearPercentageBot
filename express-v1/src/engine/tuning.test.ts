import { afterEach, describe, expect, it } from 'vitest';
import { TUNING, applyTuning } from './tuning';
import * as C from '../shared/constants';

describe('tuning', () => {
  const saved = JSON.stringify(TUNING);
  afterEach(() => { applyTuning(JSON.parse(saved)); });

  it('starts from the shared constants unless a tuned value was set', () => {
    expect(TUNING.DELIVERY).toBeGreaterThanOrEqual(2);
    expect(TUNING.DELIVERY).toBeLessThanOrEqual(4);
    expect(Object.keys(TUNING.TRACK_WEIGHTS)).toEqual(Object.keys(C.TRACK_WEIGHTS));
    expect(Object.keys(TUNING.MAGIC_WEIGHTS)).toEqual(Object.keys(C.MAGIC_WEIGHTS));
    for (const v of [...Object.values(TUNING.TRACK_WEIGHTS), ...Object.values(TUNING.MAGIC_WEIGHTS)]) {
      expect(Number.isInteger(v) && v >= 1 && v <= 4).toBe(true);
    }
  });

  it('merges objects key by key and replaces numbers', () => {
    applyTuning({ DELIVERY: 4, TRACK_WEIGHTS: { halt: 3 }, ORDER_N: { junctions: 3 } });
    expect(TUNING.DELIVERY).toBe(4);
    expect(TUNING.TRACK_WEIGHTS.halt).toBe(3);
    expect(TUNING.TRACK_WEIGHTS.straight).toBe(JSON.parse(saved).TRACK_WEIGHTS.straight);
    expect(TUNING.ORDER_N.junctions).toBe(3);
  });
});
