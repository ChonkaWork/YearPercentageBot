// A `Session` whose game runs in this tab, with both seats on one device (`?solo`, docs/PLAN.md 3.7 and 10.1).
// It imports the engine and the case, so the UI loads it with `await import()`: the case is its own chunk that an online phone never requests.
import { CASE } from '../content/case.ts';
import { applyIntent, newGame } from '../engine/engine.ts';
import { plausibleGame } from '../engine/plausible.ts';
import { viewFor } from '../engine/view.ts';
import { STORAGE } from '../shared/constants.ts';
import type { Session, Snapshot } from '../shared/session.ts';
import type { GameState, Intent, Seat } from '../shared/types.ts';

export interface LocalOptions {
  resume?: boolean;                                  // `create` continues the saved game when there is one
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  now?: () => number;
}

interface Saved { v: 1; name: string; seat: Seat; state: GameState }

function defaultStorage(): LocalOptions['storage'] {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

export function createLocalSession(o: LocalOptions = {}): Session {
  const storage = o.storage === undefined ? defaultStorage() : o.storage;
  const now = o.now ?? (() => Date.now());

  let state: GameState | null = null;
  let myName = '';
  let seat: Seat = 0;
  let lastError: string | null = null;
  let lastNote: Snapshot['lastNote'] = null;
  let noteCount = 0;
  let snap: Snapshot;
  const subs = new Set<(s: Snapshot) => void>();

  const idle = (): Snapshot => ({
    status: 'idle', link: 'local', mode: 'solo', code: null, seat: 0, names: [null, null], connected: [true, true],
    rooms: [], view: null, lastError: null, lastNote: null,
  });
  snap = idle();

  const rebuild = (): void => {
    snap = state
      ? { status: 'game', link: 'local', mode: 'solo', code: null, seat, names: [myName, myName], connected: [true, true], rooms: [], view: viewFor(CASE, state, seat), lastError, lastNote }
      : idle();
  };
  const notify = (): void => { rebuild(); for (const fn of [...subs]) fn(snap); };
  const save = (): void => {
    if (!storage || !state) return;
    try { storage.setItem(STORAGE.local, JSON.stringify({ v: 1, name: myName, seat, state } satisfies Saved)); } catch { /* blocked or full */ }
  };
  const forget = (): void => { try { storage?.removeItem(STORAGE.local); } catch { /* ignore */ } };

  const resume = (): Saved | null => {
    if (!storage || !o.resume) return null;
    try {
      const raw = storage.getItem(STORAGE.local);
      if (!raw) return null;
      const saved = JSON.parse(raw) as Partial<Saved>;
      if (saved.v !== 1 || !plausibleGame(CASE, saved.state)) { forget(); return null; }
      return { v: 1, name: typeof saved.name === 'string' ? saved.name : '', seat: saved.seat === 1 ? 1 : 0, state: saved.state };
    } catch { forget(); return null; }
  };

  const apply = (who: Seat, intent: Intent): boolean => {
    if (!state) return false;
    const r = applyIntent(CASE, state, who, intent, now());
    if (!r.ok) { lastError = r.error; return false; }
    state = r.state;
    lastError = null;
    if (r.note && who === seat) { noteCount += 1; lastNote = { n: noteCount, note: r.note }; }
    return true;
  };

  return {
    get: () => snap,
    subscribe(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
    create(name) {
      const back = resume();
      myName = back?.name || name;
      state = back?.state ?? newGame(CASE);
      seat = back?.seat ?? 0;
      lastError = null;
      lastNote = null;
      save();
      notify();
    },
    join() { /* nothing to join locally */ },
    send(intent) {
      if (!state) return;
      // one tap speaks for both seats when the game is over and a new one is asked for
      let ok = apply(seat, intent);
      if (ok && intent.t === 'again' && state.phase === 'done') ok = apply(seat === 0 ? 1 : 0, intent);
      if (ok) save();
      notify();
    },
    leave() {
      state = null;
      lastError = null;
      lastNote = null;
      forget();
      notify();
    },
    dispose() { subs.clear(); },
    setSeat(next) {
      if (!state) return;
      seat = next;
      notify();
    },
  };
}
