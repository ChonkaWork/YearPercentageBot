// Temporary solo session of «Нічний рейс» (PLAN-V2 8.6): a local session whose opponent plays `randomRound2`. Used until V4's
// `createLocalSession2` lands; V7 deletes this file (host2 falls back to it only while the real session throws "not implemented").
import { applyIntent2, newGame2, randomRound2, redactFor2 } from '../engine2';
import { hash32 } from '../shared/rng';
import type { Session2, Session2Snapshot, TimerLike } from '../shared/session';
import type { Seat } from '../shared/types';
import type { Game2State, Intent2, IntentError2 } from '../shared/types2';

export const DEV_BOT_NAME = 'Бот Добрик';
const HUMAN: Seat = 0;
const BOT: Seat = 1;

export interface DevSession2Options {
  seed: number;
  name: string;
  fast?: boolean;
  timers?: TimerLike;
}

const defaultTimers: TimerLike = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

export function createDevSession2(o: DevSession2Options): Session2 & { setFast(on: boolean): void } {
  const timers = o.timers ?? defaultTimers;
  let fast = o.fast === true;
  let gameIndex = 0;
  let game: Game2State = newGame2({ seed: o.seed });
  let lastError: IntentError2 | null = null;
  let rematchMine = false;
  let queue: Intent2[] = [];
  let planned = '';
  let timer: unknown = null;
  let disposed = false;
  const listeners = new Set<(s: Session2Snapshot) => void>();

  const snapshot = (): Session2Snapshot => ({
    status: game.phase === 'over' ? 'over' : 'playing', mode: 'solo', link: 'local', code: null, seat: HUMAN,
    names: [o.name, DEV_BOT_NAME], connected: [true, true], game: redactFor2(game, HUMAN),
    rematch: [rematchMine, rematchMine], openRooms: [], lastError, mapMode: 'same', rules: 'night',
  });
  const emit = (): void => { const s = snapshot(); listeners.forEach((f) => f(s)); };

  function botStep(): void {
    timer = null;
    if (disposed) return;
    const next = queue.shift();
    if (!next) return;
    const r = applyIntent2(game, BOT, next);
    if (r.ok) { game = r.state; emit(); } else queue = [];
    plan();
  }

  function plan(): void {
    if (disposed || timer !== null) return;
    if (game.phase === 'over') return;
    const key = `${game.seed}:${game.round}:${game.phase}`;
    if (key !== planned) {
      planned = key;
      queue = randomRound2(game, BOT);
    }
    if (queue.length === 0) return;
    // `ready` at once; moves one at a time with a short human-like delay (none when fast)
    const delay = fast || queue[0].t === 'ready' ? 0 : 500 + (hash32(game.seed, game.round, queue.length) % 400);
    timer = timers.set(botStep, delay);
  }

  function start(): void {
    emit();
    plan();
  }

  const session: Session2 & { setFast(on: boolean): void } = {
    get: snapshot,
    subscribe(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    send(intent) {
      if (disposed) return;
      const r = applyIntent2(game, HUMAN, intent);
      if (r.ok) { game = r.state; lastError = null; } else lastError = r.error;
      emit();
      plan();
    },
    rematch() {
      if (game.phase !== 'over') return;
      gameIndex++;
      game = newGame2({ seed: hash32(o.seed, gameIndex) });
      lastError = null; rematchMine = false; queue = []; planned = '';
      emit();
      plan();
    },
    leave() { session.dispose(); },
    dispose() {
      disposed = true;
      if (timer !== null) timers.clear(timer);
      timer = null;
      listeners.clear();
    },
    setFast(on) { fast = on; },
  };
  // the first snapshot goes out after the caller has subscribed
  timers.set(start, 0);
  return session;
}
