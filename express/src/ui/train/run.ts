// One completion run (PLAN 5.4): depart, ride with ease-in/out and dips, arrive. Pure state machine; audio goes through a
// small interface so tests can use a fake. The chuff follows the real speed every frame; the whistle fires on arrival only.
import type { TrainPath } from '../../engine/path';
import {
  cruiseSpeed, preparePath, runWindow, speedAt, windowProfile,
  type PreparedPath, type Profile,
} from './motion';

export const DEPART_MS = 600;
export const DEPART_MINI_MS = 250;
export const ARRIVE_MS = 900;
export const ARRIVE_MINI_MS = 420;
export const JUMP_MS = 400;
export const CHUFF_STOP_DELAY_MS = 300;
export const CARRIAGE_GAP = 72;

export interface RunAudio {
  chuffStart(far: boolean): number;
  chuffSpeed(id: number, frac: number): void;
  chuffStop(id: number): void;
  sfx(name: 'whistle' | 'bell' | 'floo', far: boolean): void;
}

export type RunPhase = 'depart' | 'run' | 'arrive' | 'done' | 'cancelled';

export interface Run {
  id: number;
  pp: PreparedPath;
  profile: Profile;
  start: number;          // absolute distance of the window start
  cruise: number;
  far: boolean;
  mini: boolean;
  phase: RunPhase;
  t: number;              // ms spent in this phase
  s: number;              // distance ridden inside the window
  dist: number;           // absolute distance along the path
  v: number;              // units per second right now
  voice: number | null;
  arrivedFired: boolean;
  voiceStopped: boolean;
  jumpIndex: number;      // next jump to take
  jumpT: number;          // ms into the current jump, -1 when none
}

export interface RunStep {
  started: boolean;
  jumpStarted: boolean;
  arrived: boolean;
  done: boolean;
}

export function createRun(id: number, path: TrainPath, o: { far: boolean; mini: boolean; bridgeCells?: ReadonlySet<number> }): Run {
  const w = runWindow(path);
  const pp = preparePath(path, o.bridgeCells);
  const profile = windowProfile(path, w);
  let ji = 0;
  while (ji < pp.jumps.length && pp.jumps[ji].at < w.start - 0.001) ji++;
  return {
    id, pp, profile, start: w.start, cruise: cruiseSpeed(profile.length, profile.stops), far: o.far, mini: o.mini,
    phase: 'depart', t: 0, s: 0, dist: w.start, v: 0, voice: null, arrivedFired: false, voiceStopped: false,
    jumpIndex: ji, jumpT: -1,
  };
}

export const newRunStep = (): RunStep => ({ started: false, jumpStarted: false, arrived: false, done: false });

/** Advances a run by `dtMs`. Mutates `run` and `step` (no allocation). */
export function advanceRun(run: Run, dtMs: number, audio: RunAudio, step: RunStep): RunStep {
  step.started = false; step.jumpStarted = false; step.arrived = false; step.done = false;
  let dt = Math.max(0, dtMs);
  if (run.phase === 'cancelled' || run.phase === 'done') return step;
  const departMs = run.mini ? DEPART_MINI_MS : DEPART_MS;
  const arriveMs = run.mini ? ARRIVE_MINI_MS : ARRIVE_MS;

  if (run.phase === 'depart') {
    if (run.voice === null) {
      run.voice = audio.chuffStart(run.far);
      step.started = true;
    }
    const left = departMs - run.t;
    const use = Math.min(dt, left);
    run.t += use; dt -= use;
    audio.chuffSpeed(run.voice, 0.04 + 0.18 * Math.min(1, run.t / departMs));
    if (run.t >= departMs) { run.phase = 'run'; run.t = 0; } else return step;
  }

  if (run.phase === 'run') {
    const jumps = run.pp.jumps;
    // process in small slices so a long frame cannot skip a jump or overshoot the end
    let guard = 0;
    while (dt > 0 && run.phase === 'run' && guard++ < 5000) {
      if (run.jumpT >= 0) {
        const use = Math.min(dt, JUMP_MS - run.jumpT);
        run.jumpT += use; dt -= use; run.v = 0;
        audio.chuffSpeed(run.voice as number, 0.08);
        if (run.jumpT >= JUMP_MS) { run.jumpT = -1; run.jumpIndex++; }
        continue;
      }
      const nextJump = run.jumpIndex < jumps.length ? jumps[run.jumpIndex].at : Infinity;
      const endAbs = run.start + run.profile.length;
      if (nextJump <= run.dist + 0.001 && nextJump <= endAbs + 0.001) {
        run.jumpT = 0; step.jumpStarted = true;
        audio.sfx('floo', run.far);
        continue;
      }
      if (run.s >= run.profile.length - 1e-6) {
        run.phase = 'arrive'; run.t = 0; run.v = 0;
        run.dist = endAbs;
        run.arrivedFired = true; step.arrived = true;
        audio.sfx('whistle', run.far);
        audio.sfx('bell', run.far);
        audio.chuffSpeed(run.voice as number, 0);
        break;
      }
      const v = speedAt(run.s, run.profile, run.cruise);
      const target = Math.min(run.profile.length, nextJump - run.start > run.s ? nextJump - run.start : run.profile.length);
      const slice = Math.min(dt, Math.max(16, dt / 64));
      run.s = Math.min(target, run.s + (v * slice) / 1000);
      run.dist = run.start + run.s;
      run.v = v;
      dt -= slice;
    }
    if (run.phase === 'run') {
      audio.chuffSpeed(run.voice as number, run.jumpT >= 0 ? 0.08 : run.v / run.cruise);
      return step;
    }
  }

  if (run.phase === 'arrive') {
    run.t += dt;
    if (!run.voiceStopped && run.voice !== null) audio.chuffSpeed(run.voice, 0);
    if (!run.voiceStopped && run.t >= CHUFF_STOP_DELAY_MS && run.voice !== null) {
      audio.chuffStop(run.voice); run.voiceStopped = true;
    }
    if (run.t >= arriveMs) {
      if (!run.voiceStopped && run.voice !== null) { audio.chuffStop(run.voice); run.voiceStopped = true; }
      run.phase = 'done'; step.done = true;
    }
  }
  return step;
}

/** Stops the sound at once; the runtime fades the sprite out. */
export function cancelRun(run: Run, audio: RunAudio): void {
  if (run.phase === 'done' || run.phase === 'cancelled') return;
  if (run.voice !== null && !run.voiceStopped) { audio.chuffStop(run.voice); run.voiceStopped = true; }
  run.phase = 'cancelled'; run.t = 0; run.v = 0;
}
