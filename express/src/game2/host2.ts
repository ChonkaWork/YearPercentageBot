// Client host of the night ruleset (PLAN-V2 3.4, 8.3). V0 stub: V2 makes it work, V5 owns it afterwards.
import type { Session2Snapshot } from '../shared/session';
import type { Intent2 } from '../shared/types2';

/** Called by `sessionHost` for every snapshot with `rules === 'night'`: stores it with `setSession2` and navigates. */
export function handleSnapshot2(_snap: Session2Snapshot): void {
  throw new Error('not implemented: handleSnapshot2');
}
/** Starts a solo game of the night ruleset (reads `settings.botLevel`). */
export function startSolo2(_o?: { seed?: number; bot?: 'greedy' | 'strong'; resume?: boolean }): void {
  throw new Error('not implemented: startSolo2');
}
export function send2(_intent: Intent2): void {
  throw new Error('not implemented: send2');
}
export function leave2(): void {
  throw new Error('not implemented: leave2');
}
