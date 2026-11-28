// File-based music (CC0 MP3s in public/music) with the procedural generator as fallback (PLAN 5.6).
// One HTMLAudioElement per slot, two slots (A/B), routed through WebAudio so that volume and mute
// work on iOS (where element.volume is ignored). The "box" source plays only the procedural music.
import type { Music, MusicKey } from './music';

export type PlayKey = MusicKey;
export type MusicSource = 'files' | 'box';

/** The slice of HTMLAudioElement we use (fakeable in node tests). */
export interface MediaLike {
  src: string;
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
  /** Creates an empty element (called exactly twice); omit (or return null) where media elements are unavailable. */
  createAudio?: (() => MediaLike | null) | null;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (h: unknown) => void;
  bus: AudioNode;
  fadeSec?: number;
  timeoutMs?: number;
  source?: MusicSource;
}

export interface FileMusic extends Omit<Music, 'play' | 'key'> {
  readonly key: PlayKey | null;
  play(key: PlayKey): void;
  setSource(src: MusicSource): void;
  suspend(): void;
  resume(): void;
  /** Retry playback of the wanted track (called from later gestures; iOS may have refused). */
  nudge(): void;
}

/** 1-sample silent WAV used to prime the idle element in the unlock gesture. */
export const SILENT_WAV = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';

export function musicUrl(key: PlayKey): string {
  return `./music/${key}.mp3`;
}

export function defaultCreateAudio(): (() => MediaLike | null) | null {
  if (typeof Audio === 'undefined' || typeof document === 'undefined') return null;
  return () => {
    try {
      return new Audio() as unknown as MediaLike;
    } catch {
      return null;
    }
  };
}

interface Slot {
  el: MediaLike;
  gain: GainNode;
  srcKey: PlayKey | null;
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

  // Exactly two reusable elements (A/B). iOS only lets an element play() programmatically once it
  // has been played from a gesture, so both are primed in the first unlock gesture and then re-pointed
  // with `src` for every track change.
  let slots: Slot[] | null = null;
  let broken = !create;
  let key: PlayKey | null = null;
  let cur: Slot | null = null; // slot assigned to `key`
  let active: Slot | null = null; // slot that is audible (fading in or full)
  const failedKeys = new Set<PlayKey>();
  let suspended = false;
  let source: MusicSource = o.source ?? 'files';

  function ramp(sl: Slot, to: number): void {
    const now = ctx.currentTime;
    const p = sl.gain.gain;
    p.cancelScheduledValues(now);
    p.setValueAtTime(p.value, now);
    p.linearRampToValueAtTime(to, now + fade);
  }

  function tryPlay(sl: Slot): void {
    try {
      swallow(sl.el.play());
    } catch {
      /* retried by nudge() on the next gesture */
    }
  }

  function clearTimers(sl: Slot): void {
    if (sl.timer) clearT(sl.timer);
    if (sl.pauseTimer) clearT(sl.pauseTimer);
    sl.timer = null;
    sl.pauseTimer = null;
  }

  function fallback(sl: Slot): void {
    if (cur === sl && active !== sl && key) procedural.play(key);
  }

  function activate(sl: Slot): void {
    clearTimers(sl);
    active = sl;
    ramp(sl, 1);
    if (!suspended) tryPlay(sl);
    if (procedural.playing) procedural.stop(fade * 1000);
  }

  function fadeOut(sl: Slot): void {
    ramp(sl, 0);
    if (sl.pauseTimer) clearT(sl.pauseTimer);
    sl.pauseTimer = setT(() => {
      sl.pauseTimer = null;
      if (active !== sl) {
        try {
          sl.el.pause();
        } catch {
          /* ignore */
        }
      }
    }, fade * 1000 + 50);
  }

  function makeSlot(): Slot {
    const el = create!();
    if (!el) throw new Error('no audio element');
    el.loop = true;
    el.preload = 'auto';
    const src = ctx.createMediaElementSource(el as unknown as HTMLMediaElement); // once per element
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(gain);
    gain.connect(o.bus);
    const sl: Slot = { el, gain, srcKey: null, status: 'loading', timedOut: false, timer: null, pauseTimer: null };
    el.addEventListener('canplay', () => {
      if (sl.srcKey === null || sl.status === 'failed') return;
      sl.status = 'ready';
      if (sl.timer) clearT(sl.timer);
      sl.timer = null;
      if (cur === sl && active !== sl) activate(sl); // also a late arrival after the timeout
    });
    el.addEventListener('error', () => {
      if (sl.srcKey === null) return;
      sl.status = 'failed';
      failedKeys.add(sl.srcKey);
      if (sl.timer) clearT(sl.timer);
      sl.timer = null;
      fallback(sl);
    });
    return sl;
  }

  function point(sl: Slot, k: PlayKey): void {
    clearTimers(sl);
    sl.srcKey = k;
    sl.status = 'loading';
    sl.timedOut = false;
    sl.el.src = musicUrl(k);
    sl.timer = setT(() => {
      sl.timer = null;
      if (sl.status !== 'loading' || sl.srcKey !== k) return;
      sl.timedOut = true;
      fallback(sl);
    }, timeoutMs);
  }

  /** Muted play-then-pause so iOS lets this element be played programmatically later. */
  function prime(sl: Slot, url: string): void {
    try {
      sl.el.src = url;
      swallow(sl.el.play());
      sl.el.pause();
    } catch {
      /* ignore */
    }
  }

  /** Stops whatever file is assigned. A fade-out keeps its own pause timer; the load timer is dropped. */
  function stopFiles(): void {
    const c = cur;
    cur = null;
    if (c && c.timer) {
      clearT(c.timer);
      c.timer = null;
    }
    if (active) {
      fadeOut(active);
      active = null;
    } else if (c) {
      try {
        c.el.pause();
      } catch {
        /* ignore */
      }
    }
  }

  return {
    get key() {
      return key;
    },
    get playing() {
      return active !== null || procedural.playing;
    },
    setSource(src) {
      if (src === source) return;
      source = src;
      if (key === null) return;
      const k = key;
      key = null;
      stopFiles();
      this.play(k);
    },
    play(k) {
      if (key === k) return;
      const old = cur;
      key = k;
      cur = null;
      if (broken || failedKeys.has(k) || source === 'box') {
        if (active) {
          fadeOut(active);
          active = null;
        }
        procedural.play(k);
        return;
      }
      let first = false;
      if (!slots) {
        try {
          slots = [makeSlot(), makeSlot()];
          first = true;
        } catch {
          broken = true;
          slots = null;
          procedural.play(k);
          return;
        }
      }
      let target = slots.find((s) => s.srcKey === k && s.status !== 'failed') ?? null;
      const reuse = target !== null;
      if (!target) target = slots.find((s) => s !== old && s !== active) ?? slots.find((s) => s !== old) ?? slots[0]!;
      if (active && active !== target) {
        fadeOut(active);
        active = null;
      } else if (old && old !== target && active === null) {
        // old track never became audible (still loading): just stop it
        try {
          old.el.pause();
        } catch {
          /* ignore */
        }
      }
      cur = target;
      if (procedural.playing) procedural.stop(fade * 1000);
      if (!reuse) point(target, k);
      else clearTimers(target);
      if (first) prime(slots.find((s) => s !== target)!, SILENT_WAV);
      if (target.status === 'ready') {
        activate(target);
        return;
      }
      if (!suspended) tryPlay(target);
      if (target.timedOut) procedural.play(k);
    },
    stop(fadeMs = 600) {
      key = null;
      cur = null;
      if (active) {
        fadeOut(active);
        active = null;
      }
      if (procedural.playing || procedural.key) procedural.stop(fadeMs);
    },
    suspend() {
      suspended = true;
      for (const sl of slots ?? []) {
        try {
          sl.el.pause();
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
      if (suspended || !cur || cur.status === 'failed') return;
      if ((active === cur || cur.status === 'loading') && cur.el.paused) tryPlay(cur);
    },
  };
}
