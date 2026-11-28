// Solo session of «Нічний рейс» (PLAN-V2 5.7). V0 stub: V4 implements it.
import type { Session2, StorageLike, TimerLike } from '../shared/session';

export interface LocalSession2Options {
  seed: number;
  name: string;
  botLevel: 'greedy' | 'strong';
  storage: StorageLike;
  resume?: boolean;
  fast?: boolean;
  timers?: TimerLike;
  slot?: string | null;
}

/** Bot is seat 1 «Бот Добрик»; the snapshot game is `redactFor2(game, 0)` and `rules: 'night'`. Saves under `chuh.solo2`. */
export function createLocalSession2(_o: LocalSession2Options): Session2 & { setFast(on: boolean): void } {
  throw new Error('not implemented: createLocalSession2');
}
