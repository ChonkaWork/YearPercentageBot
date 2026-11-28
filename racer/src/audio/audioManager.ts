import type { CarId } from '../shared/types';
import { mulberry32 } from '../shared/rng';
import { createEngineSound, type EngineSound } from './engineSound';
import { createFileMusic, defaultCreateAudio, type FileMusic, type MediaLike, type PlayKey } from './fileMusic';
import { createMusic } from './music';
import { playSfxRecipe } from './sfx';
import type { AudioManager, SfxName } from './index';

export interface Volumes {
  master: number;
  music: number;
  sfx: number;
  muted: boolean;
}

export interface ManagerOpts {
  /** Returns a new AudioContext, or null when unsupported. Injectable for tests. */
  createContext?: () => AudioContext | null;
  /** Hook the page visibility API (browser only). */
  watchVisibility?: boolean;
  /** Creates a media element for a music url. Defaults to `new Audio(url)` where available. */
  createAudio?: (() => MediaLike | null) | null;
  /** Timer hooks for the music load timeout and fade cleanup (tests). */
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (h: unknown) => void;
}

// Mix: music sits under engine and sfx.
const BUS_ENGINE = 0.55;
const BUS_SFX = 0.8;
const BUS_MUSIC = 0.3;

function defaultCreateContext(): AudioContext | null {
  const g = globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const Ctor = g.AudioContext ?? g.webkitAudioContext;
  if (!Ctor) return null;
  try {
    return new Ctor({ latencyHint: 'interactive' });
  } catch {
    try {
      return new Ctor();
    } catch {
      return null;
    }
  }
}

interface Graph {
  ctx: AudioContext;
  master: GainNode;
  engineBus: GainNode;
  sfxBus: GainNode;
  musicBus: GainNode;
  engine: EngineSound;
  music: FileMusic;
  noise: AudioBuffer;
}

export function createAudioManager(opts: ManagerOpts = {}): AudioManager & { readonly graph: Graph | null } {
  const make = opts.createContext ?? defaultCreateContext;
  let g: Graph | null = null;
  let vol: Volumes = { master: 0.8, music: 0.7, sfx: 0.9, muted: false };
  let pendingCar: CarId | null = null;
  let pendingMusic: PlayKey | null = null;
  let heldSuspend = false;
  let lastBoostSfx = -10;

  function applyVolumes(): void {
    if (!g) return;
    const t = g.ctx.currentTime;
    g.master.gain.setTargetAtTime(vol.muted ? 0 : clamp01(vol.master), t, 0.02);
    g.musicBus.gain.setTargetAtTime(BUS_MUSIC * clamp01(vol.music), t, 0.02);
    const s = BUS_SFX * clamp01(vol.sfx);
    g.sfxBus.gain.setTargetAtTime(s, t, 0.02);
    g.engineBus.gain.setTargetAtTime(BUS_ENGINE * clamp01(vol.sfx), t, 0.02);
  }

  function build(ctx: AudioContext): Graph {
    const master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 24;
    comp.ratio.value = 4;
    comp.attack.value = 0.005;
    comp.release.value = 0.2;
    master.connect(comp).connect(ctx.destination);

    const engineBus = ctx.createGain();
    const sfxBus = ctx.createGain();
    const musicBus = ctx.createGain();
    // Phone speakers cannot reproduce deep lows; keep them out of the mix.
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 70;
    engineBus.connect(hp).connect(master);
    sfxBus.connect(master);
    musicBus.connect(master);

    const rate = ctx.sampleRate || 44100;
    const noise = ctx.createBuffer(1, rate, rate);
    const data = noise.getChannelData(0);
    const rng = mulberry32(0xa11ce);
    for (let i = 0; i < data.length; i++) data[i] = rng.next() * 2 - 1;

    const engine = createEngineSound({ ctx, noise, bus: engineBus });
    const procedural = createMusic({ ctx, noise, bus: musicBus });
    const music = createFileMusic({
      ctx,
      procedural,
      bus: musicBus,
      createAudio: opts.createAudio === undefined ? defaultCreateAudio() : opts.createAudio,
      setTimer: opts.setTimer,
      clearTimer: opts.clearTimer,
    });
    return { ctx, master, engineBus, sfxBus, musicBus, engine, music, noise };
  }

  function kick(ctx: AudioContext): void {
    if (ctx.state === 'running') return;
    try {
      const p = ctx.resume();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      /* retried on next gesture */
    }
  }

  function playSilentBuffer(ctx: AudioContext): void {
    // Moves iOS from the ringer channel to the media channel (silent switch).
    try {
      const b = ctx.createBuffer(1, 1, 22050);
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.connect(ctx.destination);
      s.start(0);
      s.stop(ctx.currentTime + 0.05);
    } catch {
      /* ignore */
    }
  }

  const mgr: AudioManager & { readonly graph: Graph | null } = {
    get graph() {
      return g;
    },
    unlock() {
      if (!g) {
        let ctx: AudioContext | null = null;
        try {
          ctx = make();
        } catch {
          ctx = null;
        }
        if (!ctx) return;
        try {
          const nav = globalThis.navigator as (Navigator & { audioSession?: { type: string } }) | undefined;
          if (nav?.audioSession) nav.audioSession.type = 'playback';
        } catch {
          /* ignore */
        }
        g = build(ctx);
        applyVolumes();
        playSilentBuffer(ctx);
        if (pendingCar) g.engine.start(pendingCar);
        if (pendingMusic) g.music.play(pendingMusic);
      }
      if (!heldSuspend) {
        kick(g.ctx);
        g.music.nudge();
      }
    },
    setVolumes(v) {
      vol = { ...v };
      applyVolumes();
    },
    playSfx(name: SfxName, intensity = 1, variant = 0) {
      if (!g || g.ctx.state !== 'running') return;
      if (name === 'boost') {
        // a held BOOST chains a new cell every 2 s: only a fresh boost gets the whoomp
        const t = g.ctx.currentTime;
        const chained = t - lastBoostSfx < 2.4;
        lastBoostSfx = t;
        if (chained) return;
      }
      playSfxRecipe({ ctx: g.ctx, noise: g.noise, bus: g.sfxBus }, name, intensity, variant);
    },
    startEngine(car) {
      pendingCar = car;
      g?.engine.start(car);
    },
    updateEngine(speedFrac, throttle, boosting, offroad) {
      g?.engine.update(speedFrac, throttle, boosting, offroad);
    },
    stopEngine() {
      pendingCar = null;
      g?.engine.stop();
    },
    playMusic(key) {
      pendingMusic = key;
      g?.music.play(key);
    },
    stopMusic(fadeMs) {
      pendingMusic = null;
      g?.music.stop(fadeMs);
    },
    suspend() {
      heldSuspend = true;
      if (!g) return;
      g.music.suspend();
      try {
        const p = g.ctx.suspend();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch {
        /* ignore */
      }
    },
    resume() {
      heldSuspend = false;
      if (g) {
        kick(g.ctx);
        g.music.resume();
      }
    },
  };

  if (opts.watchVisibility && typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) mgr.suspend();
      else mgr.resume();
    });
  }
  return mgr;
}

function clamp01(x: number): number {
  return Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0;
}
