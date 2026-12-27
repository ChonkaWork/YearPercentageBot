// App state (zustand): the latest session snapshot, the toasts and the shell's sheets.
// Each workstream keeps its ui state in ONE marked block (types, initial values, actions) and nowhere else:
//   WS-A: «WS-A ui state»  (src/ui/game: selection, sheets, «what changed»)
//   WS-B: «WS-B ui state»  (tiling playback, free-stove choice, reveal)
//   WS-C: «WS-C ui state»  (hints)
// Add the fields of your block to the three marked places of your block only; `reset()` re-applies every block's initial values.
import { create } from 'zustand';
import type { Snapshot } from '../shared/session';
import type { Color, GameView, Seat, Source, Target } from '../shared/types';
import type { TilingStep } from '../game/tiling';
import { loadHints, saveHints, type HintsProfile } from '../game/tips';

export interface Toast { id: number; text: string; kind: 'info' | 'error' }

export const IDLE_SNAPSHOT: Snapshot = {
  status: 'idle', link: 'offline', mode: 'online', botLevel: null, code: null, seat: 0, free: false, names: [null, null], connected: [false, false],
  rooms: [], view: null, lastError: null,
};

/** Sheets of the shell. The game's own sheets (opp, log, bag) are WS-A's `sheet`. */
export type ShellSheet = 'howto' | 'leave' | null;

// >>> WS-A ui state: types <<<
/** The pick in progress (docs/PLAN.md 5.2): the chosen group and, once tapped, the target. Refine freely inside this block. */
export interface Selection { from: Source; color: Color; to: Target | null }
export type GameSheet = 'opp' | 'log' | 'bag' | null;
/** «What changed» after the opponent's move (5.4): shown for 6 s or until my first tap. `key` restarts the animations. */
export interface Changed { key: number; from: Source | null; color: Color; n: number; to: Target; pushed: Color[]; rooster: boolean; name: string }
// >>> end WS-A types <<<

// >>> WS-B ui state: types <<<
/**
 * The playback of the end of a round (docs/PLAN.md 6). The script is a function of `base` (the last draft view) and `view` (the newest);
 * `played` lists the keys of the steps already shown, so the script may grow while the players choose columns. `base` is null after a
 * reload in the wall phase: then the script only waits for the choice and the boards are the live ones.
 */
export interface TilingState {
  game: number; round: number;
  base: GameView | null; view: GameView;
  order: [Seat, Seat];
  script: TilingStep[];
  played: string[];
  t0: number;                              // when the playback was created (the overlay opens a moment later)
}
// >>> end WS-B types <<<

// >>> WS-C ui state: types <<<
/** The tip on screen (`UK.tips` key) or null. The hints profile (on/off, seen ones) lives in localStorage `kahli.hints`. */
export type TipState = string | null;
// >>> end WS-C types <<<

interface AppState {
  snap: Snapshot;
  shellSheet: ShellSheet;
  toasts: Toast[];
  giveUpResume: boolean;         // the Title was chosen while a saved seat was still being rejoined
  debug: boolean;
  setSnap(s: Snapshot): void;
  openShellSheet(s: ShellSheet): void;
  pushToast(text: string, kind?: Toast['kind']): void;
  dismissToast(id: number): void;
  /** Back to a clean slate when a game ends or is left: the shell's state and every block's initial values. */
  reset(): void;

  // >>> WS-A ui state: fields <<<
  sel: Selection | null;
  sheet: GameSheet;
  seenSeq: Record<number, number>;        // per seat: the log seq at the end of that seat's last turn (5.4)
  setSel(sel: Selection | null): void;
  setSheet(sheet: GameSheet): void;
  setSeenSeq(seat: number, seq: number): void;
  changed: Changed | null;
  setChanged(c: Changed | null): void;
  // >>> end WS-A fields <<<

  // >>> WS-B ui state: fields <<<
  tiling: TilingState | null;
  placePick: { row: number; col: number } | null;
  revealed: number | null;                // the game number whose reveal has been shown or skipped
  setTiling(t: TilingState | null): void;
  setPlacePick(p: { row: number; col: number } | null): void;
  setRevealed(game: number | null): void;
  // >>> end WS-B fields <<<

  // >>> WS-C ui state: fields <<<
  tip: TipState;
  setTip(t: TipState): void;
  hints: HintsProfile;                    // `kahli.hints`: not reset with a game; setHints also saves
  setHints(h: HintsProfile): void;
  hintsForced: boolean;                   // `__kahli.ui.hints(true)`: hints also show under ?debug
  setHintsForced(on: boolean): void;
  // >>> end WS-C fields <<<
}

// >>> WS-A ui state: initial values <<<
const WS_A_INIT = { sel: null, sheet: null, seenSeq: {}, changed: null } satisfies Partial<AppState>;
// >>> end WS-A initial values <<<
// >>> WS-B ui state: initial values <<<
const WS_B_INIT = { tiling: null, placePick: null, revealed: null } satisfies Partial<AppState>;
// >>> end WS-B initial values <<<
// >>> WS-C ui state: initial values <<<
const WS_C_INIT = { tip: null } satisfies Partial<AppState>;
// >>> end WS-C initial values <<<

let toastSeq = 0;

export const useApp = create<AppState>((set) => ({
  snap: IDLE_SNAPSHOT,
  shellSheet: null,
  toasts: [],
  giveUpResume: false,
  debug: false,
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
  reset: () => set({ shellSheet: null, toasts: [], giveUpResume: false, ...WS_A_INIT, ...WS_B_INIT, ...WS_C_INIT }),

  // >>> WS-A ui state: actions <<<
  ...WS_A_INIT,
  setSel: (sel) => set({ sel }),
  setSheet: (sheet) => set({ sheet }),
  setSeenSeq: (seat, seq) => set((s) => ({ seenSeq: { ...s.seenSeq, [seat]: seq } })),
  setChanged: (changed) => set({ changed }),
  // >>> end WS-A actions <<<

  // >>> WS-B ui state: actions <<<
  ...WS_B_INIT,
  setTiling: (tiling) => set({ tiling }),
  setPlacePick: (placePick) => set({ placePick }),
  setRevealed: (revealed) => set({ revealed }),
  // >>> end WS-B actions <<<

  // >>> WS-C ui state: actions <<<
  ...WS_C_INIT,
  setTip: (tip) => set({ tip }),
  hints: loadHints(),
  setHints: (hints) => { saveHints(hints); set({ hints }); },
  hintsForced: false,
  setHintsForced: (hintsForced) => set({ hintsForced }),
  // >>> end WS-C actions <<<
}));
