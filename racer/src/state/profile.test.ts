import { describe, expect, it } from 'vitest';
import type { Profile, RaceOutcome } from '../shared/types';
import { defaultProfile, mergeOutcome, randomNickname, sanitizeNickname, sanitizeProfile, sanitizeRoomCode, type UnlockChecks } from './profile';

const UNLOCKS: UnlockChecks = {
  isCarUnlocked: (_r, id) => id === 'ember',
  isPaintUnlocked: (_r, paint) => paint < 4,
};

function outcome(o: Partial<RaceOutcome> = {}): RaceOutcome {
  return {
    trackId: 'saltglass-1',
    mode: 'solo',
    rows: [],
    place: 3,
    teamPlace: 3,
    stars: 1,
    badge: false,
    tandem: false,
    timeMs: 90_000,
    bestLapMs: 30_000,
    orbs: 4,
    orbsTotal: 10,
    duel: null,
    ...o,
  };
}

describe('defaultProfile', () => {
  it('uses Racer plus two digits and the starter car', () => {
    const p = defaultProfile(() => 0.07);
    expect(p.nickname).toBe('Racer07');
    expect(p.carId).toBe('ember');
    expect(p.paint).toBe(0);
    expect(p.results).toEqual({});
    expect(p.stats).toEqual({ races: 0, wins: 0, coopRaces: 0, duelWins: 0, duelLosses: 0, orbs: 0, distanceKm: 0 });
    expect(p.lastRoomCode).toBe('');
  });

  it('random nicknames always have the Racer NN shape', () => {
    for (let i = 0; i < 20; i++) expect(randomNickname()).toMatch(/^Racer\d{2}$/);
  });
});

describe('nickname sanitising', () => {
  it('removes control characters and trims', () => {
    expect(sanitizeNickname('\u0007Ann\u0000ie\n')).toBe('Annie');
    expect(sanitizeNickname('\u009bRed\u007f')).toBe('Red');
    expect(sanitizeNickname('  Bob  ')).toBe('Bob');
  });

  it('keeps at most 12 characters, counting code points', () => {
    expect(sanitizeNickname('abcdefghijklmnop')).toBe('abcdefghijkl');
    const emoji = sanitizeNickname('\u{1F600}'.repeat(15))!;
    expect(Array.from(emoji)).toHaveLength(12);
  });

  it('returns null for empty or non-string input', () => {
    expect(sanitizeNickname('')).toBeNull();
    expect(sanitizeNickname('   ')).toBeNull();
    expect(sanitizeNickname('\u0001\u0002')).toBeNull();
    expect(sanitizeNickname(5)).toBeNull();
    expect(sanitizeNickname(undefined)).toBeNull();
  });

  it('sanitizeProfile replaces an empty nickname with the default shape', () => {
    expect(sanitizeProfile({ nickname: '\u0001' }, UNLOCKS).nickname).toMatch(/^Racer\d{2}$/);
  });
});

describe('room code sanitising', () => {
  it('accepts four alphanumerics and stores them upper case', () => {
    expect(sanitizeRoomCode('k7mq')).toBe('K7MQ');
    expect(sanitizeRoomCode('K7M')).toBe('');
    expect(sanitizeRoomCode('K7M!')).toBe('');
    expect(sanitizeRoomCode(7)).toBe('');
  });
});

describe('mergeOutcome', () => {
  const start = (): Profile => defaultProfile(() => 0);

  it('never lowers stars and only raises the badge', () => {
    let p = mergeOutcome(start(), outcome({ stars: 3, badge: true }));
    p = mergeOutcome(p, outcome({ stars: 1, badge: false }));
    expect(p.results['saltglass-1']!.stars).toBe(3);
    expect(p.results['saltglass-1']!.badge).toBe(true);
    p = mergeOutcome(mergeOutcome(start(), outcome({ stars: 1 })), outcome({ stars: 2 }));
    expect(p.results['saltglass-1']!.stars).toBe(2);
  });

  it('never raises best place and keeps the lowest positive place', () => {
    let p = mergeOutcome(start(), outcome({ place: 2 }));
    p = mergeOutcome(p, outcome({ place: 5 }));
    expect(p.results['saltglass-1']!.bestPlace).toBe(2);
    p = mergeOutcome(p, outcome({ place: 1 }));
    expect(p.results['saltglass-1']!.bestPlace).toBe(1);
  });

  it('keeps the fastest time and best lap, and ignores -1 (DNF or no lap)', () => {
    let p = mergeOutcome(start(), outcome({ timeMs: 90_000, bestLapMs: 30_000 }));
    p = mergeOutcome(p, outcome({ timeMs: 95_000, bestLapMs: 31_000 }));
    expect(p.results['saltglass-1']).toMatchObject({ bestTimeMs: 90_000, bestLapMs: 30_000 });
    p = mergeOutcome(p, outcome({ timeMs: -1, bestLapMs: -1 }));
    expect(p.results['saltglass-1']).toMatchObject({ bestTimeMs: 90_000, bestLapMs: 30_000 });
    p = mergeOutcome(p, outcome({ timeMs: 80_000, bestLapMs: 29_000 }));
    expect(p.results['saltglass-1']).toMatchObject({ bestTimeMs: 80_000, bestLapMs: 29_000 });
  });

  it('takes a first value when the stored one is 0 (none)', () => {
    const p = mergeOutcome(start(), outcome({ place: 5, timeMs: 70_000, bestLapMs: 25_000 }));
    expect(p.results['saltglass-1']).toEqual({ stars: 1, badge: false, bestPlace: 5, bestTimeMs: 70_000, bestLapMs: 25_000, coop: false });
  });

  it('makes coop sticky', () => {
    let p = mergeOutcome(start(), outcome({ mode: 'coop' }));
    p = mergeOutcome(p, outcome({ mode: 'solo' }));
    expect(p.results['saltglass-1']!.coop).toBe(true);
    expect(mergeOutcome(start(), outcome({ mode: 'coop-split' })).results['saltglass-1']!.coop).toBe(true);
  });

  it('updates stats: races, wins, coop races, duel points, orbs and distance', () => {
    const p = mergeOutcome(start(), outcome({ place: 1, mode: 'coop', orbs: 6, duel: { me: 3, partner: 1 } }), 4.2);
    expect(p.stats).toEqual({ races: 1, wins: 1, coopRaces: 1, duelWins: 1, duelLosses: 0, orbs: 6, distanceKm: 4.2 });
    const lost = mergeOutcome(p, outcome({ place: 4, duel: { me: 0, partner: 2 } }));
    expect(lost.stats).toMatchObject({ races: 2, wins: 1, duelWins: 1, duelLosses: 1, coopRaces: 1 });
    const tie = mergeOutcome(lost, outcome({ duel: { me: 2, partner: 2 } }));
    expect(tie.stats).toMatchObject({ races: 3, duelWins: 1, duelLosses: 1 });
  });

  it('is pure: the input profile is not changed', () => {
    const before = defaultProfile(() => 0);
    const snapshot = JSON.stringify(before);
    mergeOutcome(before, outcome({ mode: 'coop', duel: { me: 1, partner: 0 } }), 3);
    expect(JSON.stringify(before)).toBe(snapshot);
  });

  it('leaves other tracks alone', () => {
    const p1 = mergeOutcome(start(), outcome({ trackId: 'ochre-2', stars: 3 }));
    const p2 = mergeOutcome(p1, outcome({ trackId: 'saltglass-1', stars: 1 }));
    expect(p2.results['ochre-2']).toEqual(p1.results['ochre-2']);
  });
});
