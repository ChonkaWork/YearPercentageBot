// `window.__kahli` (docs/PLAN.md 9.2), installed only with ?debug.
import { chooseIntent } from '../ai/bot';
import { RULES } from '../content/rules';
import { legalIntents } from '../engine/engine';
import type { Snapshot } from '../shared/session';
import type { BotLevel, Color, GameView, Intent, Source, Target } from '../shared/types';
import { currentSession, latestSnapshot, startLocal } from './sessionHost';

export type UiSheet = 'opp' | 'log' | 'bag' | 'howto' | null;

export interface KahliDebug {
  state(): Snapshot;
  view(): GameView | null;
  /** `legalIntents(RULES, view, view.you)`: the picks of my turn, or the places of my pending shelf; [] when I must not act. */
  legal(): Intent[];
  /** Resolves on the next snapshot of this client (state or rejection), 3 s timeout. */
  send(intent: Intent): Promise<void>;
  bot: { next(level?: BotLevel): Intent | null };
  /** If I must act (a pick or a place): one bot move for my seat (default 'greedy'); returns it, else null. */
  auto(level?: BotLevel): Promise<Intent | null>;
  /** Repeats auto() while I must act (a local game: also waits for the bot) until 'done'; returns the number of intents. */
  autoPlay(level?: BotLevel): Promise<number>;
  ui: {
    select(from: Source, color: Color): void; target(to: Target): void; confirm(): void; undo(): void;
    open(what: UiSheet): void;
    hints(on: boolean): void;
    state(): unknown;
  };
  local: { start(mode: 'bot' | 'hotseat', opts?: { level?: BotLevel; seed?: number; free?: boolean }): Promise<void>; seat(seat: 0 | 1): void };
  tiling: { skip(): void };
  reveal: { skip(): void };
  net: { cut(ms: number): void };
}

/**
 * Hooks the streams fill in; step 0 leaves harmless stubs. Fill yours from a module that the app always imports
 * (importing `GameScreen`, `TilingOverlay`, `Reveal` or `Tip` is enough), with `Object.assign(debugHooks.ui, { ... })`.
 *   WS-A: ui.select, ui.target, ui.confirm, ui.undo, ui.open, ui.state
 *   WS-B: tilingSkip, revealSkip
 *   WS-C: ui.hints
 */
export const debugHooks: { ui: KahliDebug['ui']; tilingSkip: () => void; revealSkip: () => void } = {
  ui: { select: () => {}, target: () => {}, confirm: () => {}, undo: () => {}, open: () => {}, hints: () => {}, state: () => null },
  tilingSkip: () => {},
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

/** I must act now: a pick on my turn, or a column to choose in the wall phase of the free stove. */
export function mustAct(v: GameView | null): boolean {
  return !!v && ((v.phase === 'draft' && v.yourTurn) || (v.phase === 'wall' && v.toPlace[v.you] !== null));
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export function installDebugApi(): void {
  const next = (level: BotLevel = 'greedy'): Intent | null => {
    const v = latestSnapshot().view;
    return v && mustAct(v) ? chooseIntent(RULES, v, level) : null;
  };
  const auto = async (level: BotLevel = 'greedy'): Promise<Intent | null> => {
    const move = next(level);
    if (!move) return null;
    await sendAndWait(move);
    return move;
  };
  const api: KahliDebug = {
    state: () => latestSnapshot(),
    view: () => latestSnapshot().view,
    legal: () => { const v = latestSnapshot().view; return v ? legalIntents(RULES, v, v.you) : []; },
    send: sendAndWait,
    bot: { next },
    auto,
    async autoPlay(level = 'greedy') {
      let n = 0;
      const local = latestSnapshot().mode !== 'online';
      for (let guard = 0; guard < 800; guard++) {
        if (latestSnapshot().view?.phase === 'done') break;
        if (!mustAct(latestSnapshot().view)) {
          if (!local) break;
          // against a bot the answer comes after its delay
          let waited = 0;
          while (!mustAct(latestSnapshot().view) && latestSnapshot().view?.phase !== 'done' && waited < 15000) { await sleep(30); waited += 30; }
          if (!mustAct(latestSnapshot().view)) break;
        }
        if (await auto(level)) n++; else break;
      }
      return n;
    },
    ui: {
      select: (from, color) => debugHooks.ui.select(from, color),
      target: (to) => debugHooks.ui.target(to),
      confirm: () => debugHooks.ui.confirm(),
      undo: () => debugHooks.ui.undo(),
      open: (what) => debugHooks.ui.open(what),
      hints: (on) => debugHooks.ui.hints(on),
      state: () => debugHooks.ui.state(),
    },
    local: {
      start: async (mode, opts = {}) => { await startLocal(mode, opts); },
      seat: (seat) => { currentSession()?.setSeat?.(seat); },
    },
    tiling: { skip: () => debugHooks.tilingSkip() },
    reveal: { skip: () => debugHooks.revealSkip() },
    net: { cut: (ms) => { currentSession()?.debugCut?.(ms); } },
  };
  (window as unknown as { __kahli: KahliDebug }).__kahli = api;
}
