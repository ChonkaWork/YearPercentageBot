import { afterEach, describe, expect, it } from 'vitest';
import type { Profile } from '../shared/types';
import {
  browserStorage,
  createPersistence,
  keyFor,
  MemoryStorage,
  parseSlot,
  SAVE_VERSION,
  type StorageLike,
} from './persistence';
import { defaultProfile, type UnlockChecks } from './profile';
import { defaultSettings } from './settings';

const ENV = { isTouch: false, reducedMotion: false };
const UNLOCKS: UnlockChecks = {
  isCarUnlocked: (_r, id) => id === 'ember' || id === 'tidewing',
  isPaintUnlocked: (_r, paint) => paint < 4,
};
const PROFILE_KEY = 'afterglow.profile';
const SETTINGS_KEY = 'afterglow.settings';

class ThrowingStorage implements StorageLike {
  getItem(): string | null {
    throw new Error('getItem blocked');
  }
  setItem(): void {
    throw new Error('setItem blocked');
  }
  removeItem(): void {
    throw new Error('removeItem blocked');
  }
}

function envelope(saveVersion: number, data: unknown): string {
  return JSON.stringify({ saveVersion, savedAt: 0, data });
}

afterEach(() => {
  delete (globalThis as { window?: unknown }).window;
});

describe('save and load', () => {
  it('round-trips a profile and settings', () => {
    const storage = new MemoryStorage();
    const p = createPersistence({ storage });
    const profile: Profile = {
      ...defaultProfile(() => 0.5),
      nickname: 'Ada',
      carId: 'tidewing',
      paint: 2,
      results: { 'saltglass-1': { stars: 2, badge: true, bestPlace: 3, bestTimeMs: 91000, bestLapMs: 30000, coop: false } },
      stats: { races: 4, wins: 1, coopRaces: 1, duelWins: 2, duelLosses: 1, orbs: 30, distanceKm: 12.5 },
      lastRoomCode: 'K7MQ',
    };
    expect(p.saveProfile(profile)).toBe(true);
    expect(p.loadProfile(UNLOCKS)).toEqual(profile);

    const settings = { ...defaultSettings(ENV), master: 0.3, muted: true, controlScheme: 'slide' as const };
    expect(p.saveSettings(settings)).toBe(true);
    expect(p.loadSettings(ENV)).toEqual(settings);
  });

  it('writes a versioned envelope', () => {
    const storage = new MemoryStorage();
    createPersistence({ storage }).saveProfile(defaultProfile());
    const env = JSON.parse(storage.getItem(PROFILE_KEY)!);
    expect(env.saveVersion).toBe(SAVE_VERSION);
    expect(typeof env.savedAt).toBe('number');
    expect(env.data.version).toBe(1);
  });

  it('returns defaults for corrupted JSON instead of throwing', () => {
    const storage = new MemoryStorage();
    storage.setItem(PROFILE_KEY, '{not json');
    storage.setItem(SETTINGS_KEY, '[1,');
    const p = createPersistence({ storage });
    expect(p.loadProfile(UNLOCKS).nickname).toMatch(/^Racer\d{2}$/);
    expect(p.loadSettings(ENV)).toEqual(defaultSettings(ENV));
  });

  it('returns defaults for envelopes that are not envelopes', () => {
    const storage = new MemoryStorage();
    const p = createPersistence({ storage });
    for (const raw of ['null', '42', '"text"', '{}', envelope(-1, {}), envelope(1.5, {}), JSON.stringify({ saveVersion: 1 })]) {
      storage.setItem(PROFILE_KEY, raw);
      expect(p.loadProfile(UNLOCKS).stats.races).toBe(0);
    }
  });

  it('sanitizes wrong types in every profile field', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      PROFILE_KEY,
      envelope(1, {
        nickname: 42,
        carId: 'nobody',
        paint: 'red',
        results: {
          'saltglass-1': 'bad',
          'saltglass-2': {
            stars: 'many',
            badge: 'yes',
            bestPlace: -3,
            bestTimeMs: 1e15,
            bestLapMs: null,
            coop: 1,
          },
        },
        stats: { races: -1, wins: 'a', coopRaces: 2.9, duelWins: null, duelLosses: 3, orbs: 1e12, distanceKm: 'far' },
        lastRoomCode: 12,
      }),
    );
    const prof = createPersistence({ storage }).loadProfile(UNLOCKS);
    expect(prof.nickname).toMatch(/^Racer\d{2}$/);
    expect(prof.carId).toBe('ember');
    expect(prof.paint).toBe(0);
    expect(prof.results).toEqual({
      'saltglass-2': { stars: 0, badge: false, bestPlace: 0, bestTimeMs: 86_400_000, bestLapMs: 0, coop: false },
    });
    expect(prof.stats).toEqual({ races: 0, wins: 0, coopRaces: 2, duelWins: 0, duelLosses: 3, orbs: 1_000_000_000, distanceKm: 0 });
    expect(prof.lastRoomCode).toBe('');
  });

  it('sanitizes wrong types in every settings field', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      SETTINGS_KEY,
      envelope(1, {
        master: '0.5',
        music: null,
        sfx: [1],
        muted: 'yes',
        controlScheme: 'joystick',
        autoAccel: 1,
        quality: 'ultra',
        reducedMotion: 'no',
        forceRotate: 0,
        autoFullscreen: 'on',
        haptics: null,
        showFps: 'true',
        hintsSeen: 1,
      }),
    );
    expect(createPersistence({ storage }).loadSettings(ENV)).toEqual(defaultSettings(ENV));
  });

  it('drops unknown track ids and keeps valid ones', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      PROFILE_KEY,
      envelope(1, { results: { 'nowhere-9': { stars: 3 }, 'ochre-1': { stars: 2 }, 'constructor': { stars: 3 } } }),
    );
    const prof = createPersistence({ storage }).loadProfile(UNLOCKS);
    expect(Object.keys(prof.results)).toEqual(['ochre-1']);
    expect(prof.results['ochre-1']!.stars).toBe(2);
  });

  it('falls back to the starter car and paint when they are locked', () => {
    const storage = new MemoryStorage();
    storage.setItem(PROFILE_KEY, envelope(1, { carId: 'halcyon', paint: 7 }));
    const prof = createPersistence({ storage }).loadProfile(UNLOCKS);
    expect(prof.carId).toBe('ember');
    expect(prof.paint).toBe(0);
    storage.setItem(PROFILE_KEY, envelope(1, { carId: 'tidewing', paint: 3 }));
    const ok = createPersistence({ storage }).loadProfile(UNLOCKS);
    expect(ok.carId).toBe('tidewing');
    expect(ok.paint).toBe(3);
  });

  it('migrates the pre-release 0 -> 1 profile shape', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      PROFILE_KEY,
      envelope(0, { stars: { 'saltglass-1': 2, 'saltglass-2': 9, 'bogus-1': 3 }, name: 'Old Timer' }),
    );
    const prof = createPersistence({ storage }).loadProfile(UNLOCKS);
    expect(prof.nickname).toBe('Old Timer');
    expect(prof.results['saltglass-1']).toEqual({ stars: 2, badge: false, bestPlace: 0, bestTimeMs: 0, bestLapMs: 0, coop: false });
    expect(prof.results['saltglass-2']!.stars).toBe(3);
    expect(Object.keys(prof.results)).toEqual(['saltglass-1', 'saltglass-2']);
  });

  it('discards a save from a future version', () => {
    const storage = new MemoryStorage();
    storage.setItem(PROFILE_KEY, envelope(SAVE_VERSION + 1, { nickname: 'Future', runs: 99 }));
    storage.setItem(SETTINGS_KEY, envelope(SAVE_VERSION + 1, { master: 0.1 }));
    const p = createPersistence({ storage });
    expect(p.loadProfile(UNLOCKS).nickname).not.toBe('Future');
    expect(p.loadSettings(ENV).master).toBe(defaultSettings(ENV).master);
  });
});

describe('storage failures', () => {
  it('never throws when storage throws on every call', () => {
    const p = createPersistence({ storage: new ThrowingStorage() });
    expect(p.loadProfile(UNLOCKS)).toEqual(expect.objectContaining({ version: 1, results: {} }));
    expect(p.loadSettings(ENV)).toEqual(defaultSettings(ENV));
    expect(p.saveProfile(defaultProfile())).toBe(false);
    expect(p.saveSettings(defaultSettings(ENV))).toBe(false);
    expect(() => p.resetAll()).not.toThrow();
  });

  it('returns defaults when only getItem throws', () => {
    const storage: StorageLike = {
      getItem() {
        throw new Error('read blocked');
      },
      setItem() {},
      removeItem() {},
    };
    const p = createPersistence({ storage });
    expect(p.loadProfile(UNLOCKS).nickname).toMatch(/^Racer\d{2}$/);
    expect(p.saveProfile(defaultProfile())).toBe(true);
  });

  it('browserStorage falls back to memory when there is no window', () => {
    expect(browserStorage()).toBeInstanceOf(MemoryStorage);
  });

  it('browserStorage uses a working localStorage', () => {
    const ls = new MemoryStorage();
    (globalThis as { window?: unknown }).window = { localStorage: ls };
    expect(browserStorage()).toBe(ls);
  });

  it('browserStorage falls back to memory when localStorage throws on write', () => {
    (globalThis as { window?: unknown }).window = { localStorage: new ThrowingStorage() };
    expect(browserStorage()).toBeInstanceOf(MemoryStorage);
  });

  it('browserStorage falls back to memory when reading localStorage throws', () => {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      get() {
        throw new Error('storage access denied');
      },
    });
    expect(browserStorage()).toBeInstanceOf(MemoryStorage);
  });
});

describe('slots', () => {
  it('keeps two slots in one storage apart', () => {
    const storage = new MemoryStorage();
    const a = createPersistence({ storage, slot: 'a' });
    const b = createPersistence({ storage, slot: 'b' });
    const plain = createPersistence({ storage });
    expect(a.profileKey).toBe('afterglow.profile.a');
    expect(b.settingsKey).toBe('afterglow.settings.b');

    a.saveProfile({ ...defaultProfile(() => 0), nickname: 'Alice' });
    b.saveProfile({ ...defaultProfile(() => 0), nickname: 'Bob' });
    expect(a.loadProfile(UNLOCKS).nickname).toBe('Alice');
    expect(b.loadProfile(UNLOCKS).nickname).toBe('Bob');
    expect(plain.loadProfile(UNLOCKS).nickname).toMatch(/^Racer\d{2}$/);
  });

  it('treats an invalid slot as no slot', () => {
    expect(createPersistence({ storage: new MemoryStorage(), slot: 'Bad Slot!' }).profileKey).toBe(PROFILE_KEY);
    expect(keyFor('settings', null)).toBe(SETTINGS_KEY);
  });

  it('parseSlot accepts a-z0-9 up to 8 characters only', () => {
    expect(parseSlot('a')).toBe('a');
    expect(parseSlot('k7mq2x9z')).toBe('k7mq2x9z');
    expect(parseSlot('k7mq2x9zz')).toBeNull();
    expect(parseSlot('')).toBeNull();
    expect(parseSlot('A')).toBeNull();
    expect(parseSlot('a.b')).toBeNull();
    expect(parseSlot(undefined)).toBeNull();
  });

  it('resetAll removes only the current slot', () => {
    const storage = new MemoryStorage();
    const a = createPersistence({ storage, slot: 'a' });
    const b = createPersistence({ storage, slot: 'b' });
    a.saveProfile(defaultProfile());
    b.saveProfile(defaultProfile());
    a.resetAll();
    expect(storage.getItem('afterglow.profile.a')).toBeNull();
    expect(storage.getItem('afterglow.profile.b')).not.toBeNull();
  });
});
