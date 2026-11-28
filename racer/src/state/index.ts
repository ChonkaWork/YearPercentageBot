// WS0 stub: a working in-memory store without persistence. WS8 replaces the contents
// (keeping these exports and signatures).
import { create } from 'zustand';
import type { CarId, Profile, RaceOutcome, RegionId, Settings, TrackId } from '../shared/types';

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

export function defaultProfile(): Profile {
  return {
    version: 1,
    nickname: 'Racer' + String(Math.floor(Math.random() * 100)).padStart(2, '0'),
    carId: 'ember',
    paint: 0,
    results: {},
    stats: { races: 0, wins: 0, coopRaces: 0, duelWins: 0, duelLosses: 0, orbs: 0, distanceKm: 0 },
    lastRoomCode: '',
  };
}

export function defaultSettings(): Settings {
  return {
    version: 1,
    master: 0.8,
    music: 0.6,
    sfx: 0.9,
    muted: false,
    controlScheme: 'buttons',
    autoAccel: typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0,
    quality: 'auto',
    reducedMotion: false,
    forceRotate: false,
    autoFullscreen: true,
    haptics: true,
    showFps: false,
    hintsSeen: false,
  };
}

let nonce = 0;

export const useGame = create<GameStore>((set) => ({
  screen: 'title',
  profile: defaultProfile(),
  settings: defaultSettings(),
  raceRequest: null,
  lastOutcome: null,
  lastUnlocks: null,
  toast: null,
  nav: (screen) => set({ screen }),
  requestRace: (trackId, mode) => set({ raceRequest: { trackId, mode, nonce: ++nonce }, screen: 'race' }),
  commitOutcome: (outcome, unlocks) => set({ lastOutcome: outcome, lastUnlocks: unlocks, screen: 'results' }),
  setNickname: (n) => set((s) => ({ profile: { ...s.profile, nickname: n.slice(0, 12) || s.profile.nickname } })),
  selectCar: (carId) => set((s) => ({ profile: { ...s.profile, carId } })),
  selectPaint: (paint) => set((s) => ({ profile: { ...s.profile, paint } })),
  updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
  setLastRoomCode: (lastRoomCode) => set((s) => ({ profile: { ...s.profile, lastRoomCode } })),
  showToast: (toast) => set({ toast }),
  resetProfile: () => set({ profile: defaultProfile() }),
}));
