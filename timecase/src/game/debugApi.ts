// `window.__timecase` (docs/PLAN.md 10.3), installed only with ?debug.
import type { Snapshot } from '../shared/session';
import type { GameView, Intent } from '../shared/types';
import { useApp } from '../state/store';
import { currentSession, latestSnapshot, startSolo } from './sessionHost';

export interface TimecaseDebug {
  state(): Snapshot;
  view(): GameView | null;
  /** Resolves on the next snapshot of this client (state or rejection), 3 s timeout. */
  send(intent: Intent): Promise<void>;
  /** The next step of the scripted solution (src/game/solution.ts) that my side can do now, sent; null when I have nothing to do. */
  step(): Promise<Intent | null>;
  /** Repeats step() until null. In solo mode it plays both seats to phase 'done'. Returns the number of intents. */
  solve(): Promise<number>;
  ui: {
    tab(t: 'scene' | 'clock' | 'papers' | 'notebook'): void;
    show(node: string | null): void;            // open a card or a document of mine
    sheet(s: 'hands' | 'drawer' | 'index' | { spot: string } | null): void;
    doc(): { scale: number; fit: number; tx: number; ty: number } | null;
    zoomTo(scaleOverFit: number, pageX: number, pageY: number): void;
    state(): unknown;
  };
  clock: {
    kind(): '3d' | 'flat' | null;
    tap(part: string): void;                    // as if the part was tapped
    point(part: string): { x: number; y: number } | null;
    pick(x: number, y: number): string | null;
    camera(): unknown; setCamera(c: object): void; stats(): unknown;
  };
  local: { start(): Promise<void>; seat(seat: 0 | 1): void };
  net: { cut(ms: number): void };
}

/**
 * Hooks the other workstreams fill in; step 0 gives working defaults for `ui.tab/show/sheet/state` and harmless stubs for the rest.
 *   WS-C: `debugHooks.ui.doc` and `debugHooks.ui.zoomTo` (from the document viewer), as a side effect of importing it.
 *   WS-B: `debugHooks.clock` (from the clock tab / ClockHost, which owns the live ClockHandle).
 */
export const debugHooks: { ui: Pick<TimecaseDebug['ui'], 'doc' | 'zoomTo'>; clock: TimecaseDebug['clock'] } = {
  ui: { doc: () => null, zoomTo: () => {} },
  clock: {
    kind: () => null, tap: () => {}, point: () => null, pick: () => null, camera: () => null, setCamera: () => {}, stats: () => null,
  },
};

const SETTLE_MS = 3000;

/** Sends an intent and resolves on the next snapshot of this client (state or rejection), or after 3 s. */
function sendAndWait(intent: Intent): Promise<void> {
  const s = currentSession();
  if (!s) return Promise.resolve();
  return new Promise((resolve) => {
    let done = false;
    let unsub: () => void = () => {};
    const finish = (): void => { if (done) return; done = true; clearTimeout(t); unsub(); resolve(); };
    const t = setTimeout(finish, SETTLE_MS);
    unsub = s.subscribe(finish);
    s.send(intent);
  });
}

export function installDebugApi(): void {
  /** The solution module is loaded on first use, so an online bundle without ?debug never requests it. */
  const step = async (): Promise<Intent | null> => {
    const v = latestSnapshot().view;
    if (!v) return null;
    const { nextStep } = await import('./solution');
    const intent = nextStep(v);
    if (intent) await sendAndWait(intent);
    return intent;
  };
  const api: TimecaseDebug = {
    state: () => latestSnapshot(),
    view: () => latestSnapshot().view,
    send: sendAndWait,
    step,
    async solve() {
      let n = 0;
      if (latestSnapshot().mode === 'solo') {
        const s = currentSession();
        for (let guard = 0; guard < 600; guard++) {
          let moved = false;
          for (const seat of [0, 1] as const) {
            s?.setSeat?.(seat);
            if (await step()) { n++; moved = true; }
          }
          if (!moved) break;
        }
        s?.setSeat?.(0);
        return n;
      }
      for (let guard = 0; guard < 600; guard++) { if (await step()) n++; else break; }
      return n;
    },
    ui: {
      tab: (t) => useApp.getState().setTab(t),
      show: (node) => { if (node === null) useApp.getState().closeNode(); else useApp.getState().showNode(node); },
      sheet: (s) => {
        const ui = useApp.getState();
        if (s === null) ui.closeSheet();
        else if (typeof s === 'string') ui.openSheet({ k: s });
        else ui.openSheet({ k: 'spot', id: s.spot });
      },
      doc: () => debugHooks.ui.doc(),
      zoomTo: (scale, x, y) => debugHooks.ui.zoomTo(scale, x, y),
      state: () => {
        const { tab, node, sheet, clock, seenRev, dots } = useApp.getState();
        return { tab, node, sheet, clock, seenRev, dots };
      },
    },
    clock: {
      kind: () => debugHooks.clock.kind(),
      tap: (p) => debugHooks.clock.tap(p),
      point: (p) => debugHooks.clock.point(p),
      pick: (x, y) => debugHooks.clock.pick(x, y),
      camera: () => debugHooks.clock.camera(),
      setCamera: (c) => debugHooks.clock.setCamera(c),
      stats: () => debugHooks.clock.stats(),
    },
    local: {
      start: async () => { await startSolo(); },
      seat: (seat) => { currentSession()?.setSeat?.(seat); },
    },
    net: { cut: (ms) => { currentSession()?.debugCut?.(ms); } },
  };
  (window as unknown as { __timecase: TimecaseDebug }).__timecase = api;
}
