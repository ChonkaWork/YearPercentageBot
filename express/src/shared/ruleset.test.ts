import { describe, expect, it } from 'vitest';
import { CENTRE_CELLS, NETWORK_POINTS, ROUTE_FACES, SLOTS, SPECIAL_DIE_FACES } from './constants2';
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
  it('match the classic rules', () => {
    expect(SLOTS).toHaveLength(12);
    expect(CENTRE_CELLS).toHaveLength(9);
    expect(NETWORK_POINTS).toHaveLength(13);
    expect(NETWORK_POINTS[12]).toBe(45);
    expect(NETWORK_POINTS.slice(2, 12)).toEqual([4, 8, 12, 16, 20, 24, 28, 32, 36, 40]);
    expect(ROUTE_FACES).toHaveLength(6);
    expect(Object.values(SPECIAL_DIE_FACES).reduce((a, b) => a + b, 0)).toBe(6);
  });
});
