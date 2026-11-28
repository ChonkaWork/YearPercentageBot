import { CAR_IDS, PAINT_COUNT, TRACK_IDS } from '../shared/constants';
import type { CarId, Profile, RaceOutcome, TrackResult } from '../shared/types';
import { intIn, isObject, numberIn, oneOf } from './clamp';

export const NICKNAME_MAX_CHARS = 12;
const DEFAULT_CAR: CarId = 'ember';
const DEFAULT_PAINT = 0;
const MAX_TIME_MS = 24 * 60 * 60 * 1000;
const MAX_COUNT = 1_000_000_000;
const MAX_DISTANCE_KM = 1_000_000;

/** Unlock rules come from content (campaign.ts). state may not import content, so they are injected. */
export interface UnlockChecks {
  isCarUnlocked(results: Profile['results'], carId: CarId): boolean;
  isPaintUnlocked(results: Profile['results'], paint: number): boolean;
}

/** Used only before the app has called initGame: the starter car and paint are always open. */
export const FALLBACK_UNLOCKS: UnlockChecks = {
  isCarUnlocked: (_results, carId) => carId === DEFAULT_CAR,
  isPaintUnlocked: (_results, paint) => paint === DEFAULT_PAINT,
};

/** "Racer" + two random digits. Math.random is fine here: it is outside the engine. */
export function randomNickname(random: () => number = Math.random): string {
  return 'Racer' + String(Math.floor(random() * 100)).padStart(2, '0');
}

export function defaultProfile(random: () => number = Math.random): Profile {
  return {
    version: 1,
    nickname: randomNickname(random),
    carId: DEFAULT_CAR,
    paint: DEFAULT_PAINT,
    results: {},
    stats: { races: 0, wins: 0, coopRaces: 0, duelWins: 0, duelLosses: 0, orbs: 0, distanceKm: 0 },
    lastRoomCode: '',
  };
}

/** Removes control characters, trims, keeps at most 12 characters. Null when nothing is left. */
export function sanitizeNickname(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/\p{Cc}/gu, '').trim();
  const cut = Array.from(cleaned).slice(0, NICKNAME_MAX_CHARS).join('').trim();
  return cut.length > 0 ? cut : null;
}

/** '' or a 4-character alphanumeric code, stored upper case. */
export function sanitizeRoomCode(raw: unknown): string {
  return typeof raw === 'string' && /^[A-Za-z0-9]{4}$/.test(raw) ? raw.toUpperCase() : '';
}

/** 0 means "none" for bestPlace and the times. Returns null for a non-object entry. */
export function sanitizeTrackResult(raw: unknown): TrackResult | null {
  if (!isObject(raw)) return null;
  return {
    stars: intIn(raw.stars, 0, 3, 0),
    badge: raw.badge === true,
    bestPlace: intIn(raw.bestPlace, 0, 8, 0),
    bestTimeMs: intIn(raw.bestTimeMs, 0, MAX_TIME_MS, 0),
    bestLapMs: intIn(raw.bestLapMs, 0, MAX_TIME_MS, 0),
    coop: raw.coop === true,
  };
}

/** Clamps every number, drops unknown track ids, and falls back to the starter car/paint when locked. */
export function sanitizeProfile(raw: unknown, unlocks: UnlockChecks, random: () => number = Math.random): Profile {
  const r: Record<string, unknown> = isObject(raw) ? raw : {};

  const rawResults: Record<string, unknown> = isObject(r.results) ? r.results : {};
  const results: Profile['results'] = {};
  for (const id of TRACK_IDS) {
    const entry = sanitizeTrackResult(rawResults[id]);
    if (entry) results[id] = entry;
  }

  let carId = oneOf(r.carId, CAR_IDS, DEFAULT_CAR);
  if (!unlocks.isCarUnlocked(results, carId)) carId = DEFAULT_CAR;

  let paint = intIn(r.paint, 0, PAINT_COUNT - 1, DEFAULT_PAINT);
  if (!unlocks.isPaintUnlocked(results, paint)) paint = DEFAULT_PAINT;

  const s: Record<string, unknown> = isObject(r.stats) ? r.stats : {};
  const count = (v: unknown) => intIn(v, 0, MAX_COUNT, 0);

  return {
    version: 1,
    nickname: sanitizeNickname(r.nickname) ?? randomNickname(random),
    carId,
    paint,
    results,
    stats: {
      races: count(s.races),
      wins: count(s.wins),
      coopRaces: count(s.coopRaces),
      duelWins: count(s.duelWins),
      duelLosses: count(s.duelLosses),
      orbs: count(s.orbs),
      distanceKm: numberIn(s.distanceKm, 0, MAX_DISTANCE_KM, 0),
    },
    lastRoomCode: sanitizeRoomCode(r.lastRoomCode),
  };
}

/** Keeps the smaller positive value; 0 or negative means "no new value". */
function bestOf(prev: number, next: number): number {
  if (!(next > 0)) return prev;
  return prev > 0 ? Math.min(prev, next) : next;
}

/**
 * Pure: folds one finished race into the profile. Stars and the badge only go up, best place
 * and best times only go down (0 = none), coop is sticky, and stats are incremented.
 * distanceKm is the race's total length in km, supplied by the caller (RaceOutcome has none).
 */
export function mergeOutcome(profile: Profile, outcome: RaceOutcome, distanceKm = 0): Profile {
  const prev = profile.results[outcome.trackId];
  const coop = outcome.mode !== 'solo';
  const result: TrackResult = {
    stars: Math.max(prev?.stars ?? 0, outcome.stars),
    badge: (prev?.badge ?? false) || outcome.badge,
    bestPlace: bestOf(prev?.bestPlace ?? 0, outcome.place),
    bestTimeMs: bestOf(prev?.bestTimeMs ?? 0, outcome.timeMs),
    bestLapMs: bestOf(prev?.bestLapMs ?? 0, outcome.bestLapMs),
    coop: (prev?.coop ?? false) || coop,
  };
  const s = profile.stats;
  const duelWon = outcome.duel !== null && outcome.duel.me > outcome.duel.partner;
  const duelLost = outcome.duel !== null && outcome.duel.me < outcome.duel.partner;
  return {
    ...profile,
    results: { ...profile.results, [outcome.trackId]: result },
    stats: {
      races: s.races + 1,
      wins: s.wins + (outcome.place === 1 ? 1 : 0),
      coopRaces: s.coopRaces + (coop ? 1 : 0),
      duelWins: s.duelWins + (duelWon ? 1 : 0),
      duelLosses: s.duelLosses + (duelLost ? 1 : 0),
      orbs: s.orbs + Math.max(0, outcome.orbs),
      distanceKm: s.distanceKm + (Number.isFinite(distanceKm) ? Math.max(0, distanceKm) : 0),
    },
  };
}
