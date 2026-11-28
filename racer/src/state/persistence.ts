/**
 * Versioned, validated local persistence (PLAN 2.8). Corrupted or incompatible saves are
 * discarded instead of crashing. Every storage access is wrapped: a missing or throwing
 * storage degrades to defaults and never throws into the game.
 */
import type { Profile, Settings } from '../shared/types';
import { defaultProfile, sanitizeProfile, type UnlockChecks } from './profile';
import { defaultSettings, sanitizeSettings, type SettingsEnv } from './settings';

export const SAVE_VERSION = 1;
export const KEY_BASE = {
  profile: 'afterglow.profile',
  settings: 'afterglow.settings',
} as const;
const SLOT_PATTERN = /^[a-z0-9]{1,8}$/;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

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
      const probe = '__afterglow_probe__';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return window.localStorage;
    }
  } catch {
    // blocked or full storage: fall through to memory
  }
  return new MemoryStorage();
}

/** Validates a `?slot=` value. Anything else is no slot. */
export function parseSlot(raw: unknown): string | null {
  return typeof raw === 'string' && SLOT_PATTERN.test(raw) ? raw : null;
}

export function keyFor(base: keyof typeof KEY_BASE, slot: string | null): string {
  return slot ? `${KEY_BASE[base]}.${slot}` : KEY_BASE[base];
}

interface Envelope {
  saveVersion: number;
  savedAt: number;
  data: unknown;
}

/**
 * Migrations keyed by the version they upgrade from. Each step only touches its own
 * fields; sanitizers run after the whole chain, so steps may leave gaps.
 */
export const MIGRATIONS: Record<number, (data: unknown) => unknown> = {
  // 0 -> 1: pre-release profile `{ stars: Record<trackId, number>, name: string }`.
  0: (data) => {
    const d = (data !== null && typeof data === 'object' ? data : {}) as { stars?: unknown; name?: unknown };
    const results: Record<string, unknown> = {};
    if (d.stars !== null && typeof d.stars === 'object') {
      for (const [id, stars] of Object.entries(d.stars as Record<string, unknown>)) {
        results[id] = { stars, badge: false, bestPlace: 0, bestTimeMs: 0, bestLapMs: 0, coop: false };
      }
    }
    return { version: 1, nickname: d.name, results };
  },
};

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

/** Migrated payload of a stored envelope, or undefined when absent or unusable. */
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

function removeKey(storage: StorageLike, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // storage unavailable: nothing to remove
  }
}

export interface PersistenceOptions {
  storage?: StorageLike;
  /** Validated with parseSlot; an invalid slot is treated as no slot. */
  slot?: string | null;
}

export interface Persistence {
  readonly slot: string | null;
  readonly profileKey: string;
  readonly settingsKey: string;
  loadProfile(unlocks: UnlockChecks): Profile;
  saveProfile(profile: Profile): boolean;
  loadSettings(env: SettingsEnv): Settings;
  saveSettings(settings: Settings): boolean;
  /** Removes the saved profile and settings for this slot. */
  resetAll(): void;
}

export function createPersistence(opts: PersistenceOptions = {}): Persistence {
  const storage = opts.storage ?? browserStorage();
  const slot = parseSlot(opts.slot ?? null);
  const profileKey = keyFor('profile', slot);
  const settingsKey = keyFor('settings', slot);
  return {
    slot,
    profileKey,
    settingsKey,
    loadProfile(unlocks) {
      const data = loadData(storage, profileKey);
      return data === undefined ? defaultProfile() : sanitizeProfile(data, unlocks);
    },
    saveProfile(profile) {
      return writeEnvelope(storage, profileKey, profile);
    },
    loadSettings(env) {
      const data = loadData(storage, settingsKey);
      return data === undefined ? defaultSettings(env) : sanitizeSettings(data, env);
    },
    saveSettings(settings) {
      return writeEnvelope(storage, settingsKey, settings);
    },
    resetAll() {
      removeKey(storage, profileKey);
      removeKey(storage, settingsKey);
    },
  };
}
