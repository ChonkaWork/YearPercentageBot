// A `Session` whose game runs in the browser: against a bot, or two people on one phone (docs/PLAN.md 7).
import { chooseMove } from '../ai/bots';
import { UK } from '../content/uk';
import { TILE_SET } from '../content/tiles';
import { applyIntent, newGame, rematchOf, turnOf } from '../engine/engine';
import { sightOf } from '../engine/sight';
import { viewFor } from '../engine/view';
import { BOT_DELAY_MS, STORAGE } from '../shared/constants';
import { rng } from '../shared/rng';
import type { Session, Snapshot } from '../shared/session';
import type { BotKind, GameState, Intent, Seat } from '../shared/types';

export interface LocalOptions {
  mode: 'bot' | 'hotseat'; bot?: BotKind; seed?: number;       // seed default: Date.now() & 0x7fffffff
  botDelayMs?: number;                                         // default BOT_DELAY_MS; tests pass 0
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  now?: () => number; timers?: { set(fn: () => void, ms: number): unknown; clear(h: unknown): void };
}

interface Saved { v: 1; mode: 'bot' | 'hotseat'; bot: BotKind | null; state: GameState }

function defaultStorage(): LocalOptions['storage'] {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

export function createLocalSession(o: LocalOptions): Session {
  const mode = o.mode;
  const bot: BotKind | null = mode === 'bot' ? (o.bot ?? 'toad') : null;
  const seed0 = o.seed ?? (Date.now() & 0x7fffffff);
  const delay = o.botDelayMs ?? BOT_DELAY_MS;
  const storage = o.storage === undefined ? defaultStorage() : o.storage;
  const now = o.now ?? (() => Date.now());
  const timers = o.timers ?? { set: (fn: () => void, ms: number) => setTimeout(fn, ms), clear: (h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>) };

  let state: GameState | null = null;
  let names: [string | null, string | null] = [null, null];
  let forcedSeat: Seat | null = null;
  let lastError: string | null = null;
  let timer: unknown = null;
  let disposed = false;
  let snap: Snapshot;
  const subs = new Set<(s: Snapshot) => void>();

  const idle = (): Snapshot => ({
    status: 'idle', link: 'local', mode, bot, code: null, seat: 0, names: [null, null], connected: [true, true],
    rooms: [], view: null, lastError: null,
  });
  snap = idle();

  const seatNow = (): Seat => {
    if (mode === 'bot' || !state) return 0;
    return forcedSeat ?? turnOf(state) ?? 0;
  };

  const rebuild = (): void => {
    if (!state) { snap = idle(); return; }
    const seat = seatNow();
    snap = {
      status: 'game', link: 'local', mode, bot, code: null, seat, names, connected: [true, true], rooms: [],
      view: viewFor(state, seat), lastError,
    };
  };
  const notify = (): void => { rebuild(); for (const fn of [...subs]) fn(snap); };

  const save = (): void => {
    if (!storage || !state) return;
    try { storage.setItem(STORAGE.local, JSON.stringify({ v: 1, mode, bot, state } satisfies Saved)); } catch { /* storage may be blocked or full */ }
  };
  const forget = (): void => {
    try { storage?.removeItem(STORAGE.local); } catch { /* ignore */ }
  };

  const apply = (seat: Seat, intent: Intent): boolean => {
    if (!state) return false;
    const r = applyIntent(state, seat, intent, now());
    if (!r.ok) { lastError = r.error; return false; }
    state = r.state;
    lastError = null;
    return true;
  };

  /** Bot housekeeping after every change: the bot is always ready and always votes again; a finished vote starts the next game. */
  const settle = (): void => {
    if (!state) return;
    if (bot && state.phase === 'setup' && !state.ready[1]) apply(1, { t: 'ready', on: true });
    if (bot && state.phase === 'done' && !state.again[1]) apply(1, { t: 'again', on: true });
    if (state.phase === 'done' && state.again[0] && state.again[1]) {
      state = rematchOf(state, (seed0 + state.game) & 0x7fffffff);
      forcedSeat = null;
      if (bot) apply(1, { t: 'ready', on: true });
    }
  };

  const scheduleBot = (): void => {
    if (!bot || !state || disposed || timer !== null) return;
    if (turnOf(state) !== 1) return;
    timer = timers.set(() => {
      timer = null;
      if (!bot || !state || disposed || turnOf(state) !== 1) return;
      const move = chooseMove(bot, sightOf(viewFor(state, 1), 1), rng(seed0 + state.seq));
      apply(1, move);
      settle();
      save();
      notify();
      scheduleBot();
    }, delay);
  };

  const changed = (): void => { forcedSeat = null; settle(); save(); notify(); scheduleBot(); };

  const resume = (): GameState | null => {
    if (!storage) return null;
    try {
      const raw = storage.getItem(STORAGE.local);
      if (!raw) return null;
      const saved = JSON.parse(raw) as Partial<Saved>;
      const st = saved.state;
      if (saved.v !== 1 || saved.mode !== mode || (saved.bot ?? null) !== bot || !st || st.v !== 1 || st.setId !== TILE_SET.id) {
        if (saved.v !== 1 || (st && (st.v !== 1 || st.setId !== TILE_SET.id))) forget();
        return null;
      }
      return st;
    } catch { forget(); return null; }
  };

  return {
    get: () => snap,
    subscribe(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
    create(name) {
      if (disposed) return;
      if (timer !== null) { timers.clear(timer); timer = null; }
      names = mode === 'bot' ? [name, UK.bots[bot as BotKind]] : [UK.hotseatNames[0], UK.hotseatNames[1]];
      state = resume() ?? newGame({ seed: seed0 });
      lastError = null;
      forcedSeat = null;
      changed();
    },
    join() { /* nothing to join locally */ },
    send(intent) {
      if (!state || disposed) return;
      const seat = seatNow();
      let ok: boolean;
      if (mode === 'hotseat' && (intent.t === 'ready' || intent.t === 'again')) {
        // one tap speaks for both seats
        ok = apply(0, intent) && apply(1, intent);
      } else ok = apply(seat, intent);
      if (ok) changed();
      else notify();
    },
    leave() {
      if (timer !== null) { timers.clear(timer); timer = null; }
      state = null;
      names = [null, null];
      lastError = null;
      forget();
      notify();
    },
    dispose() {
      disposed = true;
      if (timer !== null) { timers.clear(timer); timer = null; }
      subs.clear();
    },
    setSeat(seat) {
      if (mode !== 'hotseat' || !state) return;
      forcedSeat = seat;
      notify();
    },
  };
}
