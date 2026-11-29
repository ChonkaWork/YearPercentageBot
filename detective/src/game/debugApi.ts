// `window.__det` (PLAN 9.3), installed only with ?debug. It never exposes answers.
import type { Snapshot } from '../shared/session';
import type { GameView, Intent } from '../shared/types';
import { currentSession, latestSnapshot, startSolo } from './sessionHost';

export interface DetDebug {
  state(): Snapshot;
  view(): GameView | null;
  send(intent: Intent): Promise<void>;
  open(node: string, value?: string): Promise<void>;
  walk(): Promise<string[]>;
  solo: { start(): Promise<void>; seat(seat: 0 | 1): void };
  net: { cut(ms: number): void };
}

const SETTLE_MS = 3000;

/** Sends an intent and resolves on the next snapshot of this client (state, rejection or wrong guess), or after a timeout. */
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
  const api: DetDebug = {
    state: () => latestSnapshot(),
    view: () => latestSnapshot().view,
    send: sendAndWait,
    open: (node, value) => sendAndWait(value === undefined ? { t: 'open', node } : { t: 'open', node, value }),
    async walk() {
      const ids: string[] = [];
      for (let guard = 0; guard < 80; guard++) {
        const next = latestSnapshot().view?.available.find((n) => !n.lock && !ids.includes(n.id));
        if (!next) break;
        await api.open(next.id);
        ids.push(next.id);
      }
      return ids;
    },
    solo: {
      start: async () => { await startSolo(); },
      seat: (seat) => { currentSession()?.setSeat?.(seat); },
    },
    net: { cut: (ms) => { currentSession()?.debugCut?.(ms); } },
  };
  (window as unknown as { __det: DetDebug }).__det = api;
}
