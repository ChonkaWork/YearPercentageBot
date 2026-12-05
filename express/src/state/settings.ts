// Settings (PLAN 5.7). Sanitisers clamp numbers to 0..1 and reject unknown enum values.
import type { RulesetId } from '../shared/ruleset';
import { boolIn, isObject, numberIn, oneOf } from './clamp';

export const MUSIC_SOURCES = ['files', 'box'] as const;
export const TRAIN_AFTER = ['ambient', 'parked'] as const;
export const REDUCED_MOTION = ['auto', 'on', 'off'] as const;
export const BOT_LEVELS = ['greedy', 'strong'] as const;
export const MAP_MODES = ['same', 'different'] as const;
export const RULESETS_ALLOWED = ['pax', 'night'] as const satisfies readonly RulesetId[];
export const NAME_MAX_CHARS = 16;
/** Default player name. Matches content `UK.defaultName`; state may not import content (PLAN 2.1). */
export const DEFAULT_NAME = 'Машиніст';

export type MusicSource = (typeof MUSIC_SOURCES)[number];
export type TrainAfter = (typeof TRAIN_AFTER)[number];
export type ReducedMotion = (typeof REDUCED_MOTION)[number];
export type MapMode = (typeof MAP_MODES)[number];
export type BotLevel = (typeof BOT_LEVELS)[number];

export interface Settings {
  name: string;
  master: number;
  music: number;
  sfx: number;
  muted: boolean;
  musicSource: MusicSource;
  haptics: boolean;
  trainAfter: TrainAfter;
  reducedMotion: ReducedMotion;
  botLevel: BotLevel;
  mapMode: MapMode;
  seenHowTo: boolean;
  /**
   * Night-ruleset fields (PLAN-V2 3.4). Optional and omitted by default, so v1 settings objects keep their exact shape
   * ("absent means pax"). Read them through `rulesetOf`, `hintsOn`, `seenHowTo2Of`.
   */
  ruleset?: RulesetId;       // absent = 'pax'
  hints?: boolean;           // absent = true (notebook shows numbers)
  seenHowTo2?: boolean;      // absent = false
  /** Expansions «Річки» and «Озера» of the games this player creates (title, lobby, solo). Absent = off. */
  expRivers?: boolean;
  expLakes?: boolean;
}

export const rulesetOf = (s: Settings): RulesetId => s.ruleset ?? 'pax';
export const hintsOn = (s: Settings): boolean => s.hints ?? true;
export const seenHowTo2Of = (s: Settings): boolean => s.seenHowTo2 ?? false;
export const expansionsOf = (s: Settings): { rivers: boolean; lakes: boolean } => ({ rivers: s.expRivers ?? false, lakes: s.expLakes ?? false });

export function defaultSettings(): Settings {
  return {
    name: DEFAULT_NAME,
    master: 0.8,
    music: 0.3,
    sfx: 0.8,
    muted: false,
    musicSource: 'files',
    haptics: true,
    trainAfter: 'ambient',
    reducedMotion: 'auto',
    botLevel: 'strong',
    mapMode: 'same',
    seenHowTo: false,
  };
}

/**
 * Removes control characters, trims, keeps at most 16 characters (the hub uses the same limit).
 * Null when nothing is left or the value is not a string.
 */
export function sanitizeName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/\p{Cc}/gu, '').trim();
  const cut = Array.from(cleaned).slice(0, NAME_MAX_CHARS).join('').trim();
  return cut.length > 0 ? cut : null;
}

/** Clamps every field; a wrong type or unknown value falls back to the default for that field. */
export function sanitizeSettings(raw: unknown): Settings {
  const d = defaultSettings();
  if (!isObject(raw)) return d;
  const out: Settings = {
    name: sanitizeName(raw.name) ?? d.name,
    master: numberIn(raw.master, 0, 1, d.master),
    music: numberIn(raw.music, 0, 1, d.music),
    sfx: numberIn(raw.sfx, 0, 1, d.sfx),
    muted: boolIn(raw.muted, d.muted),
    musicSource: oneOf(raw.musicSource, MUSIC_SOURCES, d.musicSource),
    haptics: boolIn(raw.haptics, d.haptics),
    trainAfter: oneOf(raw.trainAfter, TRAIN_AFTER, d.trainAfter),
    reducedMotion: oneOf(raw.reducedMotion, REDUCED_MOTION, d.reducedMotion),
    botLevel: oneOf(raw.botLevel, BOT_LEVELS, d.botLevel),
    mapMode: oneOf(raw.mapMode, MAP_MODES, d.mapMode),
    seenHowTo: boolIn(raw.seenHowTo, d.seenHowTo),
  };
  // Night fields: kept only when valid and not equal to the default, so an old settings object round-trips unchanged.
  const ruleset = oneOf(raw.ruleset, RULESETS_ALLOWED, 'pax');
  if (ruleset !== 'pax') out.ruleset = ruleset;
  if (raw.hints === false) out.hints = false;
  if (raw.seenHowTo2 === true) out.seenHowTo2 = true;
  if (raw.expRivers === true) out.expRivers = true;
  if (raw.expLakes === true) out.expLakes = true;
  return out;
}
