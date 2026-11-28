import { describe, expect, it } from 'vitest';
import { createAudioManager } from './audioManager';
import { asCtx, FakeAudioContext, FakeMedia, FakeTimers, type FakeNode } from './fakeAudio';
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
    expect(names).toHaveLength(18);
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

  it('horn: a recipe exists, makes nothing before unlock, two tones that differ per car, cheerful van', () => {
    expect(SFX_NAMES).toContain('horn');
    const cold = setup();
    cold.m.playSfx('horn', 1, 3);
    cold.m.playSfx('pop', 1, 2);
    expect(cold.f.count()).toBe(0);
    const oscFreqs = (car: number): number[] => {
      const { f, m } = setup();
      m.unlock();
      const before = f.created.length;
      m.playSfx('horn', 1, car);
      return f.created
        .slice(before)
        .filter((n) => n.kind === 'osc')
        .map((n) => n.frequency.calls[0]?.value ?? 0);
    };
    const ember = oscFreqs(0);
    expect(ember).toHaveLength(2);
    expect(ember[1]! / ember[0]!).toBeCloseTo(1.26, 2);
    const other = oscFreqs(7);
    expect(other[0]).not.toBe(ember[0]);
    expect(Math.abs(Math.log2(other[0]! / ember[0]!))).toBeLessThan(0.25); // a little, not a different note
    expect(oscFreqs(2)).toHaveLength(4); // the van toots twice
    expect(oscFreqs(99)).toHaveLength(2); // out-of-range car index is clamped, never throws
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

describe('file music', () => {
  function fileSetup() {
    const f = new FakeAudioContext();
    const t = new FakeTimers();
    const els: FakeMedia[] = [];
    const m = createAudioManager({
      createContext: () => asCtx(f),
      createAudio: () => {
        const e = new FakeMedia();
        els.push(e);
        return e;
      },
      setTimer: t.set,
      clearTimer: t.clear,
    });
    const el = (name: string) => els.find((e) => e.src === `./music/${name}.mp3`);
    const gainOf = (name: string) => {
      const src = f.created.find((n) => n.kind === 'mediasrc' && (n as FakeNode & { el: FakeMedia }).el.src === `./music/${name}.mp3`)!;
      return src.connections[0] as FakeNode;
    };
    return { f, t, els, m, el, gainOf };
  }
  const lastRamp = (g: FakeNode) => g.gain.calls.filter((c) => c.kind === 'lin').pop();

  it('creates no elements before unlock, then plays the pending key from unlock', () => {
    const { els, m, el } = fileSetup();
    m.playMusic('menu');
    expect(els.length).toBe(0);
    m.unlock();
    expect(els.length).toBe(2);
    const e = el('menu')!;
    expect(e.loop).toBe(true);
    expect(e.preload).toBe('auto');
    expect(e.playCalls).toBe(1);
  });

  it('selects the file for each key and fades in on canplay', () => {
    const { m, el, gainOf, f } = fileSetup();
    m.unlock();
    m.playMusic('ochre');
    expect(el('ochre')).toBeDefined();
    expect(m.graph!.music.playing).toBe(false);
    el('ochre')!.fire('canplay');
    expect(lastRamp(gainOf('ochre'))).toMatchObject({ value: 1, time: f.currentTime + 0.8 });
    expect(m.graph!.music.playing).toBe(true);
    expect(gainOf('ochre').connections).toContain(m.graph!.musicBus);
    // no procedural nodes were started
    expect(f.created.filter((n) => n.kind === 'osc').length).toBe(0);
  });

  it('same key is a no-op and crossfades on change', () => {
    const { m, el, gainOf, t, f } = fileSetup();
    m.unlock();
    m.playMusic('menu');
    el('menu')!.fire('canplay');
    const n = f.count();
    const calls = el('menu')!.playCalls;
    m.playMusic('menu');
    expect(f.count()).toBe(n);
    expect(el('menu')!.playCalls).toBe(calls);
    m.playMusic('pinewake');
    el('pinewake')!.fire('canplay');
    expect(lastRamp(gainOf('menu'))!.value).toBe(0);
    expect(lastRamp(gainOf('pinewake'))!.value).toBe(1);
    expect(el('menu')!.paused).toBe(false); // still audible during the fade
    t.advance(1000);
    expect(el('menu')!.paused).toBe(true);
    expect(m.graph!.music.key).toBe('pinewake');
  });

  it('uses exactly two elements and sources, switching src and crossfading A/B', () => {
    const { m, els, el, gainOf, f, t } = fileSetup();
    m.playMusic('menu');
    m.unlock();
    expect(els.length).toBe(2);
    const [a, b] = els as [FakeMedia, FakeMedia];
    // pending key's element plays; the other is primed muted (play then pause, silent src)
    expect(el('menu')).toBe(a);
    expect(b.playCalls).toBe(1);
    expect(b.pauseCalls).toBe(1);
    expect(b.src.startsWith('data:audio')).toBe(true);
    a.fire('canplay');
    for (const k of ['pinewake', 'finalLap', 'ochre', 'results'] as const) {
      m.playMusic(k);
      const e = el(k.toLowerCase())!;
      expect(els).toContain(e);
      e.fire('canplay');
      t.advance(1000);
    }
    expect(els.length).toBe(2);
    expect(f.created.filter((n) => n.kind === 'mediasrc').length).toBe(2);
    // alternating: menu on A, pinewake on B, finallap on A, ochre on B, results on A
    expect(a.src).toBe('./music/results.mp3');
    expect(b.src).toBe('./music/ochre.mp3');
    expect(a.srcHistory).toEqual(['./music/menu.mp3', './music/finallap.mp3', './music/results.mp3']);
    expect(lastRamp(gainOf('results'))!.value).toBe(1);
    expect(lastRamp(gainOf('ochre'))!.value).toBe(0);
    expect(b.paused).toBe(true);
    expect(a.paused).toBe(false);
  });

  it('falls back to procedural on error and never throws', () => {
    const { m, el, f } = fileSetup();
    m.unlock();
    m.playMusic('neonhaven');
    el('neonhaven')!.fire('error');
    expect(m.graph!.music.playing).toBe(true);
    expect(f.created.some((n) => n.kind === 'gain')).toBe(true);
    // a failed key goes straight to procedural afterwards
    m.playMusic('menu');
    el('menu')!.fire('canplay');
    m.playMusic('neonhaven');
    expect(m.graph!.music.key).toBe('neonhaven');
    expect(m.graph!.music.playing).toBe(true);
    m.stopMusic(0);
    expect(m.graph!.music.playing).toBe(false);
  });

  it('falls back after the 4 s timeout, and switches to the file if it arrives later', () => {
    const { m, el, t, gainOf } = fileSetup();
    m.unlock();
    m.playMusic('frostfell');
    t.advance(3900);
    expect(m.graph!.music.playing).toBe(false);
    t.advance(200);
    expect(m.graph!.music.playing).toBe(true); // procedural
    el('frostfell')!.fire('canplay');
    expect(lastRamp(gainOf('frostfell'))!.value).toBe(1);
  });

  it('finalLap uses the region procedural loop as fallback', () => {
    const { m, el } = fileSetup();
    m.unlock();
    m.playMusic('afterglow');
    el('afterglow')!.fire('canplay');
    m.playMusic('finalLap');
    
    expect(el('finallap')!.src).toBe('./music/finallap.mp3');
    el('finallap')!.fire('error');
    expect(m.graph!.music.key).toBe('finalLap');
    expect(m.graph!.music.playing).toBe(true);
  });

  it('suspend pauses the element and resume restarts it', () => {
    const { m, el } = fileSetup();
    m.unlock();
    m.playMusic('menu');
    const e = el('menu')!;
    e.fire('canplay');
    m.suspend();
    expect(e.paused).toBe(true);
    m.resume();
    expect(e.paused).toBe(false);
  });

  it('survives a rejected play() and retries on a later gesture', async () => {
    const { m, el } = fileSetup();
    m.playMusic('menu');
    m.unlock();
    const e = el('menu')!;
    e.rejectPlay = true;
    e.paused = true;
    e.fire('canplay');
    await Promise.resolve();
    e.rejectPlay = false;
    m.unlock();
    expect(e.paused).toBe(false);
  });

  it('keeps procedural music when media elements are unavailable', () => {
    const { m } = (() => {
      const f = new FakeAudioContext();
      return { m: createAudioManager({ createContext: () => asCtx(f), createAudio: null }) };
    })();
    m.unlock();
    m.playMusic('finalLap');
    expect(m.graph!.music.playing).toBe(true);
  });
});
