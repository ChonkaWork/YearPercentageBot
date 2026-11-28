// File-based music (CC0 MP3s in public/music) with the procedural generator as fallback.
// One HTMLAudioElement per key, created lazily, routed through WebAudio so that volume and
// mute work on iOS (where element.volume is ignored).
import type { RegionId } from '../shared/types';
import type { Music, MusicKey } from './music';

export type PlayKey = MusicKey | 'finalLap';

/** The slice of HTMLAudioElement we use (fakeable in node tests). */
export interface MediaLike {
  loop: boolean;
  preload: string;
  readonly paused: boolean;
  readonly readyState: number;
  addEventListener(type: string, fn: () => void): void;
  play(): Promise<void> | void;
  pause(): void;
}

export interface FileMusicOpts {
  ctx: AudioContext;
  procedural: Music;
  /** Creates an element for a url; omit (or return null) where media elements are unavailable. */
  createAudio?: ((url: string) => MediaLike | null) | null;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (h: unknown) => void;
  bus: AudioNode;
  fadeSec?: number;
  timeoutMs?: number;
}

export interface FileMusic extends Omit<Music, 'play' | 'key'> {
  readonly key: PlayKey | null;
  play(key: PlayKey): void;
  suspend(): void;
  resume(): void;
  /** Retry playback of the wanted track (called from later gestures; iOS may have refused). */
  nudge(): void;
}

export function musicUrl(key: PlayKey): string {
  return `./music/${key.toLowerCase()}.mp3`; // finalLap -> finallap.mp3
}

export function defaultCreateAudio(): ((url: string) => MediaLike | null) | null {
  if (typeof Audio === 'undefined' || typeof document === 'undefined') return null;
  return (url) => {
    try {
      return new Audio(url) as unknown as MediaLike;
    } catch {
      return null;
    }
  };
}

interface Entry {
  el: MediaLike;
  gain: GainNode;
  status: 'loading' | 'ready' | 'failed';
  timedOut: boolean;
  timer: unknown;
  pauseTimer: unknown;
}

function swallow(p: unknown): void {
  if (p && typeof (p as Promise<void>).catch === 'function') (p as Promise<void>).catch(() => {});
}

export function createFileMusic(o: FileMusicOpts): FileMusic {
  const { ctx, procedural } = o;
  const fade = o.fadeSec ?? 0.8;
  const timeoutMs = o.timeoutMs ?? 4000;
  const setT = o.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearT = o.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));
  const create = typeof ctx.createMediaElementSource === 'function' ? o.createAudio ?? null : null;

  const entries = new Map<PlayKey, Entry>();
  let key: PlayKey | null = null;
  let active: PlayKey | null = null; // key whose file is audible (fading in or full)
  let lastRegion: RegionId | null = null;
  let suspended = false;

  const procKey = (k: PlayKey): MusicKey => (k === 'finalLap' ? lastRegion ?? 'saltglass' : k);

  function ramp(e: Entry, to: number): void {
    const now = ctx.currentTime;
    const p = e.gain.gain;
    p.cancelScheduledValues(now);
    p.setValueAtTime(p.value, now);
    p.linearRampToValueAtTime(to, now + fade);
  }

  function tryPlay(e: Entry): void {
    try {
      swallow(e.el.play());
    } catch {
      /* retried by nudge() on the next gesture */
    }
  }

  function fadeOutEntry(k: PlayKey): void {
    const e = entries.get(k);
    if (!e) return;
    ramp(e, 0);
    if (e.pauseTimer) clearT(e.pauseTimer);
    e.pauseTimer = setT(() => {
      e.pauseTimer = null;
      if (active !== k) {
        try {
          e.el.pause();
        } catch {
          /* ignore */
        }
      }
    }, fade * 1000 + 50);
  }

  function activate(k: PlayKey, e: Entry): void {
    if (e.pauseTimer) {
      clearT(e.pauseTimer);
      e.pauseTimer = null;
    }
    active = k;
    ramp(e, 1);
    if (!suspended) tryPlay(e);
    if (procedural.playing) procedural.stop(fade * 1000);
  }

  function fallback(k: PlayKey): void {
    if (key === k && active !== k) procedural.play(procKey(k));
  }

  function makeEntry(k: PlayKey): Entry | null {
    if (!create) return null;
    try {
      const el = create(musicUrl(k));
      if (!el) return null;
      el.loop = true;
      el.preload = 'auto';
      const src = ctx.createMediaElementSource(el as unknown as HTMLMediaElement);
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(gain);
      gain.connect(o.bus);
      const e: Entry = { el, gain, status: 'loading', timedOut: false, timer: null, pauseTimer: null };
      const ready = (): void => {
        if (e.status === 'failed') return;
        e.status = 'ready';
        if (e.timer) clearT(e.timer);
        e.timer = null;
        if (key === k && active !== k) activate(k, e); // also covers a late arrival after the timeout
      };
      const fail = (): void => {
        e.status = 'failed';
        if (e.timer) clearT(e.timer);
        e.timer = null;
        fallback(k);
      };
      el.addEventListener('canplay', ready);
      el.addEventListener('error', fail);
      e.timer = setT(() => {
        e.timer = null;
        if (e.status !== 'loading') return;
        e.timedOut = true;
        fallback(k);
      }, timeoutMs);
      entries.set(k, e);
      if (el.readyState >= 3) ready();
      return e;
    } catch {
      return null;
    }
  }

  return {
    get key() {
      return key;
    },
    get playing() {
      return active !== null || procedural.playing;
    },
    play(k) {
      if (key === k) return;
      if (k !== 'finalLap' && k !== 'menu' && k !== 'results') lastRegion = k;
      const prev = active;
      key = k;
      if (prev) {
        active = null;
        fadeOutEntry(prev);
      }
      let e = entries.get(k) ?? null;
      if (!e && create) e = makeEntry(k);
      if (!e || e.status === 'failed') {
        procedural.play(procKey(k));
        return;
      }
      if (procedural.playing) procedural.stop(fade * 1000);
      if (e.status === 'ready') {
        activate(k, e);
        return;
      }
      // Still loading: start the download/playback (inside the unlock gesture on iOS) and wait for canplay.
      if (!suspended) tryPlay(e);
      if (e.timedOut) procedural.play(procKey(k));
    },
    stop(fadeMs = 600) {
      key = null;
      if (active) {
        const k = active;
        active = null;
        fadeOutEntry(k);
      }
      if (procedural.playing || procedural.key) procedural.stop(fadeMs);
    },
    suspend() {
      suspended = true;
      for (const e of entries.values()) {
        try {
          e.el.pause();
        } catch {
          /* ignore */
        }
      }
    },
    resume() {
      suspended = false;
      this.nudge();
    },
    nudge() {
      if (suspended || !key) return;
      const e = entries.get(key);
      if (e && e.status !== 'failed' && (active === key || e.status === 'loading') && e.el.paused) tryPlay(e);
    },
  };
}
