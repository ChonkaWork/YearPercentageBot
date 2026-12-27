// A `Session` whose game runs in the browser (docs/PLAN.md 8.1, 8.2): with the partner from the game, or on one phone.
//
// The partner is seat 1 and decides from its own view only. In setup and intro it answers `ready` and `start` as soon as the
// human has. In its turn it does one thing at a time, `botDelay` apart; once its cards are played it may ask for one of the
// human's cards and waits `helpMs` for it. In the human's turn it asks `chooseToss` once, `tossDelay` after the museum is done
// (and again when the human has drawn cards). While the UI holds it (`hold(true)`) it does nothing at all.
//
// On one phone `send(intent, as)` acts for that seat; without `as` it acts for the seat on turn (seat 0 outside `play`), and
// `ready` and `start` without `as` speak for both, since one tap is all the phone has.
import { chooseIntent, chooseToss, wantsHelp } from '../ai/bot.ts';
import { ALL_OPEN, isCampaign, mergeCampaign, newCampaign } from '../content/nights.ts';
import { UK } from '../content/uk.ts';
import { applyIntent, newGame } from '../engine/engine.ts';
import { plausibleGame } from '../engine/plausible.ts';
import { viewFor } from '../engine/view.ts';
import { STORAGE } from '../shared/constants.ts';
import type { Session, Snapshot } from '../shared/session.ts';
import type { Campaign, GameState, Intent, Keeper, Level, NightNo, Seat } from '../shared/types.ts';

export const BOT_DELAY_MS = 900;
export const HELP_WAIT_MS = 12000;
export const TOSS_DELAY_MS = 1500;

export interface LocalOptions {
  mode: 'bot' | 'hotseat';
  seed?: number;                                     // default: random 32-bit
  night?: NightNo; level?: Level; who?: [Keeper, Keeper];
  /** Every night is open and the campaign of the phone is not written (`?night=`, debug). */
  open?: boolean;
  /** Pause before a move of the partner. 0 plays its moves at once, without timers. */
  botDelay?: number;
  /** How long the partner waits for a card it asked for; 0 = it does not ask. Default: 12 s, or 0 with `botDelay: 0`. */
  helpMs?: number;
  /** Pause before the partner tosses in my turn. Default: 1.5 s, or 0 with `botDelay: 0`. */
  tossDelay?: number;
  resume?: boolean;                                  // `create` continues the saved night of the same mode when there is one
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  now?: () => number;
  timers?: { set(fn: () => void, ms: number): unknown; clear(h: unknown): void };
}

export type LocalSession = Session & {
  setSeat(seat: Seat): void;
  hold(on: boolean): void;
  /** The card of my hand (its `u`) the partner is waiting for, or null. Changes are announced to the subscribers. */
  botWants(): number | null;
  /** Debug API `scene`: puts a hand-made table on the screen. The campaign of the phone is not written from then on. */
  load(state: GameState): void;
};

/** What `museum.local` holds. */
export interface SavedGame { v: 1; mode: 'bot' | 'hotseat'; name: string; state: GameState; open?: true }

type Job = { kind: 'step' | 'help' | 'toss'; ms: number; run: () => void };

function defaultStorage(): LocalOptions['storage'] {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

export function createLocalSession(o: LocalOptions): LocalSession {
  const mode = o.mode;
  const seed0 = o.seed ?? Math.floor(Math.random() * 0x100000000);
  const storage = o.storage === undefined ? defaultStorage() : o.storage;
  const now = o.now ?? (() => Date.now());
  const timers = o.timers ?? { set: (fn: () => void, ms: number) => setTimeout(fn, ms), clear: (h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>) };
  const botDelay = o.botDelay ?? BOT_DELAY_MS;
  const helpMs = o.helpMs ?? (botDelay === 0 ? 0 : HELP_WAIT_MS);
  const tossDelay = o.tossDelay ?? (botDelay === 0 ? 0 : TOSS_DELAY_MS);

  let state: GameState | null = null;
  let names: [string | null, string | null] = [null, null];
  let myName = '';
  let forcedSeat: Seat | null = null;
  let lastError: string | null = null;
  let open = o.open === true;
  let disposed = false;
  // the partner
  let timer: { h: unknown; kind: Job['kind'] } | null = null;
  let held = false;
  let running = false;
  let wants: number | null = null;       // the card it is waiting for
  let asked = -1;                        // the turn in which it has asked
  let tossDue = false;
  let snap: Snapshot;
  const subs = new Set<(s: Snapshot) => void>();

  const idle = (): Snapshot => ({
    status: 'idle', link: 'local', mode, code: null, seat: 0, names: [null, null], connected: [true, true], rooms: [], view: null, lastError: null,
  });
  snap = idle();

  const seatNow = (): Seat => (mode === 'bot' || !state ? 0 : (forcedSeat ?? (state.phase === 'play' ? state.turn : 0)));
  const notify = (): void => {
    snap = state
      ? { status: 'game', link: 'local', mode, code: null, seat: seatNow(), names, connected: [true, true], rooms: [], view: viewFor(state, seatNow()), lastError }
      : idle();
    for (const fn of [...subs]) fn(snap);
  };

  const loadCampaign = (): Campaign => {
    try {
      const c: unknown = JSON.parse(storage?.getItem(STORAGE.campaign) ?? 'null');
      return isCampaign(c) ? c : newCampaign();
    } catch { return newCampaign(); }
  };
  const save = (): void => {
    if (!storage || !state) return;
    try {
      storage.setItem(STORAGE.local, JSON.stringify({ v: 1, mode, name: myName, state, ...(open ? { open: true as const } : {}) } satisfies SavedGame));
      if (state.phase === 'won' && !open) storage.setItem(STORAGE.campaign, JSON.stringify(mergeCampaign(loadCampaign(), state.campaign)));
    } catch { /* blocked or full */ }
  };
  const forget = (): void => { try { storage?.removeItem(STORAGE.local); } catch { /* ignore */ } };

  /** Applies an intent and notes what it means for the partner. */
  const apply = (seat: Seat, intent: Intent): boolean => {
    if (!state) return false;
    const before = state;
    const r = applyIntent(before, seat, intent, now());
    if (!r.ok) { lastError = r.error; return false; }
    state = r.state;
    lastError = null;
    if (mode === 'bot') {
      const seq = state.game === before.game ? before.seq : 0;
      // the human's turn has begun, or new cards are in their hand
      if (state.log.some((e) => e.seq > seq && ((e.k === 'turn' && e.seat === 0) || (e.k === 'draw' && e.who === 0 && e.seat === 0)))) tossDue = true;
      if (state.phase !== 'play' || state.turn !== 0) tossDue = false;
      if (state.phase !== 'play' || state.turn !== 1 || state.tossed) wants = null;
    }
    return true;
  };

  /** Setup and intro: the partner is ready as soon as the human is. */
  const settle = (): void => {
    if (mode !== 'bot' || !state || held) return;
    const [me, bot] = state.setup.ready;
    if (!me || bot) return;
    if (state.phase === 'setup') apply(1, { t: 'ready', on: true });
    else if (state.phase === 'intro') apply(1, { t: 'start' });
  };
  const after = (): void => { settle(); save(); notify(); };

  const nextJob = (): Job | null => {
    if (mode !== 'bot' || disposed || held || !state || state.phase !== 'play') return null;
    if (state.turn === 1) {
      if (wants !== null) return { kind: 'help', ms: helpMs, run: () => { wants = null; notify(); } };
      return { kind: 'step', ms: botDelay, run: botStep };
    }
    return tossDue ? { kind: 'toss', ms: tossDelay, run: botToss } : null;
  };
  const botStep = (): void => {
    if (!state) return;
    const view = viewFor(state, 1);
    const intent = chooseIntent(view);
    // all its cards are played: before the strength goes anywhere, it may ask for one of mine
    if (helpMs > 0 && asked !== state.turnNo && intent.t !== 'play' && intent.t !== 'playAll') {
      asked = state.turnNo;
      const w = wantsHelp(view);
      if (w) { wants = w.card; notify(); return; }
    }
    if (apply(1, intent)) after();
  };
  const botToss = (): void => {
    if (!state) return;
    tossDue = false;
    const intent = chooseToss(viewFor(state, 1));
    if (intent && apply(1, intent)) after();
  };

  const clearTimer = (): void => { if (timer) timers.clear(timer.h); timer = null; };
  /** Runs what the partner has to do, at once or by a timer. */
  const pump = (): void => {
    if (running) return;
    running = true;
    try {
      // a timer whose job is gone (the card came, the turn is over) is dropped; one that is still wanted keeps running
      const due = nextJob();
      if (timer && timer.kind !== due?.kind) clearTimer();
      for (let guard = 0; guard < 500 && !timer; guard++) {
        const job = nextJob();
        if (!job) break;
        if (job.ms <= 0) job.run();
        else timer = { kind: job.kind, h: timers.set(() => { timer = null; nextJob()?.run(); pump(); }, job.ms) };
      }
    } finally {
      running = false;
    }
  };

  const changed = (): void => { forcedSeat = null; after(); pump(); };

  /** A state that was not reached by intents: the partner starts afresh from it. */
  const adopt = (s: GameState): void => {
    clearTimer();
    state = s;
    wants = null;
    asked = -1;
    tossDue = mode === 'bot' && s.phase === 'play' && s.turn === 0 && !s.tossed;
    lastError = null;
    forcedSeat = null;
  };

  const resume = (): SavedGame | null => {
    if (!storage || !o.resume) return null;
    try {
      const raw = storage.getItem(STORAGE.local);
      if (!raw) return null;
      const saved = JSON.parse(raw) as Partial<SavedGame>;
      if (saved.v !== 1 || !plausibleGame(saved.state)) { forget(); return null; }
      if (saved.mode !== mode) return null;
      return { v: 1, mode, name: typeof saved.name === 'string' ? saved.name : '', state: saved.state, ...(saved.open === true ? { open: true as const } : {}) };
    } catch { forget(); return null; }
  };

  return {
    get: () => snap,
    subscribe(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
    create(name) {
      if (disposed) return;
      const back = resume();
      myName = back?.name || name;
      names = mode === 'bot' ? [myName, UK.botName] : [UK.hotseatNames[0], UK.hotseatNames[1]];
      open = back ? back.open === true : o.open === true;
      if (back) adopt({ ...back.state, campaign: mergeCampaign(back.state.campaign, loadCampaign()) });
      else adopt(newGame(seed0, { campaign: open ? ALL_OPEN : loadCampaign(), night: o.night, level: o.level, who: o.who }));
      settle();                          // nothing is saved before the first accepted intent
      notify();
      pump();
    },
    join() { /* nothing to join locally */ },
    send(intent, as) {
      if (!state || disposed) return;
      let ok: boolean;
      if (mode === 'bot') {
        // the human may also choose the partner's caretaker, nothing else of its
        ok = as === 1 && intent.t !== 'keeper' ? (lastError = 'unknown', false) : apply(as ?? 0, intent);
      } else if (as === undefined && (intent.t === 'ready' || intent.t === 'start')) {
        ok = apply(0, intent);
        if (ok) ok = apply(1, intent);
      } else ok = apply(as ?? seatNow(), intent);
      if (ok) changed(); else notify();
    },
    leave() {
      clearTimer();
      state = null;
      names = [null, null];
      lastError = null;
      wants = null;
      tossDue = false;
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
    hold(on) {
      if (held === on) return;
      held = on;
      if (on) { clearTimer(); return; }
      if (state && mode === 'bot') {
        const seq = state.seq; const phase = state.phase;
        settle();
        if (state.seq !== seq || state.phase !== phase) { save(); notify(); }
      }
      pump();
    },
    botWants: () => wants,
    load(s) {
      if (disposed) return;
      open = true;
      adopt(structuredClone(s));
      after();
      pump();
    },
  };
}
