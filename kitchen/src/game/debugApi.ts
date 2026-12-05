// `window.__kitchen` (docs/PLAN.md 8.2), installed only with ?debug.
import { chooseIntent } from '../ai/bots';
import { CONTENT } from '../engine/engine';
import type { Snapshot } from '../shared/session';
import type { BotLevel, GameView, Intent } from '../shared/types';
import { anim } from './player';
import { currentSession, latestSnapshot, startLocal } from './sessionHost';

export interface KitchenDebug {
  state(): Snapshot;
  view(): GameView | null;
  send(intent: Intent): Promise<void>;
  auto(level?: BotLevel): Promise<Intent | null>;
  autoPlay(level?: BotLevel): Promise<number>;
  local: { start(mode: 'bot' | 'hotseat', level?: BotLevel, seed?: number): Promise<void>; seat(seat: 0 | 1): void };
  anim: { skip(): void; idle(): Promise<void>; shownSeq(): number };
  net: { cut(ms: number): void };
}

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

const myTurn = (): boolean => { const v = latestSnapshot().view; return !!v && v.yourTurn; };
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export function installDebugApi(): void {
  const auto = async (level: BotLevel = 'greedy'): Promise<Intent | null> => {
    const v = latestSnapshot().view;
    if (!v || !myTurn()) return null;
    const move = chooseIntent(CONTENT, v, v.you, level);
    await sendAndWait(move);
    return move;
  };
  const api: KitchenDebug = {
    state: () => latestSnapshot(),
    view: () => latestSnapshot().view,
    send: sendAndWait,
    auto,
    async autoPlay(level = 'greedy') {
      let n = 0;
      const local = latestSnapshot().mode !== 'online';
      for (let guard = 0; guard < 600; guard++) {
        if (latestSnapshot().view?.phase === 'done') break;
        if (!myTurn()) {
          if (!local) break;
          let waited = 0;
          while (!myTurn() && latestSnapshot().view?.phase !== 'done' && waited < 20000) { await sleep(30); waited += 30; }
          if (!myTurn()) break;
        }
        if (await auto(level)) n++; else break;
        if (!local) await sleep(30);          // the hub rate-limits intents
      }
      return n;
    },
    local: {
      start: async (mode, level, seed) => { await startLocal(mode, { level, seed }); },
      seat: (seat) => { currentSession()?.setSeat?.(seat); },
    },
    anim: { skip: () => anim.skip(), idle: () => anim.idle(), shownSeq: () => anim.shownSeq() },
    net: { cut: (ms) => { currentSession()?.debugCut?.(ms); } },
  };
  (window as unknown as { __kitchen: KitchenDebug }).__kitchen = api;
}
