// A `Session` whose game runs in the browser: against a bot (searching in a web worker), or two people on one phone (docs/PLAN.md 9.1).
import { chooseIntent } from '../ai/bot.ts';
import { UK } from '../content/uk.ts';
import { applyIntent, newGame, viewFor } from '../engine/engine.ts';
import { plausibleGame } from '../engine/plausible.ts';
import { STORAGE } from '../shared/constants.ts';
import type { Session, Snapshot } from '../shared/session.ts';
import type { BotLevel, GameState, Intent, Seat } from '../shared/types.ts';

/** Picks the bot's intent. May answer at once or later (the worker). */
export type Think = (state: GameState, seat: Seat, level: BotLevel) => Intent | Promise<Intent>;

/** A local session also lets tests and the debug API replace the whole game state (`__towers.local.load`). */
export type LocalSession = Session & { load(state: GameState): void };

export interface LocalOptions {
  mode: 'bot' | 'hotseat';
  level?: BotLevel;                                  // bot mode; default 'greedy'
  powers?: boolean;                                  // used when `create` is called without the switch
  seed?: number;                                     // default: random 32-bit
  first?: Seat;                                      // default: a coin from the seed
  /** The bot's answer is shown no sooner than this many ms after its turn started (default 700). 0 plays its intents at once. */
  botDelay?: number | (() => number);
  /** How the bot thinks. Default: the module worker, or `chooseIntent` after a `setTimeout(0)` when there is no worker. */
  think?: Think;
  resume?: boolean;                                  // `create` continues the saved game of the same mode when there is one
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  now?: () => number;
  timers?: { set(fn: () => void, ms: number): unknown; clear(h: unknown): void };
}

interface Saved { v: 1; mode: 'bot' | 'hotseat'; level: BotLevel | null; name: string; state: GameState }

export const BOT_MIN_MS = 700;

function defaultStorage(): LocalOptions['storage'] {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

const isThenable = (x: unknown): x is Promise<Intent> => typeof x === 'object' && x !== null && typeof (x as { then?: unknown }).then === 'function';

interface WorkerThink { think: Think; dispose(): void }

/** The bot in a module worker; any failure (no Worker, a load error) falls back to the main thread. */
export function createWorkerThink(): WorkerThink {
  let worker: Worker | null = null;
  let broken = typeof Worker === 'undefined';
  let nextId = 0;
  const pending = new Map<number, { resolve: (i: Intent) => void; args: [GameState, Seat, BotLevel] }>();
  const direct = (args: [GameState, Seat, BotLevel]): Promise<Intent> => new Promise((resolve) => { setTimeout(() => resolve(chooseIntent(...args)), 0); });
  const fail = (): void => {
    broken = true;
    try { worker?.terminate(); } catch { /* gone */ }
    worker = null;
    const all = [...pending.values()];
    pending.clear();
    for (const p of all) void direct(p.args).then(p.resolve);
  };
  const ensure = (): Worker | null => {
    if (worker || broken) return worker;
    try {
      const w = new Worker(new URL('../ai/botWorker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<{ id: number; intent: Intent }>) => {
        const p = pending.get(e.data.id);
        if (!p) return;
        pending.delete(e.data.id);
        p.resolve(e.data.intent);
      };
      w.onerror = () => fail();
      worker = w;
    } catch { broken = true; }
    return worker;
  };
  return {
    think: (state, seat, level) => {
      const w = ensure();
      if (!w) return direct([state, seat, level]);
      return new Promise<Intent>((resolve) => {
        const id = ++nextId;
        pending.set(id, { resolve, args: [state, seat, level] });
        try { w.postMessage({ id, state, seat, level }); } catch { fail(); }
      });
    },
    dispose: () => { try { worker?.terminate(); } catch { /* gone */ } worker = null; pending.clear(); },
  };
}

/** What the Title needs to offer «Повернутися на гору»: the saved local game, if it is still going. */
export function peekSavedLocal(storage: LocalOptions['storage'] = defaultStorage()): { mode: 'bot' | 'hotseat'; level: BotLevel | null; name: string } | null {
  try {
    const raw = storage?.getItem(STORAGE.local);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<Saved>;
    if (v.v !== 1 || (v.mode !== 'bot' && v.mode !== 'hotseat') || !plausibleGame(v.state) || v.state.phase === 'done') return null;
    return { mode: v.mode, level: v.level === 'greedy' || v.level === 'strong' ? v.level : null, name: typeof v.name === 'string' ? v.name : '' };
  } catch { return null; }
}

export function createLocalSession(o: LocalOptions): LocalSession {
  const mode = o.mode;
  const level: BotLevel | null = mode === 'bot' ? (o.level ?? 'greedy') : null;
  const seed0 = o.seed ?? Math.floor(Math.random() * 0x100000000);
  const storage = o.storage === undefined ? defaultStorage() : o.storage;
  const now = o.now ?? (() => Date.now());
  const timers = o.timers ?? { set: (fn: () => void, ms: number) => setTimeout(fn, ms), clear: (h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>) };
  const delayOf = (): number => (typeof o.botDelay === 'function' ? o.botDelay() : o.botDelay ?? BOT_MIN_MS);
  let workerThink: WorkerThink | null = null;
  const think: Think = o.think ?? ((s, seat, lv) => (workerThink ??= createWorkerThink()).think(s, seat, lv));

  let state: GameState | null = null;
  let names: [string | null, string | null] = [null, null];
  let myName = '';
  let forcedSeat: Seat | null = null;
  let lastError: string | null = null;
  let timer: unknown = null;
  let busy = false;                // the bot's answer is on its way
  let gen = 0;                     // bumps whenever the game is replaced or left: a late answer is dropped
  let disposed = false;
  let snap: Snapshot;
  const subs = new Set<(s: Snapshot) => void>();

  const idle = (): Snapshot => ({
    status: 'idle', link: 'local', mode, botLevel: level, botThinking: false, code: null, seat: 0, names: [null, null], connected: [true, true],
    powers: false, rooms: [], view: null, lastError: null,
  });
  snap = idle();

  const seatNow = (): Seat => {
    if (mode === 'bot' || !state) return 0;
    return forcedSeat ?? state.turn;
  };
  const botsTurn = (): boolean => !!level && !!state && state.phase !== 'done' && state.turn === 1;

  const rebuild = (): void => {
    if (!state) { snap = idle(); return; }
    snap = {
      status: 'game', link: 'local', mode, botLevel: level, botThinking: busy && botsTurn(), code: null, seat: seatNow(), names, connected: [true, true],
      powers: state.opts.powers, rooms: [], view: viewFor(state, seatNow()), lastError,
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
    const r = applyIntent(state, seat, intent, now());
    if (!r.ok) { lastError = r.error; return false; }
    state = r.state;
    lastError = null;
    return true;
  };

  /** The bot votes `again` as soon as the human has. */
  const settle = (): void => {
    if (!state || !level) return;
    if (state.phase === 'done' && state.again[0] && !state.again[1]) apply(1, { t: 'again', on: true });
  };

  const clearTimer = (): void => { if (timer !== null) { timers.clear(timer); timer = null; } };

  /** Asks the bot for its intent and applies it once both the answer and the minimum pause have arrived. */
  const runBot = (): void => {
    if (disposed || busy || !level || !botsTurn()) return;
    const g = gen;
    const lv = level;
    const snapState = state as GameState;
    let answer: Intent | null = null;
    let pausedOut = false;
    busy = true;
    const finish = (): void => {
      if (answer === null || !pausedOut || g !== gen) return;
      busy = false;
      if (disposed || !botsTurn()) { notify(); return; }
      const intent = answer;
      if (apply(1, intent)) { settle(); save(); notify(); runBot(); } else notify();
    };
    const got = (i: Intent): void => { answer = i; finish(); };
    const d = delayOf();
    if (d <= 0) pausedOut = true;
    else timer = timers.set(() => { timer = null; pausedOut = true; finish(); }, d);
    let r: Intent | Promise<Intent>;
    try { r = think(snapState, 1, lv); } catch { r = chooseIntent(snapState, 1, lv); }
    if (isThenable(r)) {
      r.then(got, () => got(chooseIntent(snapState, 1, lv)));
      if (busy) notify();
    } else got(r);
  };

  const changed = (): void => { forcedSeat = null; settle(); save(); notify(); runBot(); };

  const resume = (): { state: GameState; name: string } | null => {
    if (!storage || !o.resume) return null;
    try {
      const raw = storage.getItem(STORAGE.local);
      if (!raw) return null;
      const saved = JSON.parse(raw) as Partial<Saved>;
      if (saved.v !== 1 || !plausibleGame(saved.state)) { forget(); return null; }
      if (saved.mode !== mode || (saved.level ?? null) !== level) return null;
      return { state: saved.state, name: typeof saved.name === 'string' ? saved.name : '' };
    } catch { forget(); return null; }
  };

  const reset = (): void => { gen++; busy = false; clearTimer(); };

  return {
    get: () => snap,
    subscribe(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
    create(name, powers) {
      if (disposed) return;
      reset();
      const back = resume();
      myName = back?.name || name;
      names = mode === 'bot' ? [myName, level === 'strong' ? UK.botNameStrong : UK.botNameGreedy] : [UK.hotseatNames[0], UK.hotseatNames[1]];
      state = back?.state ?? newGame(seed0, { powers: powers ?? o.powers ?? false, first: o.first, now: now() });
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
    load(next) {
      if (disposed) return;
      reset();
      state = structuredClone(next);
      lastError = null;
      forcedSeat = null;
      changed();
    },
    leave() {
      reset();
      state = null;
      names = [null, null];
      lastError = null;
      notify();
    },
    dispose() {
      disposed = true;
      reset();
      workerThink?.dispose();
      subs.clear();
    },
    setSeat(seat) {
      if (mode !== 'hotseat' || !state) return;
      forcedSeat = seat;
      notify();
    },
  };
}
