// The client store (PLAN 5.7): settings, profile, screen and the current session snapshot.
// Only settings and profile are persisted. The debounced save is flushed on pagehide by the app.
import { create } from 'zustand';
import type { Session2Snapshot, SessionSnapshot, StorageLike } from '../shared/session';
import { createPersistence, type Persistence } from './persistence';
import { defaultProfile, recordGame as countGame, type GameRecord, type Profile } from './profile';
import { defaultSettings, sanitizeSettings, type Settings } from './settings';

/** Screens of PLAN 5.1. */
export type Screen = 'title' | 'lobby' | 'game' | 'results' | 'howto' | 'settings'
  | 'game2' | 'results2' | 'howto2';   // night ruleset (PLAN-V2 3.4)

export interface GameStore {
  screen: Screen;
  settings: Settings;
  profile: Profile;
  session: SessionSnapshot | null;
  /** Snapshot of a night game (PLAN-V2 3.4); `session` stays for pax. */
  session2: Session2Snapshot | null;
  nav(screen: Screen): void;
  /** Merges a patch into the settings, sanitised. */
  updateSettings(patch: Partial<Settings>): void;
  /** Counts a finished game in the profile. */
  recordGame(game: GameRecord): void;
  setSession(session: SessionSnapshot | null): void;
  setSession2(session: Session2Snapshot | null): void;
  /** Resets settings and profile to their defaults and saves them at once. */
  resetAll(): void;
}

export const SAVE_DEBOUNCE_MS = 300;

export interface StateInit {
  /** From `?slot=` (validated by parseSlot). Null or omitted means the unsuffixed keys. */
  slot?: string | null;
  /** Defaults to browserStorage(), which falls back to memory. */
  storage?: StorageLike;
}

interface Active {
  persistence: Persistence | null;
}

const active: Active = { persistence: null };
let saveTimer: ReturnType<typeof setTimeout> | null = null;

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

/** Writes any debounced save now. Call on pagehide and visibilitychange (hidden). */
export function flushSaves(): void {
  if (saveTimer !== null) persistNow();
}

/**
 * Binds the store to one storage slot and loads its profile and settings. Call once at startup
 * (main.tsx) before rendering. Calling it again switches slot and flushes pending saves first.
 */
export function initState(init: StateInit = {}): void {
  flushSaves();
  const persistence = createPersistence({ storage: init.storage, slot: init.slot ?? null });
  active.persistence = persistence;
  let profile: Profile;
  let settings: Settings;
  try {
    profile = persistence.loadProfile();
    settings = persistence.loadSettings();
  } catch {
    profile = defaultProfile();
    settings = defaultSettings();
  }
  // The subscription below schedules a save, so the sanitised data is written back.
  useGame.setState({ profile, settings });
}

export const useGame = create<GameStore>((set) => ({
  screen: 'title',
  settings: defaultSettings(),
  profile: defaultProfile(),
  session: null,
  session2: null,
  nav: (screen) => set({ screen }),
  updateSettings: (patch) => set((s) => ({ settings: sanitizeSettings({ ...s.settings, ...patch }) })),
  recordGame: (game) => set((s) => ({ profile: countGame(s.profile, game) })),
  setSession: (session) => set({ session }),
  setSession2: (session2) => set({ session2 }),
  resetAll: () => {
    active.persistence?.resetAll();
    set({ settings: defaultSettings(), profile: defaultProfile() });
    if (active.persistence) persistNow();
  },
}));

useGame.subscribe((state, prev) => {
  if (state.profile !== prev.profile || state.settings !== prev.settings) scheduleSave();
});
