// Solo session (PLAN 2.4): the shared engine plus a bot in seat 1. The UI talks to the Session interface only.
import { botRound } from '../ai';
import type { BotLevel } from '../ai';
import { MAP_PAIRS, pairForGame } from '../content/maps';
import { applyIntent, decodeGame, encodeGame, newGame, redactFor } from '../engine';
import { GRID } from '../shared/constants';
import { hash32 } from '../shared/rng';
import type { Session, SessionSnapshot, StorageLike, TimerLike } from '../shared/session';
import type { GameState, Intent, IntentError, MapMode, MapPair, Seat } from '../shared/types';
import { createPersistence } from '../state/persistence';

export const BOT_NAME = 'Бот Добрик';
export const BOT_DELAY_MIN_MS = 500;
export const BOT_DELAY_MAX_MS = 900;
const HUMAN: Seat = 0;
const BOT: Seat = 1;

export interface LocalSessionOptions {
  seed: number;
  name: string;
  botLevel: 'greedy' | 'strong';
  storage: StorageLike;
  resume?: boolean;
  pairId?: string;
  fast?: boolean;
  timers?: TimerLike;
  /** Save slot (state/persistence `?slot=`), default none. */
  slot?: string | null;
  /** Default 'same': both seats play the pair's map A (B on the rematch). */
  mapMode?: MapMode;
}

/** `grid` is the board size of the build that saved it: a save without it (or with another size) is not resumable. */
interface Saved { grid: number; game: string; gameIndex: number; seed: number; level: 'greedy' | 'strong'; name: string; mapMode?: MapMode }

const defaultTimers: TimerLike = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

function validSaved(x: unknown): Saved | null {
  if (typeof x !== 'object' || x === null) return null;
  const s = x as Record<string, unknown>;
  if (s.grid !== GRID) return null;
  if (typeof s.game !== 'string' || typeof s.gameIndex !== 'number' || !Number.isInteger(s.gameIndex) || s.gameIndex < 0) return null;
  if (typeof s.seed !== 'number' || (s.level !== 'greedy' && s.level !== 'strong') || typeof s.name !== 'string') return null;
  return {
    grid: GRID, game: s.game, gameIndex: s.gameIndex, seed: s.seed, level: s.level, name: s.name,
    // saves from before the map mode kept two maps
    mapMode: s.mapMode === 'same' ? 'same' : 'different',
  };
}

/** True when a solo save in `storage` can be resumed: a valid envelope holding a game this build can decode (an old 7x7 save cannot). */
export function hasResumableSolo(storage: StorageLike, slot: string | null = null): boolean {
  try {
    const saved = validSaved(createPersistence({ storage, slot }).loadValue('solo'));
    return !!saved && decodeGame(saved.game) !== null;
  } catch { return false; }
}

export function createLocalSession(o: LocalSessionOptions): Session & { setFast(on: boolean): void } {
  const timers = o.timers ?? defaultTimers;
  const store = createPersistence({ storage: o.storage, slot: o.slot ?? null });
  const level: BotLevel = o.botLevel;
  let fast = o.fast === true;
  let disposed = false;
  let seed = o.seed;
  let gameIndex = 0;
  let name = o.name;
  let mapMode: MapMode = o.mapMode ?? 'same';
  let game: GameState | null = null;
  let status: SessionSnapshot['status'] = 'idle';
  let lastError: IntentError | null = null;
  let timer: unknown = null;
  let queue: Intent[] = [];
  let planned = '';           // round key the queue belongs to
  let failures = 0;
  const listeners = new Set<(s: SessionSnapshot) => void>();

  const pairFor = (index: number): { pair: MapPair; swap: boolean } => {
    if (o.pairId) {
      const base = Math.max(0, MAP_PAIRS.findIndex((p) => p.id === o.pairId));
      return { pair: MAP_PAIRS[(base + Math.floor(index / 2)) % MAP_PAIRS.length], swap: index % 2 === 1 };
    }
    return pairForGame(seed, index);
  };
  const seedFor = (index: number): number => (index === 0 ? seed : hash32(seed, index));

  const snapshot = (): SessionSnapshot => ({
    status, mode: 'solo', link: 'local', code: null, seat: HUMAN,
    names: [name, BOT_NAME], connected: [true, true],
    game: game ? redactFor(game, HUMAN) : null,
    rematch: [false, false], openRooms: [], lastError, mapMode,
  });
  const notify = (): void => {
    if (disposed) return;
    const s = snapshot();
    for (const fn of Array.from(listeners)) fn(s);
  };
  const save = (): void => {
    if (!game) return;
    const data: Saved = { grid: GRID, game: encodeGame(game), gameIndex, seed, level: o.botLevel, name, mapMode };
    store.saveValue('solo', data);
  };
  const stopBot = (): void => {
    if (timer !== null) timers.clear(timer);
    timer = null;
    queue = [];
    planned = '';
  };

  const botHasWork = (g: GameState): boolean => {
    if (g.phase === 'willow') return g.players[BOT].willowPick === null;
    return g.phase === 'place' && !g.players[BOT].done;
  };
  const roundKey = (g: GameState): string => `${g.round}:${g.phase}`;
  const delayFor = (g: GameState): number => {
    if (fast) return 0;
    return BOT_DELAY_MIN_MS + (hash32(g.seed, g.round, g.players[BOT].pending.length, queue.length) % (BOT_DELAY_MAX_MS - BOT_DELAY_MIN_MS + 1));
  };

  /** Plans and sends the bot's intents one at a time, each after its own delay. */
  const scheduleBot = (): void => {
    if (disposed || !game || timer !== null || game.phase === 'over' || !botHasWork(game)) return;
    timer = timers.set(() => {
      timer = null;
      if (disposed || !game || !botHasWork(game)) return;
      const key = roundKey(game);
      if (queue.length === 0 || planned !== key) {
        queue = botRound(game, BOT, level);
        planned = key;
      }
      const intent = queue.shift();
      if (!intent) { failures++; if (failures < 3) scheduleBot(); return; }
      const r = applyIntent(game, BOT, intent);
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
    const { pair, swap } = pairFor(index);
    game = newGame({ seed: seedFor(index), pair, swap, sameMap: mapMode === 'same' });
    status = 'playing';
    lastError = null;
    save();
  };

  if (o.resume) {
    const saved = validSaved(store.loadValue('solo'));
    const g = saved ? decodeGame(saved.game) : null;
    if (saved && g) {
      seed = saved.seed; gameIndex = saved.gameIndex; mapMode = saved.mapMode ?? 'different'; name = o.name || saved.name; game = g;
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
      const r = applyIntent(game, HUMAN, intent);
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
      store.removeValue('solo');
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
      if (on && timer !== null && game) { // re-time the pending bot step
        timers.clear(timer);
        timer = null;
        scheduleBot();
      }
    },
  };
}
