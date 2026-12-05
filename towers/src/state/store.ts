// App state (zustand): the latest session snapshot, the composer of the turn, and the UI state the screens share.
import { create } from 'zustand';
import { compose, initComposer, type Composer, type ComposerEvent } from '../game/composer.ts';
import type { BoardHandle, CameraMode } from '../scene/api.ts';
import type { Snapshot } from '../shared/session.ts';
import type { Seat } from '../shared/types.ts';
import { loadView, saveView } from './profile.ts';

export interface Toast { id: number; text: string; kind: 'info' | 'error' }

export const IDLE_SNAPSHOT: Snapshot = {
  status: 'idle', link: 'offline', mode: 'online', botLevel: null, botThinking: false, code: null, seat: 0, names: [null, null], connected: [false, false],
  powers: false, rooms: [], view: null, lastError: null,
};

/** The open bottom sheet. WS1 uses `howto` and `leave`; the rest is for the later streams. */
export type SheetState = null | { k: 'howto' } | { k: 'leave' } | { k: 'menu' } | { k: 'log' } | { k: 'charm'; seat: Seat } | { k: 'resign' };

export const EXPLAIN_GAP_MS = 1000;

interface AppState {
  snap: Snapshot;
  composer: Composer | null;
  locked: boolean;                        // «Готово» was sent; waits for the next view or a rejection
  cameraMode: CameraMode;
  boardHandle: BoardHandle | null;
  boardBusy: boolean;                     // a cue is playing: taps are ignored
  sheet: SheetState;
  toasts: Toast[];
  giveUpResume: boolean;                  // the Title was chosen while a saved seat was still being rejoined
  debug: boolean;
  setSnap(s: Snapshot): void;
  /** Runs one composer event against the current view; the explaining toasts are rate limited to one per second. */
  dispatch(ev: ComposerEvent): void;
  setLocked(on: boolean): void;
  resetComposer(): void;
  setCameraMode(m: CameraMode): void;
  setBoardHandle(h: BoardHandle | null): void;
  setBoardBusy(b: boolean): void;
  openSheet(s: SheetState): void;
  pushToast(text: string, kind?: Toast['kind']): void;
  dismissToast(id: number): void;
  /** Back to a clean slate when a game ends or is left. */
  reset(): void;
}

let toastSeq = 0;
let lastExplain = -Infinity;
const nowMs = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export const useApp = create<AppState>((set, get) => ({
  snap: IDLE_SNAPSHOT,
  composer: null,
  locked: false,
  cameraMode: loadView(),
  boardHandle: null,
  boardBusy: false,
  sheet: null,
  toasts: [],
  giveUpResume: false,
  debug: false,
  setSnap: (snap) => set((s) => {
    const v = snap.view;
    if (!v) return { snap, composer: null, locked: false };
    // the composer belongs to one view: a new seq (or another seat looking, in hot seat, or another game) starts it afresh
    const same = s.composer && s.composer.seq === v.seq && s.snap.seat === snap.seat && s.snap.view?.game === v.game && s.snap.view?.phase === v.phase;
    // a send that never left (the link went down) must not leave «Готово» locked
    return same ? { snap, locked: s.locked && (snap.link === 'online' || snap.link === 'local') } : { snap, composer: initComposer(v), locked: false };
  }),
  dispatch: (ev) => {
    const { composer, snap, locked } = get();
    const v = snap.view;
    if (!composer || !v || locked) return;
    const r = compose(composer, ev, v);
    if (r.next !== composer) set({ composer: r.next });
    if (r.toast) {
      const t = nowMs();
      if (t - lastExplain >= EXPLAIN_GAP_MS) { lastExplain = t; get().pushToast(r.toast); }
    }
  },
  setLocked: (locked) => set({ locked }),
  resetComposer: () => set((s) => ({ composer: s.snap.view ? initComposer(s.snap.view) : null, locked: false })),
  setCameraMode: (cameraMode) => { saveView(cameraMode); set({ cameraMode }); },
  setBoardHandle: (boardHandle) => set({ boardHandle }),
  setBoardBusy: (boardBusy) => set({ boardBusy }),
  openSheet: (sheet) => set({ sheet }),
  // a queue, shown one at a time: a repeat of one that is waiting is dropped, the queue is short, and an error jumps the queue
  pushToast: (text, kind = 'info') => set((s) => {
    if (s.toasts.some((t) => t.text === text)) return s;
    const t = { id: ++toastSeq, text, kind };
    return { toasts: kind === 'error' ? [t] : [...s.toasts, t].slice(-3) };
  }),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  reset: () => set({ composer: null, locked: false, boardBusy: false, sheet: null, toasts: [], giveUpResume: false }),
}));
