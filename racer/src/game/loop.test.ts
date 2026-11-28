import { describe, expect, it } from 'vitest';
import { createLoop, STEP_MS, type LoopEnv } from './loop';

function harness(scale = 1) {
  const calls = { ticks: 0, renders: 0, alpha: 0 };
  const env: LoopEnv = { raf: () => 1, cancel: () => undefined, now: () => 0 };
  const loop = createLoop(
    {
      tick: () => void calls.ticks++,
      render: (a) => {
        calls.renders++;
        calls.alpha = a;
      },
    },
    env,
    scale,
  );
  return { calls, loop };
}

describe('fixed-step loop', () => {
  it('runs 60 ticks per second whatever the frame rate', () => {
    for (const hz of [30, 60, 144]) {
      const { calls, loop } = harness();
      const dt = 1000 / hz;
      for (let i = 0; i <= hz * 5; i++) loop.frame(i * dt);
      expect(Math.abs(calls.ticks - 300)).toBeLessThanOrEqual(2);
      expect(calls.renders).toBe(hz * 5 + 1);
      expect(calls.alpha).toBeGreaterThanOrEqual(0);
      expect(calls.alpha).toBeLessThan(1);
    }
  });

  it('never spirals: a 10 s stall costs at most one clamped frame of ticks', () => {
    const { calls, loop } = harness();
    loop.frame(0);
    loop.frame(10_000);
    expect(calls.ticks).toBeLessThanOrEqual(9);
    expect(calls.alpha).toBe(0);
  });

  it('timeScale multiplies the tick rate (debug fast forward)', () => {
    const { calls, loop } = harness(8);
    for (let i = 0; i <= 60; i++) loop.frame(i * STEP_MS);
    expect(calls.ticks).toBeGreaterThanOrEqual(8 * 60 - 8);
    loop.setTimeScale(100);
    expect(loop.timeScale()).toBe(8);
    loop.setTimeScale(Number.NaN);
    expect(loop.timeScale()).toBe(1);
  });

  it('reports frame stats', () => {
    const { loop } = harness();
    for (let i = 0; i <= 20; i++) loop.frame(i * 16);
    const s = loop.stats();
    expect(s.frames).toBe(21);
    expect(s.avgFrameMs).toBeCloseTo(16, 0);
    expect(Number.isFinite(s.maxFrameMs)).toBe(true);
  });
});
