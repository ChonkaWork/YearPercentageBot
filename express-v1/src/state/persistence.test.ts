import { describe, expect, it } from 'vitest';
import { createPersistence, KEY_BASE, keyFor, MemoryStorage, parseSlot, SAVE_VERSION } from './persistence';
import { defaultProfile } from './profile';
import { defaultSettings } from './settings';
import type { StorageLike } from '../shared/session';

/** Storage whose every call throws, as in a blocked browser. */
const throwingStorage: StorageLike = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('full');
  },
  removeItem: () => {
    throw new Error('blocked');
  },
};

describe('keys and slots', () => {
  it('uses the chuh keys, with an optional slot suffix', () => {
    expect(KEY_BASE).toEqual({ settings: 'chuh.settings', profile: 'chuh.profile', solo: 'chuh.solo', seat: 'chuh.seat' });
    expect(keyFor('settings', null)).toBe('chuh.settings');
    expect(keyFor('seat', 'a1')).toBe('chuh.seat.a1');
    expect(createPersistence({ slot: 'x9' }).keyOf('solo')).toBe('chuh.solo.x9');
  });

  it('accepts only 1 to 8 characters of a-z0-9 as a slot', () => {
    expect(parseSlot('abc123')).toBe('abc123');
    expect(parseSlot('a')).toBe('a');
    for (const bad of ['', 'ABC', 'a-b', 'way-too-long-slot', 'a b', 12, null, undefined]) expect(parseSlot(bad as unknown)).toBeNull();
    expect(createPersistence({ slot: '../etc' }).slot).toBeNull();
  });
});

describe('persistence round trip', () => {
  it('saves and loads settings and profile', () => {
    const storage = new MemoryStorage();
    const p = createPersistence({ storage });
    const settings = { ...defaultSettings(), name: 'Тарас', master: 0.5, musicSource: 'box' as const };
    const profile = { games: 4, wins: 1, best: 52, lastSeed: 99 };
    expect(p.saveSettings(settings)).toBe(true);
    expect(p.saveProfile(profile)).toBe(true);
    const again = createPersistence({ storage });
    expect(again.loadSettings()).toEqual(settings);
    expect(again.loadProfile()).toEqual(profile);
  });

  it('writes a versioned envelope', () => {
    const storage = new MemoryStorage();
    createPersistence({ storage }).saveProfile(defaultProfile());
    const env = JSON.parse(storage.getItem('chuh.profile')!);
    expect(env.saveVersion).toBe(SAVE_VERSION);
    expect(typeof env.savedAt).toBe('number');
    expect(env.data).toEqual(defaultProfile());
  });

  it('slots keep their data apart', () => {
    const storage = new MemoryStorage();
    createPersistence({ storage, slot: 'a' }).saveProfile({ games: 9, wins: 0, best: 0, lastSeed: 0 });
    expect(createPersistence({ storage, slot: 'b' }).loadProfile()).toEqual(defaultProfile());
    expect(createPersistence({ storage, slot: 'a' }).loadProfile().games).toBe(9);
    expect(createPersistence({ storage }).loadProfile()).toEqual(defaultProfile());
  });

  it('stores opaque solo and seat values with the same envelope', () => {
    const storage = new MemoryStorage();
    const p = createPersistence({ storage });
    expect(p.loadValue('solo')).toBeUndefined();
    p.saveValue('solo', 'encoded-game-text');
    p.saveValue('seat', { code: 'ABCD', token: 'f00d' });
    expect(createPersistence({ storage }).loadValue('solo')).toBe('encoded-game-text');
    expect(createPersistence({ storage }).loadValue('seat')).toEqual({ code: 'ABCD', token: 'f00d' });
    p.removeValue('solo');
    expect(p.loadValue('solo')).toBeUndefined();
  });

  it('resetAll removes profile and settings but keeps solo and seat', () => {
    const storage = new MemoryStorage();
    const p = createPersistence({ storage });
    p.saveProfile({ games: 1, wins: 1, best: 1, lastSeed: 1 });
    p.saveSettings({ ...defaultSettings(), master: 0.1 });
    p.saveValue('solo', 'keep me');
    p.resetAll();
    expect(storage.getItem('chuh.profile')).toBeNull();
    expect(storage.getItem('chuh.settings')).toBeNull();
    expect(p.loadValue('solo')).toBe('keep me');
    expect(p.loadProfile()).toEqual(defaultProfile());
    expect(p.loadSettings()).toEqual(defaultSettings());
  });
});

describe('corruption handling', () => {
  it('missing keys give defaults', () => {
    const p = createPersistence({ storage: new MemoryStorage() });
    expect(p.loadProfile()).toEqual(defaultProfile());
    expect(p.loadSettings()).toEqual(defaultSettings());
  });

  it('corrupted JSON falls back to defaults and never throws', () => {
    const storage = new MemoryStorage();
    storage.setItem('chuh.profile', '{not json');
    storage.setItem('chuh.settings', '');
    const p = createPersistence({ storage });
    expect(p.loadProfile()).toEqual(defaultProfile());
    expect(p.loadSettings()).toEqual(defaultSettings());
  });

  it('a value that is not an envelope is discarded', () => {
    const storage = new MemoryStorage();
    storage.setItem('chuh.profile', JSON.stringify({ games: 5 }));
    storage.setItem('chuh.settings', JSON.stringify([1, 2, 3]));
    storage.setItem('chuh.solo', JSON.stringify({ saveVersion: -1, data: 'x' }));
    const p = createPersistence({ storage });
    expect(p.loadProfile()).toEqual(defaultProfile());
    expect(p.loadSettings()).toEqual(defaultSettings());
    expect(p.loadValue('solo')).toBeUndefined();
  });

  it('a save from a newer build is ignored', () => {
    const storage = new MemoryStorage();
    storage.setItem('chuh.profile', JSON.stringify({ saveVersion: SAVE_VERSION + 1, savedAt: 0, data: { games: 50 } }));
    expect(createPersistence({ storage }).loadProfile()).toEqual(defaultProfile());
  });

  it('a save from an unknown old version with no migration is ignored', () => {
    const storage = new MemoryStorage();
    storage.setItem('chuh.profile', JSON.stringify({ saveVersion: 0, savedAt: 0, data: { games: 50 } }));
    expect(createPersistence({ storage }).loadProfile()).toEqual(defaultProfile());
  });

  it('wrongly typed fields inside a valid envelope are sanitised', () => {
    const storage = new MemoryStorage();
    storage.setItem('chuh.profile', JSON.stringify({ saveVersion: SAVE_VERSION, savedAt: 1, data: { games: 'lots', wins: 3, best: -2, lastSeed: 4 } }));
    storage.setItem('chuh.settings', JSON.stringify({ saveVersion: SAVE_VERSION, savedAt: 1, data: { master: 9, botLevel: 'expert', name: '' } }));
    const p = createPersistence({ storage });
    expect(p.loadProfile()).toEqual({ games: 0, wins: 3, best: 0, lastSeed: 4 });
    expect(p.loadSettings()).toEqual({ ...defaultSettings(), master: 1 });
  });

  it('a throwing storage degrades to defaults and reports failed saves', () => {
    const p = createPersistence({ storage: throwingStorage });
    expect(p.loadProfile()).toEqual(defaultProfile());
    expect(p.loadSettings()).toEqual(defaultSettings());
    expect(p.saveProfile(defaultProfile())).toBe(false);
    expect(p.saveSettings(defaultSettings())).toBe(false);
    expect(() => p.resetAll()).not.toThrow();
    expect(() => p.removeValue('solo')).not.toThrow();
    expect(p.loadValue('seat')).toBeUndefined();
  });
});
