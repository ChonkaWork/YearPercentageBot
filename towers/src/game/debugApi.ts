// `window.__towers` (docs/PLAN.md 9.2), installed only with ?debug.
import { chooseIntent } from '../ai/bot.ts';
import type { Composer } from './composer.ts';
import { optionsOf } from './composer.ts';
import { stateFromView } from '../engine/stateFromView.ts';
import type { CameraState, SceneStats } from '../scene/api.ts';
import type { Snapshot } from '../shared/session.ts';
import type { BotLevel, Cell, GameState, GameView, Intent, Seat } from '../shared/types.ts';
import type { TurnOptions } from '../engine/engine.ts';
import { useApp } from '../state/store.ts';
import { confirmTurn, currentSession, latestSnapshot, loadLocalState, startLocal } from './sessionHost.ts';

export { stateFromView };

export interface TowersDebug {
  state(): Snapshot;
  view(): GameView | null;
  /** Resolves on the next snapshot of this client (state or rejection), 3 s timeout. */
  send(intent: Intent): Promise<void>;
  /** If it is my turn: plays one bot intent for my seat (default 'greedy') and returns it. */
  auto(level?: BotLevel): Promise<Intent | null>;
  /** Repeats auto() while it is my turn or the game is local, until 'done'; returns the number of intents. */
  autoPlay(level?: BotLevel): Promise<number>;
  turn: {
    state(): Composer | null; options(): TurnOptions;
    tap(cell: Cell): void; undo(): void; charm(on: boolean): void; confirm(): void;
  };
  scene: {
    kind(): '3d' | 'flat' | null; busy(): boolean;
    cellPoint(cell: Cell): { x: number; y: number } | null;
    pick(x: number, y: number): { cell: Cell; exact: boolean } | null;
    camera(): CameraState | null; setCamera(c: Partial<CameraState>): void; resetView(): void;
    stats(): SceneStats | null;
  };
  local: {
    start(mode: 'bot' | 'hotseat', o?: { level?: BotLevel; seed?: number; powers?: boolean; first?: Seat }): Promise<void>;
    /** Replaces the local game's state (tests build positions with it). */
    load(state: GameState): Promise<void>;
    seat(seat: Seat): void;
  };
  net: { cut(ms: number): void };
}

const SETTLE_MS = 3000;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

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

const myTurn = (): boolean => { const v = latestSnapshot().view; return !!v && v.phase !== 'done' && v.yourTurn; };
const handle = () => useApp.getState().boardHandle;

export function installDebugApi(): void {
  const auto = async (level: BotLevel = 'greedy'): Promise<Intent | null> => {
    const v = latestSnapshot().view;
    if (!v || !myTurn()) return null;
    const move = chooseIntent(stateFromView(v), v.you, level);
    await sendAndWait(move);
    return move;
  };
  const api: TowersDebug = {
    state: () => latestSnapshot(),
    view: () => latestSnapshot().view,
    send: sendAndWait,
    auto,
    async autoPlay(level = 'greedy') {
      let n = 0;
      const local = latestSnapshot().mode !== 'online';
      for (let guard = 0; guard < 800; guard++) {
        if (latestSnapshot().view?.phase === 'done') break;
        if (!myTurn()) {
          if (!local) break;
          // against a bot the answer comes after its pause
          let waited = 0;
          while (!myTurn() && latestSnapshot().view?.phase !== 'done' && waited < 15000) { await sleep(30); waited += 30; }
          if (!myTurn()) break;
        }
        if (await auto(level)) n++; else break;
      }
      return n;
    },
    turn: {
      state: () => useApp.getState().composer,
      options: () => { const c = useApp.getState().composer; return c ? optionsOf(c) : { next: [], canEnd: false, wins: false }; },
      tap: (cell) => useApp.getState().dispatch({ e: 'tap', cell }),
      undo: () => useApp.getState().dispatch({ e: 'undo' }),
      charm: (on) => useApp.getState().dispatch({ e: 'charm', on }),
      confirm: () => { confirmTurn(); },
    },
    scene: {
      kind: () => handle()?.kind ?? null,
      busy: () => useApp.getState().boardBusy,
      cellPoint: (cell) => handle()?.cellPoint(cell) ?? null,
      pick: (x, y) => handle()?.pick(x, y) ?? null,
      camera: () => handle()?.camera() ?? null,
      setCamera: (c) => handle()?.setCamera(c),
      resetView: () => handle()?.resetView(),
      stats: () => handle()?.stats() ?? null,
    },
    local: {
      start: async (mode, o = {}) => { await startLocal(mode, o); },
      load: async (state) => { loadLocalState(state); await sleep(0); },
      seat: (seat) => { currentSession()?.setSeat?.(seat); },
    },
    net: { cut: (ms) => { currentSession()?.debugCut?.(ms); } },
  };
  (window as unknown as { __towers: TowersDebug }).__towers = api;
}
