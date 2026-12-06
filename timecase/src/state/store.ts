// App state (zustand): the latest session snapshot, toasts, and the ui state of the game (docs/PLAN.md 10.2).
// The SHAPE of `UiState` is a contract (step 0 writes it, WS-A/B/C fill in the behaviour); do not change it without PLAN.md.
import { create } from 'zustand';
import type { Hands, Intent, NodeId } from '../shared/types';
import type { Snapshot } from '../shared/session';
import { loadSeenRev, saveSeenRev } from './profile';

export interface Toast { id: number; text: string; kind: 'info' | 'error' }

export const IDLE_SNAPSHOT: Snapshot = {
  status: 'idle', link: 'offline', mode: 'online', code: null, seat: 0, names: [null, null], connected: [false, false],
  rooms: [], view: null, lastError: null, lastNote: null,
};

export type Tab = 'scene' | 'clock' | 'papers' | 'notebook';
export type GameSheet = null | { k: 'spot'; id: string } | { k: 'hands' } | { k: 'drawer' } | { k: 'index' };

/** Sheets of the shell (not the game's own). */
export type ShellSheet = 'leave' | null;

export interface UiState {
  tab: Tab;
  node: NodeId | null;                 // the card or document on screen (NodeLayer renders it over everything)
  sheet: GameSheet;
  clock: { drawerOpen: boolean; backOpen: boolean; tilted: boolean; preview: Hands | null };
  seenRev: Record<NodeId, string>;     // the rev of each document when I last closed it (persisted in STORAGE.seen)
  dots: { clock: boolean; papers: boolean; notebook: boolean };
}

interface UiActions {
  setTab(t: Tab): void;
  /** The one way any part of the UI shows a node. Sends `open` first when the node is only available; NodeLayer draws it when the view has it. */
  showNode(id: NodeId): void;
  closeNode(): void;
  openSheet(s: Exclude<GameSheet, null>): void;
  closeSheet(): void;
  setClockUi(p: Partial<UiState['clock']>): void;
  setSeenRev(id: NodeId, rev: string): void;
  setDot(tab: 'clock' | 'papers' | 'notebook', on: boolean): void;
}

interface AppState extends UiState, UiActions {
  snap: Snapshot;
  shellSheet: ShellSheet;
  toasts: Toast[];
  giveUpResume: boolean;         // the Title was chosen while a saved seat was still being rejoined
  debug: boolean;
  setSnap(s: Snapshot): void;
  openShellSheet(s: ShellSheet): void;
  pushToast(text: string, kind?: Toast['kind']): void;
  dismissToast(id: number): void;
  /** Back to a clean slate when a game ends or is left (the persisted `seenRev` stays). */
  reset(): void;
}

let toastSeq = 0;

/** Set once by the session host: sends an intent on the current session. The store never imports the host (no cycle). */
let sender: ((i: Intent) => void) | null = null;
export function setIntentSender(fn: ((i: Intent) => void) | null): void { sender = fn; }

const freshUi = (): UiState => ({
  tab: 'scene', node: null, sheet: null,
  clock: { drawerOpen: false, backOpen: false, tilted: false, preview: null },
  seenRev: loadSeenRev(),
  dots: { clock: false, papers: false, notebook: false },
});

export const useApp = create<AppState>((set, get) => ({
  snap: IDLE_SNAPSHOT,
  shellSheet: null,
  toasts: [],
  giveUpResume: false,
  debug: false,
  ...freshUi(),
  setSnap: (snap) => set({ snap }),
  openShellSheet: (shellSheet) => set({ shellSheet }),
  // one toast at a time (ui/common/Toasts.tsx shows the first of the queue); a repeat of one that is waiting is dropped, an error jumps the queue
  pushToast: (text, kind = 'info') => set((s) => {
    if (s.toasts.some((t) => t.text === text)) return s;
    const t = { id: ++toastSeq, text, kind };
    return { toasts: kind === 'error' ? [t] : [...s.toasts, t].slice(-3) };
  }),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  setTab: (tab) => set((s) => ({ tab, dots: tab === 'scene' ? s.dots : { ...s.dots, [tab]: false } })),
  showNode: (id) => {
    const v = get().snap.view;
    if (!v) return;
    if (!v.opened.some((n) => n.id === id)) {
      if (v.phase !== 'play' || !v.available.some((n) => n.id === id)) return;
      sender?.({ t: 'open', node: id });
    }
    set({ node: id });
  },
  closeNode: () => set({ node: null }),
  openSheet: (sheet) => set({ sheet }),
  closeSheet: () => set((s) => (s.sheet === null ? s : { sheet: null, clock: s.clock.preview ? { ...s.clock, preview: null } : s.clock })),
  setClockUi: (p) => set((s) => ({ clock: { ...s.clock, ...p } })),
  setSeenRev: (id, rev) => set((s) => {
    const seenRev = { ...s.seenRev, [id]: rev };
    saveSeenRev(seenRev);
    return { seenRev };
  }),
  setDot: (tab, on) => set((s) => (s.dots[tab] === on ? s : { dots: { ...s.dots, [tab]: on } })),
  reset: () => set((s) => ({ ...freshUi(), seenRev: s.seenRev, shellSheet: null, toasts: [], giveUpResume: false })),
}));
