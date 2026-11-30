// App state (zustand): the latest session snapshot and the toasts. The table's own ui state is WS-A's block below.
import { create } from 'zustand';
import type { Snapshot } from '../shared/session';

export interface Toast { id: number; text: string; kind: 'info' | 'error' }

export const IDLE_SNAPSHOT: Snapshot = {
  status: 'idle', link: 'offline', mode: 'online', botLevel: null, code: null, seat: 0, names: [null, null], connected: [false, false],
  rooms: [], view: null, lastError: null,
};

/** Sheets of the shell. WS-A's game sheets are tracked in its own block (`sheet`), not here. */
export type ShellSheet = 'howto' | 'leave' | null;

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
  // >>> WS-A ui-state block (src/ui/game/**): pick, sheet, seenSeq, peek and their actions go here. Keep it self-contained. <<<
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
  // and an error jumps the queue (WS-B, docs/DEVIATIONS.md)
  pushToast: (text, kind = 'info') => set((s) => {
    if (s.toasts.some((t) => t.text === text)) return s;
    const t = { id: ++toastSeq, text, kind };
    return { toasts: kind === 'error' ? [t] : [...s.toasts, t].slice(-3) };
  }),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  // >>> WS-A initial values <<<
  // >>> end WS-A initial values <<<
  reset: () => set({ shellSheet: null, toasts: [], giveUpResume: false /* WS-A: reset your fields here too */ }),
}));
