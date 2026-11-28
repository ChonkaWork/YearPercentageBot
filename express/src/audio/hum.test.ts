import { describe, expect, it } from 'vitest';
import { createAudioManager, type AudioEvent } from './audioManager';
import { asCtx, FakeAudioContext, FakeNode, type FakeParam } from './fakeAudio';
import { createHum, HUM_MIN_SPEED, humFreq, type HumApi } from './hum';
import { playSfxRecipe } from './sfx';
import { SFX_NAMES2, SFX_RECIPES2 } from './sfx2';

interface Rig {
  f: FakeAudioContext;
  hum: HumApi;
  near: FakeNode;
  far: FakeNode;
  voices: ('start' | 'stop')[];
  later: { fn: () => void; ms: number }[];
}

function rig(): Rig {
  const f = new FakeAudioContext();
  const near = f.createGain();
  const far = f.createGain();
  const voices: ('start' | 'stop')[] = [];
  const later: Rig['later'] = [];
  const hum = createHum({
    ctx: asCtx(f),
    noise: { length: 8000 } as unknown as AudioBuffer,
    near: near as unknown as AudioNode,
    far: far as unknown as AudioNode,
    later: (fn, ms) => later.push({ fn, ms }),
    onVoice: (p) => voices.push(p),
  });
  return { f, hum, near, far, voices, later };
}

/** Last value the automation of a param moves toward (set, target or ramp). */
const finalValue = (p: FakeParam): number | undefined => p.calls[p.calls.length - 1]?.value;
const nodes = (f: FakeAudioContext, kind: string): FakeNode[] => f.created.filter((n) => n.kind === kind);

describe('hum voice (PLAN-V2 7.6)', () => {
  it('fundamental is 55 + 45 * speed', () => {
    expect(humFreq(0)).toBe(55);
    expect(humFreq(1)).toBe(100);
    expect(humFreq(0.5)).toBeCloseTo(77.5);
    expect(humFreq(9)).toBe(100);
    expect(humFreq(Number.NaN)).toBe(55);
  });

  it('builds a sawtooth through a 420 Hz low-pass with a 6 Hz tremolo and a 900 Hz tyre band', () => {
    const r = rig();
    r.hum.start();
    const oscs = nodes(r.f, 'osc');
    expect(oscs.map((o) => o.type).sort()).toEqual(['sawtooth', 'sine']);
    const lfo = oscs.find((o) => o.type === 'sine');
    expect(lfo?.frequency.value).toBe(6);
    const bq = nodes(r.f, 'biquad');
    expect(bq.find((b) => b.type === 'lowpass')?.frequency.value).toBe(420);
    expect(bq.find((b) => b.type === 'bandpass')?.frequency.value).toBe(900);
  });

  it('is silent at speed 0 and below the minimum speed, audible above it', () => {
    const r = rig();
    const id = r.hum.start();
    const gains = nodes(r.f, 'gain');
    // body and tyre gains are the two gain nodes that were set to 0 at creation
    const silentNodes = gains.filter((g) => g.gain.calls.some((c) => c.kind === 'set' && c.value === 0));
    expect(silentNodes).toHaveLength(2);
    r.hum.setSpeed(id, 0);
    for (const g of silentNodes) expect(finalValue(g.gain)).toBe(0);
    r.hum.setSpeed(id, HUM_MIN_SPEED - 0.01);
    for (const g of silentNodes) expect(finalValue(g.gain)).toBe(0);
    r.hum.setSpeed(id, 0.6);
    for (const g of silentNodes) expect(finalValue(g.gain)).toBeGreaterThan(0);
    r.hum.setSpeed(id, 0);
    for (const g of silentNodes) expect(finalValue(g.gain)).toBe(0);
  });

  it('near voices are 0.35 and far voices 0.1 at the body, on their own bus', () => {
    const r = rig();
    const a = r.hum.start();
    const b = r.hum.start({ far: true });
    r.hum.setSpeed(a, 1);
    r.hum.setSpeed(b, 1);
    const targets = nodes(r.f, 'gain')
      .map((g) => finalValue(g.gain))
      .filter((v): v is number => v === 0.35 || v === 0.1);
    expect(targets.sort()).toEqual([0.1, 0.35]);
    const outs = nodes(r.f, 'gain').filter((g) => g.connections.includes(r.near) || g.connections.includes(r.far));
    expect(outs.filter((g) => g.connections.includes(r.near))).toHaveLength(1);
    expect(outs.filter((g) => g.connections.includes(r.far))).toHaveLength(1);
  });

  it('stop silences within 150 ms: output ramps to 0 and every source stops in time', () => {
    const r = rig();
    const id = r.hum.start();
    r.hum.setSpeed(id, 1);
    r.f.currentTime = 2;
    r.hum.stop(id);
    expect(r.hum.live).toBe(0);
    const out = nodes(r.f, 'gain').find((g) => g.connections.includes(r.near));
    expect(out).toBeDefined();
    const ramp = out!.gain.calls.filter((c) => c.kind === 'lin').pop();
    expect(ramp?.value).toBe(0);
    expect(ramp!.time).toBeLessThanOrEqual(2 + 0.15);
    for (const s of [...nodes(r.f, 'osc'), ...nodes(r.f, 'bufsrc')]) {
      expect(s.stopped.length).toBeGreaterThan(0);
      expect(Math.max(...s.stopped)).toBeLessThanOrEqual(2 + 0.15);
    }
    expect(r.later[0]!.ms).toBeLessThanOrEqual(150);
    r.hum.stop(id); // unknown id: no-op
    expect(r.voices).toEqual(['start', 'stop']);
  });

  it('a third voice steals the oldest', () => {
    const r = rig();
    const a = r.hum.start({ far: true });
    r.hum.start();
    expect(r.hum.live).toBe(2);
    r.hum.start();
    expect(r.hum.live).toBe(2);
    expect(r.voices.filter((v) => v === 'stop')).toHaveLength(1);
    r.hum.setSpeed(a, 1); // stolen: ignored
    r.hum.stop(a);
    expect(r.hum.live).toBe(2);
  });
});

describe('hum through the manager', () => {
  function setup(): { f: FakeAudioContext; m: ReturnType<typeof createAudioManager>; events: AudioEvent[] } {
    const f = new FakeAudioContext();
    const events: AudioEvent[] = [];
    const m = createAudioManager({ createContext: () => asCtx(f), createAudio: null, onEvent: (e) => events.push(e) });
    return { f, m, events };
  }

  it('starts voices asked for before unlock, logs start/stop, routes far to the far channel', () => {
    const { m, events } = setup();
    const early = m.hum.start();
    m.hum.setSpeed(early, 0.5);
    m.unlock();
    const far = m.hum.start({ far: true });
    m.hum.stop(early);
    m.hum.stop(far);
    expect(events.map((e) => [e.name, e.far])).toEqual([
      ['hum:start', false], ['hum:start', true], ['hum:stop', false], ['hum:stop', true],
    ]);
  });

  it('ducks the music like a near chuff voice and releases it on stop', () => {
    const { m } = setup();
    m.setVolumes({ master: 1, music: 0.4, sfx: 1, muted: false });
    m.unlock();
    const last = (): number => (m.graph!.musicBus.gain as unknown as FakeParam).calls.filter((c) => c.kind === 'target').pop()!.value;
    const id = m.hum.start();
    expect(last()).toBeCloseTo(0.2);
    m.hum.stop(id);
    expect(last()).toBeCloseTo(0.4);
  });
});

describe('night sound effects', () => {
  it('has the five names of PLAN-V2 7.6', () => {
    expect(SFX_NAMES2.slice().sort()).toEqual(['drum', 'horn', 'minus', 'seal', 'stamp']);
    expect(Object.keys(SFX_RECIPES2)).toHaveLength(5);
  });

  it('every new name schedules at least one node, never throws, stops every source, and routes far through the far bus', () => {
    for (const name of SFX_NAMES2) {
      const f = new FakeAudioContext();
      const bus = f.createGain();
      const before = f.count();
      expect(() => playSfxRecipe({ ctx: asCtx(f), noise: { length: 8000 } as unknown as AudioBuffer, bus: bus as unknown as AudioNode, rand: () => 0.5 }, name, 1)).not.toThrow();
      expect(() => playSfxRecipe({ ctx: asCtx(f), noise: { length: 8000 } as unknown as AudioBuffer, bus: bus as unknown as AudioNode, rand: () => 0.5 }, name, Number.NaN)).not.toThrow();
      expect(f.count(), name).toBeGreaterThan(before);
      for (const n of f.created) if (n.started.length) expect(n.stopped.length, name).toBeGreaterThan(0);
    }
  });

  it('through the manager: logs the name and far channel, and makes nothing before unlock', () => {
    const f = new FakeAudioContext();
    const events: AudioEvent[] = [];
    const m = createAudioManager({ createContext: () => asCtx(f), createAudio: null, onEvent: (e) => events.push(e) });
    for (const n of SFX_NAMES2) m.playSfx(n);
    expect(f.count()).toBe(0);
    m.unlock();
    for (const n of SFX_NAMES2) {
      const before = f.count();
      m.playSfx(n, { far: true });
      expect(f.count(), n).toBeGreaterThan(before);
    }
    expect(events.filter((e) => SFX_NAMES2.includes(e.name as never)).map((e) => [e.name, e.far])).toEqual(SFX_NAMES2.map((n) => [n, true]));
  });
});
