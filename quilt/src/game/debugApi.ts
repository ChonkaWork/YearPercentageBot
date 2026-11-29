// `window.__quilt` (docs/PLAN.md 8.2), installed only with ?debug.
import { chooseIntent } from '../ai/bot';
import { CONTENT } from '../engine/engine';
import type { Snapshot } from '../shared/session';
import type { BotLevel, GameState, GameView, Intent } from '../shared/types';
import { useApp } from '../state/store';
import { clampSpot } from '../engine/geometry';
import { pickCard, flip, rotate, setPlacing } from './actions';
import { isLegal } from './placing';
import { revealControl } from './revealControl';
import { currentSession, latestSnapshot, startLocal } from './sessionHost';

export interface QuiltDebug {
  state(): Snapshot;
  view(): GameView | null;
  send(intent: Intent): Promise<void>;
  auto(level?: BotLevel): Promise<Intent | null>;
  autoPlay(level?: BotLevel): Promise<number>;
  place: { pick(piece: string): void; move(x: number, y: number): void; rotate(): void; flip(): void; state(): unknown };
  local: { start(mode: 'bot' | 'hotseat', level?: BotLevel, seed?: number): Promise<void>; seat(seat: 0 | 1): void };
  reveal: { skip(): void };
  net: { cut(ms: number): void };
}

/** The view carries everything the bot needs; this is a field copy back into a state. */
export function stateFromView(v: GameView): GameState {
  return {
    v: 1, seed: 0, game: v.game, phase: v.phase, circle: [...v.circle],
    players: v.players.map((p) => ({
      pos: p.pos, thread: p.thread, spiders: p.spiders, rows: [...p.rows], placed: p.placed.map((x) => ({ ...x })),
      passes: p.passes, latky: p.latky, arrivedSeq: p.arrivedSeq,
    })) as GameState['players'],
    first: v.first, turn: v.turn, pending: v.pending, latky: [...v.latky], cat: v.cat, last: v.last ? { ...v.last } : null,
    seq: v.last?.seq ?? 0, again: [...v.again] as [boolean, boolean], startedAt: 0, finishedAt: null,
  };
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
    const move = chooseIntent(CONTENT, stateFromView(v), v.you, level);
    await sendAndWait(move);
    return move;
  };
  const api: QuiltDebug = {
    state: () => latestSnapshot(),
    view: () => latestSnapshot().view,
    send: sendAndWait,
    auto,
    async autoPlay(level = 'greedy') {
      let n = 0;
      const local = latestSnapshot().mode !== 'online';
      for (let guard = 0; guard < 300; guard++) {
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
    place: {
      pick: (piece) => { pickCard(piece); },
      move: (x, y) => {
        const p = useApp.getState().placing;
        const v = latestSnapshot().view;
        if (!p || !v) return;
        if (p.kind === 'latka') { setPlacing({ kind: 'latka', x, y }); return; }
        const c = clampSpot(p.spot.o, x, y, CONTENT.rules.grid);
        const spot = { o: p.spot.o, x: c.x, y: c.y };
        setPlacing({ ...p, spot, legal: isLegal(v.players[v.you].rows, spot) });
      },
      rotate, flip,
      state: () => {
        const p = useApp.getState().placing;
        if (!p) return null;
        if (p.kind === 'latka') return { kind: 'latka', x: p.x, y: p.y };
        return { kind: 'piece', piece: p.piece, x: p.spot.x, y: p.spot.y, rot: p.spot.o.rot, flip: p.spot.o.flip, w: p.spot.o.w, h: p.spot.o.h, legal: p.legal };
      },
    },
    local: {
      start: async (mode, level, seed) => { await startLocal(mode, { level, seed }); },
      seat: (seat) => { currentSession()?.setSeat?.(seat); },
    },
    reveal: { skip: () => revealControl.skip() },
    net: { cut: (ms) => { currentSession()?.debugCut?.(ms); } },
  };
  (window as unknown as { __quilt: QuiltDebug }).__quilt = api;
}
