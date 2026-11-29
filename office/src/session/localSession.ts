// Solo play (docs/PLAN.md 9): the engine runs in the browser, seat 0 is the human, seat 1 a bot.
import { botStep, type BotLevel } from '../ai/bots';
import { UI } from '../content/uk';
import { applyIntent, newGame } from '../engine/engine';
import { viewFor } from '../engine/view';
import { BOT_READY_MS, BRANCHES, STORAGE } from '../shared/constants';
import type { Session, Snapshot } from '../shared/session';
import type { GameState, Intent } from '../shared/types';

export interface SavedLocal { v: 1; level: BotLevel; state: GameState }
export interface LocalOptions {
  level?: BotLevel;                                  // default 'intern'; a resumed game keeps its own level
  seed?: number;                                     // default: random
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;   // default: localStorage when there is one
  readyMs?: number;                                  // BOT_READY_MS by default; 0 = the bot is ready as soon as it has hired
  setTimeout?: (fn: () => void, ms: number) => unknown;
  clearTimeout?: (handle: unknown) => void;
}

const LEVEL_NAME: Record<BotLevel, string> = { intern: UI.botIntern, assistant: UI.botAssistant, manager: UI.botManager };
export const botName = (level: BotLevel): string => LEVEL_NAME[level];

function defaultStorage(): LocalOptions['storage'] {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

/** The saved solo game, or null when there is none or it cannot be used. */
export function readSavedLocal(storage: LocalOptions['storage'] = defaultStorage()): SavedLocal | null {
  try {
    const raw = storage?.getItem(STORAGE.local);
    if (!raw) return null;
    const d = JSON.parse(raw) as SavedLocal;
    if (d?.v !== 1 || !d.state || d.state.v !== 1 || !['intern', 'assistant', 'manager'].includes(d.level)) return null;
    viewFor(d.state, 0);                             // throws on a card id this build does not know or a broken shape
    for (const p of d.state.players) for (const u of p.board) if (typeof u.id !== 'string') return null;
    return d;
  } catch { return null; }
}

export function createLocalSession(opts: LocalOptions = {}): Session {
  const storage = opts.storage === undefined ? defaultStorage() : opts.storage;
  const readyMs = opts.readyMs ?? BOT_READY_MS;
  const setT = opts.setTimeout ?? ((fn, ms) => globalThis.setTimeout(fn, ms));
  const clearT = opts.clearTimeout ?? ((h) => globalThis.clearTimeout(h as ReturnType<typeof setTimeout>));
  const listeners = new Set<(s: Snapshot) => void>();

  let level: BotLevel = opts.level ?? 'intern';
  let state: GameState | null = null;
  let name = '';
  let lastError: string | null = null;
  let timer: { handle: unknown; round: number } | null = null;
  let snap: Snapshot = { status: 'idle', link: 'local', code: null, seat: 0, names: [null, null], connected: [false, false], rooms: [], view: null, lastError: null };

  const build = (): Snapshot => ({
    status: state ? 'game' : 'idle', link: 'local', code: null, seat: 0,
    names: state ? [name, botName(level)] : [null, null], connected: state ? [true, true] : [false, false],
    rooms: [], view: state ? viewFor(state, 0) : null, lastError,
  });
  const publish = (): void => { snap = build(); for (const fn of [...listeners]) fn(snap); };
  const save = (): void => {
    try { if (state) storage?.setItem(STORAGE.local, JSON.stringify({ v: 1, level, state } satisfies SavedLocal)); } catch { /* private mode: the game just is not resumable */ }
  };
  const forget = (): void => { try { storage?.removeItem(STORAGE.local); } catch { /* nothing to do */ } };
  const stopTimer = (): void => { if (timer) { clearT(timer.handle); timer = null; } };

  /** Applies a bot intent. Returns false when the engine refused it (it never should). */
  function bot(it: Intent): boolean {
    const out = applyIntent(state!, 1, it);
    if (!out.ok) return false;
    state = out.state;
    return true;
  }

  /** Lets the bot do everything it wants right now: setup, hiring, watching, ready, again. */
  function settle(): void {
    for (let guard = 0; guard < 600 && state; guard++) {
      const s = state;
      const p = s.players[1];
      if (s.phase === 'setup' && s.start[1]) return;
      if (s.phase === 'done' && s.again[1] && p.seen) return;
      const it = botStep(viewFor(s, 1), level);
      if (it.t === 'ready') {
        if (p.ready) return;
        const humanReady = s.players[0].ready;
        if (humanReady || readyMs <= 0) { if (!bot(it)) return; stopTimer(); continue; }
        if (!timer || timer.round !== s.round) {
          stopTimer();
          const round = s.round;
          const handle = setT(() => {
            timer = null;
            if (!state || state.phase !== 'recruit' || state.round !== round || state.players[1].ready) return;
            if (bot({ t: 'ready', on: true })) { settle(); save(); publish(); }
          }, readyMs);
          timer = { handle, round };
        }
        return;
      }
      if (!bot(it)) return;
    }
  }

  function begin(): void {
    const saved = readSavedLocal(storage);
    if (saved) { state = saved.state; level = saved.level; }
    else state = newGame(opts.seed ?? Math.floor(Math.random() * 0x7fffffff));
    lastError = null;
    settle();
    save();
    publish();
  }

  return {
    get: () => snap,
    subscribe(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    create(n) { stopTimer(); name = n; begin(); },
    join() { lastError = 'no_room'; publish(); },
    send(intent) {
      if (!state) return;
      // the human wants the branch the bot sits on: the bot moves over
      if (intent.t === 'branch' && state.phase === 'setup' && state.players[1].branch === intent.id) {
        const free = BRANCHES.find((b) => b !== intent.id && b !== state!.players[0].branch);
        if (free) bot({ t: 'branch', id: free });
      }
      const out = applyIntent(state, 0, intent);
      if (!out.ok) { lastError = out.error; publish(); return; }
      state = out.state;
      lastError = null;
      settle();
      save();
      publish();
    },
    leave() {
      stopTimer();
      if (state?.phase === 'done') forget();
      state = null;
      lastError = null;
      publish();
    },
    dispose() { stopTimer(); listeners.clear(); },
  };
}
