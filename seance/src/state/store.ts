// App state (zustand): the latest session snapshot, the toasts and the shell sheet. The night's own ui state is WS-A's block below.
import { create } from 'zustand';
import type { Snapshot } from '../shared/session';
import { useGameUi } from '../game/gameUi';

export interface Toast { id: number; text: string; kind: 'info' | 'error' }

export const IDLE_SNAPSHOT: Snapshot = {
  status: 'idle', link: 'offline', mode: 'online', deck: 'compose', botLevel: null, code: null, seat: 0, names: [null, null], connected: [false, false],
  rooms: [], view: null, lastError: null,
};

/** Sheets of the shell (WS-B's how-to joins 'howto'). WS-A's game sheets are tracked in its own block. */
export type ShellSheet = 'howto' | 'credits' | 'leave' | null;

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
  // >>> WS-A ui-state block (src/ui/game/**): compose, selected, zoom, shownRound, seenSeq and their actions go here. Keep it self-contained. <<<
  // >>> end WS-A block <<<
  /** Back to a clean slate when a game ends or is left (WS-A: also reset your block here). */
  reset(): void;
}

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
  // >>> WS-A initial values <<<
  // >>> end WS-A initial values <<<
  // WS-A: the night's ui state lives in src/game/gameUi.ts (its own store); leaving a game resets it too
  reset: () => { useGameUi.getState().reset(); set({ shellSheet: null, toasts: [], giveUpResume: false }); },
}));
