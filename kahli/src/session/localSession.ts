// A `Session` whose game runs in the browser: against a bot, or two people on one phone (docs/PLAN.md 9.1).
import { chooseIntent } from '../ai/bot.ts';
import { UK } from '../content/uk.ts';
import { RULES } from '../content/rules.ts';
import { applyIntent, newGame } from '../engine/engine.ts';
import { plausibleGame } from '../engine/plausible.ts';
import { nextFullShelf } from '../engine/rules.ts';
import { viewFor } from '../engine/view.ts';
import { STORAGE } from '../shared/constants.ts';
import type { Session, Snapshot } from '../shared/session.ts';
import type { BotLevel, GameState, Intent, Seat } from '../shared/types.ts';

export interface LocalOptions {
  mode: 'bot' | 'hotseat';
  level?: BotLevel;                                  // bot mode; default 'greedy'
  free?: boolean;                                    // the free stove; `create(name, free)` of the Title overrides nothing when this is set
  seed?: number;                                     // default: random 32-bit
  /** Pause before a bot move in ms (a number, or a function for a random pause). 0 plays the bot's moves at once, without timers. */
  botDelay?: number | (() => number);
  resume?: boolean;                                  // `create` continues the saved game of the same mode when there is one
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  now?: () => number;
  timers?: { set(fn: () => void, ms: number): unknown; clear(h: unknown): void };
}

interface Saved { v: 1; mode: 'bot' | 'hotseat'; level: BotLevel | null; name: string; state: GameState }

function defaultStorage(): LocalOptions['storage'] {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

export function createLocalSession(o: LocalOptions): Session {
  const mode = o.mode;
  const level: BotLevel | null = mode === 'bot' ? (o.level ?? 'greedy') : null;
  const seed0 = o.seed ?? Math.floor(Math.random() * 0x100000000);
  const storage = o.storage === undefined ? defaultStorage() : o.storage;
  const now = o.now ?? (() => Date.now());
  const timers = o.timers ?? { set: (fn: () => void, ms: number) => setTimeout(fn, ms), clear: (h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>) };
  /** 700-1300 ms for a pick, 500 ms for a place. */
  const delayOf = (): number => {
    if (typeof o.botDelay === 'function') return o.botDelay();
    if (typeof o.botDelay === 'number') return o.botDelay;
    return state && state.phase === 'wall' ? 500 : 700 + Math.floor(Math.random() * 600);
  };

  let state: GameState | null = null;
  let names: [string | null, string | null] = [null, null];
  let myName = '';
  let forcedSeat: Seat | null = null;
  let lastError: string | null = null;
  let timer: unknown = null;
  let disposed = false;
  let snap: Snapshot;
  const subs = new Set<(s: Snapshot) => void>();

  const idle = (): Snapshot => ({
    status: 'idle', link: 'local', mode, botLevel: level, code: null, seat: 0, free: o.free ?? false, names: [null, null], connected: [true, true],
    rooms: [], view: null, lastError: null,
  });
  snap = idle();

  /** The first seat that has a shelf waiting for its column (free stove, wall phase). */
  const nextPlace = (st: GameState): Seat | null => (nextFullShelf(RULES, st.players[0]) ? 0 : nextFullShelf(RULES, st.players[1]) ? 1 : null);

  const seatNow = (): Seat => {
    if (mode === 'bot' || !state) return 0;
    if (forcedSeat !== null) return forcedSeat;
    if (state.phase === 'wall') return nextPlace(state) ?? state.turn;
    return state.turn;
  };

  const rebuild = (): void => {
    if (!state) { snap = idle(); return; }
    snap = {
      status: 'game', link: 'local', mode, botLevel: level, code: null, seat: seatNow(), free: state.free, names, connected: [true, true], rooms: [],
      view: viewFor(RULES, state, seatNow()), lastError,
    };
  };
  const notify = (): void => { rebuild(); for (const fn of [...subs]) fn(snap); };

  const save = (): void => {
    if (!storage || !state) return;
    try { storage.setItem(STORAGE.local, JSON.stringify({ v: 1, mode, level, name: myName, state } satisfies Saved)); } catch { /* blocked or full */ }
  };
  const forget = (): void => { try { storage?.removeItem(STORAGE.local); } catch { /* ignore */ } };

  const apply = (seat: Seat, intent: Intent): boolean => {
    if (!state) return false;
    const r = applyIntent(RULES, state, seat, intent, now());
    if (!r.ok) { lastError = r.error; return false; }
    state = r.state;
    lastError = null;
    return true;
  };

  const botsTurn = (): boolean => !!level && !!state && ((state.phase === 'draft' && state.turn === 1)
    || (state.phase === 'wall' && state.free && nextFullShelf(RULES, state.players[1]) !== null));
  const botMove = (): void => {
    if (!level || !state) return;
    apply(1, chooseIntent(RULES, viewFor(RULES, state, 1), level));
  };

  /** Bot housekeeping: the bot votes `again` as soon as the human has. */
  const settle = (): void => {
    if (!state || !level) return;
    if (state.phase === 'done' && state.again[0] && !state.again[1]) apply(1, { t: 'again', on: true });
  };

  const clearTimer = (): void => { if (timer !== null) { timers.clear(timer); timer = null; } };

  const scheduleBot = (): void => {
    if (disposed || timer !== null || !botsTurn()) return;
    const d = delayOf();
    if (d <= 0) {
      // no timers: play the whole run of bot moves now (its own places included)
      for (let guard = 0; guard < 200 && botsTurn(); guard++) botMove();
      save();
      notify();
      return;
    }
    timer = timers.set(() => {
      timer = null;
      if (disposed || !botsTurn()) return;
      botMove();
      save();
      notify();
      scheduleBot();
    }, d);
  };

  const changed = (): void => { forcedSeat = null; settle(); save(); notify(); scheduleBot(); };

  const resume = (): { state: GameState; name: string } | null => {
    if (!storage || !o.resume) return null;
    try {
      const raw = storage.getItem(STORAGE.local);
      if (!raw) return null;
      const saved = JSON.parse(raw) as Partial<Saved>;
      if (saved.v !== 1 || !plausibleGame(RULES, saved.state)) { forget(); return null; }
      if (saved.mode !== mode || (saved.level ?? null) !== level) return null;
      return { state: saved.state, name: typeof saved.name === 'string' ? saved.name : '' };
    } catch { forget(); return null; }
  };

  return {
    get: () => snap,
    subscribe(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
    create(name, free) {
      if (disposed) return;
      clearTimer();
      const back = resume();
      myName = back?.name || name;
      names = mode === 'bot' ? [myName, level === 'strong' ? UK.botNameStrong : UK.botNameGreedy] : [UK.hotseatNames[0], UK.hotseatNames[1]];
      state = back?.state ?? newGame(RULES, seed0, { now: now(), free: o.free ?? free });
      lastError = null;
      forcedSeat = null;
      changed();
    },
    join() { /* nothing to join locally */ },
    send(intent) {
      if (!state || disposed) return;
      let ok: boolean;
      if (mode === 'hotseat' && intent.t === 'again') {
        // one tap speaks for both seats
        ok = apply(0, intent);
        if (ok && state.phase === 'done') ok = apply(1, intent);
      } else ok = apply(seatNow(), intent);
      if (ok) changed(); else notify();
    },
    leave() {
      clearTimer();
      state = null;
      names = [null, null];
      lastError = null;
      notify();
    },
    dispose() {
      disposed = true;
      clearTimer();
      subs.clear();
    },
    setSeat(seat) {
      if (mode !== 'hotseat' || !state) return;
      forcedSeat = seat;
      notify();
    },
  };
}
