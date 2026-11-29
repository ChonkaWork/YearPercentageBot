import { describe, expect, it } from 'vitest';
import { buildPath } from '../../engine/path';
import { H, T, boardOf, mapOf } from '../../engine/testkit';
import { routeBetween } from '../../engine/routes';
import { advanceRun, cancelRun, createRun, newRunStep, type RunAudio } from './run';

function fakeAudio(): RunAudio & { log: string[]; speeds: number[]; voices: number } {
  const a = {
    log: [] as string[], speeds: [] as number[], voices: 0,
    chuffStart(far: boolean) { a.voices++; a.log.push(`start${far ? ':far' : ''}`); return a.voices; },
    chuffSpeed(_id: number, f: number) { a.speeds.push(f); },
    chuffStop(_id: number) { a.log.push('stop'); },
    sfx(name: string, far: boolean) { a.log.push(`${name}${far ? ':far' : ''}`); },
  };
  return a;
}

// depot 21 .. station 25 along row 3 (cells 22,23,24 are track)
const map = mapOf({ 21: 'D', 25: 'r', 3: 'r', 28: 'g', 14: 'g', 40: 'b', 41: 'b', 6: 'y', 48: 'y' });
const board = boardOf([H(22), H(23), H(24, 'halt')]);
const steps = routeBetween(map, board, T(21), T(25))!;
const path = buildPath(map, board, steps);

describe('run controller', () => {
  it('calls setSpeed every frame with v / cruise and whistles once, on arrival only', () => {
    const audio = fakeAudio();
    const run = createRun(1, path, { far: false, mini: false });
    const step = newRunStep();
    let frames = 0, arrivedFrames = 0, whistleBefore = 0;
    for (let i = 0; i < 2000 && run.phase !== 'done'; i++) {
      const before = audio.speeds.length;
      advanceRun(run, 16, audio, step);
      frames++;
      if (!run.voiceStopped) expect(audio.speeds.length).toBeGreaterThan(before); // a setSpeed call every frame while the voice lives
      if (run.phase === 'run') expect(audio.speeds[audio.speeds.length - 1]).toBeCloseTo(run.v / run.cruise, 6);
      if (step.arrived) arrivedFrames++;
      if (!run.arrivedFired) whistleBefore += audio.log.filter((l) => l === 'whistle').length;
    }
    expect(run.phase).toBe('done');
    expect(arrivedFrames).toBe(1);
    expect(whistleBefore).toBe(0);
    expect(audio.log.filter((l) => l === 'whistle')).toHaveLength(1);
    expect(audio.log.filter((l) => l === 'start')).toHaveLength(1);
    expect(audio.log.filter((l) => l === 'stop')).toHaveLength(1);
    expect(audio.log.indexOf('start')).toBeLessThan(audio.log.indexOf('whistle'));
    expect(audio.log.indexOf('whistle')).toBeLessThan(audio.log.indexOf('stop'));
    expect(frames).toBeGreaterThan(100);
  });

  it('builds up: chuff speed rises from depart to cruise and falls toward the end', () => {
    const audio = fakeAudio();
    const run = createRun(2, path, { far: false, mini: false });
    const step = newRunStep();
    while (run.phase !== 'arrive') advanceRun(run, 16, audio, step);
    const max = Math.max(...audio.speeds);
    expect(audio.speeds[0]).toBeLessThan(0.1);
    expect(max).toBeGreaterThan(0.9);
    expect(audio.speeds[audio.speeds.length - 2]).toBeLessThan(0.5);
  });

  it('far runs use the far channel; the chuff stops 300 ms after arrival', () => {
    const audio = fakeAudio();
    const run = createRun(3, path, { far: true, mini: true });
    const step = newRunStep();
    while (run.phase !== 'arrive') advanceRun(run, 16, audio, step);
    expect(audio.log).toContain('start:far');
    expect(audio.log).toContain('whistle:far');
    expect(audio.log).not.toContain('stop');
    advanceRun(run, 320, audio, step);
    expect(audio.log).toContain('stop');
  });

  it('a huge frame (fast mode) resolves the whole run in one call', () => {
    const audio = fakeAudio();
    const run = createRun(4, path, { far: false, mini: false });
    advanceRun(run, 1e7, audio, newRunStep());
    expect(run.phase).toBe('done');
    expect(audio.log.filter((l) => l === 'whistle')).toHaveLength(1);
  });

  it('cancel stops the chuff at once and never whistles', () => {
    const audio = fakeAudio();
    const run = createRun(5, path, { far: false, mini: false });
    const step = newRunStep();
    for (let i = 0; i < 60; i++) advanceRun(run, 16, audio, step);
    cancelRun(run, audio);
    advanceRun(run, 5000, audio, step);
    expect(audio.log.filter((l) => l === 'stop')).toHaveLength(1);
    expect(audio.log).not.toContain('whistle');
    expect(run.phase).toBe('cancelled');
  });

  it('pauses at a Floo jump and still arrives', () => {
    const fm = mapOf({ 0: 'D', 24: 'r', 48: 'r', 6: 'g', 42: 'g', 3: 'b', 45: 'b', 21: 'y', 27: 'y' });
    const fb = { pieces: [], floo: [T(24), T(48)], willows: [] };
    const fsteps = routeBetween(fm, fb, T(24), T(48))!;
    const fpath = buildPath(fm, fb, fsteps);
    const audio = fakeAudio();
    const run = createRun(6, fpath, { far: false, mini: false });
    const step = newRunStep();
    let jumped = 0;
    for (let i = 0; i < 4000 && run.phase !== 'done'; i++) {
      advanceRun(run, 16, audio, step);
      if (step.jumpStarted) jumped++;
    }
    expect(run.phase).toBe('done');
    expect(jumped).toBeGreaterThanOrEqual(1);
    expect(audio.log).toContain('floo');
  });
});
