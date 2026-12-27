// App state (zustand): the latest session snapshot, the toasts and the shell's sheets.
// Each workstream keeps its ui state in ONE marked block (types, initial values, actions) and nowhere else:
//   WS-A: «WS-A ui state»  (the table: src/ui/game: the pick, the game's sheets, «what changed»)
//   WS-B: «WS-B ui state»  (the shell: title, lobby, how-to, hints, result)
// Add the fields of your block to the three marked places of your block only; `reset()` re-applies every block's initial values.
import { create } from 'zustand';
import type { TipId } from '../content/theme/uk';
import type { Shown } from '../engine/replay';
import type { Snapshot } from '../shared/session';
import type { LogEntry, Role, Seat, TaskId } from '../shared/types';
import { loadHints, saveHints, type HintsProfile } from './profile';

export interface Toast { id: number; text: string; kind: 'info' | 'error' }

export const IDLE_SNAPSHOT: Snapshot = {
  status: 'idle', link: 'offline', mode: 'online', botLevel: null, code: null, seat: 0, names: [null, null], connected: [false, false],
  rooms: [], view: null, lastError: null,
};

/** Sheets of the shell. The game's own sheets are WS-A's `sheet`. */
export type ShellSheet = 'howto' | 'leave' | null;

// >>> WS-A ui state: types <<<
/** The turn being put together, before the confirm. `role` is null while only the job (or a cake) is chosen. */
export interface Selection { kind: 'call' | 'lure' | 'pass'; role: Role | null; task: TaskId | null }
export type GameSheet = 'opp' | 'home' | 'job' | 'craft' | 'log' | 'score' | null;
/** The step of a playback on the screen: the running table and the log entry that led to it (PLAN 6). */
export interface PlayStep {
  table: Shown; entry: LogEntry;
  prev: Shown;                     // the table as drawn before this step: where things fly from
  you: Seat;                       // whose fire is drawn below while it plays (in hot seat: the mover's, until the end)
  actor: Seat;                     // whose move is being shown: the turn chip follows it
  n: number;                       // counts steps, so that each one is animated once
  speed: number;                   // 2 while the phone is behind
  ms: number;                      // how long the step stays
}
// >>> end WS-A types <<<

// >>> WS-B ui state: types <<<
/** The tip on screen or null. The hints profile (on/off, seen ones) lives in localStorage `tribe.hints`. */
export type TipState = TipId | null;
/** The key of the game whose reveal was shown last (game/revealControl.ts), or null. */
export type RevealedState = string | null;
// >>> end WS-B types <<<

interface AppState {
  snap: Snapshot;
  shellSheet: ShellSheet;
  toasts: Toast[];
  giveUpResume: boolean;         // the Title was chosen while a saved seat was still being rejoined
  debug: boolean;
  motion: boolean;               // false (`__tribe.ui.motion(false)`): every view is shown at once, no playback
  hintsForced: boolean;          // `__tribe.ui.hints(true)`: first-game hints also show under ?debug
  setSnap(s: Snapshot): void;
  openShellSheet(s: ShellSheet): void;
  pushToast(text: string, kind?: Toast['kind']): void;
  dismissToast(id: number): void;
  /** Back to a clean slate when a game ends or is left: the shell's state and every block's initial values. */
  reset(): void;

  // >>> WS-A ui state: fields <<<
  sel: Selection | null;
  sheet: GameSheet;
  seenSeq: Record<number, number>;        // per seat: the log seq at the end of that seat's last turn
  sheetArg: string | null;                // the job or the craft of the open sheet
  setSel(sel: Selection | null): void;
  setSheet(sheet: GameSheet, arg?: string): void;
  sent: boolean;                          // an intent is on its way: a second tap must not send it again
  setSent(sent: boolean): void;
  said: { text: string; at: number } | null;   // the sentence of my confirmed move, kept for a moment
  setSaid(text: string): void;
  setSeenSeq(seat: number, seq: number): void;
  play: PlayStep | null;                  // not null while a playback runs; App keeps the game screen up meanwhile
  setPlay(play: PlayStep | null): void;
  // >>> end WS-A fields <<<

  // >>> WS-B ui state: fields <<<
  tip: TipState;
  setTip(t: TipState): void;
  hints: HintsProfile;                    // not reset with a game; setHints also saves
  setHints(h: HintsProfile): void;
  revealed: RevealedState;
  setRevealed(key: RevealedState): void;
  // >>> end WS-B fields <<<
}

// >>> WS-A ui state: initial values <<<
const WS_A_INIT = { sel: null, sheet: null, sheetArg: null, sent: false, said: null, seenSeq: {}, play: null } satisfies Partial<AppState>;
// >>> end WS-A initial values <<<
// >>> WS-B ui state: initial values <<<
const WS_B_INIT = { tip: null, revealed: null } satisfies Partial<AppState>;
// >>> end WS-B initial values <<<

let toastSeq = 0;

export const useApp = create<AppState>((set) => ({
  snap: IDLE_SNAPSHOT,
  shellSheet: null,
  toasts: [],
  giveUpResume: false,
  debug: false,
  motion: true,
  hintsForced: false,
  setSnap: (snap) => set({ snap }),
  openShellSheet: (shellSheet) => set({ shellSheet }),
  // a queue, shown one at a time (ui/common/Toasts.tsx): a repeat of one that is waiting is dropped, the queue is short,
  // and an error jumps the queue
  pushToast: (text, kind = 'info') => set((s) => {
    if (s.toasts.some((t) => t.text === text)) return s;
    const t = { id: ++toastSeq, text, kind };
    return { toasts: kind === 'error' ? [t] : [...s.toasts, t].slice(-3) };
  }),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  reset: () => set({ shellSheet: null, toasts: [], giveUpResume: false, ...WS_A_INIT, ...WS_B_INIT }),

  // >>> WS-A ui state: actions <<<
  ...WS_A_INIT,
  setSel: (sel) => set({ sel }),
  setSheet: (sheet, arg) => set({ sheet, sheetArg: arg ?? null }),
  setSent: (sent) => set({ sent }),
  setSaid: (text) => set({ said: { text, at: Date.now() } }),
  setSeenSeq: (seat, seq) => set((s) => ({ seenSeq: { ...s.seenSeq, [seat]: seq } })),
  setPlay: (play) => set({ play }),
  // >>> end WS-A actions <<<

  // >>> WS-B ui state: actions <<<
  ...WS_B_INIT,
  setTip: (tip) => set({ tip }),
  hints: loadHints(),
  setHints: (hints) => { saveHints(hints); set({ hints }); },
  setRevealed: (revealed) => set({ revealed }),
  // >>> end WS-B actions <<<
}));
