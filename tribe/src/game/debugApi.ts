// `window.__tribe`, installed only with ?debug.
import { chooseIntent } from '../ai/bot';
import { RULES } from '../content/cards';
import { legalIntents } from '../engine/engine';
import type { Snapshot } from '../shared/session';
import type { BotLevel, GameView, Intent, Role, TaskId } from '../shared/types';
import { useApp } from '../state/store';
import { currentSession, latestSnapshot, startLocal } from './sessionHost';

export type UiSheet = 'opp' | 'home' | 'job' | 'craft' | 'log' | 'score' | 'howto' | null;

export interface TribeDebug {
  state(): Snapshot;
  view(): GameView | null;
  /** `legalIntents(RULES, view, view.you)`; [] when it is not my turn. */
  legal(): Intent[];
  /** Resolves on the next snapshot of this client (state or rejection), 3 s timeout. */
  send(intent: Intent): Promise<void>;
  bot: { next(level?: BotLevel): Intent | null };
  /** On my turn: one bot move for my seat (default 'greedy'), which may be the extra look; returns it, else null. */
  auto(level?: BotLevel): Promise<Intent | null>;
  /** Repeats auto() while it is my turn (a local game: also waits for the bot) until 'done'; returns the number of intents. */
  autoPlay(level?: BotLevel): Promise<number>;
  ui: {
    call(role: Role): void; lure(role: Role): void; task(id: TaskId | null): void; confirm(): void; undo(): void;
    open(what: UiSheet): void;
    hints(on: boolean): void;
    motion(on: boolean): void;
    state(): unknown;
  };
  local: { start(mode: 'bot' | 'hotseat', opts?: { level?: BotLevel; seed?: number }): Promise<void>; seat(seat: 0 | 1): void };
  play: { skip(): void };
  reveal: { skip(): void };
  net: { cut(ms: number): void };
}

/**
 * Hooks the workstreams fill in; step 0 leaves harmless stubs. Fill yours from a module that the app always imports
 * (`GameScreen`, `Playback`, `Tip`, `ResultScreen`, ...), with `Object.assign(debugHooks.ui, { ... })`.
 *   WS-A: ui.call, ui.lure, ui.task, ui.confirm, ui.undo, ui.open (the game's sheets), ui.state, playSkip
 *   WS-B: revealSkip (ui.hints already sets `hintsForced` in the store; override only if that is not enough)
 * `ui.motion` and the how-to sheet of `ui.open` need no hook.
 */
export const debugHooks: { ui: Omit<TribeDebug['ui'], 'motion'>; playSkip: () => void; revealSkip: () => void } = {
  ui: {
    call: () => {}, lure: () => {}, task: () => {}, confirm: () => {}, undo: () => {}, open: () => {}, state: () => null,
    hints: (on) => { useApp.setState({ hintsForced: on }); },
  },
  playSkip: () => {},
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

const mustAct = (v: GameView | null): boolean => !!v && v.phase === 'play' && v.yourTurn;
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
  const api: TribeDebug = {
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
      call: (role) => debugHooks.ui.call(role),
      lure: (role) => debugHooks.ui.lure(role),
      task: (id) => debugHooks.ui.task(id),
      confirm: () => debugHooks.ui.confirm(),
      undo: () => debugHooks.ui.undo(),
      open: (what) => {
        useApp.getState().openShellSheet(what === 'howto' ? 'howto' : null);
        debugHooks.ui.open(what === 'howto' ? null : what);
      },
      hints: (on) => debugHooks.ui.hints(on),
      motion: (on) => { useApp.setState({ motion: on }); },
      state: () => debugHooks.ui.state(),
    },
    local: {
      start: async (mode, opts = {}) => { await startLocal(mode, opts); },
      seat: (seat) => { currentSession()?.setSeat?.(seat); },
    },
    play: { skip: () => debugHooks.playSkip() },
    reveal: { skip: () => debugHooks.revealSkip() },
    net: { cut: (ms) => { currentSession()?.debugCut?.(ms); } },
  };
  (window as unknown as { __tribe: TribeDebug }).__tribe = api;
}
