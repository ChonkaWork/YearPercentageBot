// Solo session of «Нічний рейс»: the night engine plus a bot in seat 1. The UI talks to `Session2` only.
import { botRound2, DEFAULT_WEIGHTS2, SIM_NOISE, withNoise } from '../ai2';
import type { BotLevel2 } from '../ai2';
import { applyIntent2, decodeGame2, encodeGame2, newGame2, redactFor2 } from '../engine2';
import { NIGHT_RULES_REV } from '../shared/constants2';
import { hash32 } from '../shared/rng';
import type { Session2, Session2Snapshot, StorageLike, TimerLike } from '../shared/session';
import type { Seat } from '../shared/types';
import type { Expansions, Game2State, Intent2, IntentError2 } from '../shared/types2';
import { parseSlot, SAVE_VERSION } from '../state/persistence';

export const BOT_NAME2 = 'Бот Добрик';
export const BOT_DELAY_MIN_MS2 = 500;
export const BOT_DELAY_MAX_MS2 = 900;
const HUMAN: Seat = 0;
const BOT: Seat = 1;
const BOT_WEIGHTS = withNoise(DEFAULT_WEIGHTS2, SIM_NOISE);

export interface LocalSession2Options {
  seed: number;
  name: string;
  botLevel: 'greedy' | 'strong';
  storage: StorageLike;
  resume?: boolean;
  fast?: boolean;
  timers?: TimerLike;
  /** Expansions of a new game (a resumed game keeps its own). Default both off. */
  expansions?: Expansions;
  /** Save slot (`?slot=`), default none. */
  slot?: string | null;
}

/** `rev` is the revision of the night rules of the build that saved it: a save without it (or with another one) is not resumable. */
interface Saved { rev: number; game: string; gameIndex: number; seed: number; level: 'greedy' | 'strong'; name: string }

const defaultTimers: TimerLike = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

function validSaved(x: unknown): Saved | null {
  if (typeof x !== 'object' || x === null) return null;
  const s = x as Record<string, unknown>;
  if (s.rev !== NIGHT_RULES_REV) return null;
  if (typeof s.game !== 'string' || typeof s.gameIndex !== 'number' || !Number.isInteger(s.gameIndex) || s.gameIndex < 0) return null;
  if (typeof s.seed !== 'number' || (s.level !== 'greedy' && s.level !== 'strong') || typeof s.name !== 'string') return null;
  return { rev: NIGHT_RULES_REV, game: s.game, gameIndex: s.gameIndex, seed: s.seed, level: s.level, name: s.name };
}

/** Bot is seat 1 «Бот Добрик»; the snapshot game is `redactFor2(game, 0)` and `rules: 'night'`. Saves under `chuh.solo2`. */
export function createLocalSession2(o: LocalSession2Options): Session2 & { setFast(on: boolean): void } {
  const timers = o.timers ?? defaultTimers;
  const slot = parseSlot(o.slot ?? null);
  const key = slot ? `chuh.solo2.${slot}` : 'chuh.solo2';
  const level: BotLevel2 = o.botLevel;
  let fast = o.fast === true;
  let disposed = false;
  let seed = o.seed;
  let gameIndex = 0;
  let name = o.name;
  let game: Game2State | null = null;
  let expansions: Expansions = { rivers: o.expansions?.rivers === true, lakes: o.expansions?.lakes === true };
  let status: Session2Snapshot['status'] = 'idle';
  let lastError: IntentError2 | null = null;
  let timer: unknown = null;
  let queue: Intent2[] = [];
  let planned = '';           // round key the queue belongs to
  let failures = 0;
  const listeners = new Set<(s: Session2Snapshot) => void>();

  const seedFor = (index: number): number => (index === 0 ? seed : hash32(seed, index));

  const snapshot = (): Session2Snapshot => ({
    status, mode: 'solo', link: 'local', code: null, seat: HUMAN,
    names: [name, BOT_NAME2], connected: [true, true],
    game: game ? redactFor2(game, HUMAN) : null,
    rematch: [false, false], openRooms: [], lastError, mapMode: 'same', rules: 'night',
  });
  const notify = (): void => {
    if (disposed) return;
    const s = snapshot();
    for (const fn of Array.from(listeners)) fn(s);
  };
  const save = (): void => {
    if (!game) return;
    const data: Saved = { rev: NIGHT_RULES_REV, game: encodeGame2(game), gameIndex, seed, level: o.botLevel, name };
    try { o.storage.setItem(key, JSON.stringify({ saveVersion: SAVE_VERSION, savedAt: Date.now(), data })); } catch { /* storage full or blocked */ }
  };
  const load = (): Saved | null => {
    try {
      const raw = o.storage.getItem(key);
      if (!raw) return null;
      const env: unknown = JSON.parse(raw);
      if (typeof env !== 'object' || env === null || (env as { saveVersion?: unknown }).saveVersion !== SAVE_VERSION) return null;
      return validSaved((env as { data?: unknown }).data);
    } catch { return null; }
  };
  const stopBot = (): void => {
    if (timer !== null) timers.clear(timer);
    timer = null;
    queue = [];
    planned = '';
  };

  const botHasWork = (g: Game2State): boolean => (g.phase === 'place' ? !g.players[BOT].done : g.phase === 'sealed' ? !g.players[BOT].ready : false);
  const roundKey = (g: Game2State): string => `${g.round}:${g.phase}`;
  /** Bot intents come one at a time, 500-900 ms apart; `ready` in `sealed` at once; no delay when fast. */
  const delayFor = (g: Game2State): number => {
    if (fast || g.phase === 'sealed') return 0;
    return BOT_DELAY_MIN_MS2 + (hash32(g.seed, g.round, g.players[BOT].pending.length, queue.length) % (BOT_DELAY_MAX_MS2 - BOT_DELAY_MIN_MS2 + 1));
  };

  const scheduleBot = (): void => {
    if (disposed || !game || timer !== null || game.phase === 'over' || !botHasWork(game)) return;
    timer = timers.set(() => {
      timer = null;
      if (disposed || !game || !botHasWork(game)) return;
      const k = roundKey(game);
      if (queue.length === 0 || planned !== k) {
        queue = botRound2(game, BOT, level, BOT_WEIGHTS);
        planned = k;
      }
      const intent = queue.shift();
      if (!intent) { failures++; if (failures < 3) scheduleBot(); return; }
      const r = applyIntent2(game, BOT, intent);
      if (!r.ok) { queue = []; failures++; if (failures < 3) scheduleBot(); return; }
      failures = 0;
      game = r.state;
      if (game.phase === 'over') status = 'over';
      save();
      notify();
      scheduleBot();
    }, delayFor(game));
  };

  const start = (index: number): void => {
    stopBot();
    gameIndex = index;
    game = newGame2({ seed: seedFor(index), expansions });
    status = 'playing';
    lastError = null;
    save();
  };

  if (o.resume) {
    const saved = load();
    const g = saved ? decodeGame2(saved.game) : null;
    if (saved && g) {
      seed = saved.seed; gameIndex = saved.gameIndex; name = o.name || saved.name; game = g; expansions = g.expansions;
      status = g.phase === 'over' ? 'over' : 'playing';
    }
  }
  if (!game) start(0);
  scheduleBot();

  return {
    get: snapshot,
    subscribe(fn) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
    send(intent) {
      if (disposed || !game || status !== 'playing') return;
      const r = applyIntent2(game, HUMAN, intent);
      if (!r.ok) { lastError = r.error; notify(); return; }
      lastError = null;
      game = r.state;
      if (game.phase === 'over') status = 'over';
      save();
      notify();
      scheduleBot();
    },
    rematch() {
      if (disposed || status !== 'over') return;
      start(gameIndex + 1);
      notify();
      scheduleBot();
    },
    leave() {
      stopBot();
      try { o.storage.removeItem(key); } catch { /* storage blocked */ }
      game = null;
      status = 'idle';
      lastError = null;
      notify();
    },
    dispose() {
      disposed = true;
      stopBot();
      listeners.clear();
    },
    setFast(on) {
      fast = on;
      if (on && timer !== null && game) {
        timers.clear(timer);
        timer = null;
        scheduleBot();
      }
    },
  };
}
