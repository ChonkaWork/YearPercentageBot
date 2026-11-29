// UI state (zustand): the latest session snapshot, the open sheet, toasts, the placement in progress.
import { create } from 'zustand';
import type { Placing } from '../game/placing';
import type { Snapshot } from '../shared/session';
import type { Placed } from '../shared/types';

export type Sheet = 'howto' | 'theirs' | 'leave' | null;
export interface Toast { id: number; text: string; kind: 'info' | 'error' }
/** The patch sewn optimistically until the next `state` frame (PLAN 4.6). */
export interface Sewn { fromSeq: number | null; placed: Placed }

export const IDLE_SNAPSHOT: Snapshot = {
  status: 'idle', link: 'offline', mode: 'online', botLevel: null, code: null, seat: 0, names: [null, null], connected: [false, false],
  rooms: [], view: null, lastError: null,
};

interface AppState {
  snap: Snapshot;
  sheet: Sheet;
  toasts: Toast[];
  placing: Placing | null;
  sewn: Sewn | null;
  passArmed: boolean;
  shake: { id: string; t: number } | null;      // a card that cannot be taken
  quiltShake: number;                            // bumps when a tap lands on a covered cell
  hintShown: boolean;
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
  placing: null,
  sewn: null,
  passArmed: false,
  shake: null,
  quiltShake: 0,
  hintShown: false,
  giveUpResume: false,
  debug: false,
  setSnap: (snap) => set({ snap }),
  openSheet: (sheet) => set({ sheet }),
  // one toast at a time: a newer one replaces the older, so they never stack over the quilt
  pushToast: (text, kind = 'info') => set(() => ({ toasts: [{ id: ++toastSeq, text, kind }] })),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  reset: () => set({ sheet: null, toasts: [], placing: null, sewn: null, passArmed: false, shake: null, giveUpResume: false }),
}));
