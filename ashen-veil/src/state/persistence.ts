/**
 * Versioned, validated local persistence. Corrupted or incompatible saves are
 * discarded instead of crashing the game.
 */
import { hasCardDef } from '../content/cards';
import { ENEMY_DEFS } from '../content/enemies';
import { EVENT_DEFS } from '../content/events';
import { HEROES } from '../content/heroes';
import { RELIC_DEFS } from '../content/relics';
import { hasVialDef } from '../content/vials';
import { RUN_VERSION } from '../engine/run';
import type { CardInstance, Profile, RunState } from '../engine/types';
import { defaultProfile, sanitizeProfile } from './profile';
import { defaultSettings, sanitizeSettings, type Settings } from './settings';

export const SAVE_VERSION = 2;
export const KEYS = {
  run: 'ashenveil.run',
  profile: 'ashenveil.profile',
  settings: 'ashenveil.settings',
} as const;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface Envelope<T> {
  saveVersion: number;
  savedAt: number;
  data: T;
}

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

export function browserStorage(): StorageLike {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probe = '__ashenveil_probe__';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return window.localStorage;
    }
  } catch {
    // fall through to memory storage (private mode, blocked storage)
  }
  return new MemoryStorage();
}

function readEnvelope<T>(storage: StorageLike, key: string): Envelope<T> | null {
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Envelope<T>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.saveVersion !== 'number' || !('data' in parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeEnvelope<T>(storage: StorageLike, key: string, data: T): boolean {
  try {
    const env: Envelope<T> = { saveVersion: SAVE_VERSION, savedAt: Date.now(), data };
    storage.setItem(key, JSON.stringify(env));
    return true;
  } catch {
    return false;
  }
}

/** Migrations from older save versions, keyed by the version they upgrade from. */
const RUN_MIGRATIONS: Record<number, (data: unknown) => unknown> = {
  1: (data) => {
    if (!data || typeof data !== 'object') return data;
    const r = data as Record<string, any>;
    r.version = 2;
    r.dread = 0;
    r.vials = [];
    r.vialSlots = 3;
    r.vialPity = 0;
    if (r.stats && typeof r.stats === 'object') r.stats.vialsUsed = 0;
    if (r.reward && typeof r.reward === 'object') {
      r.reward.vial = null;
      r.reward.vialClaimed = false;
    }
    if (r.shop && typeof r.shop === 'object') r.shop.vials = [];
    return r;
  },
};

function migrate<T>(env: Envelope<T>): T | null {
  let version = env.saveVersion;
  let data: unknown = env.data;
  if (version > SAVE_VERSION) return null;
  while (version < SAVE_VERSION) {
    const step = RUN_MIGRATIONS[version];
    if (!step) return null;
    data = step(data);
    version++;
  }
  return data as T;
}

const validCards = (cards: unknown): cards is CardInstance[] =>
  Array.isArray(cards) &&
  cards.every((c) => c && typeof c === 'object' && typeof c.uid === 'string' && typeof c.id === 'string' && hasCardDef(c.id));

/** Structural validation of a saved run. Returns an error message or null. */
export function validateRun(run: unknown): string | null {
  if (!run || typeof run !== 'object') return 'not an object';
  const r = run as RunState;
  if (r.version !== RUN_VERSION) return 'incompatible run version';
  if (!(r.heroId in HEROES)) return 'unknown hero';
  if (typeof r.hp !== 'number' || typeof r.maxHp !== 'number' || r.maxHp <= 0) return 'bad hp';
  if (typeof r.gold !== 'number' || r.gold < 0) return 'bad gold';
  if (!validCards(r.deck)) return 'bad deck';
  if (!Array.isArray(r.relics) || !r.relics.every((id) => id in RELIC_DEFS)) return 'bad relics';
  if (!Array.isArray(r.vials) || !r.vials.every((id) => typeof id === 'string' && hasVialDef(id))) return 'bad vials';
  if (typeof r.dread !== 'number') return 'bad dread';
  if (!r.map || typeof r.map !== 'object' || !r.map.nodes) return 'bad map';
  if (r.currentNodeId && !r.map.nodes[r.currentNodeId]) return 'bad position';
  if (!['map', 'combat', 'reward', 'shop', 'rest', 'event', 'treasure', 'victory', 'defeat'].includes(r.room)) return 'bad room';
  if (r.room === 'combat') {
    const c = r.combat;
    if (!c) return 'missing combat';
    for (const pile of [c.draw, c.hand, c.discard, c.exhaust]) if (!validCards(pile)) return 'bad combat cards';
    if (!Array.isArray(c.enemies) || !c.enemies.every((e) => e && e.defId in ENEMY_DEFS)) return 'bad enemies';
  }
  if (r.room === 'event' && (!r.event || !(r.event.id in EVENT_DEFS))) return 'bad event';
  if (r.room === 'shop' && !r.shop) return 'missing shop';
  if (r.room === 'reward' && !r.reward) return 'missing reward';
  if (r.room === 'treasure' && !r.treasure) return 'missing treasure';
  return null;
}

export interface Persistence {
  loadRun(): RunState | null;
  saveRun(run: RunState): boolean;
  clearRun(): void;
  hasRun(): boolean;
  loadProfile(): Profile;
  saveProfile(p: Profile): boolean;
  loadSettings(): Settings;
  saveSettings(s: Settings): boolean;
  resetAll(): void;
}

export function createPersistence(storage: StorageLike = browserStorage()): Persistence {
  return {
    loadRun() {
      const env = readEnvelope<RunState>(storage, KEYS.run);
      if (!env) return null;
      const data = migrate(env);
      const err = data ? validateRun(data) : 'migration failed';
      if (err) {
        console.warn(`[ashen-veil] discarding invalid save: ${err}`);
        storage.removeItem(KEYS.run);
        return null;
      }
      return data;
    },
    saveRun(run) {
      if (run.room === 'victory' || run.room === 'defeat') {
        storage.removeItem(KEYS.run);
        return true;
      }
      return writeEnvelope(storage, KEYS.run, run);
    },
    clearRun() {
      storage.removeItem(KEYS.run);
    },
    hasRun() {
      return this.loadRun() !== null;
    },
    loadProfile() {
      const env = readEnvelope<Profile>(storage, KEYS.profile);
      return env ? sanitizeProfile(env.data) : defaultProfile();
    },
    saveProfile(p) {
      return writeEnvelope(storage, KEYS.profile, p);
    },
    loadSettings() {
      const env = readEnvelope<Settings>(storage, KEYS.settings);
      return env ? sanitizeSettings(env.data) : defaultSettings();
    },
    saveSettings(s) {
      return writeEnvelope(storage, KEYS.settings, s);
    },
    resetAll() {
      storage.removeItem(KEYS.run);
      storage.removeItem(KEYS.profile);
    },
  };
}

export { MemoryStorage };
