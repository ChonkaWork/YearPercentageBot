import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RaceOutcome } from '../shared/types';
import { flushSaves, initGame, SAVE_DEBOUNCE_MS, useGame } from './store';
import { MemoryStorage, type StorageLike } from './persistence';
import type { UnlockChecks } from './profile';

const ENV = { isTouch: false, reducedMotion: false };
const UNLOCKS: UnlockChecks = {
  isCarUnlocked: (_r, id) => id === 'ember' || id === 'tidewing',
  isPaintUnlocked: (_r, paint) => paint < 4,
};
const PROFILE_KEY = 'afterglow.profile';
const SETTINGS_KEY = 'afterglow.settings';
const NICK = /^Racer\d{2}$/;

class ThrowingStorage implements StorageLike {
  getItem(): string | null {
    throw new Error('blocked');
  }
  setItem(): void {
    throw new Error('blocked');
  }
  removeItem(): void {
    throw new Error('blocked');
  }
}

function outcome(o: Partial<RaceOutcome> = {}): RaceOutcome {
  return {
    trackId: 'saltglass-1',
    mode: 'solo',
    rows: [],
    place: 2,
    teamPlace: 2,
    stars: 2,
    badge: false,
    tandem: false,
    timeMs: 90_000,
    bestLapMs: 30_000,
    orbs: 5,
    orbsTotal: 10,
    duel: null,
    ...o,
  };
}

function stored(storage: MemoryStorage, key: string): any {
  const raw = storage.getItem(key);
  return raw === null ? null : JSON.parse(raw).data;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('debounced saves', () => {
  it('waits 300 ms after the last change before writing', () => {
    const storage = new MemoryStorage();
    initGame({ storage, env: ENV, unlocks: UNLOCKS });
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS); // flush the save scheduled by initGame
    expect(SAVE_DEBOUNCE_MS).toBe(300);
    expect(stored(storage, SETTINGS_KEY).master).toBe(0.8);

    useGame.getState().updateSettings({ master: 0.5 });
    vi.advanceTimersByTime(299);
    expect(stored(storage, SETTINGS_KEY).master).toBe(0.8);
    vi.advanceTimersByTime(1);
    expect(stored(storage, SETTINGS_KEY).master).toBe(0.5);
  });

  it('restarts the window on each change', () => {
    const storage = new MemoryStorage();
    initGame({ storage, env: ENV, unlocks: UNLOCKS });
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS);
    const before = storage.getItem(SETTINGS_KEY);

    useGame.getState().updateSettings({ master: 0.4 });
    vi.advanceTimersByTime(200);
    useGame.getState().updateSettings({ master: 0.3 });
    vi.advanceTimersByTime(200);
    expect(storage.getItem(SETTINGS_KEY)).toBe(before);
    vi.advanceTimersByTime(100);
    expect(stored(storage, SETTINGS_KEY).master).toBe(0.3);
  });

  it('flushSaves writes immediately', () => {
    const storage = new MemoryStorage();
    initGame({ storage, env: ENV, unlocks: UNLOCKS });
    useGame.getState().setNickname('Flush');
    flushSaves();
    expect(stored(storage, PROFILE_KEY).nickname).toBe('Flush');
  });

  it('does not save a screen change', () => {
    const storage = new MemoryStorage();
    initGame({ storage, env: ENV, unlocks: UNLOCKS });
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS);
    storage.removeItem(PROFILE_KEY);
    useGame.getState().nav('garage');
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS);
    expect(storage.getItem(PROFILE_KEY)).toBeNull();
  });
});

describe('commitOutcome', () => {
  it('merges the race into the profile, navigates to results and saves', () => {
    const storage = new MemoryStorage();
    initGame({ storage, env: ENV, unlocks: UNLOCKS, raceKm: () => 4.5 });
    const o = outcome({ stars: 2, place: 2 });
    useGame.getState().commitOutcome(o, null);

    const s = useGame.getState();
    expect(s.screen).toBe('results');
    expect(s.lastOutcome).toBe(o);
    expect(s.profile.results['saltglass-1']).toMatchObject({ stars: 2, bestPlace: 2 });
    expect(s.profile.stats).toMatchObject({ races: 1, orbs: 5, distanceKm: 4.5 });

    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS);
    expect(stored(storage, PROFILE_KEY).results['saltglass-1'].stars).toBe(2);
  });

  it('never lowers stars across two races', () => {
    initGame({ storage: new MemoryStorage(), env: ENV, unlocks: UNLOCKS });
    useGame.getState().commitOutcome(outcome({ stars: 3 }), null);
    useGame.getState().commitOutcome(outcome({ stars: 1, place: 6 }), null);
    expect(useGame.getState().profile.results['saltglass-1']).toMatchObject({ stars: 3, bestPlace: 2 });
  });
});

describe('initGame and slots', () => {
  it('loads a stored profile and settings', () => {
    const storage = new MemoryStorage();
    storage.setItem(PROFILE_KEY, JSON.stringify({ saveVersion: 1, savedAt: 0, data: { nickname: 'Saved', carId: 'tidewing' } }));
    storage.setItem(SETTINGS_KEY, JSON.stringify({ saveVersion: 1, savedAt: 0, data: { muted: true } }));
    initGame({ storage, env: ENV, unlocks: UNLOCKS });
    expect(useGame.getState().profile).toMatchObject({ nickname: 'Saved', carId: 'tidewing' });
    expect(useGame.getState().settings.muted).toBe(true);
  });

  it('keeps two slots apart', () => {
    const storage = new MemoryStorage();
    initGame({ storage, slot: 'a', env: ENV, unlocks: UNLOCKS });
    useGame.getState().setNickname('Alice');
    flushSaves();

    initGame({ storage, slot: 'b', env: ENV, unlocks: UNLOCKS });
    expect(useGame.getState().profile.nickname).toMatch(NICK);
    useGame.getState().setNickname('Bob');
    flushSaves();

    initGame({ storage, slot: 'a', env: ENV, unlocks: UNLOCKS });
    expect(useGame.getState().profile.nickname).toBe('Alice');
    initGame({ storage, slot: 'b', env: ENV, unlocks: UNLOCKS });
    expect(useGame.getState().profile.nickname).toBe('Bob');
  });

  it('flushes the previous slot before switching', () => {
    const storage = new MemoryStorage();
    initGame({ storage, slot: 'a', env: ENV, unlocks: UNLOCKS });
    useGame.getState().setNickname('Pending');
    initGame({ storage, slot: 'b', env: ENV, unlocks: UNLOCKS });
    expect(stored(storage, 'afterglow.profile.a').nickname).toBe('Pending');
  });
});

describe('storage that is missing or throws', () => {
  it('works with a throwing storage and never throws into the game', () => {
    initGame({ storage: new ThrowingStorage(), env: ENV, unlocks: UNLOCKS });
    expect(() => {
      useGame.getState().updateSettings({ master: 0.2 });
      useGame.getState().commitOutcome(outcome(), null);
      vi.advanceTimersByTime(SAVE_DEBOUNCE_MS);
      flushSaves();
    }).not.toThrow();
    expect(useGame.getState().settings.master).toBe(0.2);
    expect(useGame.getState().profile.results['saltglass-1']).toBeDefined();
  });

  it('works without any storage argument (no window in node)', () => {
    initGame({ env: ENV, unlocks: UNLOCKS });
    useGame.getState().setNickname('Memo');
    expect(() => flushSaves()).not.toThrow();
    expect(useGame.getState().profile.nickname).toBe('Memo');
  });

  it('keeps working in memory before initGame is called', () => {
    initGame({ storage: new MemoryStorage(), env: ENV, unlocks: UNLOCKS });
    useGame.getState().selectPaint(1);
    expect(useGame.getState().profile.paint).toBe(1);
  });
});

describe('actions', () => {
  beforeEach(() => {
    initGame({ storage: new MemoryStorage(), env: ENV, unlocks: UNLOCKS });
  });

  it('requestRace sets the request and goes to the race screen', () => {
    useGame.getState().requestRace('saltglass-2', 'coop');
    const s = useGame.getState();
    expect(s.screen).toBe('race');
    expect(s.raceRequest).toMatchObject({ trackId: 'saltglass-2', mode: 'coop' });
    expect(typeof s.raceRequest!.nonce).toBe('number');
  });

  it('setNickname sanitises and falls back to a default when empty', () => {
    useGame.getState().setNickname('  Zed\u0007 ');
    expect(useGame.getState().profile.nickname).toBe('Zed');
    useGame.getState().setNickname('abcdefghijklmnop');
    expect(useGame.getState().profile.nickname).toBe('abcdefghijkl');
    useGame.getState().setNickname('\u0001 ');
    expect(useGame.getState().profile.nickname).toMatch(NICK);
  });

  it('selectCar ignores locked and unknown cars', () => {
    useGame.getState().selectCar('halcyon');
    expect(useGame.getState().profile.carId).toBe('ember');
    useGame.getState().selectCar('nope' as never);
    expect(useGame.getState().profile.carId).toBe('ember');
    useGame.getState().selectCar('tidewing');
    expect(useGame.getState().profile.carId).toBe('tidewing');
  });

  it('selectPaint ignores locked and out-of-range paints', () => {
    useGame.getState().selectPaint(5);
    useGame.getState().selectPaint(12);
    useGame.getState().selectPaint(1.5);
    expect(useGame.getState().profile.paint).toBe(0);
    useGame.getState().selectPaint(2);
    expect(useGame.getState().profile.paint).toBe(2);
  });

  it('setLastRoomCode stores a valid code and clears an invalid one', () => {
    useGame.getState().setLastRoomCode('k7mq');
    expect(useGame.getState().profile.lastRoomCode).toBe('K7MQ');
    useGame.getState().setLastRoomCode('too long');
    expect(useGame.getState().profile.lastRoomCode).toBe('');
  });

  it('updateSettings clamps the patch', () => {
    useGame.getState().updateSettings({ master: 9, controlScheme: 'slide' });
    expect(useGame.getState().settings).toMatchObject({ master: 1, controlScheme: 'slide' });
  });

  it('resetProfile restores the defaults and keeps settings', () => {
    useGame.getState().commitOutcome(outcome(), null);
    useGame.getState().updateSettings({ sfx: 0.1 });
    useGame.getState().resetProfile();
    expect(useGame.getState().profile.results).toEqual({});
    expect(useGame.getState().settings.sfx).toBe(0.1);
  });

  it('showToast and nav update the screen state without touching the profile', () => {
    const before = useGame.getState().profile;
    useGame.getState().showToast('Saved');
    useGame.getState().nav('garage');
    expect(useGame.getState().toast).toBe('Saved');
    expect(useGame.getState().screen).toBe('garage');
    expect(useGame.getState().profile).toBe(before);
  });
});
