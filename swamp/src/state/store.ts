// UI state (zustand): the latest session snapshot, the open sheet, toasts.
import { create } from 'zustand';
import type { Snapshot } from '../shared/session';

export type Sheet = 'howto' | 'menu' | null;
export interface Toast { id: number; text: string; kind: 'info' | 'error' }

export const IDLE_SNAPSHOT: Snapshot = {
  status: 'idle', link: 'offline', mode: 'online', bot: null, code: null, seat: 0, names: [null, null], connected: [false, false],
  rooms: [], view: null, lastError: null,
};

interface AppState {
  snap: Snapshot;
  sheet: Sheet;
  toasts: Toast[];
  giveUpResume: boolean;
  debug: boolean;
  setSnap(s: Snapshot): void;
  openSheet(s: Sheet): void;
  pushToast(text: string, kind?: Toast['kind']): void;
  dismissToast(id: number): void;
  reset(): void;
}

let toastSeq = 0;

export const useApp = create<AppState>((set) => ({
  snap: IDLE_SNAPSHOT,
  sheet: null,
  toasts: [],
  giveUpResume: false,
  debug: false,
  setSnap: (snap) => set({ snap }),
  openSheet: (sheet) => set({ sheet }),
  pushToast: (text, kind = 'info') => set((s) => ({ toasts: [...s.toasts.slice(-1), { id: ++toastSeq, text, kind }] })),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  reset: () => set({ sheet: null, toasts: [], giveUpResume: false }),
}));
