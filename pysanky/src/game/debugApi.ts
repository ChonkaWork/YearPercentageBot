// `window.__pysanky` (docs/PLAN.md 9.2), installed only with ?debug.
import { chooseIntent } from '../ai/bot';
import { CONTENT } from '../engine/engine';
import type { Snapshot } from '../shared/session';
import type { BotLevel, CardId, GameView, Intent, PatronId, Tier, Color } from '../shared/types';
import { currentSession, latestSnapshot, startLocal } from './sessionHost';

export type UiTarget = { card: CardId } | { deck: Tier } | { patron: PatronId } | 'basket' | 'opp' | 'log' | 'howto' | null;

export interface PysankyDebug {
  state(): Snapshot;
  view(): GameView | null;
  /** Resolves on the next snapshot of this client (state or rejection), 3 s timeout. */
  send(intent: Intent): Promise<void>;
  /** If it is my turn: one bot move for my seat (default 'greedy'), discards included; returns it. */
  auto(level?: BotLevel): Promise<Intent | null>;
  /** Repeats auto() while it is my turn (or the game is local) until 'done'; returns the number of intents. */
  autoPlay(level?: BotLevel): Promise<number>;
  ui: { pick(colors: Color[]): void; open(what: UiTarget): void; state(): unknown };
  local: { start(mode: 'bot' | 'hotseat', level?: BotLevel, seed?: number): Promise<void>; seat(seat: 0 | 1): void };
  reveal: { skip(): void };
  net: { cut(ms: number): void };
}

/**
 * Hooks the other workstreams fill in; step 0 leaves harmless stubs.
 * WS-A (src/ui/game) sets `ui` from its module (a side effect of importing GameScreen is enough); WS-B sets `revealSkip`.
 */
export const debugHooks: { ui: PysankyDebug['ui']; revealSkip: () => void } = {
  ui: { pick: () => {}, open: () => {}, state: () => null },
  revealSkip: () => {},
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

const myTurn = (): boolean => { const v = latestSnapshot().view; return !!v && v.phase === 'play' && v.yourTurn; };
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export function installDebugApi(): void {
  const auto = async (level: BotLevel = 'greedy'): Promise<Intent | null> => {
    const v = latestSnapshot().view;
    if (!v || !myTurn()) return null;
    const move = chooseIntent(CONTENT, v, level);
    await sendAndWait(move);
    return move;
  };
  const api: PysankyDebug = {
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
          // against a bot the answer comes after its delay
          let waited = 0;
          while (!myTurn() && latestSnapshot().view?.phase !== 'done' && waited < 15000) { await sleep(30); waited += 30; }
          if (!myTurn()) break;
        }
        if (await auto(level)) n++; else break;
      }
      return n;
    },
    ui: {
      pick: (colors) => debugHooks.ui.pick(colors),
      open: (what) => debugHooks.ui.open(what),
      state: () => debugHooks.ui.state(),
    },
    local: {
      start: async (mode, level, seed) => { await startLocal(mode, { level, seed }); },
      seat: (seat) => { currentSession()?.setSeat?.(seat); },
    },
    reveal: { skip: () => debugHooks.revealSkip() },
    net: { cut: (ms) => { currentSession()?.debugCut?.(ms); } },
  };
  (window as unknown as { __pysanky: PysankyDebug }).__pysanky = api;
}
