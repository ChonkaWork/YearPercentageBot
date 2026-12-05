// UI state (zustand): the latest session snapshot, the open sheet, toasts, small per-screen flags.
import { create } from 'zustand';
import type { Snapshot } from '../shared/session';
import type { CardId, LandmarkId, Seat } from '../shared/types';

export type SheetState =
  | { k: 'market' }
  | { k: 'tableau'; seat: Seat }
  | { k: 'mark'; id: LandmarkId }
  | { k: 'log' }
  | { k: 'howto' }
  | { k: 'menu' }
  | null;
export interface Toast { id: number; text: string; kind: 'info' | 'error' }

export const IDLE_SNAPSHOT: Snapshot = {
  status: 'idle', link: 'offline', mode: 'online', botLevel: null, code: null, seat: 0, names: [null, null], connected: [false, false],
  rooms: [], view: null, lastError: null,
};

interface AppState {
  snap: Snapshot;
  sheet: SheetState;
  selected: CardId | null;       // the tile selected in the market or the tableau sheet
  confirm: 'leave' | null;
  toasts: Toast[];
  locked: boolean;               // an intent is on its way: the buttons wait for the next snapshot
  passArmed: boolean;
  giveUpResume: boolean;
  debug: boolean;
  setSnap(s: Snapshot): void;
  openSheet(s: SheetState): void;
  select(id: CardId | null): void;
  setConfirm(c: 'leave' | null): void;
  pushToast(text: string, kind?: Toast['kind']): void;
  dismissToast(id: number): void;
  reset(): void;
}

let toastSeq = 0;

export const useApp = create<AppState>((set) => ({
  snap: IDLE_SNAPSHOT,
  sheet: null,
  selected: null,
  confirm: null,
  toasts: [],
  locked: false,
  passArmed: false,
  giveUpResume: false,
  debug: false,
  setSnap: (snap) => set({ snap }),
  openSheet: (sheet) => set({ sheet, selected: null }),
  select: (selected) => set({ selected }),
  setConfirm: (confirm) => set({ confirm }),
  // one toast at a time: a newer one replaces the older
  pushToast: (text, kind = 'info') => set(() => ({ toasts: [{ id: ++toastSeq, text, kind }] })),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  reset: () => set({ sheet: null, selected: null, confirm: null, toasts: [], locked: false, passArmed: false, giveUpResume: false }),
}));
