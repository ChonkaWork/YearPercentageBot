// `window.__seance` (docs/PLAN.md 7.3), installed only with ?debug.
import { chooseDream } from '../ai/ghostBot';
import { choosePick, READERS } from '../ai/mediumBot';
import type { Snapshot } from '../shared/session';
import { rng } from '../shared/rng';
import type { BotLevel, GameView, Intent, MannerId, MotifId, PaletteId, Seat } from '../shared/types';
import { currentSession, latestSnapshot, startLocal } from './sessionHost';

export type ComposeChoice = Partial<{ motif: MotifId; palette: PaletteId; manner: MannerId }>;
export type ZoomTarget = { memory: number } | { dream: number } | null;

export interface SeanceDebug {
  state(): Snapshot;
  view(): GameView | null;
  /** Resolves on the next snapshot of this client (state or rejection), 3 s timeout. */
  send(intent: Intent): Promise<void>;
  /** If it is my turn: the ghost sends chooseDream(view, 'kind'), the medium picks choosePick(view, READERS.sharp); returns it. */
  auto(): Promise<Intent | null>;
  /** Repeats auto() while it is my turn or the game is local, until 'done'; returns the number of intents. Hot seat: switches the seat itself. It does not vote `again`. */
  autoPlay(): Promise<number>;
  /** view.rounds[view.round].target: a number for the ghost, null for the medium. */
  target(): number | null;
  ui: { compose(c: ComposeChoice): void; select(card: number | null): void; zoom(what: ZoomTarget): void; state(): unknown };
  local: { start(mode: 'solo' | 'hotseat', level?: BotLevel, seed?: number): Promise<void>; seat(seat: Seat): void };
  reveal: { skip(): void };
  net: { cut(ms: number): void };
}

/**
 * Hooks the other workstreams fill in; step 0 leaves harmless stubs.
 * WS-A (src/ui/game) sets `ui` and `revealSkip` from its module (a side effect of importing GameScreen is enough);
 * WS-B hooks the finale into `revealSkip` as well (call the previous one, then yours).
 */
export const debugHooks: { ui: SeanceDebug['ui']; revealSkip: () => void } = {
  ui: { compose: () => {}, select: () => {}, zoom: () => {}, state: () => null },
  revealSkip: () => {},
};

const SETTLE_MS = 3000;
const WAIT_MS = 20000;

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
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** The move for the seat of the view (null when it is not its turn). Pure: the same view gives the same move. */
export function autoMove(v: GameView): Intent | null {
  if (v.phase === 'done' || !v.yourTurn) return null;
  const rnd = rng(v.seq + 1);
  return v.role === 'ghost' ? chooseDream(v, 'kind', rnd) : choosePick(v, READERS.sharp, rnd);
}

export function installDebugApi(): void {
  const auto = async (): Promise<Intent | null> => {
    const v = latestSnapshot().view;
    if (!v) return null;
    const move = autoMove(v);
    if (!move) return null;
    await sendAndWait(move);
    return move;
  };
  const api: SeanceDebug = {
    state: () => latestSnapshot(),
    view: () => latestSnapshot().view,
    send: sendAndWait,
    auto,
    target: () => { const v = latestSnapshot().view; return v ? (v.rounds[v.round]?.target ?? null) : null; },
    async autoPlay() {
      let n = 0;
      for (let guard = 0; guard < 600; guard++) {
        const snap = latestSnapshot();
        if (!snap.view || snap.view.phase === 'done') break;
        if (snap.mode === 'hotseat') {
          // one phone, two people: the seat that has to act takes the phone
          const v = snap.view;
          const actor: Seat = v.phase === 'dream' ? v.ghost : ((1 - v.ghost) as Seat);
          if (snap.seat !== actor) currentSession()?.setSeat?.(actor);
        } else if (!myTurn()) {
          // the answer of the bot (solo) or of the other phone (online) comes later
          let waited = 0;
          while (!myTurn() && latestSnapshot().view?.phase !== 'done' && waited < WAIT_MS) { await sleep(30); waited += 30; }
          if (!myTurn()) break;
        }
        if (await auto()) n++; else break;
      }
      return n;
    },
    ui: {
      compose: (c) => debugHooks.ui.compose(c),
      select: (card) => debugHooks.ui.select(card),
      zoom: (what) => debugHooks.ui.zoom(what),
      state: () => debugHooks.ui.state(),
    },
    local: {
      start: async (mode, level, seed) => { await startLocal(mode, { level, seed }); },
      seat: (seat) => { currentSession()?.setSeat?.(seat); },
    },
    reveal: { skip: () => debugHooks.revealSkip() },
    net: { cut: (ms) => { currentSession()?.debugCut?.(ms); } },
  };
  (window as unknown as { __seance: SeanceDebug }).__seance = api;
}
