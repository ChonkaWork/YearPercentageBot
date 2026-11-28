import { describe, expect, it } from 'vitest';
import { asCtx, FakeAudioContext, type FakeNode } from './fakeAudio';
import { CHUFF_MIN_SPEED, chuffRate, createChuff, type ChuffApi } from './chuff';

interface Rig {
  f: FakeAudioContext;
  chuff: ChuffApi;
  near: FakeNode;
  far: FakeNode;
  puffs: { t: number; accent: boolean; far: boolean }[];
  voices: ('start' | 'stop')[];
  /** Advances the fake audio clock by `ms` and runs every repeating timer once per 25 ms, as the browser would. */
  run(ms: number): void;
  laterQueue: { fn: () => void; at: number }[];
}

function rig(): Rig {
  const f = new FakeAudioContext();
  const near = f.createGain();
  const far = f.createGain();
  const timers = new Map<number, () => void>();
  let id = 0;
  const puffs: Rig['puffs'] = [];
  const voices: ('start' | 'stop')[] = [];
  const laterQueue: Rig['laterQueue'] = [];
  const chuff = createChuff({
    ctx: asCtx(f),
    noise: { length: 8000 } as unknown as AudioBuffer,
    near: near as unknown as AudioNode,
    far: far as unknown as AudioNode,
    setInterval: (fn) => {
      const k = ++id;
      timers.set(k, fn);
      return k;
    },
    clearInterval: (h) => void timers.delete(h as number),
    later: (fn, ms) => laterQueue.push({ fn, at: f.currentTime * 1000 + ms }),
    onVoice: (phase) => voices.push(phase),
    onPuff: (t, accent, far) => puffs.push({ t, accent, far }),
  });
  const run = (ms: number): void => {
    const end = f.currentTime + ms / 1000;
    while (f.currentTime < end - 1e-9) {
      f.currentTime = Math.min(end, f.currentTime + 0.025);
      for (const fn of [...timers.values()]) fn();
      for (const q of laterQueue.splice(0)) {
        if (q.at <= f.currentTime * 1000 + 1e-6) q.fn();
        else laterQueue.push(q);
      }
    }
  };
  return { f, chuff, near, far, puffs, voices, run, laterQueue };
}

describe('chuff rate (PLAN 5.6)', () => {
  it('is 1.5 + 6.5 * speed, zero below the minimum speed', () => {
    expect(chuffRate(0)).toBe(0);
    expect(chuffRate(CHUFF_MIN_SPEED - 0.001)).toBe(0);
    expect(chuffRate(CHUFF_MIN_SPEED)).toBeCloseTo(1.5 + 6.5 * CHUFF_MIN_SPEED);
    expect(chuffRate(0.5)).toBeCloseTo(4.75);
    expect(chuffRate(1)).toBeCloseTo(8);
    expect(chuffRate(7)).toBeCloseTo(8); // clamped
    expect(chuffRate(Number.NaN)).toBe(0);
  });
});

describe('chuff timing', () => {
  it('at setSpeed 0.5 emits 4.75 +/- 0.3 puffs per simulated second', () => {
    const r = rig();
    const id = r.chuff.start();
    r.chuff.setSpeed(id, 0.5);
    r.run(12_000); // the window below is fully scheduled
    const inWindow = r.puffs.filter((p) => p.t >= 1 && p.t < 11).length;
    const perSecond = inWindow / 10;
    expect(Math.abs(perSecond - 4.75)).toBeLessThan(0.3);
  });

  it('puffs are spaced by the rate and never bunch up', () => {
    const r = rig();
    const id = r.chuff.start();
    r.chuff.setSpeed(id, 1);
    r.run(3000);
    const gaps = r.puffs.slice(1).map((p, i) => p.t - r.puffs[i]!.t);
    for (const g of gaps) expect(g).toBeCloseTo(1 / 8, 6);
  });

  it('at speed 0 there are no puffs at all', () => {
    const r = rig();
    const id = r.chuff.start();
    r.run(3000);
    expect(r.puffs).toHaveLength(0);
    r.chuff.setSpeed(id, 0.02);
    r.run(3000);
    expect(r.puffs).toHaveLength(0);
  });

  it('speed changes take effect on the next puff', () => {
    const r = rig();
    const id = r.chuff.start();
    r.chuff.setSpeed(id, 0.5);
    r.run(2000);
    const slow = r.puffs.length;
    r.chuff.setSpeed(id, 1);
    r.run(2000);
    const fast = r.puffs.length - slow;
    expect(fast).toBeGreaterThan(slow * 1.4);
  });

  it('the first puff comes within the look-ahead after the speed is set, not a full beat later', () => {
    const r = rig();
    const id = r.chuff.start();
    r.chuff.setSpeed(id, 0.5);
    r.run(500);
    expect(r.puffs[0]!.t).toBeLessThan(0.13);
    expect(r.puffs[0]!.t).toBeLessThan(1 / chuffRate(0.5));
  });
});

describe('accents', () => {
  it('every 4th puff is accented: indices 0, 4, 8 ...', () => {
    const r = rig();
    const id = r.chuff.start();
    r.chuff.setSpeed(id, 0.8);
    r.run(4000);
    expect(r.puffs.length).toBeGreaterThan(12);
    r.puffs.forEach((p, i) => expect(p.accent, `puff ${i}`).toBe(i % 4 === 0));
  });
});

describe('stop', () => {
  it('stops scheduling at once and silences the voice within 150 ms', () => {
    const r = rig();
    const id = r.chuff.start();
    const out = r.f.created.find((n) => n.connections.includes(r.near as unknown as AudioNode));
    expect(out).toBeTruthy();
    r.chuff.setSpeed(id, 0.5);
    r.run(1000);
    const stopAt = r.f.currentTime;
    const before = r.puffs.length;
    r.chuff.stop(id);
    expect(r.chuff.live).toBe(0);
    // only the puffs already inside the look-ahead window may still play; nothing new is scheduled
    r.run(2000);
    expect(r.puffs.length).toBeLessThanOrEqual(before + 1);
    expect(r.puffs.every((p) => p.t <= stopAt + 0.13)).toBe(true);
    const ramps = out!.gain.calls.filter((c) => c.kind === 'lin');
    const last = ramps[ramps.length - 1]!;
    expect(last.value).toBe(0);
    expect(last.time).toBeLessThanOrEqual(stopAt + 0.15);
  });

  it('stopping an unknown or already stopped id is ignored', () => {
    const r = rig();
    expect(() => r.chuff.stop(999)).not.toThrow();
    const id = r.chuff.start();
    r.chuff.stop(id);
    expect(() => r.chuff.stop(id)).not.toThrow();
    expect(r.voices).toEqual(['start', 'stop']);
  });
});

describe('voices', () => {
  it('two voices play together; a third start steals the oldest', () => {
    const r = rig();
    const a = r.chuff.start({ far: true });
    const b = r.chuff.start();
    r.chuff.setSpeed(a, 0.5);
    r.chuff.setSpeed(b, 0.5);
    expect(r.chuff.live).toBe(2);
    r.run(2000);
    expect(r.puffs.some((p) => p.far)).toBe(true);
    expect(r.voices).toEqual(['start', 'start']);

    const c = r.chuff.start(); // steals a
    expect(r.chuff.live).toBe(2);
    expect(r.voices).toEqual(['start', 'start', 'stop', 'start']);
    r.chuff.setSpeed(a, 1); // stolen id: no effect
    const mark = r.puffs.length;
    r.run(2000);
    expect(r.puffs.slice(mark).some((p) => p.far)).toBe(false);
    expect(r.puffs.slice(mark).length).toBeGreaterThan(0);
    r.chuff.stop(b);
    r.chuff.stop(c);
    expect(r.chuff.live).toBe(0);
  });

  it('far voices go to the far bus and near voices to the near bus', () => {
    const r = rig();
    r.chuff.start({ far: true });
    r.chuff.start();
    const outs = r.f.created.filter((n) => n.kind === 'gain' && n.connections.length === 1);
    expect(outs.some((n) => n.connections[0] === (r.far as unknown as AudioNode))).toBe(true);
    expect(outs.some((n) => n.connections[0] === (r.near as unknown as AudioNode))).toBe(true);
  });

  it('reports voice start and stop for ducking', () => {
    const r = rig();
    const id = r.chuff.start();
    expect(r.voices).toEqual(['start']);
    r.chuff.stop(id);
    expect(r.voices).toEqual(['start', 'stop']);
  });
});
