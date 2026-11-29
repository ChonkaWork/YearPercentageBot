// `window.__office` (docs/PLAN.md 8.1), installed only with ?debug. It works through the session, so it can do nothing a phone cannot.
import type { BotLevel } from '../ai/bots';
import type { Snapshot } from '../shared/session';
import type { GameView, Intent } from '../shared/types';
import { UI } from '../content/uk';
import { loadName, saveSpeed } from '../state/profile';
import { battleRegistry } from './battlePlayer';
import { currentSession, latestSnapshot, startSolo } from './sessionHost';

export interface OfficeDebug {
  state(): Snapshot;
  view(): GameView | null;
  send(intent: Intent): Promise<void>;
  solo: { start(level: BotLevel, seed?: number): Promise<void> };
  bot: { next(level?: BotLevel): Promise<Intent>; step(level?: BotLevel): Promise<Intent>; turn(level?: BotLevel): Promise<void> };
  battle: { skip(): void; speed(n: 1 | 2 | 4): void; beat(): number; beats(): number };
  play(rounds?: number): Promise<void>;
  net: { cut(ms: number): void };
  fixture(name: string): void;
}

const SETTLE_MS = 3000;
const PACE_MS = 30;                         // the hub allows a burst of 40, then 20 messages a second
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

async function waitFor(pred: () => boolean, ms: number): Promise<boolean> {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (pred()) return true; await sleep(30); }
  return pred();
}

export function installDebugApi(): void {
  /** The intent the bot would send now, without sending it. */
  const next = async (level: BotLevel = 'manager'): Promise<Intent> => {
    const v = latestSnapshot().view;
    if (!v) throw new Error('no game');
    const { botStep } = await import('../ai/bots');
    return botStep(v, level);
  };
  const step = async (level: BotLevel = 'manager'): Promise<Intent> => {
    const intent = await next(level);
    await sendAndWait(intent);
    return intent;
  };
  const turn = async (level: BotLevel = 'manager'): Promise<void> => {
    for (let i = 0; i < 200; i++) {
      const v = latestSnapshot().view;
      if (!v || v.phase !== 'recruit' || v.me.ready) return;
      await step(level);
      await sleep(PACE_MS);
    }
  };
  const api: OfficeDebug = {
    state: () => latestSnapshot(),
    view: () => latestSnapshot().view,
    send: sendAndWait,
    solo: { start: async (level, seed) => { await startSolo(level, loadName() || UI.nameDefault, { seed }); } },
    bot: { next, step, turn },
    battle: {
      skip: () => { battleRegistry.player?.skip(); },
      speed: (n) => { battleRegistry.player?.setSpeed(n); saveSpeed(n); },
      beat: () => battleRegistry.player?.get().beat ?? -1,
      beats: () => battleRegistry.beats,
    },
    async play(rounds = Infinity) {
      let played = 0;
      for (let guard = 0; guard < 4000; guard++) {
        const v = latestSnapshot().view;
        if (!v) return;
        if (v.battle) {
          await waitFor(() => battleRegistry.beats > 0, 1500);
          battleRegistry.player?.skip();
          await sendAndWait({ t: 'seen' });
          continue;
        }
        if (v.phase === 'done' || v.phase === 'setup' || played >= rounds) return;
        const r = v.round;
        await turn();
        await waitFor(() => { const w = latestSnapshot().view; return !!w && (w.battle !== null || w.round !== r || w.phase === 'done'); }, 60000);
        played++;
      }
    },
    net: { cut: (ms) => { currentSession()?.debugCut?.(ms); } },
    fixture: (name) => { void import('../ui/fixtures').then((m) => m.swapFixture(name)); },
  };
  (window as unknown as { __office: OfficeDebug }).__office = api;
}
