// `window.__museum`, installed only with ?debug (docs/PLAN.md 8.3).
import { chooseIntent, chooseToss } from '../ai/bot.ts';
import { legalIntents } from '../engine/rules.ts';
import type { Scene } from '../engine/testkit.ts';
import type { Snapshot } from '../shared/session.ts';
import type { GameView, Intent, Keeper, Level, NightNo, Seat } from '../shared/types.ts';
import { useApp, type Chosen, type TableSheet } from '../state/store.ts';
import { currentSession, latestSnapshot, startLocal } from './sessionHost.ts';

export type UiSheet = TableSheet | { k: 'help' };

export interface MuseumDebug {
  state(): Snapshot;
  view(): GameView | null;
  /** `legalIntents(view, view.you)`. */
  legal(): Intent[];
  /** Resolves on the next snapshot of this client (state or rejection), 3 s timeout. */
  send(intent: Intent, as?: Seat): Promise<void>;
  /** What the bot would do in my place: ready, start, a move on my turn, a toss on the other's (or null). Never `again`. */
  bot: { next(): Intent | null };
  /** Does `bot.next()` and returns it. A toss is included. */
  auto(): Promise<Intent | null>;
  /** Plays my part by `auto()` without tosses: 'turn' = until my turn is over, 'end' (default) = until the night is, waiting
   *  for the other side. Returns the number of intents. Two phones: call it on both at once. */
  autoPlay(until?: 'turn' | 'end'): Promise<number>;
  /** Local modes: puts a hand-made table (engine/testkit.ts) on the screen. */
  scene(o: Scene): Promise<void>;
  ui: { choose(what: string | null): void; open(sheet: UiSheet): void; hints(on: boolean): void; motion(on: boolean): void; state(): unknown };
  local: { start(mode: 'bot' | 'hotseat', o?: { seed?: number; night?: NightNo; level?: Level; who?: [Keeper, Keeper]; open?: boolean }): Promise<void> };
  play: { skip(): void };
  net: { cut(ms: number): void };
}

/**
 * What the table may replace (`Object.assign(debugHooks.ui, {...})` from a module the app always imports). The defaults only
 * write the store. `choose` takes «card-<u>», «store-<slot>» or null.
 */
export const debugHooks: { ui: Pick<MuseumDebug['ui'], 'choose' | 'open' | 'state'>; playSkip: () => void } = {
  ui: {
    choose: (what) => {
      const m = /^(card|store)-(\d+)$/.exec(what ?? '');
      const chosen: Chosen = !m ? null : m[1] === 'card' ? { k: 'card', u: Number(m[2]), pick: null } : { k: 'store', slot: Number(m[2]) };
      useApp.getState().setChosen(chosen);
    },
    open: (sheet) => {
      const help = sheet?.k === 'help';
      useApp.getState().openHelp(help);
      useApp.getState().setSheet(!sheet || sheet.k === 'help' ? null : sheet);
    },
    state: () => { const s = useApp.getState(); return { chosen: s.chosen, sheet: s.sheet, tip: s.tip, warned: s.warned, queue: s.queue.length, help: s.help, helpTab: s.helpTab, seenResult: s.seenResult }; },
  },
  playSkip: () => {},
};

const SETTLE_MS = 3000;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

// The hub lets a phone send 40 frames at once and 20 a second; a script is faster than that, so it paces itself.
let allowance = 30;
let refilled = 0;
async function pace(): Promise<void> {
  for (;;) {
    const t = performance.now();
    allowance = Math.min(30, allowance + ((t - refilled) / 1000) * 16);
    refilled = t;
    if (allowance >= 1) break;
    await sleep(40);
  }
  allowance -= 1;
}

/** Sends an intent and resolves on the next snapshot of this client (state or rejection), or after 3 s. */
async function sendAndWait(intent: Intent, as?: Seat): Promise<void> {
  const s = currentSession();
  if (!s) return;
  if (s.get().mode === 'online') await pace();
  await new Promise<void>((resolve) => {
    let done = false;
    let unsub: () => void = () => {};
    const finish = (): void => { if (done) return; done = true; clearTimeout(t); unsub(); resolve(); };
    const t = setTimeout(finish, SETTLE_MS);
    unsub = s.subscribe(finish);
    s.send(intent, as);
  });
}

function next(): Intent | null {
  const v = latestSnapshot().view;
  if (!v || v.phase === 'won' || v.phase === 'lost') return null;
  if (v.phase !== 'play') return v.setup.ready[v.you] ? null : chooseIntent(v);
  return v.yourTurn ? chooseIntent(v) : chooseToss(v);
}

async function auto(): Promise<Intent | null> {
  const move = next();
  if (move) await sendAndWait(move);
  return move;
}

/** How long `autoPlay` waits for the other side before it gives up. */
const IDLE_MS = 30_000;

async function autoPlay(until: 'turn' | 'end' = 'end'): Promise<number> {
  let n = 0;
  let waited = 0;
  let turnNo: number | null = null;
  while (waited < IDLE_MS && n < 2000) {
    const v = latestSnapshot().view;
    if (!v || v.phase === 'won' || v.phase === 'lost') break;
    if (until === 'turn' && turnNo !== null && v.turnNo !== turnNo) break;
    const move = next();
    if (move && move.t !== 'toss' && latestSnapshot().link !== 'reconnecting') {
      if (until === 'turn' && v.phase === 'play') turnNo = v.turnNo;
      await sendAndWait(move);
      n += 1;
      waited = 0;
    } else {
      if (until === 'turn' && v.phase === 'play' && !v.yourTurn) break;
      debugHooks.playSkip();               // a local partner waits for the playback
      await sleep(30);
      waited += 30;
    }
  }
  debugHooks.playSkip();                   // the last turn is still being shown, and a lost night waits for a tap
  return n;
}

export function installDebugApi(): void {
  const api: MuseumDebug = {
    state: () => latestSnapshot(),
    view: () => latestSnapshot().view,
    legal: () => { const v = latestSnapshot().view; return v ? legalIntents(v, v.you) : []; },
    send: sendAndWait,
    bot: { next },
    auto,
    autoPlay,
    async scene(o) {
      const { scene } = await import('../engine/testkit.ts');
      const s = currentSession();
      if (!s?.load) throw new Error('scene() needs a local game: __museum.local.start(...)');
      s.load(scene(o));
    },
    ui: {
      choose: (what) => debugHooks.ui.choose(what),
      open: (sheet) => debugHooks.ui.open(sheet),
      hints: (on) => { useApp.setState({ hintsForced: on }); },
      motion: (on) => { useApp.setState({ motion: on }); },
      state: () => debugHooks.ui.state(),
    },
    local: { start: async (mode, o = {}) => { await startLocal(mode, o); } },
    play: { skip: () => debugHooks.playSkip() },
    net: { cut: (ms) => { currentSession()?.debugCut?.(ms); } },
  };
  (window as unknown as { __museum: MuseumDebug }).__museum = api;
}
