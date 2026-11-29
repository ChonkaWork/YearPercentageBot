import { mulberry32 } from '../shared/rng';
import { createChuff, type ChuffApi } from './chuff';
import { createHum, type HumApi } from './hum';
import { createFileMusic, defaultCreateAudio, type FileMusic, type MediaLike, type MusicSource } from './fileMusic';
import { createMusic, type MusicKey } from './music';
import { playSfxRecipe } from './sfx';
import type { AudioManager, SfxName } from './index';

export interface Volumes {
  master: number;
  music: number;
  sfx: number;
  muted: boolean;
}

/** One event for the debug log (PLAN 5.8 audioLog): sfx plays and chuff voice start/stop. */
export interface AudioEvent {
  name: string;
  t: number;
  far: boolean;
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
  /** Repeating timer for chuff voices (tests). */
  setInterval?: (fn: () => void, ms: number) => unknown;
  clearInterval?: (h: unknown) => void;
  /** Receives sfx plays and chuff start/stop events. */
  onEvent?: (e: AudioEvent) => void;
  /** Music source at start. The setting may change it later with setMusicSource. */
  musicSource?: MusicSource;
  /** Random source for the recipes (dice clicks, scribble pitch). Tests inject a fixed one. */
  rand?: () => number;
}

// Mix (PLAN 5.6): the sfx bus sits under the music at the default levels; the music bus is the music setting itself.
const BUS_SFX = 0.8;
/** -6 dB while a near chuff runs. */
const DUCK = 0.5;
const FAR_GAIN = 0.3;
const FAR_CUTOFF_HZ = 1200;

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

export interface Graph {
  ctx: AudioContext;
  master: GainNode;
  sfxBus: GainNode;
  /** Input of the opponent channel: gain 0.3 into the 1200 Hz low-pass, then the sfx bus. */
  farIn: GainNode;
  farLp: BiquadFilterNode;
  musicBus: GainNode;
  music: FileMusic;
  chuff: ChuffApi;
  hum: HumApi;
  noise: AudioBuffer;
}

export interface ManagerState {
  readonly graph: Graph | null;
}

export function createAudioManager(opts: ManagerOpts = {}): AudioManager & ManagerState {
  const make = opts.createContext ?? defaultCreateContext;
  const rand = opts.rand ?? mulberry32(0x5eed);
  let g: Graph | null = null;
  let vol: Volumes = { master: 0.8, music: 0.3, sfx: 0.8, muted: false };
  let pendingMusic: MusicKey | null = null;
  let musicSource: MusicSource = opts.musicSource ?? 'files';
  let heldSuspend = false;
  let nearVoices = 0;
  let lastNow = 0;

  /** Chuff voices are created before the graph exists (so the id is stable); they start at unlock. */
  interface PendingVoice { far: boolean; speed: number; inner: number | null }
  const voices = new Map<number, PendingVoice>();
  let voiceSeq = 0;
  /** The same for the bus-hum voices (PLAN-V2 7.6). */
  const humVoices = new Map<number, PendingVoice>();
  let humSeq = 0;

  const emit = (name: string, far: boolean): void => {
    const t = g ? g.ctx.currentTime : lastNow;
    lastNow = t;
    opts.onEvent?.({ name, t, far });
  };

  function clamp01(x: number): number {
    return Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0;
  }

  function applyVolumes(): void {
    if (!g) return;
    const t = g.ctx.currentTime;
    g.master.gain.setTargetAtTime(vol.muted ? 0 : clamp01(vol.master), t, 0.02);
    const duck = nearVoices > 0 ? DUCK : 1;
    g.musicBus.gain.setTargetAtTime(clamp01(vol.music) * duck, t, nearVoices > 0 ? 0.15 : 0.3);
    g.sfxBus.gain.setTargetAtTime(BUS_SFX * clamp01(vol.sfx), t, 0.02);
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

  function build(ctx: AudioContext): Graph {
    const master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 24;
    comp.ratio.value = 4;
    comp.attack.value = 0.005;
    comp.release.value = 0.2;
    master.connect(comp).connect(ctx.destination);

    const sfxBus = ctx.createGain();
    const musicBus = ctx.createGain();
    sfxBus.connect(master);
    musicBus.connect(master);

    const farIn = ctx.createGain();
    farIn.gain.value = FAR_GAIN;
    const farLp = ctx.createBiquadFilter();
    farLp.type = 'lowpass';
    farLp.frequency.value = FAR_CUTOFF_HZ;
    farIn.connect(farLp).connect(sfxBus);

    const rate = ctx.sampleRate || 44100;
    const noise = ctx.createBuffer(1, rate, rate);
    const data = noise.getChannelData(0);
    const rng = mulberry32(0xa11ce);
    for (let i = 0; i < data.length; i++) data[i] = rng() * 2 - 1;

    const procedural = createMusic({ ctx, bus: musicBus });
    const music = createFileMusic({
      ctx,
      procedural,
      bus: musicBus,
      createAudio: opts.createAudio === undefined ? defaultCreateAudio() : opts.createAudio,
      setTimer: opts.setTimer,
      clearTimer: opts.clearTimer,
      source: musicSource,
    });
    const chuff = createChuff({
      ctx,
      noise,
      near: sfxBus,
      far: farLp,
      setInterval: opts.setInterval,
      clearInterval: opts.clearInterval,
      onVoice: (phase, far) => {
        if (!far) nearVoices = Math.max(0, nearVoices + (phase === 'start' ? 1 : -1));
        emit(phase === 'start' ? 'chuff:start' : 'chuff:stop', far);
        if (g) applyVolumes();
      },
    });
    const hum = createHum({
      ctx,
      noise,
      near: sfxBus,
      far: farLp,
      onVoice: (phase, far) => {
        if (!far) nearVoices = Math.max(0, nearVoices + (phase === 'start' ? 1 : -1));
        emit(phase === 'start' ? 'hum:start' : 'hum:stop', far);
        if (g) applyVolumes();
      },
    });
    return { ctx, master, sfxBus, farIn, farLp, musicBus, music, chuff, hum, noise };
  }

  /** Starts the chuff voices that were asked for before the graph existed. */
  function realizeVoices(graph: Graph): void {
    for (const v of voices.values()) {
      v.inner = graph.chuff.start({ far: v.far });
      graph.chuff.setSpeed(v.inner, v.speed);
    }
    for (const v of humVoices.values()) {
      v.inner = graph.hum.start({ far: v.far });
      graph.hum.setSpeed(v.inner, v.speed);
    }
  }

  const mgr: AudioManager & ManagerState = {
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
        realizeVoices(g);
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
    playSfx(name: SfxName, o) {
      if (!g || g.ctx.state !== 'running') return;
      const far = !!o?.far;
      emit(name, far);
      playSfxRecipe({ ctx: g.ctx, noise: g.noise, bus: far ? g.farIn : g.sfxBus, rand }, name, o?.intensity ?? 1);
    },
    chuff: {
      start(o) {
        const id = ++voiceSeq;
        const rec: PendingVoice = { far: !!o?.far, speed: 0, inner: null };
        voices.set(id, rec);
        if (g) rec.inner = g.chuff.start({ far: rec.far });
        return id;
      },
      setSpeed(id, speedFrac) {
        const rec = voices.get(id);
        if (!rec) return;
        rec.speed = clamp01(speedFrac);
        if (g && rec.inner !== null) g.chuff.setSpeed(rec.inner, rec.speed);
      },
      stop(id) {
        const rec = voices.get(id);
        if (!rec) return;
        voices.delete(id);
        if (g && rec.inner !== null) g.chuff.stop(rec.inner);
      },
    },
    hum: {
      start(o) {
        const id = ++humSeq;
        const rec: PendingVoice = { far: !!o?.far, speed: 0, inner: null };
        humVoices.set(id, rec);
        if (g) rec.inner = g.hum.start({ far: rec.far });
        return id;
      },
      setSpeed(id, speedFrac) {
        const rec = humVoices.get(id);
        if (!rec) return;
        rec.speed = clamp01(speedFrac);
        if (g && rec.inner !== null) g.hum.setSpeed(rec.inner, rec.speed);
      },
      stop(id) {
        const rec = humVoices.get(id);
        if (!rec) return;
        humVoices.delete(id);
        if (g && rec.inner !== null) g.hum.stop(rec.inner);
      },
    },
    playMusic(key) {
      pendingMusic = key;
      g?.music.play(key);
    },
    setMusicSource(src) {
      musicSource = src;
      g?.music.setSource(src);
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

