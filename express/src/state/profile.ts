// Profile (PLAN 5.7): per-device counters. Sanitisers clamp every number; a bad value becomes its default.
import { intIn, isObject } from './clamp';

export const PROFILE_MAX_COUNT = 1_000_000_000;
export const PROFILE_MAX_SEED = 0x7fffffff;

export interface Profile {
  games: number;
  wins: number;
  best: number;
  lastSeed: number;
}

export function defaultProfile(): Profile {
  return { games: 0, wins: 0, best: 0, lastSeed: 0 };
}

/** Clamps every count to 0..1e9 (integers) and the seed to a 31-bit integer. Unknown fields are dropped. */
export function sanitizeProfile(raw: unknown): Profile {
  const d = defaultProfile();
  if (!isObject(raw)) return d;
  return {
    games: intIn(raw.games, 0, PROFILE_MAX_COUNT, d.games),
    wins: intIn(raw.wins, 0, PROFILE_MAX_COUNT, d.wins),
    best: intIn(raw.best, 0, PROFILE_MAX_COUNT, d.best),
    lastSeed: intIn(raw.lastSeed, 0, PROFILE_MAX_SEED, d.lastSeed),
  };
}

/** What the store knows about a finished game. */
export interface GameRecord {
  won: boolean;
  score: number;
  seed: number;
}

/** Pure: counts one more game, one more win when won, keeps the best score and the last seed. */
export function recordGame(p: Profile, g: GameRecord): Profile {
  const score = intIn(g.score, 0, PROFILE_MAX_COUNT, 0);
  const seed = intIn(g.seed, 0, PROFILE_MAX_SEED, p.lastSeed);
  return {
    games: Math.min(PROFILE_MAX_COUNT, p.games + 1),
    wins: Math.min(PROFILE_MAX_COUNT, p.wins + (g.won ? 1 : 0)),
    best: Math.max(p.best, score),
    lastSeed: seed,
  };
}
