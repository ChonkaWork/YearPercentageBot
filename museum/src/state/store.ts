// App state (zustand): the latest session snapshot, the shell's flags, and the ui state of the two streams.
// The one file both share. Each stream keeps its state in ITS marked block (types, fields, initial values, actions) and
// nowhere else:
//   «WS-A»  the table (src/ui/table): chosen, sheet, shown, queue, tip, warned; beat, omen, lostWaits, passTo, note, mateSays
//   «WS-B»  everything around it (src/ui/screens): seenResult, helpTab
// `reset()` re-applies every block's initial values. The partner of a local game is held (session.hold) while `queue` is not
// empty, or `tip`, `sheet` or `help` is set (game/sessionHost.ts): filling these fields is all it takes.
import { create } from 'zustand';
import type { TipId } from '../content/uk.ts';
import type { Shown, Step } from '../engine/replay.ts';
import type { Snapshot } from '../shared/session.ts';
import type { CardId, Hall, LogEntry, Seat, Spot } from '../shared/types.ts';
import { loadHints, saveHints, type HintsProfile } from './profile.ts';

export interface Toast { id: number; text: string; kind: 'info' | 'error' }

export const IDLE_SNAPSHOT: Snapshot = {
  status: 'idle', link: 'offline', mode: 'online', code: null, seat: 0, names: [null, null], connected: [false, false],
  rooms: [], view: null, lastError: null,
};

// >>> WS-A: types >>>
/** What is chosen and waits: a card of a hand (`pick` null = which half is not said yet) or a card of the storeroom. */
export type Chosen = { k: 'card'; u: number; pick: 0 | 1 | null } | { k: 'store'; slot: number } | null;
/** The sheet over the table (the help sheet is not one of these: it is `help`). */
export type TableSheet =
  | { k: 'exhibit'; at: Spot } | { k: 'card'; c: CardId } | { k: 'hall'; hall: Hall } | { k: 'person'; seat: Seat }
  | { k: 'log' } | { k: 'mateHand' } | null;
/** What the playback is showing: the step `queue[0]`, which of its entries has just begun, and whose doing it is. */
export interface Beat { n: number; step: Step; entry: LogEntry | null; own: boolean; slow: boolean; before: Step | null }
/** A sentence with a number of its own, so that the same words twice still count as new. */
export interface Said { n: number; text: string }
// <<< WS-A: types <<<

// >>> WS-B: types >>>
export type HelpTab = 'how' | 'words' | 'night';
// <<< WS-B: types <<<

export interface AppState {
  snap: Snapshot;
  toasts: Toast[];
  help: boolean;                 // the help sheet is open (from the Title or the table)
  giveUpResume: boolean;         // the Title was chosen while a saved seat was still being rejoined
  debug: boolean;
  motion: boolean;               // false (`__museum.ui.motion(false)`): every view is shown at once
  hintsForced: boolean;          // `__museum.ui.hints(true)`: tips also come under ?debug
  hints: HintsProfile;           // `museum.hints`; not reset with a game
  botWants: number | null;       // the card of my hand the partner is waiting for (8.2)
  setSnap(s: Snapshot): void;
  openHelp(on: boolean): void;
  pushToast(text: string, kind?: Toast['kind']): void;
  dismissToast(id: number): void;
  clearToasts(): void;
  setHints(h: HintsProfile): void;
  /** Back to a clean slate when a game is left or another begins. */
  reset(): void;

  // >>> WS-A: fields >>>
  chosen: Chosen;
  sheet: TableSheet;
  shown: Shown | null;           // the table as it is drawn; null = the view itself
  queue: Step[];                 // steps of the playback still to show; the result waits until it is empty
  tip: TipId | null;
  warned: boolean;               // «Завершити хід» has turned into «Усе одно завершити»
  beat: Beat | null;             // null = nothing is playing
  omen: Record<Hall, number> | null;   // while the museum moves: the place in each meter that the red outline had reached
  lostWaits: boolean;            // the night is lost and the table waits for «Далі» (btn-see)
  passTo: Seat | null;           // one phone: the cover «Передай телефон» stands for this seat
  note: Said | null;             // the hint line says why the last tap did nothing
  mateSays: Said | null;         // the bubble of the partner: what they have just done
  setChosen(chosen: Chosen): void;
  setSheet(sheet: TableSheet): void;
  setPlayback(shown: Shown | null, queue: Step[]): void;
  setTip(tip: TipId | null): void;
  setWarned(warned: boolean): void;
  // <<< WS-A: fields <<<

  // >>> WS-B: fields >>>
  seenResult: number | null;     // `last.game` of the result this phone has left by its own tap
  helpTab: HelpTab;
  setSeenResult(game: number | null): void;
  setHelpTab(tab: HelpTab): void;
  // <<< WS-B: fields <<<
}

// >>> WS-A: initial values >>>
const WS_A_INIT = {
  chosen: null, sheet: null, shown: null, queue: [] as Step[], tip: null, warned: false,
  beat: null, omen: null, lostWaits: false, passTo: null, note: null, mateSays: null,
} satisfies Partial<AppState>;
// <<< WS-A: initial values <<<

// >>> WS-B: initial values >>>
const WS_B_INIT = { seenResult: null, helpTab: 'how' as HelpTab } satisfies Partial<AppState>;
// <<< WS-B: initial values <<<

let toastSeq = 0;

export const useApp = create<AppState>((set) => ({
  snap: IDLE_SNAPSHOT,
  toasts: [],
  help: false,
  giveUpResume: false,
  debug: false,
  motion: true,
  hintsForced: false,
  hints: loadHints(),
  botWants: null,
  setSnap: (snap) => set({ snap }),
  openHelp: (help) => set({ help }),
  // a queue, shown one at a time (ui/common/Toasts.tsx): a repeat of one that is waiting is dropped, the queue is short,
  // and an error jumps the queue
  pushToast: (text, kind = 'info') => set((s) => {
    if (s.toasts.some((t) => t.text === text)) return s;
    const t = { id: ++toastSeq, text, kind };
    return { toasts: kind === 'error' ? [t] : [...s.toasts, t].slice(-3) };
  }),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  clearToasts: () => set({ toasts: [] }),
  setHints: (hints) => { saveHints(hints); set({ hints }); },
  reset: () => set({ toasts: [], help: false, giveUpResume: false, botWants: null, ...WS_A_INIT, ...WS_B_INIT }),

  // >>> WS-A: actions >>>
  ...WS_A_INIT,
  setChosen: (chosen) => set({ chosen }),
  setSheet: (sheet) => set({ sheet }),
  setPlayback: (shown, queue) => set({ shown, queue }),
  setTip: (tip) => set({ tip }),
  setWarned: (warned) => set({ warned }),
  // <<< WS-A: actions <<<

  // >>> WS-B: actions >>>
  ...WS_B_INIT,
  setSeenResult: (seenResult) => set({ seenResult }),
  setHelpTab: (helpTab) => set({ helpTab }),
  // <<< WS-B: actions <<<
}));
