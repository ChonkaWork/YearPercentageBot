// State: persisted profile and settings behind a zustand store (PLAN 2.3, 2.8).
export {
  flushSaves,
  initGame,
  SAVE_DEBOUNCE_MS,
  useGame,
  type GameInit,
  type GameStore,
  type RaceRequest,
  type Screen,
  type Unlocks,
} from './store';
export { defaultProfile, type UnlockChecks } from './profile';
export { defaultSettings, detectSettingsEnv, type SettingsEnv } from './settings';
export { browserStorage, parseSlot, type StorageLike } from './persistence';
export { coopLoadout } from './coop';
