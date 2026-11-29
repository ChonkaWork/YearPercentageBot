// `window.__swamp` (docs/PLAN.md 8.1), installed only with ?debug.
import { chooseMove } from '../ai/bots';
import { tileOf } from '../content/tiles';
import { gridOf, legalPlacements } from '../engine/land';
import { sightOf } from '../engine/sight';
import type { Snapshot } from '../shared/session';
import { rng } from '../shared/rng';
import type { BotKind, GameView, Intent, Placement, TileId } from '../shared/types';
import { revealDebug } from '../ui/reveal/revealFlow';
import { currentSession, latestSnapshot, startLocal } from './sessionHost';

export interface SwampDebug {
  state(): Snapshot;
  view(): GameView | null;
  send(intent: Intent): Promise<void>;
  legal(tile: TileId): Placement[];
  auto(kind?: BotKind): Promise<Intent | null>;
  autoAll(kind?: BotKind): Promise<number>;
  local: { start(mode: 'bot' | 'hotseat', o?: { bot?: BotKind; seed?: number; botDelayMs?: number }): Promise<void>; seat(seat: 0 | 1): void };
  reveal: { skip(): void; replay(): void; step(): number };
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

const myTurn = (): boolean => { const v = latestSnapshot().view; return !!v && v.phase === 'play' && v.turn === v.seat; };
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export function installDebugApi(): void {
  const legal = (tile: TileId): Placement[] => {
    const v = latestSnapshot().view;
    if (!v) return [];
    return legalPlacements(gridOf(v.lands[v.seat], tileOf), tileOf(tile), v.rules.size);
  };
  const auto = async (kind: BotKind = 'toad'): Promise<Intent | null> => {
    const v = latestSnapshot().view;
    if (!v || !myTurn()) return null;
    const move = chooseMove(kind, sightOf(v, v.seat), rng(v.last?.seq ?? 0));
    await sendAndWait(move);
    return move;
  };
  const api: SwampDebug = {
    state: () => latestSnapshot(),
    view: () => latestSnapshot().view,
    send: sendAndWait,
    legal,
    auto,
    async autoAll(kind = 'toad') {
      let n = 0;
      const snap0 = latestSnapshot();
      const waits = snap0.mode === 'bot' || snap0.mode === 'hotseat';
      for (let guard = 0; guard < 200; guard++) {
        if (latestSnapshot().view?.phase === 'done') break;
        if (!myTurn()) {
          if (!waits) break;
          // against a bot the answer comes after its delay; hotseat flips the seat at once
          let waited = 0;
          while (!myTurn() && latestSnapshot().view?.phase !== 'done' && waited < 15000) { await sleep(30); waited += 30; }
          if (!myTurn()) break;
        }
        if (await auto(kind)) n++; else break;
      }
      return n;
    },
    local: {
      start: async (mode, o) => { await startLocal(mode, o ?? {}); },
      seat: (seat) => { currentSession()?.setSeat?.(seat); },
    },
    reveal: { skip: revealDebug.skip, replay: revealDebug.replay, step: revealDebug.step },
    net: { cut: (ms) => { currentSession()?.debugCut?.(ms); } },
  };
  (window as unknown as { __swamp: SwampDebug }).__swamp = api;
}
