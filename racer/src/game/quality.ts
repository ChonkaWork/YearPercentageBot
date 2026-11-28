// 4.6: auto quality. Mean frame time over 120-frame windows; above 20 ms step down one level, at most once per
// 5 s, never below low, never up. The chosen level is remembered for the session only.
import type { Quality, Settings } from '../shared/types';

export const WINDOW_FRAMES = 120;
export const SLOW_MS = 20;
export const STEP_COOLDOWN_MS = 5000;

const ORDER: Quality[] = ['low', 'medium', 'high'];

export function stepDown(q: Quality): Quality {
  return ORDER[Math.max(0, ORDER.indexOf(q) - 1)];
}

export function initialAuto(touch: boolean): Quality {
  return touch ? 'medium' : 'high';
}

export interface QualityGovernor {
  /** The level to render at right now. */
  level(): Quality;
  /** Feed one frame; returns the new level when it just changed, else null. */
  sample(frameMs: number, nowMs: number): Quality | null;
  setSetting(s: Settings['quality']): Quality;
}

let sessionAuto: Quality | null = null;

export function createGovernor(setting: Settings['quality'], touch: boolean): QualityGovernor {
  let auto = sessionAuto ?? initialAuto(touch);
  let cur: Quality = setting === 'auto' ? auto : setting;
  let auto_ = setting === 'auto';
  let n = 0;
  let sum = 0;
  let lastStep = Number.NEGATIVE_INFINITY;
  return {
    level: () => cur,
    sample(frameMs, nowMs) {
      if (!auto_) return null;
      sum += frameMs;
      if (++n < WINDOW_FRAMES) return null;
      const mean = sum / n;
      n = 0;
      sum = 0;
      if (mean <= SLOW_MS || cur === 'low' || nowMs - lastStep < STEP_COOLDOWN_MS) return null;
      lastStep = nowMs;
      cur = stepDown(cur);
      auto = cur;
      sessionAuto = cur;
      return cur;
    },
    setSetting(s) {
      auto_ = s === 'auto';
      cur = s === 'auto' ? auto : s;
      n = 0;
      sum = 0;
      return cur;
    },
  };
}

/** Test hook. */
export function resetSessionQuality(): void {
  sessionAuto = null;
}
