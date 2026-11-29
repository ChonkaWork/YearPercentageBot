// The battle player's state machine (docs/PLAN.md 4.3): one timer per beat, speed ×1/×2/×4, skip, replay.
// It knows nothing about the DOM; the screen reads `get()` and plays the effects of the current beat.
import type { Beat } from './battleScript';

export type Speed = 1 | 2 | 4;

export interface PlayerState {
  beat: number;          // the beat that is playing (or shown, when paused or finished)
  playing: boolean;
  speed: Speed;
  finished: boolean;     // the last beat has run: the result card is up
  jumped: boolean;       // the beat was reached by skip or seek: show its end state without animating it
  run: number;           // counts every entry into a beat, so the screen can start its effects once per entry
}

export interface Timers { set(fn: () => void, ms: number): unknown; clear(h: unknown): void; now(): number }

export interface BattlePlayer {
  get(): PlayerState;
  subscribe(fn: (s: PlayerState) => void): () => void;
  play(): void;
  pause(): void;
  setSpeed(n: Speed): void;
  skip(): void;
  replay(): void;
  seek(beat: number): void;
  dispose(): void;
}

export interface PlayerOptions { speed?: Speed; paused?: boolean; beat?: number; finished?: boolean; timers?: Timers }

const defaultTimers: Timers = { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>), now: () => performance.now() };

export function createBattlePlayer(beats: Beat[], o: PlayerOptions = {}): BattlePlayer {
  const timers = o.timers ?? defaultTimers;
  const last = Math.max(0, beats.length - 1);
  let s: PlayerState = { beat: Math.min(o.beat ?? 0, last), playing: !o.paused && !o.finished, speed: o.speed ?? 1, finished: !!o.finished, jumped: !!o.finished, run: 1 };
  if (o.finished) s = { ...s, beat: last };
  const subs = new Set<(s: PlayerState) => void>();
  let handle: unknown = null;
  let startedAt = 0;
  let left = 0;        // ms still to wait for the current beat, in real time

  const emit = (): void => { for (const f of [...subs]) f(s); };
  const clear = (): void => { if (handle !== null) timers.clear(handle); handle = null; };
  const arm = (ms: number): void => {
    clear();
    left = ms;
    startedAt = timers.now();
    handle = timers.set(advance, ms);
  };
  const beatMs = (): number => (beats[s.beat]?.ms ?? 0) / s.speed;

  function advance(): void {
    handle = null;
    if (!s.playing) return;
    if (s.beat >= last) { s = { ...s, playing: false, finished: true }; emit(); return; }
    s = { ...s, beat: s.beat + 1, jumped: false, run: s.run + 1 };
    arm(beatMs());
    emit();
  }

  if (s.playing && beats.length > 0) arm(beatMs());
  else if (s.playing) s = { ...s, playing: false, finished: true };

  return {
    get: () => s,
    subscribe(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
    play() {
      if (s.playing || s.finished) return;
      s = { ...s, playing: true };
      arm(Math.max(0, left || beatMs()));
      emit();
    },
    pause() {
      if (!s.playing) return;
      left = Math.max(0, left - (timers.now() - startedAt));
      clear();
      s = { ...s, playing: false };
      emit();
    },
    setSpeed(n) {
      if (n === s.speed) return;
      // the beat that is running keeps its timer; the next one uses the new speed
      s = { ...s, speed: n };
      emit();
    },
    skip() {
      clear();
      left = 0;
      s = { ...s, beat: last, playing: false, finished: true, jumped: true, run: s.run + 1 };
      emit();
    },
    replay() {
      clear();
      s = { ...s, beat: 0, playing: true, finished: false, jumped: false, run: s.run + 1 };
      arm(beatMs());
      emit();
    },
    seek(beat) {
      clear();
      left = 0;
      const b = Math.max(0, Math.min(beat, last));
      s = { ...s, beat: b, playing: false, finished: b >= last, jumped: true, run: s.run + 1 };
      emit();
    },
    dispose() { clear(); subs.clear(); },
  };
}

/** The rows a beat starts from. */
export const rowsBefore = (beats: Beat[], i: number): Beat['after'] => beats[Math.max(0, i - 1)].after;

// The one player on screen, for the debug API (`__office.battle`).
export const battleRegistry: { player: BattlePlayer | null; beats: number } = { player: null, beats: 0 };
