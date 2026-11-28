import { create } from 'zustand';
import { CAR_IDS, PAINT_COUNT } from '../shared/constants';
import type { CarId, Profile, RaceOutcome, RegionId, Settings, TrackId } from '../shared/types';
import { createPersistence, type Persistence, type StorageLike } from './persistence';
import {
  defaultProfile,
  FALLBACK_UNLOCKS,
  mergeOutcome,
  randomNickname,
  sanitizeNickname,
  sanitizeRoomCode,
  type UnlockChecks,
} from './profile';
import { defaultSettings, detectSettingsEnv, sanitizeSettings, type SettingsEnv } from './settings';

/** Same shape as the return type of content `newUnlocks` (state may not import content). */
export interface Unlocks {
  regions: RegionId[];
  tracks: TrackId[];
  cars: CarId[];
  paints: number[];
}

export type Screen = 'title' | 'campaign' | 'garage' | 'settings' | 'multiplayer' | 'room' | 'race' | 'results';
export interface RaceRequest {
  trackId: TrackId;
  mode: 'solo' | 'coop';
  nonce: number;
}
export interface GameStore {
  screen: Screen;
  profile: Profile;
  settings: Settings;
  raceRequest: RaceRequest | null;
  lastOutcome: RaceOutcome | null;
  lastUnlocks: Unlocks | null;
  toast: string | null;
  nav(screen: Screen): void;
  requestRace(trackId: TrackId, mode: 'solo' | 'coop'): void; // sets raceRequest, nav('race')
  commitOutcome(outcome: RaceOutcome, unlocks: Unlocks | null): void; // merges into profile (max), saves, nav('results')
  setNickname(n: string): void;
  selectCar(id: CarId): void;
  selectPaint(p: number): void;
  updateSettings(patch: Partial<Settings>): void;
  setLastRoomCode(code: string): void;
  showToast(t: string | null): void;
  resetProfile(): void;
}

export const SAVE_DEBOUNCE_MS = 300;

export interface GameInit {
  /** From `?slot=` (validated by parseSlot). Null or omitted means the unsuffixed keys. */
  slot?: string | null;
  /** Defaults to browserStorage(), which falls back to memory. */
  storage?: StorageLike;
  /** Device facts for settings defaults; usually detectSettingsEnv(). */
  env?: SettingsEnv;
  /** Campaign unlock rules (content/campaign.ts). */
  unlocks: UnlockChecks;
  /** Total race length in km for the distanceKm stat. Defaults to 0. */
  raceKm?: (trackId: TrackId) => number;
}

interface Active {
  persistence: Persistence | null;
  env: SettingsEnv;
  unlocks: UnlockChecks;
  raceKm: (trackId: TrackId) => number;
}

// Until initGame runs, nothing is persisted and the starter car and paint are the only unlocks.
let active: Active = {
  persistence: null,
  env: detectSettingsEnv(),
  unlocks: FALLBACK_UNLOCKS,
  raceKm: () => 0,
};

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let nonce = 0;

function persistNow(): void {
  if (saveTimer !== null) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  const p = active.persistence;
  if (!p) return;
  const { profile, settings } = useGame.getState();
  try {
    p.saveProfile(profile);
    p.saveSettings(settings);
  } catch {
    // a failed save never throws into the game
  }
}

function scheduleSave(): void {
  if (!active.persistence) return;
  if (saveTimer !== null) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    persistNow();
  }, SAVE_DEBOUNCE_MS);
}

/** Writes any debounced save now. Call on pagehide or visibilitychange. */
export function flushSaves(): void {
  if (saveTimer !== null) persistNow();
}

/**
 * Binds the store to one storage slot and loads its profile and settings. Call once at
 * startup (main.tsx) before rendering. Calling it again switches slot and flushes pending saves first.
 */
export function initGame(init: GameInit): void {
  flushSaves();
  const env = init.env ?? detectSettingsEnv();
  const persistence = createPersistence({ storage: init.storage, slot: init.slot ?? null });
  active = {
    persistence,
    env,
    unlocks: init.unlocks,
    raceKm: init.raceKm ?? (() => 0),
  };
  let profile: Profile;
  let settings: Settings;
  try {
    profile = persistence.loadProfile(init.unlocks);
    settings = persistence.loadSettings(env);
  } catch {
    profile = defaultProfile();
    settings = defaultSettings(env);
  }
  // The subscription below schedules a save, so sanitized data is written back.
  useGame.setState({ profile, settings });
}

export const useGame = create<GameStore>((set, get) => ({
  screen: 'title',
  profile: defaultProfile(),
  settings: defaultSettings(active.env),
  raceRequest: null,
  lastOutcome: null,
  lastUnlocks: null,
  toast: null,
  nav: (screen) => set({ screen }),
  requestRace: (trackId, mode) => set({ raceRequest: { trackId, mode, nonce: ++nonce }, screen: 'race' }),
  commitOutcome: (outcome, unlocks) =>
    set((s) => ({
      profile: mergeOutcome(s.profile, outcome, active.raceKm(outcome.trackId)),
      lastOutcome: outcome,
      lastUnlocks: unlocks,
      screen: 'results',
    })),
  setNickname: (n) =>
    set((s) => ({ profile: { ...s.profile, nickname: sanitizeNickname(n) ?? randomNickname() } })),
  selectCar: (carId) => {
    const s = get();
    if (!(CAR_IDS as readonly string[]).includes(carId)) return;
    if (!active.unlocks.isCarUnlocked(s.profile.results, carId)) return;
    set({ profile: { ...s.profile, carId } });
  },
  selectPaint: (paint) => {
    const s = get();
    if (!Number.isInteger(paint) || paint < 0 || paint >= PAINT_COUNT) return;
    if (!active.unlocks.isPaintUnlocked(s.profile.results, paint)) return;
    set({ profile: { ...s.profile, paint } });
  },
  updateSettings: (patch) =>
    set((s) => ({ settings: sanitizeSettings({ ...s.settings, ...patch }, active.env) })),
  setLastRoomCode: (code) => set((s) => ({ profile: { ...s.profile, lastRoomCode: sanitizeRoomCode(code) } })),
  showToast: (toast) => set({ toast }),
  resetProfile: () => set({ profile: defaultProfile() }),
}));

useGame.subscribe((state, prev) => {
  if (state.profile !== prev.profile || state.settings !== prev.settings) scheduleSave();
});
