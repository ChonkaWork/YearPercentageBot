import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shared/constants';
import { CountdownClock, GO_TICK, tickForRaceTime } from './clock';
import { RemoteInterp } from './interp';

describe('RemoteInterp', () => {
  const fill = (it: RemoteInterp, n: number, v = 60, dtMs = 66): void => {
    for (let i = 0; i < n; i++) it.push(i * dtMs, (v * i * dtMs) / 1000, 0.1 * i, v, i);
  };
  it('interpolates s and v linearly between snapshots', () => {
    const it = new RemoteInterp();
    it.push(0, 0, 0, 10, 0);
    it.push(100, 10, 0.5, 30, 1);
    const r = it.rawAt(50)!;
    expect(r.s).toBeCloseTo(5);
    expect(r.v).toBeCloseTo(20);
    expect(r.x).toBe(0.5); // x is never interpolated
  });
  it('keeps at most 6 snapshots and ignores ones that are not newer', () => {
    const it = new RemoteInterp();
    fill(it, 10);
    expect(it.count).toBe(6);
    expect(it.push(100, 1, 1, 1, 1)).toBe(false);
    expect(it.push(9 * 66, 1, 1, 1, 1)).toBe(false);
    expect(it.push(Number.NaN, 1, 1, 1, 1)).toBe(false);
    expect(it.newest()!.t).toBe(9 * 66);
  });
  it('samples no earlier than 500 ms behind the newest snapshot', () => {
    const it = new RemoteInterp();
    fill(it, 6, 60, 200); // t = 0..1000
    const r = it.rawAt(-5000)!;
    expect(r.s).toBeCloseTo(60 * 0.2 * 2.5, 5); // clamped to t = 500, which sits between snapshots
  });
  it('extrapolates for 250 ms, then the speed decays at 10 m/s^2 and the car stops', () => {
    const it = new RemoteInterp();
    it.push(0, 0, 0, 40, 0);
    it.push(100, 4, 0, 40, 0);
    expect(it.rawAt(300)!.s).toBeCloseTo(4 + 40 * 0.2);
    expect(it.rawAt(350)!.s).toBeCloseTo(4 + 40 * 0.25);
    const late = it.rawAt(1350)!; // 1 s after the window
    expect(late.v).toBeCloseTo(30);
    expect(late.s).toBeCloseTo(4 + 10 + 40 * 1 - 5 * 1, 5);
    const stopped = it.rawAt(100 + 250 + 4000)!;
    expect(stopped.v).toBe(0);
    expect(stopped.s).toBeCloseTo(4 + 10 + 40 * 4 - 0.5 * 10 * 16, 5);
    expect(it.rawAt(100 + 250 + 20000)!.s).toBeCloseTo(4 + 10 + 80, 5); // stays put
  });
  it('smooths s by max(2, 25% of the error) per tick and snaps beyond 60 m', () => {
    const it = new RemoteInterp();
    it.push(0, 0, 0, 0, 0);
    it.push(100, 0, 0, 0, 0);
    expect(it.sample(100)!.s).toBe(0);
    it.push(200, 40, 0, 0, 0);
    const a = it.sample(200)!.s;
    expect(a).toBeCloseTo(10); // 25% of 40
    const b = it.sample(200)!.s;
    expect(b).toBeCloseTo(10 + 0.25 * 30);
    let last = b;
    for (let i = 0; i < 60; i++) last = it.sample(200)!.s;
    expect(last).toBeCloseTo(40, 0);
    it.push(300, 140, 0, 0, 0); // 100 m error -> snap
    expect(it.sample(300)!.s).toBeCloseTo(140);
    it.push(400, 141, 0, 0, 0);
    const c = it.sample(400)!.s; // small error: at most 2 m per tick
    expect(c).toBeCloseTo(141);
  });
  it('eases x toward the newest value at 3 per second', () => {
    const it = new RemoteInterp();
    it.push(0, 0, 0, 0, 0);
    expect(it.sample(0, 1 / 60)!.x).toBe(0); // first sample snaps
    it.push(100, 0, 1, 0, 0);
    const x0 = it.sample(100, 1 / 60)!.x;
    expect(x0).toBeCloseTo(3 / 60);
    let x = x0;
    for (let i = 0; i < 9; i++) x = it.sample(100, 1 / 60)!.x;
    expect(x).toBeCloseTo(0.5);
    for (let i = 0; i < 60; i++) x = it.sample(100, 1 / 60)!.x;
    expect(x).toBe(1);
  });
  it('returns null until something arrived and after reset', () => {
    const it = new RemoteInterp();
    expect(it.sample(0)).toBeNull();
    it.push(0, 1, 0, 0, 0);
    expect(it.sample(0)).not.toBeNull();
    it.reset();
    expect(it.sample(0)).toBeNull();
  });
});

describe('CountdownClock', () => {
  it('keeps the least-latency sample and tracks host time', () => {
    const c = new CountdownClock();
    c.begin(1000);
    // host time = now - 1000 - 4000 + latency-free offset; samples arrive late by 160, 125, 140
    c.sample(-3960, 1160);
    c.sample(-3875, 1125 + 85);
    c.sample(-3800, 1140 + 140);
    // true offset (host - local) is -5000 + 0; samples: -5120, -5000-... best is the max
    const best = Math.max(-3960 - 1160, -3875 - 1210, -3800 - 1280);
    expect(c.estimate(2000)).toBe(2000 + best);
    expect(c.sampleCount).toBe(3);
  });
  it('free-runs from first sight of count at -COUNTDOWN_MS without samples', () => {
    const c = new CountdownClock();
    expect(c.estimate(5)).toBe(-COUNTDOWN_MS);
    c.begin(500);
    c.begin(900); // first sight wins
    expect(c.estimate(500)).toBe(-COUNTDOWN_MS);
    expect(c.estimate(1500)).toBe(-COUNTDOWN_MS + 1000);
    c.sample(-2000, 600); // a real sample replaces the fallback
    expect(c.estimate(700)).toBe(700 + (-2000 - 600));
    c.reset();
    expect(c.started).toBe(false);
    c.sample(NaN, 1);
    expect(c.sampleCount).toBe(0);
  });
  it('maps race time to an engine tick without passing GO', () => {
    expect(GO_TICK).toBe(240);
    expect(tickForRaceTime(-4000)).toBe(0);
    expect(tickForRaceTime(-9999)).toBe(0);
    expect(tickForRaceTime(-1000)).toBe(180);
    expect(tickForRaceTime(-1)).toBe(239);
    expect(tickForRaceTime(0)).toBe(240);
    expect(tickForRaceTime(5000)).toBe(240);
  });
});
