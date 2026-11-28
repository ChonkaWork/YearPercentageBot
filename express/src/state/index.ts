// State: settings, profile, persistence and the client store (PLAN 5.7). Imports only `shared`.
export { initState, flushSaves, useGame, SAVE_DEBOUNCE_MS, type GameStore, type Screen, type StateInit } from './store';
export { defaultSettings, sanitizeSettings, sanitizeName, DEFAULT_NAME, NAME_MAX_CHARS, MUSIC_SOURCES, TRAIN_AFTER, REDUCED_MOTION, BOT_LEVELS, MAP_MODES, type MapMode, type Settings, type MusicSource, type TrainAfter, type ReducedMotion, type BotLevel } from './settings';
export { defaultProfile, sanitizeProfile, recordGame, type Profile, type GameRecord } from './profile';
export { createPersistence, browserStorage, parseSlot, keyFor, MemoryStorage, KEY_BASE, SAVE_VERSION, type Persistence, type KeyBase } from './persistence';
export type { StorageLike } from '../shared/session';
