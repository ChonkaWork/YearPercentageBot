import { describe, expect, it } from 'vitest';
import { createAudioManager, type AudioEvent } from './audioManager';
import { asCtx, FakeAudioContext, FakeMedia, FakeTimers, type FakeNode } from './fakeAudio';
import { compose, createScheduler, MINOR_RAISED_SIXTH, MUSIC_KEYS, LOOP_STEPS, planStep, type MusicKey } from './music';
import { SFX_NAMES, SFX_RECIPES } from './sfx';
import { audio } from './index';

const SILENT = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';

interface Setup {
  f: FakeAudioContext;
  m: ReturnType<typeof createAudioManager>;
  made: () => number;
  events: AudioEvent[];
  timers: Map<number, () => void>;
}

function setup(extra: Partial<Parameters<typeof createAudioManager>[0]> = {}): Setup {
  const f = new FakeAudioContext();
  const events: AudioEvent[] = [];
  const timers = new Map<number, () => void>();
  let n = 0;
  let id = 0;
  const m = createAudioManager({
    createContext: () => {
      n++;
      return asCtx(f);
    },
    createAudio: null,
    setInterval: (fn) => {
      const k = ++id;
      timers.set(k, fn);
      return k;
    },
    clearInterval: (h) => void timers.delete(h as number),
    onEvent: (e) => events.push(e),
    ...extra,
  });
  return { f, m, made: () => n, events, timers };
}

const lastTarget = (n: FakeNode | GainNode): number => (n.gain as unknown as { lastTarget(): number }).lastTarget();
/** The fake graph nodes record their connections; the DOM types do not expose them. */
const conns = (n: unknown): unknown[] => (n as FakeNode).connections;

describe('audio manager lifecycle', () => {
  it('creates nothing before unlock', () => {
    const { f, m, made } = setup();
    m.playSfx('click');
    m.playMusic('lobby');
    const id = m.chuff.start();
    m.chuff.setSpeed(id, 0.5);
    m.setVolumes({ master: 1, music: 1, sfx: 1, muted: false });
    expect(made()).toBe(0);
    expect(f.count()).toBe(0);
  });

  it('unlock is idempotent and retries resume', () => {
    const { f, m, made } = setup();
    m.unlock();
    const nodes = f.count();
    f.resumeFails = true;
    f.state = 'suspended';
    m.unlock();
    m.unlock();
    expect(made()).toBe(1);
    expect(f.count()).toBe(nodes); // no graph rebuild
    expect(f.resumeCalls).toBeGreaterThan(0);
  });

  it('maps volume and mute to bus gains; the music bus is the music setting', () => {
    const { m } = setup();
    m.unlock();
    m.setVolumes({ master: 0.5, music: 0.4, sfx: 0.6, muted: false });
    const g = m.graph!;
    expect(lastTarget(g.master)).toBeCloseTo(0.5);
    expect(lastTarget(g.musicBus)).toBeCloseTo(0.4);
    expect(lastTarget(g.sfxBus)).toBeCloseTo(0.8 * 0.6);
    m.setVolumes({ master: 0.5, music: 0.4, sfx: 0.6, muted: true });
    expect(lastTarget(g.master)).toBe(0);
  });

  it('applies volumes set before unlock', () => {
    const { m } = setup();
    m.setVolumes({ master: 0.25, music: 1, sfx: 1, muted: false });
    m.unlock();
    expect(lastTarget(m.graph!.master)).toBeCloseTo(0.25);
  });

  it('starts pending music and pending chuff voices on unlock', () => {
    const { f, m } = setup({ createAudio: null });
    m.playMusic('journey');
    const id = m.chuff.start();
    m.chuff.setSpeed(id, 0.5);
    m.unlock();
    expect(m.graph!.music.playing).toBe(true);
    expect(m.graph!.music.key).toBe('journey');
    expect(f.created.some((n) => n.kind === 'bufsrc')).toBe(true); // puffs are scheduled
    m.stopMusic(0);
    expect(m.graph!.music.playing).toBe(false);
  });

  it('suspend and resume are safe and held across unlock', () => {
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

describe('sfx', () => {
  it('has the 19 names of PLAN 5.6 and nothing else', () => {
    expect(SFX_NAMES.slice().sort()).toEqual(
      ['click', 'back', 'dice', 'scribble', 'invalid', 'undo', 'done', 'whistle', 'bell', 'chime', 'tick', 'fanfare', 'floo', 'willow', 'coin', 'win', 'lose', 'join', 'leave'].sort(),
    );
    expect(Object.keys(SFX_RECIPES).length).toBe(19);
  });

  it('every SfxName schedules at least one node, never throws, and stops every source it starts', () => {
    for (const name of SFX_NAMES) {
      const { f, m } = setup();
      m.unlock();
      const before = f.count();
      expect(() => m.playSfx(name)).not.toThrow();
      expect(() => m.playSfx(name, { intensity: 99, far: true })).not.toThrow();
      expect(() => m.playSfx(name, { intensity: Number.NaN })).not.toThrow();
      expect(f.count(), name).toBeGreaterThan(before);
      for (const n of f.created) if (n.started.length) expect(n.stopped.length, name).toBeGreaterThan(0);
    }
  });

  it('makes nothing before unlock', () => {
    const cold = setup();
    for (const name of SFX_NAMES) cold.m.playSfx(name, { far: true });
    expect(cold.f.count()).toBe(0);
  });

  it('logs every play with its name and channel', () => {
    const { m, events } = setup();
    m.unlock();
    m.playSfx('coin');
    m.playSfx('floo', { far: true });
    expect(events.map((e) => [e.name, e.far])).toEqual([
      ['coin', false],
      ['floo', true],
    ]);
  });

  it('far routes through the 0.3 gain and the 1200 Hz low-pass, near goes straight to the sfx bus', () => {
    const { f, m } = setup();
    m.unlock();
    const g = m.graph!;
    expect(g.farIn.gain.value).toBe(0.3);
    expect(g.farLp.type).toBe('lowpass');
    expect(g.farLp.frequency.value).toBe(1200);
    expect(conns(g.farIn)).toContain(g.farLp);
    expect(conns(g.farLp)).toContain(g.sfxBus);

    const before = f.created.length;
    m.playSfx('click', { far: true });
    const farNodes = f.created.slice(before);
    expect(farNodes.some((n) => n.connections.includes(g.farIn))).toBe(true);
    expect(farNodes.some((n) => n.connections.includes(g.sfxBus))).toBe(false);

    const mark = f.created.length;
    m.playSfx('click');
    const nearNodes = f.created.slice(mark);
    expect(nearNodes.some((n) => n.connections.includes(g.sfxBus))).toBe(true);
    expect(nearNodes.some((n) => n.connections.includes(g.farIn))).toBe(false);
  });

  it('a recipe with a fixed random source builds the same nodes every time', () => {
    const { f, m } = setup({ rand: () => 0.5 });
    m.unlock();
    const count = (): number => {
      const before = f.created.length;
      m.playSfx('dice');
      return f.created.length - before;
    };
    expect(count()).toBe(count());
  });
});

describe('chuff through the manager', () => {
  it('a third voice steals the oldest and logs its stop; ducks music for near voices only', () => {
    const { m, events, timers } = setup();
    m.setVolumes({ master: 1, music: 0.4, sfx: 1, muted: false });
    m.unlock();
    const a = m.chuff.start({ far: true });
    const b = m.chuff.start();
    expect(events.filter((e) => e.name === 'chuff:start')).toHaveLength(2);
    expect(lastTarget(m.graph!.musicBus)).toBeCloseTo(0.2); // near voice b ducks by 6 dB
    const c = m.chuff.start();
    const stops = events.filter((e) => e.name === 'chuff:stop');
    expect(stops).toHaveLength(1);
    expect(stops[0]!.far).toBe(true); // the oldest (a, far) was stolen
    expect(timers.size).toBe(2);
    m.chuff.setSpeed(a, 1); // stolen: no effect, no throw
    m.chuff.stop(a);
    m.chuff.stop(b);
    m.chuff.stop(c);
    expect(lastTarget(m.graph!.musicBus)).toBeCloseTo(0.4); // no near voice left: full music
  });

  it('a voice started before unlock sounds after it, and stop before unlock is safe', () => {
    const { m, timers } = setup();
    const keep = m.chuff.start();
    const drop = m.chuff.start();
    m.chuff.stop(drop);
    m.unlock();
    expect(timers.size).toBe(1);
    m.chuff.setSpeed(keep, 0.4);
    m.chuff.stop(keep);
    expect(timers.size).toBe(0);
  });

  it('logs the start and stop of a far voice', () => {
    const { m, events } = setup();
    m.unlock();
    const id = m.chuff.start({ far: true });
    m.chuff.stop(id);
    expect(events.map((e) => [e.name, e.far])).toEqual([
      ['chuff:start', true],
      ['chuff:stop', true],
    ]);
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
    s.stop();
    expect(s.running).toBe(false);
    expect(timer).toBeNull();
  });

  it('playing music creates one-shot nodes and stops cleanly', () => {
    const { f, m } = setup();
    m.unlock();
    m.playMusic('lobby');
    const music = m.graph!.music;
    expect(music.playing).toBe(true);
    m.playMusic('lobby');
    const count = f.created.filter((n) => n.kind === 'gain').length;
    m.playMusic('journey');
    expect(music.key).toBe('journey');
    expect(f.created.filter((n) => n.kind === 'gain').length).toBeGreaterThan(count);
    m.stopMusic(10);
    expect(music.playing).toBe(false);
    expect(music.key).toBeNull();
  });
});

describe('composition (procedural music, PLAN 5.6)', () => {
  const keys = Object.keys(MUSIC_KEYS) as MusicKey[];

  it('has exactly two keys at 84 bpm in minor with a raised 6th', () => {
    expect(keys.sort()).toEqual(['journey', 'lobby']);
    for (const k of keys) {
      expect(MUSIC_KEYS[k].bpm).toBe(84);
      expect(MUSIC_KEYS[k].scale).toEqual(MINOR_RAISED_SIXTH);
      expect(MUSIC_KEYS[k].scale[2]).toBe(3); // minor third
      expect(MUSIC_KEYS[k].scale[5]).toBe(9); // raised sixth
      expect(MUSIC_KEYS[k].scale).not.toContain(8);
    }
  });

  it('is deterministic, varies across phrases, and stays in a singable range', () => {
    for (const k of keys) {
      const a = compose(k);
      expect(JSON.stringify(compose(k).lead)).toBe(JSON.stringify(a.lead));
      const sig = (phrase: number): string => {
        let s = '';
        for (let i = 0; i < LOOP_STEPS / 2; i++) {
          const p = planStep(a, phrase * (LOOP_STEPS / 2) + i);
          s += `${p.bassMidi}.${p.leadMidi};`;
        }
        return s;
      };
      expect(sig(0)).not.toBe(sig(1));
      for (let i = 0; i < LOOP_STEPS * 2; i++) {
        const p = planStep(a, i);
        for (const mi of [p.bassMidi, p.leadMidi]) if (mi !== null) expect(mi).toBeGreaterThan(30);
        if (p.leadMidi !== null) expect(p.leadMidi).toBeLessThan(110);
      }
    }
    expect(JSON.stringify(compose('lobby').lead)).not.toBe(JSON.stringify(compose('journey').lead));
  });

  it('puts a bass note on beat 1 of every bar and none in between', () => {
    const c = compose('lobby');
    for (let i = 0; i < LOOP_STEPS; i++) {
      const p = planStep(c, i);
      expect(p.bassMidi !== null, `step ${i}`).toBe(i % 6 === 0);
    }
  });
});

describe('file music', () => {
  function fileSetup(source?: 'files' | 'box') {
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
      musicSource: source,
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
    m.playMusic('lobby');
    expect(els.length).toBe(0);
    m.unlock();
    expect(els.length).toBe(2);
    const e = el('lobby')!;
    expect(e.loop).toBe(true);
    expect(e.preload).toBe('auto');
    expect(e.playCalls).toBe(1);
  });

  it('selects the file for each key and fades in on canplay', () => {
    const { m, el, gainOf, f } = fileSetup();
    m.unlock();
    m.playMusic('journey');
    expect(el('journey')).toBeDefined();
    expect(m.graph!.music.playing).toBe(false);
    el('journey')!.fire('canplay');
    expect(lastRamp(gainOf('journey'))).toMatchObject({ value: 1, time: f.currentTime + 0.8 });
    expect(m.graph!.music.playing).toBe(true);
    expect(gainOf('journey').connections).toContain(m.graph!.musicBus);
    expect(f.created.filter((n) => n.kind === 'osc').length).toBe(0); // no procedural nodes
  });

  it('same key is a no-op and crossfades on change', () => {
    const { m, el, gainOf, t, f } = fileSetup();
    m.unlock();
    m.playMusic('lobby');
    el('lobby')!.fire('canplay');
    const n = f.count();
    const calls = el('lobby')!.playCalls;
    m.playMusic('lobby');
    expect(f.count()).toBe(n);
    expect(el('lobby')!.playCalls).toBe(calls);
    m.playMusic('journey');
    el('journey')!.fire('canplay');
    expect(lastRamp(gainOf('lobby'))!.value).toBe(0);
    expect(lastRamp(gainOf('journey'))!.value).toBe(1);
    expect(el('lobby')!.paused).toBe(false); // still audible during the fade
    t.advance(1000);
    expect(el('lobby')!.paused).toBe(true);
    expect(m.graph!.music.key).toBe('journey');
  });

  it('uses exactly two elements and sources, alternating A/B', () => {
    const { m, els, el, f, t } = fileSetup();
    m.playMusic('lobby');
    m.unlock();
    expect(els.length).toBe(2);
    const [a, b] = els as [FakeMedia, FakeMedia];
    expect(el('lobby')).toBe(a);
    expect(b.playCalls).toBe(1);
    expect(b.pauseCalls).toBe(1);
    expect(b.src.startsWith('data:audio')).toBe(true);
    a.fire('canplay');
    for (const k of ['journey', 'lobby', 'journey'] as const) {
      m.playMusic(k);
      el(k)!.fire('canplay');
      t.advance(1000);
    }
    expect(els.length).toBe(2);
    expect(f.created.filter((n) => n.kind === 'mediasrc').length).toBe(2);
    // lobby on A, journey on B, then lobby and journey again reuse their slots: no new src is set
    expect(a.srcHistory).toEqual(['./music/lobby.mp3']);
    expect(b.srcHistory).toEqual([SILENT, './music/journey.mp3']);
    expect(a.paused).toBe(true); // the last switch faded A out
    expect(b.paused).toBe(false);
  });

  it('falls back to procedural on error and never throws', () => {
    const { m, el, f } = fileSetup();
    m.unlock();
    m.playMusic('journey');
    el('journey')!.fire('error');
    expect(m.graph!.music.playing).toBe(true);
    expect(f.created.some((n) => n.kind === 'gain')).toBe(true);
    m.playMusic('lobby');
    el('lobby')!.fire('canplay');
    m.playMusic('journey'); // failed key goes straight to procedural
    expect(m.graph!.music.key).toBe('journey');
    expect(m.graph!.music.playing).toBe(true);
    m.stopMusic(0);
    expect(m.graph!.music.playing).toBe(false);
  });

  it('falls back after the 4 s timeout, and switches to the file if it arrives later', () => {
    const { m, el, t, gainOf } = fileSetup();
    m.unlock();
    m.playMusic('lobby');
    t.advance(3900);
    expect(m.graph!.music.playing).toBe(false);
    t.advance(200);
    expect(m.graph!.music.playing).toBe(true); // procedural
    el('lobby')!.fire('canplay');
    expect(lastRamp(gainOf('lobby'))!.value).toBe(1);
  });

  it('the box source plays procedural music only and never creates media elements', () => {
    const { m, els } = fileSetup('box');
    m.unlock();
    m.playMusic('journey');
    expect(m.graph!.music.playing).toBe(true);
    expect(els.length).toBe(0);
  });

  it('switching the source at runtime swaps between file and box for the current key', () => {
    const { m, el, t } = fileSetup();
    m.unlock();
    m.playMusic('lobby');
    el('lobby')!.fire('canplay');
    expect(m.graph!.music.playing).toBe(true);
    m.setMusicSource('box');
    t.advance(1000);
    expect(m.graph!.music.key).toBe('lobby');
    expect(m.graph!.music.playing).toBe(true);
    expect(el('lobby')!.paused).toBe(true);
    m.setMusicSource('files');
    expect(el('lobby')!.paused).toBe(false);
  });

  it('suspend pauses the element and resume restarts it', () => {
    const { m, el } = fileSetup();
    m.unlock();
    m.playMusic('lobby');
    const e = el('lobby')!;
    e.fire('canplay');
    m.suspend();
    expect(e.paused).toBe(true);
    m.resume();
    expect(e.paused).toBe(false);
  });

  it('survives a rejected play() and retries on a later gesture', async () => {
    const { m, el } = fileSetup();
    m.playMusic('lobby');
    m.unlock();
    const e = el('lobby')!;
    e.rejectPlay = true;
    e.paused = true;
    e.fire('canplay');
    await Promise.resolve();
    e.rejectPlay = false;
    m.unlock();
    expect(e.paused).toBe(false);
  });

  it('keeps procedural music when media elements are unavailable', () => {
    const f = new FakeAudioContext();
    const m = createAudioManager({ createContext: () => asCtx(f), createAudio: null });
    m.unlock();
    m.playMusic('journey');
    expect(m.graph!.music.playing).toBe(true);
  });
});

describe('no AudioContext', () => {
  it('default export and null-context manager are safe no-ops', () => {
    const m = createAudioManager({ createContext: () => null });
    for (const a of [m, audio]) {
      a.unlock();
      a.setVolumes({ master: 1, music: 1, sfx: 1, muted: false });
      for (const n of SFX_NAMES) a.playSfx(n, { far: true });
      const id = a.chuff.start({ far: true });
      a.chuff.setSpeed(id, 1);
      a.chuff.stop(id);
      a.playMusic('lobby');
      a.setMusicSource('box');
      a.stopMusic(100);
      a.suspend();
      a.resume();
    }
    expect(m.graph).toBeNull();
  });
});
