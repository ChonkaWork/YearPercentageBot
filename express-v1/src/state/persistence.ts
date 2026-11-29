/**
 * Versioned, validated local persistence (PLAN 5.7). Corrupted or incompatible saves are discarded
 * instead of crashing. Every storage access is wrapped: a missing or throwing storage degrades to
 * defaults and never throws into the game.
 */
import type { StorageLike } from '../shared/session';
import { sanitizeProfile, defaultProfile, type Profile } from './profile';
import { defaultSettings, sanitizeSettings, type Settings } from './settings';

export const SAVE_VERSION = 1;
export const KEY_BASE = {
  settings: 'chuh.settings',
  profile: 'chuh.profile',
  solo: 'chuh.solo',
  seat: 'chuh.seat',
} as const;
export type KeyBase = keyof typeof KEY_BASE;
const SLOT_PATTERN = /^[a-z0-9]{1,8}$/;

export class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

/** window.localStorage when it works (probed with a write), otherwise memory. Never throws. */
export function browserStorage(): StorageLike {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probe = '__chuh_probe__';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return window.localStorage;
    }
  } catch {
    // blocked or full storage: fall through to memory
  }
  return new MemoryStorage();
}

/** Validates a `?slot=` value (1 to 8 of a-z0-9). Anything else is no slot. */
export function parseSlot(raw: unknown): string | null {
  return typeof raw === 'string' && SLOT_PATTERN.test(raw) ? raw : null;
}

export function keyFor(base: KeyBase, slot: string | null): string {
  return slot ? `${KEY_BASE[base]}.${slot}` : KEY_BASE[base];
}

interface Envelope {
  saveVersion: number;
  savedAt: number;
  data: unknown;
}

/**
 * Migrations keyed by the version they upgrade from. Version 1 is the first shipped format, so the
 * table is empty; a save from an unknown version is discarded.
 */
export const MIGRATIONS: Record<number, (data: unknown) => unknown> = {};

function isEnvelope(v: unknown): v is Envelope {
  return (
    v !== null &&
    typeof v === 'object' &&
    Number.isInteger((v as Envelope).saveVersion) &&
    (v as Envelope).saveVersion >= 0 &&
    'data' in v
  );
}

/** Runs the migration chain. Undefined when the save is from a newer build or has no path. */
function migrate(env: Envelope): unknown {
  if (env.saveVersion > SAVE_VERSION) return undefined;
  let version = env.saveVersion;
  let data = env.data;
  while (version < SAVE_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) return undefined;
    data = step(data);
    version++;
  }
  return data;
}

/** Migrated payload of a stored envelope, or undefined when absent, corrupt or unusable. */
function loadData(storage: StorageLike, key: string): unknown {
  try {
    const raw = storage.getItem(key);
    if (!raw) return undefined;
    const env: unknown = JSON.parse(raw);
    if (!isEnvelope(env)) return undefined;
    return migrate(env);
  } catch {
    return undefined;
  }
}

function writeEnvelope(storage: StorageLike, key: string, data: unknown): boolean {
  try {
    const env: Envelope = { saveVersion: SAVE_VERSION, savedAt: Date.now(), data };
    storage.setItem(key, JSON.stringify(env));
    return true;
  } catch {
    return false;
  }
}

export interface PersistenceOptions {
  storage?: StorageLike;
  /** Validated with parseSlot; an invalid slot is treated as no slot. */
  slot?: string | null;
}

export interface Persistence {
  readonly slot: string | null;
  keyOf(base: KeyBase): string;
  /** Migrated payload stored under a key, or undefined when absent or unusable. Used for solo and seat. */
  loadValue(base: KeyBase): unknown;
  saveValue(base: KeyBase, data: unknown): boolean;
  removeValue(base: KeyBase): void;
  loadProfile(): Profile;
  saveProfile(profile: Profile): boolean;
  loadSettings(): Settings;
  saveSettings(settings: Settings): boolean;
  /** Removes the saved profile and settings for this slot. Solo and seat keys are left alone. */
  resetAll(): void;
}

export function createPersistence(opts: PersistenceOptions = {}): Persistence {
  const storage: StorageLike = opts.storage ?? browserStorage();
  const slot = parseSlot(opts.slot ?? null);
  const keyOf = (base: KeyBase): string => keyFor(base, slot);
  return {
    slot,
    keyOf,
    loadValue(base) {
      return loadData(storage, keyOf(base));
    },
    saveValue(base, data) {
      return writeEnvelope(storage, keyOf(base), data);
    },
    removeValue(base) {
      try {
        storage.removeItem(keyOf(base));
      } catch {
        // storage unavailable: nothing to remove
      }
    },
    loadProfile() {
      const data = loadData(storage, keyOf('profile'));
      return data === undefined ? defaultProfile() : sanitizeProfile(data);
    },
    saveProfile(profile) {
      return writeEnvelope(storage, keyOf('profile'), profile);
    },
    loadSettings() {
      const data = loadData(storage, keyOf('settings'));
      return data === undefined ? defaultSettings() : sanitizeSettings(data);
    },
    saveSettings(settings) {
      return writeEnvelope(storage, keyOf('settings'), settings);
    },
    resetAll() {
      for (const base of ['profile', 'settings'] as const) {
        try {
          storage.removeItem(keyOf(base));
        } catch {
          // storage unavailable: nothing to remove
        }
      }
    },
  };
}
