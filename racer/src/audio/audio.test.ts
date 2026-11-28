import { describe, expect, it } from 'vitest';
import { createAudioManager } from './audioManager';
import { asCtx, FakeAudioContext, type FakeNode } from './fakeAudio';
import { compose, createScheduler, MUSIC_KEYS, planStep, type MusicKey } from './music';
import { SFX_NAMES, SFX_RECIPES } from './sfx';
import { audio } from './index';
import { gearModel, rpmToHz } from './engineSound';

function setup(): { f: FakeAudioContext; m: ReturnType<typeof createAudioManager>; made: () => number } {
  const f = new FakeAudioContext();
  let n = 0;
  const m = createAudioManager({
    createContext: () => {
      n++;
      return asCtx(f);
    },
  });
  return { f, m, made: () => n };
}

describe('audio manager lifecycle', () => {
  it('creates nothing before unlock', () => {
    const { f, m, made } = setup();
    m.playSfx('click');
    m.startEngine('ember');
    m.updateEngine(0.5, 1, false, false);
    m.playMusic('menu');
    m.setVolumes({ master: 1, music: 1, sfx: 1, muted: false });
    expect(made()).toBe(0);
    expect(f.count()).toBe(0);
  });

  it('unlock is idempotent and retries resume', async () => {
    const { f, m, made } = setup();
    f.resumeFails = true;
    m.unlock();
    const nodes = f.count();
    expect(nodes).toBeGreaterThan(0);
    await Promise.resolve();
    expect(f.state).toBe('suspended');
    f.resumeFails = false;
    m.unlock();
    m.unlock();
    expect(made()).toBe(1);
    expect(f.count()).toBe(nodes); // no graph rebuild
    expect(f.resumeCalls).toBe(2);
    expect(f.state).toBe('running');
  });

  it('maps volume and mute to bus gains', () => {
    const { m } = setup();
    m.unlock();
    m.setVolumes({ master: 0.5, music: 0.4, sfx: 0.6, muted: false });
    const g = m.graph!;
    expect(g.master.gain.value).toBeDefined();
    const last = (n: GainNode): number => (n.gain as unknown as { lastTarget(): number }).lastTarget();
    expect(last(g.master)).toBeCloseTo(0.5);
    expect(last(g.musicBus)).toBeGreaterThan(0);
    expect(last(g.musicBus)).toBeLessThan(last(g.sfxBus));
    m.setVolumes({ master: 0.5, music: 0.4, sfx: 0.6, muted: true });
    expect(last(g.master)).toBe(0);
  });

  it('applies volumes set before unlock', () => {
    const { m } = setup();
    m.setVolumes({ master: 0.25, music: 1, sfx: 1, muted: false });
    m.unlock();
    const last = (n: GainNode): number => (n.gain as unknown as { lastTarget(): number }).lastTarget();
    expect(last(m.graph!.master)).toBeCloseTo(0.25);
  });

  it('starts pending engine and music on unlock', () => {
    const { f, m } = setup();
    m.startEngine('bruin');
    m.playMusic('ochre');
    m.unlock();
    expect(f.created.filter((n) => n.kind === 'osc').length).toBeGreaterThanOrEqual(3);
    expect(m.graph!.music.playing).toBe(true);
    m.stopMusic(0);
    expect(m.graph!.music.playing).toBe(false);
  });

  it('suspend and resume are safe', () => {
    const { f, m } = setup();
    m.suspend();
    m.resume();
    m.unlock();
    m.suspend();
    expect(f.suspendCalls).toBe(1);
    m.unlock(); // held: does not resume
    expect(f.state).toBe('suspended');
    m.resume();
    expect(f.state).toBe('running');
  });
});

describe('engine', () => {
  it('updateEngine creates no nodes', () => {
    const { f, m } = setup();
    m.unlock();
    m.startEngine('sable');
    const before = f.count();
    for (let i = 0; i < 500; i++) {
      f.currentTime += 1 / 60;
      m.updateEngine((i % 100) / 100, i % 2, i % 50 < 10, i % 70 < 5);
    }
    expect(f.count()).toBe(before);
  });

  it('gear model stays in range and dips pitch with upshifts', () => {
    for (let i = 0; i <= 100; i++) {
      const { rpm, gear } = gearModel(i / 100);
      expect(rpm).toBeGreaterThanOrEqual(0.25);
      expect(rpm).toBeLessThanOrEqual(1);
      expect(gear).toBeLessThan(5);
    }
    expect(rpmToHz(0.25)).toBeGreaterThan(55);
    expect(rpmToHz(1)).toBeCloseTo(220);
  });

  it('stop releases the voice and update after stop is a no-op', () => {
    const { f, m } = setup();
    m.unlock();
    m.startEngine('ember');
    m.stopEngine();
    const n = f.count();
    m.updateEngine(0.5, 1, true, true);
    expect(f.count()).toBe(n);
    const osc = f.created.find((x) => x.kind === 'osc') as FakeNode;
    expect(osc.stopped.length).toBeGreaterThan(0);
  });
});

describe('sfx', () => {
  it('every SfxName has a recipe that builds nodes', () => {
    const names = Object.keys(SFX_RECIPES);
    expect(names).toHaveLength(16);
    expect(SFX_NAMES.sort()).toEqual(names.sort());
    for (const name of SFX_NAMES) {
      const { f, m } = setup();
      m.unlock();
      const before = f.count();
      m.playSfx(name, 1);
      expect(f.count(), name).toBeGreaterThan(before);
      // every started source is stopped
      for (const n of f.created) if (n.started.length) expect(n.stopped.length, name).toBeGreaterThan(0);
    }
  });

  it('orb pitch climbs and resets after 1.5 s', () => {
    const { f, m } = setup();
    m.unlock();
    const freqs = (): number[] => f.created.filter((n) => n.kind === 'osc').map((n) => n.frequency.calls[0]?.value ?? 0);
    f.currentTime = 100;
    m.playSfx('orb');
    f.currentTime = 100.2;
    m.playSfx('orb');
    const a = freqs();
    expect(a[2]!).toBeGreaterThan(a[0]!);
    f.currentTime = 105;
    m.playSfx('orb');
    const b = freqs();
    expect(b[4]!).toBeCloseTo(a[0]!, 0);
  });
});

describe('music scheduler', () => {
  it('schedules each step exactly once across timer jitter and stops cleanly', () => {
    let now = 0;
    const seen: number[] = [];
    const times: number[] = [];
    let timer: (() => void) | null = null;
    const s = createScheduler({
      now: () => now,
      stepDur: 0.15,
      onStep: (st, t) => {
        seen.push(st);
        times.push(t);
      },
      setTimer: (fn) => {
        timer = fn;
        return 1;
      },
      clearTimer: () => {
        timer = null;
      },
    });
    s.start();
    let seed = 7;
    for (let i = 0; i < 400; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      now += 0.02 + (seed % 20) / 1000; // 20..40 ms jitter
      timer!();
    }
    expect(seen.length).toBeGreaterThan(20);
    expect(seen).toEqual(seen.map((_, i) => i));
    for (let i = 1; i < times.length; i++) expect(times[i]! - times[i - 1]!).toBeCloseTo(0.15, 6);
    expect(times[times.length - 1]!).toBeLessThan(now + 0.12 + 1e-9);
    s.stop();
    expect(s.running).toBe(false);
    expect(timer).toBeNull();
    const n = seen.length;
    now += 5;
    s.tick(); // manual tick after stop would run, but timer is gone
    expect(seen.length).toBeGreaterThanOrEqual(n);
  });

  it('music play creates only one-shot nodes per step and stops the scheduler', () => {
    const { f, m } = setup();
    m.unlock();
    m.playMusic('neonhaven');
    const music = m.graph!.music;
    expect(music.playing).toBe(true);
    m.playMusic('neonhaven');
    const count = f.created.filter((n) => n.kind === 'gain').length;
    m.playMusic('frostfell');
    expect(music.key).toBe('frostfell');
    expect(f.created.filter((n) => n.kind === 'gain').length).toBeGreaterThan(count);
    m.stopMusic(10);
    expect(music.playing).toBe(false);
    expect(music.key).toBeNull();
  });
});

describe('composition', () => {
  const keys = Object.keys(MUSIC_KEYS) as MusicKey[];
  it('has eight keys with tempo 96..132', () => {
    expect(keys).toHaveLength(8);
    for (const k of keys) {
      expect(MUSIC_KEYS[k].bpm).toBeGreaterThanOrEqual(96);
      expect(MUSIC_KEYS[k].bpm).toBeLessThanOrEqual(132);
    }
  });
  it('is deterministic and varies across sections', () => {
    for (const k of keys) {
      const a = compose(k);
      expect(JSON.stringify(a.arp)).toBe(JSON.stringify(compose(k).arp));
      const sig = (sec: number): string => {
        let s = '';
        for (let i = 0; i < 128; i++) {
          const p = planStep(a, sec * 128 + i);
          s += `${p.bassMidi}.${p.arpMidi}.${p.kick ? 1 : 0}${p.hat};`;
        }
        return s;
      };
      expect(new Set([0, 1, 2, 3].map(sig)).size, k).toBeGreaterThan(2);
      for (let i = 0; i < 512; i++) {
        const p = planStep(a, i);
        for (const mi of [p.bassMidi, p.arpMidi]) if (mi !== null) expect(mi).toBeGreaterThan(30);
      }
    }
    expect(JSON.stringify(compose('menu').progressions)).not.toBe(JSON.stringify(compose('ochre').progressions));
  });
});

describe('no AudioContext', () => {
  it('default export and null-context manager are safe no-ops', () => {
    const m = createAudioManager({ createContext: () => null });
    for (const a of [m, audio]) {
      a.unlock();
      a.setVolumes({ master: 1, music: 1, sfx: 1, muted: false });
      for (const n of SFX_NAMES) a.playSfx(n);
      a.startEngine('ember');
      a.updateEngine(1, 1, true, true);
      a.stopEngine();
      a.playMusic('menu');
      a.stopMusic(100);
      a.suspend();
      a.resume();
    }
    expect(m.graph).toBeNull();
  });
});
