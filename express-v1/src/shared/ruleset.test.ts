import { describe, expect, it } from 'vitest';
import { CASTLE_CELLS, NET_SCALE, SLOTS } from './constants2';
import { RULESET_IDS, rulesOf } from './ruleset';
import type { Game2State } from './types2';
import type { GameState } from './types';
import { nightRoomOf, type RoomView } from './wire';

describe('ruleset helpers', () => {
  it('discriminates by v', () => {
    expect(RULESET_IDS).toEqual(['pax', 'night']);
    expect(rulesOf({ v: 2, rules: 'night' } as Game2State)).toBe('night');
    expect(rulesOf({ v: 1 } as GameState)).toBe('pax');
  });
  it('nightRoomOf reads the rules key and is absent-means-pax', () => {
    const base = { code: 'ABCD', rev: 1, seats: [null, null], game: null, rematch: [false, false], gamesPlayed: 0 } as RoomView;
    expect(nightRoomOf(base)).toBeNull();
    expect(nightRoomOf({ ...base, rules: 'night' })).not.toBeNull();
  });
});

describe('constants2', () => {
  it('match the plan geometry', () => {
    expect(SLOTS).toHaveLength(10);
    expect(CASTLE_CELLS).toHaveLength(9);
    expect(NET_SCALE).toHaveLength(11);
    expect(NET_SCALE[10]).toBe(39);
    // never the classic 4*(n-1) line; the tuned scale touches it at n = 7 only (docs/DEVIATIONS-V2.md, V4)
    expect([2, 3, 4, 5, 6, 7, 8, 9, 10].filter((n) => NET_SCALE[n] === 4 * (n - 1))).toEqual([7]);
    for (let n = 3; n <= 10; n++) expect(NET_SCALE[n] - NET_SCALE[n - 1]).toBeGreaterThanOrEqual(NET_SCALE[n - 1] - NET_SCALE[n - 2]);
  });
});
