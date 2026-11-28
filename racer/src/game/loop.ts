// 2.5: fixed 60 Hz step with a render interpolation alpha. The loop may use performance.now (not the engine).
export const STEP_MS = 1000 / 60;
export const MAX_FRAME_MS = 250;
export const MAX_TIME_SCALE = 8;

export interface LoopTarget {
  /** One fixed simulation step. */
  tick(): void;
  /** Draw; alpha is the fraction of the next step already elapsed. */
  render(alpha: number, nowMs: number): void;
  /** Called once per rendered frame with the real (clamped) frame time, e.g. for the quality governor. */
  frameTime?(frameMs: number, nowMs: number): void;
}

export interface LoopStats {
  frames: number;
  avgFrameMs: number;
  maxFrameMs: number;
  steps: number;
}

export interface LoopEnv {
  raf(cb: (now: number) => void): number;
  cancel(id: number): void;
  now(): number;
}

const browserEnv: LoopEnv = {
  raf: (cb) => requestAnimationFrame(cb),
  cancel: (id) => cancelAnimationFrame(id),
  now: () => performance.now(),
};

export interface GameLoop {
  start(): void;
  stop(): void;
  running(): boolean;
  setTimeScale(n: number): void;
  timeScale(): number;
  stats(): LoopStats;
  resetStats(): void;
  /** One frame, driven by hand (tests). */
  frame(now: number): void;
}

export function createLoop(target: LoopTarget, env: LoopEnv = browserEnv, initialScale = 1): GameLoop {
  let acc = 0;
  let last = -1;
  let id = 0;
  let on = false;
  let scale = clampScale(initialScale);
  let frames = 0;
  let steps = 0;
  let sum = 0;
  let counted = 0;
  let max = 0;

  function frame(now: number): void {
    const real = last < 0 ? STEP_MS : Math.min(Math.max(now - last, 0), MAX_FRAME_MS);
    last = now;
    acc += real * scale;
    const maxSteps = Math.ceil(8 * scale);
    let n = 0;
    while (acc >= STEP_MS && n < maxSteps) {
      target.tick();
      acc -= STEP_MS;
      n++;
    }
    if (n === maxSteps) acc = 0; // drop the backlog, never spiral
    steps += n;
    frames++;
    if (frames > 2) {
      sum += real;
      counted++;
      if (real > max) max = real;
    }
    target.frameTime?.(real, now);
    target.render(acc / STEP_MS, now);
  }

  function loop(now: number): void {
    if (!on) return;
    id = env.raf(loop);
    frame(now);
  }

  return {
    start() {
      if (on) return;
      on = true;
      last = -1;
      acc = 0;
      id = env.raf(loop);
    },
    stop() {
      on = false;
      env.cancel(id);
    },
    running: () => on,
    setTimeScale(n) {
      scale = clampScale(n);
    },
    timeScale: () => scale,
    stats: () => ({ frames, avgFrameMs: counted > 0 ? sum / counted : 0, maxFrameMs: max, steps }),
    resetStats() {
      frames = 0;
      steps = 0;
      sum = 0;
      counted = 0;
      max = 0;
    },
    frame,
  };
}

function clampScale(n: number): number {
  return Number.isFinite(n) ? Math.min(MAX_TIME_SCALE, Math.max(1, n)) : 1;
}
