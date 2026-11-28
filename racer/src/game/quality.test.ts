import { beforeEach, describe, expect, it } from 'vitest';
import { createGovernor, resetSessionQuality, STEP_COOLDOWN_MS, WINDOW_FRAMES } from './quality';

function feed(g: ReturnType<typeof createGovernor>, ms: number, from: number, frames = WINDOW_FRAMES): string | null {
  let out: string | null = null;
  for (let i = 0; i < frames; i++) out = g.sample(ms, from + i * ms) ?? out;
  return out;
}

describe('quality governor', () => {
  beforeEach(resetSessionQuality);

  it('starts medium on touch and high elsewhere', () => {
    expect(createGovernor('auto', true).level()).toBe('medium');
    expect(createGovernor('auto', false).level()).toBe('high');
    expect(createGovernor('low', false).level()).toBe('low');
  });

  it('steps down on a slow window, at most once per 5 s, never below low, never up', () => {
    const g = createGovernor('auto', false);
    expect(feed(g, 30, 0)).toBe('medium');
    expect(feed(g, 30, 3600)).toBeNull(); // 5 s cool-down not over (3.6 s of frames)
    expect(g.level()).toBe('medium');
    expect(feed(g, 30, 3600 + STEP_COOLDOWN_MS)).toBe('low');
    expect(feed(g, 30, 100_000)).toBeNull();
    expect(feed(g, 5, 200_000)).toBeNull();
    expect(g.level()).toBe('low');
  });

  it('leaves a fast window alone and ignores frames when not auto', () => {
    const g = createGovernor('auto', true);
    expect(feed(g, 16, 0)).toBeNull();
    const fixed = createGovernor('high', true);
    expect(feed(fixed, 50, 0)).toBeNull();
    expect(fixed.level()).toBe('high');
  });

  it('remembers the auto level for the session', () => {
    const a = createGovernor('auto', false);
    feed(a, 40, 0);
    expect(createGovernor('auto', false).level()).toBe('medium');
  });
});
