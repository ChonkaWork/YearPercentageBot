// STUB (WS2 implements, PLAN 2.4).
import type { Session, StorageLike, TimerLike } from '../shared/session';

export function createLocalSession(_o: {
  seed: number; name: string; botLevel: 'greedy' | 'strong'; storage: StorageLike;
  resume?: boolean; pairId?: string; fast?: boolean; timers?: TimerLike;
}): Session & { setFast(on: boolean): void } {
  throw new Error('not implemented');
}
