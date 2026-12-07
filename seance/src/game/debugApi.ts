// `window.__seance` (docs/PLAN.md 7.3), installed only with ?debug.
import { chooseDream } from '../ai/ghostBot';
import { choosePick, READERS } from '../ai/mediumBot';
import { rng } from '../shared/rng';
import type { Intent, GameView, Seat } from '../shared/types';
import { debugHooks, type SeanceDebug } from './debugHooks';
import { currentSession, latestSnapshot, startLocal } from './sessionHost';

export type { ComposeChoice, SeanceDebug, ZoomTarget } from './debugHooks';
export { debugHooks } from './debugHooks';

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
      start: async (mode, level, seed, deck) => { await startLocal(mode, { level, seed, deck }); },
      seat: (seat) => { currentSession()?.setSeat?.(seat); },
    },
    reveal: { skip: () => debugHooks.revealSkip() },
    net: { cut: (ms) => { currentSession()?.debugCut?.(ms); } },
  };
  (window as unknown as { __seance: SeanceDebug }).__seance = api;
}
