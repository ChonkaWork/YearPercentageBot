// A `Session` whose game runs in the browser: against the ghost bot (solo, the human is always the medium),
// or two people on one phone (hot seat). docs/PLAN.md 4.6, 4.7, 7.2, 9.
import { chooseDream } from '../ai/ghostBot.ts';
import { RULES } from '../content/features.ts';
import { UK } from '../content/uk.ts';
import { applyIntent, newGame } from '../engine/engine.ts';
import { plausibleGame } from '../engine/plausible.ts';
import { viewFor } from '../engine/view.ts';
import { STORAGE } from '../shared/constants.ts';
import { rng } from '../shared/rng.ts';
import type { Session, Snapshot } from '../shared/session.ts';
import type { BotLevel, Deck, GameState, Intent, Seat } from '../shared/types.ts';

export interface LocalOptions {
  mode: 'solo' | 'hotseat';
  level?: BotLevel;                                  // solo; default 'kind'
  deck?: Deck;                                       // the dreams of a new game; default 'compose'. A resumed game keeps its own
  seed?: number;                                     // default: random 32-bit
  /** Pause before the bot's dream in ms (a number, or a function for a random pause). 0 plays it at once, without timers. */
  botDelay?: number | (() => number);
  resume?: boolean;                                  // `create` continues the saved game of the same mode when there is one
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  now?: () => number;
  timers?: { set(fn: () => void, ms: number): unknown; clear(h: unknown): void };
}

interface Saved { v: 1; mode: 'solo' | 'hotseat'; level: BotLevel | null; name: string; state: GameState }

const HUMAN: Seat = 0;      // solo: the human is seat 0 and always the medium
const BOT: Seat = 1;        // solo: the bot is seat 1 and always the ghost

function defaultStorage(): LocalOptions['storage'] {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

export function createLocalSession(o: LocalOptions): Session {
  const mode = o.mode;
  const level: BotLevel | null = mode === 'solo' ? (o.level ?? 'kind') : null;
  const seed0 = o.seed ?? Math.floor(Math.random() * 0x100000000);
  const storage = o.storage === undefined ? defaultStorage() : o.storage;
  const now = o.now ?? (() => Date.now());
  const timers = o.timers ?? { set: (fn: () => void, ms: number) => setTimeout(fn, ms), clear: (h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>) };
  const delayOf = (): number => {
    if (typeof o.botDelay === 'function') return o.botDelay();
    if (typeof o.botDelay === 'number') return o.botDelay;
    return 900 + Math.floor(Math.random() * 900);
  };

  let state: GameState | null = null;
  let names: [string | null, string | null] = [null, null];
  let myName = '';
  let seat: Seat = 0;                  // hot seat: whose view is shown; changes only through setSeat
  let lastError: string | null = null;
  let timer: unknown = null;
  let disposed = false;
  let snap: Snapshot;
  const subs = new Set<(s: Snapshot) => void>();

  const idle = (): Snapshot => ({
    status: 'idle', link: 'local', mode, deck: o.deck ?? 'compose', botLevel: level, code: null, seat: 0, names: [null, null], connected: [true, true],
    rooms: [], view: null, lastError: null,
  });
  snap = idle();

  const seatNow = (): Seat => (mode === 'solo' ? HUMAN : seat);

  const rebuild = (): void => {
    if (!state) { snap = idle(); return; }
    snap = {
      status: 'game', link: 'local', mode, deck: state.deck ?? 'compose', botLevel: level, code: null, seat: seatNow(), names, connected: [true, true], rooms: [],
      view: viewFor(RULES, state, seatNow()), lastError,
    };
  };
  const notify = (): void => { rebuild(); for (const fn of [...subs]) fn(snap); };

  const save = (): void => {
    if (!storage || !state) return;
    try { storage.setItem(STORAGE.local, JSON.stringify({ v: 1, mode, level, name: myName, state } satisfies Saved)); } catch { /* blocked or full */ }
  };
  const forget = (): void => { try { storage?.removeItem(STORAGE.local); } catch { /* ignore */ } };

  const apply = (who: Seat, intent: Intent): boolean => {
    if (!state) return false;
    const r = applyIntent(RULES, state, who, intent, now());
    if (!r.ok) { lastError = r.error; return false; }
    state = r.state;
    lastError = null;
    return true;
  };

  const botsTurn = (): boolean => !!level && !!state && state.phase === 'dream' && state.ghost === BOT;
  const botMove = (): void => {
    if (!level || !state) return;
    apply(BOT, chooseDream(viewFor(RULES, state, BOT), level, rng(state.seq + 1 + state.game * 1000)));
  };

  const clearTimer = (): void => { if (timer !== null) { timers.clear(timer); timer = null; } };

  const scheduleBot = (): void => {
    if (disposed || timer !== null || !botsTurn()) return;
    const d = delayOf();
    if (d <= 0) {
      botMove();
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
    }, d);
  };

  const changed = (): void => { save(); notify(); scheduleBot(); };

  const resume = (): { state: GameState; name: string } | null => {
    if (!storage || !o.resume) return null;
    try {
      const raw = storage.getItem(STORAGE.local);
      if (!raw) return null;
      const saved = JSON.parse(raw) as Partial<Saved>;
      if (saved.v !== 1 || !plausibleGame(RULES, saved.state)) { forget(); return null; }
      if (saved.mode !== mode || (saved.level ?? null) !== level) return null;
      if (mode === 'solo' && saved.state.ghost !== BOT) { forget(); return null; }
      return { state: saved.state, name: typeof saved.name === 'string' ? saved.name : '' };
    } catch { forget(); return null; }
  };

  return {
    get: () => snap,
    subscribe(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
    create(name) {
      if (disposed) return;
      clearTimer();
      const back = resume();
      myName = back?.name || name;
      names = mode === 'solo' ? [myName, UK.botName] : [UK.hotseatNames[0], UK.hotseatNames[1]];
      state = back?.state ?? newGame(RULES, seed0, { now: now(), deck: o.deck, ...(mode === 'solo' ? { ghost: BOT } : {}) });
      lastError = null;
      seat = 0;
      changed();
    },
    join() { /* nothing to join locally */ },
    send(intent) {
      if (!state || disposed) return;
      let ok: boolean;
      if (intent.t === 'again') {
        if (mode === 'solo') {
          // the human is always the medium: the rematch keeps the bot as the ghost
          if (state.phase !== 'done') { lastError = 'bad_phase'; notify(); return; }
          if (intent.on) state = newGame(RULES, state.seed, { now: now(), game: state.game + 1, ghost: BOT, deck: state.deck });
          lastError = null;
          ok = true;
        } else {
          // one tap speaks for both seats
          ok = apply(0, intent);
          if (ok && state.phase === 'done') ok = apply(1, intent);
        }
      } else ok = apply(seatNow(), intent);
      if (!ok) { notify(); return; }
      if (intent.t === 'eye') { rebuild(); for (const fn of [...subs]) fn(snap); return; }   // not saved
      changed();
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
    setSeat(s) {
      if (mode !== 'hotseat' || !state) return;
      seat = s;
      notify();
    },
  };
}
