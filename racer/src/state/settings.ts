import { CAR_IDS, PAINT_COUNT } from '../shared/constants';
import type { CarId, Settings } from '../shared/types';
import { boolIn, isObject, numberIn, oneOf } from './clamp';

/** Device facts used for defaults. Passed in so the sanitizers stay pure. */
export interface SettingsEnv {
  isTouch: boolean;
  reducedMotion: boolean;
}

const CONTROL_SCHEMES = ['buttons', 'slide'] as const;
const QUALITIES = ['auto', 'low', 'medium', 'high'] as const;

/** Reads navigator and matchMedia when present. Never throws. */
export function detectSettingsEnv(): SettingsEnv {
  let isTouch = false;
  let reducedMotion = false;
  try {
    isTouch = typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0;
  } catch {
    // no navigator
  }
  try {
    reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    // no matchMedia
  }
  return { isTouch, reducedMotion };
}

export function defaultSettings(env: SettingsEnv = detectSettingsEnv()): Settings {
  return {
    version: 1,
    master: 0.8,
    music: 0.6,
    sfx: 0.9,
    muted: false,
    controlScheme: 'buttons',
    autoAccel: env.isTouch,
    quality: 'auto',
    reducedMotion: env.reducedMotion,
    forceRotate: false,
    autoFullscreen: true,
    haptics: true,
    showFps: false,
    hintsSeen: false,
    coopCar: '',
    coopPaint: -1,
  };
}

/** Clamps every field; a wrong type falls back to the default for that field. */
export function sanitizeSettings(raw: unknown, env: SettingsEnv = detectSettingsEnv()): Settings {
  const d = defaultSettings(env);
  if (!isObject(raw)) return d;
  return {
    version: 1,
    master: numberIn(raw.master, 0, 1, d.master),
    music: numberIn(raw.music, 0, 1, d.music),
    sfx: numberIn(raw.sfx, 0, 1, d.sfx),
    muted: boolIn(raw.muted, d.muted),
    controlScheme: oneOf(raw.controlScheme, CONTROL_SCHEMES, d.controlScheme),
    autoAccel: boolIn(raw.autoAccel, d.autoAccel),
    quality: oneOf(raw.quality, QUALITIES, d.quality),
    reducedMotion: boolIn(raw.reducedMotion, d.reducedMotion),
    forceRotate: boolIn(raw.forceRotate, d.forceRotate),
    autoFullscreen: boolIn(raw.autoFullscreen, d.autoFullscreen),
    haptics: boolIn(raw.haptics, d.haptics),
    showFps: boolIn(raw.showFps, d.showFps),
    hintsSeen: boolIn(raw.hintsSeen, d.hintsSeen),
    coopCar: oneOf<CarId | ''>(raw.coopCar, ['', ...CAR_IDS], ''),
    coopPaint: Math.round(numberIn(raw.coopPaint, -1, PAINT_COUNT - 1, -1)),
  };
}
