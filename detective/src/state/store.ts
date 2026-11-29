// UI state (zustand): the latest session snapshot, the tab, the open sheet, toasts.
import { create } from 'zustand';
import type { Snapshot } from '../shared/session';

export type Tab = 'investigate' | 'notebook' | 'final';
export interface Toast { id: number; text: string; kind: 'info' | 'error' }

export const IDLE_SNAPSHOT: Snapshot = {
  status: 'idle', link: 'offline', code: null, seat: 0, names: [null, null], connected: [false, false],
  rooms: [], view: null, lastError: null, lastWrong: null,
};

interface AppState {
  snap: Snapshot;
  tab: Tab;
  sheet: string | null;            // node id shown in the sheet / card
  toasts: Toast[];
  nbSeen: string | null;           // notebook signature when it was last looked at
  giveUpResume: boolean;           // the user left the "reconnecting" splash
  debug: boolean;
  setSnap(s: Snapshot): void;
  setTab(t: Tab): void;
  openSheet(id: string | null): void;
  pushToast(text: string, kind?: Toast['kind']): void;
  dismissToast(id: number): void;
  setNbSeen(sig: string): void;
  reset(): void;
}

let toastSeq = 0;

export const useApp = create<AppState>((set) => ({
  snap: IDLE_SNAPSHOT,
  tab: 'investigate',
  sheet: null,
  toasts: [],
  nbSeen: null,
  giveUpResume: false,
  debug: false,
  setSnap: (snap) => set({ snap }),
  setTab: (tab) => set({ tab, sheet: null }),
  openSheet: (sheet) => set({ sheet }),
  pushToast: (text, kind = 'info') => set((s) => ({ toasts: [...s.toasts.slice(-1), { id: ++toastSeq, text, kind }] })),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  setNbSeen: (nbSeen) => set({ nbSeen }),
  reset: () => set({ tab: 'investigate', sheet: null, toasts: [], nbSeen: null, giveUpResume: false }),
}));

/** What the notebook dot compares: pins, marks and hints (shared between both players). */
export function notebookSignature(v: { pins: { id: string }[]; suspects: { id: string; mark: number }[]; hints: unknown[] }): string {
  return `${v.pins.map((p) => p.id).join(',')}|${v.suspects.map((s) => s.mark).join('')}|${v.hints.length}`;
}
